import { useSyncExternalStore } from 'react';
import { googleAuthBuildEnabled } from './config';

/** Becomes true when the API answers 404 for the Google endpoint (feature switched off server side). */
let disabledByApi = false;
const listeners = new Set<() => void>();

export const markGoogleAuthDisabledByApi = (): void => {
  if (disabledByApi) return;
  disabledByApi = true;
  listeners.forEach((listener) => listener());
};
export const resetGoogleAuthAvailabilityForTests = (): void => { disabledByApi = false; };

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export const useGoogleAuthEnabled = (): boolean =>
  useSyncExternalStore(subscribe, () => googleAuthBuildEnabled() && !disabledByApi);
