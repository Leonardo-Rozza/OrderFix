import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { card } from '../../../components/ui';
import { useCajaQuery } from '../../../api/queries/cobros.queries';
import { useGananciasQuery } from '../../../api/queries/ganancias.queries';
import { formatMoney } from '../../../utils/format';
import { useInflacionEstimada } from '../../ganancias/estimacion';
import { hoyIso, rangoDeCobros } from '../periodo';
import { rutaDeTab, type NumerosTab } from '../tabs';
import { useAccesoNumeros } from '../useAccesoNumeros';
import type { PeriodoControl } from '../usePeriodoNumeros';

type Estado = { tipo: 'cargando' } | { tipo: 'error' } | { tipo: 'listo'; valor: number | null };

const Cifra = ({ estado, tono = 'text-text' }: { estado: Estado; tono?: string }) => {
  if (estado.tipo === 'cargando') {
    return (
      <span role="status" aria-label="Cargando">
        <span aria-hidden="true" className="ofx-skel inline-block h-7 w-28 rounded align-middle" />
      </span>
    );
  }
  const texto = estado.tipo === 'listo' && estado.valor !== null ? formatMoney(estado.valor) : '—';
  return <span className={`font-mono text-[22px] font-extrabold tracking-tight ${tono}`}>{texto}</span>;
};

const Item = ({ tab, search, label, hint, children }: { tab: NumerosTab; search: string; label: string; hint?: string; children: ReactNode }) => (
  <li className="min-w-0">
    <Link
      to={{ pathname: rutaDeTab(tab), search }}
      className="flex min-h-11 min-w-0 touch-manipulation items-baseline justify-between gap-3 rounded-xl border border-border bg-surface-2 px-4 py-3 transition hover:border-border-strong hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:block"
    >
      <span className="block text-[13px] font-bold text-text-2">{label}</span>
      <span className="block text-right sm:mt-1 sm:text-left">
        {children}
        {hint && <span className="block text-[12px] font-normal text-text-3">{hint}</span>}
      </span>
    </Link>
  </li>
);

/**
 * Cobrado, Total trabajado and Ganancia of the shared period, each linking to its tab.
 * It asks for the same data as the tabs (same query keys), so nothing is requested twice.
 */
export const ResumenNumeros = ({ periodo }: { periodo: PeriodoControl }) => {
  const { search } = useLocation();
  const { cobrosHabilitado } = useAccesoNumeros();
  const [hoy] = useState(() => hoyIso());
  const { desde, hasta } = rangoDeCobros(periodo, hoy);
  const caja = useCajaQuery({ desde, hasta }, cobrosHabilitado && desde <= hasta);
  // Same request as the Ganancias tab (including the saved choice to estimate inflation), so one answer serves both.
  const [estimar] = useInflacionEstimada();
  const ganancias = useGananciasQuery(periodo.rango ?? { mes: periodo.mes, inflacionEstimada: estimar });

  const estadoCaja: Estado = caja.isError ? { tipo: 'error' } : caja.data ? { tipo: 'listo', valor: caja.data.totalCobrado } : { tipo: 'cargando' };
  const base = (valor: (d: NonNullable<typeof ganancias.data>) => number | null): Estado =>
    ganancias.isError ? { tipo: 'error' } : ganancias.data ? { tipo: 'listo', valor: valor(ganancias.data) } : { tipo: 'cargando' };
  const estadoTotal = base((d) => d.total);
  const estadoGanancia = base((d) => d.ganancia);

  return (
    <section aria-label="Resumen de Números" className={`${card} p-4`}>
      <ul className={`grid grid-cols-1 gap-3 ${cobrosHabilitado ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {cobrosHabilitado && (
          <Item tab="cobros" search={search} label="Cobrado"><Cifra estado={estadoCaja} tono="text-success" /></Item>
        )}
        <Item tab="ganancias" search={search} label="Total trabajado"><Cifra estado={estadoTotal} /></Item>
        <Item
          tab="ganancias"
          search={search}
          label="Ganancia"
          hint={estadoGanancia.tipo === 'listo' && estadoGanancia.valor === null && (ganancias.data?.reparaciones ?? 0) > 0 ? 'Faltan costos de repuestos' : undefined}
        >
          <Cifra estado={estadoGanancia} />
        </Item>
      </ul>
      <p className="mt-3 text-[13px] text-text-2">
        Cobrado es lo que entró en el período; Total trabajado son las reparaciones entregadas, se hayan cobrado o no.
      </p>
    </section>
  );
};
