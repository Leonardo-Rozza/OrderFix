import { googleClientId } from './config';

/** Subset of the Google Identity Services API that the app uses. */
export interface GoogleCredentialResponse { credential?: string; select_by?: string }
export interface GoogleIdConfiguration {
  client_id: string;
  callback: (response: GoogleCredentialResponse) => void;
  ux_mode?: 'popup' | 'redirect';
  auto_select?: boolean;
  context?: 'signin' | 'signup' | 'use';
  use_fedcm_for_button?: boolean;
  use_fedcm_for_prompt?: boolean;
}
export interface GoogleButtonConfiguration {
  type?: 'standard' | 'icon';
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  shape?: 'rectangular' | 'pill';
  logo_alignment?: 'left' | 'center';
  width?: number;
  locale?: string;
}
export interface GoogleAccountsId {
  initialize: (config: GoogleIdConfiguration) => void;
  renderButton: (parent: HTMLElement, options: GoogleButtonConfiguration) => void;
  disableAutoSelect?: () => void;
}
declare global {
  interface Window { google?: { accounts?: { id?: GoogleAccountsId } } }
}

export const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const DEFAULT_TIMEOUT_MS = 10_000;
// Google only draws buttons between 200 and 400 px wide.
const MIN_WIDTH = 200;
const MAX_WIDTH = 400;

export class GoogleIdentityError extends Error {
  readonly reason: 'blocked' | 'timeout';
  constructor(reason: 'blocked' | 'timeout') {
    super(reason === 'timeout' ? 'Google Identity Services timed out' : 'Google Identity Services could not load');
    this.name = 'GoogleIdentityError';
    this.reason = reason;
  }
}

const identity = (): GoogleAccountsId | undefined => window.google?.accounts?.id;

let loading: Promise<GoogleAccountsId> | null = null;

/** Injects the GIS script on demand, once. The landing and index.html never carry it. */
export const loadGoogleIdentity = (timeoutMs = DEFAULT_TIMEOUT_MS): Promise<GoogleAccountsId> => {
  const ready = identity();
  if (ready) return Promise.resolve(ready);
  if (loading) return loading;
  loading = new Promise<GoogleAccountsId>((resolve, reject) => {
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

let handler: ((credential: string) => void) | null = null;
let initializedContext: string | null = null;

export interface RenderGoogleButtonOptions {
  theme: 'light' | 'dark';
  context: 'signin' | 'signup' | 'use';
}

/**
 * Draws the official Google button inside `host`. Credentials go to the latest
 * handler registered, so remounting a screen never delivers to a stale one.
 * There is no One Tap: the person always presses the button.
 */
export const renderGoogleButton = async (
  host: HTMLElement,
  { theme, context }: RenderGoogleButtonOptions,
  onCredential: (credential: string) => void,
  timeoutMs?: number,
): Promise<void> => {
  const api = await loadGoogleIdentity(timeoutMs);
  handler = onCredential;
  if (initializedContext !== context) {
    api.initialize({
      client_id: googleClientId(),
      callback: (response) => { if (response.credential) handler?.(response.credential); },
      ux_mode: 'popup',
      auto_select: false,
      context,
      // The classic popup works in every browser; the FedCM button fails silently where FedCM is missing
      // (embedded browsers, some Chromium builds), which leaves a button that does nothing.
      use_fedcm_for_button: false,
    });
    initializedContext = context;
  }
  const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.floor(host.clientWidth || MAX_WIDTH)));
  api.renderButton(host, {
    type: 'standard',
    theme: theme === 'dark' ? 'filled_black' : 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'rectangular',
    logo_alignment: 'left',
    width,
    locale: 'es-419',
  });
};

/** Detaches a handler when its screen unmounts. */
export const clearGoogleHandler = (onCredential: (credential: string) => void): void => {
  if (handler === onCredential) handler = null;
};

export const resetGoogleIdentityForTests = (): void => {
  loading = null;
  handler = null;
  initializedContext = null;
};
