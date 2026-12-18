import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeBootstrapper } from './ThemeBootstrapper';
import { AuthLayout } from './auth/AuthLayout';
import { useThemeStore } from '../store/theme.store';

let systemDark = false;
let listeners: Array<() => void> = [];

const setSystemDark = (dark: boolean) => {
  systemDark = dark;
  act(() => listeners.forEach((listener) => listener()));
};

const themeColor = () => document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content;

beforeEach(() => {
  systemDark = false;
  listeners = [];
  localStorage.clear();
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return systemDark && query.includes('dark');
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.push(listener),
    removeEventListener: (_: string, listener: () => void) => {
      listeners = listeners.filter((l) => l !== listener);
    },
  }));
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.content = '#16171A';
  document.head.append(meta);
  act(() => useThemeStore.getState().setPreference('system'));
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.head.querySelector('meta[name="theme-color"]')?.remove();
});

describe('ThemeBootstrapper', () => {
  it('follows OS changes live while the preference is system', () => {
    render(<ThemeBootstrapper />);
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    setSystemDark(true);
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(document.documentElement).toHaveClass('dark');
    setSystemDark(false);
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('ignores the OS once the user picks an explicit theme', () => {
    render(<ThemeBootstrapper />);
    act(() => useThemeStore.getState().setPreference('light'));
    setSystemDark(true);
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('stops listening on unmount', () => {
    const { unmount } = render(<ThemeBootstrapper />);
    expect(listeners).toHaveLength(1);
    unmount();
    expect(listeners).toHaveLength(0);
  });

  it('keeps theme-color in step with the effective theme', () => {
    render(<ThemeBootstrapper />);
    expect(themeColor()).toBe('#F5F5F3');
    setSystemDark(true);
    expect(themeColor()).toBe('#16171A');
    act(() => useThemeStore.getState().setPreference('light'));
    expect(themeColor()).toBe('#F5F5F3');
  });

  it('keeps the auth chrome dark while an auth screen is mounted and re-syncs on leave', () => {
    render(<ThemeBootstrapper />);
    act(() => useThemeStore.getState().setPreference('light'));
    const { unmount } = render(<AuthLayout title="Prueba" variant="centered"><p>x</p></AuthLayout>);
    expect(themeColor()).toBe('#16171A');
    act(() => useThemeStore.getState().setPreference('dark'));
    act(() => useThemeStore.getState().setPreference('light'));
    expect(themeColor()).toBe('#16171A');
    unmount();
    expect(themeColor()).toBe('#F5F5F3');
  });
});
