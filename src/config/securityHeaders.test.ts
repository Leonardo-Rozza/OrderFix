import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}

const config = JSON.parse(readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8')) as {
  headers?: HeaderRule[];
};

const headerMap = (): Record<string, string> => {
  const rule = config.headers?.find((h) => h.source === '/(.*)');
  return Object.fromEntries((rule?.headers ?? []).map((h) => [h.key, h.value]));
};

describe('vercel.json security headers', () => {
  it('sets the baseline security headers for every route', () => {
    const headers = headerMap();
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Permissions-Policy']).toBe('camera=(), microphone=(), geolocation=(), payment=()');
  });

  it('keeps tracking links out of search engines and referrers', () => {
    const rule = config.headers?.find((h) => h.source === '/seguimiento/(.*)');
    const headers = Object.fromEntries((rule?.headers ?? []).map((h) => [h.key, h.value]));
    expect(headers['X-Robots-Tag']).toBe('noindex, nofollow');
    expect(headers['Referrer-Policy']).toBe('no-referrer');
    // Everything else still comes from the baseline rule, which must stay first.
    expect(config.headers?.[0].source).toBe('/(.*)');
  });

  it.each(['/reset-password', '/invitacion', '/verificar-email'])('keeps %s token pages out of search engines and referrers', (path) => {
    const rule = config.headers?.find((h) => h.source === `${path}(.*)`);
    const headers = Object.fromEntries((rule?.headers ?? []).map((h) => [h.key, h.value]));
    expect(headers['X-Robots-Tag']).toBe('noindex, nofollow');
    expect(headers['Referrer-Policy']).toBe('no-referrer');
  });

  it('does not duplicate HSTS (Vercel serves it)', () => {
    expect(headerMap()['Strict-Transport-Security']).toBeUndefined();
  });

  it('enforces a strict CSP without unsafe script sources', () => {
    const csp = headerMap()['Content-Security-Policy'];
    expect(csp).toBeDefined();
    const directives = Object.fromEntries(
      csp.split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
        const [name, ...values] = d.split(/\s+/);
        return [name, values.join(' ')];
      }),
    );
    expect(directives['default-src']).toBe("'self'");
    // The token client only needs the script; its popup is a top-level window, which CSP does not govern.
    // frame-src and gsi/style stay as a precaution because the GIS script may still inject a hidden frame or styles.
    expect(directives['script-src']).toBe("'self' https://accounts.google.com/gsi/client");
    expect(directives['frame-src']).toBe('https://accounts.google.com/gsi/');
    expect(directives['style-src']).toContain('https://accounts.google.com/gsi/style');
    expect(directives['object-src']).toBe("'none'");
    expect(directives['frame-ancestors']).toBe("'none'");
    expect(directives['base-uri']).toBe("'self'");
    expect(directives['form-action']).toBe("'self'");
    expect(directives['style-src']).toContain('https://fonts.googleapis.com');
    expect(directives['font-src']).toContain('https://fonts.gstatic.com');
    expect(directives['img-src']).toContain('blob:');
    expect(directives['connect-src']).toContain("'self'");
    expect(directives).toHaveProperty('upgrade-insecure-requests');
    expect(csp).not.toMatch(/script-src[^;]*unsafe/);
    expect(directives['script-src']).not.toContain('*');
  });
});
