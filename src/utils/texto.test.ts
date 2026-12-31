import { describe, expect, it } from 'vitest';
import { limpiarRenglones, limpiarTexto, MENSAJE_SIN_EMOJIS, sinEmojis, texto, textoExacto, textoLargo, tieneEmojis } from './texto';

/** La misma tabla de casos que `TextosTest` del backend: mantenerlas sincronizadas. */
describe('textos de los formularios', () => {
  it.each(['Ana 🔧', '❤️', 'Ana 🇦🇷', '1️⃣', '👍🏽', '👨‍👩‍👧', '✓ listo', '★★★', '⌚', '◽', '\uF8FF', 'a\uD83D'])(
    'los dibujos no son texto: %j', (valor) => expect(tieneEmojis(valor)).toBe(true),
  );

  it.each(['Ñandú & Cía. «El 1º»', 'Pantalla 6,1" #2 (50 %) + módulo', 'Motorola® Moto™ ©', '90 °C, 5 Ω, 10 µF',
    '$ 1.500 / US$ 2 / € 3', '¿Anda? ¡No!', 'a → b', '• uno', 'l\'écran – “ok”…', 'José Müller', '1-4-7*#', ''])(
    'lo que se escribe es texto: %j', (valor) => expect(tieneEmojis(valor)).toBe(false),
  );

  it('un renglón queda sin espacios largos ni caracteres invisibles', () => {
    expect(limpiarTexto('  Ana \u0000 \t\n  Pérez\u200B\uFEFF  ')).toBe('Ana Pérez');
    expect(limpiarTexto('Ana\u00A0\u2003\u3000Pérez')).toBe('Ana Pérez');
    expect(limpiarTexto('\u200B \u200B')).toBe('');
  });

  it('varios renglones conservan sus saltos, con un renglón vacío como mucho', () => {
    expect(limpiarRenglones(' Pantalla   rota \r\n\r\n\n\n  Sin   señal\u0007\u2028fin \n\n')).toBe('Pantalla rota\n\nSin señal\nfin');
  });

  it('saca los emojis de un dato guardado', () => {
    expect(sinEmojis('🔥 Funda ❤️ A10 👍🏽')).toBe('Funda A10');
  });

  it('los campos entregan el texto limpio y cuentan el largo de lo que se guarda', () => {
    expect(texto(9).parse('  Ana      Pérez ')).toBe('Ana Pérez');
    expect(textoLargo(20).parse('uno  \n\n\n\n dos')).toBe('uno\n\ndos');
    expect(textoExacto(6).parse('12  34')).toBe('12  34');
    expect(texto(3).safeParse('Ana P').error?.issues[0].message).toBe('Máximo 3 caracteres');
    for (const campo of [texto(9), textoLargo(9), textoExacto(9)]) {
      expect(campo.safeParse('Ana 🔧').error?.issues[0].message).toBe(MENSAJE_SIN_EMOJIS);
    }
  });
});
