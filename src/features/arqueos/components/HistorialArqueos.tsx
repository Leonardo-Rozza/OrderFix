import { useState } from 'react';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { Pagination } from '../../../components/Pagination';
import { card } from '../../../components/ui';
import { LIST_PAGE_SIZE } from '../../../config/lists';
import { motivoSoloLectura } from '../../../config/planReglas';
import { usePageBounds } from '../../../hooks/usePageBounds';
import { useUrlSearchParams } from '../../../hooks/useUrlSearchParams';
import { normalizeNonNegativeIntegerParam } from '../../../lib/urlSearchParams';
import { formatDateTime, formatMoney } from '../../../utils/format';
import { useArqueosQuery } from '../api/arqueos.queries';
import { resultado } from '../cuenta';
import type { Arqueo } from '../types';
import { AnularArqueoModal } from './AnularArqueoModal';
import { ArqueoDetalleModal } from './ArqueoDetalleModal';

const normalizar = (params: URLSearchParams) => normalizeNonNegativeIntegerParam(params, 'page');

const Fila = ({ arqueo, conQuien, onAbrir }: { arqueo: Arqueo; conQuien: boolean; onAbrir: () => void }) => {
  const anulado = arqueo.estado === 'ANULADO';
  const final = !anulado && arqueo.diferencia !== null ? resultado(arqueo.diferencia) : null;
  return (
    <li className="border-b border-border last:border-0">
      <button
        type="button"
        onClick={onAbrir}
        className="flex w-full touch-manipulation items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-[var(--ring)]"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 text-[14px] font-bold">
            {arqueo.tipo === 'INICIO' ? 'Inicio' : 'Cierre'}
            {anulado && <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[11.5px] font-bold text-danger-fg">Anulado</span>}
          </span>
          {arqueo.nota && <span className="block truncate text-[13px] text-text-2">{arqueo.nota}</span>}
          <span className="block text-[12.5px] text-text-3">{[formatDateTime(arqueo.hasta), conQuien && arqueo.registradoPor].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block font-mono text-[14.5px] font-extrabold ${anulado ? 'text-text-3 line-through' : ''}`}>{formatMoney(arqueo.contado)}</span>
          {final && <span className={`block text-[12.5px] font-bold ${final.tono}`}>{final.texto}</span>}
        </span>
      </button>
    </li>
  );
};

interface Props {
  isAdmin: boolean;
  lecturaPlan: boolean;
  /** Sin empezar y sin nada anulado no hay historial que mostrar. */
  iniciado: boolean;
}

/** Los conteos, del más nuevo al más viejo. Un empleado ve los suyos de hoy, sin el resultado. */
export const HistorialArqueos = ({ isAdmin, lecturaPlan, iniciado }: Props) => {
  const { searchParams, updateSearchParams } = useUrlSearchParams(normalizar);
  const page = Number(searchParams.get('page') ?? 0);
  const { data, isLoading, isError, isFetching, isPlaceholderData, refetch } = useArqueosQuery({ page, size: LIST_PAGE_SIZE });
  const actualizando = isFetching && isPlaceholderData;
  const [abierto, setAbierto] = useState<Arqueo | null>(null);
  const [anulando, setAnulando] = useState(false);
  const irAPagina = (nueva: number, replace = false) => updateSearchParams((next) => { next.set('page', String(nueva)); }, { replace });
  usePageBounds(page, (nueva) => irAPagina(nueva, true), data?.page, !isPlaceholderData);
  const cerrar = () => {
    setAbierto(null);
    setAnulando(false);
  };
  const motivoSinAnular = lecturaPlan ? motivoSoloLectura(isAdmin)
    : abierto?.puedeAnular ? null
      : isAdmin ? 'Solo se puede anular el último, porque los siguientes empiezan con lo que quedó en este.'
        : 'Solo se puede anular el último y hasta 10 minutos después. Pedile a un administrador que lo anule.';

  if (!iniciado && !data?.content.length) return null;
  return (
    <div className="min-w-0 space-y-4">
      <section aria-labelledby="historial-caja" aria-busy={isLoading || actualizando} className={`${card} overflow-hidden`}>
        <h2 id="historial-caja" className="border-b border-border px-4 py-3 text-[15px] font-extrabold">{isAdmin ? 'Historial de cierres' : 'Tus cierres de hoy'}</h2>
        {isLoading ? (
          <div role="status" aria-label="Cargando cierres">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} aria-hidden="true" className="border-b border-border px-4 py-4 last:border-0"><div className="ofx-skel h-4 rounded" /></div>
            ))}
          </div>
        ) : isError ? (
          <ErrorState onRetry={() => void refetch()} message="No pudimos cargar los cierres." />
        ) : !data?.content.length ? (
          <EmptyState title={isAdmin ? 'Todavía no hay cierres' : 'Todavía no cerraste la caja hoy'} hint="Cuando cierres la caja, queda acá." />
        ) : (
          <ul>{data.content.map((arqueo) => <Fila key={arqueo.id} arqueo={arqueo} conQuien={isAdmin} onAbrir={() => setAbierto(arqueo)} />)}</ul>
        )}
      </section>
      <Pagination meta={isError ? undefined : data?.page} onChange={(nueva) => irAPagina(nueva)} disabled={actualizando} />
      {abierto && !anulando && <ArqueoDetalleModal arqueo={abierto} motivoSinAnular={motivoSinAnular} onClose={cerrar} onAnular={() => setAnulando(true)} />}
      {abierto && anulando && <AnularArqueoModal arqueo={abierto} onClose={() => setAnulando(false)} onAnulado={cerrar} />}
    </div>
  );
};
