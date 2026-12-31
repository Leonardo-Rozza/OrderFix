import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { renderWithProviders } from '../test/renderWithProviders';

const toast = vi.hoisted(() => ({ showSuccess: vi.fn(), showError: vi.fn() }));
vi.mock('../utils/toast', async (original) => ({ ...await original<typeof import('../utils/toast')>(), ...toast }));

import { AccountNombreTallerForm } from './AccountNombreTallerForm';

const input = () => screen.getByLabelText('Nombre que ven tus clientes');
const save = () => screen.getByRole('button', { name: 'Guardar nombre del taller' });
const capture = () => {
  const bodies: unknown[] = [];
  server.use(http.patch(`${API}/taller/nombre`, async ({ request }) => { bodies.push(await request.json()); return HttpResponse.json({}); }));
  return bodies;
};

describe('AccountNombreTallerForm', () => {
  beforeEach(() => { toast.showSuccess.mockClear(); toast.showError.mockClear(); });

  it('says where the name appears and why saving is not possible until it changes', async () => {
    const user = userEvent.setup();
    const bodies = capture();
    renderWithProviders(<AccountNombreTallerForm nombre="Taller del Centro" />);
    expect(input()).toHaveValue('Taller del Centro');
    expect(screen.getByText(/los links que ya mandaste muestran el nombre nuevo/)).toBeVisible();
    expect(save()).toHaveAccessibleDescription('Cambiá el nombre para poder guardarlo.');
    await user.click(save());
    expect(screen.getByRole('status')).toHaveTextContent('Cambiá el nombre para poder guardarlo.');
    // Enter y espacios de más tampoco cuentan como un cambio.
    await user.type(input(), '  {Enter}');
    expect(screen.getByRole('status')).toHaveTextContent('Cambiá el nombre para poder guardarlo.');
    expect(bodies).toEqual([]);
  });

  it('saves the name without extra spaces', async () => {
    const user = userEvent.setup();
    const bodies = capture();
    renderWithProviders(<AccountNombreTallerForm nombre="Taller del Centro" />);
    await user.clear(input());
    await user.type(input(), '  Ñandú   & Cía. {Enter}');
    await waitFor(() => expect(toast.showSuccess).toHaveBeenCalledWith('Guardamos el nombre del taller'));
    expect(bodies).toEqual([{ nombre: 'Ñandú & Cía.' }]);
  });

  it('says that emojis do not go in the name', async () => {
    const user = userEvent.setup();
    const bodies = capture();
    renderWithProviders(<AccountNombreTallerForm nombre="Taller del Centro" />);
    await user.type(input(), ' 📱{Enter}');
    expect(await screen.findByText('Acá va solo texto: sacá los emojis.')).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('explains an empty or too long name before sending', async () => {
    const user = userEvent.setup();
    const bodies = capture();
    renderWithProviders(<AccountNombreTallerForm nombre="Taller del Centro" />);
    await user.clear(input());
    await user.click(save());
    expect(await screen.findByText('El nombre del taller es requerido')).toBeVisible();
    await user.click(input());
    await user.paste('x'.repeat(121));
    await user.click(save());
    expect(await screen.findByText('Máximo 120 caracteres')).toBeVisible();
    expect(bodies).toEqual([]);
  });

  it('keeps what was typed when the server fails', async () => {
    const user = userEvent.setup();
    server.use(http.patch(`${API}/taller/nombre`, () => HttpResponse.json({}, { status: 500 })));
    renderWithProviders(<AccountNombreTallerForm nombre="Taller del Centro" />);
    await user.clear(input());
    await user.type(input(), 'Taller Nuevo');
    await user.click(save());
    await waitFor(() => expect(toast.showError).toHaveBeenCalled());
    expect(input()).toHaveValue('Taller Nuevo');
  });
});
