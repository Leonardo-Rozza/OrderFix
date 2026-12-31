import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { ArticuloFormModal } from './ArticuloFormModal';
import { renderWithProviders } from '../test/renderWithProviders';
import type { Articulo } from '../types';
import { entrarComo } from '../test/entrarComo';
import { CONFIG_OFICIAL, SIN_DOLAR, SIN_RECARGO, mockPreciosConfig } from '../test/preciosFixtures';

const sinNbsp = (texto: string | null) => (texto ?? '').replace(/\u00a0/g, ' ');

beforeEach(() => {
  entrarComo('ROLE_ADMIN');
  mockPreciosConfig();
});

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

  it('la categoría se elige de las que ya usa el taller, y vaciarla la quita', async () => {
    const user = userEvent.setup();
    const cuerpos: Record<string, unknown>[] = [];
    server.use(
      http.get(`${API}/inventario/categorias`, () => HttpResponse.json([{ nombre: 'Baterías', articulos: 3 }, { nombre: 'Fundas', articulos: 9 }])),
      http.put(`${API}/inventario/4`, async ({ request }) => {
        cuerpos.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({ id: 4 });
      }),
    );
    const editing: Articulo = {
      id: 4, nombre: 'Batería A10', descripcion: null, sku: null, categoria: 'Fundas', precio: 15000, costo: null,
      stock: 42, stockMinimo: 3, activo: true, stockBajo: false,
    };
    const { unmount } = renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={editing} />);
    const campo = screen.getByLabelText('Categoría');
    expect(campo).toHaveValue('Fundas');
    await user.clear(campo);
    await user.type(campo, 'bater');
    await user.click(await screen.findByRole('button', { name: 'Baterías' }));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(cuerpos[0]).toMatchObject({ categoria: 'Baterías' }));
    unmount();

    renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={editing} />);
    await user.clear(screen.getByLabelText('Categoría'));
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(cuerpos[1]).toMatchObject({ categoria: null }));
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

  it('un artículo nuevo arranca con los números vacíos', () => {
    renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);
    expect(screen.getByLabelText(/stock inicial/i)).toHaveValue('');
    expect(screen.getByLabelText(/stock mínimo/i)).toHaveValue('');
  });

  it('el stock inicial no toma decimales ni pasa de un millón', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);

    await user.type(screen.getByLabelText(/^nombre/i), 'Pantalla');
    await user.type(screen.getByLabelText(/precio venta/i), '10');
    const stock = screen.getByLabelText(/stock inicial/i);
    await user.type(stock, '1,5');
    expect(stock).toHaveValue('1');
    await user.clear(stock);
    await user.type(stock, '1000001');
    await user.click(screen.getByRole('button', { name: /crear artículo/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Máximo 1.000.000');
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
      expect(screen.queryByLabelText(/Precio venta/)).not.toBeInTheDocument();
      expect(screen.getByText('Solo el titular del taller puede cambiarlo.')).toBeVisible();
      await user.type(screen.getByLabelText(/Nombre/), ' 5G');
      await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
      await waitFor(() => expect(state.body).toMatchObject({ nombre: 'Pantalla A52 5G', precio: articulo.precio }));
      expect(state.body).not.toHaveProperty('costo');
    });
  });
  describe('costo en dólares', () => {
    const capturarPost = () => {
      const state: { body?: Record<string, unknown> } = {};
      server.use(http.post(`${API}/inventario`, async ({ request }) => {
        state.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 9, ...state.body }, { status: 201 });
      }));
      return state;
    };
    const llenarBasico = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.type(screen.getByLabelText(/^nombre/i), 'Módulo');
      await user.type(screen.getByLabelText(/precio venta/i), '50000');
    };
    const dolares = async (user: ReturnType<typeof userEvent.setup>) => {
      const boton = await screen.findByRole('button', { name: /dólares/i });
      await waitFor(() => expect(boton).toBeEnabled());
      await user.click(boton);
    };

    it('en pesos manda costo y costoUsd en null', async () => {
      const user = userEvent.setup();
      const state = capturarPost();
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);
      await llenarBasico(user);
      await user.type(screen.getByLabelText('Costo'), '1500,5');
      await user.click(screen.getByRole('button', { name: 'Crear artículo' }));
      await waitFor(() => expect(state.body).toMatchObject({ costo: 1500.5, costoUsd: null }));
    });

    it('en US$ manda costoUsd y no manda costo', async () => {
      const user = userEvent.setup();
      const state = capturarPost();
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);
      await llenarBasico(user);
      await dolares(user);
      await user.type(screen.getByLabelText('Costo'), '20');
      expect(sinNbsp(screen.getByText(/Dólar del 18\/12/).textContent)).toBe('US$ 20 × $ 1.649,18 = $ 32.983,60. Dólar del 18/12.');
      await user.click(screen.getByRole('button', { name: 'Crear artículo' }));
      await waitFor(() => expect(state.body).toMatchObject({ costoUsd: 20 }));
      expect(state.body).not.toHaveProperty('costo');
    });

    it('sin costo manda costoUsd en null y ningún costo', async () => {
      const user = userEvent.setup();
      const state = capturarPost();
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);
      await llenarBasico(user);
      await dolares(user);
      await user.click(screen.getByRole('button', { name: 'Crear artículo' }));
      await waitFor(() => expect(state.body).toMatchObject({ costoUsd: null }));
      expect(state.body).not.toHaveProperty('costo');
    });

    it('un artículo cargado en dólares se abre en US$ con su importe y lo guarda igual', async () => {
      const user = userEvent.setup();
      const state: { body?: Record<string, unknown> } = {};
      server.use(http.put(`${API}/inventario/4`, async ({ request }) => {
        state.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 4 });
      }));
      const enDolares: Articulo = {
        id: 4, nombre: 'Módulo', descripcion: null, sku: null, precio: 50000, costo: 32983.6, costoUsd: 20,
        stock: 3, stockMinimo: 1, activo: true, stockBajo: false,
      };
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={enDolares} />);

      expect(screen.getByLabelText('Costo')).toHaveValue('20');
      expect(screen.getByRole('button', { name: /dólares/i })).toHaveAttribute('aria-pressed', 'true');
      await waitFor(() => expect(screen.getByText(/Dólar del 18\/12/)).toBeVisible());
      await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
      await waitFor(() => expect(state.body).toMatchObject({ costoUsd: 20 }));
      expect(state.body).not.toHaveProperty('costo');
    });

    it('pasar un artículo de dólares a pesos manda el costo en pesos y costoUsd en null', async () => {
      const user = userEvent.setup();
      const state: { body?: Record<string, unknown> } = {};
      server.use(http.put(`${API}/inventario/4`, async ({ request }) => {
        state.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 4 });
      }));
      const enDolares: Articulo = {
        id: 4, nombre: 'Módulo', descripcion: null, sku: null, precio: 50000, costo: 32983.6, costoUsd: 20,
        stock: 3, stockMinimo: 1, activo: true, stockBajo: false,
      };
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={enDolares} />);
      await user.click(screen.getByRole('button', { name: /pesos/i }));
      expect(screen.getByLabelText('Costo')).toHaveValue('');
      await user.type(screen.getByLabelText('Costo'), '30000');
      await user.click(screen.getByRole('button', { name: 'Guardar cambios' }));
      await waitFor(() => expect(state.body).toMatchObject({ costo: 30000, costoUsd: null }));
    });

    it('un artículo en pesos se abre en pesos', () => {
      const enPesos: Articulo = {
        id: 4, nombre: 'Módulo', descripcion: null, sku: null, precio: 50000, costo: 30000, costoUsd: null,
        stock: 3, stockMinimo: 1, activo: true, stockBajo: false,
      };
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={enPesos} />);
      expect(screen.getByRole('button', { name: /pesos/i })).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByLabelText('Costo')).toHaveValue('30.000');
    });

    it('sin cotización US$ queda apagado con el motivo a la vista', async () => {
      mockPreciosConfig(SIN_DOLAR);
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);
      expect(await screen.findByText(/Todavía no hay cotización del dólar/)).toBeVisible();
      expect(screen.getByRole('button', { name: /dólares/i })).toBeDisabled();
    });

    it('muestra bajo el costo el error que el servidor marcó en costoUsd', async () => {
      const user = userEvent.setup();
      server.use(http.post(`${API}/inventario`, () => HttpResponse.json(
        { code: 'VALIDACION_FALLIDA', message: 'x', details: { campos: { costoUsd: 'El costo en dólares no puede superar 9999,99' } } },
        { status: 400 },
      )));
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);
      await llenarBasico(user);
      await dolares(user);
      await user.type(screen.getByLabelText('Costo'), '20');
      await user.click(screen.getByRole('button', { name: 'Crear artículo' }));
      expect(await screen.findByText('El costo en dólares no puede superar 9999,99')).toBeVisible();
      expect(screen.getByLabelText('Costo')).toHaveAttribute('aria-invalid', 'true');
    });

    it('el tope en dólares es 9999,99', async () => {
      const user = userEvent.setup();
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);
      await dolares(user);
      await user.type(screen.getByLabelText('Costo'), '123456');
      expect(screen.getByLabelText('Costo')).toHaveValue('1.234');
    });

    it('un empleado no ve el interruptor, no pide la cotización y no manda ningún costo', async () => {
      entrarComo('ROLE_USER');
      const user = userEvent.setup();
      const pedidos = mockPreciosConfig();
      const state = capturarPost();
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);
      await llenarBasico(user);
      expect(screen.queryByRole('group', { name: 'Moneda del costo' })).not.toBeInTheDocument();
      expect(screen.queryByText(/Precio sugerido/)).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Crear artículo' }));
      await waitFor(() => expect(state.body).toBeDefined());
      expect(state.body).not.toHaveProperty('costo');
      expect(state.body).not.toHaveProperty('costoUsd');
      expect(pedidos.count).toBe(0);
    });
  });

  describe('precio sugerido', () => {
    it('sigue al costo mientras se escribe y no completa el precio solo', async () => {
      const user = userEvent.setup();
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);
      expect(await screen.findByText('Cargá el costo y te sugerimos un precio.')).toBeVisible();
      await user.type(screen.getByLabelText('Costo'), '33000');
      expect(sinNbsp(screen.getByText(/Precio sugerido/).textContent)).toBe('Precio sugerido: $ 46.200 (costo + 40 %)');
      expect(screen.getByLabelText(/precio venta/i)).toHaveValue('');
      await user.type(screen.getByLabelText('Costo'), '0');
      expect(sinNbsp(screen.getByText(/Precio sugerido/).textContent)).toBe('Precio sugerido: $ 462.000 (costo + 40 %)');
    });

    it('Usar completa el precio de venta', async () => {
      const user = userEvent.setup();
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);
      await screen.findByText('Cargá el costo y te sugerimos un precio.');
      await user.type(screen.getByLabelText('Costo'), '33000');
      await user.click(screen.getByRole('button', { name: 'Usar' }));
      expect(screen.getByLabelText(/precio venta/i)).toHaveValue('46.200');
    });

    it('en US$ sugiere sobre el costo convertido', async () => {
      const user = userEvent.setup();
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);
      const boton = await screen.findByRole('button', { name: /dólares/i });
      await waitFor(() => expect(boton).toBeEnabled());
      await user.click(boton);
      await user.type(screen.getByLabelText('Costo'), '20');
      expect(sinNbsp(screen.getByText(/Precio sugerido/).textContent)).toBe('Precio sugerido: $ 46.200 (costo + 40 %)');
    });

    it('sin recargo explica cómo conseguirlo y el formulario conserva lo escrito al definirlo', async () => {
      const user = userEvent.setup();
      mockPreciosConfig(SIN_RECARGO);
      server.use(http.put(`${API}/precios/config`, () => HttpResponse.json(CONFIG_OFICIAL)));
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);

      await user.type(screen.getByLabelText(/^nombre/i), 'Módulo');
      await user.type(screen.getByLabelText('Costo'), '33000');
      await user.click(await screen.findByRole('button', { name: 'Definirlo' }));

      const config = await screen.findByRole('dialog', { name: 'Dólar y precios' });
      expect(config).toBeVisible();
      await user.type(await screen.findByLabelText(/cuánto le sumás al costo/i), '40');
      await user.click(screen.getByRole('button', { name: 'Guardar' }));

      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Dólar y precios' })).not.toBeInTheDocument());
      expect(screen.getByRole('dialog', { name: 'Nuevo artículo' })).toBeVisible();
      expect(screen.getByLabelText(/^nombre/i)).toHaveValue('Módulo');
      expect(screen.getByLabelText('Costo')).toHaveValue('33.000');
      expect(sinNbsp((await screen.findByText(/Precio sugerido/)).textContent)).toBe('Precio sugerido: $ 46.200 (costo + 40 %)');
    });

    it('un empleado no ve la sugerencia', () => {
      entrarComo('ROLE_USER');
      renderWithProviders(<ArticuloFormModal isOpen onClose={vi.fn()} editing={null} />);
      expect(screen.queryByText(/sugerid/i)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Definirlo' })).not.toBeInTheDocument();
    });
  });
});
