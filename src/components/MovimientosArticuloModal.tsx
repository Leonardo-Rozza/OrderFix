import { useState } from 'react';
import { Link } from 'react-router';
import { FormActions, Modal } from './Modal';
import { Pagination } from './Pagination';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { btnGhost } from './ui';
import { useMovimientosQuery } from '../api/queries/inventario.queries';
import { ETIQUETA_MOVIMIENTO } from '../config/inventarioReglas';
import { formatDateTime } from '../utils/format';
import type { Articulo, MovimientoStock } from '../types';

interface Props {
  articulo: Articulo;
  onClose: () => void;
}

const SIGNO_MENOS = '−';

const Delta = ({ delta }: { delta: number }) => (
  <span
    aria-label={delta > 0 ? `Suma ${delta}` : `Resta ${Math.abs(delta)}`}
    className={`font-mono text-[15px] font-extrabold ${delta > 0 ? 'text-success' : 'text-danger-fg'}`}
  >
    {delta > 0 ? `+${delta}` : `${SIGNO_MENOS}${Math.abs(delta)}`}
  </span>
);

const Movimiento = ({ movimiento: m }: { movimiento: MovimientoStock }) => (
  <li className="flex items-start gap-3 border-b border-border px-4 py-3 last:border-0">
    <div className="min-w-0 flex-1 space-y-0.5">
      <div className="flex flex-wrap items-center gap-x-2 text-[14px] font-bold">
        <span>{ETIQUETA_MOVIMIENTO[m.tipo] ?? 'Movimiento'}</span>
        {m.reparacionId != null && (
          <Link
            to={`/reparaciones/${m.reparacionId}`}
            className="text-[13px] font-bold text-primary underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]"
          >
            Reparación {m.numeroOrden ?? `#${m.reparacionId}`}
          </Link>
        )}
      </div>
      {m.motivo && <div className="break-words text-[13px] text-text-2">{m.motivo}</div>}
      <div className="break-words text-[12.5px] text-text-3">
        {[formatDateTime(m.fecha), m.usuario].filter(Boolean).join(' · ')}
      </div>
    </div>
    <div className="shrink-0 text-right">
      <Delta delta={m.delta} />
      <div className="font-mono text-[12.5px] text-text-3">Stock: {m.stockResultante}</div>
    </div>
  </li>
);

/** Historial de stock de un artículo (ajustes y movimientos por órdenes). Se monta sólo mientras está abierto. */
export const MovimientosArticuloModal = ({ articulo, onClose }: Props) => {
  const [page, setPage] = useState(0);
  const { data, isLoading, isError, error, isFetching, isPlaceholderData, refetch } = useMovimientosQuery(articulo.id, page);
  const refreshing = isFetching && isPlaceholderData;
  const movimientos = data?.content ?? [];

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Movimientos · ${articulo.nombre}`}
      size="lg"
      footer={(
        <FormActions>
          <button type="button" className={btnGhost} onClick={onClose}>Cerrar</button>
        </FormActions>
      )}
    >
      <div className="space-y-3">
        <p className="text-[13px] text-text-2">
          Stock actual: <span className="font-mono font-bold text-text">{articulo.stock}</span>. Lo más nuevo, primero.
        </p>
        <div aria-busy={isLoading || refreshing} className="overflow-hidden rounded-xl border border-border">
          {isLoading ? (
            <div role="status" aria-label="Cargando movimientos">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} aria-hidden="true" className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-0">
                  <div className="ofx-skel h-4 flex-1 rounded" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <ErrorState error={error} onRetry={() => refetch()} message="No pudimos cargar los movimientos." />
          ) : movimientos.length === 0 ? (
            <EmptyState title="No hay movimientos" hint="Acá vas a ver cada ajuste, cada uso en una reparación y cada venta." />
          ) : (
            <ul>
              {movimientos.map((m) => <Movimiento key={m.id} movimiento={m} />)}
            </ul>
          )}
        </div>
        <Pagination meta={data?.page} onChange={setPage} disabled={refreshing} />
      </div>
    </Modal>
  );
};
