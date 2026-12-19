import { useRepairEmailNotification } from '../api/queries/repairEmail.queries';
import type { RepairEmailState } from '../api/repairEmail';
import type { EstadoReparacion } from '../features/reparaciones';
import { Loader } from './Loader';
import { btnGhost, card } from './ui';

type Presentation = { label: string; description: string; tone: string };

const statuses: Record<RepairEmailState, Presentation> = {
  NO_EVENTO: { label: 'Sin aviso registrado', description: 'Esta reparación no tiene un aviso por email registrado.', tone: 'text-text-2 bg-surface-3' },
  DESHABILITADO: { label: 'Envío desactivado', description: 'Los avisos por email no están habilitados.', tone: 'text-text-2 bg-surface-3' },
  SIN_EMAIL: { label: 'Sin email válido', description: 'Este cliente no tiene un email válido cargado. Cargalo en Clientes y volvé acá para enviarle el aviso.', tone: 'text-warning bg-warning-soft' },
  PENDIENTE: { label: 'Pendiente', description: 'El aviso está pendiente de procesamiento. Todavía no fue aceptado por el servicio de correo.', tone: 'text-text-2 bg-surface-3' },
  EN_CURSO: { label: 'En proceso', description: 'Hay un intento de envío en curso. No se puede iniciar otro.', tone: 'text-text-2 bg-surface-3' },
  ACEPTADO: { label: 'Aceptado por el servicio de correo', description: 'El servicio aceptó el aviso. Esto no confirma que haya llegado a la bandeja del cliente.', tone: 'text-success bg-success-soft' },
  FALLO_PREVIO: { label: 'No se pudo iniciar el envío', description: 'El envío falló antes de ser aceptado. El servidor determina cuándo es seguro reintentar.', tone: 'text-warning bg-warning-soft' },
  INCIERTO: { label: 'Resultado incierto', description: 'No se pudo confirmar el resultado. Para evitar duplicados, no se permite reenviar este aviso.', tone: 'text-warning bg-warning-soft' },
  UNKNOWN: { label: 'Estado no disponible', description: 'No se pudo interpretar el estado del aviso. Actualizá para consultar nuevamente.', tone: 'text-text-2 bg-surface-3' },
};

const neutral = 'text-text-2 bg-surface-3';
const readyToSend: Presentation = { label: 'Listo para enviar', description: 'El cliente ya tiene email. Todavía no se le envió el aviso de reparación completada.', tone: neutral };
const delivered: Presentation = { label: 'Aviso no enviado', description: 'El equipo ya se entregó, este aviso ya no hace falta.', tone: neutral };
const closed: Presentation = { label: 'Aviso no enviado', description: 'La reparación está cerrada, este aviso ya no se envía.', tone: neutral };
const waiting: Presentation = { label: 'En espera', description: 'El aviso se envía cuando la reparación está completada.', tone: neutral };

/** The server only sends this notice while the repair is COMPLETADO; these states mean it never went out. */
const unsent: RepairEmailState[] = ['SIN_EMAIL', 'PENDIENTE', 'FALLO_PREVIO'];

const presentUnsent = (repairState: EstadoReparacion): Presentation | null => {
  switch (repairState) {
    case 'COMPLETADO': return null;
    case 'ENTREGADO': return delivered;
    case 'ABANDONADO':
    case 'CANCELADO': return closed;
    default: return waiting;
  }
};

type Props = { repairId: number; repairState: EstadoReparacion };

export const RepairEmailStatusCard = ({ repairId, repairState }: Props) => {
  const notification = useRepairEmailNotification(repairId);
  const state = notification.status?.estado ?? 'UNKNOWN';
  const firstSend = state === 'SIN_EMAIL';
  // The retry revokes `reintentable` while in flight and after a failure, but the email is still loaded.
  const hasEmail = notification.canRetry || notification.status?.reintentable === true
    || notification.isRetrying || notification.retryFailed;
  const override = unsent.includes(state) ? presentUnsent(repairState) : null;
  const status = override ?? (firstSend && hasEmail ? readyToSend : statuses[state]);
  const showsStatus = !notification.isLoading && !notification.isError && notification.isAvailable;
  const isOver = showsStatus && (override === delivered || override === closed);
  const busy = notification.isRefreshing || notification.isRetrying;

  return (
    <section aria-label="Notificación por email" className={`${card} p-5`}>
      <h2 className="text-[12px] font-extrabold uppercase tracking-wide text-text-3">Notificación por email</h2>
      <div className="mt-3" role="status" aria-live="polite" aria-atomic="true">
        {notification.isLoading ? (
          <div className="flex items-center gap-2 text-[13px] text-text-2">
            <Loader size="sm" /><span>Consultando el estado del email…</span>
          </div>
        ) : notification.isError || !notification.isAvailable ? (
          <p className="text-[13px] leading-relaxed text-text-2">No se pudo consultar el estado del email. La reparación sigue disponible.</p>
        ) : (
          <>
            <span className={`inline-flex rounded-md px-2.5 py-1 text-[12px] font-bold ${status.tone}`}>{status.label}</span>
            <p className="mt-2 text-[13px] leading-relaxed text-text-2">{status.description}</p>
          </>
        )}
      </div>
      {notification.retryFailed ? (
        <p role="alert" className="mt-3 text-[13px] leading-relaxed text-warning">
          No se pudo confirmar el pedido de envío. Actualizá el estado antes de intentar nuevamente.
        </p>
      ) : null}
      {isOver ? null : (
        <div className="mt-3 flex flex-col gap-2">
          {!override && (notification.canRetry || notification.isRetrying) ? (
            <button type="button" className={`${btnGhost} w-full`} onClick={() => { void notification.retry(); }}
              disabled={busy || !notification.canRetry}>
              {notification.isRetrying ? 'Solicitando envío…' : firstSend ? 'Enviar aviso por email' : 'Reintentar email'}
            </button>
          ) : null}
          <button type="button" className={`${btnGhost} w-full`} onClick={notification.refresh}
            disabled={busy || !notification.isAvailable}>
            {notification.isRefreshing ? 'Actualizando estado…' : 'Actualizar estado'}
          </button>
        </div>
      )}
    </section>
  );
};
