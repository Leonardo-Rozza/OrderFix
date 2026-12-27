import type { OfertaPro, Suscripcion } from '../../types';
import { ContractTermsNote } from '../../components/LegalLinks';
import { btnGhost } from '../../components/ui';
import { detalleRenovacion, getRenovacionPro, puedeCancelar, textoCancelar } from '../../utils/renovacionPro';

const MOTIVO_CONTRATACION_APAGADA = 'La contratación de PRO no está disponible por el momento.';
const SE_RENUEVA = 'Se cobra todos los meses por Mercado Pago hasta que canceles. Cancelás cuando quieras desde esta pantalla.';
const MES_DESDE_HOY = 'Si pagás hoy, tu mes empieza hoy: los días de prueba que te quedan no se suman.';

const botonContratar = 'min-h-11 w-full rounded-btn bg-primary py-3 text-[14px] font-bold text-primary-fg';
const nota = 'text-[12.5px] leading-relaxed text-text-2';

interface Props {
  suscripcion: Suscripcion;
  oferta: OfertaPro | null;
  isAdmin: boolean;
  contratando: boolean;
  onContratar: () => void;
  onCancelar: () => void;
}

/**
 * Lo que el titular puede hacer con PRO. Con una suscripción viva en Mercado Pago se administra esa;
 * recién cuando no hay ninguna se ofrece contratar, porque el servidor rechaza una segunda.
 */
export const ProPlanActions = ({ suscripcion, oferta, isAdmin, contratando, onContratar, onCancelar }: Props) => {
  const proActivo = suscripcion.plan === 'PRO' && suscripcion.estado === 'ACTIVA';
  const esTrial = suscripcion.estado === 'TRIAL';
  const suspendido = suscripcion.plan === 'PRO' && !proActivo;
  const planActual = proActivo && (
    <div className="rounded-xl bg-surface-3 py-3 text-center text-[14px] font-bold text-text-2">Tu plan actual</div>
  );

  if (!isAdmin) {
    return planActual || (
      <div className="rounded-xl bg-surface-3 px-3 py-3 text-center text-[12.5px] font-semibold text-text-2">
        La suscripción la gestiona el titular del taller.
      </div>
    );
  }

  if (proActivo || getRenovacionPro(suscripcion)) {
    const detalle = detalleRenovacion(suscripcion).join(' ');
    return (
      <div className="space-y-3">
        {planActual}
        {detalle && <p className={nota}>{detalle}</p>}
        {puedeCancelar(suscripcion) && (
          <button type="button" onClick={onCancelar} className={`${btnGhost} w-full`}>
            {textoCancelar(suscripcion)}
          </button>
        )}
      </div>
    );
  }

  if (!oferta) return null;
  const texto = suspendido ? 'Contratar PRO' : esTrial ? 'Activar PRO ahora' : 'Suscribirme a PRO';

  if (!oferta.contratacionDisponible) {
    return (
      <div className="space-y-2">
        <button type="button" aria-disabled="true" aria-describedby="contratacion-apagada" className={`${botonContratar} cursor-not-allowed opacity-60`}>
          {texto}
        </button>
        <p id="contratacion-apagada" className="rounded-xl bg-surface-3 px-3 py-3 text-center text-[12.5px] font-semibold text-text-2">
          {MOTIVO_CONTRATACION_APAGADA}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={onContratar}
        disabled={contratando}
        aria-busy={contratando}
        aria-describedby="contratacion-condiciones"
        className={`${botonContratar} shadow-sm transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-60`}
      >
        {contratando ? 'Redirigiendo…' : texto}
      </button>
      <p id="contratacion-condiciones" className={nota}>{esTrial ? `${SE_RENUEVA} ${MES_DESDE_HOY}` : SE_RENUEVA}</p>
      <ContractTermsNote className={nota} />
    </div>
  );
};
