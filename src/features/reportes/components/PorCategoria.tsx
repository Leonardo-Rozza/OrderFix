import { useMemo } from 'react';
import type { FiltroReporte } from '../../../api/queryKeys';
import { btnGhost } from '../../../components/ui';
import { porCategoria } from '../calculos';
import { contar, formatMedida } from '../textos';
import type { Medida, ProductoReporte } from '../types';
import { Barra } from './Barra';
import { Tarjeta } from './Tarjeta';

interface Props {
  productos: readonly ProductoReporte[];
  medida: Medida;
  onFiltrar: (filtro: FiltroReporte) => void;
  /** Sin permiso para modificar el inventario no se ofrece. */
  onOrganizar?: () => void;
}

const fila = 'grid w-full gap-1.5 rounded-md px-2 py-1.5 text-left';

export const PorCategoria = ({ productos, medida, onFiltrar, onOrganizar }: Props) => {
  const filas = useMemo(() => porCategoria(productos, medida), [productos, medida]);
  const maximo = Math.max(0, ...filas.map((f) => f[medida]));
  const sin = productos.filter((p) => p.articuloId !== null && p.categoria === null).length;
  return (
    <Tarjeta titulo="Por categoría" detalle="Tocá una para ver solo sus productos.">
      <ul className="-mx-2 max-h-[22rem] space-y-1 overflow-y-auto">
        {filas.map((f) => {
          const contenido = (
            <>
              <span className="flex items-baseline justify-between gap-3 text-[13.5px]">
                <span className="min-w-0 font-semibold text-text [overflow-wrap:anywhere]">{f.nombre}</span>
                <span className="shrink-0 tabular-nums text-text-2">{formatMedida(f[medida], medida)}</span>
              </span>
              <Barra valor={f[medida]} maximo={maximo} />
            </>
          );
          return (
            <li key={`${f.tipo}-${f.nombre}`}>
              {f.tipo === 'sueltos' ? <div className={fila}>{contenido}</div> : (
                <button
                  type="button"
                  onClick={() => onFiltrar(f.tipo === 'sin' ? { sinCategoria: true } : { categoria: f.nombre })}
                  className={`${fila} min-h-11 touch-manipulation transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-[var(--ring)]`}
                >
                  {contenido}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {sin > 0 && onOrganizar && (
        <div className="mt-4 border-t border-border pt-3">
          <p className="text-[13px] text-text-2">{contar(sin, 'producto de este período no tiene categoría.', 'productos de este período no tienen categoría.')}</p>
          <button type="button" onClick={onOrganizar} className={`${btnGhost} mt-2 w-full sm:w-auto`}>Organizar categorías</button>
        </div>
      )}
    </Tarjeta>
  );
};
