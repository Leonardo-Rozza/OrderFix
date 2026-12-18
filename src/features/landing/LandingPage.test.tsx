import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LandingPage } from './LandingPage';

const ui = (
  <MemoryRouter initialEntries={['/']}>
    <LandingPage />
  </MemoryRouter>
);

describe('LandingPage', () => {
  it('has exactly one h1 that states what OrdenFix is for', () => {
    render(ui);
    const h1 = screen.getAllByRole('heading', { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]).toHaveTextContent(/taller de reparaciones/i);
  });

  it('exposes the landmarks', () => {
    render(ui);
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('links the CTAs to the real auth routes', () => {
    render(ui);
    const header = within(screen.getByRole('banner'));
    expect(header.getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/login');
    expect(header.getByRole('link', { name: 'Probar gratis' })).toHaveAttribute('href', '/register');
    const main = within(screen.getByRole('main'));
    expect(main.getAllByRole('link', { name: 'Probar gratis' }).length).toBeGreaterThanOrEqual(2);
    expect(main.getByRole('link', { name: 'Ya tengo cuenta' })).toHaveAttribute('href', '/login');
    expect(screen.getAllByText('14 días de prueba, sin tarjeta.').length).toBeGreaterThanOrEqual(1);
  });

  it('lists the feature grid and marks only the PRO features', () => {
    render(ui);
    const features = within(screen.getByRole('region', { name: 'Todo lo que pasa en el taller' }));
    for (const name of ['Órdenes de reparación', 'Clientes y equipos', 'Presupuestos', 'Seguimiento online', 'Cobros y caja', 'Inventario de repuestos', 'Exportá a Excel']) {
      expect(features.getByRole('heading', { name: new RegExp(name) })).toBeInTheDocument();
    }
    expect(features.getAllByText('PRO')).toHaveLength(2);
  });

  it('explains the plans without a price', () => {
    render(ui);
    const plans = within(screen.getByRole('region', { name: 'Planes' }));
    expect(plans.getByText(/hasta 25 reparaciones por mes/i)).toBeInTheDocument();
    expect(plans.getByText(/1 usuario/i)).toBeInTheDocument();
    expect(plans.getByText(/precio en la app/i)).toBeInTheDocument();
    expect(plans.queryByText(/\$\s*\d/)).not.toBeInTheDocument();
  });

  it('answers the five questions in a native disclosure list', () => {
    render(ui);
    const faq = screen.getByRole('region', { name: 'Preguntas frecuentes' });
    expect(faq.querySelectorAll('details')).toHaveLength(5);
    expect(within(faq).getByText(/pasa al plan gratis/i)).toBeInTheDocument();
  });

  it('links the legal pages in the footer with the current year', () => {
    render(ui);
    const footer = within(screen.getByRole('contentinfo'));
    expect(footer.getByRole('link', { name: 'Términos' })).toHaveAttribute('href', '/terminos');
    expect(footer.getByRole('link', { name: 'Privacidad' })).toHaveAttribute('href', '/privacidad');
    expect(footer.getByText(new RegExp(String(new Date().getFullYear())))).toBeInTheDocument();
  });

  it('server-renders the full content with nothing hidden by inline styles', () => {
    const html = renderToString(ui);
    expect(html).toContain('<h1');
    expect(html).not.toMatch(/opacity:\s*0/);
    expect(html).not.toContain('hidden=""');
  });
});
