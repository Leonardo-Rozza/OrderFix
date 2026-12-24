import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { entrarComo } from '../test/entrarComo';
import { renderWithProviders } from '../test/renderWithProviders';
import { API, server } from '../test/server';
import { OrganizarCategoriasModal } from './OrganizarCategoriasModal';

const articulo = (id: number, nombre: string, categoria: string | null = null) => ({
  id, nombre, categoria, descripcion: null, sku: null, precio: 1000, costo: null, stock: 1, stockMinimo: 0, activo: true, stockBajo: false,
});

let pedidos: URLSearchParams[] = [];
let guardados: unknown[] = [];
let lista = [articulo(1, 'Funda A'), articulo(2, 'Funda B'), articulo(3, 'Cable')];

beforeEach(() => {
  entrarComo('ROLE_ADMIN');
  pedidos = [];
  guardados = [];
  lista = [articulo(1, 'Funda A'), articulo(2, 'Funda B'), articulo(3, 'Cable')];
  server.use(
    http.get(`${API}/inventario/categorias`, () => HttpResponse.json([{ nombre: 'Cables', articulos: 1 }, { nombre: 'Fundas', articulos: 9 }])),
    http.get(`${API}/inventario`, ({ request }) => {
      pedidos.push(new URL(request.url).searchParams);
      return HttpResponse.json({ content: lista, page: { number: 0, size: 100, totalElements: lista.length, totalPages: 1 } });
    }),
    http.put(`${API}/inventario/categorias`, async ({ request }) => {
      const body = await request.json() as { articuloIds: number[]; categoria: string | null };
      guardados.push(body);
      lista = lista.filter(({ id }) => !body.articuloIds.includes(id));
      return HttpResponse.json({ actualizados: body.articuloIds.length, categoria: body.categoria });
    }),
  );
});

const abrir = () => {
  renderWithProviders(<OrganizarCategoriasModal onClose={vi.fn()} />);
  return userEvent.setup();
};

describe('OrganizarCategoriasModal', () => {
  it('arranca con los que no tienen categoría y pone varios juntos', async () => {
    const user = abrir();
    await user.click(await screen.findByRole('checkbox', { name: 'Funda A' }));
    expect(pedidos[0].get('sinCategoria')).toBe('true');
    const guardar = screen.getByRole('button', { name: 'Guardar categoría' });
    expect(guardar).toBeDisabled();
    expect(screen.getByText('Elegí o escribí la categoría.')).toBeVisible();

    await user.click(screen.getByRole('checkbox', { name: 'Funda B' }));
    // Las que más se usan van primero.
    const usadas = within(screen.getByRole('group', { name: 'Categorías que ya usás' })).getAllByRole('button');
    expect(usadas.map((b) => b.textContent)).toEqual(['Fundas', 'Cables']);
    await user.click(usadas[0]);
    expect(screen.getByText('Van a Fundas: 2 artículos.')).toBeVisible();
    await user.click(guardar);

    await waitFor(() => expect(guardados).toEqual([{ articuloIds: [1, 2], categoria: 'Fundas' }]));
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Funda A' })).not.toBeInTheDocument());
    expect(screen.getByRole('checkbox', { name: 'Cable' })).not.toBeChecked();
  });

  it('marca todos los de una búsqueda y olvida lo marcado que ya no se ve', async () => {
    const user = abrir();
    await user.click(await screen.findByRole('checkbox', { name: 'Cable' }));
    lista = [articulo(1, 'Funda A'), articulo(2, 'Funda B')];
    await user.type(screen.getByRole('searchbox', { name: 'Buscar artículos para categorizar' }), 'funda');
    await user.click(await screen.findByRole('checkbox', { name: 'Marcar los 2' }));
    await user.type(screen.getByRole('textbox', { name: 'Categoría' }), 'Accesorios');
    await user.click(screen.getByRole('button', { name: 'Guardar categoría' }));
    await waitFor(() => expect(guardados).toEqual([{ articuloIds: [1, 2], categoria: 'Accesorios' }]));
    expect(pedidos.at(-1)?.get('q')).toBe('funda');
  });

  it('en Todos se ve la que tiene cada uno y se puede quitar', async () => {
    lista = [articulo(1, 'Funda A', 'Fundas')];
    const user = abrir();
    await user.click(screen.getByRole('button', { name: 'Todos' }));
    await user.click(await screen.findByRole('checkbox', { name: /Funda A/ }));
    await user.click(screen.getByRole('button', { name: 'Quitar la categoría' }));
    await waitFor(() => expect(guardados).toEqual([{ articuloIds: [1], categoria: null }]));
    expect(pedidos.at(-1)?.has('sinCategoria')).toBe(false);
  });
});
