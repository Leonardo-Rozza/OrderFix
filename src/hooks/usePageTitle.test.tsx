import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { usePageTitle } from './usePageTitle';

beforeEach(() => {
  document.title = 'OrdenFix — Gestión de taller de reparaciones';
});

describe('usePageTitle', () => {
  it('sets "<title> · OrdenFix" and restores the previous title on unmount', () => {
    const { unmount } = renderHook(() => usePageTitle('Clientes'));
    expect(document.title).toBe('Clientes · OrdenFix');
    unmount();
    expect(document.title).toBe('OrdenFix — Gestión de taller de reparaciones');
  });

  it('follows title changes', () => {
    const { rerender } = renderHook(({ title }) => usePageTitle(title), { initialProps: { title: 'Equipos' } });
    rerender({ title: 'Cobros' });
    expect(document.title).toBe('Cobros · OrdenFix');
  });

  it('can use the title as is, for titles that already carry the brand context', () => {
    renderHook(() => usePageTitle('Seguimiento · Taller', { brand: false }));
    expect(document.title).toBe('Seguimiento · Taller');
  });

  it('leaves the title alone when there is none', () => {
    renderHook(() => usePageTitle(undefined));
    expect(document.title).toBe('OrdenFix — Gestión de taller de reparaciones');
  });
});
