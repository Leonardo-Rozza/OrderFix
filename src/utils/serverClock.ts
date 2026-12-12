/**
 * Estimate of the server clock, so session timing does not depend on a device
 * clock that may be minutes off. Held in memory only and recomputed whenever a
 * fresh token arrives from the API (login, register, renewal): the token's
 * `iat` is the server instant at which it was issued, i.e. just now.
 *
 * Tokens read back from storage (rehydrate, other tabs) are not "fresh": their
 * `iat` may be minutes old, so they never update the offset.
 */
import { tokenIssuedAt } from './jwt';

let offsetMs = 0;

export const noteTokenReceipt = (token: string | null | undefined): void => {
  const issued = tokenIssuedAt(token);
  if (issued !== null) offsetMs = issued - Date.now();
};

/** Current server time estimate, in epoch milliseconds. */
export const serverNow = (): number => Date.now() + offsetMs;

export const resetServerClock = (): void => { offsetMs = 0; };
