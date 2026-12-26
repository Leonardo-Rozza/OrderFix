import { describe, expect, it } from 'vitest';
import { sanitizeSentryPayload, toSafeSentryError } from './sentrySanitize';

const trackingCode = 'synthetic-tracking-secret-42';
const trackingPath = `/seguimiento/${trackingCode}`;
const trackingRepresentations = [
  trackingPath,
  trackingPath.replaceAll('/', '\\/'),
  trackingPath.replaceAll('/', '\\\\/'),
  encodeURIComponent(trackingPath),
  encodeURIComponent(trackingPath).replaceAll('%2F', '%2f'),
  `/seguimiento/${encodeURIComponent('synthetic tracking secret')}`,
];

describe('sanitizeSentryPayload', () => {
  it('filtra credenciales anidadas y el body JSON serializado de Axios', () => {
    const original = {
      request: {
        pinDesbloqueo: '1234',
        nested: {
          patronDesbloqueo: 'L invertida',
          password: 'clave-admin',
          'contraseña-confirmacion': 'clave-admin',
          observaciones: 'sin tapa',
        },
      },
      config: {
        data: JSON.stringify({ pinDesbloqueo: '9999', descripcionProblema: 'No carga' }),
        headers: {
          Authorization: 'Bearer token-super-secreto',
          Cookie: 'session=abc',
          'Set-Cookie': 'refresh=xyz',
        },
      },
      message: 'payload patronDesbloqueo=Z con Bearer jwt.visible.firma y continuar',
    };

    const sanitized = sanitizeSentryPayload(original);

    expect(sanitized.request.pinDesbloqueo).toBe('[Filtered]');
    expect(sanitized.request.nested.patronDesbloqueo).toBe('[Filtered]');
    expect(sanitized.request.nested.password).toBe('[Filtered]');
    expect(sanitized.request.nested['contraseña-confirmacion']).toBe('[Filtered]');
    expect(sanitized.request.nested.observaciones).toBe('sin tapa');
    expect(sanitized.config.data).not.toContain('9999');
    expect(sanitized.config.headers.Authorization).toBe('[Filtered]');
    expect(sanitized.config.headers.Cookie).toBe('[Filtered]');
    expect(sanitized.config.headers['Set-Cookie']).toBe('[Filtered]');
    expect(sanitized.message).not.toContain('patronDesbloqueo=Z');
    expect(sanitized.message).not.toContain('jwt.visible.firma');
    expect(original.request.pinDesbloqueo).toBe('1234');
  });

  it('filtra contraseña y pruebas de exportación en body, headers y breadcrumbs', () => {
    const source = { config: {
      url: '/cuenta/reauthenticaciones', data: JSON.stringify({ passwordActual: 'clave-exportacion' }),
      headers: { 'X-Reauth-Token': 'prueba-exportacion' },
    }, response: { reauthToken: 'prueba-exportacion' }, message: 'X-Reauth-Token=prueba-exportacion' };
    const clean = sanitizeSentryPayload(source);
    expect(JSON.stringify(clean)).not.toMatch(/clave-exportacion|prueba-exportacion/);
    expect(clean.config.url).toBe('/cuenta/reauthenticaciones');
  });

  it('preserva el resto del evento y soporta referencias repetidas', () => {
    const shared = { estado: 'EN_PROCESO', pinDesbloqueo: '0000' };
    const sanitized = sanitizeSentryPayload({ first: shared, second: shared });

    expect(sanitized.first).toBe(sanitized.second);
    expect(sanitized.first).toEqual({ estado: 'EN_PROCESO', pinDesbloqueo: '[Filtered]' });
  });

  it('convierte AxiosError a un Error nuevo sin body ni headers crudos', () => {
    const original = Object.assign(
      new Error('Falló Authorization=Bearer token-crudo'),
      {
        config: {
          data: JSON.stringify({ password: 'admin123' }),
          headers: { Authorization: 'Bearer token-crudo', Cookie: 'session=abc' },
        },
        response: { status: 500 },
      },
    );

    const safe = toSafeSentryError(original);

    expect(safe).not.toBe(original);
    expect(safe.message).not.toContain('token-crudo');
    expect(safe).not.toHaveProperty('config');
    expect(safe).not.toHaveProperty('response');
  });

  it.each(['codigoSeguimiento', 'CODIGO_SEGUIMIENTO', 'código-seguimiento']) (
    'redacts a nested tracking bearer secret in the %s field', (key) => {
      const original = { response: { data: [{ [key]: trackingCode, estado: 'COMPLETADO' }] } };

      const sanitized = sanitizeSentryPayload(original);

      expect(sanitized.response.data[0][key]).toBe('[Filtered]');
      expect(sanitized.response.data[0].estado).toBe('COMPLETADO');
      expect(original.response.data[0][key]).toBe(trackingCode);
    },
  );

  it.each([
    JSON.stringify({ codigoSeguimiento: trackingCode, estado: 'COMPLETADO' }),
    JSON.stringify(JSON.stringify({ codigoSeguimiento: trackingCode, estado: 'COMPLETADO' })),
    `codigoSeguimiento=${trackingCode} status=500`,
    `'codigoSeguimiento': '${trackingCode}', estado=COMPLETADO`,
  ])('redacts serialized tracking fields while retaining safe diagnostics: %s', (data) => {
    const sanitized = sanitizeSentryPayload({ request: { data } });

    expect(sanitized.request.data).not.toContain(trackingCode);
    expect(sanitized.request.data).toContain('[Filtered]');
    expect(sanitized.request.data).toMatch(/COMPLETADO|status=500/);
  });

  it.each(trackingRepresentations)('redacts a tracking URL representation: %s', (url) => {
    const original = {
      request: { url: `https://frontend.invalid${url}?estado=COMPLETADO` },
      contexts: { trace: { data: { url } } },
      breadcrumbs: [{ category: 'http', data: { url, status_code: 500 } }],
      transaction: `GET ${url}`,
      message: `Failed at ${url} after 42ms`,
    };

    const sanitized = sanitizeSentryPayload(original);

    expect(JSON.stringify(sanitized)).not.toMatch(/synthetic|tracking%20secret/);
    expect(sanitized.message).toContain('[Filtered]');
    expect(sanitized.message).toContain('after 42ms');
    expect(sanitized.request.url).toContain('?estado=[Filtered]');
    expect(sanitized.breadcrumbs[0].data.status_code).toBe(500);
    expect(original.contexts.trace.data.url).toBe(url);
  });

  it('keeps the names of an encoded query and its fragment, without the values', () => {
    const url = encodeURIComponent(`https://frontend.invalid${trackingPath}?estado=COMPLETADO#details`);
    const sanitized = sanitizeSentryPayload({ url });

    expect(sanitized.url).not.toContain(trackingCode);
    expect(sanitized.url).toContain('%3Festado%3D[Filtered]%23details');
  });

  it('preserves non-tracking URLs, shared references and cycles', () => {
    const shared = { url: '/reparaciones/42', codigoSeguimiento: trackingCode };
    const original: { first: typeof shared; second: typeof shared; self?: unknown } = {
      first: shared,
      second: shared,
    };
    original.self = original;

    const sanitized = sanitizeSentryPayload(original);

    expect(sanitized.first).toBe(sanitized.second);
    expect(sanitized.self).toBe(sanitized);
    expect(sanitized.first).toEqual({ url: '/reparaciones/42', codigoSeguimiento: '[Filtered]' });
    expect(original.first.codigoSeguimiento).toBe(trackingCode);
  });

  it('sanitizes Error message, name and stack without retaining private Error metadata', () => {
    const original = Object.assign(new Error(`GET ${trackingPath} returned HTTP 500`), {
      name: `RequestError codigoSeguimiento=${trackingCode}`,
      stack: `RequestError at https://frontend.invalid${trackingPath}\n    at repair.ts:42:3`,
      config: { data: { codigoSeguimiento: trackingCode } },
    });

    const sanitized = toSafeSentryError(original);

    expect([sanitized.message, sanitized.name, sanitized.stack].join('\n')).not.toContain(trackingCode);
    expect(sanitized.message).toContain('HTTP 500');
    expect(sanitized.stack).toContain('repair.ts:42:3');
    expect(sanitized).not.toHaveProperty('config');
    expect(original.message).toContain(trackingCode);
  });

  it.each([
    ['https://api.invalid/api/clientes?q=Juana%20P%C3%A9rez&page=0', 'https://api.invalid/api/clientes?q=[Filtered]&page=[Filtered]'],
    ['/reset-password?token=abc123', '/reset-password?token=[Filtered]'],
    ['No existe juana.perez+taller@correo.com.ar en la lista', 'No existe [email] en la lista'],
    ['Llamar al 11 5555-1234', 'Llamar al [teléfono]'],
    ['Llamar al +54 9 11 5555-1234 hoy', 'Llamar al [teléfono] hoy'],
    ['wa.me/5491155551234', 'wa.me/[teléfono]'],
    ['Unexpected token \'J\', "Juana Pérez" is not valid JSON', 'Unexpected token [Filtered] is not valid JSON'],
  ])('quita los datos de un cliente de un texto: %s', (text, clean) => {
    expect(sanitizeSentryPayload({ text }).text).toBe(clean);
  });

  it.each([
    'at guardar (https://www.orden-fix.com.ar/assets/index-DZ7_mTuR.js:42:31555)',
    'ordenfix-web@6612f48',
    "Cannot read properties of undefined (reading 'map')",
    '/reparaciones/1042',
  ])('conserva lo que sirve para encontrar la falla: %s', (text) => {
    expect(sanitizeSentryPayload({ text }).text).toBe(text);
  });
});
