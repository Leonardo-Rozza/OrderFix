import { cuantoCambia, formatPesos, formatUsd } from '../../../utils/precios';
import type { FilaRevisada } from '../types';

const costoEscrito = (pesos: number | null, usd: number | null) =>
  usd !== null ? formatUsd(usd) : pesos !== null ? formatPesos(pesos) : null;

const Dato = ({ label, antes, valor, nota }: { label: string; antes?: string | null; valor: string; nota?: string }) => (
  <span className="whitespace-nowrap">
    {label} {antes && <><s className="text-text-3"><span className="sr-only">antes </span>{antes}</s>{' '}</>}
    <b className="font-bold text-text">{valor}</b>{nota && <span className="text-text-3"> {nota}</span>}
  </span>
);

interface Props {
  fila: FilaRevisada;
  /** Sin esto la fila solo se lee (problemas). */
  incluida?: boolean;
  onIncluir?: () => void;
}

/** Una fila del Excel y lo que se va a hacer con ella. */
export const FilaImportada = ({ fila, incluida, onIncluir }: Props) => {
  const costo = costoEscrito(fila.costo, fila.costoUsd);
  const cambio = fila.precio !== null && fila.precioAntes !== null ? cuantoCambia(fila.precioAntes, fila.precio) : null;
  const nota = [cambio && `${fila.precio! > fila.precioAntes! ? 'sube' : 'baja'} ${cambio}`, fila.precioSugerido && 'sugerido'].filter(Boolean).join(', ');
  const cuerpo = (
    <span className="min-w-0 flex-1">
      <span className={`block text-[14px] font-semibold [overflow-wrap:anywhere] ${incluida === false ? 'text-text-3 line-through' : 'text-text'}`}>
        {fila.nombre ?? 'Sin nombre'}
      </span>
      {fila.estado === 'PROBLEMA' ? (
        <span className="block text-[13px] text-danger-fg [overflow-wrap:anywhere]">{fila.motivo}</span>
      ) : (
        <span className="flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] text-text-2">
          <Dato label="Costo" antes={costoEscrito(fila.costoAntes, fila.costoUsdAntes)} valor={costo ?? 'sin cargar'} />
          <Dato
            label="Precio"
            antes={fila.precioAntes === null ? null : formatPesos(fila.precioAntes)}
            valor={fila.precio === null ? 'sin cargar' : formatPesos(fila.precio)}
            nota={nota && `(${nota})`}
          />
          {fila.stock !== null && <Dato label="Stock" valor={fila.stock.toLocaleString('es-AR')} />}
        </span>
      )}
    </span>
  );
  const numero = <span className="shrink-0 text-[12.5px] text-text-3">Fila {fila.fila}</span>;
  return (
    <li className="border-b border-border last:border-0">
      {onIncluir ? (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-surface-2">
          <input type="checkbox" checked={incluida} onChange={onIncluir} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
          {cuerpo}{numero}
        </label>
      ) : (
        <div className="flex min-h-11 items-center gap-3 px-4 py-2.5">{cuerpo}{numero}</div>
      )}
    </li>
  );
};
