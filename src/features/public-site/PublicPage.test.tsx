import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { PublicPage } from './PublicPage';

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <PublicPage title="Prueba"><h1>Prueba</h1></PublicPage>
    </MemoryRouter>,
  );

describe('PublicPage', () => {
  it('exposes the landmarks and a skip link to the main content', () => {
    open('/precios');
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveAttribute('id', 'contenido');
    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveAttribute('href', '#contenido');
  });

  it('offers the public pages, sign in and sign up in the header', () => {
    open('/');
    const header = within(screen.getByRole('banner'));
    for (const [name, href] of [['Funciones', '/funciones'], ['Precios', '/precios'], ['Entrar', '/login'], ['Probar gratis', '/register']]) {
      expect(header.getByRole('link', { name })).toHaveAttribute('href', href);
    }
    expect(header.getByRole('link', { name: 'OrdenFix, inicio' })).toHaveAttribute('href', '/');
  });

  it('marks only the active page with aria-current', () => {
    open('/precios');
    const header = within(screen.getByRole('banner'));
    expect(header.getByRole('link', { name: 'Precios' })).toHaveAttribute('aria-current', 'page');
    expect(header.getByRole('link', { name: 'Funciones' })).not.toHaveAttribute('aria-current');
  });

  it('links pages, legal documents and sign in from the footer', () => {
    open('/');
    const footer = within(screen.getByRole('contentinfo'));
    for (const [name, href] of [['Funciones', '/funciones'], ['Precios', '/precios'], ['Términos', '/terminos'], ['Privacidad', '/privacidad'], ['Entrar', '/login']]) {
      expect(footer.getByRole('link', { name })).toHaveAttribute('href', href);
    }
    const rights = within(footer.getByRole('navigation', { name: 'Derechos del consumidor' }));
    expect(rights.getByRole('link', { name: 'Botón de arrepentimiento' })).toHaveAttribute('href', '/arrepentimiento');
    expect(rights.getByRole('link', { name: 'Botón de baja de servicio' })).toHaveAttribute('href', '/baja');
    expect(footer.getByText(new RegExp(String(new Date().getFullYear())))).toBeInTheDocument();
  });
});
