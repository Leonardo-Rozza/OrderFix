import { btnDanger, btnGhost } from '../../../components/ui';
import { MOTIVO_ORDEN_CERRADA } from '../../../config/reparacionReglas';

interface Props {
  editable: boolean;
  eliminable: boolean;
  isAdmin: boolean;
  puedeCancelar: boolean;
  motivoNoEliminable: string;
  onEditar: () => void;
  onEliminar: () => void;
  onCancelar: () => void;
}

/** Editar, eliminar y cancelar la orden; lo deshabilitado explica el motivo. */
export const AccionesOrden = ({
  editable,
  eliminable,
  isAdmin,
  puedeCancelar,
  motivoNoEliminable,
  onEditar,
  onEliminar,
  onCancelar,
}: Props) => (
  <>
      <div className="flex gap-2.5">
        <span className="flex flex-1" title={editable ? undefined : MOTIVO_ORDEN_CERRADA}>
        <button
          type="button"
          className={`${btnGhost} w-full ${editable ? '' : 'cursor-not-allowed opacity-60'}`}
          aria-disabled={!editable || undefined}
          aria-describedby={editable ? undefined : 'editar-ayuda'}
          onClick={() => { if (editable) onEditar(); }}
        >
          <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
          </svg>
          Editar
        </button>
        </span>
        {isAdmin && (
          <span className="flex flex-1" title={eliminable ? undefined : motivoNoEliminable}>
          <button
            type="button"
            className={`${btnDanger} w-full ${eliminable ? '' : 'cursor-not-allowed opacity-60'}`}
            aria-disabled={!eliminable || undefined}
            aria-describedby={eliminable ? undefined : 'eliminar-ayuda'}
            onClick={() => { if (eliminable) onEliminar(); }}
          >
            <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
            </svg>
            Eliminar
          </button>
          </span>
        )}
      </div>
      {puedeCancelar && (
        <button type="button" className={btnGhost} onClick={() => onCancelar()}>
          Cancelar reparación
        </button>
      )}
      {!editable && <p id="editar-ayuda" className="text-[12.5px] text-text-3">{MOTIVO_ORDEN_CERRADA}</p>}
      {isAdmin && !eliminable && <p id="eliminar-ayuda" className="text-[12.5px] text-text-3">{motivoNoEliminable}</p>}
  </>
);
