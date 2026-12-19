import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { ArticuloFormModal } from './ArticuloFormModal';
import { renderWithProviders } from '../test/renderWithProviders';
import { authStore } from '../store/auth.store';
import type { Articulo } from '../types';

const entrarComo = (role: 'ROLE_ADMIN' | 'ROLE_USER') => {
  const claims = { sid: 'test-session', auth_time: 1, iat: 1, sub: 'owner@synthetic.invalid', tallerId: 1, role, exp: Math.floor(Date.now() / 1000) + 3600 };
  act(() => { authStore.getState().login(`header.${btoa(JSON.stringify(claims))}.signature`, claims.sub); });
};

beforeEach(() => entrarComo('ROLE_ADMIN'));

describe('ArticuloFormModal', () => {
  it('cierra limpio sin confirmar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<ArticuloFormModal isOpen onClose={onClose} editing={null} />);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('toma el stock oculto como baseline al editar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(
      <ArticuloFormModal
        isOpen
        onClose={onClose}
        editing={{
          id: 4,
          nombre: 'Pantalla A52',
          descripcion: null,
          sku: 'PANT-A52',
          precio: 15000,
          costo: null,
          stock: 42,
          stockMinimo: 3,
          activo: true,
          stockBajo: false,
        }}
      />,
    );

    expect(screen.queryByLabelText(/stock inicial/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: '¿Descartar los cambios?' })).not.toBeInTheDocument();
  });

  it('crea desde las acciones externas y recorta el nombre obligatorio', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let body: Record<string, unknown> | undefined;
    server.use(
      http.post(`${API}/inventario`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 4, ...body }, { status: 201 });
      }),
    );

    renderWithProviders(<ArticuloFormModal isOpen onClose={onClose} editing={null} />);

    const submit = screen.getByRole('button', { name: /crear artículo/i });
    expect(submit).toHaveAttribute('form', 'articulo-form');
    expect(document.getElementById('articulo-form')).toBeInstanceOf(HTMLFormElement);

    await user.type(screen.getByLabelText(/^nombre/i), '  Pantalla A52  ');
    await user.type(screen.getByLabelText(/precio venta/i), '15000');
    await user.click(submit);

    await waitFor(() => expect(body).toMatchObject({ nombre: 'Pantalla A52', precio: 15000 }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(screen.queryByRole('dialog', { name: '¿Descartar los cambios?' })).not.toBeInTheDocument();
  });

  it('no acepta un nombre compuesto sólo por espacios', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<ArticuloFormModal isOpen onClose={onClose} editing={null} />);

    await user.type(screen.getByLabelText(/^nombre/i), '   ');
    await user.type(screen.getByLabelText(/precio venta/i), '1');
    await user.click(screen.getByRole('button', { name: /crear artículo/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/el nombre es requerido/i);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('dialog', { name: '¿Descartar los cambios?' })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('conserva el borrador al seguir editando y deja de proteger al volver al baseline', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<ArticuloFormModal isOpen onClose={onClose} editing={null} />);

    const nombre = screen.getByLabelText(/^nombre/i);
    await user.type(nombre, 'Pantalla A52');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByRole('dialog', { name: '¿Descartar los cambios?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(nombre).toHaveValue('Pantalla A52');

    await user.clear(nombre);
    await waitFor(() => expect(nombre).toHaveValue(''));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: '¿Descartar los cambios?' })).not.toBeInTheDocument();
  });

  it('deja de proteger al deshacer antes de intentar cerrar', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<ArticuloFormModal isOpen onClose={onClose} editing={null} />);

    const nombre = screen.getByLabelText(/^nombre/i);
    await user.type(nombre, 'Pantalla A52');
    await user.clear(nombre);
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('descarta los cambios sólo después de confirmarlos', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderWithProviders(<ArticuloFormModal isOpen onClose={onClose} editing={null} />);

    await user.type(screen.getByLabelText(/^nombre/i), 'Pantalla A52');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Descartar cambios' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('conserva el borrador y la protección si falla el guardado', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    server.use(
      http.post(`${API}/inventario`, () => (
        HttpResponse.json({ message: 'Error temporal' }, { status: 500 })
      )),
    );
    renderWithProviders(<ArticuloFormModal isOpen onClose={onClose} editing={null} />);

    const nombre = screen.getByLabelText(/^nombre/i);
    await user.type(nombre, 'Pantalla A52');
    await user.type(screen.getByLabelText(/precio venta/i), '15000');
    await user.click(screen.getByRole('button', { name: /crear artículo/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crear artículo' })).toBeEnabled());

    expect(nombre).toHaveValue('Pantalla A52');
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('dialog', { name: '¿Descartar los cambios?' })).toBeInTheDocument();
  });

  it('explica el stock mínimo antes de que el usuario lo toque', () => {
    renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);

    const campo = screen.getByLabelText(/stock mínimo/i);
    expect(campo).toHaveAccessibleDescription(
      'Te avisamos cuando el stock llegue a este número. Dejalo en 0 para no recibir avisos.',
    );
    expect(screen.getByText(/dejalo en 0 para no recibir avisos/i)).toBeVisible();
  });

  it('vaciar el stock mínimo al editar guarda 0 y no conserva el valor viejo', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    server.use(
      http.put(`${API}/inventario/4`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 4, ...body });
      }),
    );
    renderWithProviders(
      <ArticuloFormModal
        isOpen
        onClose={vi.fn()}
        editing={{
          id: 4, nombre: 'Pantalla A52', descripcion: null, sku: null, precio: 15000, costo: null,
          stock: 42, stockMinimo: 3, activo: true, stockBajo: false,
        }}
      />,
    );

    await user.clear(screen.getByLabelText(/stock mínimo/i));
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    await waitFor(() => expect(body).toMatchObject({ nombre: 'Pantalla A52', stockMinimo: 0 }));
  });

  it('marca el nombre de más de 120 caracteres y no envía', async () => {
    const user = userEvent.setup();
    let pedidos = 0;
    server.use(http.post(`${API}/inventario`, () => { pedidos += 1; return HttpResponse.json({ id: 1 }, { status: 201 }); }));
    renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);

    await user.click(screen.getByLabelText(/^nombre/i));
    await user.paste('a'.repeat(121));
    await user.type(screen.getByLabelText(/precio venta/i), '10');
    await user.click(screen.getByRole('button', { name: /crear artículo/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Máximo 120 caracteres');
    expect(pedidos).toBe(0);
  });

  it('marca descripción de más de 255 y SKU de más de 60', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);

    await user.type(screen.getByLabelText(/^nombre/i), 'Pantalla');
    await user.type(screen.getByLabelText(/precio venta/i), '10');
    await user.click(screen.getByLabelText(/descripción/i));
    await user.paste('d'.repeat(256));
    await user.click(screen.getByLabelText(/sku/i));
    await user.paste('s'.repeat(61));
    await user.click(screen.getByRole('button', { name: /crear artículo/i }));

    const alertas = await screen.findAllByRole('alert');
    expect(alertas.map((a) => a.textContent)).toEqual(expect.arrayContaining(['Máximo 255 caracteres', 'Máximo 60 caracteres']));
  });

  it('rechaza un stock inicial con decimales', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);

    await user.type(screen.getByLabelText(/^nombre/i), 'Pantalla');
    await user.type(screen.getByLabelText(/precio venta/i), '10');
    await user.type(screen.getByLabelText(/stock inicial/i), '1.5');
    await user.click(screen.getByRole('button', { name: /crear artículo/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tiene que ser un número entero');
  });

  it('muestra bajo su campo lo que el servidor marcó y deja el formulario abierto', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    server.use(
      http.post(`${API}/inventario`, () => HttpResponse.json(
        { code: 'VALIDACION_FALLIDA', message: 'x', details: { campos: { sku: 'El SKU no es válido', nombre: 'Nombre inválido' } } },
        { status: 400 },
      )),
    );
    renderWithProviders(<ArticuloFormModal isOpen onClose={onClose} editing={null} />);

    await user.type(screen.getByLabelText(/^nombre/i), 'Pantalla');
    await user.type(screen.getByLabelText(/precio venta/i), '10');
    await user.click(screen.getByRole('button', { name: /crear artículo/i }));

    expect(await screen.findByText('El SKU no es válido')).toBeVisible();
    expect(screen.getByText('Nombre inválido')).toBeVisible();
    expect(screen.getByLabelText(/sku/i)).toHaveAttribute('aria-invalid', 'true');
    expect(onClose).not.toHaveBeenCalled();
  });

  describe('costo', () => {
    const articulo: Articulo = {
      id: 4, nombre: 'Pantalla A52', descripcion: null, sku: null, precio: 15000, costo: 1234.5,
      stock: 42, stockMinimo: 3, activo: true, stockBajo: false,
    };
    const capturarPut = () => {
      const state: { body?: Record<string, unknown> } = {};
      server.use(http.put(`${API}/inventario/4`, async ({ request }) => {
        state.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(articulo);
      }));
      return state;
    };

    it('un administrador lo ve con centavos y lo conserva al cambiar otra cosa', async () => {
      const user = userEvent.setup();
      const state = capturarPut();
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={articulo} />);

      const costo = screen.getByLabelText('Costo');
      expect(costo).toHaveValue('1.234,5');
      expect(costo).toHaveAccessibleDescription('Solo lo ven los administradores.');
      await user.type(costo, '6');
      await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
      await waitFor(() => expect(state.body).toMatchObject({ costo: 1234.56 }));
    });

    it('un empleado no lo ve ni lo manda', async () => {
      entrarComo('ROLE_USER');
      const user = userEvent.setup();
      const state = capturarPut();
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={{ ...articulo, costo: null }} />);

      expect(screen.queryByLabelText('Costo')).not.toBeInTheDocument();
      expect(screen.queryByText(/administradores/)).not.toBeInTheDocument();
      await user.type(screen.getByLabelText(/Nombre/), ' 5G');
      await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
      await waitFor(() => expect(state.body).toMatchObject({ nombre: 'Pantalla A52 5G' }));
      expect(state.body).not.toHaveProperty('costo');
    });
  });
});
