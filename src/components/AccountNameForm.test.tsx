import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { renderWithProviders } from '../test/renderWithProviders';

const toast = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
vi.mock('../utils/toast', async (original) => ({ ...await original<typeof import('../utils/toast')>(), ...toast }));

import { AccountNameForm } from './AccountNameForm';

describe('AccountNameForm', () => {
  beforeEach(() => { toast.showSuccess.mockClear(); toast.showError.mockClear(); });

  it('shows the current name and explains why saving is not possible until it changes', async () => {
    const user = userEvent.setup();
    let called = false;
    server.use(http.patch(`${API}/perfil`, () => { called = true; return HttpResponse.json({}); }));
    renderWithProviders(<AccountNameForm username="Ana Técnica" />);
    expect(screen.getByLabelText('Nombre')).toHaveValue('Ana Técnica');
    const save = screen.getByRole('button', { name: 'Guardar nombre' });
    expect(save).toHaveAccessibleDescription('Cambiá el nombre para poder guardarlo.');
    await user.click(save);
    expect(screen.getByRole('status')).toHaveTextContent('Cambiá el nombre para poder guardarlo.');
    expect(called).toBe(false);
  });

  it('saves the trimmed name', async () => {
    const user = userEvent.setup();
    let body: unknown;
    server.use(http.patch(`${API}/perfil`, async ({ request }) => { body = await request.json(); return HttpResponse.json({}); }));
    renderWithProviders(<AccountNameForm username="Ana" />);
    await user.clear(screen.getByLabelText('Nombre'));
    await user.type(screen.getByLabelText('Nombre'), '  Ana Nueva  ');
    await user.click(screen.getByRole('button', { name: 'Guardar nombre' }));
    await waitFor(() => expect(toast.showSuccess).toHaveBeenCalledWith('Guardamos tu nombre'));
    expect(body).toEqual({ username: 'Ana Nueva' });
  });

  it('validates a blank name and more than 50 characters before sending', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AccountNameForm username="Ana" />);
    await user.clear(screen.getByLabelText('Nombre'));
    await user.type(screen.getByLabelText('Nombre'), '   ');
    await user.click(screen.getByRole('button', { name: 'Guardar nombre' }));
    expect(await screen.findByText('El nombre es requerido')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Nombre'));
    await user.type(screen.getByLabelText('Nombre'), 'x'.repeat(51));
    await user.click(screen.getByRole('button', { name: 'Guardar nombre' }));
    expect(await screen.findByText('Máximo 50 caracteres')).toBeInTheDocument();
  });
});
