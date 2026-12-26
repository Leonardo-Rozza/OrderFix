import type { ReactNode } from 'react';
import { AuthIllustration } from './AuthIllustration';
import { AuthMark } from './AuthMark';
import { useAuthEntrance } from './useAuthEntrance';
import { useAuthPageChrome } from './useAuthPageChrome';
import { usePageTitle } from '../../hooks/usePageTitle';
import './auth.css';

interface AuthLayoutProps {
  /** `split`: illustration column + sheet (login, register). `centered`: mark + sheet. */
  variant: 'split' | 'centered';
  /** Document title (without the brand), e.g. "Ingresar". */
  title: string;
  children: ReactNode;
}

const Sheet = ({ children }: { children: ReactNode }) => (
  <div data-auth-sheet className="w-full max-w-[420px] short:max-w-[520px] rounded-3xl border border-[#2C2F35] bg-bg p-5 sm:p-9 short:p-4">
    {children}
  </div>
);

/** Always-dark blueprint shell shared by every public auth screen. Presentational only. */
export const AuthLayout = ({ variant, title, children }: AuthLayoutProps) => {
  usePageTitle(title);
  const scope = useAuthEntrance();
  useAuthPageChrome();
  if (variant === 'centered') {
    return (
      <div ref={scope} className="auth-a flex flex-col items-center justify-center gap-4 sm:gap-6 short:gap-3 px-5 py-4 sm:px-6 sm:py-10 short:py-3">
        <AuthMark />
        <Sheet>{children}</Sheet>
      </div>
    );
  }
  return (
    <div ref={scope} className="auth-a grid lg:grid-cols-[1.25fr_1fr]">
      <section className="hidden flex-col justify-between gap-6 px-12 py-10 short:gap-3 short:py-6 lg:flex xl:px-14">
        <AuthMark />
        <AuthIllustration />
        <div className="flex flex-col gap-4 short:gap-2">
          <h2 data-auth-headline className="auth-display auth-display-tight m-0 max-w-[11ch] text-[clamp(44px,min(5.3vw,9dvh),76px)] short:text-[clamp(32px,6dvh,44px)] uppercase leading-[0.92] tracking-[-0.01em]">
            Cada equipo, en su lugar.
          </h2>
          <p data-auth-headline className="m-0 max-w-[46ch] text-[17px] short:text-[15px] leading-normal text-text-2">
            Órdenes, estados y avisos al cliente, desde que el equipo entra hasta que se lo llevan.
          </p>
        </div>
      </section>
      <section className="flex flex-col items-center justify-center gap-4 sm:gap-6 px-5 py-4 sm:px-8 sm:py-12 short:py-3">
        <AuthMark className="lg:hidden" />
        <Sheet>{children}</Sheet>
      </section>
    </div>
  );
};
