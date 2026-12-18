import { useState } from 'react';
import { DashboardLayout } from '../../../layouts/DashboardLayout';
import { EquipoFormModal } from '../components/EquipoFormModal';
import { EquipoReparacionesModal } from '../components/EquipoReparacionesModal';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { Pagination } from '../../../components/Pagination';
import { SortSelect } from '../../../components/SortSelect';
import { Select } from '../../../components/Select';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { btnPrimary } from '../../../components/ui';
import { BotonConMotivo, MotivoVisible } from '../../../components/BotonConMotivo';
import { iniciales } from '../../../utils/format';
import { useListParams, type UseListParamsOptions } from '../../../hooks/useListParams';
import { usePageBounds } from '../../../hooks/usePageBounds';
import { useEquiposQuery } from '../api/equipos.queries';
import { useDeleteEquipoMutation } from '../api/equipos.mutations';
import { useAuth } from '../../../store/auth.store';
import { TIPOS_EQUIPO, TIPO_EQUIPO_LABEL, tipoEquipoLabel } from '../tipos';
import { normalizeEnumParam, setCanonicalSearchParam } from '../../../lib/urlSearchParams';
import { EQUIPOS_DEFAULT_SORT, LIST_PAGE_SIZE } from '../../../config/lists';
import { motivoNoEliminarEquipo } from '../../../config/clientesReglas';
import type { Equipo, TipoEquipo } from '../types';

const EQUIPO_SORT_OPTIONS = [
  { value: 'id,desc', label: 'Más recientes' },
  { value: 'marca,asc', label: 'Marca A-Z' },
  { value: 'modelo,asc', label: 'Modelo A-Z' },
];

const EQUIPO_LIST_PARAMS = {
  size: LIST_PAGE_SIZE,
  defaultSort: EQUIPOS_DEFAULT_SORT,
  allowedSorts: EQUIPO_SORT_OPTIONS.map(({ value }) => value),
  normalizeParams: (params) => { normalizeEnumParam(params, 'tipo', ['', ...TIPOS_EQUIPO], ''); },
} satisfies UseListParamsOptions;

const clienteLabel = (e: Equipo) =>
  e.clienteNombre ? `${e.clienteNombre} ${e.clienteApellido ?? ''}`.trim() : 'Sin cliente';

const deviceIcon = (
  <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <rect x="6" y="2" width="12" height="20" rx="2.5" />
    <path d="M11 18h2" />
  </svg>
);

export const EquiposPage = () => {
  const { q, onSearch, page, setPage, replacePage, debouncedQ, size, sort, setSort, searchParams, updateSearchParams } = useListParams(EQUIPO_LIST_PARAMS);
  const tipo = (searchParams.get('tipo') || undefined) as TipoEquipo | undefined;
  const { data, isLoading, isError, isFetching, isPlaceholderData, refetch } = useEquiposQuery({ q: debouncedQ, page, size, sort, tipo });
  const { isAdmin } = useAuth();
  const deleteMutation = useDeleteEquipoMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Equipo | null>(null);
  const [toDelete, setToDelete] = useState<Equipo | null>(null);
  const [verReparaciones, setVerReparaciones] = useState<Equipo | null>(null);
  const [motivoTocado, setMotivoTocado] = useState<{ equipoId: number; motivo: string } | null>(null);

  const equipos = data?.content ?? [];
  const refreshing = isFetching && isPlaceholderData;
  usePageBounds(page, replacePage, data?.page, !isPlaceholderData);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (e: Equipo) => {
    setEditing(e);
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

  return (
    <DashboardLayout title="Equipos">
      <div className="ofx-in mx-auto max-w-[1100px] space-y-4">
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full min-w-0 flex-1 sm:min-w-[180px] sm:max-w-[360px]">
            <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="var(--text-3)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
              <path d="m21 21-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z" />
            </svg>
            <input
              type="search"
              aria-label="Buscar equipos"
              value={q}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Buscar por modelo, serie / IMEI o cliente…"
              className="min-h-11 w-full rounded-lg border border-border-strong bg-surface py-2 pl-9 pr-3 text-base text-text outline-none transition placeholder:text-text-3 focus:border-primary focus:ring-[3px] focus:ring-[var(--ring)] sm:min-h-0 sm:text-[13.5px]"
            />
          </div>
          <Select
            aria-label="Filtrar por tipo de equipo"
            value={tipo ?? ''}
            containerClassName="w-full sm:w-[200px]"
            onChange={(event) => updateSearchParams((next) => {
              setCanonicalSearchParam(next, 'tipo', event.target.value, '');
              next.delete('page');
            })}
          >
            <option value="">Todos los tipos</option>
            {TIPOS_EQUIPO.map((value) => <option key={value} value={value}>{TIPO_EQUIPO_LABEL[value]}</option>)}
          </Select>
          <SortSelect
            value={sort}
            onChange={setSort}
            options={EQUIPO_SORT_OPTIONS}
          />
          <button type="button" className={`${btnPrimary} w-full sm:ml-auto sm:w-auto`} onClick={openNew}>
            <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Nuevo equipo
          </button>
        </div>

        {refreshing && (
          <div role="status" className="px-1 text-[12.5px] font-semibold text-text-3">
            Actualizando resultados…
          </div>
        )}

        <div aria-busy={refreshing}>
        {isLoading ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="ofx-skel h-[150px] rounded-2xl" />
            ))}
          </div>
        ) : isError ? (
          <div className="rounded-2xl border border-border bg-surface">
            <ErrorState onRetry={() => refetch()} message="No pudimos cargar los equipos." />
          </div>
        ) : equipos.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface">
            <EmptyState
              title={debouncedQ || tipo ? 'Sin resultados para tu búsqueda' : 'No hay equipos'}
              hint={debouncedQ || tipo ? 'Probá con otra búsqueda o tipo de equipo.' : 'Registrá el primer equipo de un cliente.'}
            />
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
            {equipos.map((e) => {
              const motivoEliminar = motivoNoEliminarEquipo({ isAdmin, reparacionesCount: e.reparacionesCount });
              return (
              <article
                key={e.id}
                className="group relative flex flex-col rounded-2xl border border-border bg-surface p-4 shadow-sm transition hover:border-border-strong"
              >
                <button
                  type="button"
                  aria-label={`Ver reparaciones de ${e.marca} ${e.modelo}`}
                  onClick={() => {
                    if (!refreshing) setVerReparaciones(e);
                  }}
                  disabled={refreshing}
                  className="absolute inset-0 z-0 cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-wait"
                />

                <div className="pointer-events-none relative z-10 flex items-start gap-3 pr-[92px] sm:pr-[68px]">
                  <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-surface-3 text-text-2">{deviceIcon}</span>
                  <div className="min-w-0 flex-1">
                    <div title={`${e.marca} ${e.modelo}`} className="line-clamp-2 break-words text-[15px] font-extrabold leading-snug">
                      {e.marca} {e.modelo}
                    </div>
                    <div className="text-[12px] text-text-3">{e.color || 'Sin color'}</div>
                    <div className="text-[12px] text-text-2">{tipoEquipoLabel(e.tipo)}</div>
                  </div>
                </div>

                <div className="pointer-events-none relative z-10 mt-2.5 break-words font-mono text-[12px] text-text-3">{e.imei ? `Serie / IMEI ${e.imei}` : 'Sin serie / IMEI'}</div>

                <div className="pointer-events-none relative z-10 mt-3 flex items-center gap-2 border-t border-border pt-3">
                  <div className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-extrabold text-primary-soft-fg">
                    {iniciales(e.clienteNombre, e.clienteApellido)}
                  </div>
                  <span className="truncate text-[13px] font-semibold text-text-2">{clienteLabel(e)}</span>
                  {!!e.reparacionesCount && (
                    <span className="ml-auto shrink-0 rounded-full bg-surface-3 px-2 py-0.5 text-[11px] font-bold text-text-3">
                      {e.reparacionesCount} {e.reparacionesCount === 1 ? 'reparación' : 'reparaciones'}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  aria-label="Editar"
                  title="Editar"
                  onClick={() => openEdit(e)}
                  disabled={refreshing}
                  className="absolute right-16 top-4 z-20 grid h-11 w-11 place-items-center rounded-lg border border-border-strong bg-surface text-text-2 opacity-100 transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-wait disabled:opacity-60 sm:h-8 sm:w-8 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 sm:right-[52px]"
                >
                  <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
                  </svg>
                </button>
                <BotonConMotivo
                  aria-label="Eliminar"
                  title="Eliminar"
                  onClick={() => setToDelete(e)}
                  motivo={motivoEliminar}
                  onMotivo={(motivo) => setMotivoTocado(motivo ? { equipoId: e.id, motivo } : null)}
                  disabled={refreshing}
                  className={`absolute right-4 top-4 z-20 grid h-11 w-11 place-items-center rounded-lg border border-border-strong bg-surface opacity-100 transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-wait disabled:opacity-60 sm:h-8 sm:w-8 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 ${
                    motivoEliminar ? 'cursor-not-allowed text-text-3' : 'text-text-2 hover:border-danger hover:text-danger'
                  }`}
                >
                  <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                  </svg>
                </BotonConMotivo>
                {motivoTocado?.equipoId === e.id && (
                  <MotivoVisible motivo={motivoTocado.motivo} className="pointer-events-none relative z-10 mt-3" />
                )}
              </article>
              );
            })}
          </div>
        )}
        </div>

        <Pagination meta={data?.page} onChange={setPage} disabled={refreshing} />
      </div>

      <EquipoFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editing}
      />
      {verReparaciones && <EquipoReparacionesModal equipo={verReparaciones} onClose={() => setVerReparaciones(null)} />}

      <ConfirmDialog
        isOpen={!!toDelete}
        title="Eliminar equipo"
        message={`¿Seguro que querés eliminar ${toDelete?.marca} ${toDelete?.modelo}? Solo se pueden eliminar equipos sin reparaciones. Esta acción no se puede deshacer.`}
        loading={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
    </DashboardLayout>
  );
};
