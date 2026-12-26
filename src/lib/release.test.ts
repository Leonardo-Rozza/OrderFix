import { describe, expect, it } from 'vitest';
import { publishedVersion, sourceMaps, versionMeta } from '../../vite/release';

describe('versión publicada', () => {
  it.each([
    [{ WORKERS_CI_COMMIT_SHA: '6612f48aaaaaaaaaaaaa' }, '6612f48'],
    [{ VERCEL_GIT_COMMIT_SHA: '0bf05f4bbbbbbbbbbbbb' }, '0bf05f4'],
    [{ WORKERS_CI_COMMIT_SHA: '' }, 'local'],
    [{}, 'local'],
  ])('%o → %s', (environment, version) => {
    expect(publishedVersion(environment)).toBe(version);
    const plugin = versionMeta(environment) as unknown as { transformIndexHtml: () => object[] };
    expect(plugin.transformIndexHtml()).toEqual([
      { tag: 'meta', attrs: { name: 'app-version', content: version }, injectTo: 'head' },
    ]);
  });

  it('sin token u organización la compilación no cambia', () => {
    expect(sourceMaps({})).toBeNull();
    expect(sourceMaps({ SENTRY_AUTH_TOKEN: 'sintetico' })).toBeNull();
    expect(sourceMaps({ SENTRY_ORG: 'ordenfix' })).toBeNull();
    expect(sourceMaps({ SENTRY_AUTH_TOKEN: 'sintetico', SENTRY_ORG: 'ordenfix' })).toBeTruthy();
  });
});
