import { resetGoogleIdentityForTests } from '../features/google-auth/googleIdentity';
import { resetGoogleAuthAvailabilityForTests } from '../features/google-auth/availability';
import type { GoogleIdConfiguration } from '../features/google-auth/googleIdentity';
import { vi } from 'vitest';

/**
 * Stands in for Google Identity Services: renderButton draws a plain button that,
 * when pressed, hands the next fake credential to the app's callback.
 */
export const installFakeGoogle = () => {
  resetGoogleIdentityForTests();
  resetGoogleAuthAvailabilityForTests();
  vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'true');
  let callback: GoogleIdConfiguration['callback'] | undefined;
  const state = { credential: 'credencial-google-1' };
  window.google = { accounts: { id: {
    initialize: (config) => { callback = config.callback; },
    renderButton: (parent) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Continuar con Google';
      button.addEventListener('click', () => callback?.({ credential: state.credential }));
      parent.appendChild(button);
    },
  } } };
  return state;
};

export const uninstallFakeGoogle = () => { delete window.google; };
