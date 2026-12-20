import { useState, type FormEvent } from 'react';
import { FormField } from './FormField';
import { PasswordInput } from './PasswordInput';
import { inputClass, btnPrimary, btnGhost } from './ui';
import { useCambiarPasswordMutation } from '../api/mutations/cuenta.mutations';
import { useOlvidePasswordMutation } from '../api/mutations/auth.mutations';
import { getApiErrorBody, mensajeDeCodigo } from '../api/errors';
import { MENSAJE_PASSWORD_LARGA, passwordFitsBytes } from '../utils/password';

type Campo = 'actual' | 'nueva' | 'repetida';
type Errores = Partial<Record<Campo, string>>;

/** Cuenta que entra con Google: no hay contraseña actual que pedir; se ofrece crear una por email. */
const GoogleOnlyPassword = ({ email }: { email: string }) => {
  const forgot = useOlvidePasswordMutation();
  return (
    <section aria-labelledby="account-password-title" className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <h2 id="account-password-title" className="text-[16px] font-extrabold">Contraseña</h2>
      <p className="mt-2 text-[13.5px] leading-relaxed text-text-2">
        Entrás con Google. Si querés también una contraseña, te mandamos un link por email.
      </p>
      {forgot.isSuccess
        ? <p role="status" className="mt-3 text-[13.5px] font-semibold text-success">Listo. Te mandamos el link a {email}. Revisá tu bandeja de entrada.</p>
        : <button type="button" className={`${btnGhost} mt-3 min-h-11`} disabled={forgot.isPending} onClick={() => forgot.mutate(email)}>
          {forgot.isPending ? 'Enviando…' : 'Mandame el link'}
        </button>}
    </section>
  );
};

interface Props {
  /** The account has no password (Google sign-in only). */
  googleOnly?: boolean;
  email?: string;
}

/** Sección "Cambiar contraseña" de Cuenta. El éxito deja la sesión abierta con un token nuevo. */
export const AccountPasswordForm = ({ googleOnly = false, email = '' }: Props) => {
  return googleOnly && email ? <GoogleOnlyPassword email={email} /> : <ChangePasswordForm />;
};

const ChangePasswordForm = () => {
  const cambiar = useCambiarPasswordMutation();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [errores, setErrores] = useState<Errores>({});

  const limpiar = (campo: Campo) => setErrores((prev) => (prev[campo] ? { ...prev, [campo]: undefined } : prev));

  const validar = (): Errores => {
    const found: Errores = {};
    if (!actual) found.actual = 'Ingresá tu contraseña actual';
    if (nueva.length < 6) found.nueva = 'Mínimo 6 caracteres';
    else if (!passwordFitsBytes(nueva)) found.nueva = MENSAJE_PASSWORD_LARGA;
    else if (nueva !== repetida) found.repetida = 'Las contraseñas no coinciden';
    return found;
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validar();
    setErrores(found);
    if (Object.keys(found).length > 0) return;
    try {
      await cambiar.mutateAsync({ passwordActual: actual, nuevaPassword: nueva });
      setActual('');
      setNueva('');
      setRepetida('');
    } catch (error) {
      const code = getApiErrorBody(error)?.code;
      if (code === 'PASSWORD_ACTUAL_INCORRECTA') setErrores({ actual: mensajeDeCodigo(code) });
      if (code === 'PASSWORD_DEMASIADO_LARGA') setErrores({ nueva: mensajeDeCodigo(code) });
    }
  };

  return (
    <section aria-labelledby="account-password-title" className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
      <h2 id="account-password-title" className="text-[16px] font-extrabold">Cambiar contraseña</h2>
      <p className="mt-2 text-[13.5px] leading-relaxed text-text-2">
        Usá entre 6 y 72 caracteres, sin acentos ni emojis.
      </p>
      <p className="mt-1 text-[13.5px] leading-relaxed text-text-2">
        Al cambiarla cerramos tus otras sesiones; esta sigue abierta.
      </p>
      <form onSubmit={onSubmit} noValidate className="mt-4 space-y-3" aria-busy={cambiar.isPending}>
        <FormField label="Contraseña actual" error={errores.actual} htmlFor="account-pass-actual">
          <PasswordInput
            id="account-pass-actual"
            autoComplete="current-password"
            value={actual}
            onChange={(e) => { setActual(e.target.value); limpiar('actual'); }}
            disabled={cambiar.isPending}
            className={inputClass(!!errores.actual)}
          />
        </FormField>
        <FormField label="Contraseña nueva" error={errores.nueva} htmlFor="account-pass-nueva">
          <PasswordInput
            id="account-pass-nueva"
            autoComplete="new-password"
            value={nueva}
            onChange={(e) => { setNueva(e.target.value); limpiar('nueva'); }}
            disabled={cambiar.isPending}
            className={inputClass(!!errores.nueva)}
          />
        </FormField>
        <FormField label="Repetí la contraseña nueva" error={errores.repetida} htmlFor="account-pass-repetida">
          <PasswordInput
            id="account-pass-repetida"
            autoComplete="new-password"
            value={repetida}
            onChange={(e) => { setRepetida(e.target.value); limpiar('repetida'); }}
            disabled={cambiar.isPending}
            className={inputClass(!!errores.repetida)}
          />
        </FormField>
        <button type="submit" className={btnPrimary} disabled={cambiar.isPending}>
          {cambiar.isPending ? 'Cambiando…' : 'Cambiar contraseña'}
        </button>
      </form>
    </section>
  );
};
