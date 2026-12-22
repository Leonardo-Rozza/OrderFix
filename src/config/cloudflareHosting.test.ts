import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import worker from '../../worker/index';

interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}

const read = (file: string) => readFileSync(resolve(process.cwd(), file), 'utf8');

const vercel = JSON.parse(read('vercel.json')) as { headers: HeaderRule[] };
const vercelRule = (source: string): Record<string, string> =>
  Object.fromEntries(
    (vercel.headers.find((rule) => rule.source === source)?.headers ?? []).map((h) => [h.key, h.value]),
  );

const staticRules = (): Record<string, Record<string, string>> => {
  const rules: Record<string, Record<string, string>> = {};
  let pattern = '';
  for (const line of read('public/_headers').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      pattern = line.trim();
      rules[pattern] = {};
      continue;
    }
    const separator = line.indexOf(':');
    rules[pattern][line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
  }
  return rules;
};

// Vercel adds HSTS on its own; Cloudflare does not.
const HSTS = 'max-age=63072000';
const baseline = { ...vercelRule('/(.*)'), 'Strict-Transport-Security': HSTS };

const shell = (status = 200, headers: Record<string, string> = {}) =>
  new Response(status === 304 ? null : '<div id="root"></div>', {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', ETag: '"shell"', ...headers },
  });

const run = async (path: string, init: RequestInit = {}, upstream: Response = shell()) => {
  const assets = vi.fn(async (request: Request) => {
    void request;
    return upstream;
  });
  const response = await worker.fetch(new Request(`https://www.orden-fix.com.ar${path}`, init), {
    ASSETS: { fetch: assets },
  });
  return { response, assets };
};

const expectHeaders = (response: Response, expected: Record<string, string>) => {
  for (const [name, value] of Object.entries(expected)) {
    expect(response.headers.get(name), name).toBe(value);
  }
};

const tokenSources = vercel.headers.filter((rule) => rule.headers.some((h) => h.key === 'X-Robots-Tag'));
const tokenPaths = tokenSources.map((rule) => rule.source.replace('/(.*)', '/abc').replace('(.*)', ''));

describe('worker app shell', () => {
  it.each(['/dashboard', '/login', '/reparaciones/12', '/no-such-page/'])('answers %s with the shell', async (path) => {
    const { response, assets } = await run(path);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('<div id="root"></div>');
    expect(assets).toHaveBeenCalledTimes(1);
    expect(new URL(assets.mock.calls[0][0].url).pathname).toBe('/app');
    expectHeaders(response, { ...baseline, 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: '"shell"' });
    expect(response.headers.get('X-Robots-Tag')).toBeNull();
  });

  it('keeps the noindex of the /app asset off the routes that show the shell', async () => {
    const { response } = await run('/register', {}, shell(200, { 'X-Robots-Tag': 'noindex' }));
    expect(response.headers.get('X-Robots-Tag')).toBeNull();
  });

  it.each(tokenPaths)('keeps %s out of search engines and referrers', async (path) => {
    const { response } = await run(`${path}?token=x`);
    expect(response.status).toBe(200);
    expectHeaders(response, { ...baseline, 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' });
  });

  it('covers the four token paths of vercel.json', () => {
    expect(tokenPaths).toEqual(['/seguimiento/abc', '/reset-password', '/invitacion', '/verificar-email']);
  });

  it('forwards HEAD and the conditional headers, and keeps a 304', async () => {
    const { response, assets } = await run(
      '/dashboard',
      { method: 'HEAD', headers: { 'If-None-Match': '"shell"', Range: 'bytes=0-1' } },
      shell(304),
    );
    const forwarded = assets.mock.calls[0][0];
    expect(forwarded.method).toBe('HEAD');
    expect(forwarded.headers.get('If-None-Match')).toBe('"shell"');
    expect(forwarded.headers.get('Range')).toBeNull();
    expect(response.status).toBe(304);
    expectHeaders(response, { ...baseline, ETag: '"shell"' });
  });

  it('does not present a broken shell as a page', async () => {
    const { response } = await run('/dashboard', {}, shell(404));
    expect(response.status).toBe(500);
    expectHeaders(response, { ...baseline, 'Cache-Control': 'no-store' });
  });

  it.each(['/assets/missing.js', '/favicon.png', '/a/b.map'])('answers the missing file %s with 404', async (path) => {
    const { response, assets } = await run(path);
    expect(response.status).toBe(404);
    expect(response.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    expectHeaders(response, { ...baseline, 'Cache-Control': 'no-store' });
    expect(assets).not.toHaveBeenCalled();
  });

  it.each(['POST', 'PUT', 'DELETE', 'OPTIONS'])('rejects %s', async (method) => {
    const { response, assets } = await run('/dashboard', { method });
    expect(response.status).toBe(405);
    expect(response.headers.get('Allow')).toBe('GET, HEAD');
    expectHeaders(response, baseline);
    expect(assets).not.toHaveBeenCalled();
  });
});

describe('public/_headers', () => {
  const rules = staticRules();

  it('has the same baseline as vercel.json and the Worker, plus HSTS', () => {
    expect(rules['/*']).toEqual(baseline);
  });

  it('caches icons for one day and types the manifest like vercel.json', () => {
    const source = '/(og-image.png|apple-touch-icon.png|icon-192.png|icon-512.png|icon-maskable-512.png|favicon.ico)';
    for (const file of source.slice(2, -1).split('|')) {
      expect(rules[`/${file}`], file).toEqual(vercelRule(source));
    }
    expect(rules['/site.webmanifest']).toEqual(vercelRule('/site.webmanifest'));
  });

  it('caches the hashed assets for a year and keeps the shell out of search results', () => {
    expect(rules['/assets/*']).toEqual({ 'Cache-Control': 'public, max-age=31536000, immutable' });
    expect(rules['/app']).toEqual({ 'X-Robots-Tag': 'noindex' });
  });
});

describe('wrangler.jsonc', () => {
  // Comments are whole lines only, so that URLs inside strings survive.
  const config = JSON.parse(read('wrangler.jsonc').replace(/^\s*\/\/.*$/gm, ''));

  it('runs the Worker only when no file matches', () => {
    expect(config).toMatchObject({
      name: 'ordenfix-web',
      main: './worker/index.ts',
      workers_dev: true,
      preview_urls: true,
    });
    expect(config.assets).toEqual({ directory: './dist', binding: 'ASSETS' });
    expect(config.compatibility_date >= '2026-12-01').toBe(true);
    expect(config).not.toHaveProperty('account_id');
    expect(config).not.toHaveProperty('vars');
  });
});
