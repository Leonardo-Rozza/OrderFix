import { useMemo, useState } from 'react';
import { Select } from '../../../components/Select';
import { btnGhost, segmentedButton, segmentedGroup } from '../../../components/ui';
import { formatMoney } from '../../../utils/format';
import { ordenarProductos, type OrdenProductos } from '../calculos';
import { enUnidades } from '../textos';
import type { ProductoReporte } from '../types';
import { Barra } from './Barra';
import { Tarjeta } from './Tarjeta';

const VISIBLES = 8;

const ORDENES: { value: OrdenProductos; label: string }[] = [
  { value: 'unidades', label: 'Unidades' },
  { value: 'vendido', label: 'Importe vendido' },
  { value: 'ganancia', label: 'Ganancia' },
  { value: 'enReparaciones', label: 'Usados en reparaciones' },
];

const valorDe = (producto: ProductoReporte, orden: OrdenProductos): string => (
  orden === 'vendido' || orden === 'ganancia' ? formatMoney(producto[orden]) : enUnidades(producto[orden])
);

const detalleDe = (p: ProductoReporte, orden: OrdenProductos): string => [
  p.articuloId === null ? 'Artículo suelto' : p.categoria,
  orden !== 'unidades' && p.unidades > 0 ? enUnidades(p.unidades) : null,
  orden !== 'vendido' && p.unidades > 0 ? formatMoney(p.vendido) : null,
  orden !== 'enReparaciones' && p.enReparaciones > 0 ? `${p.enReparaciones} en reparaciones` : null,
  p.stock === null ? null : p.stock > 0 ? `quedan ${p.stock}` : 'sin stock',
].filter(Boolean).join(', ');

interface Props {
  productos: readonly ProductoReporte[];
  onFiltrar: (articuloId: number) => void;
}

export const RankingProductos = ({ productos, onFiltrar }: Props) => {
  const [masPrimero, setMasPrimero] = useState(true);
  // Sin ventas, lo único que hay para mostrar es lo usado en reparaciones.
  const [orden, setOrden] = useState<OrdenProductos>(() => (productos.some((p) => p.unidades > 0) ? 'unidades' : 'enReparaciones'));
  const [todos, setTodos] = useState(false);
  const filas = useMemo(() => ordenarProductos(productos, orden, masPrimero), [productos, orden, masPrimero]);
  const maximo = Math.max(0, ...filas.map((p) => p[orden] ?? 0));
  const visibles = todos ? filas : filas.slice(0, VISIBLES);
  const sinCosto = orden === 'ganancia' ? productos.filter((p) => p.unidades > 0 && p.unidadesSinCosto > 0).length : 0;
  const titulo = orden === 'enReparaciones' ? 'Los más y los menos usados' : 'Lo más y lo menos vendido';

  return (
    <Tarjeta
      titulo={titulo}
      detalle={`Entre lo que ${orden === 'enReparaciones' ? 'se usó' : 'se vendió'} al menos una vez. Tocá un producto para ver solo sus números.`}
      accion={(
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className={`${segmentedGroup} flex flex-1 sm:flex-none`} role="group" aria-label="Desde dónde ordenar">
            <button type="button" aria-pressed={masPrimero} onClick={() => setMasPrimero(true)} className={`${segmentedButton(masPrimero)} flex-1 sm:flex-none`}>Los que más</button>
            <button type="button" aria-pressed={!masPrimero} onClick={() => setMasPrimero(false)} className={`${segmentedButton(!masPrimero)} flex-1 sm:flex-none`}>Los que menos</button>
          </div>
          <Select aria-label="Ordenar productos por" containerClassName="w-full sm:w-52" value={orden} onChange={(event) => setOrden(event.target.value as OrdenProductos)}>
            {ORDENES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </div>
      )}
    >
      {filas.length === 0 ? (
        <p className="text-[13.5px] text-text-2">
          {orden === 'enReparaciones' ? 'No usaste artículos del inventario en reparaciones en este período.'
            : orden === 'ganancia' && sinCosto > 0 ? 'Falta el costo de lo que vendiste. Cargalo en Inventario y cuenta desde la próxima venta.'
              : 'No hay ventas en este período.'}
        </p>
      ) : (
        <ol className="-mx-2 space-y-1">
          {visibles.map((p, i) => {
            const contenido = (
              <>
                <span className="w-6 shrink-0 pt-px text-right text-[13px] font-bold tabular-nums text-text-3">{i + 1}</span>
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 text-[14px] font-bold text-text [overflow-wrap:anywhere]">{p.nombre}</span>
                    <span className={`shrink-0 text-[14px] font-extrabold tabular-nums ${(p[orden] ?? 0) < 0 ? 'text-danger-fg' : 'text-text'}`}>{valorDe(p, orden)}</span>
                  </span>
                  <Barra valor={p[orden] ?? 0} maximo={maximo} />
                  <span className="block text-[12.5px] text-text-2">{detalleDe(p, orden)}</span>
                </span>
              </>
            );
            const { articuloId } = p;
            return (
              <li key={articuloId ?? `suelto-${p.nombre}`}>
                {articuloId === null ? <div className="flex gap-3 px-2 py-2">{contenido}</div> : (
                  <button
                    type="button"
                    onClick={() => onFiltrar(articuloId)}
                    className="flex w-full touch-manipulation gap-3 rounded-md px-2 py-2 text-left transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-[var(--ring)]"
                  >
                    {contenido}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {filas.length > VISIBLES && (
        <button type="button" aria-expanded={todos} onClick={() => setTodos((ver) => !ver)} className={`${btnGhost} mt-3 w-full sm:w-auto`}>
          {todos ? `Ver solo ${VISIBLES}` : `Ver los ${filas.length}`}
        </button>
      )}
      {filas.length > 0 && sinCosto > 0 && (
        <p className="mt-3 text-[13px] text-text-2">
          {sinCosto === 1 ? 'Un producto no aparece porque le falta el costo en alguna venta.' : `${sinCosto} productos no aparecen porque les falta el costo en alguna venta.`}
        </p>
      )}
    </Tarjeta>
  );
};
