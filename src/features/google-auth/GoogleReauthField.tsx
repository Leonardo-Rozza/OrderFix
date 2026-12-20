import { GoogleSignInButton } from './GoogleSignInButton';

interface Props {
  /** Stays true once Google confirmed the person. */
  confirmed: boolean;
  onCredential: (credential: string) => void;
  disabled?: boolean;
}

/** Replaces the "Contraseña actual" field for accounts that sign in with Google only. */
export const GoogleReauthField = ({ confirmed, onCredential, disabled = false }: Props) => (
  <div className="space-y-2" data-testid="google-reauth">
    <p className="m-0 text-sm font-bold">Confirmá con Google</p>
    <p className="m-0 text-[13px] leading-snug text-text-2">Entrás con Google, así que no tenés contraseña. Elegí tu cuenta para confirmar que sos vos.</p>
    <GoogleSignInButton variant="app" label="Confirmar con Google" onCredential={onCredential} disabled={disabled} />
    {confirmed && <p role="status" className="m-0 text-[13px] font-semibold text-success">Listo, confirmaste con tu cuenta de Google.</p>}
  </div>
);
