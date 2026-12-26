import { sentryVitePlugin } from '@sentry/bundler-plugins/vite';
import type { PluginOption } from 'vite';

type BuildEnvironment = Record<string, string | undefined>;

/** Primeros 7 caracteres del commit que publica Cloudflare o Vercel, igual que en los registros del servidor. */
export const publishedVersion = (environment: BuildEnvironment): string =>
  (environment.WORKERS_CI_COMMIT_SHA || environment.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7) || 'local';

/** Va en el HTML y no en el JavaScript: así una publicación no cambia el nombre de los archivos que no cambiaron. */
export const versionMeta = (environment: BuildEnvironment): PluginOption => ({
  name: 'ordenfix-version-meta',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { name: 'app-version', content: publishedVersion(environment) }, injectTo: 'head' },
  ],
});

/**
 * Sube los mapas del código para que Sentry muestre el archivo y la línea reales. Solo con token, y nunca quedan
 * publicados. Si la subida falla se avisa y la publicación sigue: la página importa más que el detalle de un error.
 */
export const sourceMaps = (environment: BuildEnvironment): PluginOption => {
  const { SENTRY_AUTH_TOKEN: authToken, SENTRY_ORG: org } = environment;
  if (!authToken || !org) return null;
  return sentryVitePlugin({
    org,
    project: environment.SENTRY_PROJECT || 'ordenfix-web',
    authToken,
    telemetry: false,
    release: { name: `ordenfix-web@${publishedVersion(environment)}`, inject: false, setCommits: false },
    sourcemaps: { delete: true },
    errorHandler: (error) => console.warn(`No se subieron los mapas a Sentry: ${error.message}`),
  });
};
