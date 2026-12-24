import { formatMoney } from '../../utils/format';
import { mejorDia, variacion } from './calculos';
import { conMayuscula, diaCompleto, diaYMes, periodoEnPalabras } from './fechas';
import type { ProductoReporte, ReporteProductos, ReposicionProductos } from './types';

const EN_LISTA = 3;
const COMPRAS = 5;

/** WhatsApp muestra el espacio duro de los importes, pero al copiar el texto molesta. */
const pesos = (valor: number) => formatMoney(valor).replace(/\u00a0/g, ' ');
const unidades = (cantidad: number) => `${cantidad} ${cantidad === 1 ? 'unidad' : 'unidades'}`;
/** El asterisco es la negrita de WhatsApp: en un nombre cortaría el formato. */
const limpio = (nombre: string) => nombre.replace(/\*/g, '').trim();
const linea = ({ nombre, unidades: cantidad }: ProductoReporte) => `${limpio(nombre)}: ${unidades(cantidad)}`;

export const conSigno = (porcentaje: number): string => `${porcentaje > 0 ? '+' : ''}${porcentaje} %`;

interface Datos {
  reporte: ReporteProductos;
  /** Sin esto (todavía cargando o con error) el resumen sale sin la parte de compras. */
  reposicion: ReposicionProductos | undefined;
  /** Nombre del producto o de la categoría elegida; null si se ven todos. */
  filtro: string | null;
  conGanancia: boolean;
  hoy: string;
}

/** El reporte en un mensaje corto de WhatsApp. */
export const armarResumen = ({ reporte, reposicion, filtro, conGanancia, hoy }: Datos): string => {
  const { totales, anterior, productos, dias } = reporte;
  const bloques: string[][] = [[
    '*Resumen de ventas*',
    conMayuscula(periodoEnPalabras(reporte.desde, reporte.hasta)),
    ...(filtro ? [`Solo ${limpio(filtro)}`] : []),
  ]];

  if (totales.ventas === 0) {
    bloques.push(['No hubo ventas en este período.']);
  } else {
    const cambio = variacion(totales.vendido, anterior.totales.vendido);
    const mejor = mejorDia(dias);
    const cifras = [
      `Vendido: ${pesos(totales.vendido)}${cambio === null ? '' : ` (${conSigno(cambio)} que ${periodoEnPalabras(anterior.desde, anterior.hasta, reporte.hasta.slice(0, 4))})`}`,
      `${unidades(totales.unidades)} en ${totales.ventas} ${totales.ventas === 1 ? 'venta' : 'ventas'}`,
    ];
    if (conGanancia && totales.ganancia !== null) {
      const falta = totales.unidadesSinCosto > 0 ? ` (sin contar ${unidades(totales.unidadesSinCosto)} sin costo)` : '';
      cifras.push(`${totales.ganancia < 0 ? 'Pérdida' : 'Ganancia'}: ${pesos(Math.abs(totales.ganancia))}${falta}`);
    }
    if (mejor && dias.length > 1) cifras.push(`Mejor día: ${diaCompleto(mejor.fecha)}, ${pesos(mejor.vendido)}`);
    bloques.push(cifras);

    const vendidos = productos.filter((p) => p.unidades > 0);
    if (vendidos.length > 1) {
      bloques.push(['*Lo más vendido*', ...vendidos.slice(0, EN_LISTA).map((p, i) => `${i + 1}. ${linea(p)}`)]);
      const menos = vendidos.slice(EN_LISTA).reverse().slice(0, EN_LISTA);
      if (menos.length > 0) bloques.push(['*Lo menos vendido*', ...menos.map(linea)]);
    }
  }

  const comprar = reposicion?.comprar ?? [];
  if (comprar.length > 0) {
    const resto = comprar.length - COMPRAS;
    bloques.push([
      '*Para volver a comprar*',
      ...comprar.slice(0, COMPRAS).map(({ nombre, comprarEl, cantidad }) =>
        `${limpio(nombre)}: ${comprarEl <= hoy ? 'ya' : `hasta el ${diaYMes(comprarEl)}`}${cantidad === null ? '' : `, ${unidades(cantidad)}`}`),
      ...(resto > 0 ? [`Y ${resto} más, en Números de OrdenFix.`] : []),
    ]);
  }
  return bloques.map((bloque) => bloque.join('\n')).join('\n\n');
};
