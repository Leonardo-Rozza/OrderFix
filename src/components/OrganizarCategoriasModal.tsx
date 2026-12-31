import { useMemo, useState } from 'react';
import { CATEGORIA_MAX } from './articuloSchema';
import { CategoriaInput } from './CategoriaInput';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { FormField } from './FormField';
import { FormActions, Modal } from './Modal';
import { SearchField } from './SearchField';
import { btnGhost, btnPrimary, segmentedButton, segmentedGroup } from './ui';
import { useAsignarCategoriaMutation } from '../api/mutations/inventario.mutations';
import { useInventarioQuery } from '../api/queries/inventario.queries';
import { INVENTARIO_DEFAULT_SORT } from '../config/lists';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { errorDeTexto, limpiarTexto } from '../utils/texto';

const LISTADOS = 100;

/**
 * Ordena el inventario por categorías de a muchos: buscar «funda», marcar todas y elegir la categoría.
 * Los que ya tienen una salen de la lista, así que lo que queda es lo que falta.
 */
export const OrganizarCategoriasModal = ({ onClose }: { onClose: () => void }) => {
  const [busqueda, setBusqueda] = useState('');
  const [soloSin, setSoloSin] = useState(true);
  const [marcados, setMarcados] = useState<ReadonlySet<number>>(new Set());
  const [categoria, setCategoria] = useState('');
  const q = useDebouncedValue(busqueda.trim(), 300);
  const listado = useInventarioQuery({ q, page: 0, size: LISTADOS, sort: INVENTARIO_DEFAULT_SORT, ...(soloSin ? { sinCategoria: true } : {}) });
  const asignar = useAsignarCategoriaMutation();

  const articulos = useMemo(() => listado.data?.content ?? [], [listado.data]);
  const total = listado.data?.page?.totalElements ?? articulos.length;
  // Lo marcado que ya no está a la vista no cuenta: nadie cambia un artículo que no ve.
  const elegidos = articulos.filter(({ id }) => marcados.has(id)).map(({ id }) => id);
  const todos = articulos.length > 0 && elegidos.length === articulos.length;
  const nombre = limpiarTexto(categoria);
  const falta = elegidos.length === 0 ? 'Marcá los artículos que van juntos.' : nombre === '' ? 'Elegí o escribí la categoría.' : errorDeTexto(nombre, CATEGORIA_MAX) ?? null;

  const marcar = (id: number) => setMarcados((previos) => {
    const siguientes = new Set(previos);
    if (!siguientes.delete(id)) siguientes.add(id);
    return siguientes;
  });
  const guardar = (destino: string | null) => asignar.mutate({ articuloIds: elegidos, categoria: destino }, {
    onSuccess: () => { setMarcados(new Set()); setCategoria(''); },
  });

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Organizar categorías"
      size="lg"
      preventClose={asignar.isPending}
      footer={(
        <div className="space-y-2">
          <p role="status" className="text-[13px] text-text-2">{falta ?? `Van a ${nombre}: ${elegidos.length === 1 ? '1 artículo' : `${elegidos.length} artículos`}.`}</p>
          <FormActions>
            {!soloSin && elegidos.length > 0 && (
              <button type="button" className={btnGhost} disabled={asignar.isPending} onClick={() => guardar(null)}>Quitar la categoría</button>
            )}
            <button type="button" className={btnGhost} onClick={onClose} disabled={asignar.isPending}>Cerrar</button>
            <button type="button" className={btnPrimary} disabled={falta !== null || asignar.isPending} onClick={() => guardar(nombre)}>
              {asignar.isPending ? 'Guardando…' : 'Guardar categoría'}
            </button>
          </FormActions>
        </div>
      )}
    >
      <div className="space-y-4">
        <p className="text-[13.5px] text-text-2">Con categorías podés ver en Números qué tipo de producto se vende más. Buscá, marcá los que van juntos y elegí la categoría.</p>
        <div className="flex flex-wrap items-center gap-3">
          <SearchField label="Buscar artículos para categorizar" placeholder="Ej: funda" value={busqueda} onChange={setBusqueda} />
          <div className={`${segmentedGroup} flex`} role="group" aria-label="Qué artículos ver">
            <button type="button" aria-pressed={soloSin} className={segmentedButton(soloSin)} onClick={() => setSoloSin(true)}>Sin categoría</button>
            <button type="button" aria-pressed={!soloSin} className={segmentedButton(!soloSin)} onClick={() => setSoloSin(false)}>Todos</button>
          </div>
        </div>
        <div role="region" aria-label="Artículos para categorizar" aria-busy={listado.isFetching} className="overflow-hidden rounded-md border border-border">
          {listado.isLoading ? (
            <div role="status" aria-label="Cargando artículos" className="ofx-skel m-4 h-4 rounded" />
          ) : listado.isError ? (
            <ErrorState error={listado.error} onRetry={() => void listado.refetch()} message="No pudimos cargar los artículos." />
          ) : articulos.length === 0 ? (
            <EmptyState
              title={q ? 'Sin resultados para tu búsqueda' : soloSin ? 'Todos tienen categoría' : 'No hay artículos'}
              hint={q ? 'Probá con otra búsqueda.' : soloSin ? 'Para cambiar alguna, mirá Todos.' : 'Cargá tu primer artículo de inventario.'}
            />
          ) : (
            <>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-border bg-surface-2 px-4 py-2 text-[13px] font-bold text-text">
                <input
                  type="checkbox"
                  checked={todos}
                  onChange={() => setMarcados(todos ? new Set() : new Set(articulos.map(({ id }) => id)))}
                  className="h-5 w-5 shrink-0 accent-[var(--primary)]"
                />
                {articulos.length === 1 ? 'Marcar el único' : `Marcar los ${articulos.length}`}
              </label>
              <ul className="max-h-[38dvh] overflow-y-auto">
                {articulos.map(({ id, nombre: articulo, categoria: actual }) => (
                  <li key={id} className="border-b border-border last:border-0">
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 px-4 py-2 text-[14px] text-text hover:bg-surface-2">
                      <input type="checkbox" checked={marcados.has(id)} onChange={() => marcar(id)} className="h-5 w-5 shrink-0 accent-[var(--primary)]" />
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{articulo}</span>
                      {actual && <span className="shrink-0 text-[12.5px] text-text-3">{actual}</span>}
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        {total > articulos.length && <p className="text-[12.5px] text-text-3">Se ven {articulos.length} de {total}. Buscá por nombre para llegar al resto.</p>}
        <FormField label="Categoría" htmlFor="organizar-categoria">
          <CategoriaInput id="organizar-categoria" value={categoria} onChange={setCategoria} />
        </FormField>
      </div>
    </Modal>
  );
};
