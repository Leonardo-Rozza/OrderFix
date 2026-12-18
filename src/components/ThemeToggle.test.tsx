import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeToggle } from './ThemeToggle';
import { useThemeStore } from '../store/theme.store';

beforeEach(() => {
  localStorage.clear();
  act(() => useThemeStore.getState().setPreference('system'));
});

describe('ThemeToggle', () => {
  it('shows the current mode in its label and tooltip', () => {
    render(<ThemeToggle />);
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('title', 'Tema: Sistema (sigue a tu dispositivo)');
    expect(button).toHaveAccessibleName('Tema: Sistema (sigue a tu dispositivo). Tocá para cambiar');
  });

  it('cycles Claro, Oscuro, Sistema on each click', async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    const button = screen.getByRole('button');

    await user.click(button);
    expect(useThemeStore.getState().preference).toBe('light');
    expect(button).toHaveAttribute('title', 'Tema: Claro');

    await user.click(button);
    expect(useThemeStore.getState().preference).toBe('dark');
    expect(button).toHaveAttribute('title', 'Tema: Oscuro');

    await user.click(button);
    expect(useThemeStore.getState().preference).toBe('system');
    expect(button).toHaveAttribute('title', 'Tema: Sistema (sigue a tu dispositivo)');
  });

  it('renders a different icon per mode', async () => {
    const user = userEvent.setup();
    const { container } = render(<ThemeToggle />);
    const modes = new Set<string>();
    for (let i = 0; i < 3; i += 1) {
      modes.add(container.querySelector('svg')!.getAttribute('data-theme-icon')!);
      await user.click(screen.getByRole('button'));
    }
    expect(modes).toEqual(new Set(['system', 'light', 'dark']));
  });
});
