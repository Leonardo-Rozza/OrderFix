import { useState } from 'react';
import { Link } from 'react-router';
import { AuthLayout } from '../components/auth/AuthLayout';
import { authButton, authField, authHeading, authLabel } from '../components/auth/authClasses';
import { useOlvidePasswordMutation } from '../api/mutations/auth.mutations';
import { useRetryAfter } from '../hooks/useRetryAfter';

/**
 * Olvidé mi contraseña: pide el email y dispara el envío del link de reset.
 * El backend responde siempre 200 (no revela si el email existe), así que el
 * mensaje de éxito es genérico a propósito.
 */
export const OlvidePasswordPage = () => {
  const olvide = useOlvidePasswordMutation();
  const retryAfter = useRetryAfter();
  const [email, setEmail] = useState('');
  const [enviado, setEnviado] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    try {
      await olvide.mutateAsync(email.trim());
      setEnviado(true);
    } catch (error) {
      retryAfter.startRetryAfter(error);
    }
  };

  return (
    <AuthLayout title="Recuperar contraseña" variant="centered">
        {enviado ? (
          <>
            <h1 className={authHeading}>Revisá tu casilla 📬</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-text-2">
              Si <span className="font-bold">{email}</span> está registrado, te mandamos un link para crear una
              contraseña nueva. Vence en 1 hora — si no llega, revisá spam.
            </p>
            <Link to="/login" className="mt-6 block text-center text-[14px] font-bold hover:underline">
              Volver a iniciar sesión
            </Link>
          </>
        ) : (
          <>
            <h1 className={authHeading}>¿Olvidaste tu contraseña?</h1>
            <p className="mt-2 text-[15px] text-text-2">
              Ingresá el email de tu cuenta y te mandamos un link para crear una nueva.
            </p>
            <form onSubmit={onSubmit} className="mt-5 space-y-3">
              <label htmlFor="olvide-email" className={`${authLabel} mb-0`}>Email</label>
              <input
                id="olvide-email"
                type="email"
                required
                autoComplete="email"
                placeholder="tecnico@mitaller.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={authField}
              />
              <button type="submit" className={authButton} disabled={olvide.isPending || retryAfter.isCoolingDown}>
                {retryAfter.isCoolingDown
                  ? `Reintentá en ${retryAfter.secondsRemaining} s`
                  : olvide.isPending
                    ? 'Enviando…'
                    : 'Enviarme el link'}
              </button>
              {retryAfter.isCoolingDown && (
                <p role="status" aria-live="polite" className="text-center text-[12.5px] font-semibold text-warning">
                  Demasiadas solicitudes. Esperá antes de pedir otro link.
                </p>
              )}
            </form>
            <Link to="/login" className="mt-5 block text-center text-[13px] font-bold text-text-2 hover:text-primary">
              ← Volver a iniciar sesión
            </Link>
          </>
        )}
    </AuthLayout>
  );
};
