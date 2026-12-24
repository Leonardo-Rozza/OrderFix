import { useMemo, useState } from 'react';
import { btnGhost, btnPrimary, card, segmentedButton, segmentedGroup } from '../../../components/ui';
import { accionDeCarga, cambiosDePrecio, cuantos, porEstado } from '../calculos';
import type { EstadoFila, FilaRevisada } from '../types';
import { FilaImportada } from './FilaImportada';
import { ResumenDeProblemas } from './ResumenDeProblemas';

const POR_TANDA = 50;
const VISTAS: { estado: Exclude<EstadoFila, 'IGUAL'>; label: string }[] = [
  { estado: 'NUEVO', label: 'Nuevos' },
  { estado: 'CAMBIA', label: 'Cambian' },
  { estado: 'PROBLEMA', label: 'Con problemas' },
];

interface Props {
  filas: FilaRevisada[];
  /** Filas con solo el nombre: arrancan sin marcar. */
  titulos: number[];
  conCosto: boolean;
  nombreCompleto: boolean;
  omitidas: ReadonlySet<number>;
  onOmitir: (omitidas: ReadonlySet<number>) => void;
  cambiarPrecio: boolean;
  onCambiarPrecio: (cambiar: boolean) => void;
  /** null = el taller no definió su recargo; undefined = todavía no se sabe. */
  recargo: number | null | undefined;
  onDefinirRecargo: () => void;
  actualizando: boolean;
  guardando: boolean;
  error: string | null;
  onVolver: () => void;
  onCargar: () => void;
}

/** Tercer paso: qué va a pasar con cada fila. Todavía no se guardó nada. */
export const RevisarFilas = ({
  filas, titulos, conCosto, nombreCompleto, omitidas, onOmitir, cambiarPrecio, onCambiarPrecio, recargo, onDefinirRecargo, actualizando, guardando, error, onVolver, onCargar,
}: Props) => {
  const grupos = useMemo(() => porEstado(filas), [filas]);
  const [elegida, setElegida] = useState<EstadoFila | null>(null);
  const [visibles, setVisibles] = useState(POR_TANDA);
  const conFilas = VISTAS.filter(({ estado }) => grupos[estado].length > 0);
  const vista = conFilas.find(({ estado }) => estado === elegida)?.estado ?? conFilas[0]?.estado ?? null;
  const lista = vista ? grupos[vista] : [];
  const incluidas = (estado: EstadoFila) => grupos[estado].filter(({ fila }) => !omitidas.has(fila));
  const nuevos = incluidas('NUEVO');
  const cambian = incluidas('CAMBIA').length;
  const precios = cambiosDePrecio(incluidas('CAMBIA'));
  const nada = nuevos.length + cambian === 0;
  const sinCosto = nuevos.filter(({ costo, costoUsd }) => costo === null && costoUsd === null).length;
  const sinPrecio = nuevos.filter(({ precio }) => precio === null).length;
  const conocidos = grupos.CAMBIA.length + grupos.IGUAL.length;
  const titulosAfuera = titulos.filter((fila) => omitidas.has(fila)).length;
  const ocupado = actualizando || guardando;

  const alternar = (numeros: number[], incluir: boolean) => {
    const siguientes = new Set(omitidas);
    for (const numero of numeros) {
      if (incluir) siguientes.delete(numero);
      else siguientes.add(numero);
    }
    onOmitir(siguientes);
  };

  return (
    <section className="space-y-4" aria-labelledby="importar-revision" aria-busy={ocupado}>
      <div className={`${card} space-y-3 p-5 text-[14px] text-text-2`}>
        <h2 id="importar-revision" className="text-[16px] font-bold text-text">Así va a quedar. Todavía no guardamos nada.</h2>
        {conocidos > 0 && <p>{cuantos(conocidos, 'artículo ya lo tenés', 'artículos ya los tenés')}: no se duplican y su stock no se toca{grupos.IGUAL.length > 0 ? `. ${cuantos(grupos.IGUAL.length, 'queda igual', 'quedan iguales')}` : ''}.</p>}
        {titulosAfuera > 0 && <p>{cuantos(titulosAfuera, 'fila tiene solo el nombre y la dejamos sin marcar', 'filas tienen solo el nombre y las dejamos sin marcar')}: suele ser un título de la lista. Si es un artículo, marcalo.</p>}
        {sinCosto > 0 && <p>{cuantos(sinCosto, 'nuevo no trae costo', 'nuevos no traen costo')}: su ganancia se ve cuando se lo cargues.</p>}
        {sinPrecio > 0 && (
          <div className="space-y-2">
            <p>{cuantos(sinPrecio, 'nuevo queda sin precio de venta', 'nuevos quedan sin precio de venta')} ($ 0).{recargo === null && ' Si definís cuánto le sumás al costo, les ponemos el sugerido.'}</p>
            {recargo === null && <button type="button" className={btnGhost} onClick={onDefinirRecargo} disabled={ocupado}>Definir mi recargo</button>}
          </div>
        )}
        {conocidos > 0 && (
          <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg bg-surface-2 px-3 py-2.5">
            <input type="checkbox" checked={cambiarPrecio} disabled={ocupado} onChange={(event) => onCambiarPrecio(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]" />
            <span className="min-w-0 text-[13px]">
              <span className="block font-bold text-text">Cambiar también el precio de venta de los que ya tenés</span>
              <span className="block">Si el archivo trae precio, usamos ese. Si no trae y cambió el costo, ponemos el sugerido solo cuando sube. Vale para todos y recordamos lo que elijas.</span>
            </span>
          </label>
        )}
      </div>

      {conFilas.length > 0 && (
        <div className={`${segmentedGroup} flex w-full sm:w-fit`} role="group" aria-label="Qué filas ver">
          {conFilas.map(({ estado, label }) => (
            <button key={estado} type="button" aria-pressed={vista === estado} onClick={() => { setElegida(estado); setVisibles(POR_TANDA); }} className={`${segmentedButton(vista === estado)} flex-1 sm:flex-none`}>
              {label} ({grupos[estado].length.toLocaleString('es-AR')})
            </button>
          ))}
        </div>
      )}
      {vista && (
        <div role="region" aria-label="Filas del archivo" className={`${card} overflow-hidden`}>
          {vista === 'PROBLEMA' ? (
            <ResumenDeProblemas filas={lista} conCosto={conCosto} nombreCompleto={nombreCompleto} />
          ) : (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-border bg-surface-2 px-4 py-2 text-[13px] font-bold text-text">
              <input
                type="checkbox"
                checked={incluidas(vista).length === lista.length}
                onChange={(event) => alternar(lista.map(({ fila }) => fila), event.target.checked)}
                className="h-5 w-5 shrink-0 accent-[var(--primary)]"
              />
              {lista.length === 1 ? 'Incluir el único' : `Incluir los ${lista.length.toLocaleString('es-AR')}`}
            </label>
          )}
          <ul>
            {lista.slice(0, visibles).map((fila) => (
              <FilaImportada
                key={fila.fila}
                fila={fila}
                {...(vista !== 'PROBLEMA' && { incluida: !omitidas.has(fila.fila), onIncluir: () => alternar([fila.fila], omitidas.has(fila.fila)) })}
              />
            ))}
          </ul>
          {lista.length > visibles && (
            <div className="border-t border-border p-3 text-center">
              <button type="button" className={btnGhost} onClick={() => setVisibles(visibles + POR_TANDA)}>
                Ver más ({(lista.length - visibles).toLocaleString('es-AR')})
              </button>
            </div>
          )}
        </div>
      )}

      {/* A la vista siempre: con cientos de filas, el botón no puede quedar al final de la lista. */}
      <div className={`${card} sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-10 lg:bottom-3 space-y-2 p-3`}>
        {error && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-[13px] text-danger-fg">{error}</p>}
        {precios && <p role="status" className="text-[13px] font-bold text-text">{precios}.</p>}
        {nada && <p role="status" className="text-[13px] text-text-2">{grupos.NUEVO.length + grupos.CAMBIA.length > 0 ? 'Sacaste todas las filas: marcá al menos una.' : 'No hay nada para cargar en este archivo.'}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" className={btnGhost} onClick={onVolver} disabled={ocupado}>Volver</button>
          <button type="button" className={`${btnPrimary} grow sm:grow-0`} onClick={onCargar} disabled={ocupado || nada}>
            {guardando ? 'Cargando…' : actualizando ? 'Actualizando…' : accionDeCarga(nuevos.length, cambian)}
          </button>
        </div>
      </div>
    </section>
  );
};
