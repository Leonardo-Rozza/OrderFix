import type { ReactNode } from 'react';
import { AuthIllustration } from './AuthIllustration';
import { AuthMark } from './AuthMark';
import { useAuthEntrance } from './useAuthEntrance';
import './auth.css';

interface AuthLayoutProps {
  /** `split`: illustration column + sheet (login, register). `centered`: mark + sheet. */
  variant: 'split' | 'centered';
  children: ReactNode;
}

const Sheet = ({ children }: { children: ReactNode }) => (
  <div data-auth-sheet className="w-full max-w-[420px] rounded-3xl border border-[#2C2F35] bg-bg p-6 sm:p-9">
    {children}
  </div>
);

/** Always-dark blueprint shell shared by every public auth screen. Presentational only. */
export const AuthLayout = ({ variant, children }: AuthLayoutProps) => {
  const scope = useAuthEntrance();
  if (variant === 'centered') {
    return (
      <div ref={scope} className="auth-a flex flex-col items-center justify-center gap-6 px-5 py-8 sm:px-6 sm:py-10">
        <AuthMark />
        <Sheet>{children}</Sheet>
      </div>
    );
  }
  return (
    <div ref={scope} className="auth-a grid lg:grid-cols-[1.25fr_1fr]">
      <section className="hidden flex-col justify-between gap-6 px-12 py-10 lg:flex xl:px-14">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <AuthMark />
          <span className="auth-mono text-xs tracking-[0.12em] text-text-2">MANUAL DE TALLER — HOJA 01</span>
        </div>
        <AuthIllustration />
        <div className="flex flex-col gap-4">
          <h2 data-auth-headline className="auth-display auth-display-tight m-0 max-w-[11ch] text-[clamp(52px,5.3vw,76px)] uppercase leading-[0.92] tracking-[-0.01em]">
            Cada equipo, en su lugar.
          </h2>
          <p data-auth-headline className="m-0 max-w-[46ch] text-[17px] leading-normal text-text-2">
            Órdenes, estados y avisos al cliente, desde que el equipo entra hasta que se lo llevan.
          </p>
          <span data-auth-headline className="auth-mono text-[11px] tracking-[0.14em] text-text-3">HECHO EN ARGENTINA PARA TALLERES DE LATAM</span>
        </div>
      </section>
      <section className="flex flex-col items-center justify-center gap-6 px-5 py-8 sm:px-8 sm:py-12">
        <AuthMark className="lg:hidden" />
        <Sheet>{children}</Sheet>
      </section>
    </div>
  );
};
