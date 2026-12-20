import { googleClientId } from './config';

/** Subset of the Google Identity Services OAuth token client that the app uses. */
export interface GoogleTokenResponse { access_token?: string; error?: string }
export interface GoogleTokenClientError { type?: 'popup_closed' | 'popup_failed_to_open' | 'unknown' | (string & {}) }
export interface GoogleTokenClientConfig {
  client_id: string;
  scope: string;
  prompt?: 'select_account' | 'consent' | 'none' | '';
  callback: (response: GoogleTokenResponse) => void;
  error_callback?: (error: GoogleTokenClientError) => void;
}
export interface GoogleTokenClient { requestAccessToken: () => void }
export interface GoogleAccountsOAuth2 { initTokenClient: (config: GoogleTokenClientConfig) => GoogleTokenClient }
declare global {
  interface Window { google?: { accounts?: { oauth2?: GoogleAccountsOAuth2 } } }
}

export const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const DEFAULT_TIMEOUT_MS = 10_000;
/** Only the basic profile: enough for the API to read the verified email and name. */
export const GOOGLE_SCOPE = 'openid email profile';

export class GoogleIdentityError extends Error {
  readonly reason: 'blocked' | 'timeout';
  constructor(reason: 'blocked' | 'timeout') {
    super(reason === 'timeout' ? 'Google Identity Services timed out' : 'Google Identity Services could not load');
    this.name = 'GoogleIdentityError';
    this.reason = reason;
  }
}

const identity = (): GoogleAccountsOAuth2 | undefined => window.google?.accounts?.oauth2;

let loading: Promise<GoogleAccountsOAuth2> | null = null;

/** Injects the GIS script on demand, once. The landing and index.html never carry it. */
export const loadGoogleIdentity = (timeoutMs = DEFAULT_TIMEOUT_MS): Promise<GoogleAccountsOAuth2> => {
  const ready = identity();
  if (ready) return Promise.resolve(ready);
  if (loading) return loading;
  loading = new Promise<GoogleAccountsOAuth2>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    const fail = (reason: 'blocked' | 'timeout') => {
      window.clearTimeout(timer);
      script.remove();
      loading = null;
      reject(new GoogleIdentityError(reason));
    };
    const timer = window.setTimeout(() => fail('timeout'), timeoutMs);
    script.addEventListener('load', () => {
      const api = identity();
      if (!api) { fail('blocked'); return; }
      window.clearTimeout(timer);
      resolve(api);
    });
    script.addEventListener('error', () => fail('blocked'));
    document.head.appendChild(script);
  });
  return loading;
};

export type GoogleTokenFailure = 'cancelled' | 'popup_blocked' | 'failed';

export interface GoogleTokenRequestHandlers {
  onToken: (accessToken: string) => void;
  onFailure: (failure: GoogleTokenFailure) => void;
}

/**
 * Opens Google's account popup. It must run synchronously inside the click handler,
 * which is why the script is preloaded and `api` is already in hand. Exactly one of
 * the handlers is called, once.
 */
export const requestGoogleAccessToken = (api: GoogleAccountsOAuth2, { onToken, onFailure }: GoogleTokenRequestHandlers): void => {
  let settled = false;
  const settle = (action: () => void) => { if (!settled) { settled = true; action(); } };
  try {
    api.initTokenClient({
      client_id: googleClientId(),
      scope: GOOGLE_SCOPE,
      prompt: 'select_account',
      callback: (response) => {
        if (response.access_token && !response.error) settle(() => onToken(response.access_token as string));
        // Pressing "Cancelar" on Google's consent screen is the person saying no, not a failure.
        else settle(() => onFailure(response.error === 'access_denied' ? 'cancelled' : 'failed'));
      },
      error_callback: (error) => settle(() => onFailure(
        error.type === 'popup_closed' ? 'cancelled' : error.type === 'popup_failed_to_open' ? 'popup_blocked' : 'failed',
      )),
    }).requestAccessToken();
  } catch {
    settle(() => onFailure('failed'));
  }
};

export const resetGoogleIdentityForTests = (): void => {
  loading = null;
};
