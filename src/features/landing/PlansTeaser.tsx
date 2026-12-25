import { Link } from 'react-router';
import { LIMITE_REPARACIONES_FREE } from '../../config/planReglas';
import { PRECIO_DE_HOY, PRECIO_HABITUAL, PRECIO_PUBLICO, OFERTA_FUNDADOR_VIGENTE } from '../../config/precioPublico';
import { container, ctaGhost, h2Class, section } from '../public-site/styles';

const PLANS = [
  { name: 'Plan gratis', price: 'Sin costo.', text: `Hasta ${LIMITE_REPARACIONES_FREE} reparaciones por mes y un usuario, con clientes, presupuestos y seguimiento.` },
  {
    name: 'PRO',
    price: OFERTA_FUNDADOR_VIGENTE
      ? `${PRECIO_DE_HOY} por mes los primeros ${PRECIO_PUBLICO.meses} meses, para los primeros ${PRECIO_PUBLICO.talleres} talleres. Después, ${PRECIO_HABITUAL}.`
      : `${PRECIO_HABITUAL} por mes.`,
    text: 'Reparaciones sin límite, empleados, inventario con stock, ventas de mostrador, registro de cobros y salidas, y cierre de caja.',
  },
];

export const PlansTeaser = () => (
  <section aria-labelledby="planes-title" className={`${container} ${section}`}>
    <h2 id="planes-title" className={h2Class}>Empezá sin pagar</h2>
    <dl className="m-0 mt-8 border-b border-border-strong">
      {PLANS.map((plan) => (
        <div key={plan.name} className="grid gap-1 border-t border-border-strong py-5 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-baseline">
          <dt className="auth-display text-[26px] uppercase">{plan.name}</dt>
          <dd className="m-0 max-w-[62ch] text-[17px] text-text-2">
            <p className="m-0 mb-1 font-semibold text-text">{plan.price}</p>
            <p className="m-0">{plan.text}</p>
          </dd>
        </div>
      ))}
    </dl>
    <Link to="/precios" className={`${ctaGhost} mt-8`}>Ver precios y planes</Link>
  </section>
);
