import type { ReactNode } from 'react';
import { card } from '../../../components/ui';
import { formatMoney } from '../../../utils/format';
import { variacion } from '../calculos';
import { periodoEnPalabras } from '../fechas';
import { conSigno } from '../resumen';
import { enUnidades } from '../textos';
import type { ReporteProductos } from '../types';

const Kpi = ({ titulo, cambio, children }: { titulo: string; cambio: number | null; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-[12.5px] font-bold text-text-2">{titulo}</dt>
    <dd className="mt-1 text-[20px] font-extrabold leading-tight text-text [overflow-wrap:anywhere] sm:text-[24px]">{children}</dd>
    {cambio !== null && (
      <dd className={`mt-1 text-[13px] font-bold ${cambio > 0 ? 'text-success' : cambio < 0 ? 'text-danger-fg' : 'text-text-2'}`}>
        {cambio === 0 ? 'Igual' : conSigno(cambio)}
      </dd>
    )}
  </div>
);

export const KpisReporte = ({ reporte: { totales, anterior } }: { reporte: ReporteProductos }) => {
  const antes = anterior.totales;
  const promedio = (t: typeof totales) => (t.ventas > 0 ? t.vendido / t.ventas : null);
  const perdida = totales.ganancia !== null && totales.ganancia < 0;
  // Con costos faltantes en un período y no en el otro, comparar las ganancias engañaría.
  const gananciaComparable = totales.unidadesSinCosto === 0 && antes.unidadesSinCosto === 0;
  const actual = promedio(totales);
  return (
    <section aria-label="Resumen de ventas" className={`${card} p-4 sm:p-5`}>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-5">
        <Kpi titulo="Vendido" cambio={variacion(totales.vendido, antes.vendido)}>{formatMoney(Math.round(totales.vendido))}</Kpi>
        <Kpi titulo="Unidades" cambio={variacion(totales.unidades, antes.unidades)}>{totales.unidades}</Kpi>
        <Kpi titulo="Ventas" cambio={variacion(totales.ventas, antes.ventas)}>{totales.ventas}</Kpi>
        <Kpi titulo="Promedio por venta" cambio={variacion(actual, promedio(antes))}>{actual === null ? '—' : formatMoney(Math.round(actual))}</Kpi>
        <Kpi titulo={perdida ? 'Pérdida' : 'Ganancia'} cambio={gananciaComparable && !perdida ? variacion(totales.ganancia, antes.ganancia) : null}>
          {totales.ganancia === null
            ? <span className="text-[14px] font-semibold text-text-2">{totales.ventas === 0 ? '—' : 'Falta el costo de lo que vendiste'}</span>
            : formatMoney(Math.round(Math.abs(totales.ganancia)))}
        </Kpi>
      </dl>
      <p className="mt-4 border-t border-border pt-3 text-[13px] text-text-2">
        {antes.ventas === 0
          ? `No hay con qué comparar: ${periodoEnPalabras(anterior.desde, anterior.hasta)} no hubo ventas.`
          : `Los porcentajes comparan con lo vendido ${periodoEnPalabras(anterior.desde, anterior.hasta)}.`}
        {totales.unidadesSinCosto > 0 && totales.ganancia !== null && ` La ganancia no cuenta ${enUnidades(totales.unidadesSinCosto)} sin costo cargado.`}
      </p>
    </section>
  );
};
