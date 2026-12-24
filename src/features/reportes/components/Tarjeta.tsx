import { useId, type ReactNode } from 'react';
import { card } from '../../../components/ui';

interface Props {
  titulo: string;
  detalle?: ReactNode;
  accion?: ReactNode;
  className?: string;
  children: ReactNode;
}

export const Tarjeta = ({ titulo, detalle, accion, className = '', children }: Props) => {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`${card} min-w-0 p-4 sm:p-5 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3 id={id} className="text-[15px] font-extrabold text-text">{titulo}</h3>
          {detalle && <p className="mt-0.5 max-w-prose text-[13px] text-text-2">{detalle}</p>}
        </div>
        {accion}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
};
