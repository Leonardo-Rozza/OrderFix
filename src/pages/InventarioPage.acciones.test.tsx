import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '../test/renderWithProviders';
import { server, API } from '../test/server';
import { authStore } from '../store/auth.store';

vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('../api/queries/suscripcion.queries', () => ({
  useFunciones: () => ({ inventario: true }),
}));

vi.mock('../components/ArticuloFormModal', () => ({
  ArticuloFormModal: () => null,
}));

import { InventarioPage } from './InventarioPage';

const base = {
  descripcion: null,
  sku: null,
  precio: 8500,
  costo: null,
  activo: true,
  enUso: false,
  stockBajo: false,
};

const normal = { ...base, id: 1, nombre: 'Pantalla OLED', sku: 'OLED-001', stock: 6, stockMinimo: 2 };
const bajo = { ...base, id: 2, nombre: 'Batería A52', stock: 2, stockMinimo: 3, stockBajo: true };
const sinStock = { ...base, id: 3, nombre: 'Cable USB-C', stock: 0, stockMinimo: 0 };
const enUso = { ...base, id: 4, nombre: 'Flex de carga', stock: 5, stockMinimo: 0, enUso: true };
const archivado = { ...base, id: 5, nombre: 'Display viejo', stock: 1, stockMinimo: 0, activo: false };

const paged = (content: unknown[]) => ({
  content,
  page: { size: 20, number: 0, totalElements: content.length, totalPages: 1 },
});

const login = (role: 'ROLE_ADMIN' | 'ROLE_USER') => {
  const token = `header.${btoa(JSON.stringify({ sid: 's', auth_time: 1, iat: 1, sub: 'o@synthetic.invalid', tallerId: 1, role, exp: Math.floor(Date.now() / 1000) + 3600 }))}.signature`;
  authStore.getState().login(token, 'o@synthetic.invalid');
};

const fila = (nombre: string) => {
  const row = screen.getByText(nombre).closest('[data-articulo]');
  if (!(row instanceof HTMLElement)) throw new Error(`Sin fila para ${nombre}`);
  return within(row);
};

beforeEach(() => login('ROLE_ADMIN'));
afterEach(() => authStore.getState().logout());

describe('InventarioPage — qué se ve en cada fila', () => {
  it('muestra stock bajo con su mínimo, sin stock y archivado como texto visible', async () => {
    server.use(http.get(`${API}/inventario`, () => HttpResponse.json(paged([normal, bajo, sinStock, archivado]))));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });

    await screen.findByText('Pantalla OLED');
    expect(fila('Batería A52').getByText('Stock bajo · mín. 3')).toBeVisible();
    expect(fila('Cable USB-C').getByText('Sin stock')).toBeVisible();
    expect(fila('Display viejo').getByText('Archivado')).toBeVisible();
    expect(fila('Pantalla OLED').queryByText(/stock bajo|sin stock|archivado/i)).not.toBeInTheDocument();
  });

  it('oculta el encabezado de la tabla en mobile como Repuestos', async () => {
    server.use(http.get(`${API}/inventario`, () => HttpResponse.json(paged([normal]))));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });

    await screen.findByText('Pantalla OLED');
    const encabezado = screen.getByText('Precio', { selector: 'div' }).parentElement;
    expect(encabezado).toHaveClass('hidden', 'sm:flex');
  });

  it('en mobile resume stock, mínimo y precio en una línea legible', async () => {
    server.use(http.get(`${API}/inventario`, () => HttpResponse.json(paged([normal]))));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });

    await screen.findByText('Pantalla OLED');
    expect(fila('Pantalla OLED').getByText(/^Stock 6 · mín\. 2 · \$\s8\.500$/)).toBeInTheDocument();
  });
});

describe('InventarioPage — orden y vista en la URL', () => {
  it('pide al backend el orden elegido y lo guarda en la URL', async () => {
    const user = userEvent.setup();
    const sorts: Array<string | null> = [];
    server.use(
      http.get(`${API}/inventario`, ({ request }) => {
        sorts.push(new URL(request.url).searchParams.get('sort'));
        return HttpResponse.json(paged([normal]));
      }),
    );
    const { router } = renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');
    expect(sorts[0]).toBe('nombre,asc');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Ordenar' }), 'stock,asc');

    await waitFor(() => expect(sorts).toContain('stock,asc'));
    expect(new URLSearchParams(router.state.location.search).get('sort')).toBe('stock,asc');
  });

  it('Archivados pide archivados=true, se guarda en la URL y avisa qué significa', async () => {
    const user = userEvent.setup();
    const pedidos: Array<string | null> = [];
    server.use(
      http.get(`${API}/inventario`, ({ request }) => {
        const archivados = new URL(request.url).searchParams.get('archivados');
        pedidos.push(archivados);
        return HttpResponse.json(paged(archivados === 'true' ? [archivado] : [normal]));
      }),
    );
    const { router } = renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario?page=0'] });
    await screen.findByText('Pantalla OLED');
    expect(pedidos[0]).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Archivados' }));

    expect(await screen.findByText('Display viejo')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Archivados' })).toHaveAttribute('aria-pressed', 'true');
    expect(new URLSearchParams(router.state.location.search).get('vista')).toBe('archivados');
    expect(screen.getByText(/siguen en sus reparaciones, en sus ventas y en el historial/i)).toBeVisible();
  });

  it('hidrata la vista Archivados desde un deep link', async () => {
    const pedidos: Array<string | null> = [];
    server.use(
      http.get(`${API}/inventario`, ({ request }) => {
        pedidos.push(new URL(request.url).searchParams.get('archivados'));
        return HttpResponse.json(paged([archivado]));
      }),
    );
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario?vista=archivados'] });

    expect(await screen.findByText('Display viejo')).toBeVisible();
    expect(pedidos).toEqual(['true']);
  });

  it('una vista inválida vuelve a Activos', async () => {
    server.use(http.get(`${API}/inventario`, () => HttpResponse.json(paged([normal]))));
    const { router } = renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario?vista=otra'] });

    await screen.findByText('Pantalla OLED');
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(screen.getByRole('button', { name: 'Activos' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('Stock bajo usa /stock-bajo, filtra y ordena en el cliente y no pagina', async () => {
    const user = userEvent.setup();
    let pagedRequests = 0;
    server.use(
      http.get(`${API}/inventario`, () => {
        pagedRequests += 1;
        return HttpResponse.json(paged([normal]));
      }),
      http.get(`${API}/inventario/stock-bajo`, () => HttpResponse.json([
        { ...bajo, nombre: 'Batería A52' },
        { ...bajo, id: 6, nombre: 'Antena', stock: 1 },
      ])),
    );
    const { router } = renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');
    const antes = pagedRequests;

    await user.click(screen.getByRole('button', { name: 'Stock bajo' }));

    expect(await screen.findByText('Antena')).toBeVisible();
    expect(screen.getByText('Batería A52')).toBeVisible();
    expect(new URLSearchParams(router.state.location.search).get('vista')).toBe('stock-bajo');
    expect(screen.getByText(/se muestran todos juntos, sin páginas/i)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Siguiente' })).not.toBeInTheDocument();
    expect(pagedRequests).toBe(antes);

    // Orden por stock ascendente: Antena (1) antes que Batería (2).
    await user.selectOptions(screen.getByRole('combobox', { name: 'Ordenar' }), 'stock,asc');
    const nombres = screen.getAllByText(/^(Antena|Batería A52)$/).map((el) => el.textContent);
    expect(nombres).toEqual(['Antena', 'Batería A52']);

    await user.type(screen.getByRole('searchbox', { name: /buscar inventario/i }), 'anten');
    await waitFor(() => expect(screen.queryByText('Batería A52')).not.toBeInTheDocument(), { timeout: 1_000 });
    expect(screen.getByText('Antena')).toBeVisible();
  });

  it('Stock bajo sin artículos explica por qué', async () => {
    server.use(http.get(`${API}/inventario/stock-bajo`, () => HttpResponse.json([])));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario?vista=stock-bajo'] });

    expect(await screen.findByText('No hay artículos con stock bajo')).toBeVisible();
    expect(screen.getByText(/ningún artículo llegó a su stock mínimo/i)).toBeVisible();
  });

  it('Stock bajo con error permite reintentar', async () => {
    const user = userEvent.setup();
    let intentos = 0;
    server.use(
      http.get(`${API}/inventario/stock-bajo`, () => {
        intentos += 1;
        return intentos === 1 ? HttpResponse.json({ message: 'x' }, { status: 500 }) : HttpResponse.json([bajo]);
      }),
    );
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario?vista=stock-bajo'] });

    expect(await screen.findByText('No pudimos cargar el inventario.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Batería A52')).toBeVisible();
  });
});

describe('InventarioPage — acciones con motivo', () => {
  beforeEach(() => {
    server.use(http.get(`${API}/inventario`, () => HttpResponse.json(paged([normal, enUso, archivado]))));
  });

  it('Ajustar stock tiene su propio ícono, distinto del de agregar', async () => {
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');

    const ajustar = fila('Pantalla OLED').getByRole('button', { name: 'Ajustar stock' });
    const nuevo = screen.getByRole('button', { name: 'Nuevo artículo' });
    expect(ajustar.querySelector('svg path')?.getAttribute('d')).not.toBe(nuevo.querySelector('svg path')?.getAttribute('d'));
  });

  it('un artículo en uso no se elimina: el botón explica por qué antes de que haya error', async () => {
    const user = userEvent.setup();
    let borrados = 0;
    server.use(http.delete(`${API}/inventario/4`, () => { borrados += 1; return new HttpResponse(null, { status: 204 }); }));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Flex de carga');

    const eliminar = fila('Flex de carga').getByRole('button', { name: 'Eliminar' });
    expect(eliminar).toHaveAttribute('aria-disabled', 'true');
    expect(eliminar).toHaveAccessibleDescription('Está usado en reparaciones o ventas. Archivalo para sacarlo de la lista.');

    await user.click(eliminar);
    expect(fila('Flex de carga').getByRole('status')).toHaveTextContent('Está usado en reparaciones o ventas. Archivalo para sacarlo de la lista.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(borrados).toBe(0);
  });

  it('un archivado en uso explica que no se elimina sin sugerir archivarlo de nuevo', async () => {
    server.use(http.get(`${API}/inventario`, () => HttpResponse.json(paged([{ ...archivado, enUso: true }]))));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario?vista=archivados'] });
    await screen.findByText('Display viejo');

    expect(fila('Display viejo').getByRole('button', { name: 'Eliminar' })).toHaveAccessibleDescription(
      'Está usado en reparaciones o ventas, por eso no se puede eliminar.',
    );
  });

  it('quien no es administrador ve eliminar, archivar y reactivar deshabilitados con su motivo', async () => {
    authStore.getState().logout();
    login('ROLE_USER');
    const user = userEvent.setup();
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');

    const eliminar = fila('Pantalla OLED').getByRole('button', { name: 'Eliminar' });
    expect(eliminar).toHaveAttribute('aria-disabled', 'true');
    expect(eliminar).toHaveAccessibleDescription('Solo un administrador puede eliminar artículos.');
    expect(fila('Pantalla OLED').getByRole('button', { name: 'Archivar' }))
      .toHaveAccessibleDescription('Solo un administrador puede archivar artículos.');
    expect(fila('Display viejo').getByRole('button', { name: 'Reactivar' }))
      .toHaveAccessibleDescription('Solo un administrador puede reactivar artículos.');

    await user.click(eliminar);
    expect(fila('Pantalla OLED').getByRole('status')).toHaveTextContent('Solo un administrador puede eliminar artículos.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('eliminar dice que no se puede deshacer y borra al confirmar', async () => {
    const user = userEvent.setup();
    let borrado = false;
    server.use(http.delete(`${API}/inventario/1`, () => { borrado = true; return new HttpResponse(null, { status: 204 }); }));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');

    await user.click(fila('Pantalla OLED').getByRole('button', { name: 'Eliminar' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Eliminar artículo' });
    expect(dialogo).toHaveTextContent('Esta acción no se puede deshacer.');
    await user.click(within(dialogo).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => expect(borrado).toBe(true));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('si eliminar falla cierra el diálogo, muestra el aviso y no deja una promesa rechazada', async () => {
    const user = userEvent.setup();
    const sinManejar = vi.fn();
    process.on('unhandledRejection', sinManejar);
    server.use(
      http.delete(`${API}/inventario/1`, () => HttpResponse.json(
        { code: 'ARTICULO_EN_USO', message: 'en uso' },
        { status: 409 },
      )),
    );
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');

    await user.click(fila('Pantalla OLED').getByRole('button', { name: 'Eliminar' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Eliminar artículo' });
    await user.click(within(dialogo).getByRole('button', { name: 'Eliminar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await new Promise((resolve) => setTimeout(resolve, 20));
    process.off('unhandledRejection', sinManejar);
    expect(sinManejar).not.toHaveBeenCalled();
  });

  it('archivar explica qué pasa y recién archiva al confirmar', async () => {
    const user = userEvent.setup();
    let archivado1 = false;
    server.use(http.post(`${API}/inventario/1/archivo`, () => {
      archivado1 = true;
      return HttpResponse.json({ ...normal, activo: false });
    }));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');

    await user.click(fila('Pantalla OLED').getByRole('button', { name: 'Archivar' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Archivar artículo' });
    expect(dialogo).toHaveTextContent('"Pantalla OLED" deja de aparecer en la lista, al vender y al elegir repuestos.');
    expect(dialogo).toHaveTextContent('Sigue en sus reparaciones, en sus ventas y en el historial, y lo podés reactivar cuando quieras.');
    expect(archivado1).toBe(false);

    await user.click(within(dialogo).getByRole('button', { name: 'Archivar' }));
    await waitFor(() => expect(archivado1).toBe(true));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('si archivar falla cierra el diálogo sin promesa rechazada', async () => {
    const user = userEvent.setup();
    const sinManejar = vi.fn();
    process.on('unhandledRejection', sinManejar);
    server.use(http.post(`${API}/inventario/1/archivo`, () => HttpResponse.json({ message: 'x' }, { status: 500 })));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');

    await user.click(fila('Pantalla OLED').getByRole('button', { name: 'Archivar' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Archivar artículo' });
    await user.click(within(dialogo).getByRole('button', { name: 'Archivar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await new Promise((resolve) => setTimeout(resolve, 20));
    process.off('unhandledRejection', sinManejar);
    expect(sinManejar).not.toHaveBeenCalled();
  });

  it('reactivar vuelve a activar el artículo con un solo paso', async () => {
    const user = userEvent.setup();
    let reactivado = false;
    server.use(http.delete(`${API}/inventario/5/archivo`, () => {
      reactivado = true;
      return HttpResponse.json({ ...archivado, activo: true });
    }));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Display viejo');

    expect(fila('Display viejo').queryByRole('button', { name: 'Archivar' })).not.toBeInTheDocument();
    await user.click(fila('Display viejo').getByRole('button', { name: 'Reactivar' }));

    await waitFor(() => expect(reactivado).toBe(true));
  });

  it('Movimientos abre el historial del artículo', async () => {
    const user = userEvent.setup();
    server.use(http.get(`${API}/inventario/1/movimientos`, () => HttpResponse.json(paged([]))));
    renderWithProviders(<InventarioPage />, { initialEntries: ['/inventario'] });
    await screen.findByText('Pantalla OLED');

    await user.click(fila('Pantalla OLED').getByRole('button', { name: 'Movimientos' }));

    expect(await screen.findByRole('dialog', { name: /Movimientos · Pantalla OLED/ })).toBeVisible();
  });
});
