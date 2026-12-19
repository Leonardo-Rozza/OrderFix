import { useMemo, useState } from 'react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ArticuloFormModal } from '../components/ArticuloFormModal';
import { ArticuloFila } from '../components/ArticuloFila';
import { AjusteStockModal } from '../components/AjusteStockModal';
import { MovimientosArticuloModal } from '../components/MovimientosArticuloModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FeatureLocked } from '../components/FeatureLocked';
import { SoloLecturaBanner } from '../components/SoloLecturaBanner';
import { BotonConMotivo } from '../components/BotonConMotivo';
import { Pagination } from '../components/Pagination';
import { SortSelect } from '../components/SortSelect';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { btnPrimary } from '../components/ui';
import { useListParams, type UseListParamsOptions } from '../hooks/useListParams';
import { usePageBounds } from '../hooks/usePageBounds';
import { useInventarioQuery, useStockBajoQuery } from '../api/queries/inventario.queries';
import { useFunciones } from '../api/queries/suscripcion.queries';
import {
  useArchivarArticuloMutation,
  useDeleteArticuloMutation,
  useReactivarArticuloMutation,
} from '../api/mutations/inventario.mutations';
import { useAuth } from '../store/auth.store';
import { INVENTARIO_DEFAULT_SORT, LIST_PAGE_SIZE } from '../config/lists';
import { AVISO_ARCHIVADOS, AVISO_STOCK_BAJO } from '../config/inventarioReglas';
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

type Vista = 'activos' | 'stock-bajo' | 'archivados';

const VISTAS: { value: Vista; label: string }[] = [
  { value: 'activos', label: 'Activos' },
  { value: 'stock-bajo', label: 'Stock bajo' },
  { value: 'archivados', label: 'Archivados' },
];

const normalizeInventarioParams = composeSearchParamsNormalizers(
  (params) => { normalizeEnumParam(params, 'vista', VISTAS.map(({ value }) => value), 'activos'); },
);

const INVENTARIO_LIST_PARAMS = {
  size: LIST_PAGE_SIZE,
  defaultSort: INVENTARIO_DEFAULT_SORT,
  allowedSorts: INVENTARIO_SORT_OPTIONS.map(({ value }) => value),
  normalizeParams: normalizeInventarioParams,
} satisfies UseListParamsOptions;

const sinAcentos = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Stock bajo llega entero (el backend no lo pagina): se busca y se ordena acá. */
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
  archivados: { title: 'No hay artículos archivados', hint: 'Los artículos que archives aparecen acá.' },
};

const noop = () => undefined;

export const InventarioPage = () => {
  const { inventario, soloLectura } = useFunciones();
  const { isAdmin } = useAuth();
  // Sin PRO el inventario se ve pero no se modifica (el servidor igual rechaza la escritura).
  const lecturaPlan = !inventario && soloLectura === true;
  const verInventario = inventario || lecturaPlan;
  const motivoPlan = lecturaPlan ? motivoSoloLectura(isAdmin) : undefined;
  const { q, onSearch, page, setPage, replacePage, debouncedQ, size, sort, setSort, searchParams, updateSearchParams } = useListParams(INVENTARIO_LIST_PARAMS);
  const vista = searchParams.get('vista') as Vista | null ?? 'activos';
  const paginada = vista !== 'stock-bajo';
  const listado = useInventarioQuery(
    { q: debouncedQ, page, size, sort, ...(vista === 'archivados' ? { archivados: true } : {}) },
    verInventario && paginada,
  );
  const stockBajo = useStockBajoQuery(verInventario && !paginada);
  const deleteMutation = useDeleteArticuloMutation();
  const archivarMutation = useArchivarArticuloMutation();
  const reactivarMutation = useReactivarArticuloMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Articulo | null>(null);
  const [ajuste, setAjuste] = useState<Articulo | null>(null);
  const [movimientos, setMovimientos] = useState<Articulo | null>(null);
  const [toDelete, setToDelete] = useState<Articulo | null>(null);
  const [toArchive, setToArchive] = useState<Articulo | null>(null);

  const origen = paginada ? listado : stockBajo;
  const { isLoading, isError, refetch } = origen;
  const refreshing = paginada && listado.isFetching && listado.isPlaceholderData;
  const articulos = useMemo(
    () => (paginada ? listado.data?.content ?? [] : filtrarYOrdenar(stockBajo.data ?? [], debouncedQ, sort)),
    [paginada, listado.data, stockBajo.data, debouncedQ, sort],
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
    <DashboardLayout title="Inventario">
      <div className="ofx-in mx-auto max-w-[1000px] space-y-4">
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full min-w-0 flex-1 sm:min-w-[180px] sm:max-w-[360px]">
            <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="var(--text-3)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
              <path d="m21 21-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z" />
            </svg>
            <input
              type="search"
              aria-label="Buscar inventario"
              value={q}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Buscar por nombre o SKU…"
              className="min-h-11 w-full min-w-0 rounded-lg border border-border-strong bg-surface py-2 pl-9 pr-3 text-base text-text outline-none transition placeholder:text-text-3 focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-0 sm:text-[13.5px]"
            />
          </div>
          <SortSelect value={sort} onChange={setSort} options={INVENTARIO_SORT_OPTIONS} />
          <BotonConMotivo className={`${btnPrimary} w-full sm:ml-auto sm:w-auto ${motivoPlan ? 'opacity-60' : ''}`} onClick={openNew} motivo={motivoPlan} onMotivo={noop}>
            <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Nuevo artículo
          </BotonConMotivo>
        </div>
        {lecturaPlan && <SoloLecturaBanner seccion="Inventario" />}
        {/* Con el aviso de solo lectura a la vista, el motivo del plan no se repite debajo. */}

        <div className="flex rounded-lg bg-surface-3 p-1 sm:w-fit" role="group" aria-label="Ver artículos">
          {VISTAS.map((v) => (
            <button
              key={v.value}
              type="button"
              onClick={() => setVista(v.value)}
              aria-pressed={vista === v.value}
              className={`min-h-11 flex-1 rounded-md px-3.5 py-1.5 text-[13px] font-bold transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:flex-none ${
                vista === v.value ? 'bg-surface text-text shadow-sm' : 'text-text-2'
              }`}
            >
              {v.label}
            </button>
          ))}
        </div>
        {vista !== 'activos' && (
          <p className="px-1 text-[12.5px] text-text-3">{vista === 'archivados' ? AVISO_ARCHIVADOS : AVISO_STOCK_BAJO}</p>
        )}

        {refreshing && (
          <div role="status" className="px-1 text-[12.5px] font-semibold text-text-3">
            Actualizando resultados…
          </div>
        )}

        <div role="region" aria-label="Listado de inventario" aria-busy={isLoading || refreshing} className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          <div className="hidden items-center gap-3 border-b border-border px-4 py-3 text-[11.5px] font-extrabold uppercase tracking-wide text-text-3 sm:flex">
            <div className="min-w-0 flex-[1.6]">Artículo</div>
            <div className="w-[110px] shrink-0 text-right">Precio</div>
            <div className="w-[90px] shrink-0 text-center">Stock</div>
            <div className="w-[212px] shrink-0" />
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
            <ErrorState onRetry={() => refetch()} message="No pudimos cargar el inventario." />
          ) : articulos.length === 0 ? (
            <EmptyState
              title={debouncedQ ? 'Sin resultados para tu búsqueda' : VACIO[vista].title}
              hint={debouncedQ ? 'Probá con otra búsqueda.' : lecturaPlan && vista === 'activos' ? 'Con PRO podés cargar tu inventario y controlar el stock.' : VACIO[vista].hint}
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
        message={`"${toArchive?.nombre}" deja de aparecer en la lista y al elegir repuestos. Sigue en sus reparaciones y en el historial, y lo podés reactivar cuando quieras.`}
        confirmLabel="Archivar"
        tone="primary"
        loading={archivarMutation.isPending}
        onConfirm={confirmArchive}
        onClose={() => setToArchive(null)}
      />
    </DashboardLayout>
  );
};
