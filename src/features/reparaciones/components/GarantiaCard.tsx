import { btnGhost, card } from '../../../components/ui';
import { formatDate } from '../../../utils/format';
import type { Reparacion } from '../types';

interface Props {
  reparacion: Reparacion;
  onReclamo: () => void;
}

/** Garantía y conformidad: aparecen a partir de la entrega. */
export const GarantiaCard = ({ reparacion: rep, onReclamo }: Props) => {
  if (!(rep.garantiaFin || rep.garantiaInicio || rep.fechaConformidadEntrega)) return null;

  return (
    <div className={`${card} p-4`}>
      <div className="text-[12px] font-extrabold uppercase tracking-wide text-text-3">Garantía</div>
      {rep.garantiaFin && (
        <div className="mt-2">
          {rep.garantiaVigente ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[12px] font-extrabold text-success">
              Vigente hasta el {formatDate(rep.garantiaFin)}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-surface-3 px-2.5 py-1 text-[12px] font-extrabold text-text-2">
              Venció el {formatDate(rep.garantiaFin)}
            </span>
          )}
        </div>
      )}
      {rep.garantiaCondiciones && (
        <p className="mt-2 text-[12.5px] leading-relaxed text-text-2">{rep.garantiaCondiciones}</p>
      )}
      {rep.fechaConformidadEntrega && (
        <div className="mt-2 text-[12.5px] text-text-3">
          Retiró conforme el {formatDate(rep.fechaConformidadEntrega)}
        </div>
      )}
      {rep.garantiaVigente && !rep.esGarantia && (
        <button
          type="button"
          onClick={() => onReclamo()}
          className={`${btnGhost} mt-3 w-full text-[13px]`}
        >
          <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          Reclamo en garantía
        </button>
      )}
    </div>
  );
};
