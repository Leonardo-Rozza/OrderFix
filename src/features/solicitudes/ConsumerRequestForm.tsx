import { zodResolver } from '@hookform/resolvers/zod';
import { isAxiosError } from 'axios';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { sendConsumerRequest, type ConsumerRequestType } from '../../api/solicitudes';
import { authButton, authError, authField } from '../../components/auth/authClasses';
import { useAuth } from '../../store/auth.store';
import type { SentRequest } from './ConsumerRequestReceipt';
import { limpiarTexto, textoLargo } from '../../utils/texto';

const MAX_REASON = 1000;

const schema = z.object({
  tipo: z.enum(['BAJA_PLAN', 'BAJA_CUENTA', 'ARREPENTIMIENTO'], 'Elegí qué querés hacer.'),
  email: z.string().overwrite(limpiarTexto).min(1, 'Ingresá tu email.').email('Ingresá un email válido.').max(254, 'El email es demasiado largo.'),
  motivo: textoLargo(MAX_REASON, `Escribí hasta ${MAX_REASON} caracteres.`),
  sitioWeb: z.string(),
});

type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

export interface RequestOption {
  value: ConsumerRequestType;
  label: string;
  detail: string;
}

interface Props {
  action: string;
  /** Without options there is a single thing to ask for: `initialType`. */
  options?: RequestOption[];
  initialType: ConsumerRequestType | null;
  onSent: (sent: SentRequest) => void;
}

const failureMessage = (error: unknown) => {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === 429) return 'Llegaron varios pedidos seguidos desde tu conexión. Esperá un rato y probá de nuevo.';
  if (status === 409) return 'Ya recibimos varios pedidos con este email. Te respondemos por ahí.';
  return 'No pudimos registrar tu pedido. Probá de nuevo en un momento.';
};

const labelClass = 'mb-2 block text-[15px] font-semibold text-text';

export const ConsumerRequestForm = ({ action, options, initialType, onSent }: Props) => {
  const { email } = useAuth();
  const [failure, setFailure] = useState<string | null>(null);
  const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL?.trim();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: { tipo: initialType ?? undefined, email: email ?? '', motivo: '', sitioWeb: '' },
  });

  const onSubmit = async ({ motivo, ...request }: FormOutput) => {
    setFailure(null);
    try {
      const receipt = await sendConsumerRequest({ ...request, ...(motivo ? { motivo } : {}) });
      onSent({ ...receipt, email: request.email });
    } catch (error) {
      setFailure(failureMessage(error));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 flex flex-col gap-6">
      {options && (
        <fieldset className="m-0 min-w-0 border-0 p-0" aria-describedby={errors.tipo ? 'solicitud-tipo-error' : undefined}>
          <legend className={labelClass}>Qué querés hacer</legend>
          <div className="space-y-3">
            {options.map(({ value, label, detail }) => (
              <label key={value} className="flex cursor-pointer gap-3 rounded-xl border border-border-strong bg-surface p-4 has-checked:border-primary">
                <input type="radio" value={value} {...register('tipo')} aria-describedby={`solicitud-${value}`} className="mt-1 size-[18px] shrink-0 accent-[var(--primary)]" />
                <span className="min-w-0">
                  <span className="block text-[16px] font-bold">{label}</span>
                  <span id={`solicitud-${value}`} className="mt-1 block text-[14px] leading-relaxed text-text-2">{detail}</span>
                </span>
              </label>
            ))}
          </div>
          {errors.tipo && <p id="solicitud-tipo-error" className={authError}>{errors.tipo.message}</p>}
        </fieldset>
      )}

      <div>
        <label htmlFor="solicitud-email" className={labelClass}>Tu email</label>
        <input
          id="solicitud-email"
          type="email"
          autoComplete="email"
          {...register('email')}
          className={authField}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'solicitud-email-error solicitud-email-ayuda' : 'solicitud-email-ayuda'}
        />
        {errors.email && <p id="solicitud-email-error" className={authError}>{errors.email.message}</p>}
        <p id="solicitud-email-ayuda" className="m-0 mt-2 text-[14px] leading-relaxed text-text-2">
          El de tu cuenta de OrdenFix. No hace falta que inicies sesión.
        </p>
      </div>

      <div>
        <label htmlFor="solicitud-motivo" className={labelClass}>Comentario <span className="font-normal text-text-2">(opcional)</span></label>
        <textarea
          id="solicitud-motivo"
          rows={3}
          {...register('motivo')}
          className={`${authField} h-auto! py-3`}
          aria-invalid={!!errors.motivo}
          aria-describedby={errors.motivo ? 'solicitud-motivo-error' : undefined}
        />
        {errors.motivo && <p id="solicitud-motivo-error" className={authError}>{errors.motivo.message}</p>}
      </div>

      {/* Only robots fill it. Off screen instead of display:none, which many of them skip. */}
      <div aria-hidden="true" className="absolute left-[-9999px]">
        <label htmlFor="solicitud-sitio">No completes este campo</label>
        <input id="solicitud-sitio" type="text" tabIndex={-1} autoComplete="off" {...register('sitioWeb')} />
      </div>

      {failure && (
        <div role="alert" className="rounded-xl border border-danger bg-danger-soft p-4 text-[15px] leading-relaxed text-danger-fg">
          {failure}
          {supportEmail && <> También podés escribirnos a <a href={`mailto:${encodeURIComponent(supportEmail)}`} className="font-semibold text-danger-fg underline">{supportEmail}</a>.</>}
        </div>
      )}

      <button type="submit" disabled={isSubmitting} className={`${authButton} sm:w-auto sm:self-start sm:px-8`}>
        {isSubmitting ? 'Enviando…' : action}
      </button>
    </form>
  );
};
