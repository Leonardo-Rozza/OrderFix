import { Link } from 'react-router';
import { EstadoBadge } from '../../../components/EstadoBadge';
import { LogoWhatsapp } from '../../../components/LogoWhatsapp';
import { btnGhost } from '../../../components/ui';
import { motivoLabel } from '../avisos';
import type { AvisoPendiente } from '../types';

interface Props {
  aviso: AvisoPendiente;
  /** Hay un aviso registrándose: no se puede tocar otro botón hasta que termine. */
  pending: boolean;
  onWhatsapp: (aviso: AvisoPendiente) => void;
  onManual: (aviso: AvisoPendiente) => void;
}

/** Un cliente por avisar: la reparación, por qué está acá y las dos formas de registrar el aviso. */
export const AvisoPendienteFila = ({ aviso, pending, onWhatsapp, onManual }: Props) => {
  const orden = aviso.numeroOrden ?? `#${aviso.reparacionId}`;
  const sinTelefono = !aviso.telefono;
  const motivoId = `aviso-${aviso.reparacionId}-sin-telefono`;

  return (
    <article className="flex flex-col gap-3 border-b border-border px-4 py-3.5 last:border-0 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1 lg:flex lg:items-center lg:gap-6">
        <Link
          to={`/reparaciones/${aviso.reparacionId}`}
          className="block min-h-11 min-w-0 rounded-md py-1 text-text hover:text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-0 lg:flex-1"
        >
          <span className="block font-mono text-[12.5px] font-semibold text-primary">{orden}</span>
          <span className="block text-[14px] font-bold [overflow-wrap:anywhere]">{aviso.cliente}</span>
          <span className="block text-[13px] text-text-2 [overflow-wrap:anywhere]">{aviso.equipo}</span>
        </Link>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 lg:mt-0 lg:min-w-0 lg:flex-1">
          <EstadoBadge estado={aviso.estado} />
          <span className="text-[13px] font-semibold">{motivoLabel(aviso)}</span>
        </div>
      </div>
      {/* En el celular van juntos y, si no entran, uno debajo del otro. */}
      <div className="flex flex-wrap gap-2 sm:w-[240px] sm:shrink-0">
        <button
          type="button"
          aria-label={`Avisar por WhatsApp a ${aviso.cliente}`}
          aria-describedby={sinTelefono ? motivoId : undefined}
          disabled={pending || sinTelefono}
          onClick={() => onWhatsapp(aviso)}
          className={`${btnGhost} flex-auto`}
        >
          <LogoWhatsapp />
          Avisar
        </button>
        <button
          type="button"
          aria-label={`Ya le avisé a ${aviso.cliente}`}
          disabled={pending}
          onClick={() => onManual(aviso)}
          className={`${btnGhost} flex-auto`}
        >
          Ya le avisé
        </button>
        {sinTelefono && (
          <p id={motivoId} className="m-0 basis-full text-[12.5px] text-text-2">No tiene teléfono cargado.</p>
        )}
      </div>
    </article>
  );
};
