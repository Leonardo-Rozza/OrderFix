import { describe, expect, it } from 'vitest';
import { dolaresAPesos, fechaCorta, formatPesos, formatUsd, precioSugerido, textoConversion } from './precios';

const sinEspacios = (texto: string) => texto.replace(/\u00a0/g, ' ');

describe('dolaresAPesos', () => {
  it('convierte a centavos', () => {
    expect(dolaresAPesos(20, 1649.18)).toBe(32983.6);
    expect(dolaresAPesos(1, 1649.18)).toBe(1649.18);
    expect(dolaresAPesos(0, 1649.18)).toBe(0);
  });

  it('redondea medio hacia arriba', () => {
    // 0,01 x 1.005 = 10,05 exacto; 0,05 x 10,10 = 0,505 -> 0,51
    expect(dolaresAPesos(0.05, 10.1)).toBe(0.51);
    // 1,5 x 0,01... el producto en centavos de peso es 0,0150 -> 0,02
    expect(dolaresAPesos(1.5, 0.01)).toBe(0.02);
    expect(dolaresAPesos(0.5, 0.01)).toBe(0.01);
  });

  it('no arrastra el error del punto flotante', () => {
    // 0,1 + 0,2 = 0.30000000000000004
    expect(dolaresAPesos(0.1 + 0.2, 1000)).toBe(300);
    expect(dolaresAPesos(1.1, 1.1)).toBe(1.21);
    expect(dolaresAPesos(9999.99, 9999.99)).toBe(99999800);
    expect(dolaresAPesos(19.99, 1649.18)).toBe(32967.11);
  });
});

describe('precioSugerido', () => {
  it('cumple los ejemplos del contrato', () => {
    expect(precioSugerido(33000, 40)).toBe(46200);
    expect(precioSugerido(32983.6, 40)).toBe(46200);
    expect(precioSugerido(100, 0)).toBe(100);
    expect(precioSugerido(100.01, 0)).toBe(200);
  });

  it('no suma un escalón cuando el resultado ya es múltiplo de 100', () => {
    expect(precioSugerido(10000, 40)).toBe(14000);
    expect(precioSugerido(50000, 0)).toBe(50000);
  });

  it('no se deja engañar por el punto flotante', () => {
    expect(precioSugerido(0.1 + 0.2, 0)).toBe(100);
    // 1000 x 1,1 = 1100.0000000000002 en punto flotante: no debe saltar al escalón de 1200
    expect(precioSugerido(100, 10)).toBe(200);
    expect(precioSugerido(1000, 10)).toBe(1100);
    expect(precioSugerido(33333.33, 12.5)).toBe(37500);
  });

  it('acepta recargos con decimales', () => {
    expect(precioSugerido(10000, 0.01)).toBe(10100);
    expect(precioSugerido(1000, 1000)).toBe(11000);
  });

  it('sin costo o sin recargo no hay sugerencia', () => {
    expect(precioSugerido(0, 40)).toBeNull();
    expect(precioSugerido(null, 40)).toBeNull();
    expect(precioSugerido(undefined, 40)).toBeNull();
    expect(precioSugerido(Number.NaN, 40)).toBeNull();
    expect(precioSugerido(-5, 40)).toBeNull();
    expect(precioSugerido(33000, null)).toBeNull();
    expect(precioSugerido(33000, undefined)).toBeNull();
    expect(precioSugerido(33000, Number.NaN)).toBeNull();
  });
});

describe('formatos', () => {
  it('muestra los dólares con centavos solo si los tienen', () => {
    expect(formatUsd(20)).toBe('US$\u00a020');
    expect(formatUsd(20.5)).toBe('US$\u00a020,50');
    expect(formatUsd(1234.56)).toBe('US$\u00a01.234,56');
  });

  it('muestra los pesos con el signo pegado al número: el renglón nunca los corta', () => {
    expect(formatPesos(46200)).toBe('$\u00a046.200');
    expect(formatPesos(32983.6)).toBe('$\u00a032.983,60');
  });

  it('abrevia la fecha a día/mes', () => {
    expect(fechaCorta('2026-12-18')).toBe('18/12');
    expect(fechaCorta('2026-01-05')).toBe('05/01');
  });

  it('arma la línea de conversión', () => {
    expect(sinEspacios(textoConversion(20, { valor: 1649.18, fecha: '2026-12-18' }))).toBe(
      'US$ 20 × $ 1.649,18 = $ 32.983,60. Dólar del 18/12.',
    );
  });
});
