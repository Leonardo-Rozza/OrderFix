import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GananciaCard } from './GananciaCard';
import type { GananciaReparacion, Reparacion } from '../types';

const ganancia = (cambios: Partial<GananciaReparacion> = {}): GananciaReparacion => ({
  total: 50000, costoRepuestos: 18000, ganancia: 32000, repuestosSinCosto: [], ...cambios,
});

const reparacion = (cambios: Partial<Reparacion> = {}): Reparacion => ({
  id: 7, equipoId: 3, descripcionProblema: 'No enciende', estado: 'ENTREGADO',
  precioEstimado: 45000, precioFinal: 50000, fechaIngreso: null, fechaEstimadaEntrega: null, fechaEntrega: null,
  total: 50000, saldo: 0, editable: false,
  ganancia: ganancia(),
  ...cambios,
});

const mostrar = (cambios: Partial<Reparacion> = {}, onCargarCosto = vi.fn()) => {
  render(<GananciaCard reparacion={reparacion(cambios)} onCargarCosto={onCargarCosto} />);
  return { tarjeta: screen.getByRole('region', { name: 'Ganancia' }), onCargarCosto };
};

describe('GananciaCard', () => {
  it('con todos los costos muestra total, costo de repuestos y la ganancia destacada', () => {
    const { tarjeta } = mostrar();
    expect(within(tarjeta).getByText('Total a cobrar').parentElement).toHaveTextContent('$ 50.000');
    expect(within(tarjeta).getByText('Costo de repuestos').parentElement).toHaveTextContent('$ 18.000');
    const fila = within(tarjeta).getByTestId('ganancia-resultado');
    expect(fila).toHaveTextContent('Ganancia');
    expect(fila).toHaveTextContent('$ 32.000');
    expect(tarjeta).toHaveTextContent('Solo la ven los administradores. No incluye gastos fijos como alquiler o sueldos.');
    expect(within(tarjeta).queryByRole('button')).not.toBeInTheDocument();
  });

  it('una pérdida se llama Pérdida, muestra el monto sin signo y no depende solo del color', () => {
    const { tarjeta } = mostrar({ ganancia: ganancia({ costoRepuestos: 60000, ganancia: -10000 }) });
    const fila = within(tarjeta).getByTestId('ganancia-resultado');
    expect(fila).toHaveTextContent('Pérdida');
    expect(fila).not.toHaveTextContent('Ganancia');
    expect(fila).toHaveTextContent('$ 10.000');
    expect(fila).not.toHaveTextContent('-');
  });

  it('una ganancia de cero es una ganancia, no una pérdida ni un faltante', () => {
    const { tarjeta } = mostrar({ ganancia: ganancia({ costoRepuestos: 50000, ganancia: 0 }) });
    const fila = within(tarjeta).getByTestId('ganancia-resultado');
    expect(fila).toHaveTextContent('Ganancia');
    expect(fila).toHaveTextContent('$ 0');
    expect(tarjeta).not.toHaveTextContent('Falta');
  });

  it('respeta los centavos del costo', () => {
    const { tarjeta } = mostrar({ ganancia: ganancia({ costoRepuestos: 1234.5, ganancia: 48765.5 }) });
    expect(tarjeta).toHaveTextContent('$ 1.234,50');
    expect(tarjeta).toHaveTextContent('$ 48.765,50');
  });

  describe('cuando falta el costo de algún repuesto', () => {
    const faltantes = [
      { id: 11, nombre: 'Módulo OLED', cantidad: 2, costoSugerido: 7000 },
      { id: 12, nombre: 'Batería', cantidad: 1, costoSugerido: null },
    ];

    it('no inventa una ganancia: lo explica y ofrece cargar cada costo con el nombre del repuesto', async () => {
      const user = userEvent.setup();
      const { tarjeta, onCargarCosto } = mostrar({ ganancia: ganancia({ ganancia: null, costoRepuestos: 3000, repuestosSinCosto: faltantes }) });

      expect(tarjeta).toHaveTextContent('Faltan los costos de 2 repuestos para calcular la ganancia.');
      expect(within(tarjeta).queryByTestId('ganancia-resultado')).not.toBeInTheDocument();
      expect(tarjeta).not.toHaveTextContent('Costo de repuestos');
      expect(tarjeta).not.toHaveTextContent('$ 3.000');
      expect(within(tarjeta).getByText('Total a cobrar').parentElement).toHaveTextContent('$ 50.000');

      expect(within(tarjeta).getByText('Módulo OLED')).toBeVisible();
      await user.click(within(tarjeta).getByRole('button', { name: 'Cargar costo de Batería' }));
      expect(onCargarCosto).toHaveBeenCalledWith(faltantes[1]);
      expect(within(tarjeta).getAllByRole('button', { name: /Cargar costo de/ })).toHaveLength(2);
    });

    it('con uno solo habla en singular', () => {
      const { tarjeta } = mostrar({ ganancia: ganancia({ ganancia: null, repuestosSinCosto: [faltantes[0]] }) });
      expect(tarjeta).toHaveTextContent('Falta el costo de 1 repuesto para calcular la ganancia.');
    });
  });

  it('mientras la reparación se puede editar avisa que es una estimación', () => {
    const { tarjeta } = mostrar({ estado: 'EN_PROCESO', editable: true });
    expect(tarjeta).toHaveTextContent('Estimada: puede cambiar hasta que cierres la reparación.');
  });

  it('cerrada no dice que sea estimada', () => {
    const { tarjeta } = mostrar();
    expect(tarjeta).not.toHaveTextContent('Estimada');
  });

  it('si falta cobrar, lo dice con el monto', () => {
    const { tarjeta } = mostrar({ saldo: 12500.5 });
    expect(tarjeta).toHaveTextContent('Todavía falta cobrar $ 12.500,50.');
  });

  it('sin saldo pendiente no menciona cobros', () => {
    const { tarjeta } = mostrar({ saldo: 0 });
    expect(tarjeta).not.toHaveTextContent('falta cobrar');
  });

  it('sin ningún precio pide cargarlo en vez de mostrar un número engañoso', () => {
    const { tarjeta } = mostrar({
      precioEstimado: null, precioFinal: null, total: 0,
      ganancia: ganancia({ total: 0, costoRepuestos: 0, ganancia: 0 }),
    });
    expect(tarjeta).toHaveTextContent('Cargá un precio para ver la ganancia.');
    expect(within(tarjeta).queryByTestId('ganancia-resultado')).not.toBeInTheDocument();
    expect(tarjeta).toHaveTextContent('Solo la ven los administradores.');
  });

  it('un precio de cero puesto a propósito sí muestra la cuenta', () => {
    const { tarjeta } = mostrar({
      precioEstimado: null, precioFinal: 0, total: 0,
      ganancia: ganancia({ total: 0, costoRepuestos: 0, ganancia: 0 }),
    });
    expect(tarjeta).not.toHaveTextContent('Cargá un precio');
    expect(within(tarjeta).getByTestId('ganancia-resultado')).toHaveTextContent('$ 0');
  });
});
