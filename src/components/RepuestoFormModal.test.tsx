import { authStore } from '../store/auth.store';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, cleanup, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { renderWithProviders } from '../test/renderWithProviders';
import { RepuestoFormModal } from './RepuestoFormModal';
import type { Repuesto } from '../types';
import { CONFIG_OFICIAL, SIN_DOLAR, SIN_RECARGO, mockPreciosConfig } from '../test/preciosFixtures';

const sinNbsp = (texto: string | null) => (texto ?? '').replace(/\u00a0/g, ' ');

// Al crear, el modal consulta el plan; el inventario se pide recién al abrir su selector.
beforeEach(() => {
  const token = `header.${btoa(JSON.stringify({ sid: 'test-session', auth_time: 1, iat: 1, sub: 'owner@synthetic.invalid', tallerId: 1, role: 'ROLE_ADMIN', exp: Math.floor(Date.now() / 1000) + 3600 }))}.signature`;
  authStore.getState().login(token, 'owner@synthetic.invalid');
  mockPreciosConfig();
  server.use(
    http.get(`${API}/suscripcion`, () =>
      HttpResponse.json({
        plan: 'PRO',
        estado: 'ACTIVA',
        reparacionesEsteMes: 0,
        limiteReparacionesMes: null,
        funciones: { inventario: true, cobros: true, empleadosMultiples: true },
      })
    ),
    http.get(`${API}/inventario`, () => HttpResponse.json({ content: [], page: { size: 20, number: 0, totalElements: 0, totalPages: 0 } }))
  );
});

const renderUI = renderWithProviders;

describe('RepuestoFormModal', () => {
  it('crea un repuesto asociado a la reparación bloqueada (oculta el selector)', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    let body: Record<string, unknown> | undefined;

    server.use(
      http.post(`${API}/repuestos`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 3, ...body }, { status: 201 });
      })
    );

    renderUI(<RepuestoFormModal isOpen onClose={onClose} editing={null} lockedReparacionId={7} />);

    // El selector de reparación no debe mostrarse cuando viene bloqueada
    expect(screen.queryByLabelText(/reparación asociada/i)).not.toBeInTheDocument();

    const submit = await screen.findByRole('button', { name: /crear repuesto/i });
    expect(submit).toHaveAttribute('form', 'repuesto-form');
    await user.type(screen.getByLabelText(/^nombre/i), '  Módulo pantalla  ');
    await user.type(screen.getByLabelText(/precio/i), '8000');
    await user.click(submit);

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({ nombre: 'Módulo pantalla', precio: 8000, reparacionId: 7 });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(screen.queryByRole('dialog', { name: /¿descartar los cambios\?/i })).not.toBeInTheDocument();
  });

  it('valida que el precio sea requerido', async () => {
    const user = userEvent.setup();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={1} />);
    await user.type(screen.getByLabelText(/^nombre/i), 'X');
    await user.click(await screen.findByRole('button', { name: /crear repuesto/i }));
    expect(await screen.findByText(/el precio es requerido/i)).toBeInTheDocument();
  });

  it('no acepta un nombre compuesto sólo por espacios', async () => {
    const user = userEvent.setup();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={1} />);
    await user.type(screen.getByLabelText(/^nombre/i), '   ');
    await user.type(screen.getByLabelText(/precio/i), '100');
    await user.click(await screen.findByRole('button', { name: /crear repuesto/i }));
    expect(await screen.findByText(/el nombre es requerido/i)).toBeInTheDocument();
  });

  it('autocompleta nombre, precio y cantidad desde la metadata del inventario', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    server.use(
      http.get(`${API}/inventario`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(params.get('size')).toBe('20');
        expect(params.has('sort')).toBe(false);
        return HttpResponse.json({
          content: [{
            id: 17,
            nombre: 'Módulo OLED',
            descripcion: null,
            sku: 'OLED-IP15',
            precio: 12500,
            costo: 7000,
            stock: 3,
            stockMinimo: 1,
            activo: true,
            stockBajo: false,
          }],
          page: { size: 20, number: 0, totalElements: 1, totalPages: 1 },
        });
      }),
      http.post(`${API}/repuestos`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 4, ...body }, { status: 201 });
      }),
    );

    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);

    const selector = await screen.findByRole('button', { name: /artículo del inventario/i });
    await user.click(selector);
    await user.click(await screen.findByRole('option', { name: /módulo oled/i }));

    expect(screen.getByLabelText(/^nombre/i)).toHaveValue('Módulo OLED');
    expect(screen.getByLabelText(/precio/i)).toHaveValue('12.500');
    expect(screen.getByLabelText(/cantidad/i)).toHaveValue('1');

    await user.click(screen.getByRole('button', { name: /crear repuesto/i }));
    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({
      nombre: 'Módulo OLED',
      precio: 12500,
      articuloId: 17,
      cantidad: 1,
      reparacionId: 7,
    });
  });

  it('permite carga manual aunque fallen inventario y reparaciones opcionales', async () => {
    const user = userEvent.setup();
    let body: Record<string, unknown> | undefined;
    server.use(
      http.get(`${API}/inventario`, () => new HttpResponse(null, { status: 500 })),
      http.get(`${API}/reparaciones`, () => new HttpResponse(null, { status: 500 })),
      http.post(`${API}/repuestos`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 5, ...body }, { status: 201 });
      }),
    );

    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} />);

    await user.click(await screen.findByRole('button', { name: /artículo del inventario/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/continuar a mano/i);
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: /reparación asociada/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/dejar el repuesto sin asociar/i);
    await user.keyboard('{Escape}');

    const submit = screen.getByRole('button', { name: /crear repuesto/i });
    expect(submit).toBeEnabled();
    await user.type(screen.getByLabelText(/^nombre/i), 'Cable flex');
    await user.type(screen.getByLabelText(/precio/i), '3500');
    await user.click(submit);

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({ nombre: 'Cable flex', precio: 3500 });
    expect(body).not.toHaveProperty('articuloId');
    expect(body).not.toHaveProperty('reparacionId');
  });

  it('salta una página de órdenes cerradas y permite asociar una orden abierta', async () => {
    const user = userEvent.setup();
    const requestedPages: number[] = [];
    let body: Record<string, unknown> | undefined;
    server.use(
      http.get(`${API}/reparaciones`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        const requestedPage = Number(params.get('page'));
        requestedPages.push(requestedPage);
        expect(params.get('size')).toBe('20');
        expect(params.get('sort')).toBe('id,desc');
        const common = {
          equipoId: 3,
          descripcionProblema: 'No enciende',
          precioEstimado: null,
          precioFinal: null,
          fechaIngreso: null,
          fechaEstimadaEntrega: null,
          fechaEntrega: null,
          equipoMarca: 'Apple',
          equipoModelo: 'iPhone 13',
          clienteNombre: 'Ana',
          clienteApellido: 'Pérez',
        };
        return HttpResponse.json({
          content: requestedPage === 0
            ? [{ ...common, id: 51, numeroOrden: 'ORD-0051', estado: 'ENTREGADO' }]
            : [{ ...common, id: 52, numeroOrden: 'ORD-0052', estado: 'EN_PROCESO' }],
          page: { size: 20, number: requestedPage, totalElements: 2, totalPages: 2 },
        });
      }),
      http.post(`${API}/repuestos`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 6, ...body }, { status: 201 });
      }),
    );

    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} />);

    await user.click(screen.getByRole('button', { name: /reparación asociada/i }));
    const abierta = await screen.findByRole('option', { name: /ORD-0052/i });
    expect(screen.queryByRole('option', { name: /ORD-0051/i })).not.toBeInTheDocument();
    await user.click(abierta);

    await user.type(screen.getByLabelText(/^nombre/i), 'Flex de carga');
    await user.type(screen.getByLabelText(/precio/i), '4200');
    await user.click(screen.getByRole('button', { name: /crear repuesto/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(requestedPages).toEqual([0, 1]);
    expect(body).toMatchObject({ reparacionId: 52 });
  });

  it('conserva una asociación histórica cerrada sin consultar el detalle sensible', async () => {
    const user = userEvent.setup();
    const editing: Repuesto = {
      id: 8,
      nombre: 'Pantalla',
      descripcion: null,
      precio: 9000,
      reparacionId: 42,
      reparacionEquipo: 'Samsung A52',
    };
    let listRequests = 0;
    let detailRequests = 0;
    let body: Record<string, unknown> | undefined;
    server.use(
      http.get(`${API}/reparaciones`, () => {
        listRequests += 1;
        return HttpResponse.json({
          content: [{
            id: 42,
            equipoId: 3,
            descripcionProblema: 'Pantalla rota',
            estado: 'ENTREGADO',
            precioEstimado: null,
            precioFinal: null,
            fechaIngreso: null,
            fechaEstimadaEntrega: null,
            fechaEntrega: null,
            equipoMarca: 'Samsung',
            equipoModelo: 'A52',
          }],
          page: { size: 20, number: 0, totalElements: 1, totalPages: 1 },
        });
      }),
      http.get(`${API}/reparaciones/:id`, () => {
        detailRequests += 1;
        return new HttpResponse(null, { status: 500 });
      }),
      http.put(`${API}/repuestos/8`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 8, ...body });
      }),
    );

    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={editing} />);

    const selector = screen.getByRole('button', { name: /reparación asociada/i });
    expect(selector).toHaveTextContent('Reparación #42');
    expect(selector).toHaveTextContent('Samsung A52');
    expect(listRequests).toBe(0);

    await user.click(selector);
    expect(await screen.findByText(/no hay reparaciones abiertas entre las cargadas/i)).toBeVisible();
    expect(listRequests).toBe(1);
    expect(detailRequests).toBe(0);
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({ reparacionId: 42 });
    expect(detailRequests).toBe(0);
  });

  it('no reasocia un repuesto existente si cambia el contexto bloqueado', async () => {
    const user = userEvent.setup();
    const editing: Repuesto = {
      id: 8,
      nombre: 'Pantalla',
      descripcion: null,
      precio: 9000,
      reparacionId: 42,
      reparacionEquipo: 'Samsung A52',
    };
    let body: Record<string, unknown> | undefined;
    server.use(
      http.put(`${API}/repuestos/8`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 8, ...body });
      }),
    );

    renderUI(
      <RepuestoFormModal
        isOpen
        onClose={vi.fn()}
        editing={editing}
        lockedReparacionId={99}
      />,
    );

    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));

    await waitFor(() => expect(body).toBeDefined());
    expect(body).toMatchObject({ reparacionId: 42 });
  });
  describe.each([undefined, 42])('linked inventory edit with repair context %s', (lockedReparacionId) => {
    const linked: Repuesto = {
      id: 18, nombre: 'Pantalla', descripcion: 'Original', precio: 9000,
      reparacionId: 42, reparacionEquipo: 'Samsung A52', articuloId: 17, cantidad: 2,
    };
    const expectPreservedIntent = (body: Record<string, unknown>) => {
      expect(body).toHaveProperty('reparacionId', 42);
      expect(body).not.toHaveProperty('articuloId');
      expect(body).not.toHaveProperty('cantidad');
    };

    it.each([
      ['nombre', /^nombre/i, 'Pantalla revisada', 'Pantalla revisada'],
      ['descripcion', /^descripción/i, 'Detalle actualizado', 'Detalle actualizado'],
      ['precio', /^precio/i, '12000', 12000],
    ] as const)('editing %s does not resend stale inventory or quantity', async (field, label, value, expected) => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      const requests: Record<string, unknown>[] = [];
      server.use(http.put(`${API}/repuestos/18`, async ({ request }) => {
        const body = await request.json() as Record<string, unknown>;
        requests.push(body);
        return HttpResponse.json({ ...linked, ...body });
      }));
      renderUI(<RepuestoFormModal isOpen onClose={onClose} editing={linked} lockedReparacionId={lockedReparacionId} />);
      expect(screen.queryByLabelText(/artículo del inventario/i)).not.toBeInTheDocument();
      const input = screen.getByLabelText(label);
      await user.clear(input);
      await user.type(input, value);
      await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
      await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
      expect(requests).toHaveLength(1);
      expect(requests[0]).toHaveProperty(field, expected);
      expectPreservedIntent(requests[0]);
    });

    it('preserves omission and written fields after a failed request and retry', async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      const requests: Record<string, unknown>[] = [];
      server.use(http.put(`${API}/repuestos/18`, async ({ request }) => {
        const body = await request.json() as Record<string, unknown>;
        requests.push(body);
        return requests.length === 1
          ? HttpResponse.json({ message: 'Temporary failure' }, { status: 503 })
          : HttpResponse.json({ ...linked, ...body });
      }));
      renderUI(<RepuestoFormModal isOpen onClose={onClose} editing={linked} lockedReparacionId={lockedReparacionId} />);
      const name = screen.getByLabelText(/^nombre/i);
      await user.clear(name);
      await user.type(name, 'Pantalla revisada');
      const submit = screen.getByRole('button', { name: /guardar cambios/i });
      await user.click(submit);
      await waitFor(() => expect(requests).toHaveLength(1));
      await waitFor(() => expect(submit).toBeEnabled());
      expect(onClose).not.toHaveBeenCalled();
      expect(name).toHaveValue('Pantalla revisada');
      expectPreservedIntent(requests[0]);
      await user.click(submit);
      await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
      expect(requests).toHaveLength(2);
      expect(requests[1]).toEqual(requests[0]);
      expectPreservedIntent(requests[1]);
    });
  });

  describe('inventario: disponibilidad y plan', () => {
    const articulo = (id: number, nombre: string, stock: number, extra = {}) => ({
      id, nombre, descripcion: null, sku: null, precio: 1000, costo: null, stock, stockMinimo: 0, activo: true, stockBajo: false, ...extra,
    });
    const listaDeArticulos = (...articulos: ReturnType<typeof articulo>[]) =>
      http.get(`${API}/inventario`, () => HttpResponse.json({
        content: articulos,
        page: { size: 20, number: 0, totalElements: articulos.length, totalPages: 1 },
      }));
    const planFree = () => http.get(`${API}/suscripcion`, () => HttpResponse.json({
      plan: 'FREE', estado: 'ACTIVA', reparacionesEsteMes: 0, limiteReparacionesMes: 20,
      funciones: { inventario: false, cobros: false, empleadosMultiples: false },
    }));
    const elegir = async (user: ReturnType<typeof userEvent.setup>, nombre: RegExp) => {
      await user.click(await screen.findByRole('button', { name: /artículo del inventario/i }));
      await user.click(await screen.findByRole('option', { name: nombre }));
    };

    it('al elegir un artículo dice cuánto hay disponible', async () => {
      const user = userEvent.setup();
      server.use(listaDeArticulos(articulo(17, 'Módulo OLED', 3)));
      renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);

      await elegir(user, /módulo oled/i);

      expect(screen.getByText('Disponible: 3')).toBeVisible();
      expect(screen.getByLabelText(/cantidad/i)).toHaveAccessibleDescription(/Disponible: 3/);
    });

    it('bloquea una cantidad mayor a lo disponible y lo explica antes de enviar', async () => {
      const user = userEvent.setup();
      let body: Record<string, unknown> | undefined;
      server.use(
        listaDeArticulos(articulo(17, 'Módulo OLED', 3)),
        http.post(`${API}/repuestos`, async ({ request }) => {
          body = (await request.json()) as Record<string, unknown>;
          return HttpResponse.json({ id: 4, ...body }, { status: 201 });
        }),
      );
      renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
      await elegir(user, /módulo oled/i);

      const cantidad = screen.getByLabelText(/cantidad/i);
      await user.clear(cantidad);
      await user.type(cantidad, '5');

      expect(await screen.findByText('Solo hay 3 disponibles')).toBeVisible();
      expect(screen.getByRole('button', { name: /crear repuesto/i })).toBeDisabled();
      expect(body).toBeUndefined();

      await user.clear(cantidad);
      await user.type(cantidad, '3');
      await user.click(screen.getByRole('button', { name: /crear repuesto/i }));
      await waitFor(() => expect(body).toMatchObject({ articuloId: 17, cantidad: 3 }));
    });

    it('un artículo sin stock se ve pero no se puede elegir, y dice por qué', async () => {
      const user = userEvent.setup();
      server.use(listaDeArticulos(articulo(17, 'Módulo OLED', 3), articulo(18, 'Batería', 0)));
      renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);

      await user.click(await screen.findByRole('button', { name: /artículo del inventario/i }));
      const agotado = await screen.findByRole('option', { name: /batería/i });
      expect(agotado).toHaveAttribute('aria-disabled', 'true');
      expect(agotado).toHaveTextContent('Sin stock');
      await user.click(agotado);

      expect(screen.queryByLabelText(/cantidad/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Disponible/)).not.toBeInTheDocument();
    });

    it('a un empleado sin PRO le pide que hable con el titular en vez de ofrecerle planes', async () => {
      const token = `header.${btoa(JSON.stringify({ sid: 'test-session', auth_time: 1, iat: 1, sub: 'emp@synthetic.invalid', tallerId: 1, role: 'ROLE_USER', exp: Math.floor(Date.now() / 1000) + 3600 }))}.signature`;
      act(() => { authStore.getState().logout(); authStore.getState().login(token, 'emp@synthetic.invalid'); });
      server.use(planFree());
      renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);

      expect(await screen.findByText(/Descontar del inventario es una función del plan PRO/)).toBeVisible();
      expect(screen.getByText('Pedile al titular que active PRO.')).toBeVisible();
      expect(screen.queryByRole('link', { name: 'Ver planes PRO' })).not.toBeInTheDocument();
    });

    it('sin el plan PRO explica que elegir del inventario es PRO y deja cargar a mano', async () => {
      server.use(planFree());
      renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);

      expect(await screen.findByText(/Descontar del inventario es una función del plan PRO/)).toBeVisible();
      expect(screen.getByRole('link', { name: 'Ver planes PRO' })).toHaveAttribute('href', '/planes');
      expect(screen.queryByRole('button', { name: /artículo del inventario/i })).not.toBeInTheDocument();
      expect(screen.getByLabelText(/^nombre/i)).toBeEnabled();
    });

    const vinculado: Repuesto = {
      id: 18, nombre: 'Pantalla', descripcion: null, precio: 9000, reparacionId: 42, articuloId: 17, cantidad: 2,
    };

    it('al editar un repuesto vinculado cuenta como disponible el stock más lo que ya tiene tomado', async () => {
      const user = userEvent.setup();
      const requests: Record<string, unknown>[] = [];
      server.use(
        http.get(`${API}/inventario/17`, () => HttpResponse.json(articulo(17, 'Módulo OLED', 3))),
        http.put(`${API}/repuestos/18`, async ({ request }) => {
          const body = (await request.json()) as Record<string, unknown>;
          requests.push(body);
          return HttpResponse.json({ ...vinculado, ...body });
        }),
      );
      renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={vinculado} lockedReparacionId={42} />);

      expect(await screen.findByText('Disponible: 5')).toBeVisible();
      const cantidad = screen.getByLabelText(/cantidad/i);
      expect(cantidad).toHaveValue('2');

      await user.clear(cantidad);
      await user.type(cantidad, '6');
      expect(await screen.findByText('Solo hay 5 disponibles')).toBeVisible();

      await user.clear(cantidad);
      await user.type(cantidad, '4');
      await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
      await waitFor(() => expect(requests).toHaveLength(1));
      expect(requests[0]).toMatchObject({ cantidad: 4 });
      expect(requests[0]).not.toHaveProperty('articuloId');
    });

    it('en FREE un repuesto vinculado deja editar nombre y precio pero no la cantidad, y explica por qué', async () => {
      const user = userEvent.setup();
      const requests: Record<string, unknown>[] = [];
      server.use(
        planFree(),
        http.put(`${API}/repuestos/18`, async ({ request }) => {
          const body = (await request.json()) as Record<string, unknown>;
          requests.push(body);
          return HttpResponse.json({ ...vinculado, ...body });
        }),
      );
      renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={vinculado} lockedReparacionId={42} />);

      const cantidad = await screen.findByLabelText(/cantidad/i);
      await waitFor(() => expect(cantidad).toBeDisabled());
      expect(cantidad).toHaveAccessibleDescription(/Cambiar la cantidad mueve stock del inventario, que es una función del plan PRO/);

      const nombre = screen.getByLabelText(/^nombre/i);
      await user.clear(nombre);
      await user.type(nombre, 'Pantalla nueva');
      await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
      await waitFor(() => expect(requests).toHaveLength(1));
      expect(requests[0]).toMatchObject({ nombre: 'Pantalla nueva' });
      expect(requests[0]).not.toHaveProperty('cantidad');
    });

    it('un error de campo del servidor se muestra en el campo', async () => {
      const user = userEvent.setup();
      server.use(http.post(`${API}/repuestos`, () => HttpResponse.json({
        code: 'VALIDACION_FALLIDA', details: { campos: { nombre: 'Máximo 120 caracteres' } },
      }, { status: 400 })));
      renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);

      await user.type(await screen.findByLabelText(/^nombre/i), 'Cable');
      await user.type(screen.getByLabelText(/precio/i), '100');
      await user.click(screen.getByRole('button', { name: /crear repuesto/i }));

      expect(await screen.findByText('Máximo 120 caracteres')).toBeVisible();
    });
  });
});

describe('RepuestoFormModal: costo del repuesto', () => {
  const entrarComo = (role: 'ROLE_ADMIN' | 'ROLE_USER') => {
    const token = `header.${btoa(JSON.stringify({ sid: 'test-session', auth_time: 1, iat: 1, sub: 'u@synthetic.invalid', tallerId: 1, role, exp: Math.floor(Date.now() / 1000) + 3600 }))}.signature`;
    act(() => { authStore.getState().logout(); authStore.getState().login(token, 'u@synthetic.invalid'); });
  };
  const articulo = (costo: number | null) => ({
    id: 17, nombre: 'Módulo OLED', descripcion: null, sku: null, precio: 12500, costo, stock: 3, stockMinimo: 1, activo: true, stockBajo: false,
  });
  const inventario = (costo: number | null) => http.get(`${API}/inventario`, () => HttpResponse.json({
    content: [articulo(costo)], page: { size: 20, number: 0, totalElements: 1, totalPages: 1 },
  }));
  const elegirArticulo = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole('button', { name: /artículo del inventario/i }));
    await user.click(await screen.findByRole('option', { name: /módulo oled/i }));
  };
  const capturarCreacion = () => {
    const state: { body?: Record<string, unknown> } = {};
    server.use(http.post(`${API}/repuestos`, async ({ request }) => {
      state.body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ id: 9, ...state.body }, { status: 201 });
    }));
    return state;
  };
  const guardado: Repuesto = { id: 8, nombre: 'Pantalla', descripcion: null, precio: 9000, reparacionId: 42, costo: 4000 };
  const capturarEdicion = () => {
    const state: { body?: Record<string, unknown> } = {};
    server.use(http.put(`${API}/repuestos/8`, async ({ request }) => {
      state.body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ ...guardado, ...state.body });
    }));
    return state;
  };

  it('un administrador ve el campo con su ayuda, junto al precio', async () => {
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    const costo = await screen.findByLabelText('Costo (opcional)');
    expect(costo).toHaveAccessibleDescription('Lo que te costó a vos, por unidad. Solo lo ven los administradores.');
    expect(costo).toHaveValue('');
  });

  it('un empleado no ve el campo y nunca manda costo, ni siquiera al elegir del inventario', async () => {
    entrarComo('ROLE_USER');
    const user = userEvent.setup();
    server.use(inventario(7000));
    const creacion = capturarCreacion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    await elegirArticulo(user);

    expect(screen.queryByLabelText(/costo/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Solo lo ven los administradores/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /crear repuesto/i }));
    await waitFor(() => expect(creacion.body).toBeDefined());
    expect(creacion.body).not.toHaveProperty('costo');
  });

  it('un empleado que edita no manda costo', async () => {
    entrarComo('ROLE_USER');
    const user = userEvent.setup();
    const edicion = capturarEdicion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={{ ...guardado, costo: undefined }} lockedReparacionId={42} />);
    await user.type(screen.getByLabelText(/^descripción/i), 'Nueva');
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
    await waitFor(() => expect(edicion.body).toBeDefined());
    expect(edicion.body).not.toHaveProperty('costo');
  });

  it('al elegir un artículo propone su costo, y se puede mandar tal cual con decimales', async () => {
    const user = userEvent.setup();
    server.use(inventario(1234.5));
    const creacion = capturarCreacion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    await elegirArticulo(user);

    expect(screen.getByLabelText('Costo (opcional)')).toHaveValue('1.234,5');
    await user.click(screen.getByRole('button', { name: /crear repuesto/i }));
    await waitFor(() => expect(creacion.body).toBeDefined());
    expect(creacion.body).toMatchObject({ articuloId: 17, costo: 1234.5 });
  });

  it('si el artículo no tiene costo, deja el campo vacío y no manda costo', async () => {
    const user = userEvent.setup();
    server.use(inventario(null));
    const creacion = capturarCreacion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    await user.type(await screen.findByLabelText('Costo (opcional)'), '500');
    await elegirArticulo(user);

    expect(screen.getByLabelText('Costo (opcional)')).toHaveValue('');
    await user.click(screen.getByRole('button', { name: /crear repuesto/i }));
    await waitFor(() => expect(creacion.body).toBeDefined());
    expect(creacion.body).not.toHaveProperty('costo');
  });

  it('al crear a mano manda el costo solo si se completó, y 0 es un costo válido', async () => {
    const user = userEvent.setup();
    const creacion = capturarCreacion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    await user.type(await screen.findByLabelText(/^nombre/i), 'Tornillo');
    await user.type(screen.getByLabelText(/precio/i), '100');
    await user.type(screen.getByLabelText('Costo (opcional)'), '0');
    await user.click(screen.getByRole('button', { name: /crear repuesto/i }));
    await waitFor(() => expect(creacion.body).toBeDefined());
    expect(creacion.body).toMatchObject({ costo: 0 });
  });

  it('al crear a mano sin costo no manda la propiedad', async () => {
    const user = userEvent.setup();
    const creacion = capturarCreacion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    await user.type(await screen.findByLabelText(/^nombre/i), 'Tornillo');
    await user.type(screen.getByLabelText(/precio/i), '100');
    await user.click(screen.getByRole('button', { name: /crear repuesto/i }));
    await waitFor(() => expect(creacion.body).toBeDefined());
    expect(creacion.body).not.toHaveProperty('costo');
  });

  it('al editar muestra el costo guardado y no lo reenvía si no cambió', async () => {
    const user = userEvent.setup();
    const edicion = capturarEdicion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={{ ...guardado, costo: 1234.5 }} lockedReparacionId={42} />);
    expect(screen.getByLabelText('Costo (opcional)')).toHaveValue('1.234,5');
    await user.type(screen.getByLabelText(/^descripción/i), 'Nueva');
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
    await waitFor(() => expect(edicion.body).toBeDefined());
    expect(edicion.body).not.toHaveProperty('costo');
  });

  it('al editar manda el costo nuevo cuando cambió', async () => {
    const user = userEvent.setup();
    const edicion = capturarEdicion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={guardado} lockedReparacionId={42} />);
    const costo = screen.getByLabelText('Costo (opcional)');
    await user.clear(costo);
    await user.type(costo, '4500,5');
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
    await waitFor(() => expect(edicion.body).toBeDefined());
    expect(edicion.body).toMatchObject({ costo: 4500.5 });
  });

  it('al editar, vaciar un costo guardado manda null para borrarlo', async () => {
    const user = userEvent.setup();
    const edicion = capturarEdicion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={guardado} lockedReparacionId={42} />);
    await user.clear(screen.getByLabelText('Costo (opcional)'));
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
    await waitFor(() => expect(edicion.body).toBeDefined());
    expect(edicion.body).toHaveProperty('costo', null);
  });

  it('al editar un repuesto sin costo y dejarlo vacío no manda nada', async () => {
    const user = userEvent.setup();
    const edicion = capturarEdicion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={{ ...guardado, costo: null }} lockedReparacionId={42} />);
    await user.type(screen.getByLabelText(/^descripción/i), 'Nueva');
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
    await waitFor(() => expect(edicion.body).toBeDefined());
    expect(edicion.body).not.toHaveProperty('costo');
  });

  it('al editar, cambiar a 0 un costo guardado manda 0 (no lo toma por vacío)', async () => {
    const user = userEvent.setup();
    const edicion = capturarEdicion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={guardado} lockedReparacionId={42} />);
    const costo = screen.getByLabelText('Costo (opcional)');
    await user.clear(costo);
    await user.type(costo, '0');
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
    await waitFor(() => expect(edicion.body).toBeDefined());
    expect(edicion.body).toHaveProperty('costo', 0);
  });

  it('un error del servidor sobre el costo se muestra en su campo', async () => {
    const user = userEvent.setup();
    server.use(http.post(`${API}/repuestos`, () => HttpResponse.json({
      code: 'VALIDACION_FALLIDA', details: { campos: { costo: 'El costo no puede ser negativo' } },
    }, { status: 400 })));
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    await user.type(await screen.findByLabelText(/^nombre/i), 'Cable');
    await user.type(screen.getByLabelText(/precio/i), '100');
    await user.type(screen.getByLabelText('Costo (opcional)'), '5');
    await user.click(screen.getByRole('button', { name: /crear repuesto/i }));

    expect(await screen.findByText('El costo no puede ser negativo')).toBeVisible();
    expect(screen.getByLabelText('Costo (opcional)')).toBeInvalid();
  });

  it('no deja guardar un costo con más de 2 decimales', async () => {
    const user = userEvent.setup();
    const edicion = capturarEdicion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={{ ...guardado, costo: 1.234 }} lockedReparacionId={42} />);
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
    expect(await screen.findByText('Máximo 2 decimales')).toBeVisible();
    expect(edicion.body).toBeUndefined();
  });
});

describe('RepuestoFormModal: costo en dólares y precio sugerido', () => {
  const capturarCreacion = () => {
    const state: { body?: Record<string, unknown> } = {};
    server.use(http.post(`${API}/repuestos`, async ({ request }) => {
      state.body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ id: 9, ...state.body }, { status: 201 });
    }));
    return state;
  };
  const inventario = http.get(`${API}/inventario`, () => HttpResponse.json({
    content: [{ id: 17, nombre: 'Módulo OLED', descripcion: null, sku: null, precio: 12500, costo: 7000, stock: 3, stockMinimo: 1, activo: true, stockBajo: false }],
    page: { size: 20, number: 0, totalElements: 1, totalPages: 1 },
  }));
  const pasarADolares = async (user: ReturnType<typeof userEvent.setup>) => {
    const boton = await screen.findByRole('button', { name: /dólares/i });
    await waitFor(() => expect(boton).toBeEnabled());
    await user.click(boton);
  };
  const llenarBasico = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.type(await screen.findByLabelText(/^nombre/i), 'Módulo');
    await user.type(screen.getByLabelText(/^precio/i), '50000');
  };

  it('en US$ convierte y manda el costo en pesos, nunca dólares', async () => {
    const user = userEvent.setup();
    const creacion = capturarCreacion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    await llenarBasico(user);
    await pasarADolares(user);
    await user.type(screen.getByLabelText('Costo (opcional)'), '20');
    expect(sinNbsp(screen.getByText(/Dólar del 18\/12/).textContent)).toBe('US$ 20 × $ 1.649,18 = $ 32.983,60. Dólar del 18/12.');
    await user.click(screen.getByRole('button', { name: /crear repuesto/i }));
    await waitFor(() => expect(creacion.body).toBeDefined());
    expect(creacion.body).toMatchObject({ costo: 32983.6 });
    expect(creacion.body).not.toHaveProperty('costoUsd');
  });

  it('en US$ sin importe no manda costo', async () => {
    const user = userEvent.setup();
    const creacion = capturarCreacion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    await llenarBasico(user);
    await pasarADolares(user);
    await user.click(screen.getByRole('button', { name: /crear repuesto/i }));
    await waitFor(() => expect(creacion.body).toBeDefined());
    expect(creacion.body).not.toHaveProperty('costo');
  });

  it('al editar, pasar el costo a dólares manda el equivalente en pesos', async () => {
    const user = userEvent.setup();
    const state: { body?: Record<string, unknown> } = {};
    server.use(http.put(`${API}/repuestos/8`, async ({ request }) => {
      state.body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ id: 8 });
    }));
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={{ id: 8, nombre: 'Pantalla', descripcion: null, precio: 9000, reparacionId: 42, costo: 4000 }} lockedReparacionId={42} />);
    await pasarADolares(user);
    expect(screen.getByLabelText('Costo (opcional)')).toHaveValue('');
    await user.type(screen.getByLabelText('Costo (opcional)'), '10');
    await user.click(screen.getByRole('button', { name: /guardar cambios/i }));
    await waitFor(() => expect(state.body).toBeDefined());
    expect(state.body).toMatchObject({ costo: 16491.8 });
  });

  it('al elegir un artículo vuelve a pesos: el costo del artículo no se lee como dólares', async () => {
    const user = userEvent.setup();
    server.use(inventario);
    const creacion = capturarCreacion();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    await pasarADolares(user);
    await user.type(screen.getByLabelText('Costo (opcional)'), '5');
    await user.click(await screen.findByRole('button', { name: /artículo del inventario/i }));
    await user.click(await screen.findByRole('option', { name: /módulo oled/i }));

    expect(screen.getByRole('button', { name: /pesos/i })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Costo (opcional)')).toHaveValue('7.000');
    await user.click(screen.getByRole('button', { name: /crear repuesto/i }));
    await waitFor(() => expect(creacion.body).toBeDefined());
    expect(creacion.body).toMatchObject({ articuloId: 17, costo: 7000 });
  });

  it('sin cotización apaga US$ y dice por qué', async () => {
    mockPreciosConfig(SIN_DOLAR);
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    expect(await screen.findByText(/Todavía no hay cotización del dólar/)).toBeVisible();
    expect(screen.getByRole('button', { name: /dólares/i })).toBeDisabled();
  });

  it('sugiere un precio sobre el costo y Usar lo completa, no antes', async () => {
    const user = userEvent.setup();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    await screen.findByText('Cargá el costo y te sugerimos un precio.');
    await user.type(screen.getByLabelText('Costo (opcional)'), '33000');
    expect(sinNbsp(screen.getByText(/Precio sugerido/).textContent)).toBe('Precio sugerido: $ 46.200 (costo + 40 %)');
    expect(screen.getByLabelText(/^precio/i)).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Usar' }));
    expect(screen.getByLabelText(/^precio/i)).toHaveValue('46.200');
  });

  it('sugiere sobre el costo convertido cuando se escribe en US$', async () => {
    const user = userEvent.setup();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    await pasarADolares(user);
    await user.type(screen.getByLabelText('Costo (opcional)'), '20');
    expect(sinNbsp(screen.getByText(/Precio sugerido/).textContent)).toBe('Precio sugerido: $ 46.200 (costo + 40 %)');
  });

  it('sin recargo ofrece definirlo y no pierde lo escrito al volver', async () => {
    const user = userEvent.setup();
    mockPreciosConfig(SIN_RECARGO);
    server.use(http.put(`${API}/precios/config`, () => HttpResponse.json(CONFIG_OFICIAL)));
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    await user.type(await screen.findByLabelText(/^nombre/i), 'Módulo');
    await user.type(screen.getByLabelText('Costo (opcional)'), '33000');
    await user.click(await screen.findByRole('button', { name: 'Definirlo' }));
    await user.type(await screen.findByLabelText(/cuánto le sumás al costo/i), '40');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Dólar y precios' })).not.toBeInTheDocument());
    expect(screen.getByLabelText(/^nombre/i)).toHaveValue('Módulo');
    expect(screen.getByLabelText('Costo (opcional)')).toHaveValue('33.000');
    expect(sinNbsp((await screen.findByText(/Precio sugerido/)).textContent)).toBe('Precio sugerido: $ 46.200 (costo + 40 %)');
  });

  it('un empleado no ve la sugerencia ni el interruptor y no pide la cotización', async () => {
    const claims = { sid: 'test-session', auth_time: 1, iat: 1, sub: 'u@synthetic.invalid', tallerId: 1, role: 'ROLE_USER', exp: Math.floor(Date.now() / 1000) + 3600 };
    act(() => { authStore.getState().logout(); authStore.getState().login(`header.${btoa(JSON.stringify(claims))}.signature`, claims.sub); });
    const pedidos = mockPreciosConfig();
    renderUI(<RepuestoFormModal isOpen onClose={vi.fn()} editing={null} lockedReparacionId={7} />);
    await screen.findByLabelText(/^nombre/i);
    expect(screen.queryByText(/sugerid/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Moneda del costo' })).not.toBeInTheDocument();
    expect(pedidos.count).toBe(0);
  });
});

afterEach(() => { cleanup(); act(() => { authStore.getState().logout(); }); });
