import { useState, type FormEvent } from 'react';
import { BotonConMotivo, MotivoVisible } from './BotonConMotivo';
import { FormField } from './FormField';
import { inputClass } from './ui';
import { useUpdateNombreTallerMutation } from '../api/mutations/cuenta.mutations';
import { errorDeTexto, limpiarTexto } from '../utils/texto';

const NOMBRE_MAX = 120;
const MOTIVO_SIN_CAMBIOS = 'Cambiá el nombre para poder guardarlo.';

/** Sección "Nombre del taller" de Cuenta: solo el titular (ADMIN) lo edita. */
export const AccountNombreTallerForm = ({ nombre }: { nombre: string }) => {
  const update = useUpdateNombreTallerMutation();
  const [valor, setValor] = useState(nombre);
  const [error, setError] = useState<string | undefined>();
  const [motivo, setMotivo] = useState<string | null>(null);
  // El servidor deja un solo espacio entre palabras: se compara y se manda igual.
  const limpio = limpiarTexto(valor);
  const sinCambios = limpio === nombre;

  const guardar = (event?: FormEvent) => {
    event?.preventDefault();
    if (sinCambios) { setMotivo(MOTIVO_SIN_CAMBIOS); return; }
    if (!limpio) { setError('El nombre del taller es requerido'); return; }
    const invalido = errorDeTexto(limpio, NOMBRE_MAX);
    if (invalido) { setError(invalido); return; }
    setError(undefined);
    update.mutate(limpio);
  };

  return (
    <section aria-labelledby="account-nombre-taller-title" className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <h2 id="account-nombre-taller-title" className="text-[16px] font-extrabold">Nombre del taller</h2>
      <p className="mt-2 text-[13.5px] leading-relaxed text-text-2">Aparece en el link de seguimiento, los mensajes de WhatsApp y el resumen de cada reparación. Si lo cambiás, los links que ya mandaste muestran el nombre nuevo.</p>
      <form onSubmit={guardar} noValidate className="mt-4 space-y-3">
        <FormField label="Nombre que ven tus clientes" error={error} htmlFor="account-nombre-taller">
          <input
            id="account-nombre-taller"
            type="text"
            autoComplete="organization"
            value={valor}
            onChange={(e) => { setValor(e.target.value); setMotivo(null); if (error) setError(undefined); }}
            disabled={update.isPending}
            className={inputClass(!!error)}
          />
        </FormField>
        <BotonConMotivo
          aria-label="Guardar nombre del taller"
          disabled={update.isPending}
          motivo={sinCambios && !error ? MOTIVO_SIN_CAMBIOS : null}
          onMotivo={setMotivo}
          onClick={() => guardar()}
          className="inline-flex min-h-11 items-center justify-center rounded-btn bg-primary px-4 py-2.5 text-[14px] font-bold text-primary-fg shadow-sm transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-60 aria-disabled:opacity-60 sm:min-h-0"
        >
          {update.isPending ? 'Guardando…' : 'Guardar nombre'}
        </BotonConMotivo>
        <MotivoVisible motivo={motivo} />
      </form>
    </section>
  );
};
