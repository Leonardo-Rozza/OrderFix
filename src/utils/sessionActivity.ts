export const LAST_ACTIVITY_KEY = 'ordenfix-last-activity';

/** Input events that count as the user working. Background polling never does. */
export const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const;

/** Records activity so any tab can see the user is working in another one. */
export const recordActivity = (now = Date.now()): void => {
  try {
    window.localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
  } catch {
    // Storage may be denied; activity still drives this tab's own renewals.
  }
};

export const readLastActivity = (): number | null => {
  try {
    const value = Number(window.localStorage.getItem(LAST_ACTIVITY_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
};
