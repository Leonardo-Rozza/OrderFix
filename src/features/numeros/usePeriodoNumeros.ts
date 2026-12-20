import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useUrlSearchParams } from '../../hooks/useUrlSearchParams';
import type { PeriodRange } from '../../components/DateRangePicker';
import { setCanonicalSearchParam } from '../../lib/urlSearchParams';
import { mesActual, mesAnterior, mesSiguiente, normalizarMes } from '../ganancias/mes';
import { hoyIso, normalizarPeriodo, type PeriodoNumeros } from './periodo';

export interface PeriodoControl extends PeriodoNumeros {
  /** Month in progress, fixed when the screen opens. */
  actual: string;
  irAlMes: (mes: string) => void;
  irAlAnterior: () => void;
  irAlSiguiente: () => void;
  elegirRango: (rango: PeriodRange) => void;
  irAHoy: () => void;
}

/** The period of Números: one URL state shared by both tabs, so switching tabs keeps it. */
export const usePeriodoNumeros = (): PeriodoControl => {
  // The month in progress is fixed on open: the URL, the arrows and the calendar share one reference.
  const [actual] = useState(() => mesActual());
  const normalize = useMemo(() => normalizarPeriodo(actual), [actual]);
  const { searchParams, updateSearchParams } = useUrlSearchParams(normalize);
  const desde = searchParams.get('desde');
  const hasta = searchParams.get('hasta');
  const rango = desde !== null && hasta !== null ? { desde, hasta } : undefined;
  // With a range, the arrows move from the month where it ends.
  const mes = rango ? normalizarMes(rango.hasta.slice(0, 7), actual) : (searchParams.get('mes') ?? actual);

  // Last month asked for: a quick second tap arrives before the first one paints and must start from it.
  const ultimoPedido = useRef(mes);
  useLayoutEffect(() => { ultimoPedido.current = mes; }, [mes]);

  const irAlMes = useCallback((destino: string) => {
    ultimoPedido.current = normalizarMes(destino, actual);
    updateSearchParams((next) => {
      next.delete('desde');
      next.delete('hasta');
      setCanonicalSearchParam(next, 'mes', destino, actual);
      // Committed at once: the tabs read the period from the rendered location, and a tab pressed right after must carry it.
    }, { flushSync: true });
  }, [actual, updateSearchParams]);
  const irAlAnterior = useCallback(() => irAlMes(mesAnterior(ultimoPedido.current)), [irAlMes]);
  const irAlSiguiente = useCallback(() => irAlMes(mesSiguiente(ultimoPedido.current)), [irAlMes]);
  const elegirRango = useCallback((elegido: PeriodRange) => {
    updateSearchParams((next) => {
      next.delete('mes');
      next.set('desde', elegido.desde);
      next.set('hasta', elegido.hasta);
    }, { flushSync: true });
  }, [updateSearchParams]);
  const irAHoy = useCallback(() => elegirRango({ desde: hoyIso(), hasta: hoyIso() }), [elegirRango]);

  return { actual, mes, rango, irAlMes, irAlAnterior, irAlSiguiente, elegirRango, irAHoy };
};
