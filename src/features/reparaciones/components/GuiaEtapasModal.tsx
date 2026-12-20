import { FormActions, Modal } from '../../../components/Modal';
import { btnPrimary } from '../../../components/ui';
import { guiaEtapas } from '../guiaEtapas';

const ETAPAS = guiaEtapas();

/** Explica el camino de una reparación: cada etapa, sus estados y adónde puede ir cada uno. */
export const GuiaEtapasModal = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    title="Cómo avanza una reparación"
    size="lg"
    footer={(
      <FormActions>
        <button type="button" className={btnPrimary} onClick={onClose}>Entendido</button>
      </FormActions>
    )}
  >
    <p className="m-0 mb-4 text-[13px] text-text-2">
      Cada etapa agrupa estados. El botón de avanzar lleva siempre al que dice “Sigue”; para ir a otro, usá “Cambiar estado”.
    </p>
    <ol className="m-0 list-none space-y-3 p-0">
      {ETAPAS.map((etapa, index) => (
        <li key={etapa.key} className="flex min-w-0 gap-3 rounded-xl border border-border bg-surface-2 p-3">
          <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-soft font-mono text-[13px] font-extrabold text-primary-soft-fg">
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <h4 className="m-0 text-[14px] font-extrabold">{etapa.label}</h4>
            <p className="m-0 mt-0.5 text-[12.5px] text-text-2">{etapa.descripcion}</p>
            <ul className="m-0 mt-2.5 list-none space-y-2.5 p-0">
              {etapa.estados.map((estado) => (
                <li key={estado.estado} className="min-w-0 border-l-2 pl-3" style={{ borderColor: estado.cssVar }}>
                  <div className="text-[13px] font-bold [overflow-wrap:anywhere]">{estado.label}</div>
                  {estado.sigue === null && estado.tambien.length === 0 ? (
                    <div className="text-[12.5px] text-text-2">Termina acá.</div>
                  ) : (
                    <>
                      {estado.sigue && <div className="text-[12.5px] text-text-2 [overflow-wrap:anywhere]">Sigue: <span className="font-semibold text-text">{estado.sigue}</span></div>}
                      {estado.tambien.length > 0 && (
                        <div className="text-[12.5px] text-text-3 [overflow-wrap:anywhere]">También puede pasar a: {estado.tambien.join(', ')}</div>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  </Modal>
);
