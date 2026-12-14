import { WrenchMark } from '../brand/WrenchMark';

/** Wrench mark + OrdenFix wordmark (uppercased by CSS) for the auth screens (decorative icon). */
export const AuthMark = ({ className = '' }: { className?: string }) => (
  <div className={`flex items-center gap-3 ${className}`}>
    <WrenchMark size={34} />
    <span className="auth-display text-[22px] uppercase tracking-[0.08em]">OrdenFix</span>
  </div>
);
