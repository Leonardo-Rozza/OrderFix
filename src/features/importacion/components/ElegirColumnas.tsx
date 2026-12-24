import type { MonedaCosto } from '../../../components/CostoConMoneda';
import { FormField } from '../../../components/FormField';
import { Select } from '../../../components/Select';
import { btnGhost, btnPrimary, card, segmentedButton, segmentedGroup } from '../../../components/ui';
import { CAMPOS, columnasSinUsar, cuantos, faltaParaRevisar, nombreDeColumna } from '../calculos';
import type { CampoExcel, ColumnasElegidas, LecturaExcel } from '../types';

interface Props {
  archivo: string;
  lectura: LecturaExcel;
  columnas: ColumnasElegidas;
  moneda: MonedaCosto;
  ocupado: boolean;
  revisando: boolean;
  error: string | null;
  onHoja: (hoja: number) => void;
  onColumna: (campo: CampoExcel, columna: number | null) => void;
  onMoneda: (moneda: MonedaCosto) => void;
  onOtroArchivo: () => void;
  onRevisar: () => void;
}

/** Segundo paso: qué es cada columna. Llega propuesto; la persona lo confirma o lo corrige. */
export const ElegirColumnas = ({
  archivo, lectura, columnas, moneda, ocupado, revisando, error, onHoja, onColumna, onMoneda, onOtroArchivo, onRevisar,
}: Props) => {
  const falta = faltaParaRevisar(columnas);
  const sinUsar = columnasSinUsar(lectura.columnas, columnas);
  const sinFilas = lectura.filas === 0;

  return (
    <section className={`${card} max-w-3xl space-y-5 p-5`} aria-labelledby="importar-columnas" aria-busy={ocupado}>
      <div className="space-y-1 text-[14px] text-text-2">
        <h2 id="importar-columnas" className="text-[16px] font-bold text-text">¿Qué es cada columna?</h2>
        <p className="[overflow-wrap:anywhere]">{archivo}: {cuantos(lectura.filas, 'fila', 'filas')}. Revisá que esté bien y corregí lo que haga falta.</p>
      </div>

      {lectura.hojas.length > 1 && (
        <FormField label="Hoja" htmlFor="importar-hoja">
          <Select id="importar-hoja" value={lectura.hoja} disabled={ocupado} onChange={(event) => onHoja(Number(event.target.value))}>
            {lectura.hojas.map((hoja, indice) => <option key={hoja} value={indice}>{hoja}</option>)}
          </Select>
        </FormField>
      )}

      <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
        {CAMPOS.map(({ campo, label, ayuda }) => {
          const elegida = lectura.columnas.find(({ indice }) => indice === columnas[campo]);
          const ejemplos = elegida?.ejemplos.join(' · ');
          return (
            <FormField key={campo} label={label} required={campo === 'nombre'} htmlFor={`importar-${campo}`}>
              {(accessibility) => (
                <>
                  <Select
                    id={`importar-${campo}`}
                    value={columnas[campo] ?? ''}
                    disabled={ocupado}
                    aria-required={accessibility['aria-required']}
                    aria-describedby={`importar-${campo}-ayuda`}
                    onChange={(event) => onColumna(campo, event.target.value === '' ? null : Number(event.target.value))}
                  >
                    <option value="">{campo === 'nombre' ? 'Elegí la columna' : 'No está en el archivo'}</option>
                    {lectura.columnas.map((columna) => <option key={columna.indice} value={columna.indice}>{nombreDeColumna(columna)}</option>)}
                  </Select>
                  <p id={`importar-${campo}-ayuda`} className="text-[12.5px] text-text-3 [overflow-wrap:anywhere]">
                    {ejemplos ? `Por ejemplo: ${ejemplos}` : ayuda}
                  </p>
                  {campo === 'costo' && columnas.costo !== null && (
                    <div className={`${segmentedGroup} flex`} role="group" aria-label="Moneda del costo">
                      {([['ARS', '$ Pesos'], ['USD', 'US$ Dólares']] as const).map(([valor, etiqueta]) => (
                        <button key={valor} type="button" disabled={ocupado} aria-pressed={moneda === valor} onClick={() => onMoneda(valor)} className={`${segmentedButton(moneda === valor)} flex-1`}>
                          {etiqueta}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </FormField>
          );
        })}
      </div>

      {sinUsar.length > 0 && (
        <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-text-2 [overflow-wrap:anywhere]">
          No se usan: {sinUsar.map(nombreDeColumna).join(', ')}.
        </p>
      )}
      {error && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-[13px] text-danger-fg">{error}</p>}
      {(sinFilas || falta) && <p role="status" className="text-[13px] text-text-2">{sinFilas ? 'Esta hoja tiene los títulos pero ningún artículo.' : falta}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" className={btnGhost} onClick={onOtroArchivo} disabled={ocupado}>Elegir otro archivo</button>
        <button type="button" className={btnPrimary} onClick={onRevisar} disabled={ocupado || sinFilas || falta !== null}>
          {revisando ? 'Revisando…' : 'Revisar antes de cargar'}
        </button>
      </div>
    </section>
  );
};
