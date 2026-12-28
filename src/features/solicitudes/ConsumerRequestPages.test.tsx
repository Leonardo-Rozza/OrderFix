import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authStore } from '../../store/auth.store';
import { renderWithProviders } from '../../test/renderWithProviders';
import { API, server } from '../../test/server';
import { ArrepentimientoPage, BajaPage } from './ConsumerRequestPages';

const b64url = (value: object) => btoa(JSON.stringify(value)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
const token = (role: string) => `${b64url({ alg: 'HS256' })}.${b64url({
  sid: 'test-session', auth_time: 1, iat: 1, sub: 'ana@taller.test', tallerId: 1, role, exp: Math.floor(Date.now() / 1000) + 3600,
})}.firma`;

const received = { codigo: 'BAJ-7KQ2-M9XT', recibidaEn: '2026-12-28T18:04:00Z' };
const accept = () => {
  const bodies: unknown[] = [];
  server.use(http.post(`${API}/solicitudes`, async ({ request }) => {
    expect(request.headers.get('Authorization')).toBeNull();
    bodies.push(await request.json());
    return HttpResponse.json(received, { status: 201 });
  }));
  return bodies;
};

const openBaja = (entry = '/baja') => renderWithProviders(<BajaPage />, { initialEntries: [entry] });
const send = () => userEvent.click(screen.getByRole('button', { name: /^Pedir / }));

beforeEach(() => {
  authStore.getState().logout();
  vi.stubEnv('VITE_SUPPORT_EMAIL', 'ayuda@ordenfix.com');
});

describe('BajaPage', () => {
  it('asks to stop paying PRO without a session and shows the code', async () => {
    const bodies = accept();
    openBaja();
    await userEvent.click(screen.getByRole('radio', { name: /Dejar de pagar PRO/ }));
    await userEvent.type(screen.getByLabelText('Tu email'), ' ana@taller.test ');
    await send();

    expect(await screen.findByRole('heading', { level: 1, name: 'Recibimos tu pedido' })).toHaveFocus();
    expect(screen.getByText('BAJ-7KQ2-M9XT')).toBeVisible();
    expect(screen.getByText(/ana@taller\.test/)).toBeVisible();
    expect(screen.getByText(/Nunca te vamos a pedir la contraseña/)).toBeVisible();
    expect(bodies).toEqual([{ tipo: 'BAJA_PLAN', email: 'ana@taller.test', sitioWeb: '' }]);
  });

  it('asks to close the account, with an optional comment', async () => {
    const bodies = accept();
    openBaja();
    await userEvent.click(screen.getByRole('radio', { name: /Cerrar la cuenta del taller/ }));
    await userEvent.type(screen.getByLabelText('Tu email'), 'ana@taller.test');
    await userEvent.type(screen.getByLabelText(/Comentario/), 'Cerré el local');
    await send();
    await screen.findByText('BAJ-7KQ2-M9XT');
    expect(bodies).toEqual([{ tipo: 'BAJA_CUENTA', email: 'ana@taller.test', motivo: 'Cerré el local', sitioWeb: '' }]);
  });

  it('says what is missing and sends nothing', async () => {
    const bodies = accept();
    openBaja();
    await send();
    expect(await screen.findByText('Elegí qué querés hacer.')).toBeVisible();
    expect(screen.getByText('Ingresá tu email.')).toBeVisible();
    await userEvent.type(screen.getByLabelText('Tu email'), 'ana@');
    expect(await screen.findByText('Ingresá un email válido.')).toBeVisible();
    expect(bodies).toEqual([]);
  });

  it('arrives from Cuenta with closing chosen and the email of the session', () => {
    authStore.getState().login(token('ROLE_ADMIN'), 'ana@taller.test', true);
    openBaja('/baja?pedido=cuenta');
    expect(screen.getByRole('radio', { name: /Cerrar la cuenta del taller/ })).toBeChecked();
    expect(screen.getByLabelText('Tu email')).toHaveValue('ana@taller.test');
  });

  it('offers cancelling on the spot only to the signed-in owner', () => {
    const anonymous = openBaja();
    expect(screen.queryByRole('link', { name: /Cancelar PRO desde Planes/ })).not.toBeInTheDocument();
    anonymous.unmount();
    authStore.getState().login(token('ROLE_USER'), 'ana@taller.test', true);
    const employee = openBaja();
    expect(screen.queryByRole('link', { name: /Cancelar PRO desde Planes/ })).not.toBeInTheDocument();
    employee.unmount();
    authStore.getState().login(token('ROLE_ADMIN'), 'ana@taller.test', true);
    openBaja();
    expect(screen.getByRole('link', { name: /Cancelar PRO desde Planes/ })).toHaveAttribute('href', '/planes');
  });

  it('sends once while waiting', async () => {
    let calls = 0;
    server.use(http.post(`${API}/solicitudes`, async () => { calls += 1; await delay(60); return HttpResponse.json(received, { status: 201 }); }));
    openBaja('/baja?pedido=cuenta');
    await userEvent.type(screen.getByLabelText('Tu email'), 'ana@taller.test');
    const button = screen.getByRole('button', { name: /^Pedir / });
    await userEvent.dblClick(button);
    await screen.findByText('BAJ-7KQ2-M9XT');
    expect(calls).toBe(1);
  });

  it.each([
    ['the server fails', () => HttpResponse.json({ message: 'NullPointer' }, { status: 500 })],
    ['the network fails', () => HttpResponse.error()],
    ['the answer has no code', () => HttpResponse.json({}, { status: 201 })],
  ])('keeps what was written and offers the mailbox when %s', async (_name, answer) => {
    server.use(http.post(`${API}/solicitudes`, answer));
    openBaja('/baja?pedido=cuenta');
    await userEvent.type(screen.getByLabelText('Tu email'), 'ana@taller.test');
    await send();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos registrar tu pedido.');
    expect(alert).not.toHaveTextContent('NullPointer');
    expect(screen.getByRole('link', { name: 'ayuda@ordenfix.com' })).toHaveAttribute('href', expect.stringContaining('mailto:'));
    expect(screen.getByLabelText('Tu email')).toHaveValue('ana@taller.test');
    await waitFor(() => expect(screen.getByRole('button', { name: /^Pedir / })).toBeEnabled());
  });

  it.each([
    [429, 'Llegaron varios pedidos seguidos desde tu conexión.'],
    [409, 'Ya recibimos varios pedidos con este email.'],
  ])('explains a %s', async (status, message) => {
    server.use(http.post(`${API}/solicitudes`, () => HttpResponse.json({ message: 'x' }, { status })));
    openBaja('/baja?pedido=cuenta');
    await userEvent.type(screen.getByLabelText('Tu email'), 'ana@taller.test');
    await send();
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });
});

describe('ArrepentimientoPage', () => {
  it('asks with the email alone', async () => {
    const bodies = accept();
    renderWithProviders(<ArrepentimientoPage />);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Tu email'), 'ana@taller.test');
    await send();
    expect(await screen.findByText('BAJ-7KQ2-M9XT')).toBeVisible();
    expect(bodies).toEqual([{ tipo: 'ARREPENTIMIENTO', email: 'ana@taller.test', sitioWeb: '' }]);
  });
});
