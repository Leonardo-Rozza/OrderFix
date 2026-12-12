/**
 * Offset between the server clock and the device clock, kept dependency-free
 * so token helpers can use it without import cycles. Persisted so a reload
 * keeps judging expiry by server time even when the device clock is far off.
 */
const OFFSET_KEY = 'ordenfix-clock-offset';

const readOffset = (): number => {
  try {
    const raw = window.localStorage.getItem(OFFSET_KEY);
    if (raw === null) return 0;
    const value = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(value)) return value;
    window.localStorage.removeItem(OFFSET_KEY); // unparseable: overwrite later
  } catch {
    // Storage denied: fall back to the device clock.
  }
  return 0;
};

let offsetMs = readOffset();

export const setServerOffset = (offset: number): void => {
  offsetMs = offset;
  try {
    window.localStorage.setItem(OFFSET_KEY, String(offset));
  } catch {
    // Keep the in-memory value.
  }
};

export const clearServerOffset = (): void => {
  offsetMs = 0;
  try {
    window.localStorage.removeItem(OFFSET_KEY);
  } catch {
    // Nothing to clear.
  }
};

/** Current server time estimate, in epoch milliseconds. */
export const serverNow = (): number => Date.now() + offsetMs;
