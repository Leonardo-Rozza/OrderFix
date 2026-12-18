import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { AuthLayout } from '../components/auth/AuthLayout';
import { authButton, authError, authField, authFieldError, authHeading, authLabel } from '../components/auth/authClasses';
import { useResetPasswordMutation } from '../api/mutations/auth.mutations';
import { MENSAJE_PASSWORD_LARGA, passwordFitsBytes } from '../utils/password';
import { PasswordInput } from '../components/PasswordInput';
import { useRetryAfter } from '../hooks/useRetryAfter';
import { authStore } from '../store/auth.store';
import { useNoIndex } from '../hooks/useNoIndex';

/**
 * Pantalla a la que llega el link del email ({front}/reset-password?token=...).
 * Pide la contraseña nueva y la resetea; el token es de un solo uso y vence en 1 h.
 */
export const ResetPasswordPage = () => {
  useNoIndex();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') ?? '';
  const reset = useResetPasswordMutation();
  const retryAfter = useRetryAfter();

  const [password, setPassword] = useState('');
  const [repetir, setRepetir] = useState('');
  const [error, setError] = useState<string | null>(null);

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
      await reset.mutateAsync({ token, nuevaPassword: password });
      // Una sesión abierta en este navegador es de otra persona: /login la reabriría.
      if (authStore.getState().isAuthenticated) authStore.getState().logout();
      navigate('/login', { replace: true });
    } catch (mutationError) {
      retryAfter.startRetryAfter(mutationError);
    }
  };

  return (
    <AuthLayout title="Restablecer contraseña" variant="centered">
        {!token ? (
          <>
            <h1 className={authHeading}>Link inválido</h1>
            <p className="mt-2 text-[15px] text-text-2">
              A este link le falta el código. Abrí el enlace completo desde el email, o pedí uno nuevo.
            </p>
            <Link to="/olvide-password" className="mt-6 block text-center text-[14px] font-bold hover:underline">
              Pedir un link nuevo
            </Link>
          </>
        ) : (
          <>
            <h1 className={authHeading}>Creá tu nueva contraseña</h1>
            <form onSubmit={onSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="nueva" className={authLabel}>
                  Nueva contraseña
                </label>
                <PasswordInput
                  id="nueva"
                  autoComplete="new-password"
                  placeholder="Mínimo 6 caracteres"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  className={error ? authFieldError : authField}
                  aria-invalid={!!error}
                  aria-describedby={error ? 'reset-password-error' : undefined}
                />
              </div>
              <div>
                <label htmlFor="repetir" className={authLabel}>
                  Repetila
                </label>
                <PasswordInput
                  id="repetir"
                  autoComplete="new-password"
                  placeholder="La misma de arriba"
                  value={repetir}
                  onChange={(e) => {
                    setRepetir(e.target.value);
                    if (error) setError(null);
                  }}
                  className={error ? authFieldError : authField}
                  aria-invalid={!!error}
                  aria-describedby={error ? 'reset-password-error' : undefined}
                />
              </div>
              {error && (
                <p id="reset-password-error" role="alert" className={`${authError} mt-0 font-semibold`}>
                  {error}
                </p>
              )}
              <button type="submit" className={authButton} disabled={reset.isPending || retryAfter.isCoolingDown}>
                {retryAfter.isCoolingDown
                  ? `Reintentá en ${retryAfter.secondsRemaining} s`
                  : reset.isPending
                    ? 'Guardando…'
                    : 'Cambiar contraseña'}
              </button>
              {retryAfter.isCoolingDown && (
                <p role="status" aria-live="polite" className="text-center text-[12.5px] font-semibold text-warning">
                  Demasiadas solicitudes. Esperá antes de volver a guardar.
                </p>
              )}
            </form>
            <p className="mt-4 text-center text-[12px] text-text-3">
              ¿El link venció?{' '}
              <Link to="/olvide-password" className="font-bold hover:underline">
                Pedí uno nuevo
              </Link>
            </p>
          </>
        )}
    </AuthLayout>
  );
};
