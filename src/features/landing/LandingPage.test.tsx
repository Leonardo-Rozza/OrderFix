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

const region = (name: string) => within(screen.getByRole('region', { name }));
const STAGE_TITLES = ['Ingreso', 'Diagnóstico', 'Aprobación', 'En trabajo', 'Listo'];

describe('LandingPage', () => {
  it('has exactly one h1 that states what OrdenFix is for', () => {
    render(ui);
    const h1 = screen.getAllByRole('heading', { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]).toHaveTextContent(/taller de reparaciones/i);
  });

  it('links the CTAs to the real auth routes', () => {
    render(ui);
    const main = within(screen.getByRole('main'));
    const signUp = main.getAllByRole('link', { name: 'Probar gratis' });
    expect(signUp.length).toBeGreaterThanOrEqual(2);
    for (const link of signUp) expect(link).toHaveAttribute('href', '/register');
    expect(main.getByRole('link', { name: 'Ya tengo cuenta' })).toHaveAttribute('href', '/login');
    expect(screen.getAllByText('14 días de prueba, sin tarjeta.').length).toBeGreaterThanOrEqual(1);
  });

  it('tells the journey of a repair as an ordered list of five stages', () => {
    render(ui);
    const journey = screen.getByRole('region', { name: 'El recorrido de un equipo' });
    const list = journey.querySelector('ol') as HTMLElement;
    expect(list.querySelectorAll(':scope > li')).toHaveLength(5);
    expect(within(list).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(STAGE_TITLES);
  });

  it('shows the shop and the customer side of every stage, each with its caption', () => {
    render(ui);
    const journey = screen.getByRole('region', { name: 'El recorrido de un equipo' });
    const stages = Array.from(journey.querySelectorAll<HTMLElement>('ol > li'));
    const files = ['ingreso', 'diagnostico', 'aprobacion', 'trabajo', 'listo'];
    stages.forEach((stage, i) => {
      const [shop, client] = Array.from(stage.querySelectorAll('figure'));
      expect(shop).toHaveClass('journey-shop');
      expect(shop).toHaveTextContent('Tu taller');
      expect(shop.querySelector('img')).toHaveAttribute('src', `/landing/taller-${files[i]}-960.webp`);
      expect(client).toHaveClass('journey-client');
      expect(client).toHaveTextContent('Tu cliente');
      expect(client.querySelector('img')).toHaveAttribute('src', `/landing/cliente-${files[i]}.webp`);
    });
  });

  it('gives every desktop capture outside the journey a phone version under 640px', () => {
    render(ui);
    for (const [name, phone] of [['inicio', 'm-inicio'], ['ganancias', 'm-ganancias'], ['cobros', 'm-cobros'], ['productos', 'm-productos']]) {
      const picture = screen.getByRole('main').querySelector(`img[src="/landing/${phone}.webp"]`)!.closest('picture')!;
      const source = picture.querySelector('source')!;
      expect(source).toHaveAttribute('media', '(min-width: 640px)');
      expect(source.getAttribute('srcset')).toContain(`/landing/${name}-1600.webp 1600w`);
    }
  });

  it('summarises the numbers with final values and says they are example data', () => {
    render(ui);
    const numbers = region('Cuánto te quedó');
    expect(numbers.getByText('Datos de un taller de ejemplo.')).toBeInTheDocument();
    expect(numbers.getByText('+29,6 %')).toBeInTheDocument();
    expect(numbers.getByText(/Banco Central/)).toBeInTheDocument();
  });

  it('shows what came in and went out, and what sells, next to the profit', () => {
    render(ui);
    const numbers = region('Cuánto te quedó');
    expect(numbers.getByRole('heading', { level: 3, name: 'Lo que entró y lo que salió' })).toBeInTheDocument();
    expect(numbers.getByRole('heading', { level: 3, name: 'Lo que más se vende' })).toBeInTheDocument();
    expect(numbers.getByText(/recomendación de compra estimada/)).toBeInTheDocument();
    expect(numbers.getByText(/parte de PRO/)).toBeInTheDocument();
  });

  it('explains both ways of taking the data out and links the privacy policy', () => {
    render(ui);
    const data = region('Tus datos son tuyos');
    expect(data.getByRole('heading', { name: 'Respaldo ZIP' })).toBeInTheDocument();
    expect(data.getByRole('heading', { name: 'Reporte en Excel' })).toBeInTheDocument();
    for (const sheet of ['Clientes', 'Órdenes', 'Cobros', 'Presupuestos', 'Salidas']) {
      expect(data.getByText(sheet, { selector: 'li' })).toBeInTheDocument();
    }
    expect(data.getByRole('link', { name: /privacidad/i })).toHaveAttribute('href', '/privacidad');
  });

  it('teases the plans with the price of PRO and sends to /precios', () => {
    render(ui);
    const plans = region('Empezá sin pagar');
    expect(plans.getByRole('link', { name: 'Ver precios y planes' })).toHaveAttribute('href', '/precios');
    expect(plans.getByText(/hasta 25 reparaciones por mes/i)).toBeInTheDocument();
    expect(plans.getByText(/\$\s14\.900 por mes.*6 meses.*\$\s24\.900/)).toBeInTheDocument();
  });

  it('answers the questions in native disclosures, including both exports and what employees see', () => {
    render(ui);
    const faq = screen.getByRole('region', { name: 'Preguntas frecuentes' });
    expect(faq.querySelectorAll('details')).toHaveLength(7);
    expect(faq).toHaveTextContent(/respaldo ZIP.*Excel/);
    expect(faq).toHaveTextContent(/ganancias.*solo los administradores/i);
  });

  it('loads only the hero capture eagerly and reserves the space of every image', () => {
    render(ui);
    const images = screen.getAllByRole('img');
    const eager = images.filter((img) => img.getAttribute('loading') !== 'lazy');
    expect(eager).toHaveLength(1);
    expect(eager[0]).toHaveAttribute('fetchpriority', 'high');
    for (const img of images) {
      expect(img.getAttribute('alt')).toBeTruthy();
      expect(img).toHaveAttribute('width');
      expect(img).toHaveAttribute('height');
    }
  });

  it('server-renders the whole journey with nothing hidden or pinned', () => {
    const html = renderToString(ui);
    for (const title of STAGE_TITLES) expect(html).toContain(`>${title}</h3>`);
    expect(html).not.toMatch(/opacity:\s*0/);
    expect(html).not.toContain('hidden=""');
    expect(html).not.toContain('data-journey="pinned"');
  });
});
