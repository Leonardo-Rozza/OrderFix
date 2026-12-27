import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { btnGhost, btnPrimary } from '../../components/ui';
import { navItems } from '../../config/nav';
import type { Suscripcion } from '../../types';
import { formatPrecioPro } from '../../utils/precioPro';
import { getRenovacionPro } from '../../utils/renovacionPro';
import { formatCalendarDate } from '../../utils/subscriptionPresentation';
import type { MotivoPago } from './retornoPago';
import { useBienvenidaMotion } from './useBienvenidaMotion';

interface FuncionPro { nav: string; path: string; titulo: string; detalle: string }

const FUNCIONES_PRO: FuncionPro[] = [
  { nav: 'reparaciones', path: '/reparaciones', titulo: 'Reparaciones sin límite', detalle: 'Cargá todas las que entren en el mes.' },
  { nav: 'inventario', path: '/inventario', titulo: 'Inventario', detalle: 'Tu stock, con lo que te costó cada cosa.' },
  { nav: 'ventas', path: '/ventas', titulo: 'Ventas de mostrador', detalle: 'Vendé y el stock se descuenta solo.' },
  { nav: 'salidas', path: '/salidas', titulo: 'Salidas y cierre de caja', detalle: 'Anotá los gastos y cerrá el día.' },
  { nav: 'numeros', path: '/numeros', titulo: 'Cobros y números', detalle: 'Lo que entró, lo que salió y lo que ganaste.' },
  { nav: 'usuarios', path: '/usuarios', titulo: 'Empleados', detalle: 'Sumá a tu equipo, cada uno con su usuario.' },
];

const icono = (key: string): ReactNode => navItems.find((item) => item.key === key)?.icon;

/** Colores de los estados del tablero: las etiquetas que saltan son las del taller. */
const ETIQUETAS = ['ingresado', 'proceso', 'esperando', 'completado', 'diagnostico', 'presupuestado'];
const CANTIDAD_ETIQUETAS = 16;

const Corona = ({ size }: { size: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="var(--primary)" aria-hidden="true">
    <path d="M5 16 3 6l5.5 4L12 4l3.5 6L21 6l-2 10z" />
    <rect x="5" y="17.6" width="14" height="2.4" rx="1.2" />
  </svg>
);

/** "El próximo cobro es el 27/01/2027, de $ 14.900." Dice solo lo que el servidor confirmó. */
const proximoCobroDe = (suscripcion: Suscripcion | undefined): string | null => {
  const fecha = formatCalendarDate(suscripcion?.proximoCobro);
  if (!fecha) return null;
  const renovacion = suscripcion ? getRenovacionPro(suscripcion) : null;
  return `El próximo cobro es el ${fecha}${renovacion ? `, de ${formatPrecioPro(renovacion.precioMensual, renovacion.moneda)}` : ''}.`;
};

const Bienvenida = ({ cobro }: { cobro: string | null }) => {
  const scope = useBienvenidaMotion();
  return (
    <section ref={scope} className="relative mx-auto w-full max-w-[760px] overflow-hidden rounded-2xl border border-border bg-surface px-4 pb-5 pt-7 shadow-sm sm:px-8 sm:pb-6 sm:pt-7">
      <div className="text-center">
        <div className="relative mx-auto h-[84px] w-[84px] sm:h-[108px] sm:w-[108px]">
          <div data-corona className="[&>svg]:h-full [&>svg]:w-full"><Corona size={96} /></div>
          <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2">
            {Array.from({ length: CANTIDAD_ETIQUETAS }, (_, i) => (
              <span
                key={i}
                data-etiqueta
                className="absolute -ml-[7px] -mt-[10px] block h-5 w-3.5 rounded-t-[5px] rounded-b-[2px] opacity-0 after:absolute after:left-1/2 after:top-[3px] after:-ml-[2px] after:h-1 after:w-1 after:rounded-full after:bg-surface"
                style={{ background: `var(--st-${ETIQUETAS[i % ETIQUETAS.length]})` }}
              />
            ))}
          </div>
        </div>
        <h1 data-titular className="mt-4 font-display text-[30px] uppercase leading-none sm:text-[42px]">¡Tu taller ya es PRO!</h1>
        <p data-titular className="mx-auto mt-3 max-w-[60ch] text-balance text-[14px] leading-relaxed text-text-2">
          Gracias por confiar en OrdenFix.{cobro ? ` ${cobro}` : ''}
        </p>
      </div>

      <h2 className="mt-6 text-[14px] font-extrabold">Ya lo podés usar</h2>
      <ul className="mt-2 grid gap-x-3 sm:grid-cols-2 sm:gap-y-1">
        {FUNCIONES_PRO.map(({ nav, path, titulo, detalle }) => (
          <li key={path} data-funcion>
            <Link to={path} className="group -mx-2 flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]">
              <span aria-hidden="true" className="relative grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-surface-3 text-text-3">
                {icono(nav)}
                <span data-luz className="absolute inset-0 grid place-items-center rounded-[10px] bg-primary text-primary-fg">{icono(nav)}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-bold text-text">{titulo}</span>
                <span className="block text-[12.5px] leading-snug text-text-2">{detalle}</span>
              </span>
              <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-text-3 transition-colors group-hover:text-primary">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex justify-center sm:mt-5">
        <Link to="/dashboard" className={`${btnPrimary} w-full sm:w-auto sm:px-8`}>Ir al inicio</Link>
      </div>
    </section>
  );
};

/** PRO confirmado. Un alta se festeja; una renovación que vuelve no abre nada nuevo y se confirma tranquila. */
export const ProConfirmado = ({ motivo, suscripcion }: { motivo: MotivoPago | null; suscripcion: Suscripcion | undefined }) => {
  const cobro = proximoCobroDe(suscripcion);
  if (motivo === 'alta') return <Bienvenida cobro={cobro} />;

  const reactivada = motivo === 'reactivacion';
  return (
    <section className="ofx-pop mx-auto w-full max-w-[480px] rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-primary-soft"><Corona size={34} /></span>
      <h1 className="mt-4 text-[20px] font-extrabold">{reactivada ? 'Tu renovación está activa' : 'Tu plan PRO está activo'}</h1>
      <p className="mt-2 text-[14px] leading-relaxed text-text-2">
        {reactivada ? 'Seguís con PRO sin cortes.' : 'Tenés reparaciones ilimitadas y todas las funciones PRO.'}{cobro ? ` ${cobro}` : ''}
      </p>
      <div className="mt-6 flex flex-col gap-3">
        <Link to="/dashboard" className={btnPrimary}>Ir al inicio</Link>
        <Link to="/planes" className={btnGhost}>Ver mi plan</Link>
      </div>
    </section>
  );
};
