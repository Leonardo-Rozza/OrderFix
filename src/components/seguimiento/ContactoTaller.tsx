import { btnGhost, btnPrimary } from '../ui';
import { whatsappLink } from '../../utils/format';

interface Props {
  codigo: string;
  telefono: string | null;
}

/** Cómo el cliente le escribe o llama al taller; sin teléfono explica por qué no hay botones. */
export const ContactoTaller = ({ codigo, telefono }: Props) => {
  const tel = telefono?.trim() || null;
  return (
    <section
      id="contacto-taller"
      aria-labelledby="contacto-taller-titulo"
      className="rounded-2xl border border-border bg-surface p-6 shadow-sm"
    >
      <h2 id="contacto-taller-titulo" className="mb-3 text-[13px] font-extrabold uppercase tracking-wide text-text-3">
        Contactá al taller
      </h2>
      {tel ? (
        <div className="flex flex-col gap-3 sm:flex-row">
          <a
            className={`${btnPrimary} flex-1`}
            href={whatsappLink(tel, `Hola, te escribo por mi reparación (código ${codigo}).`)}
            target="_blank"
            rel="noreferrer"
          >
            Escribile al taller por WhatsApp
          </a>
          <a className={`${btnGhost} sm:w-32`} href={`tel:${tel.replace(/[^\d+]/g, '')}`}>
            Llamar
          </a>
        </div>
      ) : (
        <p className="text-[14px] text-text-2">
          El taller no cargó un teléfono, por eso no hay botones para escribirle. Para consultar, usá el mismo medio por el
          que te pasó este enlace.
        </p>
      )}
    </section>
  );
};
