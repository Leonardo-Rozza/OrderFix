import { formatMoney } from '../../../utils/format';

/** Los importes de un conteo; en un inicio, o para un empleado, faltan y no hay cuenta que mostrar. */
export interface Importes {
  inicial: number | null;
  cobros: number | null;
  salidas: number | null;
  anulaciones: number | null;
  esperado: number | null;
}

const conSigno = (valor: number) => (valor === 0 ? formatMoney(0) : `${valor < 0 ? '−' : '+'} ${formatMoney(Math.abs(valor))}`);

/** De dónde sale lo que tendría que haber: lo que quedó, más lo cobrado, menos lo que salió. */
export const Cuenta = ({ inicial, cobros, salidas, anulaciones, esperado, conTotal = true }: Importes & { conTotal?: boolean }) => {
  if (inicial === null || cobros === null || salidas === null || esperado === null) return null;
  const renglones = [
    { titulo: 'Había al empezar', valor: formatMoney(inicial) },
    { titulo: 'Cobros en efectivo', valor: conSigno(cobros) },
    { titulo: 'Salidas en efectivo', valor: conSigno(-salidas) },
    ...(anulaciones ? [{ titulo: 'Anulaciones de antes del conteo', valor: conSigno(anulaciones) }] : []),
  ];
  return (
    <dl className="text-[13.5px]">
      {renglones.map(({ titulo, valor }) => (
        <div key={titulo} className="flex items-baseline justify-between gap-4 py-1">
          <dt className="min-w-0 text-text-2">{titulo}</dt>
          <dd className="shrink-0 font-mono font-bold">{valor}</dd>
        </div>
      ))}
      {conTotal && (
        <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-border pt-2 font-extrabold">
          <dt className="min-w-0">Tendría que haber</dt>
          <dd className="shrink-0 font-mono">{formatMoney(esperado)}</dd>
        </div>
      )}
    </dl>
  );
};
