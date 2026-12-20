import type { Ref } from 'react';

interface Props {
  cliente: string;
  /** Con WhatsApp no sabemos si el mensaje salió: se aclara y se invita a deshacer. */
  porWhatsapp: boolean;
  undoing: boolean;
  noticeRef: Ref<HTMLDivElement>;
  onDeshacer: () => void;
  onCerrar: () => void;
}

/** Confirma el aviso registrado. No desaparece solo: se queda hasta deshacer o cerrar. */
export const AvisoRegistradoNotice = ({ cliente, porWhatsapp, undoing, noticeRef, onDeshacer, onCerrar }: Props) => (
  <div
    ref={noticeRef}
    role="status"
    tabIndex={-1}
    className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-primary bg-primary-soft px-4 py-3 text-[13.5px] text-primary-soft-fg outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
  >
    <p className="m-0 min-w-0 flex-1 basis-60">
      <span className="font-bold [overflow-wrap:anywhere]">Marcamos que le avisaste a {cliente}.</span>
      {porWhatsapp && <span className="block">Si no mandaste el mensaje, deshacelo.</span>}
    </p>
    <div className="-ml-3 flex items-center gap-2 sm:ml-0">
      <button
        type="button"
        onClick={onDeshacer}
        disabled={undoing}
        className="min-h-11 rounded-lg px-3 font-bold underline underline-offset-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-60"
      >
        Deshacer
      </button>
      <button
        type="button"
        aria-label="Cerrar aviso"
        onClick={onCerrar}
        disabled={undoing}
        className="min-h-11 rounded-lg px-3 font-semibold focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-60"
      >
        Cerrar
      </button>
    </div>
  </div>
);
