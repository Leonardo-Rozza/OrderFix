import { useState } from 'react';
import { btnGhost } from '../../../components/ui';
import { formatMoney } from '../../../utils/format';
import { diaYMes } from '../fechas';
import { contar } from '../textos';
import type { ReposicionProductos } from '../types';
import { Tarjeta } from './Tarjeta';

const VISIBLES = 6;

/** Lo que está en el estante y no sale: para no volver a comprarlo o ponerlo en oferta. */
export const SinMovimiento = ({ datos: { quietos, quietosCantidad, quietosCosto, quietosSinCosto, quietosDesde, dias } }: { datos: ReposicionProductos }) => {
  const [todos, setTodos] = useState(false);
  if (quietosDesde) {
    return (
      <Tarjeta titulo="Lo que no se mueve">
        <p className="text-[13.5px] text-text-2">Hace falta un mes de historia para saberlo. Lo vas a ver acá desde el {diaYMes(quietosDesde)}.</p>
      </Tarjeta>
    );
  }
  return (
    <Tarjeta titulo="Lo que no se mueve" detalle={`Llevan 30 días o más en stock y no registran ninguna salida en los últimos ${dias} días.`}>
      {quietos.length === 0 ? (
        <p className="text-[13.5px] text-text-2">No hay ninguno: todo lo que lleva un mes en stock tuvo alguna salida.</p>
      ) : (
        <>
          <p className="text-[14px] text-text">
            {contar(quietosCantidad, 'artículo', 'artículos')}{quietosCosto !== null && <>, <strong>{formatMoney(quietosCosto)}</strong> según el costo que cargaste</>}
            {quietosCosto !== null && quietosSinCosto > 0 && `, sin contar ${contar(quietosSinCosto, 'que no tiene costo', 'que no tienen costo')}`}.
          </p>
          <ul className="mt-2 sm:grid sm:grid-cols-2 sm:gap-x-8">
            {(todos ? quietos : quietos.slice(0, VISIBLES)).map((q) => (
              <li key={q.articuloId} className="flex items-baseline justify-between gap-3 border-t border-border py-2.5">
                <span className="min-w-0">
                  <span className="block text-[14px] font-bold text-text [overflow-wrap:anywhere]">{q.nombre}</span>
                  <span className="block text-[12.5px] text-text-2">{q.stock === 1 ? 'Queda 1' : `Quedan ${q.stock}`}{q.categoria && `, ${q.categoria}`}</span>
                </span>
                <span className="shrink-0 text-[13px] tabular-nums text-text-2">{q.costo === null ? 'Sin costo' : formatMoney(q.costo)}</span>
              </li>
            ))}
          </ul>
          {quietos.length > VISIBLES && (
            <button type="button" aria-expanded={todos} onClick={() => setTodos((ver) => !ver)} className={`${btnGhost} mt-2 w-full sm:w-auto`}>
              {todos ? `Ver solo ${VISIBLES}` : `Ver los ${quietos.length}`}
            </button>
          )}
          {todos && quietosCantidad > quietos.length && <p className="mt-2 text-[13px] text-text-2">Se ven los {quietos.length} que más costaron.</p>}
        </>
      )}
    </Tarjeta>
  );
};
