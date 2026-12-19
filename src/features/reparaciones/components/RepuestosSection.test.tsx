import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Repuesto } from '../../../types';
import { RepuestosSection } from './RepuestosSection';

const repuesto = { id: 1, nombre: 'Pantalla', precio: 10000 } as Repuesto;

const renderSection = (noSeCobran?: boolean, repuestos: Repuesto[] = [repuesto], totalServidor: number | null | undefined = 10000) =>
  render(
    <RepuestosSection
      repuestos={repuestos}
      totalServidor={totalServidor}
      pending={false}
      error={false}
      success
      editable={false}
      isAdmin
      noSeCobran={noSeCobran}
      onRetry={vi.fn()}
      onAgregar={vi.fn()}
      onEditar={vi.fn()}
      onEliminar={vi.fn()}
    />,
  );

describe('RepuestosSection — orden cancelada', () => {
  it('avisa que los repuestos no se cobran', () => {
    renderSection(true);
    expect(screen.getByText('No se cobran: la reparación se canceló.')).toBeVisible();
  });

  it('el total de repuestos aclara que no se cobra', () => {
    renderSection(true);
    expect(screen.getByText('Repuestos usados (no se cobran)')).toBeVisible();
    expect(screen.queryByText('Total repuestos')).not.toBeInTheDocument();
  });

  it('sin la marca no muestra el aviso', () => {
    renderSection();
    expect(screen.queryByText(/No se cobran/)).not.toBeInTheDocument();
  });
});

describe('RepuestosSection — cantidad e inventario', () => {
  const delInventario = { id: 2, nombre: 'Batería', precio: 1000, cantidad: 2, articuloId: 9, stockDevuelto: false } as Repuesto;
  const aMano = { id: 3, nombre: 'Cable', precio: 500, cantidad: null, articuloId: null } as Repuesto;

  it('muestra la cantidad por el precio unitario y el importe de la línea', () => {
    renderSection(false, [delInventario]);

    expect(screen.getByText(/^2 × \$\s?1\.000$/)).toBeVisible();
    expect(screen.getAllByText(/^\$\s?2\.000$/).length).toBeGreaterThan(0);
  });

  it('un repuesto de una sola unidad no repite la cuenta', () => {
    renderSection(false, [aMano]);

    expect(screen.queryByText(/×/)).not.toBeInTheDocument();
    expect(screen.getByText(/^\$\s?500$/)).toBeVisible();
  });

  it('marca los repuestos que vienen del inventario y no los cargados a mano', () => {
    renderSection(false, [delInventario, aMano]);

    expect(screen.getAllByText('Del inventario')).toHaveLength(1);
  });

  it('suma el total local multiplicando por la cantidad cuando el backend no lo informa', () => {
    renderSection(false, [delInventario, aMano], null);

    // 2 × 1.000 + 500
    expect(screen.getByText('Total repuestos').nextElementSibling).toHaveTextContent(/\$\s?2\.500/);
  });

  it('en una orden cancelada dice qué repuestos volvieron al stock y cuáles no', () => {
    const devuelto = { ...delInventario, id: 4, nombre: 'Tapa', stockDevuelto: true } as Repuesto;
    renderSection(true, [devuelto, delInventario, aMano]);

    expect(screen.getAllByText('Devuelto al stock')).toHaveLength(1);
    expect(screen.getAllByText('No volvió al stock')).toHaveLength(1);
    expect(screen.getByText('No se cobran: la reparación se canceló.')).toBeVisible();
  });

  it('en una orden abierta no habla de devoluciones', () => {
    renderSection(false, [delInventario]);

    expect(screen.queryByText(/Devuelto al stock|No volvió al stock/)).not.toBeInTheDocument();
  });
});

describe('RepuestosSection — costo', () => {
  const conCosto = { id: 4, nombre: 'Módulo', precio: 20000, cantidad: 2, costo: 7000.5, articuloId: 9, stockDevuelto: false } as Repuesto;
  const renderCosto = (props: { editable: boolean; isAdmin?: boolean; repuesto?: Repuesto }) => {
    const onCambiarCosto = vi.fn();
    render(
      <RepuestosSection
        repuestos={[props.repuesto ?? conCosto]} totalServidor={40000} pending={false} error={false} success
        editable={props.editable} isAdmin={props.isAdmin ?? true} onRetry={vi.fn()} onAgregar={vi.fn()}
        onEditar={vi.fn()} onEliminar={vi.fn()} onCambiarCosto={onCambiarCosto}
      />,
    );
    return onCambiarCosto;
  };

  it('en una reparación cerrada el administrador ve el costo y lo puede corregir', async () => {
    const onCambiarCosto = renderCosto({ editable: false });
    expect(screen.getByText(/^Costo por unidad: \$/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar costo de Módulo' }));
    expect(onCambiarCosto).toHaveBeenCalledWith(conCosto);
  });

  it('si la reparación se puede editar, el costo se cambia desde Editar', () => {
    renderCosto({ editable: true });
    expect(screen.getByText(/^Costo por unidad: \$/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Cambiar costo/ })).not.toBeInTheDocument();
  });

  it('un empleado no ve ningún costo', () => {
    renderCosto({ editable: false, isAdmin: false });
    expect(screen.queryByText(/Costo/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /costo/i })).not.toBeInTheDocument();
  });

  it('sin costo cargado no repite el pedido que ya hace la tarjeta Ganancia', () => {
    renderCosto({ editable: false, repuesto: { ...conCosto, costo: null } });
    expect(screen.queryByText(/Costo/)).not.toBeInTheDocument();
  });
});
