import { card } from '../../../components/ui';
import { cuentaLabel } from '../../../config/ingreso';
import { fotosPorMomento } from '../reparacion';
import type { Reparacion, ReparacionCredenciales } from '../types';

interface Props {
  reparacion: Reparacion;
  /** Secretos del equipo: viven sólo en memoria de la ficha autenticada. */
  credenciales: ReparacionCredenciales;
}

/** Detalles del ingreso: riesgos, técnico, accesos, condiciones, observaciones y fotos viejas guardadas como enlace. */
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

  const datos = [
    { label: 'Técnico', value: rep.tecnicoNombre },
    { label: 'Patrón de desbloqueo', value: credenciales.patronDesbloqueo, mono: true },
    { label: 'PIN / contraseña', value: credenciales.pinDesbloqueo, mono: true },
    { label: 'Accesorios', value: rep.accesorios },
    { label: 'Condiciones de ingreso', value: rep.condicionesIngreso, wide: true },
    { label: 'Observaciones internas', value: rep.observaciones, wide: true },
  ].filter((dato) => Boolean(dato.value));
  const fotosViejas = (rep.fotos?.length ?? 0) > 0;

  if (datos.length === 0 && flagsRiesgo.length === 0 && !fotosViejas) return null;

  return (
    <div className={`${card} min-w-0 space-y-3.5 p-5`}>
      <h2 className="text-[15px] font-extrabold">Detalles del ingreso</h2>
      {flagsRiesgo.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {flagsRiesgo.map((f) => (
            <span key={f} className="inline-flex items-center rounded-full bg-warning-soft px-2.5 py-1 text-[11.5px] font-extrabold text-warning">
              {f}
            </span>
          ))}
        </div>
      )}
      {datos.length > 0 && (
        <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-[13.5px] sm:grid-cols-2">
          {datos.map(({ label, value, mono, wide }) => (
            <div key={label} className={`min-w-0 ${wide ? 'sm:col-span-2' : ''}`}>
              <dt className="text-[12px] font-extrabold uppercase tracking-wide text-text-3">{label}</dt>
              <dd className={`m-0 whitespace-pre-line break-words font-semibold leading-relaxed ${mono ? 'font-mono' : ''}`}>{value}</dd>
            </div>
          ))}
        </dl>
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
            <div key={momento}>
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
