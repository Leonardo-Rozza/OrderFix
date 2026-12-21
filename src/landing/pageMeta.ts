/** Metadata of each prerendered public page. The landing's mirrors index.html. */

export const SITE_URL = 'https://www.orden-fix.com.ar';

export interface PublicPageMeta {
  path: string;
  /** File written in dist/. */
  file: string;
  title: string;
  description: string;
}

export const PUBLIC_PAGES = {
  landing: {
    path: '/',
    file: 'index.html',
    title: 'OrdenFix — Gestión de taller de reparaciones',
    description: 'Gestioná tu taller de reparaciones: órdenes, clientes, cobros y seguimiento online para tu cliente. Probá OrdenFix 14 días gratis.',
  },
  funciones: {
    path: '/funciones',
    file: 'funciones.html',
    title: 'Funciones de OrdenFix para talleres de reparación',
    description: 'Reparaciones por etapas, presupuestos, seguimiento para tu cliente, números del taller, inventario, empleados y descarga de tus datos.',
  },
  precios: {
    path: '/precios',
    file: 'precios.html',
    title: 'Precios y planes de OrdenFix para tu taller',
    description: 'Empezá gratis y pasate a PRO cuando el taller crezca. Compará los dos planes según cuántos equipos recibís por mes. 14 días de prueba sin tarjeta.',
  },
} satisfies Record<string, PublicPageMeta>;

const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const replaceOnce = (html: string, pattern: RegExp, next: string, what: string) => {
  if (!pattern.test(html)) throw new Error(`prerender: ${what} not found in the built index.html`);
  // A replacer function keeps `$` sequences in the value literal.
  return html.replace(pattern, (_match, open: string, close: string) => `${open}${next}${close}`);
};

/** Rewrites the head of the built index.html with the metadata of one page. */
export const applyPageMeta = (html: string, page: PublicPageMeta): string => {
  const url = `${SITE_URL}${page.path}`;
  const title = escape(page.title);
  const description = escape(page.description);
  const meta = (key: string, value: string) =>
    [new RegExp(`(<meta\\s+(?:name|property)="${key}"\\s+content=")[^"]*(")`), value, key] as const;

  return [
    [/(<title>)[\s\S]*?(<\/title>)/, title, 'title'] as const,
    [/(<link\s+rel="canonical"\s+href=")[^"]*(")/, url, 'canonical'] as const,
    meta('description', description),
    meta('og:url', url),
    meta('og:title', title),
    meta('og:description', description),
    meta('twitter:title', title),
    meta('twitter:description', description),
  ].reduce((out, [pattern, value, what]) => replaceOnce(out, pattern, value, what), html);
};
