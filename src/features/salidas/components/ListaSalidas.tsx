import { useMemo, useState } from 'react';
import { getApiErrorBody, mensajeDeCodigo } from '../../../api/errors';
import { DateRangePicker } from '../../../components/DateRangePicker';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { Pagination } from '../../../components/Pagination';
import { btnGhost, card, sideColumnLg } from '../../../components/ui';
import { metodoLabel } from '../../../config/cobros';
import { LIST_PAGE_SIZE } from '../../../config/lists';
import { motivoSoloLectura } from '../../../config/planReglas';
import { usePageBounds } from '../../../hooks/usePageBounds';
import { useUrlSearchParams } from '../../../hooks/useUrlSearchParams';
import { isIsoDate, normalizeNonNegativeIntegerParam, type SearchParamsNormalizer } from '../../../lib/urlSearchParams';
import { formatDate, formatMoney } from '../../../utils/format';
import { useSalidasQuery } from '../api/salidas.queries';
import { categoriaLabel, esCategoria } from '../categorias';
import type { CategoriaSalida, Salida } from '../types';
import { AnularSalidaModal } from './AnularSalidaModal';
import { ResumenSalidas } from './ResumenSalidas';
import { SalidaDetalleModal } from './SalidaDetalleModal';

/** El período va en la URL solo si no es este mes; un empleado siempre ve hoy y sin filtros. */
const normalizar = (isAdmin: boolean, inicio: string, hoy: string): SearchParamsNormalizer => (params) => {
  normalizeNonNegativeIntegerParam(params, 'page');
  const desde = params.get('desde') ?? '';
  const hasta = params.get('hasta') ?? '';
  if (!isAdmin || !isIsoDate(desde) || !isIsoDate(hasta) || desde > hasta || (desde === inicio && hasta === hoy)) {
    params.delete('desde');
    params.delete('hasta');
  }
  if (!isAdmin || !esCategoria(params.get('categoria'))) params.delete('categoria');
};

const Fila = ({ salida, conQuien, onAbrir }: { salida: Salida; conQuien: boolean; onAbrir: () => void }) => {
  const anulada = salida.estado === 'ANULADA';
  return (
    <li className="border-b border-border last:border-0">
      <button
        type="button"
        onClick={onAbrir}
        className="flex w-full touch-manipulation items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-[var(--ring)]"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 text-[14px] font-bold">
            {categoriaLabel(salida.categoria)}
            {anulada && <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[11.5px] font-bold text-danger-fg">Anulada</span>}
          </span>
          {salida.detalle && <span className="block truncate text-[13px] text-text-2">{salida.detalle}</span>}
          <span className="block text-[12.5px] text-text-3">{[formatDate(salida.fecha), conQuien && salida.registradaPor].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className={`block font-mono text-[14.5px] font-extrabold ${anulada ? 'text-text-3 line-through' : ''}`}>{formatMoney(salida.monto)}</span>
          <span className="block text-[12.5px] text-text-3">{metodoLabel(salida.metodo)}</span>
        </span>
      </button>
    </li>
  );
};

interface Props {
  isAdmin: boolean;
  hoy: string;
  lecturaPlan: boolean;
}

/** Las salidas del período, el día más nuevo primero. Un empleado ve las suyas de hoy. */
export const ListaSalidas = ({ isAdmin, hoy, lecturaPlan }: Props) => {
  const inicio = `${hoy.slice(0, 7)}-01`;
  const { searchParams, updateSearchParams } = useUrlSearchParams(useMemo(() => normalizar(isAdmin, inicio, hoy), [isAdmin, inicio, hoy]));
  const desde = searchParams.get('desde') ?? inicio;
  const hasta = searchParams.get('hasta') ?? hoy;
  const filtro = searchParams.get('categoria');
  const categoria = esCategoria(filtro) ? filtro : undefined;
  const page = Number(searchParams.get('page') ?? 0);
  const esEsteMes = desde === inicio && hasta === hoy;
  const salidas = useSalidasQuery({ ...(isAdmin ? { desde, hasta, ...(categoria ? { categoria } : {}) } : {}), page, size: LIST_PAGE_SIZE });
  const { data, isLoading, isError, error, refetch } = salidas;
  const actualizando = salidas.isFetching && salidas.isPlaceholderData;
  const [abierta, setAbierta] = useState<Salida | null>(null);
  const [anulando, setAnulando] = useState(false);
  // Un período que la API rechaza se explica: reintentar no lo arregla.
  const mensajePeriodo = isError && mensajeDeCodigo(getApiErrorBody(error)?.code);

  const irAPagina = (nueva: number, replace = false) => updateSearchParams((next) => { next.set('page', String(nueva)); }, { replace });
  usePageBounds(page, (nueva) => irAPagina(nueva, true), data?.page, !salidas.isPlaceholderData);
  const elegirPeriodo = (periodo: { desde: string; hasta: string }) => updateSearchParams((next) => {
    next.set('desde', periodo.desde);
    next.set('hasta', periodo.hasta);
    next.delete('page');
  });
  const elegirCategoria = (nueva: CategoriaSalida | null) => updateSearchParams((next) => {
    if (nueva) next.set('categoria', nueva);
    else next.delete('categoria');
    next.delete('page');
  });
  const cerrar = () => {
    setAbierta(null);
    setAnulando(false);
  };
  const motivoSinAnular = lecturaPlan ? motivoSoloLectura(isAdmin)
    : abierta?.puedeAnular ? null : mensajeDeCodigo('SALIDA_ANULAR_SOLO_ADMIN') ?? null;
  const vacio = !isAdmin ? { title: 'Todavía no registraste salidas hoy', hint: 'Cuando registres una, aparece acá.' }
    : categoria ? { title: `No hay salidas de ${categoriaLabel(categoria)}`, hint: 'Probá con otras fechas o sacá el filtro.' }
      : esEsteMes ? { title: 'Todavía no hay salidas este mes', hint: 'Registrá lo que comprás, pagás o retirás.' }
        : { title: 'No hay salidas en el período', hint: 'Probá con otras fechas.' };

  const lista = (
    <div className="min-w-0 space-y-4">
      <section aria-label="Salidas del período" aria-busy={isLoading || actualizando} className={`${card} overflow-hidden`}>
        {categoria && (
          <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-2 px-4 py-2 text-[13px] text-text-2">
            <span className="min-w-0">Solo <strong className="text-text">{categoriaLabel(categoria)}</strong></span>
            <button type="button" className={`${btnGhost} shrink-0 py-1.5`} onClick={() => elegirCategoria(null)}>Ver todas</button>
          </div>
        )}
        {isLoading ? (
          <div role="status" aria-label="Cargando salidas">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} aria-hidden="true" className="border-b border-border px-4 py-4 last:border-0"><div className="ofx-skel h-4 rounded" /></div>
            ))}
          </div>
        ) : isError ? (
          mensajePeriodo
            ? <ErrorState title="No se puede mostrar ese período" message={mensajePeriodo} />
            : <ErrorState error={error} onRetry={() => void refetch()} message="No pudimos cargar las salidas." />
        ) : !data?.content.length ? (
          <EmptyState {...vacio} />
        ) : (
          <ul>{data.content.map((salida) => <Fila key={salida.id} salida={salida} conQuien={isAdmin} onAbrir={() => setAbierta(salida)} />)}</ul>
        )}
      </section>
      <Pagination meta={isError ? undefined : data?.page} onChange={(nueva) => irAPagina(nueva)} disabled={actualizando} />
    </div>
  );

  return (
    <div className="space-y-4">
      {isAdmin ? (
        <>
          <div className="flex items-center gap-2">
            <DateRangePicker label="Período" value={{ desde, hasta }} onApply={elegirPeriodo} className="min-w-0 flex-1 sm:flex-none" />
            {!esEsteMes && <button type="button" className={`${btnGhost} h-11 shrink-0`} onClick={() => elegirPeriodo({ desde: inicio, hasta: hoy })}>Este mes</button>}
          </div>
          <div className={sideColumnLg}>
            {/* En el celular el total va antes que la lista. */}
            <div className="min-w-0 lg:order-2"><ResumenSalidas desde={desde} hasta={hasta} categoria={categoria} onCategoria={elegirCategoria} /></div>
            {lista}
          </div>
        </>
      ) : (
        <>
          <p role="note" className="rounded-xl border border-border bg-surface-2 px-4 py-3 text-[13px] font-semibold text-text-2">
            Ves tus salidas de hoy. El resto las ve un administrador.
          </p>
          {lista}
        </>
      )}
      {abierta && !anulando && (
        <SalidaDetalleModal salida={abierta} motivoSinAnular={motivoSinAnular} onClose={cerrar} onAnular={() => setAnulando(true)} />
      )}
      {abierta && anulando && <AnularSalidaModal salida={abierta} onClose={() => setAnulando(false)} onAnulada={cerrar} />}
    </div>
  );
};
