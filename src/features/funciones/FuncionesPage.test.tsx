import { act, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FuncionesPage } from './FuncionesPage';

const ui = (
  <MemoryRouter initialEntries={['/funciones']}>
    <FuncionesPage />
  </MemoryRouter>
);

const MODULES = [
  'Inicio', 'Reparaciones', 'Presupuestos', 'Seguimiento', 'Clientes y equipos',
  'Números', 'Inventario', 'Ventas de mostrador', 'Salidas', 'Cierre de caja', 'Empleados', 'Exportación',
];

describe('FuncionesPage', () => {
  it('has the landmarks and exactly one h1', () => {
    render(ui);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('explains every module in its own section, reachable from the page index', () => {
    render(ui);
    const index = within(screen.getByRole('navigation', { name: 'En esta página' }));
    for (const name of MODULES) {
      const section = screen.getByRole('region', { name });
      expect(index.getByRole('link', { name })).toHaveAttribute('href', `/funciones#${section.id}`);
    }
  });

  it('marks in words what needs PRO', () => {
    render(ui);
    for (const name of ['Inventario', 'Ventas de mostrador', 'Salidas', 'Cierre de caja', 'Empleados']) {
      expect(within(screen.getByRole('region', { name })).getByText('Incluido en PRO')).toBeInTheDocument();
    }
    expect(screen.getByRole('region', { name: 'Números' })).toHaveTextContent(/Cobros.*incluido en PRO/i);
    for (const name of ['Inicio', 'Reparaciones', 'Presupuestos', 'Seguimiento', 'Clientes y equipos', 'Exportación']) {
      expect(within(screen.getByRole('region', { name })).queryByText('Incluido en PRO')).not.toBeInTheDocument();
    }
  });

  it('describes what each capture shows, lazily and with its size reserved', () => {
    render(ui);
    const images = screen.getAllByRole('img');
    expect(images.length).toBeGreaterThanOrEqual(4);
    for (const img of images) {
      expect(img.getAttribute('alt')).toBeTruthy();
      expect(img).toHaveAttribute('loading', 'lazy');
      expect(img).toHaveAttribute('width');
      expect(img).toHaveAttribute('height');
    }
  });

  it('puts the title and summary of every module before its captures, captioned when there are several', () => {
    render(ui);
    for (const name of MODULES) {
      const section = screen.getByRole('region', { name });
      const heading = within(section).getByRole('heading', { level: 2 });
      for (const img of within(section).queryAllByRole('img')) {
        expect(heading.compareDocumentPosition(img) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      }
    }
    for (const [name, count] of [['Reparaciones', 2], ['Números', 3]] as const) {
      const figures = screen.getByRole('region', { name }).querySelectorAll('figure');
      expect(figures).toHaveLength(count);
      for (const figure of figures) expect(figure.querySelector('figcaption')?.textContent).toBeTruthy();
    }
  });

  it('shows the counter sale, the expenses and the closing on screen, each with its phone version', () => {
    render(ui);
    for (const [name, file] of [['Ventas de mostrador', 'ventas'], ['Salidas', 'salidas'], ['Cierre de caja', 'cierre']]) {
      const img = within(screen.getByRole('region', { name })).getByRole('img');
      expect(img).toHaveAttribute('src', `/landing/m-${file}.webp`);
    }
  });

  it('keeps a desktop capture without a phone version off narrow screens', () => {
    render(ui);
    const detail = document.querySelector('img[src="/landing/detalle-960.webp"]')!.closest('figure');
    expect(detail).toHaveClass('max-sm:hidden');
  });

  describe('page index', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('marks the module on screen as the current one', () => {
      let notify!: IntersectionObserverCallback;
      const disconnect = vi.fn();
      vi.stubGlobal('IntersectionObserver', class {
        constructor(callback: IntersectionObserverCallback) { notify = callback; }
        observe = vi.fn();
        disconnect = disconnect;
      });
      const { unmount } = render(ui);
      const index = within(screen.getByRole('navigation', { name: 'En esta página' }));
      const seen = (name: string, isIntersecting: boolean) => act(() => notify(
        [{ target: screen.getByRole('region', { name }), isIntersecting } as unknown as IntersectionObserverEntry],
        {} as IntersectionObserver,
      ));
      seen('Presupuestos', true);
      expect(index.getByRole('link', { name: 'Presupuestos' })).toHaveAttribute('aria-current', 'location');
      seen('Seguimiento', true);
      seen('Presupuestos', false);
      expect(index.getByRole('link', { name: 'Seguimiento' })).toHaveAttribute('aria-current', 'location');
      expect(index.getByRole('link', { name: 'Presupuestos' })).not.toHaveAttribute('aria-current');
      unmount();
      expect(disconnect).toHaveBeenCalled();
    });
  });

  it('server-renders every module', () => {
    const html = renderToString(ui);
    for (const name of MODULES) expect(html).toContain(`>${name}</h2>`);
    expect(html).not.toMatch(/opacity:\s*0/);
  });
});
