import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { SearchField } from '../../../components/SearchField';
import { btnGhost } from '../../../components/ui';
import type { Articulo } from '../../../types';
import { formatMoney } from '../../../utils/format';

interface Props {
  q: string;
  onBuscar: (q: string) => void;
  onEnter: () => void;
  /** Resultado del último Enter: qué pasó con lo escaneado. */
  aviso: string | null;
  articulos: Articulo[];
  total: number;
  cargando: boolean;
  /** El error de la consulta, o null si salió bien. */
  error: unknown;
  onReintentar: () => void;
  /** Cuántos de cada artículo hay en la cuenta. */
  llevados: ReadonlyMap<number, number>;
  bloqueada: boolean;
  onElegir: (articulo: Articulo) => void;
  onSuelto: () => void;
}

const textoStock = ({ stock, stockBajo }: Articulo) => {
  if (stock <= 0) return 'Sin stock';
  if (stockBajo) return stock === 1 ? 'Queda 1' : `Quedan ${stock}`;
  return null;
};

/** Lo que se puede vender: tocar agrega a la cuenta. El buscador también recibe el lector de códigos. */
export const Estanteria = ({
  q, onBuscar, onEnter, aviso, articulos, total, cargando, error, onReintentar, llevados, bloqueada, onElegir, onSuelto,
}: Props) => {
  const buscador = useRef<HTMLInputElement>(null);

  // El lector escribe donde esté el foco. Si quedó en un botón, su Enter lo apretaría: se lleva al buscador.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.length !== 1 || event.key === ' ' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      buscador.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <section aria-label="Artículos" className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <SearchField inputRef={buscador} label="Buscar o escanear" placeholder="Nombre, SKU o lector de códigos" value={q} onChange={onBuscar} onEnter={onEnter} className="flex-1 sm:max-w-none" />
        <button type="button" className={`${btnGhost} h-11 w-full sm:w-auto`} onClick={onSuelto} disabled={bloqueada}>Artículo suelto</button>
      </div>
      <p role="status" className={aviso ? 'rounded-lg bg-surface-2 px-3 py-2 text-[13px] font-semibold text-text-2' : 'sr-only'}>{aviso}</p>

      {cargando ? (
        <div role="status" aria-label="Cargando artículos" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => <div key={i} aria-hidden="true" className="ofx-skel h-[92px] rounded-xl" />)}
        </div>
      ) : error ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
          <ErrorState error={error} onRetry={onReintentar} message="No pudimos cargar los artículos." />
        </div>
      ) : articulos.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface shadow-sm">
          {q.trim() ? (
            <EmptyState title="Ningún artículo coincide" hint="Probá con otra palabra, o vendelo como artículo suelto." />
          ) : (
            <EmptyState
              title="Todavía no cargaste artículos"
              hint="Cargá lo que más vendés en Inventario. Mientras tanto podés vender un artículo suelto."
              action={<Link to="/inventario" className={btnGhost}>Ir a Inventario</Link>}
            />
          )}
        </div>
      ) : (
        <>
          <ul aria-label="Artículos para vender" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
            {articulos.map((articulo) => {
              const lleva = llevados.get(articulo.id) ?? 0;
              const stock = textoStock(articulo);
              return (
                <li key={articulo.id} className="min-w-0">
                  <button
                    type="button"
                    disabled={bloqueada}
                    onClick={() => onElegir(articulo)}
                    className={`relative flex h-full min-h-[92px] w-full min-w-0 touch-manipulation select-none flex-col justify-between gap-2 rounded-xl border p-3 text-left transition active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:opacity-60 ${
                      lleva ? 'border-primary bg-primary-soft' : 'border-border bg-surface hover:border-border-strong hover:bg-surface-2'
                    }`}
                  >
                    <span className={`line-clamp-2 text-[14px] font-bold leading-snug [overflow-wrap:anywhere] ${lleva ? 'pr-8' : ''}`}>{articulo.nombre}</span>
                    <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <span className="font-mono text-[14px] font-extrabold">{articulo.precio > 0 ? formatMoney(articulo.precio) : 'Sin precio'}</span>
                      {stock && <span className={`text-[12px] font-semibold ${articulo.stock <= 0 ? 'text-danger-fg' : 'text-warning'}`}>{stock}</span>}
                    </span>
                    {lleva > 0 && (
                      <span className="absolute right-2 top-2 grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1.5 text-[12.5px] font-extrabold text-primary-fg">
                        <span className="sr-only">Lleva </span>{lleva}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {total > articulos.length && (
            <p className="px-1 text-[12.5px] text-text-3">Se muestran {articulos.length} de {total}. Buscá por nombre o código para ver el resto.</p>
          )}
        </>
      )}
    </section>
  );
};
