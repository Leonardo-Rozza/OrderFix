// Runs only when no static file matches the request (see wrangler.jsonc).
import { SECURITY_HEADERS, TOKEN_HEADERS, TOKEN_PATH } from './headers.ts';

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const FILE_EXTENSION = /\.[a-z0-9]+$/i;
const CONDITIONAL_HEADERS = ['If-None-Match', 'If-Modified-Since'];

const reply = (status: number, message: string, extra: Record<string, string> = {}) =>
  new Response(message, {
    status,
    headers: {
      ...SECURITY_HEADERS,
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extra,
    },
  });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return reply(405, 'Method not allowed', { Allow: 'GET, HEAD' });
    }

    const { pathname } = new URL(request.url);
    if (FILE_EXTENSION.test(pathname)) return reply(404, 'Not found');

    // "/app" and not "/app.html": the assets layer redirects the latter to the former.
    const conditional = new Headers();
    for (const name of CONDITIONAL_HEADERS) {
      const value = request.headers.get(name);
      if (value) conditional.set(name, value);
    }
    const shell = await env.ASSETS.fetch(
      new Request(new URL('/app', request.url), { method: request.method, headers: conditional }),
    );
    if (shell.status !== 200 && shell.status !== 304) return reply(500, 'Application unavailable');

    const headers = new Headers(shell.headers);
    // _headers marks /app itself noindex; the routes that show the shell must not inherit it.
    headers.delete('X-Robots-Tag');
    const own = {
      ...SECURITY_HEADERS,
      'Cache-Control': 'public, max-age=0, must-revalidate',
      ...(TOKEN_PATH.test(pathname) ? TOKEN_HEADERS : {}),
    };
    for (const [name, value] of Object.entries(own)) headers.set(name, value);

    return new Response(shell.body, { status: shell.status, headers });
  },
};
