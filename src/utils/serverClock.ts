/**
 * Estimate of the server clock, so session timing does not depend on a device
 * clock that may be minutes off. Recomputed whenever a fresh token arrives from
 * the API (login, register, renewal): the token's `iat` is the server instant
 * at which it was issued, i.e. just now. The offset is persisted (see
 * `serverTime.ts`) so reloads keep using it.
 *
 * Tokens read back from storage (rehydrate, other tabs) are not "fresh": their
 * `iat` may be minutes old, so they never update the offset.
 */
import { tokenIssuedAt } from './jwt';
import { clearServerOffset, serverNow, setServerOffset } from './serverTime';

export { serverNow };

export const noteTokenReceipt = (token: string | null | undefined): void => {
  const issued = tokenIssuedAt(token);
  if (issued !== null) setServerOffset(issued - Date.now());
};

export const resetServerClock = clearServerOffset;
