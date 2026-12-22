import { create } from 'zustand';

/** What the user chose: an explicit theme, or "follow the device". */
export type ThemePreference = 'light' | 'dark' | 'system';
/** What is actually painted. */
export type Theme = 'light' | 'dark';

const THEME_STORAGE_KEY = 'ordenfix-theme';

/** Browser chrome colors; they mirror `--bg` of each theme in index.css. */
export const THEME_COLORS: Record<Theme, string> = { dark: '#16171A', light: '#F5F5F3' };
const AUTH_PAGE_CLASS = 'auth-page';

const PREFERENCE_CYCLE: ThemePreference[] = ['light', 'dark', 'system'];

/**
 * An old stored 'light' or 'dark' is kept as an explicit choice; anything else
 * (nothing, 'system', garbage) means follow the device.
 */
const getStoredPreference = (): ThemePreference => {
  if (typeof window === 'undefined') return 'system';
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  return stored === 'light' || stored === 'dark' ? stored : 'system';
};

export const getSystemTheme = (): Theme => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export const resolveTheme = (preference: ThemePreference): Theme =>
  preference === 'system' ? getSystemTheme() : preference;

/** Pages the workshop's customers open: they never take the theme chosen in the app. */
const isCustomerPage = () =>
  typeof window !== 'undefined' && window.location.pathname.startsWith('/seguimiento/');

const persistPreference = (preference: ThemePreference) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  }
};

interface ThemeState {
  preference: ThemePreference;
  /** Effective theme, resolved from the preference and the OS. */
  theme: Theme;
  /** While a customer page is open the theme is the device's; the preference stays stored. */
  followsDevice: boolean;
  setFollowsDevice: (followsDevice: boolean) => void;
  setPreference: (preference: ThemePreference) => void;
  cyclePreference: () => void;
  /** Re-reads the OS; only changes the effective theme while it follows the device. */
  syncSystemTheme: () => void;
}

const effectiveTheme = (preference: ThemePreference, followsDevice: boolean): Theme =>
  resolveTheme(followsDevice ? 'system' : preference);

const initialPreference = getStoredPreference();
const initialFollowsDevice = isCustomerPage();

export const useThemeStore = create<ThemeState>((set, get) => ({
  preference: initialPreference,
  theme: effectiveTheme(initialPreference, initialFollowsDevice),
  followsDevice: initialFollowsDevice,
  setFollowsDevice: (followsDevice) => {
    const theme = effectiveTheme(get().preference, followsDevice);
    set({ followsDevice, theme });
    applyTheme(theme);
  },
  setPreference: (preference) => {
    persistPreference(preference);
    const theme = effectiveTheme(preference, get().followsDevice);
    set({ preference, theme });
    applyTheme(theme);
  },
  cyclePreference: () => {
    const next = PREFERENCE_CYCLE[(PREFERENCE_CYCLE.indexOf(get().preference) + 1) % PREFERENCE_CYCLE.length];
    get().setPreference(next);
  },
  syncSystemTheme: () => {
    if (get().preference !== 'system' && !get().followsDevice) return;
    const theme = getSystemTheme();
    if (theme === get().theme) return;
    set({ theme });
    applyTheme(theme);
  },
}));

export const syncThemeClass = (theme: Theme) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const body = document.body;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  body?.classList.toggle('dark', theme === 'dark');
  root.setAttribute('data-theme', theme);
};

/**
 * Keeps `<meta name="theme-color">` on the effective theme. Auth screens paint
 * their own dark background, so while one is mounted (its `auth-page` class on
 * <html>) the color stays dark whatever the theme is.
 */
export const syncThemeColor = (theme: Theme = useThemeStore.getState().theme) => {
  if (typeof document === 'undefined') return;
  const meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) return;
  const onAuthPage = document.documentElement.classList.contains(AUTH_PAGE_CLASS);
  meta.content = THEME_COLORS[onAuthPage ? 'dark' : theme];
};

const applyTheme = (theme: Theme) => {
  syncThemeClass(theme);
  syncThemeColor(theme);
};

// Apply as soon as the module loads to avoid a flash of the wrong theme.
if (typeof document !== 'undefined') {
  applyTheme(useThemeStore.getState().theme);
}
