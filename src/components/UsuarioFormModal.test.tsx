import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { UsuarioFormModal } from './UsuarioFormModal';
import { renderWithProviders } from '../test/renderWithProviders';

const fillAndSubmit = async (user: ReturnType<typeof userEvent.setup>, name = 'juan', email = 'juan@taller.com') => {
  await user.type(screen.getByLabelText(/nombre/i), name);
  await user.type(screen.getByLabelText(/email/i), email);
  await user.click(screen.getByRole('button', { name: /enviar invitación/i }));
};

describe('UsuarioFormModal', () => {
  it('invita únicamente por nombre y email: no pide ni envía contraseña ni rol', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let body: Record<string, unknown> | undefined;

    server.use(
      http.post(`${API}/usuarios`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 5, role: 'USER', active: true, emailVerificado: false, ...body }, { status: 201 });
      })
    );

    renderWithProviders(<UsuarioFormModal isOpen onClose={onClose} />);

    expect(screen.queryByLabelText(/contraseña/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /rol/i })).not.toBeInTheDocument();
    expect(screen.getByText('Le mandamos un email con un link para que cree su contraseña y entre.')).toBeInTheDocument();

    await fillAndSubmit(user);

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toEqual({ username: 'juan', email: 'juan@taller.com' });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(screen.queryByRole('dialog', { name: '¿Descartar los cambios?' })).not.toBeInTheDocument();
  });

  it('valida el email antes de enviar', async () => {
    const user = userEvent.setup();
    renderWithProviders(<UsuarioFormModal isOpen onClose={vi.fn()} />);
    await fillAndSubmit(user, 'x', 'no-es-un-email');
    expect(await screen.findByText('Email inválido')).toBeInTheDocument();
  });

  it('congela todos los campos mientras el envío está pendiente', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let release!: () => void;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    server.use(
      http.post(`${API}/usuarios`, async ({ request }) => {
        const body = await request.json() as Record<string, unknown>;
        await pending;
        return HttpResponse.json({ id: 6, ...body }, { status: 201 });
      }),
    );
    renderWithProviders(<UsuarioFormModal isOpen onClose={onClose} />);

    const username = screen.getByLabelText(/nombre/i);
    await fillAndSubmit(user);

    const fieldset = document.querySelector<HTMLFieldSetElement>('#usuario-form fieldset');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Enviando…' })).toBeDisabled());
    expect(fieldset).toBeDisabled();
    expect(fieldset).toHaveAttribute('aria-busy', 'true');
    expect(username).toBeDisabled();

    release();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('pide confirmar el descarte si hay algo escrito y conserva el valor al continuar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<UsuarioFormModal isOpen onClose={onClose} />);

    const email = screen.getByLabelText(/email/i);
    await user.type(email, 'a@b.com');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('dialog', { name: '¿Descartar los cambios?' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(email).toHaveValue('a@b.com');
  });

  it('borra los campos al aceptar el descarte antes del cierre externo', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<UsuarioFormModal isOpen onClose={onClose} />);

    const username = screen.getByLabelText(/nombre/i);
    await user.type(username, 'juan');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(screen.getByRole('button', { name: 'Descartar cambios' }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(username).toHaveValue('');
  });

  it('cierra sin confirmación cuando permanece en el baseline', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<UsuarioFormModal isOpen onClose={onClose} />);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: '¿Descartar los cambios?' })).not.toBeInTheDocument();
  });

  it('conserva los datos y la protección si falla el envío', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    server.use(
      http.post(`${API}/usuarios`, () => (
        HttpResponse.json({ message: 'Error temporal' }, { status: 500 })
      )),
    );
    renderWithProviders(<UsuarioFormModal isOpen onClose={onClose} />);

    await fillAndSubmit(user);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Enviar invitación' })).toBeEnabled());

    expect(screen.getByLabelText(/email/i)).toHaveValue('juan@taller.com');
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('dialog', { name: '¿Descartar los cambios?' })).toBeInTheDocument();
  });

  it('asks for the person\'s name, not a "usuario"', () => {
    renderWithProviders(<UsuarioFormModal isOpen onClose={vi.fn()} />);
    expect(screen.getByLabelText(/nombre/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^usuario/i)).not.toBeInTheDocument();
  });

  it('shows EMAIL_EN_USO next to the email field', async () => {
    const user = userEvent.setup();
    server.use(http.post(`${API}/usuarios`, () => HttpResponse.json({ code: 'EMAIL_EN_USO', message: 'x' }, { status: 409 })));
    renderWithProviders(<UsuarioFormModal isOpen onClose={vi.fn()} />);
    await fillAndSubmit(user);
    const message = await screen.findByText('Ya existe una cuenta con ese email. Usá otro.');
    expect(screen.getByLabelText(/email/i)).toHaveAttribute('aria-invalid', 'true');
    expect(message).toBeInTheDocument();
  });
});
