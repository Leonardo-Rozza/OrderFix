import { whatsappPreview } from '../utils/telefono';

/** Texto discreto bajo un campo teléfono: qué número va a usar WhatsApp, o qué falta. No bloquea nada. */
export const TelefonoWhatsappAyuda = ({ value }: { value: string | null | undefined }) => {
  const texto = whatsappPreview(value);
  if (!texto) return null;
  return <p className="-mt-2 text-[12px] leading-snug text-text-3" data-testid="telefono-whatsapp-ayuda">{texto}</p>;
};
