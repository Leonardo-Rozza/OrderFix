import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { UsuarioFormModal } from './UsuarioFormModal';
import { renderWithProviders } from '../test/renderWithProviders';

describe('UsuarioFormModal', () => {
  it('crea únicamente empleados USER y no ofrece promoverlos a ADMIN', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let body: Record<string, unknown> | undefined;

    server.use(
      http.post(`${API}/usuarios`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 5, ...body }, { status: 201 });
      })
    );

    renderWithProviders(<UsuarioFormModal isOpen onClose={onClose} />);

    expect(screen.queryByRole('combobox', { name: /rol/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/administrador \(admin\)/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/nombre/i), 'juan');
    await user.type(screen.getByLabelText(/email/i), 'juan@taller.com');
    await user.type(screen.getByLabelText(/contraseña/i, { selector: 'input' }), 'secreto1');
    await user.click(screen.getByRole('button', { name: /crear empleado/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({ username: 'juan', email: 'juan@taller.com', password: 'secreto1', role: 'USER' });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(screen.getByLabelText(/contraseña/i, { selector: 'input' })).toHaveValue('');
    expect(screen.queryByRole('dialog', { name: '¿Descartar los cambios?' })).not.toBeInTheDocument();
  });

  it('valida contraseña mínima', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<UsuarioFormModal isOpen onClose={onClose} />);
    await user.type(screen.getByLabelText(/nombre/i), 'x');
    await user.type(screen.getByLabelText(/email/i), 'x@x.com');
    await user.type(screen.getByLabelText(/contraseña/i, { selector: 'input' }), '123');
    await user.click(screen.getByRole('button', { name: /crear empleado/i }));
    expect(await screen.findByText(/mínimo 6/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('dialog', { name: '¿Descartar los cambios?' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('congela todos los campos mientras la creación está pendiente', async () => {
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
    await user.type(username, 'juan');
    await user.type(screen.getByLabelText(/email/i), 'juan@taller.com');
    await user.type(screen.getByLabelText(/contraseña/i, { selector: 'input' }), 'secreto1');
    await user.click(screen.getByRole('button', { name: /crear empleado/i }));

    const fieldset = document.querySelector<HTMLFieldSetElement>('#usuario-form fieldset');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Creando…' })).toBeDisabled());
    expect(fieldset).toBeDisabled();
    expect(fieldset).toHaveAttribute('aria-busy', 'true');
    expect(username).toBeDisabled();
    await user.type(username, '-no-debe-entrar');
    expect(username).toHaveValue('juan');

    release();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  it('protege la contraseña sin exponerla y conserva el valor al continuar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<UsuarioFormModal isOpen onClose={onClose} />);

    const password = screen.getByLabelText(/contraseña/i, { selector: 'input' });
    await user.type(password, 'secreto-super-privado');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    const dialog = screen.getByRole('dialog', { name: '¿Descartar los cambios?' });
    expect(dialog).not.toHaveTextContent('secreto-super-privado');
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(password).toHaveValue('secreto-super-privado');
  });

  it('borra los campos sensibles al aceptar el descarte antes del cierre externo', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<UsuarioFormModal isOpen onClose={onClose} />);

    const username = screen.getByLabelText(/nombre/i);
    const password = screen.getByLabelText(/contraseña/i, { selector: 'input' });
    await user.type(username, 'juan');
    await user.type(password, 'secreto-super-privado');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    const dialog = screen.getByRole('dialog', { name: '¿Descartar los cambios?' });
    expect(dialog).not.toHaveTextContent('secreto-super-privado');
    await user.click(screen.getByRole('button', { name: 'Descartar cambios' }));

    expect(onClose).toHaveBeenCalledOnce();
    expect(username).toHaveValue('');
    expect(password).toHaveValue('');
    expect(screen.queryByText('secreto-super-privado')).not.toBeInTheDocument();
  });

  it('cierra sin confirmación cuando permanece en el baseline', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<UsuarioFormModal isOpen onClose={onClose} />);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: '¿Descartar los cambios?' })).not.toBeInTheDocument();
  });

  it('conserva credenciales y protección si falla la creación', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    server.use(
      http.post(`${API}/usuarios`, () => (
        HttpResponse.json({ message: 'Error temporal' }, { status: 500 })
      )),
    );
    renderWithProviders(<UsuarioFormModal isOpen onClose={onClose} />);

    await user.type(screen.getByLabelText(/nombre/i), 'juan');
    await user.type(screen.getByLabelText(/email/i), 'juan@taller.com');
    const password = screen.getByLabelText(/contraseña/i, { selector: 'input' });
    await user.type(password, 'secreto1');
    await user.click(screen.getByRole('button', { name: /crear empleado/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crear empleado' })).toBeEnabled());

    expect(password).toHaveValue('secreto1');
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('dialog', { name: '¿Descartar los cambios?' })).toBeInTheDocument();
  });

  it('asks for the person\'s name, not a "usuario"', () => {
    renderWithProviders(<UsuarioFormModal isOpen onClose={vi.fn()} />);
    expect(screen.getByLabelText(/nombre/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^usuario/i)).not.toBeInTheDocument();
  });

  it('rejects a password over 72 bytes even if it has fewer than 72 characters', async () => {
    const user = userEvent.setup();
    renderWithProviders(<UsuarioFormModal isOpen onClose={vi.fn()} />);
    await user.type(screen.getByLabelText(/nombre/i), 'x');
    await user.type(screen.getByLabelText(/email/i), 'x@x.com');
    await user.type(screen.getByLabelText(/contraseña/i, { selector: 'input' }), 'ñ'.repeat(40));
    await user.click(screen.getByRole('button', { name: /crear empleado/i }));
    expect(await screen.findByText('Usá hasta 72 caracteres sin acentos ni emojis.')).toBeInTheDocument();
  });

  it('accepts a password of exactly 72 bytes', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    server.use(http.post(`${API}/usuarios`, async ({ request }) => {
      body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ id: 9, ...body }, { status: 201 });
    }));
    renderWithProviders(<UsuarioFormModal isOpen onClose={vi.fn()} />);
    await user.type(screen.getByLabelText(/nombre/i), 'x');
    await user.type(screen.getByLabelText(/email/i), 'x@x.com');
    await user.type(screen.getByLabelText(/contraseña/i, { selector: 'input' }), 'a'.repeat(72));
    await user.click(screen.getByRole('button', { name: /crear empleado/i }));
    await waitFor(() => expect(body).toBeDefined());
  });

  it('shows EMAIL_EN_USO next to the email field', async () => {
    const user = userEvent.setup();
    server.use(http.post(`${API}/usuarios`, () => HttpResponse.json({ code: 'EMAIL_EN_USO', message: 'x' }, { status: 409 })));
    renderWithProviders(<UsuarioFormModal isOpen onClose={vi.fn()} />);
    await user.type(screen.getByLabelText(/nombre/i), 'juan');
    await user.type(screen.getByLabelText(/email/i), 'juan@taller.com');
    await user.type(screen.getByLabelText(/contraseña/i, { selector: 'input' }), 'secreto1');
    await user.click(screen.getByRole('button', { name: /crear empleado/i }));
    const message = await screen.findByText('Ya existe una cuenta con ese email. Usá otro.');
    expect(screen.getByLabelText(/email/i)).toHaveAttribute('aria-invalid', 'true');
    expect(message).toBeInTheDocument();
  });

  it('shows PASSWORD_DEMASIADO_LARGA next to the password field', async () => {
    const user = userEvent.setup();
    server.use(http.post(`${API}/usuarios`, () => HttpResponse.json({ code: 'PASSWORD_DEMASIADO_LARGA', message: 'x' }, { status: 400 })));
    renderWithProviders(<UsuarioFormModal isOpen onClose={vi.fn()} />);
    await user.type(screen.getByLabelText(/nombre/i), 'juan');
    await user.type(screen.getByLabelText(/email/i), 'juan@taller.com');
    await user.type(screen.getByLabelText(/contraseña/i, { selector: 'input' }), 'secreto1');
    await user.click(screen.getByRole('button', { name: /crear empleado/i }));
    expect(await screen.findByText('La contraseña es demasiado larga. Usá hasta 72 caracteres sin acentos ni emojis.')).toBeInTheDocument();
  });
});
