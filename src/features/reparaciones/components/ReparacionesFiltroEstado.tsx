import { Select } from '../../../components/Select';
import type { Filtro } from '../reparacionesParams';

export interface ChipEstado {
  key: Filtro;
  label: string;
  count?: number;
}

interface Props {
  chips: ChipEstado[];
  filtro: Filtro;
  isMobile: boolean;
  onFiltro: (filtro: Filtro) => void;
}

/** Filtro por estado de la vista lista: un select en mobile y chips con contador en escritorio. */
export const ReparacionesFiltroEstado = ({ chips, filtro, isMobile, onFiltro }: Props) => (
  <>
    {isMobile && (
      <div>
        <label htmlFor="filtro-estado" className="mb-1.5 block text-[13px] font-bold">Estado</label>
        <Select id="filtro-estado" value={filtro} onChange={(event) => onFiltro(event.target.value as Filtro)}>
          {chips.map((item) => <option key={item.key} value={item.key}>{item.label}{item.count != null ? ` · ${item.count}` : ''}</option>)}
        </Select>
      </div>
    )}

    {!isMobile && (
      <div className="flex flex-wrap gap-2 pb-1">
        {chips.map((c) => {
          const active = filtro === c.key;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => onFiltro(c.key)}
              aria-pressed={active}
              className={`min-h-11 whitespace-nowrap rounded-full border px-3 py-1.5 text-[12.5px] font-bold transition ${
                active ? 'border-primary bg-primary text-primary-fg' : 'border-border-strong bg-surface text-text-2 hover:bg-surface-2'
              }`}
            >
              {c.label}
              {c.count != null ? ` · ${c.count}` : ''}
            </button>
          );
        })}
      </div>
    )}
  </>
);
