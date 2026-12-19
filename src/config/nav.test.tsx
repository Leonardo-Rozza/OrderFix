import { describe, expect, it } from 'vitest';
import { accountMenuSections, isNavItemVisible, navItems, topBarSections } from './nav';

describe('desktop nav groups', () => {
  it('splits sections between the top bar and the account menu without overlap', () => {
    const top = topBarSections.map((i) => i.key);
    const menu = accountMenuSections.map((i) => i.key);
    expect(top).toEqual(['dashboard', 'reparaciones', 'clientes', 'equipos', 'repuestos', 'caja', 'ganancias', 'inventario']);
    expect(menu).toEqual(['planes', 'cuenta', 'usuarios']);
    expect(top.some((k) => menu.includes(k))).toBe(false);
  });
});

describe('isNavItemVisible — Cobros', () => {
  const caja = navItems.find((item) => item.key === 'caja')!;
  const funciones = { inventario: true, cobros: true };

  it.each([
    { isAdmin: true, empleadosVenCaja: false, visible: true },
    { isAdmin: false, empleadosVenCaja: false, visible: false },
    { isAdmin: false, empleadosVenCaja: true, visible: true },
  ])('admin=$isAdmin, interruptor=$empleadosVenCaja → visible=$visible', ({ isAdmin, empleadosVenCaja, visible }) => {
    expect(isNavItemVisible(caja, { isAdmin, funciones, empleadosVenCaja })).toBe(visible);
  });

  it('sin la función PRO nadie la ve', () => {
    expect(isNavItemVisible(caja, { isAdmin: true, funciones: { inventario: true, cobros: false }, empleadosVenCaja: true })).toBe(false);
  });

  it('en solo lectura se ve aunque la función PRO esté apagada', () => {
    const apagadas = { inventario: false, cobros: false };
    const inventario = navItems.find((item) => item.key === 'inventario')!;
    expect(isNavItemVisible(caja, { isAdmin: true, funciones: apagadas, soloLectura: true })).toBe(true);
    expect(isNavItemVisible(inventario, { isAdmin: true, funciones: apagadas, soloLectura: true })).toBe(true);
    expect(isNavItemVisible(inventario, { isAdmin: true, funciones: apagadas, soloLectura: false })).toBe(false);
    expect(isNavItemVisible(caja, { isAdmin: false, funciones: apagadas, soloLectura: true })).toBe(false);
  });

  it('el resto de las secciones no depende del interruptor', () => {
    const inventario = navItems.find((item) => item.key === 'inventario')!;
    expect(isNavItemVisible(inventario, { isAdmin: false, funciones })).toBe(true);
  });
});

describe('isNavItemVisible — Ganancias', () => {
  const ganancias = navItems.find((item) => item.key === 'ganancias')!;
  const apagadas = { inventario: false, cobros: false };

  it('va justo después de Cobros y apunta a /ganancias', () => {
    const keys = navItems.map((item) => item.key);
    expect(keys.indexOf('ganancias')).toBe(keys.indexOf('caja') + 1);
    expect(ganancias.path).toBe('/ganancias');
    expect(ganancias.soon).toBeUndefined();
    expect(keys).not.toContain('reportes');
  });

  it('solo la ve un administrador, sin depender del plan', () => {
    expect(isNavItemVisible(ganancias, { isAdmin: true, funciones: apagadas })).toBe(true);
    expect(isNavItemVisible(ganancias, { isAdmin: false, funciones: { inventario: true, cobros: true }, empleadosVenCaja: true })).toBe(false);
  });
});
