import { cuantos, motivosFrecuentes } from '../calculos';
import type { FilaRevisada } from '../types';

interface Props {
  filas: FilaRevisada[];
  conCosto: boolean;
  nombreCompleto: boolean;
}

/** Con cien filas afuera, qué falla y cuánto pesa cada cosa; y cuando se arregla desde acá, cómo. */
export const ResumenDeProblemas = ({ filas, conCosto, nombreCompleto }: Props) => {
  const motivos = motivosFrecuentes(filas);
  const veces = (parte: string) => motivos.filter(({ motivo }) => motivo.includes(parte)).reduce((total, { cantidad }) => total + cantidad, 0);
  return (
    <div className="space-y-2 border-b border-border bg-surface-2 px-4 py-3 text-[13px] text-text-2">
      <p>No se cargan. Podés corregirlas en tu Excel y subirlo de nuevo: lo que ya cargaste no se repite.</p>
      {filas.length > 5 && motivos.length > 1 && (
        <ul aria-label="Motivos" className="space-y-0.5">
          {motivos.map(({ motivo, cantidad }) => <li key={motivo}><b className="text-text">{cuantos(cantidad, 'fila', 'filas')}</b>: {motivo}</li>)}
        </ul>
      )}
      {!nombreCompleto && veces('repetido') > 2 && <p>¿La marca o el modelo están en otra columna? Volvé y sumalos al nombre: así dejan de repetirse.</p>}
      {conCosto && veces('costo') > 2 && <p>Si preferís cargar la lista sin costos, volvé y en Costo elegí «No está en el archivo».</p>}
    </div>
  );
};
