import { FormActions, Modal } from '../../../components/Modal';
import { btnPrimary } from '../../../components/ui';
import { caminoNormal, guiaEtapas } from '../guiaEtapas';

const ETAPAS = guiaEtapas();
const CAMINO = caminoNormal();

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
    <h4 id="guia-camino" className="m-0 text-[14px] font-extrabold">Lo más común</h4>
    <ol aria-labelledby="guia-camino" className="m-0 mt-2 flex list-none flex-wrap items-center gap-x-1.5 gap-y-2 p-0 text-[13px] font-semibold">
      {CAMINO.map(({ estado, label, cssVar }, index) => (
        <li key={estado} className="inline-flex items-center gap-1.5">
          {index > 0 && (
            <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-text-3"><path d="m9 6 6 6-6 6" /></svg>
          )}
          <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: cssVar }} />
          {label}
        </li>
      ))}
    </ol>
    <p className="m-0 mt-3 mb-5 text-[13px] text-text-2">
      El botón “Pasar a…” la lleva al paso que sigue. Para ir a otro estado, usá “Cambiar estado”.
    </p>
    <h4 id="guia-etapas" className="m-0 mb-2 text-[14px] font-extrabold">Etapa por etapa</h4>
    <ol aria-labelledby="guia-etapas" className="m-0 list-none space-y-3 p-0">
      {ETAPAS.map((etapa, index) => (
        <li key={etapa.key} className="flex min-w-0 gap-3 rounded-xl border border-border bg-surface-2 p-3">
          <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-soft font-mono text-[13px] font-extrabold text-primary-soft-fg">
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <h5 className="m-0 text-[14px] font-extrabold">{etapa.label}</h5>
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
