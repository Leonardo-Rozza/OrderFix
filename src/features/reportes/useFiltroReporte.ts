import { useCallback, useMemo } from 'react';
import type { FiltroReporte } from '../../api/queryKeys';
import { useUrlSearchParams } from '../../hooks/useUrlSearchParams';
import { normalizeFlagParam, normalizeNonNegativeIntegerParam, normalizeSearchQueryParam, type SearchParamsNormalizer } from '../../lib/urlSearchParams';

/** Producto o categoría, nunca los dos: un producto ya es de una sola categoría. */
const normalizar: SearchParamsNormalizer = (params) => {
  if (normalizeNonNegativeIntegerParam(params, 'producto') > 0) {
    params.delete('categoria');
    params.delete('sin-categoria');
  } else if (normalizeFlagParam(params, 'sin-categoria')) {
    params.delete('categoria');
  } else {
    normalizeSearchQueryParam(params, 'categoria');
  }
};

/** El filtro vive en la URL, junto al período: el link lleva a lo mismo que se está viendo. */
export const useFiltroReporte = () => {
  const { searchParams, updateSearchParams } = useUrlSearchParams(normalizar);
  const articuloId = Number(searchParams.get('producto') ?? 0);
  const categoria = searchParams.get('categoria');
  const sinCategoria = searchParams.get('sin-categoria') === '1';

  const filtro = useMemo<FiltroReporte>(() => (
    articuloId > 0 ? { articuloId } : sinCategoria ? { sinCategoria: true } : categoria ? { categoria } : {}
  ), [articuloId, categoria, sinCategoria]);

  const filtrar = useCallback((nuevo: FiltroReporte) => updateSearchParams((params) => {
    params.delete('producto');
    params.delete('categoria');
    params.delete('sin-categoria');
    if (nuevo.articuloId) params.set('producto', String(nuevo.articuloId));
    else if (nuevo.sinCategoria) params.set('sin-categoria', '1');
    else if (nuevo.categoria) params.set('categoria', nuevo.categoria);
  }), [updateSearchParams]);

  return { filtro, filtrar, hayFiltro: articuloId > 0 || sinCategoria || categoria !== null };
};
