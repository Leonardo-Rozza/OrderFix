import { useState } from 'react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { RepuestoFormModal } from '../components/RepuestoFormModal';
import { EliminarRepuestoDialog } from '../components/EliminarRepuestoDialog';
import { Pagination } from '../components/Pagination';
import { PageToolbar } from '../components/PageToolbar';
import { ModuleInfo } from '../components/ModuleInfo';
import { SearchField } from '../components/SearchField';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { btnPrimary } from '../components/ui';
import { formatMoney } from '../utils/format';
import { useListParams } from '../hooks/useListParams';
import { usePageBounds } from '../hooks/usePageBounds';
import { useRepuestosQuery } from '../api/queries/repuestos.queries';
import { useDeleteRepuestoMutation } from '../api/mutations/repuestos.mutations';
import { useAuth } from '../store/auth.store';
import { LIST_PAGE_SIZE } from '../config/lists';
import type { Repuesto } from '../types';

const REPUESTOS_LIST_OPTIONS = { size: LIST_PAGE_SIZE } as const;

// Encabezado y filas usan las mismas clases: así las columnas quedan siempre alineadas.
const COLUMNAS = {
  repuesto: 'sm:flex-[3]',
  reparacion: 'sm:flex-[2]',
  precio: 'sm:flex-[1] sm:min-w-[110px] sm:text-right',
  acciones: 'sm:w-[72px] sm:shrink-0',
} as const;

export const RepuestosPage = () => {
  const { q, onSearch, page, setPage, replacePage, debouncedQ, size } = useListParams(REPUESTOS_LIST_OPTIONS);
  const { data, isLoading, isError, error, isFetching, isPlaceholderData, refetch } = useRepuestosQuery({ q: debouncedQ, page, size });
  const { isAdmin } = useAuth();
  const deleteMutation = useDeleteRepuestoMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Repuesto | null>(null);
  const [toDelete, setToDelete] = useState<Repuesto | null>(null);

  const repuestos = data?.content ?? [];
  const refreshing = isFetching && isPlaceholderData;
  usePageBounds(page, replacePage, data?.page, !isPlaceholderData);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (r: Repuesto) => {
    setEditing(r);
    setFormOpen(true);
  };
  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteMutation.mutateAsync(toDelete.id);
    } catch {
      // El aviso ya explica el motivo; el diálogo no tiene nada más que ofrecer.
    }
    setToDelete(null);
  };

  return (
    <DashboardLayout title="Repuestos" ownHeading>
      <div className="space-y-4">
        <PageToolbar
          title="Repuestos"
          info={<ModuleInfo module="repuestos" />}
          action={(
            <button type="button" className={btnPrimary} onClick={openNew}>
              <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Nuevo repuesto
            </button>
          )}
        >
          <SearchField label="Buscar repuestos" placeholder="Buscar repuesto por nombre…" value={q} onChange={onSearch} />
        </PageToolbar>

        {refreshing && (
          <div role="status" className="px-1 text-[12.5px] font-semibold text-text-3">
            Actualizando resultados…
          </div>
        )}

        {/* Tabla */}
        <div aria-busy={refreshing} className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          <div className="hidden items-center gap-3 border-b border-border px-4 py-3 text-[11.5px] font-extrabold uppercase tracking-wide text-text-3 sm:flex">
            <div className={`min-w-0 ${COLUMNAS.repuesto}`}>Repuesto</div>
            <div className={`min-w-0 ${COLUMNAS.reparacion}`}>Reparación</div>
            <div className={COLUMNAS.precio}>Precio</div>
            <div className={COLUMNAS.acciones} />
          </div>

          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0">
                <div className="ofx-skel h-4 flex-1 rounded" />
              </div>
            ))
          ) : isError ? (
            <ErrorState error={error} onRetry={() => refetch()} message="No pudimos cargar los repuestos." />
          ) : repuestos.length === 0 ? (
            <EmptyState
              title={debouncedQ ? 'Sin resultados para tu búsqueda' : 'No hay repuestos'}
              hint={debouncedQ ? 'Probá con otra búsqueda.' : 'Cargá repuestos o agregalos desde una reparación.'}
            />
          ) : (
            repuestos.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-3 py-3 transition last:border-0 hover:bg-surface-2 sm:flex-nowrap sm:gap-3 sm:px-4">
                <div className={`min-w-0 basis-full ${COLUMNAS.repuesto}`}>
                  <div className="break-words text-[14px] font-bold sm:truncate">{r.nombre}</div>
                  {r.descripcion && <div className="break-words text-[12.5px] text-text-3 sm:truncate">{r.descripcion}</div>}
                  <div className="mt-1 truncate text-[12.5px] text-text-2 sm:hidden">
                    {r.reparacionId ? (r.reparacionEquipo ?? `Reparación #`) : 'Sin asociar'}
                  </div>
                </div>
                <div className={`hidden min-w-0 truncate text-[13px] text-text-2 sm:block ${COLUMNAS.reparacion}`}>
                  {r.reparacionId ? (r.reparacionEquipo ?? `Reparación #`) : 'Sin asociar'}
                </div>
                <div className={`min-w-0 flex-1 font-mono text-[13.5px] font-bold ${COLUMNAS.precio}`}>{formatMoney(r.precio)}</div>
                <div className={`flex shrink-0 justify-end gap-1.5 sm:gap-1 ${COLUMNAS.acciones}`}>
                  <button
                    type="button"
                    aria-label="Editar" title="Editar"
                    onClick={() => openEdit(r)}
                    disabled={refreshing}
                    className="grid h-11 w-11 touch-manipulation place-items-center rounded-btn border border-border-strong bg-surface text-text-2 transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-wait disabled:opacity-60 sm:h-8 sm:w-8"
                  >
                    <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
                    </svg>
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      aria-label="Eliminar" title="Eliminar"
                      onClick={() => setToDelete(r)}
                      disabled={refreshing}
                      className="grid h-11 w-11 touch-manipulation place-items-center rounded-btn border border-border-strong bg-surface text-text-2 transition hover:border-danger hover:text-danger focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-wait disabled:opacity-60 sm:h-8 sm:w-8"
                    >
                      <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <Pagination meta={data?.page} onChange={setPage} disabled={refreshing} />
      </div>

      <RepuestoFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editing}
      />

      <EliminarRepuestoDialog
        repuesto={toDelete}
        loading={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </DashboardLayout>
  );
};
