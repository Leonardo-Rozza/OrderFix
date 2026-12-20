import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GoogleIdentityError, loadGoogleIdentity, renderGoogleButton, resetGoogleIdentityForTests } from './googleIdentity';

const fakeGoogle = () => {
  const initialize = vi.fn();
  const renderButton = vi.fn();
  const gis = { accounts: { id: { initialize, renderButton, disableAutoSelect: vi.fn() } } };
  return { gis, initialize, renderButton };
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
    await expect(first).resolves.toBe(gis.accounts.id);
    await expect(second).resolves.toBe(gis.accounts.id);
    expect(scripts()).toHaveLength(1);
  });

  it('does not inject anything when Google is already there', async () => {
    const { gis } = fakeGoogle();
    (window as { google?: unknown }).google = gis;
    await expect(loadGoogleIdentity()).resolves.toBe(gis.accounts.id);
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

describe('renderGoogleButton', () => {
  const setup = async (width = 640) => {
    const fake = fakeGoogle();
    (window as { google?: unknown }).google = fake.gis;
    const host = document.createElement('div');
    Object.defineProperty(host, 'clientWidth', { value: width, configurable: true });
    return { ...fake, host };
  };

  it('initializes with popup mode, no auto select, and renders a localized button', async () => {
    const { initialize, renderButton, host } = await setup();
    await renderGoogleButton(host, { theme: 'light', context: 'signin' }, vi.fn());
    expect(initialize).toHaveBeenCalledWith(expect.objectContaining({
      client_id: expect.stringMatching(/\.apps\.googleusercontent\.com$/),
      ux_mode: 'popup', auto_select: false, use_fedcm_for_button: false, context: 'signin',
    }));
    expect(renderButton).toHaveBeenCalledWith(host, expect.objectContaining({
      theme: 'outline', text: 'continue_with', locale: 'es-419', width: 400, size: 'large',
    }));
  });

  it('uses the dark button on the dark theme and fits narrow containers', async () => {
    const { renderButton, host } = await setup(260);
    await renderGoogleButton(host, { theme: 'dark', context: 'use' }, vi.fn());
    expect(renderButton).toHaveBeenCalledWith(host, expect.objectContaining({ theme: 'filled_black', width: 260 }));
  });

  it('delivers the credential to the latest handler only', async () => {
    const { initialize, host } = await setup();
    const first = vi.fn();
    const second = vi.fn();
    await renderGoogleButton(host, { theme: 'light', context: 'signin' }, first);
    await renderGoogleButton(host, { theme: 'light', context: 'signin' }, second);
    const callback = initialize.mock.calls.at(-1)![0].callback as (r: { credential: string }) => void;
    callback({ credential: 'tok' });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith('tok');
  });

  it('ignores an empty credential from Google', async () => {
    const { initialize, host } = await setup();
    const handler = vi.fn();
    await renderGoogleButton(host, { theme: 'light', context: 'signin' }, handler);
    (initialize.mock.calls[0][0].callback as (r: { credential?: string }) => void)({});
    expect(handler).not.toHaveBeenCalled();
  });
});
