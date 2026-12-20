import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { FormActions, Modal } from '../../../components/Modal';
import { FormField } from '../../../components/FormField';
import { MoneyInput } from '../../../components/MoneyInput';
import { btnDanger, btnGhost, btnPrimary } from '../../../components/ui';
import { getEstadoMeta } from '../../../config/estados';
import { AYUDA_PRECIO_FINAL } from '../../../config/reparacionReglas';
import { useRepuestosPorReparacionQuery } from '../../../api/queries/repuestos.queries';
import { formatMoney } from '../../../utils/format';
import { equipoLabel, ordenLabel, saldoAlEntregar, transicionesDe } from '../reparacion';
import type { EstadoReparacion, Reparacion } from '../types';

/** Preselecciona sólo un destino permitido: el pedido, el siguiente natural o el primero de la lista. */
const primeroPermitido = (
  permitidos: EstadoReparacion[],
  pedido?: EstadoReparacion,
  siguiente?: EstadoReparacion | null,
): EstadoReparacion | undefined => {
  if (pedido && permitidos.includes(pedido)) return pedido;
  if (siguiente && permitidos.includes(siguiente)) return siguiente;
  return permitidos[0];
};

const AYUDA_CARGO_REVISION = 'Lo que le cobrás al cliente por revisar el equipo. Puede ser 0.';

// Cancelar cobra sólo el cargo: los repuestos no se suman, así que uno encargado se cobra dentro del cargo.
const AYUDA_CARGO_CANCELACION = `${AYUDA_CARGO_REVISION} Si encargaste un repuesto y lo cobrás, sumalo acá.`;

const AYUDA_PRECIO_ABANDONO = 'Lo que el cliente debe por la reparación. Si vuelve, se lo cobrás.';

const cobradoPrevio = (r: Reparacion) => r.cobrado ?? 0;

/**
 * Cargo que deja el total igual a lo ya cobrado. Al cancelar el total es sólo el cargo (los
 * repuestos no cuentan); al abandonar sin reparar el total es cargo + repuestos. Nunca negativo.
 */
const cargoPropuesto = (r: Reparacion, cancela: boolean): number =>
  Math.max(0, cobradoPrevio(r) - (cancela ? 0 : (r.totalRepuestos ?? 0)));

const DESCRIPCION_VOLVER_A_REPARAR = 'Volver a reparar: se encontró una falla antes de entregar.';

export interface CambioEstado {
  estado: EstadoReparacion;
  /**
   * Al entregar una orden sin precio final, y siempre al cancelar o abandonar (cargo por
   * revisión o precio final, que pueden ser 0): el backend lo exige en los tres casos.
   */
  precioFinal?: number;
  /** Sólo al cancelar: repuestos del inventario que el taller destildó y por lo tanto no vuelven al stock. */
  repuestosSinDevolver?: number[];
}

interface Props {
  /** La orden a cambiar; `null` mantiene el diálogo cerrado. */
  reparacion: Reparacion | null;
  /** Estado que aparece elegido al abrir (por ejemplo, el siguiente del camino normal). */
  estadoInicial?: EstadoReparacion;
  /** Con cobros habilitados, entregar con saldo pendiente pide una confirmación. */
  controlaCobros: boolean;
  pending: boolean;
  onClose: () => void;
  onConfirm: (cambio: CambioEstado) => void;
  restoreFocusOnClose?: boolean;
}

/**
 * Cambio de estado: sólo ofrece los estados permitidos, cada uno con su descripción. Al
 * entregar pide el precio final si falta y avisa si queda saldo pendiente de cobro.
 */
export const CambioEstadoModal = ({ reparacion, ...props }: Props) =>
  reparacion ? <CambioEstadoForm key={reparacion.id} reparacion={reparacion} {...props} /> : null;

const CambioEstadoForm = ({
  reparacion, estadoInicial, controlaCobros, pending, onClose, onConfirm, restoreFocusOnClose,
}: Props & { reparacion: Reparacion }) => {
  const formId = useId();
  const destinos = transicionesDe(reparacion);
  const siguiente = getEstadoMeta(reparacion.estado).next;
  const prefijo = useId();
  const [estado, setEstado] = useState<EstadoReparacion | undefined>(() =>
    primeroPermitido(destinos, estadoInicial, getEstadoMeta(reparacion.estado).next));
  const [precio, setPrecio] = useState<number | ''>(
    // Precio final = mano de obra: se propone el presupuesto. Los repuestos se suman aparte, así que no entran acá.
    () => reparacion.precioFinal ?? reparacion.precioEstimado ?? '',
  );
  // Cargo por revisión: se propone lo necesario para que el total iguale lo ya cobrado (al cancelar, lo cobrado).
  const [cargo, setCargo] = useState<number | ''>(() => cargoPropuesto(reparacion, estado === 'CANCELADO'));
  const [errorPrecio, setErrorPrecio] = useState<string>();
  const [errorCargo, setErrorCargo] = useState<string>();
  const [confirmandoSaldo, setConfirmandoSaldo] = useState<number | null>(null);
  const [sinDevolver, setSinDevolver] = useState<number[]>([]);

  const entrega = estado === 'ENTREGADO';
  const pidePrecio = entrega && reparacion.precioFinal == null;
  const cancela = estado === 'CANCELADO';
  const abandona = estado === 'ABANDONADO';
  // Abandonar una orden sin reparar cobra sólo la revisión (como cancelar); una reparada confirma su precio final.
  const abandonaSinReparar = abandona && reparacion.estado === 'LISTO_SIN_REPARAR';
  const abandonaReparada = abandona && !abandonaSinReparar;
  const pideCargo = cancela || abandonaSinReparar;
  const muestraPrecio = pidePrecio || abandonaReparada;
  // Al cancelar, los repuestos que salieron del inventario vuelven al stock salvo los que el taller destilde.
  const repuestosQuery = useRepuestosPorReparacionQuery(cancela ? reparacion.id : undefined);
  const devolvibles = (repuestosQuery.data ?? []).filter((r) => r.articuloId != null && !r.stockDevuelto);
  const cargandoRepuestos = cancela && repuestosQuery.isPending;

  const confirmar = () => {
    if (!estado) return;
    if (cancela) {
      const excluidos = devolvibles.filter((r) => sinDevolver.includes(r.id)).map((r) => r.id);
      onConfirm({ estado, precioFinal: Number(cargo), ...(excluidos.length > 0 ? { repuestosSinDevolver: excluidos } : {}) });
    } else if (pideCargo) onConfirm({ estado, precioFinal: Number(cargo) });
    else if (abandonaReparada) onConfirm({ estado, precioFinal: Number(precio) });
    else onConfirm({ estado, precioFinal: pidePrecio ? Number(precio) : undefined });
  };

  const enviar = (event: FormEvent) => {
    event.preventDefault();
    if (!estado || pending) return;
    if (pideCargo && cargo === '') {
      setErrorCargo('Indicá cuánto le cobrás por la revisión. ' + (cancela ? AYUDA_CARGO_CANCELACION : AYUDA_CARGO_REVISION));
      return;
    }
    if (abandonaReparada && precio === '') {
      setErrorPrecio('Confirmá el precio final. ' + AYUDA_PRECIO_ABANDONO);
      return;
    }
    if (pidePrecio && precio === '') {
      setErrorPrecio('Cargá el precio final para entregar. ' + AYUDA_PRECIO_FINAL);
      return;
    }
    if (entrega && controlaCobros && confirmandoSaldo === null) {
      const saldo = saldoAlEntregar(reparacion, pidePrecio ? Number(precio) : undefined);
      if (saldo > 0) {
        setConfirmandoSaldo(saldo);
        return;
      }
    }
    confirmar();
  };

  // Los botones van en el pie del diálogo, como en el resto: dentro del cuerpo que se desplaza quedaban pegados a la última opción.
  const modal = (cuerpo: ReactNode, pie: ReactNode) => (
    <Modal
      isOpen
      onClose={onClose}
      title="Cambiar estado"
      size="sm"
      preventClose={pending}
      restoreFocusOnClose={restoreFocusOnClose}
      footer={<FormActions>{pie}</FormActions>}
    >
      {cuerpo}
    </Modal>
  );

  if (confirmandoSaldo !== null) {
    return modal(
      <form id={formId} onSubmit={enviar} className="space-y-4">
        <p role="alert" className="rounded-lg bg-warning-soft px-3 py-2.5 text-[14px] font-semibold text-warning">
          Se entrega con {formatMoney(confirmandoSaldo)} pendiente de cobro. ¿Confirmás la entrega?
        </p>
        <p className="text-[13px] text-text-2">
          Lo pendiente queda registrado y se puede cobrar después, aunque la reparación ya esté entregada.
        </p>
      </form>,
      <>
        <button type="button" className={btnGhost} onClick={() => setConfirmandoSaldo(null)} disabled={pending}>Volver</button>
        <button type="button" className={btnPrimary} onClick={confirmar} disabled={pending}>
          {pending ? 'Guardando…' : 'Confirmar entrega'}
        </button>
      </>,
    );
  }

  return modal(
    <form id={formId} onSubmit={enviar} className="space-y-4" noValidate>
      <p className="break-words text-[13px] text-text-2">
        {ordenLabel(reparacion)} · {equipoLabel(reparacion)}
        <br />
        Estado actual: {getEstadoMeta(reparacion.estado).label}
      </p>
      <fieldset className="min-w-0 space-y-2 border-0 p-0" disabled={pending}>
        <legend className="mb-1.5 block text-[13px] font-bold">Nuevo estado</legend>
        {destinos.map((destino) => {
          const meta = getEstadoMeta(destino);
          const elegido = estado === destino;
          const loQueSigue = destino === siguiente;
          return (
            <label
              key={destino}
              className={`flex min-h-11 cursor-pointer touch-manipulation items-start gap-3 rounded-lg border px-3 py-2.5 transition has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-[var(--ring)] ${
                elegido ? 'border-primary bg-primary-soft' : 'border-border bg-surface hover:bg-surface-2'
              }`}
            >
              <input
                type="radio"
                name="nuevo-estado"
                value={destino}
                checked={elegido}
                onChange={() => { setEstado(destino); setErrorPrecio(undefined); setErrorCargo(undefined); }}
                aria-labelledby={`${prefijo}-${destino}-nombre`}
                aria-describedby={`${loQueSigue ? `${prefijo}-${destino}-sigue ` : ''}${prefijo}-${destino}-descripcion`}
                className="mt-1 h-4 w-4 shrink-0 accent-[var(--primary)]"
              />
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span id={`${prefijo}-${destino}-nombre`} className="text-[14px] font-bold">{meta.label}</span>
                  {loQueSigue && (
                    <span id={`${prefijo}-${destino}-sigue`} className="rounded-full bg-primary-soft px-2 py-0.5 text-[11.5px] font-bold text-primary-soft-fg">Lo que sigue</span>
                  )}
                </span>
                <span id={`${prefijo}-${destino}-descripcion`} className="block text-[12.5px] text-text-2">{reparacion.estado === 'COMPLETADO' && destino === 'EN_PROCESO' ? DESCRIPCION_VOLVER_A_REPARAR : meta.descripcion}</span>
              </span>
            </label>
          );
        })}
      </fieldset>
      <p className="text-[12.5px] text-text-3">Solo aparecen los estados a los que puede pasar desde acá.</p>
      {muestraPrecio && (
        <FormField label="Precio final" required error={errorPrecio} htmlFor="entrega-precio-final">
          {(accessibility) => (
            <>
              <MoneyInput
                id="entrega-precio-final"
                value={precio}
                onChange={(value) => { setPrecio(value); setErrorPrecio(undefined); }}
                hasError={Boolean(errorPrecio)}
                aria-invalid={accessibility['aria-invalid']}
                aria-describedby={['entrega-precio-ayuda', accessibility['aria-describedby']].filter(Boolean).join(' ')}
                disabled={pending}
              />
              <p id="entrega-precio-ayuda" className="text-[12.5px] text-text-3">{abandonaReparada ? AYUDA_PRECIO_ABANDONO : AYUDA_PRECIO_FINAL}</p>
            </>
          )}
        </FormField>
      )}
      {pideCargo && (
        <FormField label="Cargo por revisión" required error={errorCargo} htmlFor="cancelacion-cargo-revision">
          {(accessibility) => (
            <>
              <MoneyInput
                id="cancelacion-cargo-revision"
                value={cargo}
                onChange={(value) => { setCargo(value); setErrorCargo(undefined); }}
                hasError={Boolean(errorCargo)}
                aria-invalid={accessibility['aria-invalid']}
                aria-describedby={['cancelacion-cargo-ayuda', accessibility['aria-describedby']].filter(Boolean).join(' ')}
                disabled={pending}
              />
              <p id="cancelacion-cargo-ayuda" className="text-[12.5px] text-text-3">
                {cancela ? AYUDA_CARGO_CANCELACION : AYUDA_CARGO_REVISION}
                {cobradoPrevio(reparacion) > 0 && ` Ya cobraste ${formatMoney(cobradoPrevio(reparacion))}.`}
              </p>
            </>
          )}
        </FormField>
      )}
      {cancela && (
        <section aria-label="Repuestos del inventario" className="space-y-2">
          {cargandoRepuestos && <p role="status" className="text-[12.5px] text-text-3">Cargando los repuestos de la reparación…</p>}
          {repuestosQuery.isError && (
            <p role="alert" className="text-[12.5px] text-text-2">
              No pudimos cargar los repuestos. Si cancelás ahora, los que salieron del inventario vuelven al stock.
            </p>
          )}
          {devolvibles.length > 0 && (
            <>
              <p className="text-[13px] text-text-2">Lo que tildes vuelve al inventario. Destildá lo que ya no se puede reusar.</p>
              <ul className="m-0 list-none space-y-1.5 p-0">
                {devolvibles.map((repuesto) => (
                  <li key={repuesto.id}>
                    <label className="flex min-h-11 cursor-pointer touch-manipulation items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-[var(--ring)]">
                      <input
                        type="checkbox"
                        checked={!sinDevolver.includes(repuesto.id)}
                        onChange={(event) => setSinDevolver((actual) => (
                          event.target.checked ? actual.filter((id) => id !== repuesto.id) : [...actual, repuesto.id]
                        ))}
                        disabled={pending}
                        className="h-4 w-4 shrink-0 accent-[var(--primary)]"
                      />
                      <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{repuesto.nombre} × {repuesto.cantidad ?? 1}</span>
                      <span className="shrink-0 text-[12.5px] text-text-2">Devolver al stock</span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </form>,
    <>
      {/* Al cancelar la orden, "Cancelar" para cerrar se confundiría con "Cancelar orden". */}
      <button type="button" className={btnGhost} onClick={onClose} disabled={pending}>{cancela || abandona ? 'Volver' : 'Cancelar'}</button>
      <button type="submit" form={formId} className={cancela || abandona ? btnDanger : btnPrimary} disabled={pending || !estado || cargandoRepuestos}>
        {pending ? 'Guardando…' : entrega ? 'Entregar' : cancela ? 'Cancelar reparación' : abandona ? 'Marcar como abandonada' : 'Guardar estado'}
      </button>
    </>,
  );
};
