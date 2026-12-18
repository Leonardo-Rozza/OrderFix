import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { AuthLayout } from '../components/auth/AuthLayout';
import { authButton, authError, authField, authFieldError, authHeading, authLabel } from '../components/auth/authClasses';
import { useAceptarInvitacionMutation } from '../api/mutations/auth.mutations';
import { getApiErrorBody, mensajeDeCodigo } from '../api/errors';
import { MENSAJE_PASSWORD_LARGA, passwordFitsBytes } from '../utils/password';
import { PasswordInput } from '../components/PasswordInput';
import { useRetryAfter } from '../hooks/useRetryAfter';
import { authStore } from '../store/auth.store';
import { useNoIndex } from '../hooks/useNoIndex';

/**
 * Pantalla a la que llega el link de la invitación ({front}/invitacion?token=...).
 * El empleado elige su contraseña; abrir el link confirma su email. No inicia sesión:
 * después se lo lleva al login. Funciona con o sin sesión abierta, igual que reset-password.
 */
export const AceptarInvitacionPage = () => {
  useNoIndex();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') ?? '';
  const aceptar = useAceptarInvitacionMutation();
  const retryAfter = useRetryAfter();

  const [password, setPassword] = useState('');
  const [repetir, setRepetir] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [invalida, setInvalida] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres');
      return;
    }
    if (!passwordFitsBytes(password)) {
      setError(MENSAJE_PASSWORD_LARGA);
      return;
    }
    if (password !== repetir) {
      setError('Las contraseñas no coinciden');
      return;
    }
    try {
      await aceptar.mutateAsync({ token, nuevaPassword: password });
      // Una sesión abierta en este navegador es de otra persona: /login la reabriría.
      if (authStore.getState().isAuthenticated) authStore.getState().logout();
      navigate('/login', { replace: true });
    } catch (mutationError) {
      const code = getApiErrorBody(mutationError)?.code;
      if (code === 'INVITACION_INVALIDA') setInvalida(true);
      else if (code === 'PASSWORD_DEMASIADO_LARGA') setError(mensajeDeCodigo(code) ?? MENSAJE_PASSWORD_LARGA);
      else retryAfter.startRetryAfter(mutationError);
    }
  };

  const limpiar = () => { if (error) setError(null); };

  if (!token) {
    return (
      <AuthLayout title="Aceptar invitación" variant="centered">
        <h1 className={authHeading}>Link incompleto</h1>
        <p className="mt-2 text-[15px] text-text-2">
          A este link le falta el código. Abrí el enlace completo desde el email de la invitación.
        </p>
        <Link to="/login" className="mt-6 block text-center text-[14px] font-bold hover:underline">
          Ir a iniciar sesión
        </Link>
      </AuthLayout>
    );
  }

  if (invalida) {
    return (
      <AuthLayout title="Aceptar invitación" variant="centered">
        <h1 className={authHeading}>Esta invitación ya no sirve</h1>
        <p role="alert" className="mt-2 text-[15px] text-text-2">{mensajeDeCodigo('INVITACION_INVALIDA')}</p>
        <Link to="/login" className="mt-6 block text-center text-[14px] font-bold hover:underline">
          Ir a iniciar sesión
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Aceptar invitación" variant="centered">
      <h1 className={authHeading}>Creá tu contraseña</h1>
      <p className="mt-2 text-[15px] text-text-2">
        Te invitaron a sumarte al taller. Elegí la contraseña con la que vas a entrar.
      </p>
      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="invitacion-password" className={authLabel}>
            Contraseña
          </label>
          <PasswordInput
            id="invitacion-password"
            autoComplete="new-password"
            placeholder="Mínimo 6 caracteres"
            value={password}
            onChange={(e) => { setPassword(e.target.value); limpiar(); }}
            className={error ? authFieldError : authField}
            aria-invalid={!!error}
            aria-describedby={error ? 'invitacion-error invitacion-regla' : 'invitacion-regla'}
          />
          <p id="invitacion-regla" className="mt-1.5 text-[12.5px] text-text-3">
            Usá entre 6 y 72 caracteres, sin acentos ni emojis.
          </p>
        </div>
        <div>
          <label htmlFor="invitacion-repetir" className={authLabel}>
            Repetila
          </label>
          <PasswordInput
            id="invitacion-repetir"
            autoComplete="new-password"
            placeholder="La misma de arriba"
            value={repetir}
            onChange={(e) => { setRepetir(e.target.value); limpiar(); }}
            className={error ? authFieldError : authField}
            aria-invalid={!!error}
            aria-describedby={error ? 'invitacion-error' : undefined}
          />
        </div>
        {error && (
          <p id="invitacion-error" role="alert" className={`${authError} mt-0 font-semibold`}>
            {error}
          </p>
        )}
        <button type="submit" className={authButton} disabled={aceptar.isPending || retryAfter.isCoolingDown}>
          {retryAfter.isCoolingDown
            ? `Reintentá en ${retryAfter.secondsRemaining} s`
            : aceptar.isPending
              ? 'Guardando…'
              : 'Crear contraseña'}
        </button>
        {retryAfter.isCoolingDown && (
          <p role="status" aria-live="polite" className="text-center text-[12.5px] font-semibold text-warning">
            Demasiadas solicitudes. Esperá antes de volver a guardar.
          </p>
        )}
      </form>
    </AuthLayout>
  );
};
