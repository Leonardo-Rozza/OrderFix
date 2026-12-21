import { Link } from 'react-router';
import { container, ctaPrimary, h2Class, lead } from './styles';

export const ClosingCta = () => (
  <section aria-labelledby="cta-final-title" className={`${container} pb-12 pt-4`}>
    <div className="border-t-[3px] border-border-strong pt-8">
      <h2 id="cta-final-title" className={h2Class}>Ordená tu taller desde hoy.</h2>
      <p className={`${lead} mt-3`}>Creá tu cuenta y probá todo OrdenFix durante 14 días.</p>
      <Link to="/register" className={`${ctaPrimary} mt-6`}>Probar gratis</Link>
      <p className="m-0 mt-3 text-[15px] text-text-2">14 días de prueba, sin tarjeta.</p>
    </div>
  </section>
);
