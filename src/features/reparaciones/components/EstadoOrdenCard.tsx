import { btnGhost, card } from '../../../components/ui';
import { getEstadoMeta } from '../../../config/estados';
import { ORDEN_CERRADA_SIN_CAMBIOS } from '../../../config/reparacionReglas';
import { avisoLabel } from '../avisos';
import type { Aviso, EstadoReparacion } from '../types';

interface Props {
  /** Descripción del estado actual. */
  descripcion: string;
  /** Si la orden todavía admite algún cambio de estado. */
  conTransiciones: boolean;
  siguiente: EstadoReparacion | null;
  pending: boolean;
  clienteTelefono: string | null;
  onAvanzar: (destino: EstadoReparacion) => void;
  onCambiar: () => void;
  onAvisar: () => void;
  /** Se está registrando un aviso: el botón no admite otro click. */
  avisando?: boolean;
  /** Último aviso por el estado actual; ausente con un backend anterior. */
  ultimoAviso?: Aviso | null;
  /** Ese aviso se registró hace un momento por WhatsApp: todavía no sabemos si el mensaje salió. */
  avisoReciente?: boolean;
  deshaciendo?: boolean;
  onDeshacerAviso?: (avisoId: number) => void;
}

export const EstadoOrdenCard = ({
  descripcion,
  conTransiciones,
  siguiente,
  pending,
  clienteTelefono,
  onAvanzar,
  onCambiar,
  onAvisar,
  avisando = false,
  ultimoAviso = null,
  avisoReciente = false,
  deshaciendo = false,
  onDeshacerAviso,
}: Props) => (
  <div className={`${card} p-5`}>
    <div className="mb-2 text-[12px] font-extrabold uppercase tracking-wide text-text-3">Estado de la reparación</div>
    {conTransiciones ? (
      <>
        <p className="mb-3 text-[13px] text-text-2">{descripcion}</p>
        {siguiente && (
          <button
            type="button"
            onClick={() => onAvanzar(siguiente)}
            disabled={pending}
            className="mb-2.5 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-primary py-3 text-[14px] font-bold text-primary-fg shadow-sm transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-60 sm:min-h-0"
          >
            Marcar como {getEstadoMeta(siguiente).label.toLowerCase()}
            <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </button>
        )}
        <button
          type="button"
          onClick={() => onCambiar()}
          disabled={pending}
          className={`${btnGhost} w-full`}
        >
          Cambiar estado
        </button>
      </>
    ) : (
      <p className="text-[13.5px] font-semibold text-text-2">{ORDEN_CERRADA_SIN_CAMBIOS}</p>
    )}
    <button
      onClick={onAvisar}
      disabled={!clienteTelefono || avisando}
      aria-busy={avisando}
      aria-describedby={clienteTelefono ? undefined : 'avisar-motivo'}
      className={`${btnGhost} mt-2.5 w-full`}
    >
      <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.7A8.4 8.4 0 1 1 21 11.5z" />
      </svg>
      Avisar al cliente
    </button>
    {!clienteTelefono && (
      <p id="avisar-motivo" className="mt-2 text-[12.5px] text-text-2">
        Este cliente no tiene teléfono cargado. Agregalo en su ficha para avisarle por WhatsApp, o copiá el link de seguimiento y pasáselo.
      </p>
    )}
    {ultimoAviso && (
      <div className="mt-2.5 text-[12.5px] text-text-2">
        <p className="m-0">{avisoLabel(ultimoAviso)}</p>
        {avisoReciente && ultimoAviso.canal === 'WHATSAPP' && (
          <p className="m-0 mt-0.5">Si no mandaste el mensaje, deshacelo.</p>
        )}
        {ultimoAviso.canal !== 'EMAIL' && onDeshacerAviso && (
          <button
            type="button"
            aria-label="Deshacer aviso"
            disabled={deshaciendo}
            onClick={() => onDeshacerAviso(ultimoAviso.id)}
            className="-ml-2 min-h-11 rounded-lg px-2 font-bold text-text underline underline-offset-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-60 sm:min-h-0"
          >
            Deshacer
          </button>
        )}
      </div>
    )}
  </div>
);
