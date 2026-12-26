import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

interface Base {
  icono: ReactNode;
  /** Colores del círculo. */
  circulo: string;
  /** La descripción que va debajo: es el nombre del botón. */
  children: ReactNode;
  className?: string;
}
export type AccionRedondaProps =
  | (Base & { href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof Base | 'href'>)
  | (Base & { href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof Base>);

const clase =
  'group inline-flex min-h-11 min-w-0 max-w-36 touch-manipulation flex-col items-center gap-2 text-center text-[13px] font-bold leading-snug text-text no-underline hover:text-text focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60';

/** Un círculo que se reconoce de un vistazo, con su descripción abajo. Se puede tocar cualquiera de los dos. */
export const AccionRedonda = ({ icono, circulo, children, className = '', ...props }: AccionRedondaProps) => {
  const contenido = (
    <>
      <span
        className={`grid h-14 w-14 shrink-0 place-items-center rounded-full shadow-sm transition group-focus-visible:ring-[3px] group-focus-visible:ring-[var(--ring)] ${circulo}`}
      >
        {icono}
      </span>
      <span>{children}</span>
    </>
  );
  return props.href === undefined
    ? <button type="button" {...props} className={`${clase} ${className}`}>{contenido}</button>
    : <a {...props} className={`${clase} ${className}`}>{contenido}</a>;
};
