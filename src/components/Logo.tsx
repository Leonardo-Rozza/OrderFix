import { WrenchMark } from './brand/WrenchMark';

interface LogoProps {
  /** Tamaño del ícono en px */
  size?: number;
  /** Mostrar el wordmark al lado */
  withText?: boolean;
  /** Clases extra para el contenedor */
  className?: string;
  /** Clases extra para el wordmark (p. ej. ocultarlo en anchos chicos) */
  wordmarkClassName?: string;
}

/** Marca OrdenFix: llave combinada sobre naranja de marca + wordmark opcional. */
export const Logo = ({ size = 38, withText = true, className = '', wordmarkClassName = '' }: LogoProps) => (
  <div className={`flex items-center gap-3 ${className}`}>
    <WrenchMark size={size} className="shrink-0" />
    {withText && (
      <span className={`font-display text-[22px] uppercase leading-none tracking-[0.08em] ${wordmarkClassName}`}>
        OrdenFix
      </span>
    )}
  </div>
);
