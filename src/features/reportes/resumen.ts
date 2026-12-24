import { formatMoney } from '../../utils/format';
import { nombreMes } from '../ganancias/mes';
import { cambioEnPalabras, comparacionDe, mejorDia } from './calculos';
import { cantidadDeDias, conMayuscula, diaCompleto, diaYMes, periodoEnPalabras } from './fechas';
import { enUnidades, horaDe, unasUnidades } from './textos';
import type { CompraSugerida, ReporteProductos, ReposicionProductos } from './types';

const EN_LISTA = 3;

/** WhatsApp muestra el espacio duro de los importes, pero al copiar el texto molesta. */
const pesos = (valor: number) => formatMoney(Math.round(valor)).replace(/\u00a0/g, ' ');
/** El asterisco es la negrita de WhatsApp: en un nombre cortaría el formato. */
const limpio = (nombre: string) => nombre.replace(/\*/g, '').trim();

type Periodo = Pick<ReporteProductos, 'desde' | 'hasta' | 'enCurso'>;

/** Un mes, entero o hasta hoy. */
export const esUnMes = ({ desde, hasta, enCurso }: Periodo): boolean => {
  const mes = desde.slice(0, 7);
  const [year, month] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return desde.endsWith('-01') && hasta.startsWith(mes) && (enCurso || cantidadDeDias(desde, hasta) === ultimo);
};

/** Para seguir a "resumen de ventas": "de diciembre de 2026", "del 5 al 12 de diciembre de 2026" o "del 24 de diciembre de 2026". */
export const delPeriodo = (periodo: Periodo): string => (esUnMes(periodo)
  ? `de ${nombreMes(periodo.desde.slice(0, 7))} de ${periodo.desde.slice(0, 4)}`
  : periodoEnPalabras(periodo.desde, periodo.hasta).replace(/^el /, 'del '));

/** Qué días entran y, si el período no terminó, hasta qué hora. null cuando ya lo dice el título. */
export const alcanceDe = (reporte: Periodo & Pick<ReporteProductos, 'calculado'>): string | null => {
  const dias = esUnMes(reporte) ? conMayuscula(periodoEnPalabras(reporte.desde, reporte.hasta)) : null;
  const hora = reporte.enCurso ? `hasta las ${horaDe(reporte.calculado)} de hoy` : null;
  return dias && hora ? `${dias}, ${hora}` : dias ?? (hora && conMayuscula(hora));
};

const recomendacion = ({ nombre, prioridad, comprarEl, cantidad }: CompraSugerida): string => {
  const cuando = prioridad === 'ALTA' ? 'prioridad alta' : `antes del ${diaYMes(comprarEl)}`;
  return `${limpio(nombre)}: ${cuando}${cantidad === null ? '' : `, ${unasUnidades(cantidad)}`}`;
};

interface Datos {
  reporte: ReporteProductos;
  /** Sin esto (todavía cargando o con error) el resumen sale sin la recomendación. */
  reposicion: ReposicionProductos | undefined;
  taller: string | null;
  /** Nombre del producto o de la categoría elegida; null si se ven todos. */
  filtro: string | null;
  conGanancia: boolean;
}

/** El reporte en un mensaje de WhatsApp: hasta cinco datos, cada uno con su título. */
export const armarResumen = ({ reporte, reposicion, taller, filtro, conGanancia }: Datos): string => {
  const { totales, anterior, productos, dias, enCurso } = reporte;
  const alcance = alcanceDe(reporte);
  const bloques: string[][] = [[
    `*Resumen de ventas ${delPeriodo(reporte)}*`,
    ...(taller ? [limpio(taller)] : []),
    ...(alcance ? [alcance] : []),
    ...(filtro ? [`Solo ${limpio(filtro)}`] : []),
  ]];

  if (totales.ventas === 0) {
    bloques.push(['No hay ventas de mostrador en este período.']);
  } else {
    const ventas = [
      '*Vendido*',
      `${pesos(totales.vendido)} en ${totales.ventas} ${totales.ventas === 1 ? 'venta' : 'ventas'} (${enUnidades(totales.unidades)})`,
      `Promedio por venta: ${pesos(totales.vendido / totales.ventas)}`,
    ];
    const comparacion = comparacionDe(reporte);
    if (comparacion === 'PORCENTAJE' || comparacion === 'POCAS') {
      const cambio = comparacion === 'PORCENTAJE' ? cambioEnPalabras(totales.vendido, anterior.totales.vendido) : null;
      ventas.push(`${conMayuscula(periodoEnPalabras(anterior.desde, anterior.hasta, reporte.hasta.slice(0, 4)))}${enCurso ? ', a la misma hora' : ''}: ${pesos(anterior.totales.vendido)}${cambio ? ` (${cambio})` : ''}`);
    }
    if (conGanancia && totales.ganancia !== null) {
      const falta = totales.unidadesSinCosto > 0 ? ` (sin contar ${enUnidades(totales.unidadesSinCosto)} sin costo)` : '';
      ventas.push(`${totales.ganancia < 0 ? 'Pérdida' : 'Ganancia'}: ${pesos(Math.abs(totales.ganancia))}${falta}`);
    }
    bloques.push(ventas);

    const mejor = mejorDia(dias);
    if (mejor && dias.length > 1) bloques.push(['*Mejor día*', `${conMayuscula(diaCompleto(mejor.fecha))}: ${pesos(mejor.vendido)}`]);

    const vendidos = productos.filter((p) => p.unidades > 0);
    if (vendidos.length > 1) {
      bloques.push(['*Lo que más se vendió*', ...vendidos.slice(0, EN_LISTA).map((p, i) => `${i + 1}. ${limpio(p.nombre)}: ${enUnidades(p.unidades)}`)]);
      const menos = vendidos.slice(EN_LISTA).reverse().slice(0, EN_LISTA);
      if (menos.length > 0) bloques.push(['*Lo que menos se vendió*', ...menos.map((p) => `${limpio(p.nombre)}: ${enUnidades(p.unidades)}`)]);
    }
  }

  const comprar = reposicion?.comprar ?? [];
  if (comprar.length > 0) {
    const resto = comprar.length - EN_LISTA;
    bloques.push([
      '*Recomendación de compra*',
      ...comprar.slice(0, EN_LISTA).map(recomendacion),
      ...(resto > 0 ? [`Y ${resto} más en OrdenFix, en Números.`] : []),
      'Es una estimación según lo que registraste.',
    ]);
  }
  return bloques.map((bloque) => bloque.join('\n')).join('\n\n');
};
