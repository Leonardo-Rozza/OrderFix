import { useId, type ButtonHTMLAttributes } from 'react';

interface BotonConMotivoProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'type'> {
  onClick: () => void;
  /** Por qué no se puede: el botón queda activo para el foco y el toque, pero no actúa y muestra el motivo. */
  motivo?: string | null;
  onMotivo: (motivo: string | null) => void;
}

/** Botón que, si la regla no lo permite, no actúa: avisa el motivo a lectores de pantalla y lo muestra al tocarlo. */
export const BotonConMotivo = ({ onClick, motivo, onMotivo, children, ...rest }: BotonConMotivoProps) => {
  const motivoId = useId();
  const bloqueada = !!motivo;
  return (
    <>
      <button
        {...rest}
        type="button"
        aria-disabled={bloqueada || undefined}
        aria-describedby={bloqueada ? motivoId : undefined}
        onClick={() => {
          if (motivo) onMotivo(motivo);
          else onClick();
        }}
      >
        {children}
      </button>
      {bloqueada && <span id={motivoId} className="sr-only">{motivo}</span>}
    </>
  );
};

/** El motivo que se muestra después de tocar una acción bloqueada. */
export const MotivoVisible = ({ motivo, className = '' }: { motivo: string | null; className?: string }) =>
  motivo ? (
    <p role="status" className={`rounded-lg bg-surface-2 px-3 py-2 text-[12.5px] text-text-2 ${className}`}>{motivo}</p>
  ) : null;
