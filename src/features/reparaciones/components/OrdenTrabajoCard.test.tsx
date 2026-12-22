import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Reparacion } from '../types';
import { OrdenTrabajoCard } from './OrdenTrabajoCard';

const sin = { patronDesbloqueo: null, pinDesbloqueo: null };
const orden = (cambios: Partial<Reparacion> = {}): Reparacion => ({
  id: 1, equipoId: 2, descripcionProblema: 'No enciende', estado: 'INGRESADO', precioEstimado: null,
  precioFinal: null, fechaIngreso: '2026-09-01', fechaEstimadaEntrega: null, fechaEntrega: null,
  ...cambios,
});
const etiquetas = () => screen.queryAllByRole('term').map((term) => term.textContent);

describe('Detalles del ingreso', () => {
  it('sin datos no muestra la tarjeta', () => {
    const { container } = render(<OrdenTrabajoCard reparacion={orden()} credenciales={sin} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('muestra los riesgos y cada dato con su etiqueta, en orden', () => {
    render(<OrdenTrabajoCard
      reparacion={orden({ mojado: true, tecnicoNombre: 'Leo', accesorios: 'Funda', condicionesIngreso: 'Rayado', observaciones: 'Ojo' })}
      credenciales={{ patronDesbloqueo: 'L', pinDesbloqueo: '1234' }} />);
    expect(screen.getByRole('heading', { name: 'Detalles del ingreso' })).toBeVisible();
    expect(screen.getByText('Mojado / cayó al agua')).toBeVisible();
    expect(etiquetas()).toEqual(['Técnico', 'Patrón de desbloqueo', 'PIN / contraseña', 'Accesorios', 'Condiciones de ingreso', 'Observaciones internas']);
    expect(screen.getAllByRole('definition').map((value) => value.textContent)).toEqual(['Leo', 'L', '1234', 'Funda', 'Rayado', 'Ojo']);
  });

  it('con sólo una nota no deja separadores ni etiquetas vacías', () => {
    const { container } = render(<OrdenTrabajoCard reparacion={orden({ observaciones: 'Ojo' })} credenciales={sin} />);
    expect(etiquetas()).toEqual(['Observaciones internas']);
    expect(container.querySelector('.border-t')).toBeNull();
  });

  it('sigue mostrando las fotos viejas guardadas como enlace', () => {
    render(<OrdenTrabajoCard reparacion={orden({ fotos: [{ url: 'https://legacy.test/a.jpg', momento: 'INGRESO' }] })} credenciales={sin} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', 'https://legacy.test/a.jpg');
    expect(within(link).getByAltText('Foto del ingreso')).toBeInTheDocument();
  });
});
