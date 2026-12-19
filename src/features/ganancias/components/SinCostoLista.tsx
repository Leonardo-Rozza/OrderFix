import { Link } from 'react-router';
import { card } from '../../../components/ui';
import { repuestosSinCostoTexto } from '../mensajes';
import type { ReparacionSinCosto } from '../types';

/** Reparaciones que no entran en la ganancia, con enlace para cargarles el costo. */
export const SinCostoLista = ({ reparaciones }: { reparaciones: ReparacionSinCosto[] }) => (
  <section aria-labelledby="sin-costo-titulo" className={`${card} overflow-hidden`}>
    <div className="border-b border-border px-5 py-3">
      <h2 id="sin-costo-titulo" className="text-[15px] font-extrabold text-text">Reparaciones sin costo</h2>
      <p className="mt-0.5 text-[12.5px] text-text-3">Cargá el costo de sus repuestos para que entren en la ganancia.</p>
    </div>
    <ul aria-labelledby="sin-costo-titulo">
      {reparaciones.map((reparacion) => (
        <li key={reparacion.id} className="border-b border-border last:border-0">
          <Link
            to={`/reparaciones/${reparacion.id}`}
            className="flex min-h-11 min-w-0 flex-col justify-center gap-0.5 px-5 py-2.5 transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-[var(--ring)]"
          >
            <span className="min-w-0 break-words text-[13.5px]">
              <span className="font-mono font-bold">{reparacion.codigo}</span>
              <span className="text-text-2"> · {reparacion.equipo}</span>
            </span>
            <span className="text-[12.5px] text-text-3">{repuestosSinCostoTexto(reparacion.repuestosSinCosto)}</span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
);
