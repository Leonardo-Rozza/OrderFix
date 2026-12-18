import { render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { ExportExcelButton } from './ExportExcelButton';
import { authStore } from '../store/auth.store';
import { queryClient } from '../api/queryClient';
import { API, server } from '../test/server';

const login = (role = 'ROLE_ADMIN') => authStore.getState().login(
  `header.${btoa(JSON.stringify({ sid: 'test-session', auth_time: 1, iat: 1, role, exp: 4_000_000_000 }))}.signature`, 'prueba@taller.invalid',
);
const profile = (overrides: { accesoTaller?: string; emailVerificado?: boolean } = {}) => server.use(
  http.get(`${API}/perfil`, () => HttpResponse.json({
    accesoTaller: overrides.accesoTaller ?? 'OPERATIVE',
    usuario: { id: 1, username: 'ana', email: 'prueba@taller.invalid', role: 'ADMIN', emailVerificado: overrides.emailVerificado ?? true },
    taller: { id: 1, nombre: 'Taller', telefono: null },
  })),
);
const setup = () => render(<QueryClientProvider client={queryClient}><MemoryRouter><ExportExcelButton /></MemoryRouter></QueryClientProvider>);

describe('ExportExcelButton — acceso protegido', () => {
  beforeEach(() => { queryClient.clear(); login(); profile(); });
  it('lleva al titular a la descarga en Cuenta sin iniciar una exportación', () => {
    setup();
    expect(screen.getByRole('link', { name: 'Exportar a Excel' })).toHaveAttribute('href', '/cuenta/exportacion#excel');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('no ofrece exportación al empleado', () => {
    login('ROLE_USER');
    setup();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('con el taller en cierre no lleva a un callejón sin salida y explica por qué', async () => {
    profile({ accesoTaller: 'RESTRICTED' });
    setup();
    expect(await screen.findByText('No disponible mientras la cuenta está en cierre.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Exportar a Excel' })).toBeDisabled();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
  it('con el email sin verificar lo explica en vez de fallar después', async () => {
    profile({ emailVerificado: false });
    setup();
    expect(await screen.findByText('Verificá tu email para exportar.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Exportar a Excel' })).toBeDisabled();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
