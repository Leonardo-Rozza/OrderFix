import { Link } from 'react-router';
import { pendientesLabel } from '../avisos';

/** Inicio: cuántos clientes faltan avisar, con el link a la lista. Sin nadie pendiente no se muestra. */
export const AvisosPendientesStrip = ({ cantidad }: { cantidad: number }) => {
  if (cantidad <= 0) return null;
  return (
    <Link
      to="/reparaciones/por-avisar"
      className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-primary bg-primary-soft px-4 py-2.5 text-[14px] font-bold text-primary-soft-fg hover:text-primary-soft-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
    >
      <span>{pendientesLabel(cantidad)}</span>
      <span aria-hidden="true">Ver →</span>
    </Link>
  );
};
