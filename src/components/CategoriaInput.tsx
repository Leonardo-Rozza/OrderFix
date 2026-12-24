import { useCategoriasQuery } from '../api/queries/inventario.queries';
import { CATEGORIA_MAX } from './articuloSchema';
import { inputClass } from './ui';

/** Para arrancar cuando el taller todavía no creó ninguna. */
const SUGERIDAS = ['Fundas', 'Cargadores', 'Cables', 'Vidrios templados', 'Pantallas', 'Baterías'];
const VISIBLES = 8;

const comparable = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

interface Props {
  id: string;
  value: string;
  onChange: (categoria: string) => void;
  onBlur?: () => void;
  hasError?: boolean;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

/** Se escribe o se toca una ya usada: así la misma categoría no queda con dos nombres. */
export const CategoriaInput = ({ id, value, onChange, onBlur, hasError = false, ...aria }: Props) => {
  const { data } = useCategoriasQuery();
  const usadas = [...(data ?? [])].sort((a, b) => b.articulos - a.articulos).map(({ nombre }) => nombre);
  const buscada = comparable(value);
  const opciones = (usadas.length > 0 ? usadas : SUGERIDAS)
    .filter((nombre) => comparable(nombre) !== buscada && comparable(nombre).includes(buscada))
    .slice(0, VISIBLES);
  return (
    <div className="space-y-2">
      <input
        id={id}
        type="text"
        value={value}
        maxLength={CATEGORIA_MAX}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        className={inputClass(hasError)}
        placeholder="Ej: Fundas"
        {...aria}
      />
      {opciones.length > 0 && (
        <div role="group" aria-label={usadas.length > 0 ? 'Categorías que ya usás' : 'Categorías sugeridas'} className="flex flex-wrap gap-1.5">
          {opciones.map((nombre) => (
            <button
              key={nombre}
              type="button"
              onClick={() => onChange(nombre)}
              className="min-h-11 touch-manipulation rounded-full border border-border-strong bg-surface px-3 text-[13px] font-semibold text-text-2 transition hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-8"
            >
              {nombre}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
