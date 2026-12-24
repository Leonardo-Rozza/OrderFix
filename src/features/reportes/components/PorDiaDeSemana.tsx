import { useMemo } from 'react';
import { formatMoney } from '../../../utils/format';
import { porDiaDeSemana } from '../calculos';
import { formatDecimal } from '../textos';
import type { DiaDeVentas, Medida } from '../types';
import { Barra } from './Barra';
import { Tarjeta } from './Tarjeta';

export const PorDiaDeSemana = ({ dias, desde, hasta, medida }: { dias: readonly DiaDeVentas[]; desde: string; hasta: string; medida: Medida }) => {
  const semana = useMemo(() => porDiaDeSemana(dias, desde, hasta), [dias, desde, hasta]);
  if (!semana) {
    return (
      <Tarjeta titulo="Qué día se vende más">
        <p className="text-[13.5px] text-text-2">Elegí un período de dos semanas o más para comparar los días entre sí.</p>
      </Tarjeta>
    );
  }
  const maximo = Math.max(...semana.map((d) => d[medida]));
  return (
    <Tarjeta titulo="Qué día se vende más" detalle="Promedio de cada día de la semana.">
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
