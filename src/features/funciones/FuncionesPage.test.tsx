import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FuncionesPage } from './FuncionesPage';

const ui = (
  <MemoryRouter initialEntries={['/funciones']}>
    <FuncionesPage />
  </MemoryRouter>
);

const MODULES = [
  'Inicio', 'Reparaciones', 'Presupuestos', 'Seguimiento', 'Clientes y equipos',
  'Números', 'Inventario', 'Usuarios', 'Exportación',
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
    for (const name of ['Inventario', 'Usuarios']) {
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

  it('server-renders every module', () => {
    const html = renderToString(ui);
    for (const name of MODULES) expect(html).toContain(`>${name}</h2>`);
    expect(html).not.toMatch(/opacity:\s*0/);
  });
});
