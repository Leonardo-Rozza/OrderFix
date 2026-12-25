import { PlanCta } from './PlanCta';

/** Aviso visible en las pantallas que, sin PRO, muestran lo cargado pero no dejan modificarlo. */
export const SoloLecturaBanner = ({ seccion }: { seccion: 'Inventario' | 'Cobros' | 'Ventas' | 'Salidas' | 'Cierre de caja' }) => (
  <aside
    role="note"
    className="rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-[13px] font-semibold leading-relaxed text-warning"
  >
    {seccion} {seccion === 'Salidas' || seccion === 'Cierre de caja' ? 'es una sección' : 'es'} PRO. Podés ver lo cargado; para sumar o editar, activá PRO.{' '}
    <PlanCta />
  </aside>
);
