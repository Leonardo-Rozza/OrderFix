import { whatsappLink } from '../../utils/format';
import { AccionRedonda } from '../AccionRedonda';
import { BotonWhatsapp } from '../BotonWhatsapp';

const TELEFONO = (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
);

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
        <div className="flex items-start justify-center gap-8">
          <BotonWhatsapp href={whatsappLink(tel, `Hola, te escribo por mi reparación (código ${codigo}).`)}>
            Escribile al taller por WhatsApp
          </BotonWhatsapp>
          <AccionRedonda
            href={`tel:${tel.replace(/[^\d+]/g, '')}`}
            circulo="border border-border-strong bg-surface text-text group-hover:bg-surface-2"
            icono={TELEFONO}
          >
            Llamar
          </AccionRedonda>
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
