import { useCallback, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router';
import { DashboardLayout } from '../../../layouts/DashboardLayout';
import { ESTADOS_LIST, FASES } from '../../../config/estados';
import { useListParams } from '../../../hooks/useListParams';
import { useDashboardQuery } from '../../../api/queries/dashboard.queries';
import { usePerfilQuery } from '../../../api/queries/perfil.queries';
import { useFunciones } from '../../../api/queries/suscripcion.queries';
import { setCanonicalSearchParam } from '../../../lib/urlSearchParams';
import { MOBILE_VIEWPORT_QUERY, isMobileViewport } from '../../../lib/viewport';
import { useReparacionesStateCountsQuery } from '../api/reparacionesCounts.queries';
import { CambioEstadoModal } from '../components/CambioEstadoModal';
import { DeliveryPhotoOffer } from '../components/DeliveryPhotoOffer';
import { ReparacionFormModal } from '../components/ReparacionFormModal';
import { AvisoCambioEstado, AvisoContadores } from '../components/ReparacionesAvisos';
import { ReparacionesBoard } from '../components/ReparacionesBoard';
import { ReparacionesFiltroEstado, type ChipEstado } from '../components/ReparacionesFiltroEstado';
import { ReparacionesLista } from '../components/ReparacionesLista';
import { ReparacionesToolbar } from '../components/ReparacionesToolbar';
import { useTransicionDeEstado } from '../hooks/useTransicionDeEstado';
import { REPARACION_LIST_PARAMS, type Filtro, type Vista } from '../reparacionesParams';

const subscribeViewport = (onChange: () => void) => {
  const media = window.matchMedia?.(MOBILE_VIEWPORT_QUERY);
  media?.addEventListener('change', onChange);
  return () => media?.removeEventListener('change', onChange);
};
const mobileSnapshot = isMobileViewport;
const desktopSnapshot = () => false;

export const ReparacionesPage = () => {
  const navigate = useNavigate();
  const dashboard = useDashboardQuery('inline');
  const isMobile = useSyncExternalStore(subscribeViewport, mobileSnapshot, desktopSnapshot);
  const {
    q,
    onSearch,
    page,
    setPage,
    replacePage,
    debouncedQ,
    size,
    sort,
    setSort,
    searchParams,
    updateSearchParams,
  } = useListParams(REPARACION_LIST_PARAMS);
  const [localOpen, setLocalOpen] = useState(false);
  const { cobros: cobrosHabilitado } = useFunciones();
  const { data: perfil } = usePerfilQuery();
  const {
    changing,
    cerrarCambio,
    transitionNotice,
    cerrarAviso,
    noticeRef,
    entregadaId,
    cerrarEntrega,
    transitionPending,
    requestStateChange,
    chooseState,
    advance,
  } = useTransicionDeEstado();

  const vista = (searchParams.get('vista') ?? (isMobile ? 'list' : 'board')) as Vista;
  const fase = FASES.find(({ key }) => key === searchParams.get('etapa')) ?? FASES[0];
  const filteredCounts = useReparacionesStateCountsQuery({ q: debouncedQ });
  const searching = debouncedQ.trim() !== '';
  const countQuery = searching ? filteredCounts : dashboard;
  const counts = searching ? filteredCounts.counts : dashboard.isError ? undefined : dashboard.data?.reparacionesPorEstado;
  const filtro = (searchParams.get('estado') ?? 'TODOS') as Filtro;
  const nuevoParam = searchParams.get('nuevo') === '1';
  const formOpen = localOpen || nuevoParam;
  const setVista = useCallback((nextVista: Vista) => {
    updateSearchParams((next) => {
      next.set('vista', nextVista);
    });
  }, [updateSearchParams]);
  const setFase = (key: string, showBoard = false) => {
    updateSearchParams((next) => {
      setCanonicalSearchParam(next, 'etapa', key, 'INGRESO');
      if (showBoard) next.set('vista', 'board');
    });
  };
  const setFiltro = useCallback((nextFiltro: Filtro) => {
    updateSearchParams((next) => {
      setCanonicalSearchParam(next, 'estado', nextFiltro, 'TODOS');
      next.delete('page');
    });
  }, [updateSearchParams]);
  const closeForm = () => {
    setLocalOpen(false);
    if (nuevoParam) {
      updateSearchParams((next) => {
        next.delete('nuevo');
      }, { replace: true });
    }
  };
  const discardNavigatingForm = () => {
    // La navegación bloqueada ya conoce su destino. Sólo limpiamos estado local
    // para no competir con `blocker.proceed()` mediante otro replace de la URL.
    setLocalOpen(false);
  };

  const open = (id: number) => navigate(`/reparaciones/${id}`);
  const handleCreated = (id: number) => {
    navigate(`/reparaciones/${id}`, { replace: nuevoParam });
  };

  const allCountsKnown = ESTADOS_LIST.every(({ key }) => counts?.[key] !== undefined);
  const chips: ChipEstado[] = [
    { key: 'TODOS', label: 'Todas', count: allCountsKnown ? ESTADOS_LIST.reduce((total, { key }) => total + counts![key]!, 0) : undefined },
    ...ESTADOS_LIST.map((e) => ({ key: e.key as Filtro, label: e.label, count: counts?.[e.key] })),
  ];

  return (
    <DashboardLayout title="Reparaciones" ownHeading>
      <div className="space-y-4">
        <ReparacionesToolbar
          vista={vista}
          onVista={setVista}
          q={q}
          onSearch={onSearch}
          sort={sort}
          onSort={setSort}
          onNueva={() => setLocalOpen(true)}
          avisosPendientes={dashboard.isError ? undefined : dashboard.data?.taller?.avisosPendientes}
        />

        {transitionNotice && (
          <AvisoCambioEstado
            aviso={transitionNotice}
            botonRef={noticeRef}
            onVerFase={(faseKey) => setFase(faseKey, true)}
            onCerrar={cerrarAviso}
          />
        )}

        {countQuery.isError && (
          <AvisoContadores fetching={countQuery.isFetching} onRetry={() => void countQuery.refetch()} />
        )}

        {vista === 'list' && (
          <ReparacionesFiltroEstado chips={chips} filtro={filtro} isMobile={isMobile} onFiltro={setFiltro} />
        )}

        {vista === 'board' ? (
          <ReparacionesBoard
            q={debouncedQ}
            fase={fase}
            counts={counts}
            countsLoading={countQuery.isLoading}
            countsFetching={countQuery.isFetching}
            onSelectFase={setFase}
            transitionsDisabled={transitionPending}
            onOpen={open}
            onAdvance={advance}
            onChangeState={chooseState}
          />
        ) : (
          <ReparacionesLista
            q={debouncedQ}
            transitionsDisabled={transitionPending}
            estado={filtro === 'TODOS' ? undefined : filtro}
            page={page}
            size={size}
            sort={sort}
            onPage={setPage}
            onReplacePage={replacePage}
            onOpen={open}
            onAdvance={advance}
          />
        )}
      </div>

      <CambioEstadoModal
        reparacion={changing?.reparacion ?? null}
        estadoInicial={changing?.estadoInicial}
        controlaCobros={cobrosHabilitado}
        pending={transitionPending}
        onClose={cerrarCambio}
        onConfirm={(cambio) => changing && requestStateChange(changing.reparacion, cambio)}
        restoreFocusOnClose={transitionNotice === null}
      />

      {entregadaId !== null && perfil?.fotosHabilitadas && (
        <DeliveryPhotoOffer key={entregadaId} repairId={entregadaId} onDone={cerrarEntrega} />
      )}

      <ReparacionFormModal
        isOpen={formOpen}
        onClose={closeForm}
        onNavigationDiscard={discardNavigatingForm}
        editing={null}
        onCreated={handleCreated}
      />
    </DashboardLayout>
  );
};
