import type { ReactNode } from 'react';
import { card } from '../../../components/ui';
import { formatMoney } from '../../../utils/format';
import { cambioEnPalabras, comparacionDe, MIN_VENTAS_PARA_PORCENTAJE, promedioPorVenta } from '../calculos';
import { periodoEnPalabras } from '../fechas';
import { enUnidades, horaDe } from '../textos';
import type { ReporteProductos } from '../types';

const redondo = (valor: number) => formatMoney(Math.round(valor));

interface KpiProps {
  titulo: string;
  actual: number | null;
  /** null: no hay un dato anterior con qué comparar, y no se muestra nada. */
  antes: number | null;
  conPorcentaje: boolean;
  formato?: (valor: number) => string;
  children?: ReactNode;
}

/** El valor anterior va siempre al lado del porcentaje: así se puede comprobar. */
const Kpi = ({ titulo, actual, antes, conPorcentaje, formato = String, children }: KpiProps) => {
  const cambio = conPorcentaje ? cambioEnPalabras(actual, antes) : null;
  return (
    <div className="min-w-0">
      <dt className="text-[12.5px] font-bold text-text-2">{titulo}</dt>
      <dd className="mt-1 text-[20px] font-extrabold leading-tight text-text [overflow-wrap:anywhere] sm:text-[24px]">{children ?? (actual === null ? '—' : formato(actual))}</dd>
      {antes !== null && (
        <dd className="mt-1 text-[13px] text-text-2">
          {cambio && <span className={`font-bold ${cambio.startsWith('+') ? 'text-success' : cambio.startsWith('-') ? 'text-danger-fg' : ''}`}>{cambio}, </span>}
          antes {formato(antes)}
        </dd>
      )}
    </div>
  );
};

export const KpisReporte = ({ reporte }: { reporte: ReporteProductos }) => {
  const { totales, anterior, enCurso, ventasDesde, calculado } = reporte;
  const comparacion = comparacionDe(reporte);
  const hayAntes = comparacion === 'PORCENTAJE' || comparacion === 'POCAS';
  const conPorcentaje = comparacion === 'PORCENTAJE';
  const antes = anterior.totales;
  const perdida = totales.ganancia !== null && totales.ganancia < 0;
  // Con costos faltantes en alguno de los dos períodos, comparar las ganancias engañaría.
  const gananciaComparable = hayAntes && !perdida && totales.unidadesSinCosto === 0 && antes.unidadesSinCosto === 0 && (antes.ganancia ?? 0) > 0;
  const periodoAnterior = periodoEnPalabras(anterior.desde, anterior.hasta);
  const comun = { conPorcentaje };
  return (
    <section aria-label="Resumen de ventas" className={`${card} p-4 sm:p-5`}>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-5">
        <Kpi {...comun} titulo="Vendido" actual={totales.vendido} antes={hayAntes ? antes.vendido : null} formato={redondo} />
        <Kpi {...comun} titulo="Unidades" actual={totales.unidades} antes={hayAntes ? antes.unidades : null} />
        <Kpi {...comun} titulo="Ventas" actual={totales.ventas} antes={hayAntes ? antes.ventas : null} />
        <Kpi {...comun} titulo="Promedio por venta" actual={promedioPorVenta(totales)} antes={hayAntes ? promedioPorVenta(antes) : null} formato={redondo} />
        <Kpi {...comun} titulo={perdida ? 'Pérdida' : 'Ganancia'} actual={totales.ganancia === null ? null : Math.abs(totales.ganancia)} antes={gananciaComparable ? antes.ganancia : null} formato={redondo}>
          {totales.ganancia === null && totales.ventas > 0 ? <span className="text-[14px] font-semibold text-text-2">Falta el costo de lo que vendiste</span> : undefined}
        </Kpi>
      </dl>
      <p className="mt-4 border-t border-border pt-3 text-[13px] text-text-2">
        Datos de las {horaDe(calculado)}.{' '}
        {comparacion === 'SIN_HISTORIA' && ventasDesde && `No lo comparamos con lo vendido ${periodoAnterior}: la primera venta que registraste es ${periodoEnPalabras(ventasDesde, ventasDesde).replace(/^el/, 'del')} y faltarían días.`}
        {comparacion === 'SIN_VENTAS' && `No hay con qué comparar: ${periodoAnterior} no hubo ventas.`}
        {hayAntes && `«Antes» es lo vendido ${periodoAnterior}${enCurso ? ', hasta esta misma hora' : ''}.`}
        {comparacion === 'POCAS' && ` Con menos de ${MIN_VENTAS_PARA_PORCENTAJE} ventas en uno de los dos períodos no mostramos porcentajes: una sola venta los cambiaría mucho.`}
        {totales.unidadesSinCosto > 0 && totales.ganancia !== null && ` La ganancia no cuenta ${enUnidades(totales.unidadesSinCosto)} sin costo cargado.`}
      </p>
    </section>
  );
};
