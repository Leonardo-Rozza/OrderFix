import { describe, expect, it } from 'vitest';
import { accountMenuSections, topBarSections } from './nav';

describe('desktop nav groups', () => {
  it('splits sections between the top bar and the account menu without overlap', () => {
    const top = topBarSections.map((i) => i.key);
    const menu = accountMenuSections.map((i) => i.key);
    expect(top).toEqual(['dashboard', 'reparaciones', 'clientes', 'equipos', 'repuestos', 'caja', 'inventario']);
    expect(menu).toEqual(['planes', 'cuenta', 'usuarios']);
    expect(top.some((k) => menu.includes(k))).toBe(false);
  });
});
