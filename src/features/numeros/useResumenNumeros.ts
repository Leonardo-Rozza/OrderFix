import { useState } from 'react';
import { useCajaQuery } from '../../api/queries/cobros.queries';
import { useGananciasQuery } from '../../api/queries/ganancias.queries';
import { useInflacionEstimada } from '../ganancias/estimacion';
import { hoyIso, rangoDeCobros } from './periodo';
import { useAccesoNumeros } from './useAccesoNumeros';
import type { PeriodoControl } from './usePeriodoNumeros';

export type CifraEstado = { tipo: 'cargando' } | { tipo: 'error' } | { tipo: 'listo'; valor: number | null };

/**
 * The headline figures of the shared period (Cobrado, Total trabajado, Ganancia, Vendido) for the cards that act as tabs.
 * It asks for the same data as the tabs (same query keys), so nothing is requested twice.
 */
export const useResumenNumeros = (periodo: PeriodoControl) => {
  const { cobrosHabilitado } = useAccesoNumeros();
  const [hoy] = useState(() => hoyIso());
  const { desde, hasta } = rangoDeCobros(periodo, hoy);
  const caja = useCajaQuery({ desde, hasta }, cobrosHabilitado && desde <= hasta);
  // Same request as the Ganancias tab, including the saved choice to estimate inflation.
  const [estimar] = useInflacionEstimada();
  const ganancias = useGananciasQuery(periodo.rango ?? { mes: periodo.mes, inflacionEstimada: estimar });

  const deGanancias = (valor: (d: NonNullable<typeof ganancias.data>) => number | null): CifraEstado =>
    ganancias.isError ? { tipo: 'error' } : ganancias.data ? { tipo: 'listo', valor: valor(ganancias.data) } : { tipo: 'cargando' };

  return {
    cobrosHabilitado,
    cobrado: (caja.isError ? { tipo: 'error' } : caja.data ? { tipo: 'listo', valor: caja.data.totalCobrado } : { tipo: 'cargando' }) as CifraEstado,
    trabajado: deGanancias((d) => d.total),
    ganancia: deGanancias((d) => d.ganancia),
    // Ganancias already brings the counter sales of the period: the Productos card needs no request of its own.
    vendido: deGanancias((d) => d.ventas?.total ?? 0),
  };
};
