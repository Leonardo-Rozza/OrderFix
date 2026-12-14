import { WrenchMark } from './brand/WrenchMark';

interface LogoProps {
  /** Tamaño del ícono en px */
  size?: number;
  /** Mostrar el wordmark "ORDENFIX" al lado */
  withText?: boolean;
  /** Clases extra para el contenedor */
  className?: string;
}

/** Marca OrdenFix: llave combinada sobre naranja de marca + wordmark opcional. */
export const Logo = ({ size = 38, withText = true, className = '' }: LogoProps) => (
  <div className={`flex items-center gap-3 ${className}`}>
    <WrenchMark size={size} className="shrink-0" />
    {withText && (
      <span className="font-display text-[22px] leading-none tracking-[0.08em]">ORDENFIX</span>
    )}
  </div>
);
