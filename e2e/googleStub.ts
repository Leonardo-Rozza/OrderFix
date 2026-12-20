import type { Page } from '@playwright/test';

export type GoogleStubOutcome = 'token' | 'closed' | 'blocked';

/**
 * Replaces Google Identity Services with a fake before the app loads. `initTokenClient` returns a
 * client whose `requestAccessToken` answers right away with `accessToken` (or with a closed or
 * blocked popup, to exercise those paths). The real GIS script is never requested.
 */
export const stubGoogleIdentity = async (page: Page, accessToken = 'e2e-google-token', outcome: GoogleStubOutcome = 'token') => {
  await page.addInitScript(({ token, popup }) => {
    type Config = { callback: (response: { access_token?: string }) => void; error_callback?: (error: { type: string }) => void };
    (window as unknown as { google: unknown }).google = {
      accounts: {
        oauth2: {
          initTokenClient: (config: Config) => ({
            requestAccessToken: () => {
              if (popup === 'closed') config.error_callback?.({ type: 'popup_closed' });
              else if (popup === 'blocked') config.error_callback?.({ type: 'popup_failed_to_open' });
              else config.callback({ access_token: token });
            },
          }),
        },
      },
    };
  }, { token: accessToken, popup: outcome });
};
