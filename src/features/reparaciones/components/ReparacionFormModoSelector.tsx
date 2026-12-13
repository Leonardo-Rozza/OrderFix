import type { ReparacionFormData } from '../schemas';

interface Props {
  modo: ReparacionFormData['modo'];
  blocking: boolean;
  onChange: (modo: ReparacionFormData['modo']) => void;
}

/** Selector de modo (sólo al crear): cliente y equipo nuevos o equipo existente. */
export const ReparacionFormModoSelector = ({ modo, blocking, onChange }: Props) => (
  <div className="flex rounded-lg bg-surface-3 p-1">
    {(['nuevo', 'existente'] as const).map((m) => (
      <button
        key={m}
        type="button"
        disabled={blocking}
        onClick={() => onChange(m)}
        aria-pressed={modo === m}
        className={`min-h-11 flex-1 touch-manipulation rounded-md px-3 py-2 text-[13px] font-bold transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0 ${
          modo === m ? 'bg-surface text-text shadow-sm' : 'text-text-2'
        }`}
      >
        {m === 'nuevo' ? 'Cliente y equipo nuevos' : 'Elegir equipo existente'}
      </button>
    ))}
  </div>
);
