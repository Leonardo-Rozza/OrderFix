import { afterEach, describe, expect, it, vi } from 'vitest';
import { irAWhatsapp } from './whatsapp';

const ventana = () => ({ location: { href: '' }, close: vi.fn() }) as unknown as Window;

afterEach(() => vi.unstubAllGlobals());

describe('irAWhatsapp', () => {
  it('redirige la pestaña que se abrió en el click', () => {
    const win = ventana();
    irAWhatsapp(win, 'https://wa.me/1');
    expect(win.location.href).toBe('https://wa.me/1');
  });

  it('si el navegador bloqueó la pestaña, abre WhatsApp en esta misma', () => {
    const falsa = { href: '' };
    vi.stubGlobal('location', falsa);
    irAWhatsapp(null, 'https://wa.me/1');
    expect(falsa.href).toBe('https://wa.me/1');
  });

  it('sin URL cierra la pestaña vacía', () => {
    const win = ventana();
    irAWhatsapp(win, undefined);
    expect(win.close).toHaveBeenCalled();
    expect(win.location.href).toBe('');
  });
});
