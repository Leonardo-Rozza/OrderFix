import type { Page } from '@playwright/test';

/**
 * Replaces Google Identity Services with a fake before the app loads. `renderButton` draws a
 * plain "Continuar con Google" button that, when pressed, hands `credential` to the callback the
 * app registered in `initialize`. The real GIS script is never requested.
 */
export const stubGoogleIdentity = async (page: Page, credential = 'e2e-google-credential') => {
  await page.addInitScript((fakeCredential) => {
    let callback: ((response: { credential: string }) => void) | undefined;
    (window as unknown as { google: unknown }).google = {
      accounts: {
        id: {
          initialize: (config: { callback: typeof callback }) => { callback = config.callback; },
          renderButton: (parent: HTMLElement) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = 'Continuar con Google';
            button.style.cssText = 'min-height:44px;width:100%';
            button.addEventListener('click', () => callback?.({ credential: fakeCredential }));
            parent.appendChild(button);
          },
        },
      },
    };
  }, credential);
};
