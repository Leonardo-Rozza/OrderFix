/**
 * Teléfono válido según el backend (`@TelefonoValido`): solo dígitos, espacios y
 * `+ - ( )`, con al menos 6 dígitos. El largo máximo (20) lo valida cada formulario.
 */
const TELEFONO_REGEX = /^(?=(?:[^0-9]*[0-9]){6})[0-9 +\-()]+$/;

export const TELEFONO_MAX = 20;

export const MENSAJE_TELEFONO_INVALIDO = 'Ingresá un teléfono válido, por ejemplo 11 5555-0000';

export const esTelefonoValido = (value: string): boolean => TELEFONO_REGEX.test(value.trim());

/**
 * Dígitos internacionales que usa wa.me, o null si no se puede completar. Misma regla que el
 * backend (`TelefonoWhatsapp.normalizar`): mantenerlas sincronizadas.
 * Con `+`, `00` o `54` se respeta; si no, se asume Argentina: sin 0 inicial ni 15 de móvil y con 549.
 */
export const whatsappNumber = (telefono: string | null | undefined): string | null => {
  const raw = (telefono ?? '').trim();
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (raw.startsWith('+')) return digits;
  if (digits.startsWith('00')) return digits.slice(2) || null;
  if (digits.startsWith('54')) return digits;
  let local = digits.startsWith('0') ? digits.slice(1) : digits;
  if (local.length === 12) {
    for (const area of [2, 3, 4]) {
      if (local.startsWith('15', area)) { local = local.slice(0, area) + local.slice(area + 2); break; }
    }
  }
  return local.length === 10 ? `549${local}` : null;
};

export const MENSAJE_FALTA_CARACTERISTICA = 'Agregá la característica (por ejemplo 11) para que funcione WhatsApp.';

/** Texto para mostrar bajo el campo teléfono; null si está vacío. Argentina: "+54 9 <10 dígitos>". */
export const whatsappPreview = (telefono: string | null | undefined): string | null => {
  if (!(telefono ?? '').trim()) return null;
  const num = whatsappNumber(telefono);
  if (!num) return MENSAJE_FALTA_CARACTERISTICA;
  const legible = num.startsWith('549') && num.length === 13 ? `54 9 ${num.slice(3)}` : num;
  return `Para WhatsApp se va a usar +${legible}`;
};
