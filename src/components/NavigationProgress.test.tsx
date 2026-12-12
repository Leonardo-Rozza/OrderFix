import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NavigationProgress } from './NavigationProgress';

const setup = () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const router = createMemoryRouter([
    { path: '/', element: <><NavigationProgress /><p>INICIO</p></> },
    { path: '/lenta', loader: () => gate.then(() => null), element: <p>LENTA</p> },
  ]);
  render(<RouterProvider router={router} />);
  return { router, release };
};

afterEach(() => vi.useRealTimers());

describe('NavigationProgress', () => {
  it('no muestra nada en una navegación rápida y aparece pasados 150 ms', async () => {
    vi.useFakeTimers();
    const { router, release } = setup();
    expect(screen.queryByTestId('navigation-progress')).not.toBeInTheDocument();
    await act(async () => { void router.navigate('/lenta'); });
    await act(async () => { vi.advanceTimersByTime(100); });
    expect(screen.queryByTestId('navigation-progress')).not.toBeInTheDocument();
    await act(async () => { vi.advanceTimersByTime(60); });
    const bar = screen.getByTestId('navigation-progress');
    expect(bar).toHaveAttribute('aria-hidden', 'true');
    await act(async () => { release(); });
    expect(screen.queryByTestId('navigation-progress')).not.toBeInTheDocument();
  });

  it('una navegación que termina antes de 150 ms nunca lo muestra', async () => {
    vi.useFakeTimers();
    const { router, release } = setup();
    await act(async () => { void router.navigate('/lenta'); });
    await act(async () => { vi.advanceTimersByTime(50); release(); });
    await act(async () => { vi.advanceTimersByTime(500); });
    expect(screen.queryByTestId('navigation-progress')).not.toBeInTheDocument();
    expect(screen.getByText('LENTA')).toBeInTheDocument();
  });
});
