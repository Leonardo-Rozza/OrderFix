import { Link } from 'react-router';
import { body, container, h2Class, lead, section, textLink } from '../public-site/styles';
import { EXCEL_SHEETS } from './landingContent';

const h3 = 'auth-display m-0 text-[26px] uppercase tracking-[0.02em]';

export const DataOwnership = () => (
  <section aria-labelledby="datos-title" className="border-y border-border bg-surface">
    <div className={`${container} ${section}`}>
      <h2 id="datos-title" className={h2Class}>Tus datos son tuyos</h2>
      <p className={`${lead} mt-3`}>Dos formas de llevártelos, desde Cuenta. Las pide el titular del taller con el email verificado.</p>

      <div className="mt-8 grid gap-10 md:grid-cols-2 md:gap-16">
        <div>
          <h3 className={h3}>Respaldo ZIP</h3>
          <p className={`${body} mt-3`}>
            Información del taller, empleados, clientes, equipos, reparaciones, inventario, presupuestos, cobros, ventas, salidas, cierres de caja y suscripción, en un Excel con una hoja por tema, junto con las fotos y el QR de cobro disponibles.
          </p>
          <p className={`${body} mt-3`}>No incluye contraseñas, PIN ni patrones de desbloqueo.</p>
          <p className={`${body} mt-3`}>Lo solicitás, se prepara y lo descargás antes de que venza.</p>
        </div>
        <div>
          <h3 className={h3}>Reporte en Excel</h3>
          <p className={`${body} mt-3`}>
            Clientes completos y las órdenes, cobros, presupuestos y salidas del mes actual, del anterior o de todo el historial. Una hoja para cada cosa:
          </p>
          <ul className="sheet-tabs">
            {EXCEL_SHEETS.map((sheet) => <li key={sheet}>{sheet}</li>)}
          </ul>
        </div>
      </div>
      <p className="m-0 mt-6">
        <Link to="/privacidad" className={textLink}>Leé la política de privacidad</Link>
      </p>
    </div>
  </section>
);
