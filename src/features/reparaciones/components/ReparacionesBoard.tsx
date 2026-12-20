import { useState } from 'react';
import { useIsFetching } from '@tanstack/react-query';
import { queryKeys } from '../../../api/queryKeys';
import { FASES, faseDe, getEstadoMeta, type FaseMeta } from '../../../config/estados';
import type { EstadoReparacion, Reparacion } from '../types';
import { GuiaEtapasModal } from './GuiaEtapasModal';
import { ReparacionesEstadoZona } from './ReparacionesEstadoZona';

/* Sólo la etapa elegida monta consultas de órdenes. Los contadores pertenecen
   al conjunto completo del servidor, aunque haya páginas sin cargar. */
export const ReparacionesBoard = ({
  q, fase, counts, countsLoading, countsFetching, onSelectFase,
  transitionsDisabled, onOpen, onAdvance, onChangeState,
}: {
  q: string;
  fase: FaseMeta;
  counts: Partial<Record<EstadoReparacion, number>> | undefined;
  countsLoading: boolean;
  countsFetching: boolean;
  onSelectFase: (key: string) => void;
  transitionsDisabled: boolean;
  onOpen: (id: number) => void;
  onAdvance: (r: Reparacion) => void;
  onChangeState: (r: Reparacion) => void;
}) => {
  const boardFetching = useIsFetching({ queryKey: queryKeys.reparaciones.boards });
  const boardTransitionsDisabled = transitionsDisabled || boardFetching > 0;
  // While an advance button is pointed at, the stage it leads to is marked in the strip.
  const [destino, setDestino] = useState<EstadoReparacion | null>(null);
  const faseDestino = destino ? faseDe(destino) : undefined;
  const [guiaAbierta, setGuiaAbierta] = useState(false);

  return (
    <div role="region" aria-label="Reparaciones por etapas" className="min-w-0 space-y-5">
      <div role="group" aria-label="Etapas de reparación" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        {FASES.map((item, index) => {
          const known = item.estados.every((estado) => counts?.[estado] !== undefined);
          const count = known ? item.estados.reduce((sum, estado) => sum + counts![estado]!, 0) : undefined;
          const active = item.key === fase.key;
          const esDestino = faseDestino?.key === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              aria-controls="ordenes-etapa"
              data-fase={item.key}
              data-destino={esDestino ? 'true' : undefined}
              aria-label={`${item.label}: ${countsLoading ? 'cargando' : count === undefined ? 'cantidad no disponible' : `${count} reparaciones`}`}
              onClick={() => onSelectFase(item.key)}
              className={`relative min-w-0 rounded-xl border px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] ${active ? 'border-primary bg-primary-soft text-primary-soft-fg' : 'border-border bg-surface text-text-2 hover:border-border-strong hover:bg-surface-2'} ${esDestino ? 'border-dashed' : ''}`}
              style={esDestino && destino ? { borderColor: getEstadoMeta(destino).cssVar } : undefined}
            >
              <span className="block text-[13px] font-bold">{item.label}</span>
              {countsLoading ? <span aria-hidden="true" className="ofx-skel mt-2 block h-7 w-10 rounded" /> : <span data-fase-numero className="mt-1 block w-fit font-mono text-2xl font-extrabold tabular-nums">{count ?? '—'}</span>}
              {/* The strip reads as a path: a small arrow in the gap to the next stage, when all six share a row. */}
              {index < FASES.length - 1 && (
                <svg aria-hidden="true" viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute -right-[11px] top-1/2 z-10 hidden -translate-y-1/2 text-text-3 xl:block">
                  <path d="m9 6 6 6-6 6" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={`fase-${fase.key}`} className="text-lg font-extrabold">{fase.label}</h2>
        <span className="text-[13px] text-text-3">{q.trim() ? `Resultados para “${q.trim()}”` : fase.descripcion}</span>
        <button
          type="button"
          onClick={() => setGuiaAbierta(true)}
          className="-my-2 min-h-11 rounded-lg px-1 text-[13px] font-bold text-primary underline underline-offset-4 transition hover:text-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:my-0 sm:min-h-0"
        >
          ¿Cómo avanza una reparación?
        </button>
        {countsFetching && !countsLoading && <span role="status" className="text-[12px] text-text-3">Actualizando contadores…</span>}
      </div>
      <div id="ordenes-etapa" aria-labelledby={`fase-${fase.key}`} className={`grid min-w-0 items-start gap-4 ${fase.estados.length === 3 ? 'xl:grid-cols-3' : fase.estados.length === 2 ? 'xl:grid-cols-2' : ''}`}>
        {fase.estados.map((estado) => (
          <ReparacionesEstadoZona
            key={estado}
            meta={getEstadoMeta(estado)} q={q}
            cardColumns={fase.estados.length === 1 ? 'sm:grid-cols-2 xl:grid-cols-3' : 'sm:grid-cols-2 xl:grid-cols-1'}
            transitionsDisabled={boardTransitionsDisabled}
            openDisabled={transitionsDisabled}
            onOpen={onOpen} onAdvance={onAdvance} onChangeState={onChangeState}
            onPreviewAvance={setDestino}
          />
        ))}
      </div>
      <GuiaEtapasModal isOpen={guiaAbierta} onClose={() => setGuiaAbierta(false)} />
    </div>
  );
};
