import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Cliente } from '../types';
import type { Equipo } from '../../equipos';

const { useEquiposPorClienteQueryMock, refetchEquipos } = vi.hoisted(() => ({
  useEquiposPorClienteQueryMock: vi.fn(),
  refetchEquipos: vi.fn(),
}));

vi.mock('../../equipos/api/equipos.queries', () => ({
  useEquiposPorClienteQuery: useEquiposPorClienteQueryMock,
}));

import { ClienteFichaModal } from './ClienteFichaModal';
import { MOTIVO_CLIENTE_CON_EQUIPOS, MOTIVO_ELIMINAR_CLIENTE_SOLO_ADMIN } from '../../../config/clientesReglas';

const cliente: Cliente = {
  id: 4,
  nombre: 'Ana',
  apellido: 'Pérez',
  telefono: '1122334455',
  email: 'ana@example.com',
  direccion: null,
};

const equipo: Equipo = {
  tipo: 'CELULAR',
  id: 9,
  marca: 'Samsung',
  modelo: 'S24',
  imei: null,
  color: null,
  descripcion: null,
  clienteId: cliente.id,
};

const props = {
  isOpen: true,
  cliente,
  onClose: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
  onNuevoEquipo: vi.fn(),
};

describe('ClienteFichaModal — estados de equipos', () => {
  beforeEach(() => {
    refetchEquipos.mockReset();
    props.onNuevoEquipo.mockReset();
  });

  it('muestra carga local y deja agregar equipo, que solo necesita al cliente', () => {
    useEquiposPorClienteQueryMock.mockReturnValue({
      data: undefined,
      isPending: true,
      isError: false,
      isSuccess: false,
      refetch: refetchEquipos,
    });

    render(<ClienteFichaModal {...props} />);

    expect(screen.getByRole('status')).toHaveTextContent('Cargando equipos');
    expect(screen.queryByText('Este cliente todavía no tiene equipos.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Agregar equipo/i })).toBeEnabled();
  });

  it('muestra un error local, conserva el vacío oculto y permite reintentar', async () => {
    const user = userEvent.setup();
    useEquiposPorClienteQueryMock.mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      isSuccess: false,
      refetch: refetchEquipos,
    });

    render(<ClienteFichaModal {...props} />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('No pudimos cargar los equipos del cliente.');
    expect(screen.queryByText('Este cliente todavía no tiene equipos.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Agregar equipo/i })).toBeEnabled();

    await user.click(within(alert).getByRole('button', { name: 'Reintentar' }));
    expect(refetchEquipos).toHaveBeenCalledTimes(1);
  });

  it('anuncia ausencia real y habilita agregar con un éxito vacío', () => {
    useEquiposPorClienteQueryMock.mockReturnValue({
      data: [] as Equipo[],
      isPending: false,
      isError: false,
      isSuccess: true,
      refetch: refetchEquipos,
    });

    render(<ClienteFichaModal {...props} />);

    expect(screen.getByText('Este cliente todavía no tiene equipos.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Agregar equipo/i })).toBeEnabled();
  });

  it('renderiza los equipos recibidos sin mostrar el estado vacío', () => {
    useEquiposPorClienteQueryMock.mockReturnValue({
      data: [equipo],
      isPending: false,
      isError: false,
      isSuccess: true,
      refetch: refetchEquipos,
    });

    render(<ClienteFichaModal {...props} />);

    expect(screen.getByText('Samsung S24')).toBeInTheDocument();
    expect(screen.queryByText('Este cliente todavía no tiene equipos.')).not.toBeInTheDocument();
  });
});

describe('ClienteFichaModal — eliminar', () => {
  const loaded = (data: Equipo[]) => useEquiposPorClienteQueryMock.mockReturnValue({
    data, isPending: false, isError: false, isSuccess: true, refetch: refetchEquipos,
  });

  beforeEach(() => {
    props.onDelete.mockReset();
  });

  it('con equipos cargados Eliminar explica por qué no se puede y no actúa', async () => {
    const user = userEvent.setup();
    loaded([equipo]);
    render(<ClienteFichaModal {...props} cliente={{ ...cliente, equiposCount: 1 }} />);

    const eliminar = screen.getByRole('button', { name: 'Eliminar' });
    expect(eliminar).toHaveAttribute('aria-disabled', 'true');
    expect(eliminar).toHaveAccessibleDescription(MOTIVO_CLIENTE_CON_EQUIPOS);
    await user.click(eliminar);

    expect(props.onDelete).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(MOTIVO_CLIENTE_CON_EQUIPOS);
  });

  it('usa la lista de equipos cuando la ficha no trae el contador', async () => {
    const user = userEvent.setup();
    loaded([equipo]);
    render(<ClienteFichaModal {...props} />);

    await user.click(screen.getByRole('button', { name: 'Eliminar' }));

    expect(props.onDelete).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(MOTIVO_CLIENTE_CON_EQUIPOS);
  });

  it('sin equipos y siendo administrador pide confirmar', async () => {
    const user = userEvent.setup();
    loaded([]);
    render(<ClienteFichaModal {...props} cliente={{ ...cliente, equiposCount: 0 }} />);

    await user.click(screen.getByRole('button', { name: 'Eliminar' }));

    expect(props.onDelete).toHaveBeenCalledTimes(1);
  });

  it('un no administrador ve Eliminar con el motivo de permisos', async () => {
    const user = userEvent.setup();
    loaded([]);
    render(<ClienteFichaModal {...props} canDelete={false} />);

    await user.click(screen.getByRole('button', { name: 'Eliminar' }));

    expect(props.onDelete).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent(MOTIVO_ELIMINAR_CLIENTE_SOLO_ADMIN);
  });
});
