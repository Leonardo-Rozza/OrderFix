import { useRef, useState } from 'react';
import { DashboardLayout } from '../../../layouts/DashboardLayout';
import { ClienteFormModal } from '../components/ClienteFormModal';
import { ClienteFichaModal } from '../components/ClienteFichaModal';
import { EquipoFormModal } from '../../equipos';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { Pagination } from '../../../components/Pagination';
import { SortSelect } from '../../../components/SortSelect';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { btnPrimary } from '../../../components/ui';
import { iniciales, formatDate } from '../../../utils/format';
import { useListParams, type UseListParamsOptions } from '../../../hooks/useListParams';
import { usePageBounds } from '../../../hooks/usePageBounds';
import { useClientesQuery } from '../api/clientes.queries';
import { useDeleteClienteMutation } from '../api/clientes.mutations';
import { useAuth } from '../../../store/auth.store';
import { CLIENTES_DEFAULT_SORT, LIST_PAGE_SIZE } from '../../../config/lists';
import type { Cliente } from '../types';

const CLIENTE_SORT_OPTIONS = [
  { value: 'nombre,asc', label: 'Nombre A-Z' },
  { value: 'nombre,desc', label: 'Nombre Z-A' },
  { value: 'apellido,asc', label: 'Apellido A-Z' },
  { value: 'id,desc', label: 'Más recientes' },
];

const CLIENTE_LIST_PARAMS = {
  size: LIST_PAGE_SIZE,
  defaultSort: CLIENTES_DEFAULT_SORT,
  allowedSorts: CLIENTE_SORT_OPTIONS.map(({ value }) => value),
} satisfies UseListParamsOptions;

export const ClientesPage = () => {
  const { q, onSearch, page, setPage, replacePage, debouncedQ, size, sort, setSort } = useListParams(CLIENTE_LIST_PARAMS);
  const { data, isLoading, isError, isFetching, isPlaceholderData, refetch } = useClientesQuery({ q: debouncedQ, page, size, sort });
  const { isAdmin } = useAuth();
  const deleteMutation = useDeleteClienteMutation();

  const [ficha, setFicha] = useState<Cliente | null>(null);
  const fichaInvoker = useRef<HTMLElement | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Cliente | null>(null);
  const [equipoFor, setEquipoFor] = useState<Cliente | null>(null);
  const [toDelete, setToDelete] = useState<Cliente | null>(null);

  const clientes = data?.content ?? [];
  const refreshing = isFetching && isPlaceholderData;
  usePageBounds(page, replacePage, data?.page, !isPlaceholderData);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (c: Cliente) => {
    setFicha(null);
    setEditing(c);
    setFormOpen(true);
  };
  const requestDeleteFromFicha = () => {
    if (!ficha) return;
    // La confirmación reemplaza a la ficha: dos aria-modal apilados compiten
    // por Escape, el foco y el bloqueo de scroll.
    setToDelete(ficha);
    setFicha(null);
  };
  const cancelDelete = () => {
    setFicha(toDelete);
    setToDelete(null);
  };
  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteMutation.mutateAsync(toDelete.id);
    } catch {
      // El aviso ya explica el motivo y la lista se vuelve a leer: el diálogo no tiene nada más que ofrecer.
    }
    setToDelete(null);
    setFicha(null);
  };

  return (
    <DashboardLayout title="Clientes">
      <div className="ofx-in mx-auto max-w-[1100px] space-y-4">
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full min-w-0 flex-1 sm:min-w-[180px] sm:max-w-[360px]">
            <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="var(--text-3)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
              <path d="m21 21-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z" />
            </svg>
            <input
              type="search"
              aria-label="Buscar clientes"
              value={q}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Buscar cliente por nombre, apellido o teléfono…"
              className="min-h-11 w-full rounded-lg border border-border-strong bg-surface py-2 pl-9 pr-3 text-base text-text outline-none transition placeholder:text-text-3 focus:border-primary focus:ring-[3px] focus:ring-[var(--ring)] sm:min-h-0 sm:text-[13.5px]"
            />
          </div>
          <SortSelect
            value={sort}
            onChange={setSort}
            options={CLIENTE_SORT_OPTIONS}
          />
          <button type="button" className={`${btnPrimary} w-full sm:ml-auto sm:w-auto`} onClick={openNew}>
            <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Nuevo cliente
          </button>
        </div>

        {refreshing && (
          <div role="status" className="px-1 text-[12.5px] font-semibold text-text-3">
            Actualizando resultados…
          </div>
        )}

        <div role="region" aria-label="Listado de clientes" aria-busy={isLoading || refreshing} className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          <div className="hidden items-center gap-3 border-b border-border px-4 py-3 text-[11.5px] font-extrabold uppercase tracking-wide text-text-3 sm:flex">
            <div className="min-w-0 flex-[1.6]">Cliente</div>
            <div className="min-w-0 flex-[1.4]">Contacto</div>
            <div className="w-[70px] text-center">Equipos</div>
            <div className="w-[110px] shrink-0 text-center">Reparaciones</div>
            <div className="w-[150px] shrink-0 text-right">Última visita</div>
          </div>

          {isLoading ? (
            <div role="status" aria-label="Cargando clientes">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} aria-hidden="true" className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0">
                  <div className="ofx-skel h-9 w-9 rounded-full" />
                  <div className="ofx-skel h-4 flex-1 rounded" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <ErrorState onRetry={() => refetch()} message="No pudimos cargar los clientes." />
          ) : clientes.length === 0 ? (
            <EmptyState
              title={debouncedQ ? 'Sin resultados para tu búsqueda' : 'No hay clientes'}
              hint={debouncedQ ? 'Probá con otra búsqueda.' : 'Cargá tu primer cliente para empezar.'}
            />
          ) : (
            clientes.map((c) => (
              <div
                key={c.id}
                role="button"
                tabIndex={refreshing ? -1 : 0}
                aria-disabled={refreshing || undefined}
                aria-label={`Ver ficha de ${c.nombre} ${c.apellido ?? ''}`.trim()}
                onClick={(ev) => {
                  if (!refreshing) {
                    fichaInvoker.current = ev.currentTarget;
                    setFicha(c);
                  }
                }}
                onKeyDown={(ev) => {
                  if (refreshing) return;
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    fichaInvoker.current = ev.currentTarget;
                    setFicha(c);
                  }
                }}
                className={`flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-3 transition last:border-0 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:flex-nowrap sm:gap-3 ${
                  refreshing ? 'cursor-wait opacity-60' : 'cursor-pointer hover:bg-surface-2'
                }`}
              >
                <div className="flex w-full min-w-0 flex-none items-start gap-3 sm:w-auto sm:flex-[1.6] sm:items-center">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary-soft text-[13px] font-extrabold text-primary-soft-fg">
                    {iniciales(c.nombre, c.apellido)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-bold [overflow-wrap:anywhere] sm:truncate" title={`${c.nombre} ${c.apellido ?? ''}`.trim()}>
                      {c.nombre} {c.apellido}
                    </div>
                    <div className="mt-1 space-y-0.5 sm:hidden">
                      <div className="font-mono text-[12.5px] text-text-2 [overflow-wrap:anywhere]">{c.telefono}</div>
                      {c.email && <div className="truncate text-[12px] text-text-3" title={c.email}>{c.email}</div>}
                    </div>
                  </div>
                </div>
                <div className="hidden min-w-0 flex-[1.4] sm:block">
                  <div className="truncate font-mono text-[13px] text-text-2">{c.telefono}</div>
                  <div className="truncate text-[12px] text-text-3">{c.email || '—'}</div>
                </div>
                <div className="font-mono text-[13px] font-bold sm:w-[70px] sm:text-center sm:text-[14px] sm:font-extrabold">
                  {c.equiposCount ?? 0}<span className="font-sans font-normal text-text-2 sm:hidden"> {c.equiposCount === 1 ? 'equipo' : 'equipos'}</span>
                </div>
                <div className="font-mono text-[13px] font-bold text-text-2 sm:w-[110px] sm:shrink-0 sm:text-center">
                  {c.reparacionesCount ?? 0}<span className="font-sans font-normal sm:hidden"> {c.reparacionesCount === 1 ? 'reparación' : 'reparaciones'}</span>
                </div>
                <div className="w-full text-[12.5px] text-text-3 sm:w-[150px] sm:shrink-0 sm:text-right sm:font-mono">
                  <span className="sm:hidden">Última visita: </span><span className="whitespace-nowrap" title={formatDate(c.ultimaVisita)}>{formatDate(c.ultimaVisita)}</span>
                </div>
              </div>
            ))
          )}
        </div>

        <Pagination meta={data?.page} onChange={setPage} disabled={refreshing} />
      </div>

      <ClienteFichaModal
        isOpen={!!ficha}
        cliente={ficha}
        restoreFocusRef={fichaInvoker}
        onClose={() => setFicha(null)}
        onEdit={() => ficha && openEdit(ficha)}
        onDelete={requestDeleteFromFicha}
        canDelete={isAdmin}
        onNuevoEquipo={() => {
          if (ficha) {
            setEquipoFor(ficha);
            setFicha(null);
          }
        }}
      />

      <ClienteFormModal isOpen={formOpen} onClose={() => setFormOpen(false)} editing={editing} />

      <EquipoFormModal
        isOpen={!!equipoFor}
        onClose={() => setEquipoFor(null)}
        editing={null}
        defaultCliente={equipoFor}
      />

      <ConfirmDialog
        isOpen={!!toDelete}
        title="Eliminar cliente"
        message={`¿Seguro que querés eliminar a ${toDelete?.nombre} ${toDelete?.apellido}? Solo se pueden eliminar clientes sin equipos. Esta acción no se puede deshacer.`}
        loading={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onClose={cancelDelete}
      />
    </DashboardLayout>
  );
};
