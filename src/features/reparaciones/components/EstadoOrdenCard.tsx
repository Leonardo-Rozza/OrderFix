import { btnGhost, card } from '../../../components/ui';
import { getEstadoMeta } from '../../../config/estados';
import { ORDEN_CERRADA_SIN_CAMBIOS } from '../../../config/reparacionReglas';
import type { EstadoReparacion } from '../types';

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
      disabled={!clienteTelefono}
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
  </div>
);
