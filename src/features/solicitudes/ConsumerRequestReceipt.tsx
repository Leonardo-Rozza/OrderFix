import { useEffect, useRef, useState } from 'react';
import type { ConsumerRequestReceipt as Receipt } from '../../api/solicitudes';
import { formatDateTimeLong } from '../../utils/format';
import { ctaGhost, h1Class } from '../public-site/styles';

export interface SentRequest extends Receipt {
  email: string;
}

/** The code on screen is the proof: the email only repeats it. */
export const ConsumerRequestReceipt = ({ sent }: { sent: SentRequest }) => {
  const heading = useRef<HTMLHeadingElement>(null);
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle');

  useEffect(() => {
    heading.current?.focus();
  }, []);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(sent.codigo);
      setCopy('done');
    } catch {
      setCopy('failed');
    }
  };

  return (
    <>
      <h1 ref={heading} tabIndex={-1} className={`${h1Class} outline-none`}>Recibimos tu pedido</h1>
      <div className="mt-6 rounded-xl border border-border-strong bg-surface p-5">
        <p className="m-0 text-[15px] text-text-2">Guardá este código, es tu comprobante:</p>
        <p className="auth-mono m-0 mt-2 text-[26px] font-semibold leading-tight">{sent.codigo}</p>
        <p className="m-0 mt-2 text-[14px] text-text-2">
          <time dateTime={sent.recibidaEn}>{formatDateTimeLong(sent.recibidaEn)}</time>
        </p>
        <button type="button" onClick={() => void copyCode()} className={`${ctaGhost} mt-4 w-full sm:w-auto`}>Copiar código</button>
        <p role="status" className="m-0 mt-2 text-[14px] text-text-2 empty:hidden">
          {copy === 'done' ? 'Código copiado.' : copy === 'failed' ? 'No se pudo copiar. Anotalo o sacale una captura.' : ''}
        </p>
      </div>
      <div className="mt-6 flex flex-col gap-3 text-[16px] leading-relaxed text-text-2">
        <p className="m-0">También te mandamos el código a <strong className="text-text [overflow-wrap:anywhere]">{sent.email}</strong>. Te respondemos ahí.</p>
        <p className="m-0">Si hace falta comprobar que sos vos, te escribimos a ese email. Nunca te vamos a pedir la contraseña.</p>
      </div>
    </>
  );
};
