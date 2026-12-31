import { useState, type FormEvent } from 'react';
import { BotonConMotivo, MotivoVisible } from './BotonConMotivo';
import { FormField } from './FormField';
import { inputClass } from './ui';
import { useUpdateNombrePerfilMutation } from '../api/mutations/cuenta.mutations';
import { errorDeTexto, limpiarTexto } from '../utils/texto';

const MOTIVO_SIN_CAMBIOS = 'Cambiá el nombre para poder guardarlo.';

/** Sección "Tu nombre" de Cuenta: cualquier usuario edita su propio nombre. */
export const AccountNameForm = ({ username }: { username: string }) => {
  const update = useUpdateNombrePerfilMutation();
  const [nombre, setNombre] = useState(username);
  const [error, setError] = useState<string | undefined>();
  const [motivo, setMotivo] = useState<string | null>(null);
  const limpio = limpiarTexto(nombre);
  const sinCambios = limpio === username;

  const guardar = (event?: FormEvent) => {
    event?.preventDefault();
    if (!limpio) { setError('El nombre es requerido'); return; }
    const invalido = errorDeTexto(limpio, 50);
    if (invalido) { setError(invalido); return; }
    setError(undefined);
    update.mutate(limpio);
  };

  return (
    <section aria-labelledby="account-name-title" className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <h2 id="account-name-title" className="text-[16px] font-extrabold">Tu nombre</h2>
      <p className="mt-2 text-[13.5px] leading-relaxed text-text-2">Es el nombre que ve el resto del taller.</p>
      <form onSubmit={guardar} noValidate className="mt-4 space-y-3">
        <FormField label="Nombre" error={error} htmlFor="account-nombre">
          <input
            id="account-nombre"
            type="text"
            value={nombre}
            onChange={(e) => { setNombre(e.target.value); setMotivo(null); if (error) setError(undefined); }}
            disabled={update.isPending}
            className={inputClass(!!error)}
          />
        </FormField>
        <BotonConMotivo
          aria-label="Guardar nombre"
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
