import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ArticuloFormModal } from '../components/ArticuloFormModal';
import { ArticuloFila } from '../components/ArticuloFila';
import { COLUMNAS_ARTICULO } from '../components/articuloColumnas';
import { AjusteStockModal } from '../components/AjusteStockModal';
import { MovimientosArticuloModal } from '../components/MovimientosArticuloModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FeatureLocked } from '../components/FeatureLocked';
import { SoloLecturaBanner } from '../components/SoloLecturaBanner';
import { BotonConMotivo } from '../components/BotonConMotivo';
import { Pagination } from '../components/Pagination';
import { PageToolbar } from '../components/PageToolbar';
import { ModuleInfo } from '../components/ModuleInfo';
import { SearchField } from '../components/SearchField';
import { SortSelect } from '../components/SortSelect';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { OrganizarCategoriasModal } from '../components/OrganizarCategoriasModal';
import { PreciosConfigModal } from '../components/PreciosConfigModal';
import { btnGhost, btnPrimary, segmentedButton, segmentedGroup } from '../components/ui';
import { useListParams, type UseListParamsOptions } from '../hooks/useListParams';
import { usePageBounds } from '../hooks/usePageBounds';
import { useArticulosPreciosAtrasadosQuery, useInventarioQuery, useStockBajoQuery } from '../api/queries/inventario.queries';
import { usePreciosConfigQuery } from '../api/queries/precios.queries';
import { useFunciones } from '../api/queries/suscripcion.queries';
import {
  useArchivarArticuloMutation,
  useDeleteArticuloMutation,
  useReactivarArticuloMutation,
} from '../api/mutations/inventario.mutations';
import { useAuth } from '../store/auth.store';
import { INVENTARIO_DEFAULT_SORT, LIST_PAGE_SIZE } from '../config/lists';
import { AVISO_ARCHIVADOS, AVISO_PRECIOS_ATRASADOS, AVISO_STOCK_BAJO } from '../config/inventarioReglas';
import { motivoSoloLectura } from '../config/planReglas';
import { composeSearchParamsNormalizers, normalizeEnumParam, setCanonicalSearchParam } from '../lib/urlSearchParams';
import type { Articulo } from '../types';

const INVENTARIO_SORT_OPTIONS = [
  { value: 'nombre,asc', label: 'Nombre A-Z' },
  { value: 'nombre,desc', label: 'Nombre Z-A' },
  { value: 'stock,asc', label: 'Menos stock' },
  { value: 'stock,desc', label: 'Más stock' },
  { value: 'precio,desc', label: 'Mayor precio' },
];

type Vista = 'activos' | 'stock-bajo' | 'precios-atrasados' | 'archivados';

const VISTAS: { value: Vista; label: string }[] = [
  { value: 'activos', label: 'Activos' },
  { value: 'stock-bajo', label: 'Stock bajo' },
  { value: 'precios-atrasados', label: 'Precios atrasados' },
  { value: 'archivados', label: 'Archivados' },
];

/** Los precios (costo, sugerido, atraso) son dato del dueño: la vista solo existe para un administrador. */
const vistasPara = (isAdmin: boolean) => VISTAS.filter(({ value }) => isAdmin || value !== 'precios-atrasados');

const INVENTARIO_SORTS = INVENTARIO_SORT_OPTIONS.map(({ value }) => value);

const listParamsPara = (isAdmin: boolean) => ({
  size: LIST_PAGE_SIZE,
  defaultSort: INVENTARIO_DEFAULT_SORT,
  allowedSorts: INVENTARIO_SORTS,
  // Una vista que el rol no tiene vuelve a Activos, también en la URL.
  normalizeParams: composeSearchParamsNormalizers(
    (params) => { normalizeEnumParam(params, 'vista', vistasPara(isAdmin).map(({ value }) => value), 'activos'); },
  ),
}) satisfies UseListParamsOptions;

const sinAcentos = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Stock bajo y precios atrasados llegan enteros (el backend no los pagina): se busca y se ordena acá. */
const filtrarYOrdenar = (articulos: Articulo[], q: string, sort: string | undefined): Articulo[] => {
  const buscado = sinAcentos(q);
  const filtrados = buscado
    ? articulos.filter((a) => sinAcentos(`${a.nombre} ${a.sku ?? ''}`).includes(buscado))
    : articulos;
  const [campo, sentido] = (sort ?? INVENTARIO_DEFAULT_SORT).split(',');
  const factor = sentido === 'desc' ? -1 : 1;
  return [...filtrados].sort((x, y) => {
    if (campo === 'stock' || campo === 'precio') return (x[campo] - y[campo]) * factor;
    return x.nombre.localeCompare(y.nombre, 'es') * factor;
  });
};

const VACIO: Record<Vista, { title: string; hint: string }> = {
  activos: { title: 'No hay artículos', hint: 'Cargá tu primer artículo de inventario.' },
  'stock-bajo': { title: 'No hay artículos con stock bajo', hint: 'Ningún artículo llegó a su stock mínimo.' },
  'precios-atrasados': { title: 'Ningún precio está atrasado', hint: 'Tus precios de venta están al día.' },
  archivados: { title: 'No hay artículos archivados', hint: 'Los artículos que archives aparecen acá.' },
};

const noop = () => undefined;

const porcentaje = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

interface PreciosAtrasadosVacioProps {
  cargando: boolean;
  error: unknown;
  /** null = sin definir; undefined = no se pudo saber. */
  recargo: number | null | undefined;
  onReintentar: () => void;
  onDefinir: () => void;
}

/** Lista de atrasados vacía: sin recargo definido no hay con qué comparar, y se dice distinto de "todo al día". */
const PreciosAtrasadosVacio = ({ cargando, error, recargo, onReintentar, onDefinir }: PreciosAtrasadosVacioProps) => {
  if (cargando) return <div role="status" aria-label="Revisando tus precios" className="ofx-skel m-4 h-4 rounded" />;
  if (error || recargo === undefined) {
    return <ErrorState error={error} onRetry={onReintentar} message="No pudimos revisar tu configuración de precios." />;
  }
  if (recargo === null) {
    return (
      <EmptyState
        title="Todavía no definiste cuánto le sumás al costo"
        hint="Sin eso no podemos decirte qué precios quedaron atrasados."
        action={<button type="button" onClick={onDefinir} className={btnGhost}>Definirlo</button>}
      />
    );
  }
  return (
    <EmptyState
      title={VACIO['precios-atrasados'].title}
      hint={`Tus precios de venta están al día con el costo y el ${porcentaje.format(recargo)} % que le sumás.`}
    />
  );
};

export const InventarioPage = () => {
  const { inventario, soloLectura } = useFunciones();
  const { isAdmin } = useAuth();
  // Sin PRO el inventario se ve pero no se modifica (el servidor igual rechaza la escritura).
  const lecturaPlan = !inventario && soloLectura === true;
  const verInventario = inventario || lecturaPlan;
  const motivoPlan = lecturaPlan ? motivoSoloLectura(isAdmin) : undefined;
  const listParams = useMemo(() => listParamsPara(isAdmin), [isAdmin]);
  const { q, onSearch, page, setPage, replacePage, debouncedQ, size, sort, setSort, searchParams, updateSearchParams } = useListParams(listParams);
  const vistas = vistasPara(isAdmin);
  // La URL se corrige sola, pero esta lectura ya no confía en ella: un empleado nunca llega a pedir precios.
  const vistaUrl = searchParams.get('vista');
  const vista: Vista = vistas.find(({ value }) => value === vistaUrl)?.value ?? 'activos';
  const paginada = vista === 'activos' || vista === 'archivados';
  const enPrecios = vista === 'precios-atrasados' && isAdmin;
  const listado = useInventarioQuery(
    { q: debouncedQ, page, size, sort, ...(vista === 'archivados' ? { archivados: true } : {}) },
    verInventario && paginada,
  );
  const stockBajo = useStockBajoQuery(verInventario && vista === 'stock-bajo');
  const preciosAtrasados = useArticulosPreciosAtrasadosQuery(verInventario && enPrecios);
  // Solo hace falta para decir por qué la lista de atrasados está vacía.
  const configPrecios = usePreciosConfigQuery(verInventario && enPrecios);
  const deleteMutation = useDeleteArticuloMutation();
  const archivarMutation = useArchivarArticuloMutation();
  const reactivarMutation = useReactivarArticuloMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Articulo | null>(null);
  const [ajuste, setAjuste] = useState<Articulo | null>(null);
  const [movimientos, setMovimientos] = useState<Articulo | null>(null);
  const [toDelete, setToDelete] = useState<Articulo | null>(null);
  const [toArchive, setToArchive] = useState<Articulo | null>(null);
  const [configAbierta, setConfigAbierta] = useState(false);
  const [categoriasAbierto, setCategoriasAbierto] = useState(false);

  const origen = paginada ? listado : enPrecios ? preciosAtrasados : stockBajo;
  const { isLoading, isError, error, refetch } = origen;
  const refreshing = paginada && listado.isFetching && listado.isPlaceholderData;
  const articulos = useMemo(
    () => (paginada
      ? listado.data?.content ?? []
      : filtrarYOrdenar((enPrecios ? preciosAtrasados.data : stockBajo.data) ?? [], debouncedQ, sort)),
    [paginada, enPrecios, listado.data, stockBajo.data, preciosAtrasados.data, debouncedQ, sort],
  );
  const meta = paginada
    ? listado.data?.page
    : { size: articulos.length, number: 0, totalElements: articulos.length, totalPages: 1 };
  usePageBounds(page, replacePage, paginada ? listado.data?.page : undefined, !listado.isPlaceholderData);

  const setVista = (siguiente: Vista) => {
    updateSearchParams((next) => {
      setCanonicalSearchParam(next, 'vista', siguiente, 'activos');
      next.delete('page');
    });
  };

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteMutation.mutateAsync(toDelete.id);
    } catch {
      // El aviso ya explica el motivo y la lista se vuelve a leer: el diálogo no tiene nada más que ofrecer.
    }
    setToDelete(null);
  };
  const confirmArchive = async () => {
    if (!toArchive) return;
    try {
      await archivarMutation.mutateAsync(toArchive.id);
    } catch {
      // El aviso ya explica el motivo; se cierra para no dejar una confirmación vieja.
    }
    setToArchive(null);
  };

  if (!verInventario) {
    return (
      <DashboardLayout title="Inventario" ownHeading>
        <FeatureLocked
          titulo="Inventario es una función PRO"
          detalle="El control de stock (artículos, ajustes y aviso de stock bajo) está disponible en el plan PRO."
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Inventario" ownHeading>
      <div className="space-y-4">
        <PageToolbar
          title="Inventario"
          info={<ModuleInfo module="inventario" />}
          action={(
            <BotonConMotivo className={`${btnPrimary} ${motivoPlan ? 'opacity-60' : ''}`} onClick={openNew} motivo={motivoPlan} onMotivo={noop}>
              <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Nuevo artículo
            </BotonConMotivo>
          )}
        >
          <SearchField label="Buscar inventario" placeholder="Buscar por nombre o SKU…" value={q} onChange={onSearch} />
          {/* En el celular el orden y la configuración comparten fila; en escritorio son parte de la barra. */}
          <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:contents">
            <SortSelect value={sort} onChange={setSort} options={INVENTARIO_SORT_OPTIONS} />
            {!motivoPlan && (
              <button type="button" className={`${btnGhost} h-11`} onClick={() => setCategoriasAbierto(true)}>
                Categorías
              </button>
            )}
            {isAdmin && !motivoPlan && <Link to="/inventario/importar" className={`${btnGhost} h-11`}>Cargar desde Excel</Link>}
            {/* La configuración de precios no es una escritura de inventario: sirve también sin PRO. */}
            {isAdmin && (
              <button type="button" className={`${btnGhost} h-11`} onClick={() => setConfigAbierta(true)}>
                Dólar y precios
              </button>
            )}
          </div>
        </PageToolbar>
        {lecturaPlan && <SoloLecturaBanner seccion="Inventario" />}
        {/* Con el aviso de solo lectura a la vista, el motivo del plan no se repite debajo. */}

        <div className={`${segmentedGroup} sm:flex sm:w-fit ${vistas.length > 3 ? 'grid grid-cols-2 gap-1' : 'flex'}`} role="group" aria-label="Ver artículos">
          {vistas.map((v) => (
            <button
              key={v.value}
              type="button"
              onClick={() => setVista(v.value)}
              aria-pressed={vista === v.value}
              className={`${segmentedButton(vista === v.value)} flex-1 sm:flex-none`}
            >
              {v.label}
            </button>
          ))}
        </div>
        {vista !== 'activos' && (
          <p className="px-1 text-[12.5px] text-text-3">
            {vista === 'archivados' ? AVISO_ARCHIVADOS : vista === 'precios-atrasados' ? AVISO_PRECIOS_ATRASADOS : AVISO_STOCK_BAJO}
          </p>
        )}

        {refreshing && (
          <div role="status" className="px-1 text-[12.5px] font-semibold text-text-3">
            Actualizando resultados…
          </div>
        )}

        <div role="region" aria-label="Listado de inventario" aria-busy={isLoading || refreshing} className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          <div className="hidden items-center gap-3 border-b border-border px-4 py-3 text-[11.5px] font-extrabold uppercase tracking-wide text-text-3 sm:flex">
            <div className={`min-w-0 ${COLUMNAS_ARTICULO.articulo}`}>Artículo</div>
            <div className={COLUMNAS_ARTICULO.precio}>Precio</div>
            <div className={COLUMNAS_ARTICULO.stock}>Stock</div>
            <div className={COLUMNAS_ARTICULO.acciones} />
          </div>

          {isLoading ? (
            <div role="status" aria-label="Cargando inventario">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} aria-hidden="true" className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0">
                  <div className="ofx-skel h-4 flex-1 rounded" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <ErrorState error={error} onRetry={() => refetch()} message="No pudimos cargar el inventario." />
          ) : articulos.length === 0 && enPrecios && !debouncedQ ? (
            <PreciosAtrasadosVacio
              cargando={configPrecios.isLoading}
              error={configPrecios.error}
              recargo={configPrecios.data?.recargo}
              onReintentar={() => void configPrecios.refetch()}
              onDefinir={() => setConfigAbierta(true)}
            />
          ) : articulos.length === 0 ? (
            <EmptyState
              title={debouncedQ ? 'Sin resultados para tu búsqueda' : VACIO[vista].title}
              hint={debouncedQ ? 'Probá con otra búsqueda.' : lecturaPlan && vista === 'activos' ? 'Con PRO podés cargar tu inventario y controlar el stock.' : VACIO[vista].hint}
              action={vista === 'activos' && !debouncedQ && isAdmin && !motivoPlan ? <Link to="/inventario/importar" className={btnGhost}>Tengo una lista en Excel</Link> : undefined}
            />
          ) : (
            articulos.map((a) => (
              <ArticuloFila
                key={a.id}
                articulo={a}
                isAdmin={isAdmin}
                disabled={refreshing}
                motivoPlan={motivoPlan}
                onAjustar={() => setAjuste(a)}
                onMovimientos={() => setMovimientos(a)}
                onEditar={() => {
                  setEditing(a);
                  setFormOpen(true);
                }}
                onArchivar={() => setToArchive(a)}
                onReactivar={() => reactivarMutation.mutate(a.id)}
                onEliminar={() => setToDelete(a)}
              />
            ))
          )}
        </div>

        <Pagination meta={meta} onChange={setPage} disabled={refreshing} />
      </div>

      <PreciosConfigModal isOpen={configAbierta} onClose={() => setConfigAbierta(false)} />
      {categoriasAbierto && <OrganizarCategoriasModal onClose={() => setCategoriasAbierto(false)} />}
      <ArticuloFormModal isOpen={formOpen} onClose={() => setFormOpen(false)} editing={editing} />
      {ajuste && <AjusteStockModal onClose={() => setAjuste(null)} articulo={ajuste} />}
      {movimientos && <MovimientosArticuloModal onClose={() => setMovimientos(null)} articulo={movimientos} />}
      <ConfirmDialog
        isOpen={!!toDelete}
        title="Eliminar artículo"
        message={`¿Seguro que querés eliminar "${toDelete?.nombre}"? Esta acción no se puede deshacer.`}
        loading={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
      <ConfirmDialog
        isOpen={!!toArchive}
        title="Archivar artículo"
        message={`"${toArchive?.nombre}" deja de aparecer en la lista, al vender y al elegir repuestos. Sigue en sus reparaciones, en sus ventas y en el historial, y lo podés reactivar cuando quieras.`}
        confirmLabel="Archivar"
        tone="primary"
        loading={archivarMutation.isPending}
        onConfirm={confirmArchive}
        onClose={() => setToArchive(null)}
      />
    </DashboardLayout>
  );
};
