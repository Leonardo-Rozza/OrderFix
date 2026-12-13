import { card } from '../../../components/ui';
import { cuentaLabel } from '../../../config/ingreso';
import { fotosPorMomento } from '../reparacion';
import type { Reparacion, ReparacionCredenciales } from '../types';

interface Props {
  reparacion: Reparacion;
  /** Secretos del equipo: viven sólo en memoria de la ficha autenticada. */
  credenciales: ReparacionCredenciales;
}

/** Datos de ingreso de la orden: riesgos, accesos, condiciones, observaciones y fotos del ingreso. */
export const OrdenTrabajoCard = ({ reparacion: rep, credenciales }: Props) => {
  const flagsRiesgo = [
    rep.mojado && 'Mojado / cayó al agua',
    rep.trabajoEnPlaca && 'Trabajo en placa',
    rep.noTesteableAlIngreso && 'No testeable al ingreso',
    rep.tieneBloqueoPantalla && 'Bloqueo de pantalla',
    rep.tieneCuentaVinculada &&
      rep.tieneCuentaVinculada !== 'NINGUNA' &&
      `Cuenta ${cuentaLabel(rep.tieneCuentaVinculada)} ${rep.clienteConoceCredenciales ? '(con credenciales)' : '(sin credenciales)'}`,
  ].filter(Boolean) as string[];

  if (!(credenciales.patronDesbloqueo ||
    credenciales.pinDesbloqueo ||
    rep.accesorios ||
    rep.condicionesIngreso ||
    rep.observaciones ||
    rep.tecnicoNombre ||
    flagsRiesgo.length > 0 ||
    (rep.fotos?.length ?? 0) > 0)) return null;

  return (
    <div className={`${card} p-5`}>
      <div className="mb-3.5 text-[15px] font-extrabold">Orden de trabajo</div>
      {flagsRiesgo.length > 0 && (
        <div className="mb-3.5 flex flex-wrap gap-1.5">
          {flagsRiesgo.map((f) => (
            <span key={f} className="inline-flex items-center rounded-full bg-warning-soft px-2.5 py-1 text-[11.5px] font-extrabold text-warning">
              {f}
            </span>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 gap-x-8 gap-y-3 text-[13.5px] sm:grid-cols-2">
        {rep.tecnicoNombre && (
          <div>
            <span className="text-text-3">Técnico: </span>
            <span className="font-semibold">{rep.tecnicoNombre}</span>
          </div>
        )}
        {credenciales.patronDesbloqueo && (
          <div>
            <span className="text-text-3">Patrón: </span>
            <span className="font-mono font-semibold">{credenciales.patronDesbloqueo}</span>
          </div>
        )}
        {credenciales.pinDesbloqueo && (
          <div>
            <span className="text-text-3">PIN: </span>
            <span className="font-mono font-semibold">{credenciales.pinDesbloqueo}</span>
          </div>
        )}
        {rep.accesorios && (
          <div>
            <span className="text-text-3">Accesorios: </span>
            <span className="font-semibold">{rep.accesorios}</span>
          </div>
        )}
      </div>
      {rep.condicionesIngreso && (
        <div className="mt-3.5 border-t border-border pt-3.5">
          <div className="mb-1 text-[12px] font-extrabold uppercase tracking-wide text-text-3">Condiciones de ingreso</div>
          <div className="text-[13.5px] leading-relaxed">{rep.condicionesIngreso}</div>
        </div>
      )}
      {rep.observaciones && (
        <div className="mt-3.5 border-t border-border pt-3.5">
          <div className="mb-1 text-[12px] font-extrabold uppercase tracking-wide text-text-3">Observaciones (privado)</div>
          <div className="text-[13.5px] leading-relaxed text-text-2">{rep.observaciones}</div>
        </div>
      )}
      {(rep.fotos?.length ?? 0) > 0 &&
        (
          [
            { momento: 'INGRESO', label: 'Fotos del ingreso', alt: 'Foto del ingreso' },
            { momento: 'POST_REPARACION', label: 'Fotos post-reparación', alt: 'Foto post-reparación' },
          ] as const
        ).map(({ momento, label, alt }) => {
          const fotos = fotosPorMomento(rep.fotos, momento);
          if (fotos.length === 0) return null;
          return (
            <div key={momento} className="mt-3.5 border-t border-border pt-3.5">
              <div className="mb-2 text-[12px] font-extrabold uppercase tracking-wide text-text-3">{label}</div>
              <div className="flex flex-wrap gap-2">
                {fotos.map((url) => (
                  <a key={url} href={url} target="_blank" rel="noreferrer" className="block">
                    <img src={url} alt={alt} className="h-16 w-16 rounded-lg border border-border object-cover" />
                  </a>
                ))}
              </div>
            </div>
          );
        })}
    </div>
  );
};
