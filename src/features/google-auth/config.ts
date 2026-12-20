/** Public by design: a Google OAuth web client ID is not a secret. */
export const DEFAULT_GOOGLE_CLIENT_ID = '506922273475-0np45kr2is6bjlqm45756ipjqtai5tqb.apps.googleusercontent.com';

export const googleClientId = (): string => import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || DEFAULT_GOOGLE_CLIENT_ID;

/** Build-time switch. The API can still turn the button off at runtime by answering 404. */
export const googleAuthBuildEnabled = (): boolean =>
  import.meta.env.VITE_GOOGLE_AUTH_ENABLED?.trim().toLowerCase() !== 'false';
