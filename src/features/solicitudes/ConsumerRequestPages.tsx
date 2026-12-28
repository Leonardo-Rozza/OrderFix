import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { ConsumerRequestType } from '../../api/solicitudes';
import { useAuth } from '../../store/auth.store';
import { PublicPage } from '../public-site/PublicPage';
import { container, h1Class, lead, section } from '../public-site/styles';
import { ConsumerRequestForm, type RequestOption } from './ConsumerRequestForm';
import { ConsumerRequestReceipt, type SentRequest } from './ConsumerRequestReceipt';

const BAJA_OPTIONS: RequestOption[] = [
  {
    value: 'BAJA_PLAN',
    label: 'Dejar de pagar PRO',
    detail: 'No se te vuelve a cobrar. Usás PRO hasta el final del período que ya pagaste y después seguís con el plan gratis, con tus datos.',
  },
  {
    value: 'BAJA_CUENTA',
    label: 'Cerrar la cuenta del taller',
    detail: 'Nadie del taller va a poder entrar y, si pagás PRO, se cancela. Podés deshacerlo durante 7 días; después borramos los datos. Lo pide el titular.',
  },
];

interface ShellProps {
  title: string;
  heading: string;
  intro: ReactNode;
  action: string;
  options?: RequestOption[];
  initialType: ConsumerRequestType | null;
  children?: ReactNode;
}

const RequestPage = ({ title, heading, intro, action, options, initialType, children }: ShellProps) => {
  const [sent, setSent] = useState<SentRequest | null>(null);
  return (
    <PublicPage title={title}>
      <div className={`${container} ${section}`}>
        <div className="max-w-[620px]">
          {sent ? <ConsumerRequestReceipt sent={sent} /> : (
            <>
              <h1 className={h1Class}>{heading}</h1>
              <div className={`${lead} mt-4 flex flex-col gap-3`}>{intro}</div>
              {children}
              <ConsumerRequestForm action={action} options={options} initialType={initialType} onSent={setSent} />
            </>
          )}
        </div>
      </div>
    </PublicPage>
  );
};

/** /baja: leaving PRO or the whole application. `?pedido=cuenta` arrives from Cuenta. */
export const BajaPage = () => {
  const [params] = useSearchParams();
  const { isAuthenticated, isAdmin } = useAuth();
  return (
    <RequestPage
      title="Baja de servicio | OrdenFix"
      heading="Baja de servicio"
      intro={<p className="m-0">Te vas cuando quieras, sin dar explicaciones ni pagar de más.</p>}
      action="Pedir la baja"
      options={BAJA_OPTIONS}
      initialType={params.get('pedido') === 'cuenta' ? 'BAJA_CUENTA' : null}
    >
      {isAuthenticated && isAdmin && (
        <p className="m-0 mt-6 rounded-xl border border-border bg-surface p-4 text-[15px] leading-relaxed text-text-2">
          Si pagás PRO, no hace falta que esperes nuestra respuesta:{' '}
          <Link to="/planes" className="font-semibold text-text underline underline-offset-4 hover:text-primary">Cancelar PRO desde Planes</Link>
        </p>
      )}
    </RequestPage>
  );
};

/** /arrepentimiento: withdrawing from a contract made in the last ten days. */
export const ArrepentimientoPage = () => (
  <RequestPage
    title="Arrepentimiento | OrdenFix"
    heading="Arrepentimiento"
    intro={
      <>
        <p className="m-0">Si contrataste PRO hace 10 días o menos, podés dar marcha atrás sin dar explicaciones.</p>
        <p className="m-0 text-[15px] sm:text-[16px]">
          La ley prevé excepciones, como un servicio que ya usaste o que contrataste para tu negocio. Revisamos tu contratación y te
          respondemos por email.
        </p>
      </>
    }
    action="Pedir el arrepentimiento"
    initialType="ARREPENTIMIENTO"
  />
);
