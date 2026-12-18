import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { UsuarioEditModal } from './UsuarioEditModal';
import { renderWithProviders } from '../test/renderWithProviders';
import type { Usuario } from '../types';

const pendiente: Usuario = { id: 2, username: 'Juan', email: 'juan@taller.com', role: 'USER', active: true, emailVerificado: false };
const verificado: Usuario = { ...pendiente, emailVerificado: true };

describe('UsuarioEditModal', () => {
  it('lets the ADMIN fix the name and the email of a pending employee, and says the invitation is resent', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let body: Record<string, unknown> | undefined;
    server.use(http.patch(`${API}/usuarios/2`, async ({ request }) => {
      body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ ...pendiente, ...body });
    }));
    renderWithProviders(<UsuarioEditModal usuario={pendiente} onClose={onClose} />);

    expect(screen.getByLabelText(/email/i)).toBeEnabled();
    expect(screen.getByText('Si corregís el email, le mandamos la invitación de nuevo.')).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/nombre/i));
    await user.type(screen.getByLabelText(/nombre/i), 'Juan Pérez');
    await user.clear(screen.getByLabelText(/email/i));
    await user.type(screen.getByLabelText(/email/i), 'jperez@taller.com');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(body).toEqual({ username: 'Juan Pérez', email: 'jperez@taller.com' });
  });

  it('sends only what changed', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    server.use(http.patch(`${API}/usuarios/2`, async ({ request }) => {
      body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ ...pendiente, ...body });
    }));
    renderWithProviders(<UsuarioEditModal usuario={pendiente} onClose={vi.fn()} />);
    await user.type(screen.getByLabelText(/nombre/i), ' Pérez');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(body).toBeDefined());
    expect(body).toEqual({ username: 'Juan Pérez' });
  });

  it('shows the email read-only with the reason when the employee already confirmed it', () => {
    renderWithProviders(<UsuarioEditModal usuario={verificado} onClose={vi.fn()} />);
    const email = screen.getByLabelText(/email/i);
    expect(email).toHaveAttribute('readonly');
    expect(email).toHaveAccessibleDescription('Ya confirmó su email');
    expect(email).toHaveValue('juan@taller.com');
    expect(screen.getByText('Ya confirmó su email')).toBeInTheDocument();
    expect(screen.getByLabelText(/nombre/i)).toBeEnabled();
  });

  it('validates the name: required and at most 50', async () => {
    const user = userEvent.setup();
    renderWithProviders(<UsuarioEditModal usuario={pendiente} onClose={vi.fn()} />);
    await user.clear(screen.getByLabelText(/nombre/i));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('El nombre es requerido')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/nombre/i), 'x'.repeat(51));
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Máximo 50')).toBeInTheDocument();
  });

  it('closes without a request when nothing changed', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let called = false;
    server.use(http.patch(`${API}/usuarios/2`, () => { called = true; return HttpResponse.json(pendiente); }));
    renderWithProviders(<UsuarioEditModal usuario={pendiente} onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(onClose).toHaveBeenCalled();
    expect(called).toBe(false);
  });

  it.each([
    ['EMAIL_EN_USO', 'Ya existe una cuenta con ese email. Usá otro.'],
    ['EMAIL_NO_EDITABLE', 'Este empleado ya confirmó su email y no se puede cambiar.'],
  ])('shows %s next to the email', async (code, message) => {
    const user = userEvent.setup();
    server.use(http.patch(`${API}/usuarios/2`, () => HttpResponse.json({ code, message: 'x' }, { status: 409 })));
    renderWithProviders(<UsuarioEditModal usuario={pendiente} onClose={vi.fn()} />);
    await user.clear(screen.getByLabelText(/email/i));
    await user.type(screen.getByLabelText(/email/i), 'otro@taller.com');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText(/email/i)).toHaveAttribute('aria-invalid', 'true');
  });
});
