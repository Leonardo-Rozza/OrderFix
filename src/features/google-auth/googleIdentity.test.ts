import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GoogleTokenClientConfig } from './googleIdentity';
import { GoogleIdentityError, loadGoogleIdentity, requestGoogleAccessToken, resetGoogleIdentityForTests } from './googleIdentity';

const fakeGoogle = () => {
  const requestAccessToken = vi.fn();
  const initTokenClient = vi.fn<(config: GoogleTokenClientConfig) => { requestAccessToken: () => void }>(() => ({ requestAccessToken }));
  const gis = { accounts: { oauth2: { initTokenClient } } };
  return { gis, initTokenClient, requestAccessToken };
};
const scripts = () => document.querySelectorAll('script[src="https://accounts.google.com/gsi/client"]');

beforeEach(() => resetGoogleIdentityForTests());
afterEach(() => { vi.useRealTimers(); delete (window as { google?: unknown }).google; document.head.innerHTML = ''; });

describe('loadGoogleIdentity', () => {
  it('injects the script once and resolves when it loads', async () => {
    const { gis } = fakeGoogle();
    const first = loadGoogleIdentity();
    const second = loadGoogleIdentity();
    expect(scripts()).toHaveLength(1);
    (window as { google?: unknown }).google = gis;
    scripts()[0].dispatchEvent(new Event('load'));
    await expect(first).resolves.toBe(gis.accounts.oauth2);
    await expect(second).resolves.toBe(gis.accounts.oauth2);
    expect(scripts()).toHaveLength(1);
  });

  it('does not inject anything when Google is already there', async () => {
    const { gis } = fakeGoogle();
    (window as { google?: unknown }).google = gis;
    await expect(loadGoogleIdentity()).resolves.toBe(gis.accounts.oauth2);
    expect(scripts()).toHaveLength(0);
  });

  it('fails as blocked on a script error and allows a retry', async () => {
    const attempt = loadGoogleIdentity();
    scripts()[0].dispatchEvent(new Event('error'));
    await expect(attempt).rejects.toMatchObject({ reason: 'blocked' });
    expect(scripts()).toHaveLength(0);
    void loadGoogleIdentity().catch(() => undefined);
    expect(scripts()).toHaveLength(1);
  });

  it('fails as timeout when the script never answers', async () => {
    vi.useFakeTimers();
    const attempt = loadGoogleIdentity(500);
    const assertion = expect(attempt).rejects.toBeInstanceOf(GoogleIdentityError);
    await vi.advanceTimersByTimeAsync(501);
    await assertion;
    await expect(attempt).rejects.toMatchObject({ reason: 'timeout' });
  });
});

it('fails as blocked when the script loads without the OAuth client', async () => {
  const attempt = loadGoogleIdentity();
  (window as { google?: unknown }).google = { accounts: { id: {} } };
  scripts()[0].dispatchEvent(new Event('load'));
  await expect(attempt).rejects.toMatchObject({ reason: 'blocked' });
});

describe('requestGoogleAccessToken', () => {
  const setup = () => {
    const fake = fakeGoogle();
    const onToken = vi.fn();
    const onFailure = vi.fn();
    const config = () => fake.initTokenClient.mock.calls[0][0];
    return { ...fake, onToken, onFailure, config, run: () => requestGoogleAccessToken(fake.gis.accounts.oauth2, { onToken, onFailure }) };
  };

  it('asks for the basic profile with the account chooser and opens the popup right away', () => {
    const { run, config, requestAccessToken } = setup();
    run();
    expect(config()).toMatchObject({
      client_id: expect.stringMatching(/\.apps\.googleusercontent\.com$/),
      scope: 'openid email profile', prompt: 'select_account',
    });
    expect(requestAccessToken).toHaveBeenCalledTimes(1);
  });

  it('hands the access token over', () => {
    const { run, config, onToken, onFailure } = setup();
    run();
    config().callback({ access_token: 'ya29.tok' });
    expect(onToken).toHaveBeenCalledWith('ya29.tok');
    expect(onFailure).not.toHaveBeenCalled();
  });

  it.each([
    ['a closed popup is a cancellation', (c: GoogleTokenClientConfig) => c.error_callback?.({ type: 'popup_closed' }), 'cancelled'],
    ['a refused consent is a cancellation', (c: GoogleTokenClientConfig) => c.callback({ error: 'access_denied' }), 'cancelled'],
    ['a blocked popup is reported as such', (c: GoogleTokenClientConfig) => c.error_callback?.({ type: 'popup_failed_to_open' }), 'popup_blocked'],
    ['any other error is a failure', (c: GoogleTokenClientConfig) => c.error_callback?.({ type: 'unknown' }), 'failed'],
    ['an error response is a failure', (c: GoogleTokenClientConfig) => c.callback({ error: 'server_error' }), 'failed'],
    ['an empty response is a failure', (c: GoogleTokenClientConfig) => c.callback({}), 'failed'],
  ])('%s', (_name, trigger, expected) => {
    const { run, config, onToken, onFailure } = setup();
    run();
    trigger(config());
    expect(onFailure).toHaveBeenCalledWith(expected);
    expect(onToken).not.toHaveBeenCalled();
  });

  it('answers only once', () => {
    const { run, config, onToken, onFailure } = setup();
    run();
    config().callback({ access_token: 'a' });
    config().error_callback?.({ type: 'popup_closed' });
    expect(onToken).toHaveBeenCalledTimes(1);
    expect(onFailure).not.toHaveBeenCalled();
  });

  it('reports a failure when Google throws', () => {
    const { gis, requestAccessToken, onToken, onFailure } = setup();
    requestAccessToken.mockImplementation(() => { throw new Error('boom'); });
    requestGoogleAccessToken(gis.accounts.oauth2, { onToken, onFailure });
    expect(onFailure).toHaveBeenCalledWith('failed');
  });
});
