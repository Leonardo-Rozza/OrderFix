import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { renderWithProviders } from '../test/renderWithProviders';

const toast = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
vi.mock('../utils/toast', async (original) => ({ ...await original<typeof import('../utils/toast')>(), ...toast }));

import { AccountTelefonoTallerForm } from './AccountTelefonoTallerForm';

describe('AccountTelefonoTallerForm', () => {
  beforeEach(() => { toast.showSuccess.mockClear(); toast.showError.mockClear(); });

  it('explains why the phone matters and why saving is not possible until it changes', async () => {
    const user = userEvent.setup();
    let called = false;
    server.use(http.patch(`${API}/taller/telefono`, () => { called = true; return HttpResponse.json({}); }));
    renderWithProviders(<AccountTelefonoTallerForm telefono="11 5555-0000" />);
    expect(screen.getByLabelText('Teléfono')).toHaveValue('11 5555-0000');
    expect(screen.getByText('Tus clientes lo usan para escribirte por WhatsApp o llamarte desde el link de seguimiento.')).toBeVisible();
    const save = screen.getByRole('button', { name: 'Guardar teléfono' });
    expect(save).toHaveAccessibleDescription('Cambiá el teléfono para poder guardarlo.');
    await user.click(save);
    expect(screen.getByRole('status')).toHaveTextContent('Cambiá el teléfono para poder guardarlo.');
    expect(called).toBe(false);
  });

  it('previews the number WhatsApp will use while typing', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AccountTelefonoTallerForm telefono="11 5555-0000" />);
    expect(screen.getByText('Para WhatsApp se va a usar +54 9 1155550000')).toBeVisible();
    const input = screen.getByLabelText('Teléfono');
    await user.clear(input);
    await user.type(input, '5555-0000');
    expect(screen.getByText('Agregá la característica (por ejemplo 11) para que funcione WhatsApp.')).toBeVisible();
  });

  it('saves the trimmed phone', async () => {
    const user = userEvent.setup();
    let body: unknown;
    server.use(http.patch(`${API}/taller/telefono`, async ({ request }) => { body = await request.json(); return HttpResponse.json({}); }));
    renderWithProviders(<AccountTelefonoTallerForm telefono={null} />);
    await user.type(screen.getByLabelText('Teléfono'), '  +54 9 11 5555-1234 ');
    await user.click(screen.getByRole('button', { name: 'Guardar teléfono' }));
    await waitFor(() => expect(toast.showSuccess).toHaveBeenCalledWith('Guardamos el teléfono del taller'));
    expect(body).toEqual({ telefono: '+54 9 11 5555-1234' });
  });

  it('validates a blank, malformed or too long phone before sending', async () => {
    const user = userEvent.setup();
    let called = false;
    server.use(http.patch(`${API}/taller/telefono`, () => { called = true; return HttpResponse.json({}); }));
    renderWithProviders(<AccountTelefonoTallerForm telefono="11 5555-0000" />);
    const input = screen.getByLabelText('Teléfono');
    await user.clear(input);
    await user.click(screen.getByRole('button', { name: 'Guardar teléfono' }));
    expect(await screen.findByText('El teléfono es requerido')).toBeInTheDocument();
    await user.type(input, 'casa 123');
    expect(input).toHaveValue('123');
    await user.click(screen.getByRole('button', { name: 'Guardar teléfono' }));
    expect(await screen.findByText('Ingresá un teléfono válido, por ejemplo 11 5555-0000')).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, '1'.repeat(21));
    await user.click(screen.getByRole('button', { name: 'Guardar teléfono' }));
    expect(await screen.findByText('Máximo 20')).toBeInTheDocument();
    expect(called).toBe(false);
  });
});
