import { describe, expect, it } from 'vitest';
import { accountMenuSections, isNavItemActive, isNavItemVisible, navItems, topBarSections } from './nav';

describe('desktop nav groups', () => {
  it('splits sections between the top bar and the account menu without overlap', () => {
    const top = topBarSections.map((i) => i.key);
    const menu = accountMenuSections.map((i) => i.key);
    expect(top).toEqual(['dashboard', 'reparaciones', 'clientes', 'equipos', 'repuestos', 'ventas', 'salidas', 'numeros', 'inventario']);
    expect(menu).toEqual(['planes', 'cuenta', 'usuarios']);
    expect(top.some((k) => menu.includes(k))).toBe(false);
  });
});

describe('isNavItemVisible — Números', () => {
  const caja = navItems.find((item) => item.key === 'numeros')!;
  const funciones = { inventario: true, cobros: true };

  it.each([
    { isAdmin: true, empleadosVenCaja: false, visible: true },
    { isAdmin: false, empleadosVenCaja: false, visible: false },
    { isAdmin: false, empleadosVenCaja: true, visible: true },
  ])('admin=$isAdmin, interruptor=$empleadosVenCaja → visible=$visible', ({ isAdmin, empleadosVenCaja, visible }) => {
    expect(isNavItemVisible(caja, { isAdmin, funciones, empleadosVenCaja })).toBe(visible);
  });

  it('sin la función PRO un empleado no la ve, pero un administrador sí: Ganancias no depende del plan', () => {
    const sinPro = { inventario: true, cobros: false };
    expect(isNavItemVisible(caja, { isAdmin: false, funciones: sinPro, empleadosVenCaja: true })).toBe(false);
    expect(isNavItemVisible(caja, { isAdmin: true, funciones: sinPro, empleadosVenCaja: false })).toBe(true);
  });

  it('en solo lectura se ve aunque la función PRO esté apagada', () => {
    const apagadas = { inventario: false, cobros: false };
    const inventario = navItems.find((item) => item.key === 'inventario')!;
    expect(isNavItemVisible(caja, { isAdmin: true, funciones: apagadas, soloLectura: true })).toBe(true);
    expect(isNavItemVisible(inventario, { isAdmin: true, funciones: apagadas, soloLectura: true })).toBe(true);
    expect(isNavItemVisible(inventario, { isAdmin: true, funciones: apagadas, soloLectura: false })).toBe(false);
    expect(isNavItemVisible(caja, { isAdmin: false, funciones: apagadas, soloLectura: true })).toBe(false);
    expect(isNavItemVisible(caja, { isAdmin: false, funciones: apagadas, soloLectura: true, empleadosVenCaja: true })).toBe(true);
  });

  it('el resto de las secciones no depende del interruptor', () => {
    const inventario = navItems.find((item) => item.key === 'inventario')!;
    expect(isNavItemVisible(inventario, { isAdmin: false, funciones })).toBe(true);
  });
});

describe('Ventas', () => {
  const ventas = navItems.find((item) => item.key === 'ventas')!;

  it('la ve todo el taller con PRO, y sin PRO solo para consultar', () => {
    const apagadas = { inventario: false, cobros: false, ventas: false };
    expect(isNavItemVisible(ventas, { isAdmin: false, funciones: { ...apagadas, ventas: true } })).toBe(true);
    expect(isNavItemVisible(ventas, { isAdmin: true, funciones: apagadas })).toBe(false);
    expect(isNavItemVisible(ventas, { isAdmin: true, funciones: apagadas, soloLectura: true })).toBe(true);
  });

  it('sigue activa en la lista de ventas hechas', () => {
    expect(isNavItemActive(ventas, '/ventas/hechas')).toBe(true);
  });
});

describe('Números', () => {
  const numeros = navItems.find((item) => item.key === 'numeros')!;

  it('reemplaza a Cobros y a Ganancias: un solo destino, /numeros', () => {
    const keys = navItems.map((item) => item.key);
    expect(keys).not.toContain('caja');
    expect(keys).not.toContain('ganancias');
    expect(numeros.label).toBe('Números');
    expect(numeros.path).toBe('/numeros');
    expect(numeros.soon).toBeUndefined();
    expect(keys.indexOf('numeros')).toBe(keys.indexOf('salidas') + 1);
  });

  it('está activo en las dos pestañas', () => {
    expect(isNavItemActive(numeros, '/numeros')).toBe(true);
    expect(isNavItemActive(numeros, '/numeros/cobros')).toBe(true);
    expect(isNavItemActive(numeros, '/numeros/ganancias')).toBe(true);
    expect(isNavItemActive(numeros, '/dashboard')).toBe(false);
  });
});
