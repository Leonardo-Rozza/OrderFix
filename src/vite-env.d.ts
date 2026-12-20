/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_API_URL?: string;
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_WORKSHOP_CLOSURE_ENABLED?: string;
  /** Public OAuth client ID of the Google sign-in. Safe to ship: it is not a secret. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  /** Set to "false" to hide every "Continuar con Google" button. */
  readonly VITE_GOOGLE_AUTH_ENABLED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
