import { Link } from 'react-router';
import { SortSelect } from '../../../components/SortSelect';
import { btnPrimary } from '../../../components/ui';
import { REPARACION_SORT_OPTIONS, REPARACION_VISTAS, type Vista } from '../reparacionesParams';

interface Props {
  vista: Vista;
  onVista: (vista: Vista) => void;
  q: string;
  onSearch: (q: string) => void;
  sort: string | undefined;
  onSort: (sort: string) => void;
  onNueva: () => void;
  /** Clientes por avisar (del tablero de Inicio). Desconocido o 0: la entrada queda, sin número. */
  avisosPendientes?: number;
}

/** Vista (etapas o lista), búsqueda, orden (sólo en lista) y alta de una reparación nueva. */
export const ReparacionesToolbar = ({ vista, onVista, q, onSearch, sort, onSort, onNueva, avisosPendientes }: Props) => (
  <div className="flex flex-wrap items-center gap-3">
    <div className="flex rounded-lg bg-surface-3 p-1">
      {REPARACION_VISTAS.map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onVista(v)}
          aria-pressed={vista === v}
          className={`min-h-11 rounded-md px-3.5 py-1.5 text-[13px] font-bold transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] ${
            vista === v ? 'bg-surface text-text shadow-sm' : 'text-text-2'
          }`}
        >
          {v === 'board' ? 'Etapas' : 'Lista'}
        </button>
      ))}
    </div>

    <Link
      to="/reparaciones/por-avisar"
      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-border-strong bg-surface px-3.5 text-[13px] font-bold text-text transition hover:bg-surface-2 hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
    >
      Por avisar
      {avisosPendientes !== undefined && avisosPendientes > 0 && (
        <span className="rounded-full bg-primary px-2 py-0.5 text-[12px] font-extrabold leading-none text-primary-fg">{avisosPendientes}</span>
      )}
    </Link>

    <div className="relative w-full sm:ml-auto sm:w-auto sm:min-w-[180px] sm:max-w-[320px] sm:flex-1">
      <svg viewBox="0 0 24 24" width={17} height={17} fill="none" stroke="var(--text-3)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
        <path d="m21 21-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z" />
      </svg>
      <input
        type="search"
        aria-label="Buscar reparaciones"
        value={q}
        onChange={(e) => onSearch(e.target.value)}
        placeholder="Buscar equipo, cliente o problema…"
        className="min-h-11 w-full rounded-lg border border-border-strong bg-surface py-2 pl-9 pr-3 text-base text-text outline-none transition placeholder:text-text-3 focus:border-primary focus:ring-[3px] focus:ring-[var(--ring)] sm:min-h-0 sm:text-[13.5px]"
      />
    </div>

    {vista === 'list' && (
      <SortSelect
        value={sort}
        onChange={onSort}
        options={REPARACION_SORT_OPTIONS}
      />
    )}

    <button type="button" className={`${btnPrimary} w-full sm:w-auto`} onClick={() => onNueva()}>
      <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 5v14M5 12h14" />
      </svg>
      Nueva reparación
    </button>
  </div>
);
