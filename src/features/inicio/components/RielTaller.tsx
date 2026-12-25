import { useId, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { ErrorState } from '../../../components/ErrorState';
import { ESTADOS_LIST, FASES, getEstadoMeta, type FaseMeta } from '../../../config/estados';
import type { DashboardStats } from '../../../types';
import type { EstadoReparacion } from '../../reparaciones';
import { useRielMotion } from '../useRielMotion';
import '../riel.css';

interface Props {
  counts: DashboardStats['reparacionesPorEstado'] | undefined;
  total: number | undefined;
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
  onRetry: () => void;
}

type Counts = NonNullable<Props['counts']>;

/** Past this many, one tag per device is no longer readable: the number already tells the rest. */
const MAX_ETIQUETAS = 36;
/** With few devices the tags have room for the hole and a slight tilt. */
const POCAS = 8;
/** Deterministic tilt, so the rail does not jump on every render. */
const GIROS = [-2.5, 1.5, -1, 2.5, 0.5, -2, 2, -0.5];

const faseCount = (fase: FaseMeta, counts: Counts) =>
  fase.estados.reduce((sum, estado) => sum + (counts[estado] ?? 0), 0);

interface Grupo { estado: EstadoReparacion; cantidad: number; color: string; hueca: boolean }

/** States present in a stage. Two states that share a colour are told apart by an outlined tag. */
const gruposDe = (fase: FaseMeta, counts: Counts): Grupo[] => {
  const usados = new Set<string>();
  return fase.estados.flatMap((estado) => {
    const cantidad = counts[estado] ?? 0;
    const color = getEstadoMeta(estado).cssVar;
    const hueca = usados.has(color);
    usados.add(color);
    return cantidad > 0 ? [{ estado, cantidad, color, hueca }] : [];
  });
};

/** One tag per device; past the limit they are scaled down, but every state keeps at least one. */
const etiquetasDe = (grupos: Grupo[]) => {
  const total = grupos.reduce((sum, g) => sum + g.cantidad, 0);
  const escala = Math.min(1, MAX_ETIQUETAS / total);
  return grupos.flatMap((g) =>
    Array.from({ length: Math.max(1, Math.round(g.cantidad * escala)) }, () => g));
};

const Etiquetas = ({ fase, counts }: { fase: FaseMeta; counts: Counts }) => {
  const etiquetas = etiquetasDe(gruposDe(fase, counts));
  const pocas = etiquetas.length <= POCAS;
  return (
    <div data-testid={`riel-${fase.key}`} data-riel-packed={pocas ? undefined : ''} aria-hidden="true" className={`riel-etiquetas ${pocas ? 'riel-pocas' : ''}`}>
      {etiquetas.length === 0 && <span data-riel-tag="" className="riel-gancho" />}
      {etiquetas.map(({ color, hueca }, i) => (
        <span
          key={i}
          data-riel-tag=""
          className={`riel-etiqueta ${hueca ? 'riel-hueca' : ''}`}
          style={{ '--color': color, '--giro': `${pocas ? GIROS[i % GIROS.length] : 0}deg` } as CSSProperties}
        />
      ))}
    </div>
  );
};

/** Says what each colour is, only where a stage mixes more than one state. */
const Desglose = ({ fase, counts }: { fase: FaseMeta; counts: Counts }) => {
  const grupos = gruposDe(fase, counts);
  if (grupos.length < 2) return null;
  return (
    <ul className="riel-desglose">
      {grupos.map(({ estado, cantidad, color, hueca }) => (
        <li key={estado} className="flex items-baseline gap-1.5">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-[2px]"
            style={hueca ? { boxShadow: `inset 0 0 0 1.5px ${color}` } : { background: color }}
          />
          {getEstadoMeta(estado).label} <span className="font-bold text-text">{cantidad}</span>
        </li>
      ))}
    </ul>
  );
};

/**
 * Devices in the workshop, hanging from a rail as repair tags: one per device, by stage.
 * Closed repairs are a plain number, because they are no longer in the workshop.
 */
export const RielTaller = ({ counts, total, isLoading, isError, error, onRetry }: Props) => {
  const [expanded, setExpanded] = useState(false);
  const headingId = useId();
  const detailsId = useId();
  const enTaller = counts ? FASES.filter((f) => f.key !== 'CERRADAS').reduce((sum, f) => sum + faseCount(f, counts), 0) : 0;
  const listo = !isLoading && !isError && counts && total !== undefined;
  const { scope, nudge } = useRielMotion(Boolean(listo));

  return (
    <section aria-labelledby={headingId} aria-busy={isLoading} className="min-w-0">
      <h2 id={headingId} className="sr-only">Reparaciones por estado</h2>
      {isLoading ? (
        <div role="status" aria-label="Cargando reparaciones por estado" className="riel">
          {FASES.map((fase) => (
            <div key={fase.key} aria-hidden="true" className="riel-fase">
              <div className="riel-etiquetas" />
              <div className="riel-dato"><div className="ofx-skel h-9 w-24 rounded" /></div>
            </div>
          ))}
        </div>
      ) : !listo ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          <ErrorState error={error} onRetry={onRetry} message="No pudimos cargar la distribución por estado." />
        </div>
      ) : (
        <div ref={scope}>
          <dl className={`riel ${enTaller === 0 ? 'riel-vacio' : ''}`}>
            {FASES.map((fase) => {
              const count = faseCount(fase, counts);
              const cerradas = fase.key === 'CERRADAS';
              return (
                <div
                  key={fase.key}
                  data-riel-fase=""
                  className={`riel-fase ${cerradas ? 'riel-cerradas' : ''}`}
                  onPointerEnter={cerradas ? undefined : nudge}
                >
                  {!cerradas && <span data-riel-bar="" aria-hidden="true" className="riel-barra" />}
                  {cerradas ? <div aria-hidden="true" className="riel-etiquetas" /> : <Etiquetas fase={fase} counts={counts} />}
                  <div className="riel-dato">
                    <dt className="text-[15px] font-semibold">
                      <Link
                        to={`/reparaciones?vista=board&etapa=${fase.key}`}
                        className="riel-link text-text hover:text-text"
                      >
                        {fase.label}
                      </Link>
                    </dt>
                    <dd className={`order-first m-0 font-display text-[28px] leading-none lg:text-[40px] ${count === 0 || cerradas ? 'text-text-3' : ''}`}>{count}</dd>
                  </div>
                  {!cerradas && <Desglose fase={fase} counts={counts} />}
                </div>
              );
            })}
          </dl>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4">
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={detailsId}
              onClick={() => setExpanded((value) => !value)}
              className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-[13.5px] font-bold text-primary transition hover:text-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
            >
              {expanded ? 'Ver menos' : 'Ver todos los estados'}
              <svg aria-hidden="true" viewBox="0 0 20 20" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.8} className={expanded ? 'rotate-180' : ''}>
                <path d="m5 7.5 5 5 5-5" />
              </svg>
            </button>
            <p className="m-0 text-[13.5px] text-text-2">
              Total histórico <span className="font-bold text-text">{total}</span>
            </p>
          </div>
          <div id={detailsId} hidden={!expanded}>
            {expanded && (
              <div className="mt-1 grid gap-x-2 rounded-2xl border border-border bg-surface p-2 shadow-sm sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {ESTADOS_LIST.map((meta) => (
                  <Link
                    key={meta.key}
                    to={`/reparaciones?vista=list&estado=${meta.key}`}
                    className="flex min-h-11 items-center gap-2 rounded-md px-2.5 py-2 text-[14px] text-text transition hover:bg-surface-2 hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
                  >
                    <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: meta.cssVar }} />
                    <span className="min-w-0 flex-1 font-semibold">{meta.label}</span>
                    <span className="font-bold">{counts[meta.key] ?? 0}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
