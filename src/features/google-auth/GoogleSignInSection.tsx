import { authError } from '../../components/auth/authClasses';
import { useGoogleAuthEnabled } from './availability';
import { GoogleSignInButton } from './GoogleSignInButton';

interface Props {
  context: 'signin' | 'signup';
  onCredential: (credential: string) => void;
  busy: boolean;
  notice: string | null;
  /** `before` sits above the form (sign-up), `after` below it (sign-in). */
  placement: 'before' | 'after';
}

const Divider = () => (
  <div className="flex items-center gap-3 text-[12.5px] text-text-3" aria-hidden="true">
    <span className="h-px flex-1 bg-border" />o<span className="h-px flex-1 bg-border" />
  </div>
);

/** Google button with its "o" divider and inline error, for the auth screens. Nothing when switched off. */
export const GoogleSignInSection = ({ context, onCredential, busy, notice, placement }: Props) => {
  const enabled = useGoogleAuthEnabled();
  if (!enabled) return null;
  return (
    <div className="flex flex-col gap-4">
      {placement === 'after' && <Divider />}
      <GoogleSignInButton context={context} theme="dark" disabled={busy} onCredential={onCredential} />
      {notice && <p role="alert" className={`m-0 ${authError}`}>{notice}</p>}
      {placement === 'before' && <Divider />}
    </div>
  );
};
