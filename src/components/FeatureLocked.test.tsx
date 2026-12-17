import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';
import { FeatureLocked } from './FeatureLocked';
import { SoloLecturaBanner } from './SoloLecturaBanner';

const auth = vi.hoisted(() => ({ isAdmin: true }));
vi.mock('../store/auth.store', () => ({ useAuth: () => auth }));

describe('FeatureLocked por rol', () => {
  it('ofrece los planes al titular como un link', () => {
    auth.isAdmin = true;
    renderWithProviders(<FeatureLocked titulo="Algo es PRO" detalle="Detalle." />);
    expect(screen.getByRole('link', { name: 'Ver planes PRO' })).toHaveAttribute('href', '/planes');
  });

  it('al empleado le pide que hable con el titular y no le ofrece contratar', () => {
    auth.isAdmin = false;
    renderWithProviders(<FeatureLocked titulo="Algo es PRO" detalle="Detalle." />);
    expect(screen.getByText('Pedile al titular que active PRO.')).toBeVisible();
    expect(screen.queryByRole('link', { name: /planes/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /planes/i })).not.toBeInTheDocument();
  });
});

describe('SoloLecturaBanner', () => {
  it('explica la regla y lleva a los planes al titular', () => {
    auth.isAdmin = true;
    renderWithProviders(<SoloLecturaBanner seccion="Inventario" />);
    expect(screen.getByRole('note')).toHaveTextContent('Inventario es PRO. Podés ver lo cargado; para sumar o editar, activá PRO.');
    expect(screen.getByRole('link', { name: 'Ver planes PRO' })).toHaveAttribute('href', '/planes');
  });

  it('al empleado le dice que se lo pida al titular', () => {
    auth.isAdmin = false;
    renderWithProviders(<SoloLecturaBanner seccion="Cobros" />);
    expect(screen.getByRole('note')).toHaveTextContent('Cobros es PRO. Podés ver lo cargado; para sumar o editar, activá PRO.');
    expect(screen.getByRole('note')).toHaveTextContent('Pedile al titular que active PRO.');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
