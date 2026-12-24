import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { agruparDias, escala, type Paso, type PuntoDeVentas } from '../calculos';
import { conMayuscula, diaCompleto, diaYMes, periodoEnPalabras } from '../fechas';
import { nombreMesCapitalizado } from '../../ganancias/mes';
import { enUnidades, formatEje, formatMedida } from '../textos';
import { formatMoney } from '../../../utils/format';
import type { DiaDeVentas, Medida } from '../types';
import { Tarjeta } from './Tarjeta';

const TITULOS: Record<Paso, string> = { dia: 'Ventas por día', semana: 'Ventas por semana', mes: 'Ventas por mes' };
const MEJORES: Record<Paso, string> = { dia: 'Mejor día', semana: 'Mejor semana', mes: 'Mejor mes' };

const nombreDe = ({ desde, hasta }: PuntoDeVentas, paso: Paso): string => (
  paso === 'dia' ? conMayuscula(diaCompleto(desde))
    : paso === 'mes' ? `${nombreMesCapitalizado(desde.slice(0, 7))} ${desde.slice(0, 4)}`
      : conMayuscula(periodoEnPalabras(desde, hasta))
);
const etiquetaCorta = ({ desde }: PuntoDeVentas, paso: Paso): string => (
  paso === 'mes' ? nombreMesCapitalizado(desde.slice(0, 7)).slice(0, 3) : paso === 'dia' ? String(Number(desde.slice(8))) : `${Number(desde.slice(8))}/${Number(desde.slice(5, 7))}`
);

interface Props {
  dias: readonly DiaDeVentas[];
  desde: string;
  hasta: string;
  medida: Medida;
}

/**
 * Columnas del período. Lo que se señala con el mouse, el dedo o las flechas se lee arriba, siempre en el mismo
 * lugar: en el celular un globo quedaría tapado por el dedo. Sin señalar nada, muestra el mejor.
 */
export const VentasPorDia = ({ dias, desde, hasta, medida }: Props) => {
  const { paso, puntos } = useMemo(() => agruparDias(dias, desde, hasta), [dias, desde, hasta]);
  const [senalado, setSenalado] = useState<string | null>(null);
  const columnas = useRef(new Map<number, HTMLButtonElement>());

  const maximo = Math.max(...puntos.map((p) => p[medida]));
  const marcas = escala(maximo);
  const tope = marcas[marcas.length - 1];
  const mejor = puntos.reduce((a, b, i) => (b[medida] > puntos[a][medida] ? i : a), 0);
  const indice = puntos.findIndex((p) => p.desde === senalado);
  const activo = indice >= 0 ? indice : mejor;
  const punto = puntos[activo];
  // Con muchas columnas las fechas se pisarían: se escribe una de cada tantas.
  const cada = Math.ceil(puntos.length / 8);

  const onKeyDown = (event: KeyboardEvent) => {
    const destino = event.key === 'ArrowRight' ? Math.min(activo + 1, puntos.length - 1)
      : event.key === 'ArrowLeft' ? Math.max(activo - 1, 0)
        : event.key === 'Home' ? 0
          : event.key === 'End' ? puntos.length - 1
            : null;
    if (destino === null) return;
    event.preventDefault();
    columnas.current.get(destino)?.focus();
  };

  return (
    <Tarjeta titulo={TITULOS[paso]}>
      <p className="text-[13px] text-text-2">
        {activo === mejor && `${MEJORES[paso]}: `}{nombreDe(punto, paso)}
        <span className="mt-0.5 block text-[18px] font-extrabold text-text">
          {formatMedida(punto[medida], medida)}
          <span className="ml-2 text-[13px] font-semibold text-text-2">{medida === 'vendido' ? enUnidades(punto.unidades) : formatMoney(punto.vendido)}</span>
        </span>
      </p>
      <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
        <div aria-hidden="true" className="relative h-44 w-14 text-right text-[11.5px] tabular-nums text-text-3">
          {marcas.map((marca) => (
            <span key={marca} className="absolute right-0 translate-y-1/2 whitespace-nowrap leading-none" style={{ bottom: `${(marca / tope) * 100}%` }}>{formatEje(marca, medida)}</span>
          ))}
        </div>
        <div className="relative h-44">
          {marcas.map((marca) => (
            <span key={marca} aria-hidden="true" className="absolute inset-x-0 border-t border-border" style={{ bottom: `${(marca / tope) * 100}%` }} />
          ))}
          <div role="group" aria-label={`${TITULOS[paso]}. Con las flechas pasás de una a otra.`} onKeyDown={onKeyDown} onMouseLeave={() => setSenalado(null)} className="absolute inset-0 flex">
            {puntos.map((p, i) => (
              <button
                key={p.desde}
                ref={(node) => {
                  if (node) columnas.current.set(i, node);
                  else columnas.current.delete(i);
                }}
                type="button"
                tabIndex={i === activo ? 0 : -1}
                aria-label={`${nombreDe(p, paso)}: ${formatMoney(p.vendido)}, ${enUnidades(p.unidades)}`}
                onMouseEnter={() => setSenalado(p.desde)}
                onFocus={() => setSenalado(p.desde)}
                onClick={() => setSenalado(p.desde)}
                // La columna entera responde, no solo la barra: un día flojo también se puede tocar.
                className={`ofx-chart-col flex h-full min-w-0 flex-1 cursor-default items-end justify-center rounded-t-sm px-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${i === indice ? 'bg-surface-3' : ''}`}
              >
                <span
                  className={`block w-full max-w-6 rounded-t-[4px] bg-chart ${indice >= 0 && i !== indice ? 'opacity-55' : ''}`}
                  style={{ height: `${(p[medida] / tope) * 100}%` }}
                />
              </button>
            ))}
          </div>
        </div>
        <span />
        <div aria-hidden="true" className="mt-1.5 flex h-4 text-[11.5px] text-text-3">
          {puntos.map((p, i) => (
            <span key={p.desde} className="flex min-w-0 flex-1 justify-center"><span className="whitespace-nowrap">{i % cada === 0 ? etiquetaCorta(p, paso) : ''}</span></span>
          ))}
        </div>
      </div>
      <details className="mt-3 text-[13px]">
        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-md font-bold text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-8">Ver en una tabla</summary>
        <div className="mt-2 max-h-72 overflow-y-auto">
          <table className="w-full text-left">
            <thead className="text-text-2"><tr><th className="py-1.5 font-bold">Fecha</th><th className="py-1.5 text-right font-bold">Unidades</th><th className="py-1.5 text-right font-bold">Vendido</th></tr></thead>
            <tbody>
              {puntos.filter((p) => p.unidades > 0).map((p) => (
                <tr key={p.desde} className="border-t border-border">
                  <td className="py-1.5">{paso === 'semana' ? `${diaYMes(p.desde)} al ${diaYMes(p.hasta)}` : nombreDe(p, paso)}</td>
                  <td className="py-1.5 text-right tabular-nums">{p.unidades}</td>
                  <td className="py-1.5 text-right tabular-nums">{formatMoney(p.vendido)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Tarjeta>
  );
};
