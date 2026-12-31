import { useState, type FormEvent } from 'react';
import { BotonConMotivo, MotivoVisible } from './BotonConMotivo';
import { FormField } from './FormField';
import { TelefonoWhatsappAyuda } from './TelefonoWhatsappAyuda';
import { useUpdateTelefonoTallerMutation } from '../api/mutations/cuenta.mutations';
import { MENSAJE_TELEFONO_INVALIDO, TELEFONO_MAX, esTelefonoValido } from '../utils/telefono';
import { limpiarTexto } from '../utils/texto';
import { TelefonoInput } from './CampoFiltrado';

const MOTIVO_SIN_CAMBIOS = 'Cambiá el teléfono para poder guardarlo.';

/** Sección "Teléfono del taller" de Cuenta: solo el titular (ADMIN) lo edita. */
export const AccountTelefonoTallerForm = ({ telefono }: { telefono: string | null }) => {
  const actual = telefono?.trim() ?? '';
  const update = useUpdateTelefonoTallerMutation();
  const [valor, setValor] = useState(actual);
  const [error, setError] = useState<string | undefined>();
  const [motivo, setMotivo] = useState<string | null>(null);
  const limpio = limpiarTexto(valor);
  const sinCambios = limpio === actual && limpio !== '';

  const guardar = (event?: FormEvent) => {
    event?.preventDefault();
    if (!limpio) { setError('El teléfono es requerido'); return; }
    if (limpio.length > TELEFONO_MAX) { setError(`Máximo ${TELEFONO_MAX}`); return; }
    if (!esTelefonoValido(limpio)) { setError(MENSAJE_TELEFONO_INVALIDO); return; }
    setError(undefined);
    update.mutate(limpio);
  };

  return (
    <section aria-labelledby="account-telefono-title" className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <h2 id="account-telefono-title" className="text-[16px] font-extrabold">Teléfono del taller</h2>
      <p className="mt-2 text-[13.5px] leading-relaxed text-text-2">Tus clientes lo usan para escribirte por WhatsApp o llamarte desde el link de seguimiento.</p>
      <form onSubmit={guardar} noValidate className="mt-4 space-y-3">
        <FormField label="Teléfono" error={error} htmlFor="account-telefono-taller">
          <TelefonoInput
            id="account-telefono-taller"
            value={valor}
            onChange={(e) => { setValor(e.target.value); setMotivo(null); if (error) setError(undefined); }}
            disabled={update.isPending}
            hasError={!!error}
          />
        </FormField>
        <TelefonoWhatsappAyuda value={valor} />
        <BotonConMotivo
          aria-label="Guardar teléfono"
          disabled={update.isPending}
          motivo={sinCambios && !error ? MOTIVO_SIN_CAMBIOS : null}
          onMotivo={setMotivo}
          onClick={() => guardar()}
          className="inline-flex min-h-11 items-center justify-center rounded-btn bg-primary px-4 py-2.5 text-[14px] font-bold text-primary-fg shadow-sm transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-60 aria-disabled:opacity-60 sm:min-h-0"
        >
          {update.isPending ? 'Guardando…' : 'Guardar teléfono'}
        </BotonConMotivo>
        <MotivoVisible motivo={motivo} />
      </form>
    </section>
  );
};
