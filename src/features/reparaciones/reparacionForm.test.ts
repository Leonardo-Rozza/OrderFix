import { describe, expect, it } from 'vitest';
import {
  cambioDeTecnico,
  credencialEditada,
  ordenTrabajo,
  payloadDeIngresoRapido,
  valoresDeAlta,
} from './reparacionForm';
import type { Reparacion } from './types';

const orden = { id: 7, equipoId: 3, estado: 'EN_PROCESO', tecnicoId: 4 } as Reparacion;

describe('credencialEditada', () => {
  it('omite el secreto cuando el formulario no lo conoce y el campo está vacío', () => {
    expect(credencialEditada('  ', undefined)).toBeUndefined();
    expect(credencialEditada(' 1234 ', undefined)).toBe('1234');
  });

  it('omite lo que no cambió y manda vacío sólo si se borró a propósito', () => {
    expect(credencialEditada('1234', '1234')).toBeUndefined();
    expect(credencialEditada('', '1234')).toBe('');
    expect(credencialEditada('9999', '1234')).toBe('9999');
  });
});

describe('cambioDeTecnico', () => {
  const data = (tecnicoId: number) => ({ ...valoresDeAlta('2026-01-01'), tecnicoId });

  it('no toca el técnico si quien guarda no puede asignar', () => {
    expect(cambioDeTecnico(data(9), orden, false)).toBeUndefined();
  });

  it('omite el campo sin cambios, reasigna o desasigna', () => {
    expect(cambioDeTecnico(data(4), orden, true)).toBeUndefined();
    expect(cambioDeTecnico(data(9), orden, true)).toBe(9);
    expect(cambioDeTecnico(data(Number.NaN), orden, true)).toBeNull();
  });
});

describe('ordenTrabajo y payloads', () => {
  it('al crear manda los secretos escritos y omite los vacíos', () => {
    const data = { ...valoresDeAlta('2026-01-01'), pinDesbloqueo: '1234', patronDesbloqueo: '' };
    const resultado = ordenTrabajo(data, { editing: null, tecnicoId: undefined });
    expect(resultado.pinDesbloqueo).toBe('1234');
    expect(resultado.patronDesbloqueo).toBeUndefined();
  });

  it('al entregar nunca manda los secretos', () => {
    const data = { ...valoresDeAlta('2026-01-01'), pinDesbloqueo: '1234' };
    expect(ordenTrabajo(data, { editing: null, tecnicoId: undefined }, true).pinDesbloqueo).toBeUndefined();
  });

  it('la cuenta vinculada sólo conserva "conoce las credenciales" si hay cuenta', () => {
    const data = { ...valoresDeAlta('2026-01-01'), tieneCuentaVinculada: 'NINGUNA' as const, clienteConoceCredenciales: true };
    expect(ordenTrabajo(data, { editing: null, tecnicoId: undefined }).clienteConoceCredenciales).toBe(false);
  });

  it('el ingreso rápido recorta nombre, teléfono, marca y modelo', () => {
    const data = {
      ...valoresDeAlta('2026-01-01'),
      clienteNombre: ' Ana ',
      clienteTelefono: ' 1155551234 ',
      marca: ' Apple ',
      modelo: ' iPhone ',
      descripcionProblema: 'No carga',
    };
    const payload = payloadDeIngresoRapido(data, ordenTrabajo(data, { editing: null, tecnicoId: undefined }));
    expect(payload).toMatchObject({
      clienteNombre: 'Ana',
      clienteTelefono: '1155551234',
      equipoMarca: 'Apple',
      equipoModelo: 'iPhone',
      fechaIngreso: '2026-01-01',
    });
  });
});
