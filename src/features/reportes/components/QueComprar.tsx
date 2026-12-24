import { useState } from 'react';
import { Select } from '../../../components/Select';
import { btnGhost } from '../../../components/ui';
import { formatMoney } from '../../../utils/format';
import { conMayuscula, diaYMes } from '../fechas';
import { contar, formatDecimal, unasUnidades } from '../textos';
import type { CompraSugerida, Prioridad, ReposicionProductos } from '../types';
import { DEMORAS } from '../useDemoraProveedor';
import { Tarjeta } from './Tarjeta';

const VISIBLES = 8;
/** Lo que pide el servidor para calcular una fecha (`Reposicion`). */
const DIAS_MINIMOS = 14;
const DIAS_CON_SALIDAS = 3;
const COLUMNAS = 'lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center lg:gap-4';

const motivoDe = ({ motivo, stockMinimo, porMes, seAcaba, stock }: CompraSugerida, hoy: string): string => {
  if (motivo === 'MINIMO' || porMes === null) return `Llegó a su mínimo de ${stockMinimo}.`;
  const ritmo = `Salen unos ${formatDecimal(porMes >= 10 ? Math.round(porMes) : porMes)} por mes`;
  if (stock <= 0) return `${ritmo} y no queda ninguno.`;
  return seAcaba && seAcaba > hoy ? `${ritmo}: a ese paso alcanza hasta el ${diaYMes(seAcaba)}.` : `${ritmo}: a ese paso alcanza solo para hoy.`;
};

const PRIORIDADES: Record<Prioridad, { texto: string; clase: string }> = {
  ALTA: { texto: 'Prioridad alta', clase: 'text-danger-fg' },
  MEDIA: { texto: 'Prioridad media', clase: 'text-text' },
  BAJA: { texto: 'Prioridad baja', clase: 'text-text-2' },
};

const Fila = ({ compra, hoy }: { compra: CompraSugerida; hoy: string }) => {
  const prioridad = PRIORIDADES[compra.prioridad];
  return (
    <li className={`space-y-1 border-t border-border py-3 lg:space-y-0 ${COLUMNAS}`}>
      <div className="min-w-0">
        <div className="text-[14px] font-bold text-text [overflow-wrap:anywhere]">{compra.nombre}</div>
        <div className="text-[12.5px] text-text-2">{compra.stock > 0 ? `Quedan ${compra.stock}` : 'Sin stock'}{compra.categoria && `, ${compra.categoria}`}</div>
      </div>
      <div className="text-[13px] text-text-2">{motivoDe(compra, hoy)}</div>
      <div className="text-[13px]">
        <span className={`block text-[14px] font-extrabold ${prioridad.clase}`}>{prioridad.texto}</span>
        {compra.prioridad !== 'ALTA' && <span className="text-text-2">Antes del {diaYMes(compra.comprarEl)}</span>}
      </div>
      <div className="text-[13.5px] text-text">
        {compra.cantidad === null ? <span className="text-text-2">Cantidad: a tu criterio</span> : <span className="font-bold">{conMayuscula(unasUnidades(compra.cantidad))}</span>}
        {compra.costo !== null && <span className="text-text-2">, {formatMoney(compra.costo)}</span>}
      </div>
    </li>
  );
};

interface Props {
  datos: ReposicionProductos;
  demora: number;
  onDemora: (dias: number) => void;
  hoy: string;
}

/** Qué convendría pedir y con qué prioridad: recomienda, no ordena. Mira los últimos días, no el período elegido arriba. */
export const QueComprar = ({ datos, demora, onDemora, hoy }: Props) => {
  const [todos, setTodos] = useState(false);
  const { comprar, masAdelante, faltanDatos, costoTotal, sinCosto, cobertura, dias } = datos;
  const visibles = todos ? comprar : comprar.slice(0, VISIBLES);
  return (
    <Tarjeta
      titulo="Recomendación de compra"
      detalle={`Es una estimación con lo que salió del stock en ventas y reparaciones en ${dias === 1 ? 'el último día' : `los últimos ${dias} días`}, sin importar el período elegido. La cantidad es para unos ${cobertura} días.`}
      accion={(
        <label className="flex w-full items-center gap-2 text-[13px] font-semibold text-text-2 sm:w-auto">
          <span className="shrink-0">Tu proveedor tarda</span>
          <Select containerClassName="flex-1 sm:w-32" value={demora} onChange={(event) => onDemora(Number(event.target.value))}>
            {DEMORAS.map((d) => <option key={d} value={d}>{d} días</option>)}
          </Select>
        </label>
      )}
    >
      {comprar.length === 0 ? (
        <p className="text-[13.5px] text-text-2">Con lo que registraste hasta hoy, no hay nada para recomendar en los próximos {cobertura} días.</p>
      ) : (
        <>
          <div aria-hidden="true" className={`hidden pb-2 text-[12.5px] font-bold text-text-2 ${COLUMNAS}`}>
            <span>Artículo</span><span>Por qué</span><span>Prioridad</span><span>Cantidad estimada</span>
          </div>
          <ul>{visibles.map((compra) => <Fila key={compra.articuloId} compra={compra} hoy={hoy} />)}</ul>
          {comprar.length > VISIBLES && (
            <button type="button" aria-expanded={todos} onClick={() => setTodos((ver) => !ver)} className={`${btnGhost} mt-2 w-full sm:w-auto`}>
              {todos ? `Ver solo ${VISIBLES}` : `Ver los ${comprar.length}`}
            </button>
          )}
          {costoTotal !== null && (
            <p className="mt-3 border-t border-border pt-3 text-[14px] text-text">
              Todo lo recomendado suma unos <strong>{formatMoney(costoTotal)}</strong> según los costos que cargaste
              {sinCosto > 0 && `, sin contar ${contar(sinCosto, 'artículo que no tiene costo o cantidad', 'artículos que no tienen costo o cantidad')}`}.
            </p>
          )}
        </>
      )}
      {(masAdelante > 0 || faltanDatos > 0) && (
        <p className="mt-3 text-[13px] text-text-2">
          {masAdelante > 0 && `${contar(masAdelante, 'artículo tiene', 'artículos tienen')} stock para más de ${cobertura} días. `}
          {faltanDatos > 0 && (dias < DIAS_MINIMOS
            ? `Todavía es pronto para calcular fechas: hacen falta ${DIAS_MINIMOS} días de historia. Las primeras van a aparecer en unos ${contar(DIAS_MINIMOS - dias, 'día', 'días')}.`
            : `De ${contar(faltanDatos, 'artículo', 'artículos')} todavía no hay datos para una fecha: hacen falta ${DIAS_MINIMOS} días de historia y salidas en ${DIAS_CON_SALIDAS} días distintos.`)}
        </p>
      )}
    </Tarjeta>
  );
};
