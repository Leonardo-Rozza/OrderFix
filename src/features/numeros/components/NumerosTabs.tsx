import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { formatMoney } from '../../../utils/format';
import { panelId, rutaDeTab, tabId, type NumerosTab } from '../tabs';
import { useResumenNumeros, type CifraEstado } from '../useResumenNumeros';
import type { PeriodoControl } from '../usePeriodoNumeros';

const Cifra = ({ estado, tono = 'text-text' }: { estado: CifraEstado; tono?: string }) => {
  if (estado.tipo === 'cargando') return <span aria-hidden="true" className="ofx-skel mt-1 block h-6 w-20 max-w-full rounded" />;
  const texto = estado.tipo === 'listo' && estado.valor !== null ? formatMoney(Math.abs(estado.valor)) : '—';
  return <span className={`block font-mono text-[15px] font-extrabold tracking-tight [overflow-wrap:anywhere] sm:text-[20px] ${tono}`}>{texto}</span>;
};

const Dato = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <span className="block min-w-0">
    <span className="block text-[11.5px] font-bold uppercase tracking-wide text-text-3">{titulo}</span>
    {children}
  </span>
);

interface Props {
  tabs: readonly NumerosTab[];
  activa: NumerosTab;
  periodo: PeriodoControl;
}

/**
 * The sections of Números as selectable cards that also show their headline figures:
 * Cobros (Cobrado) and Ganancias (Total trabajado, Ganancia) and Productos (Vendido) of the shared period.
 * WAI-ARIA tabs driven by the URL (automatic activation): arrows, Home and End move and open.
 * The period travels in the query, so it survives the switch.
 */
export const NumerosTabs = ({ tabs, activa, periodo }: Props) => {
  const navigate = useNavigate();
  const { search } = useLocation();
  const refs = useRef(new Map<NumerosTab, HTMLButtonElement>());
  const ids = useId();
  const { cobrosHabilitado, cobrado, trabajado, ganancia, vendido } = useResumenNumeros(periodo);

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

  const perdida = ganancia.tipo === 'listo' && ganancia.valor !== null && ganancia.valor < 0;
  const contenido: Record<NumerosTab, { etiqueta: string; datos: ReactNode }> = {
    cobros: {
      etiqueta: 'Cobros',
      datos: cobrosHabilitado
        ? <Dato titulo="Cobrado"><Cifra estado={cobrado} tono="text-success" /></Dato>
        : <Dato titulo="Plan PRO"><span className="block text-[13px] font-semibold text-text-2">Activalo para registrar cobros</span></Dato>,
    },
    ganancias: {
      etiqueta: 'Ganancias',
      datos: (
        <>
          <Dato titulo="Total trabajado"><Cifra estado={trabajado} /></Dato>
          <Dato titulo={perdida ? 'Pérdida' : 'Ganancia'}><Cifra estado={ganancia} tono={perdida ? 'text-danger-fg' : 'text-primary'} /></Dato>
        </>
      ),
    },
    productos: { etiqueta: 'Productos', datos: <Dato titulo="Vendido en mostrador"><Cifra estado={vendido} /></Dato> },
  };

  return (
    <div>
      <div role="tablist" aria-label="Secciones de Números" className={`grid grid-cols-2 items-stretch gap-3 ${tabs.length > 2 ? 'sm:grid-cols-3' : ''}`}>
        {tabs.map((tab, index) => {
          const seleccionada = tab === activa;
          const etiquetaId = `${ids}-${tab}-etiqueta`;
          const datosId = `${ids}-${tab}-datos`;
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
              aria-labelledby={etiquetaId}
              aria-describedby={datosId}
              tabIndex={seleccionada ? 0 : -1}
              onClick={() => abrir(tab)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={`flex min-h-11 min-w-0 touch-manipulation flex-col items-start gap-1.5 rounded-2xl border-2 px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:px-4 ${
                seleccionada
                  ? 'border-primary bg-primary-soft shadow-sm'
                  : 'border-border bg-surface hover:border-border-strong hover:bg-surface-2'
              } ${index === 2 ? 'col-span-2 sm:col-span-1' : ''}`}
            >
              <span id={etiquetaId} className={`text-[14px] font-extrabold ${seleccionada ? 'text-primary-soft-fg' : 'text-text'}`}>
                {contenido[tab].etiqueta}
              </span>
              <span id={datosId} className="flex min-w-0 flex-col gap-1.5">{contenido[tab].datos}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[13px] text-text-2">
        Cobrado es lo que entró en el período; Total trabajado son las reparaciones entregadas, se hayan cobrado o no. Las ventas de mostrador van aparte: su ganancia en Ganancias y el detalle en Productos.
      </p>
    </div>
  );
};
