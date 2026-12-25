import { useMemo, useState } from 'react';
import { getApiErrorBody, mensajeDeCodigo } from '../../../api/errors';
import { DateRangePicker } from '../../../components/DateRangePicker';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { Pagination } from '../../../components/Pagination';
import { SoloLecturaBanner } from '../../../components/SoloLecturaBanner';
import { btnGhost, card } from '../../../components/ui';
import { metodoLabel } from '../../../config/cobros';
import { LIST_PAGE_SIZE } from '../../../config/lists';
import { motivoSoloLectura } from '../../../config/planReglas';
import { usePageBounds } from '../../../hooks/usePageBounds';
import { useUrlSearchParams } from '../../../hooks/useUrlSearchParams';
import { isIsoDate, normalizeNonNegativeIntegerParam, type SearchParamsNormalizer } from '../../../lib/urlSearchParams';
import { useAuth } from '../../../store/auth.store';
import { formatDateTime, formatMoney } from '../../../utils/format';
import { hoyIso } from '../../numeros/periodo';
import { useVentasQuery } from '../api/ventas.queries';
import { resumenDeItems } from '../calculos';
import type { Venta } from '../types';
import { AnularVentaModal } from './AnularVentaModal';
import { VentaDetalleModal } from './VentaDetalleModal';

/** El período va en la URL solo si no es hoy; un empleado siempre ve hoy. */
const normalizar = (isAdmin: boolean, hoy: string): SearchParamsNormalizer => (params) => {
  normalizeNonNegativeIntegerParam(params, 'page');
  const desde = params.get('desde') ?? '';
  const hasta = params.get('hasta') ?? '';
  if (!isAdmin || !isIsoDate(desde) || !isIsoDate(hasta) || (desde === hoy && hasta === hoy)) {
    params.delete('desde');
    params.delete('hasta');
  }
};

const Fila = ({ venta, onAbrir }: { venta: Venta; onAbrir: () => void }) => {
  const anulada = venta.estado === 'ANULADA';
  return (
    <li className="border-b border-border last:border-0">
      <button
        type="button"
        onClick={onAbrir}
        className="flex w-full touch-manipulation items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-[var(--ring)]"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 text-[14px] font-bold">
            Venta N.º {venta.numero}
            {anulada && <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[11.5px] font-bold text-danger-fg">Anulada</span>}
          </span>
          <span className="block truncate text-[13px] text-text-2">{resumenDeItems(venta.items)}</span>
          <span className="block text-[12.5px] text-text-3">{[formatDateTime(venta.fecha), venta.vendedor].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block font-mono text-[14.5px] font-extrabold ${anulada ? 'text-text-3 line-through' : ''}`}>{formatMoney(venta.total)}</span>
          <span className="block text-[12.5px] text-text-3">{metodoLabel(venta.metodo)}</span>
        </span>
      </button>
    </li>
  );
};

/** Las ventas del período, la más nueva primero. Un empleado ve las suyas de hoy. */
export const VentasHechas = ({ lecturaPlan }: { lecturaPlan: boolean }) => {
  const { isAdmin } = useAuth();
  const [hoy] = useState(() => hoyIso());
  const { searchParams, updateSearchParams } = useUrlSearchParams(useMemo(() => normalizar(isAdmin, hoy), [isAdmin, hoy]));
  const desde = searchParams.get('desde') ?? hoy;
  const hasta = searchParams.get('hasta') ?? hoy;
  const page = Number(searchParams.get('page') ?? 0);
  const esHoy = desde === hoy && hasta === hoy;
  const ventas = useVentasQuery({ ...(isAdmin ? { desde, hasta } : {}), page, size: LIST_PAGE_SIZE });
  const { data, isLoading, isError, error, refetch } = ventas;
  const actualizando = ventas.isFetching && ventas.isPlaceholderData;
  const [abierta, setAbierta] = useState<Venta | null>(null);
  const [anulando, setAnulando] = useState(false);
  // Un período que la API rechaza se explica: reintentar no lo arregla.
  const mensajePeriodo = isError && mensajeDeCodigo(getApiErrorBody(error)?.code);

  const irAPagina = (nueva: number, replace = false) => updateSearchParams((next) => { next.set('page', String(nueva)); }, { replace });
  usePageBounds(page, (nueva) => irAPagina(nueva, true), data?.page, !ventas.isPlaceholderData);
  const elegirPeriodo = (periodo: { desde: string; hasta: string }) => updateSearchParams((next) => {
    next.set('desde', periodo.desde);
    next.set('hasta', periodo.hasta);
    next.delete('page');
  });
  const cerrar = () => {
    setAbierta(null);
    setAnulando(false);
  };
  const motivoSinAnular = lecturaPlan ? motivoSoloLectura(isAdmin)
    : abierta?.puedeAnular ? null : mensajeDeCodigo('VENTA_ANULAR_SOLO_ADMIN') ?? null;

  return (
    <div className="space-y-4">
      {lecturaPlan && <SoloLecturaBanner seccion="Ventas" />}
      {isAdmin ? (
        <div className="flex items-center gap-2">
          <DateRangePicker label="Período" value={{ desde, hasta }} onApply={elegirPeriodo} className="min-w-0 flex-1 sm:flex-none" />
          {!esHoy && <button type="button" className={`${btnGhost} h-11`} aria-label="Ver solo hoy" onClick={() => elegirPeriodo({ desde: hoy, hasta: hoy })}>Hoy</button>}
        </div>
      ) : (
        <p role="note" className="rounded-xl border border-border bg-surface-2 px-4 py-3 text-[13px] font-semibold text-text-2">
          Ves tus ventas de hoy. El resto las ve un administrador.
        </p>
      )}

      <section aria-label="Ventas del período" aria-busy={isLoading || actualizando} className={`${card} overflow-hidden`}>
        {isLoading ? (
          <div role="status" aria-label="Cargando ventas">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} aria-hidden="true" className="border-b border-border px-4 py-4 last:border-0"><div className="ofx-skel h-4 rounded" /></div>
            ))}
          </div>
        ) : isError ? (
          mensajePeriodo
            ? <ErrorState title="No se puede mostrar ese período" message={mensajePeriodo} />
            : <ErrorState error={error} onRetry={() => void refetch()} message="No pudimos cargar las ventas." />
        ) : !data?.content.length ? (
          <EmptyState title={esHoy ? 'Todavía no hay ventas hoy' : 'No hay ventas en el período'} hint={esHoy ? 'Cuando cobres una, aparece acá.' : 'Probá con otras fechas.'} />
        ) : (
          <ul>{data.content.map((venta) => <Fila key={venta.id} venta={venta} onAbrir={() => setAbierta(venta)} />)}</ul>
        )}
      </section>
      <Pagination meta={isError ? undefined : data?.page} onChange={(nueva) => irAPagina(nueva)} disabled={actualizando} />

      {abierta && !anulando && (
        <VentaDetalleModal venta={abierta} motivoSinAnular={motivoSinAnular} onClose={cerrar} onAnular={() => setAnulando(true)} />
      )}
      {abierta && anulando && <AnularVentaModal venta={abierta} onClose={() => setAnulando(false)} onAnulada={cerrar} />}
    </div>
  );
};
