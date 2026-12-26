import { card } from '../../../components/ui';
import { formatMoney } from '../../../utils/format';
import { mesAnterior, nombreMes, nombreMesCapitalizado } from '../mes';
import {
  direccionVariacion,
  formatPorcentaje,
  MENSAJE_COMPARACION_RANGO,
  mensajeSinComparacion,
  mensajeVariacion,
  type DireccionVariacion,
} from '../mensajes';
import type { GananciasMes, VariacionReal } from '../types';

interface Props {
  datos: GananciasMes;
  onIrAlMes: (mes: string) => void;
  /** Elige (true) o deja de elegir (false) estimar la inflación del mes con la del anterior. */
  onEstimar: (estimar: boolean) => void;
}

/** El mes anterior llevado a precios de hoy es una estimación: los centavos no dicen nada. */
const montoEstimado = (monto: number) => formatMoney(Math.round(monto));

const botonSecundario = 'inline-flex min-h-11 w-full touch-manipulation items-center justify-center rounded-btn border border-border-strong bg-surface px-4 py-2 text-[13px] font-bold text-text transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:w-auto sm:self-start';

const estilo: Record<DireccionVariacion, { color: string; simbolo: string }> = {
  sube: { color: 'text-success', simbolo: '↑' },
  baja: { color: 'text-danger-fg', simbolo: '↓' },
  igual: { color: 'text-text-2', simbolo: '=' },
};

const Fila = ({ titulo, linea, variacion, mesComparado, sinResultado }: {
  titulo: string;
  linea: string;
  variacion: VariacionReal;
  mesComparado: string;
  sinResultado: string;
}) => {
  const valor = variacion.variacionReal;
  const direccion = valor === null ? null : estilo[direccionVariacion(valor)];
  return (
    <div>
      <dt className="text-[12px] font-extrabold uppercase tracking-wide text-text-3">{titulo}</dt>
      <dd className="mt-1 text-[13.5px] text-text-2">{linea}</dd>
      <dd className={`mt-0.5 flex items-start gap-2 text-[15px] font-extrabold ${direccion?.color ?? 'text-text-2'}`}>
        {direccion && <span aria-hidden="true" className="font-mono">{direccion.simbolo}</span>}
        <span>{valor === null ? sinResultado : mensajeVariacion(valor, mesComparado)}</span>
      </dd>
    </div>
  );
};

/** Por qué no se puede comparar la ganancia: falta un costo este mes, el anterior, o ambos. */
const FaltaParaGanancia = ({ datos, mes, onIrAlMes }: Omit<Props, 'onEstimar'> & { mes: string }) => {
  const anterior = mesAnterior(mes);
  const faltaEste = datos.sinCosto.length > 0 || datos.ganancia === null;
  const faltanAnterior = datos.anterior?.sinCosto ?? 0;
  const faltaAnterior = faltanAnterior > 0 || datos.anterior?.ganancia == null;

  if (!faltaEste && !faltaAnterior) {
    return <p className="text-[13.5px] text-text-2">No se puede comparar la ganancia de {nombreMes(mes)} con la de {nombreMes(anterior)}.</p>;
  }
  return (
    <div className="flex flex-col gap-2 text-[13.5px] text-text-2">
      {faltaEste && (
        <p>Para comparar la ganancia, cargá los costos que faltan en {nombreMes(mes)}.</p>
      )}
      {faltaAnterior && (
        <>
          <p>
            Para comparar la ganancia, faltan costos en {nombreMes(anterior)}
            {faltanAnterior > 0 && ` (${faltanAnterior} ${faltanAnterior === 1 ? 'reparación' : 'reparaciones'})`}.
          </p>
          <button
            type="button"
            onClick={() => onIrAlMes(anterior)}
            className="inline-flex min-h-11 w-full touch-manipulation items-center justify-center rounded-btn border border-border-strong bg-surface px-4 py-2 text-[13px] font-bold text-text transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:w-auto sm:self-start"
          >
            Ir a {nombreMes(anterior)} y cargar los costos
          </button>
        </>
      )}
    </div>
  );
};

const ComparacionMensual = ({ datos, mes, onIrAlMes, onEstimar }: Props & { mes: string }) => {
  const { comparacion, sinComparacion } = datos;
  const anterior = mesAnterior(mes);
  const mesTexto = nombreMes(mes);
  const anteriorTexto = nombreMes(anterior);

  return (
    <section aria-labelledby="inflacion-titulo" className={`${card} p-5`}>
      <h2 id="inflacion-titulo" className="text-[15px] font-extrabold text-text">Contra la inflación</h2>

      {comparacion === null && datos.estimacionDisponible ? (
        <div className="mt-2 flex flex-col gap-3 text-[13.5px] text-text-2">
          <p>
            La inflación de {mesTexto} todavía no se publicó. ¿Querés estimarla con la de {anteriorTexto} ({formatPorcentaje(datos.estimacionDisponible.inflacion)})?
          </p>
          <button type="button" onClick={() => onEstimar(true)} className={botonSecundario}>Usar la de {anteriorTexto}</button>
        </div>
      ) : comparacion === null ? (
        <p className="mt-2 text-[13.5px] text-text-2">
          {sinComparacion ? mensajeSinComparacion(sinComparacion, mes) : 'Todavía no se puede comparar este mes.'}
        </p>
      ) : (
        <>
          <p className="mt-1 text-[12.5px] leading-relaxed text-text-3">
            Comparamos {mesTexto} con {anteriorTexto}, después de sumarle a {anteriorTexto} la inflación de {mesTexto}.
          </p>
          <dl className="mt-4 flex flex-col gap-4">
            <Fila
              titulo="Total trabajado"
              linea={`${nombreMesCapitalizado(anterior)}, a precios de ${mesTexto}: ${montoEstimado(comparacion.total.anteriorAjustado)}`}
              variacion={comparacion.total}
              mesComparado={anteriorTexto}
              sinResultado={`No hay con qué comparar el total de ${anteriorTexto}.`}
            />
          </dl>
          <div className="mt-4 border-t border-border pt-4">
            {comparacion.ganancia ? (
              <dl>
                <Fila
                  titulo="Ganancia"
                  linea={`Ganancia de ${anteriorTexto}, a precios de ${mesTexto}: ${montoEstimado(comparacion.ganancia.anteriorAjustado)}`}
                  variacion={comparacion.ganancia}
                  mesComparado={anteriorTexto}
                  sinResultado={`No hay con qué comparar la ganancia de ${anteriorTexto}.`}
                />
              </dl>
            ) : (
              <FaltaParaGanancia datos={datos} mes={mes} onIrAlMes={onIrAlMes} />
            )}
          </div>
          {comparacion.estimada ? (
            <div className="mt-4 flex flex-col gap-3 border-t border-border pt-3 text-[12.5px] text-text-2">
              <p>
                Estimado con la inflación de {nombreMes(comparacion.inflacionDe ?? anterior)} ({formatPorcentaje(comparacion.inflacion)}).
                {' '}Se reemplaza cuando se publique la de {mesTexto}.
              </p>
              <button type="button" onClick={() => onEstimar(false)} className={botonSecundario}>No estimar</button>
            </div>
          ) : (
            <p className="mt-4 border-t border-border pt-3 text-[12px] text-text-3">
              Inflación de {mesTexto}: {formatPorcentaje(comparacion.inflacion)}. Fuente: Banco Central.
            </p>
          )}
        </>
      )}
    </section>
  );
};

/** Compara el mes con el anterior llevado a precios de este mes (sumándole la inflación). */
export const ComparacionInflacion = ({ datos, onIrAlMes, onEstimar }: Props) => {
  if (datos.mes !== null) return <ComparacionMensual datos={datos} mes={datos.mes} onIrAlMes={onIrAlMes} onEstimar={onEstimar} />;
  // Un rango de días no tiene mes anterior ni inflación propia: se explica cómo verla.
  return (
    <section aria-labelledby="inflacion-titulo" className={`${card} p-5`}>
      <h2 id="inflacion-titulo" className="text-[15px] font-extrabold text-text">Contra la inflación</h2>
      <p className="mt-2 text-[13.5px] text-text-2">{MENSAJE_COMPARACION_RANGO}</p>
    </section>
  );
};
