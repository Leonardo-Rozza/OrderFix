import { useMemo } from 'react';
import { formatMoney } from '../../../utils/format';
import { diasCompletos, porDiaDeSemana } from '../calculos';
import { periodoEnPalabras } from '../fechas';
import { formatDecimal } from '../textos';
import type { Medida, ReporteProductos } from '../types';
import { Barra } from './Barra';
import { Tarjeta } from './Tarjeta';

export const PorDiaDeSemana = ({ reporte, medida }: { reporte: ReporteProductos; medida: Medida }) => {
  const completos = useMemo(() => diasCompletos(reporte), [reporte]);
  const semana = useMemo(() => completos && porDiaDeSemana(reporte.dias, completos.desde, completos.hasta), [reporte, completos]);
  if (!completos || !semana) {
    return (
      <Tarjeta titulo="Qué día se vende más">
        <p className="text-[13.5px] text-text-2">Hacen falta tres semanas completas con ventas registradas para comparar los días entre sí. Probá con un período más largo.</p>
      </Tarjeta>
    );
  }
  const maximo = Math.max(...semana.map((d) => d[medida]));
  return (
    <Tarjeta titulo="Qué día se vende más" detalle={`Promedio ${periodoEnPalabras(completos.desde, completos.hasta)}, contando los días sin ventas.`}>
      <ul className="space-y-2.5">
        {semana.map((d) => (
          <li key={d.nombre} className="grid grid-cols-[5.25rem_minmax(0,1fr)_auto] items-center gap-3 text-[13.5px]">
            <span className="text-text-2">{d.nombre}</span>
            <Barra valor={d[medida]} maximo={maximo} />
            <span className={`text-right tabular-nums ${d[medida] === maximo ? 'font-extrabold text-text' : 'text-text-2'}`}>
              {medida === 'vendido' ? formatMoney(Math.round(d.vendido)) : formatDecimal(d.unidades)}
            </span>
          </li>
        ))}
      </ul>
    </Tarjeta>
  );
};
