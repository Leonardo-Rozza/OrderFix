import { ErrorState } from '../../../components/ErrorState';
import { card } from '../../../components/ui';
import { formatMoney } from '../../../utils/format';
import { useSalidasResumenQuery } from '../api/salidas.queries';
import { CATEGORIAS } from '../categorias';
import type { CategoriaSalida } from '../types';

interface Props {
  desde: string;
  hasta: string;
  categoria?: CategoriaSalida;
  /** Tocar una categoría filtra la lista; tocar la elegida la saca. */
  onCategoria: (categoria: CategoriaSalida | null) => void;
}

/** Cuánto salió en el período y en qué, sin las anuladas. Solo para el titular. */
export const ResumenSalidas = ({ desde, hasta, categoria, onCategoria }: Props) => {
  const { data, isLoading, isError, error, refetch } = useSalidasResumenQuery({ desde, hasta }, true);
  if (isLoading) return <div role="status" aria-label="Cargando el resumen de salidas" className="ofx-skel h-32 rounded-2xl" />;
  if (isError || !data) {
    return <div className={`${card} overflow-hidden`}><ErrorState error={error} onRetry={() => void refetch()} message="No pudimos cargar el resumen de salidas." /></div>;
  }
  // La elegida sigue a la vista aunque quede en cero: es la forma de sacar el filtro.
  const usadas = CATEGORIAS.filter(({ key }) => data.porCategoria[key] > 0 || key === categoria);
  return (
    <section aria-label="Resumen de salidas" className={`${card} p-5`}>
      <div className="text-[13px] font-bold text-text-2">Salió en el período</div>
      <div className="mt-1 font-mono text-[28px] font-extrabold tracking-tight [overflow-wrap:anywhere]">{formatMoney(data.total)}</div>
      <div className="mt-0.5 text-[12.5px] text-text-3">{data.cantidad} {data.cantidad === 1 ? 'salida' : 'salidas'}, sin las anuladas</div>
      {usadas.length > 0 && (
        <ul className="mt-3 border-t border-border pt-2">
          {usadas.map(({ key, label }) => (
            <li key={key}>
              <button
                type="button"
                aria-pressed={categoria === key}
                onClick={() => onCategoria(categoria === key ? null : key)}
                className="flex min-h-11 w-full touch-manipulation items-center justify-between gap-3 rounded-md px-2 text-left text-[13.5px] text-text-2 transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] aria-pressed:bg-primary-soft aria-pressed:font-bold aria-pressed:text-primary-soft-fg sm:min-h-9"
              >
                <span className="min-w-0">{label}</span>
                <span className="shrink-0 font-mono font-bold text-text">{formatMoney(data.porCategoria[key])}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
