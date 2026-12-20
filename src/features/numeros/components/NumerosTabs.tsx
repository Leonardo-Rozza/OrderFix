import { useRef, type KeyboardEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { segmentedButton, segmentedGroup } from '../../../components/ui';
import { ETIQUETAS, panelId, rutaDeTab, tabId, type NumerosTab } from '../tabs';

interface Props {
  tabs: readonly NumerosTab[];
  activa: NumerosTab;
}

/**
 * Tabs driven by the URL (WAI-ARIA tabs, automatic activation): arrows, Home and End move and open.
 * The period travels in the query, so it survives the switch. A single section needs no tabs.
 */
export const NumerosTabs = ({ tabs, activa }: Props) => {
  const navigate = useNavigate();
  const { search } = useLocation();
  const refs = useRef(new Map<NumerosTab, HTMLButtonElement>());
  if (tabs.length < 2) return null;

  // `desde` is the tab the person acts from: the one pressed, which can be ahead of `activa` while a navigation commits.
  const abrir = (tab: NumerosTab, desde: NumerosTab = activa) => {
    if (tab !== desde) void navigate({ pathname: rutaDeTab(tab), search });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const destino = event.key === 'ArrowRight' ? (index + 1) % tabs.length
      : event.key === 'ArrowLeft' ? (index - 1 + tabs.length) % tabs.length
        : event.key === 'Home' ? 0
          : event.key === 'End' ? tabs.length - 1
            : null;
    if (destino === null) return;
    event.preventDefault();
    refs.current.get(tabs[destino])?.focus();
    abrir(tabs[destino], tabs[index]);
  };

  return (
    <div role="tablist" aria-label="Secciones de Números" className={`inline-flex ${segmentedGroup}`}>
      {tabs.map((tab, index) => {
        const seleccionada = tab === activa;
        return (
          <button
            key={tab}
            ref={(node) => {
              if (node) refs.current.set(tab, node);
              else refs.current.delete(tab);
            }}
            type="button"
            role="tab"
            id={tabId(tab)}
            aria-selected={seleccionada}
            aria-controls={panelId(tab)}
            tabIndex={seleccionada ? 0 : -1}
            onClick={() => abrir(tab)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`${segmentedButton(seleccionada)} touch-manipulation`}
          >
            {ETIQUETAS[tab]}
          </button>
        );
      })}
    </div>
  );
};
