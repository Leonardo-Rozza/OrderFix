import type { FiltroReporte } from '../../../api/queryKeys';
import { useCategoriasQuery } from '../../../api/queries/inventario.queries';
import { AsyncCombobox } from '../../../components/AsyncCombobox';
import { Select } from '../../../components/Select';
import { btnGhost, segmentedButton, segmentedGroup } from '../../../components/ui';
import { articulosReporteSource } from '../api/reportes.queries';
import type { Medida } from '../types';

const SIN = 'sin';
const PREFIJO = 'c:';

interface Props {
  filtro: FiltroReporte;
  onFiltrar: (filtro: FiltroReporte) => void;
  /** Nombre del producto elegido, para mostrarlo cuando se llega por un link. */
  producto: string | undefined;
  medida: Medida;
  onMedida: (medida: Medida) => void;
}

/** Una sola fila de filtros, arriba de todo: valen para todo lo que está abajo. */
export const FiltrosReporte = ({ filtro, onFiltrar, producto, medida, onMedida }: Props) => {
  const { data: categorias = [] } = useCategoriasQuery();
  const { articuloId, categoria, sinCategoria } = filtro;
  const hayFiltro = articuloId !== undefined || categoria !== undefined || sinCategoria === true;
  // La del link puede no existir más: se muestra igual, así se entiende por qué no hay nada.
  const nombres = categorias.map(({ nombre }) => nombre);
  if (categoria && !nombres.includes(categoria)) nombres.push(categoria);
  return (
    <div role="group" aria-label="Filtros del reporte" className="flex flex-wrap items-center gap-3">
      <div className="w-full min-w-0 sm:w-64">
        <AsyncCombobox
          source={articulosReporteSource}
          value={articuloId}
          selectedOption={articuloId ? { value: articuloId, label: producto ?? 'Producto elegido' } : undefined}
          onChange={(id) => onFiltrar(id ? { articuloId: id } : {})}
          placeholder="Todos los productos"
          emptyLabel="Todos los productos"
          aria-label="Filtrar por producto"
          searchAriaLabel="Buscar producto"
          searchPlaceholder="Buscar por nombre o SKU…"
          entityName="producto"
          entityNamePlural="productos"
        />
      </div>
      <Select
        aria-label="Filtrar por categoría"
        containerClassName="w-full sm:w-56"
        value={sinCategoria ? SIN : categoria ? `${PREFIJO}${categoria}` : ''}
        onChange={({ target: { value } }) => onFiltrar(value === '' ? {} : value === SIN ? { sinCategoria: true } : { categoria: value.slice(PREFIJO.length) })}
      >
        <option value="">Todas las categorías</option>
        {nombres.map((nombre) => <option key={nombre} value={`${PREFIJO}${nombre}`}>{nombre}</option>)}
        <option value={SIN}>Sin categoría</option>
      </Select>
      <div className={`${segmentedGroup} flex w-full sm:w-auto`} role="group" aria-label="Medir en">
        <button type="button" aria-pressed={medida === 'vendido'} onClick={() => onMedida('vendido')} className={`${segmentedButton(medida === 'vendido')} flex-1`}>Importe</button>
        <button type="button" aria-pressed={medida === 'unidades'} onClick={() => onMedida('unidades')} className={`${segmentedButton(medida === 'unidades')} flex-1`}>Unidades</button>
      </div>
      {hayFiltro && <button type="button" onClick={() => onFiltrar({})} className={`${btnGhost} w-full sm:w-auto`}>Quitar filtro</button>}
    </div>
  );
};
