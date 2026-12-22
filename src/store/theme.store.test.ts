import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const stubSystemDark = (dark: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: dark && query.includes('dark'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));

const loadStore = async () => {
  vi.resetModules();
  return import('./theme.store');
};

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('theme store', () => {
  it('defaults to following the system when nothing is stored', async () => {
    stubSystemDark(true);
    const { useThemeStore } = await loadStore();
    expect(useThemeStore.getState()).toMatchObject({ preference: 'system', theme: 'dark' });
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('migrates an old stored light or dark value into an explicit choice', async () => {
    stubSystemDark(true);
    localStorage.setItem('ordenfix-theme', 'light');
    const { useThemeStore } = await loadStore();
    expect(useThemeStore.getState()).toMatchObject({ preference: 'light', theme: 'light' });
  });

  it('ignores garbage in storage and falls back to system', async () => {
    stubSystemDark(false);
    localStorage.setItem('ordenfix-theme', 'sepia');
    const { useThemeStore } = await loadStore();
    expect(useThemeStore.getState()).toMatchObject({ preference: 'system', theme: 'light' });
  });

  it('cycles Claro, Oscuro, Sistema and persists every step', async () => {
    stubSystemDark(true);
    const { useThemeStore } = await loadStore();
    const { cyclePreference } = useThemeStore.getState();
    cyclePreference();
    expect(useThemeStore.getState()).toMatchObject({ preference: 'light', theme: 'light' });
    expect(localStorage.getItem('ordenfix-theme')).toBe('light');
    cyclePreference();
    expect(useThemeStore.getState()).toMatchObject({ preference: 'dark', theme: 'dark' });
    cyclePreference();
    expect(useThemeStore.getState()).toMatchObject({ preference: 'system', theme: 'dark' });
    expect(localStorage.getItem('ordenfix-theme')).toBe('system');
    cyclePreference();
    expect(useThemeStore.getState().preference).toBe('light');
  });

  it('re-reads the OS only while the preference is system', async () => {
    stubSystemDark(false);
    const { useThemeStore } = await loadStore();
    stubSystemDark(true);
    useThemeStore.getState().syncSystemTheme();
    expect(useThemeStore.getState().theme).toBe('dark');
    useThemeStore.getState().setPreference('light');
    stubSystemDark(true);
    useThemeStore.getState().syncSystemTheme();
    expect(useThemeStore.getState().theme).toBe('light');
  });

  it('paints a tracking link with the device theme, not the one chosen in the app', async () => {
    stubSystemDark(false);
    localStorage.setItem('ordenfix-theme', 'dark');
    window.history.replaceState(null, '', '/seguimiento/ABC123');
    try {
      const { useThemeStore } = await loadStore();
      expect(useThemeStore.getState()).toMatchObject({ preference: 'dark', theme: 'light' });
      expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('follows the device while a customer page is open and returns to the choice afterwards', async () => {
    stubSystemDark(false);
    localStorage.setItem('ordenfix-theme', 'dark');
    const { useThemeStore } = await loadStore();
    useThemeStore.getState().setFollowsDevice(true);
    expect(useThemeStore.getState().theme).toBe('light');
    stubSystemDark(true);
    useThemeStore.getState().syncSystemTheme();
    expect(useThemeStore.getState().theme).toBe('dark');
    stubSystemDark(false);
    useThemeStore.getState().syncSystemTheme();
    useThemeStore.getState().setFollowsDevice(false);
    expect(useThemeStore.getState()).toMatchObject({ preference: 'dark', theme: 'dark' });
    expect(localStorage.getItem('ordenfix-theme')).toBe('dark');
  });
});
