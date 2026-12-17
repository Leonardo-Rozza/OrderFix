import { describe, expect, it, vi } from 'vitest';
import { isSecureCheckoutUrl, openCheckout } from './checkoutRedirect';

describe('isSecureCheckoutUrl', () => {
  it.each([
    'https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=1',
    'https://sandbox.mercadopago.com.ar/checkout',
  ])('acepta %s', (url) => expect(isSecureCheckoutUrl(url)).toBe(true));

  it.each([
    'http://www.mercadopago.com.ar/checkout', 'javascript:alert(1)', 'data:text/html,hola', '//evil.example/x',
    '/relativo', 'https://', '', '   ', null, undefined, 42, {},
  ])('rechaza %s', (url) => expect(isSecureCheckoutUrl(url)).toBe(false));

  it('acepta un retorno http del mismo origen de la app, pero no otro host http', () => {
    expect(isSecureCheckoutUrl(`${window.location.origin}/suscripcion/resultado`)).toBe(true);
    expect(isSecureCheckoutUrl('http://otro-host.example/suscripcion/resultado')).toBe(false);
  });
});

describe('openCheckout', () => {
  it('navega solo a un https y avisa el resultado', () => {
    const go = vi.fn();
    expect(openCheckout('https://pago.example/checkout', go)).toBe(true);
    expect(go).toHaveBeenCalledWith('https://pago.example/checkout');
    expect(openCheckout('http://pago.example/checkout', go)).toBe(false);
    expect(go).toHaveBeenCalledTimes(1);
  });
});
