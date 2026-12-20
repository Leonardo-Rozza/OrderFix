import { resetGoogleIdentityForTests } from '../features/google-auth/googleIdentity';
import { resetGoogleAuthAvailabilityForTests } from '../features/google-auth/availability';
import type { GoogleTokenClientConfig } from '../features/google-auth/googleIdentity';
import { vi } from 'vitest';

/** What the fake popup does when the person presses the Google button. */
export type FakeGoogleOutcome = 'token' | 'closed' | 'blocked' | 'error';

/**
 * Stands in for Google Identity Services: `requestAccessToken` answers the app's
 * callback with the next fake access token, or with a popup failure.
 */
export const installFakeGoogle = () => {
  resetGoogleIdentityForTests();
  resetGoogleAuthAvailabilityForTests();
  vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'true');
  const state = { token: 'token-google-1', outcome: 'token' as FakeGoogleOutcome, requests: 0, configs: [] as GoogleTokenClientConfig[] };
  window.google = { accounts: { oauth2: {
    initTokenClient: (config) => {
      state.configs.push(config);
      return {
        requestAccessToken: () => {
          state.requests += 1;
          if (state.outcome === 'token') config.callback({ access_token: state.token });
          else if (state.outcome === 'closed') config.error_callback?.({ type: 'popup_closed' });
          else if (state.outcome === 'blocked') config.error_callback?.({ type: 'popup_failed_to_open' });
          else config.callback({ error: 'server_error' });
        },
      };
    },
  } } };
  return state;
};

export const uninstallFakeGoogle = () => { delete window.google; };
