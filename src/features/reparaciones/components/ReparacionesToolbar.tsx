import { Link } from 'react-router';
import { PageToolbar } from '../../../components/PageToolbar';
import { ModuleInfo } from '../../../components/ModuleInfo';
import { SearchField } from '../../../components/SearchField';
import { SortSelect } from '../../../components/SortSelect';
import { btnGhost, btnPrimary, segmentedButton, segmentedGroup } from '../../../components/ui';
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
  <PageToolbar
    title="Reparaciones"
    info={<ModuleInfo module="reparaciones" />}
    action={(
      <button type="button" className={btnPrimary} onClick={() => onNueva()}>
        <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Nueva reparación
      </button>
    )}
  >
    <div className={`${segmentedGroup} flex`}>
      {REPARACION_VISTAS.map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onVista(v)}
          aria-pressed={vista === v}
          className={segmentedButton(vista === v)}
        >
          {v === 'board' ? 'Etapas' : 'Lista'}
        </button>
      ))}
    </div>

    <Link to="/reparaciones/por-avisar" className={`${btnGhost} shrink-0 hover:text-text`}>
      Por avisar
      {avisosPendientes !== undefined && avisosPendientes > 0 && (
        <span className="rounded-full bg-primary px-2 py-0.5 text-[12px] font-extrabold leading-none text-primary-fg">{avisosPendientes}</span>
      )}
    </Link>

    <SearchField label="Buscar reparaciones" placeholder="Buscar equipo, cliente o falla…" value={q} onChange={onSearch} />

    {vista === 'list' && (
      <SortSelect
        value={sort}
        onChange={onSort}
        options={REPARACION_SORT_OPTIONS}
      />
    )}
  </PageToolbar>
);
