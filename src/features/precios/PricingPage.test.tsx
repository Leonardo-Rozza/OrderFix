import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { renderToString } from 'react-dom/server';
import gsap from 'gsap';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubMotion } from '../../test/motion';
import { PricingPage } from './PricingPage';

const ui = (
  <MemoryRouter initialEntries={['/precios']}>
    <PricingPage />
  </MemoryRouter>
);

const slider = () => screen.getByRole('slider', { name: '¿Cuántos equipos recibís por mes?' });
const slide = (devices: number) => fireEvent.change(slider(), { target: { value: String(devices) } });
const announcement = () => screen.getByTestId('plan-announcement');
const hanging = (container: HTMLElement) => container.querySelectorAll('[data-slot][data-on]').length;

describe('PricingPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('has the landmarks and exactly one h1', () => {
    render(ui);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('starts at 18 devices on the free plan, between 5 and 80', () => {
    const { container } = render(ui);
    expect(slider()).toHaveValue('18');
    expect(slider()).toHaveAttribute('min', '5');
    expect(slider()).toHaveAttribute('max', '80');
    expect(container.querySelectorAll('[data-slot]')).toHaveLength(25);
    expect(hanging(container)).toBe(18);
    expect(screen.getByRole('article', { name: 'Plan gratis' })).toHaveAttribute('data-recommended', '');
    expect(announcement()).toHaveTextContent('plan gratis');
  });

  it('still recommends the free plan at exactly 25 devices', () => {
    const { container } = render(ui);
    slide(25);
    expect(hanging(container)).toBe(25);
    expect(screen.getByRole('article', { name: 'Plan gratis' })).toHaveAttribute('data-recommended', '');
    expect(screen.queryByText(/en el plan gratis$/)).not.toBeInTheDocument();
  });

  it('recommends PRO from 26 devices and piles up the ones that do not fit', () => {
    const { container } = render(ui);
    slide(26);
    expect(hanging(container)).toBe(25);
    expect(screen.getByText('+1 que no entra en el plan gratis')).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'PRO' })).toHaveAttribute('data-recommended', '');
    expect(screen.getByRole('article', { name: 'Plan gratis' })).not.toHaveAttribute('data-recommended');
    slide(40);
    expect(screen.getByText('+15 que no entran en el plan gratis')).toBeInTheDocument();
  });

  it('keeps the question and its answer in one block, apart from the headline', () => {
    render(ui);
    const chooser = within(screen.getByTestId('chooser'));
    expect(chooser.getByRole('slider')).toBeInTheDocument();
    expect(chooser.getAllByRole('article')).toHaveLength(2);
    expect(chooser.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it('shows the announced result under the rail', () => {
    render(ui);
    expect(announcement()).not.toHaveClass('sr-only');
    expect(announcement()).toHaveTextContent('Con esa cantidad te alcanza el plan gratis.');
  });

  it('hangs one extra tag in the pile for each device past the limit', () => {
    const { container } = render(ui);
    expect(container.querySelectorAll('[data-extra-tag]')).toHaveLength(0);
    slide(40);
    expect(container.querySelectorAll('[data-extra-tag]')).toHaveLength(15);
    expect(container.querySelectorAll('[data-slot]')).toHaveLength(25);
  });

  it('announces only when the recommended plan changes', () => {
    render(ui);
    const region = announcement();
    expect(region).toHaveAttribute('aria-live', 'polite');
    const before = region.textContent;
    slide(22);
    expect(region.textContent).toBe(before);
    slide(30);
    const pro = region.textContent;
    expect(pro).toContain('PRO');
    slide(60);
    expect(region.textContent).toBe(pro);
  });

  it('compares both plans in a table', () => {
    render(ui);
    const table = within(screen.getByRole('table'));
    expect(table.getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Función', 'Plan gratis', 'PRO']);
    expect(table.getByRole('row', { name: /Reparaciones por mes Hasta 25 Sin límite/ })).toBeInTheDocument();
    expect(table.getByRole('row', { name: /Inventario con stock Solo lectura Sí/ })).toBeInTheDocument();
  });

  it('shows what PRO costs today and what it costs after the offer', () => {
    render(ui);
    const pro = screen.getByRole('article', { name: 'PRO' });
    expect(pro).toHaveTextContent(/\$\s14\.900 por mes/);
    expect(pro).toHaveTextContent(/primeros 6 meses\. Después, \$\s24\.900 por mes/);
    expect(screen.getByRole('article', { name: 'Plan gratis' })).toHaveTextContent('Sin costo');
  });

  it('explains who gets the founder price, for how long and what comes after', () => {
    render(ui);
    const offer = screen.getByRole('region', { name: 'Precio de fundador' });
    expect(offer).toHaveTextContent(/primeros 20 talleres/);
    expect(offer).toHaveTextContent(/\$\s14\.900 por mes.*6 meses/);
    expect(offer).toHaveTextContent(/\$\s24\.900 por mes/);
    expect(offer).toHaveTextContent(/email antes/);
    expect(offer).toHaveTextContent(/cancel/i);
  });

  it('says that PRO cannot be contracted yet while charges are off', () => {
    render(ui);
    expect(screen.getAllByText(/Todavía no abrimos la contratación de PRO/).length).toBeGreaterThanOrEqual(1);
  });

  it('moves nothing with reduced motion', () => {
    stubMotion({ reduce: true });
    const spies = [vi.spyOn(gsap, 'to'), vi.spyOn(gsap, 'from'), vi.spyOn(gsap, 'fromTo')];
    render(ui);
    slide(40);
    slide(10);
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });

  it('drops the new tags and lifts the recommended panel when motion is allowed', () => {
    stubMotion({ reduce: false });
    const tween = {} as gsap.core.Tween;
    vi.spyOn(gsap, 'from').mockReturnValue(tween);
    const to = vi.spyOn(gsap, 'to').mockReturnValue(tween);
    const fromTo = vi.spyOn(gsap, 'fromTo').mockReturnValue(tween);
    render(ui);
    expect(fromTo).not.toHaveBeenCalled();
    slide(20);
    expect(Array.from(fromTo.mock.calls[0][0] as ArrayLike<Element>)).toHaveLength(2);
    slide(30);
    expect(to).toHaveBeenCalledWith(screen.getByRole('article', { name: 'PRO' }), expect.objectContaining({ y: -14 }));
  });

  it('server-renders the default answer', () => {
    const html = renderToString(ui);
    expect(html).toContain('<h1');
    expect(html).toContain('<table');
    expect(html).not.toMatch(/opacity:\s*0/);
  });
});
