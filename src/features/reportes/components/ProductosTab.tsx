import { useState } from 'react';
import { Link } from 'react-router';
import { getApiErrorBody, mensajeDeCodigo } from '../../../api/errors';
import { useArticuloQuery } from '../../../api/queries/inventario.queries';
import { useFunciones } from '../../../api/queries/suscripcion.queries';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { LogoWhatsapp } from '../../../components/LogoWhatsapp';
import { OrganizarCategoriasModal } from '../../../components/OrganizarCategoriasModal';
import { btnGhost, card } from '../../../components/ui';
import { useAuth } from '../../../store/auth.store';
import { formatDate } from '../../../utils/format';
import { hoyIso, rangoDeCobros, type PeriodoNumeros } from '../../numeros/periodo';
import { useReporteProductosQuery, useReposicionQuery } from '../api/reportes.queries';
import type { Medida } from '../types';
import { useDemoraProveedor } from '../useDemoraProveedor';
import { useFiltroReporte } from '../useFiltroReporte';
import { ComoSeCalcula } from './ComoSeCalcula';
import { FiltrosReporte } from './FiltrosReporte';
import { KpisReporte } from './KpisReporte';
import { PorCategoria } from './PorCategoria';
import { PorDiaDeSemana } from './PorDiaDeSemana';
import { QueComprar } from './QueComprar';
import { RankingProductos } from './RankingProductos';
import { ResumenWhatsapp } from './ResumenWhatsapp';
import { SinMovimiento } from './SinMovimiento';
import { VentasPorDia } from './VentasPorDia';

const Esqueleto = ({ label, filas = 3 }: { label: string; filas?: number }) => (
  <div role="status" aria-label={label} className={`${card} space-y-3 p-5`}>
    <div className="ofx-skel h-4 w-40 rounded" />
    {Array.from({ length: filas }, (_, i) => <div key={i} className="ofx-skel h-6 w-full rounded" />)}
  </div>
);

const columnas = 'grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]';

/** Qué se vende más y menos, cuándo, qué volver a comprar y qué no se mueve. Solo administradores. */
export const ProductosTab = ({ periodo }: { periodo: PeriodoNumeros }) => {
  const { isAdmin } = useAuth();
  const { inventario } = useFunciones();
  const [hoy] = useState(() => hoyIso());
  const { desde, hasta } = rangoDeCobros(periodo, hoy);
  const { filtro, filtrar, hayFiltro } = useFiltroReporte();
  const [medida, setMedida] = useState<Medida>('vendido');
  const [demora, setDemora] = useDemoraProveedor();
  const [resumenAbierto, setResumenAbierto] = useState(false);
  const [organizando, setOrganizando] = useState(false);
  const reporte = useReporteProductosQuery({ desde, hasta, ...filtro }, isAdmin);
  const reposicion = useReposicionQuery({ demora, ...filtro }, isAdmin);
  const elegido = useArticuloQuery(filtro.articuloId, isAdmin);

  const { data } = reporte;
  const actualizando = reporte.isPlaceholderData || reposicion.isPlaceholderData;
  const nombreFiltro = filtro.articuloId ? (elegido.data?.nombre ?? data?.productos[0]?.nombre ?? null)
    : filtro.sinCategoria ? 'artículos sin categoría' : filtro.categoria ?? null;
  // Un período que el servidor rechaza se explica: reintentarlo fallaría igual.
  const mensajePeriodo = reporte.isError && mensajeDeCodigo(getApiErrorBody(reporte.error)?.code);
  const organizar = inventario ? () => setOrganizando(true) : undefined;

  const ranking = data && <RankingProductos productos={data.productos} onFiltrar={(articuloId) => filtrar({ articuloId })} />;

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FiltrosReporte filtro={filtro} onFiltrar={filtrar} producto={elegido.data?.nombre} medida={medida} onMedida={setMedida} />
        <button type="button" className={`${btnGhost} w-full sm:w-auto`} disabled={!data || actualizando} onClick={() => setResumenAbierto(true)}>
          <LogoWhatsapp />
          Enviar resumen por WhatsApp
        </button>
      </div>
      {actualizando && <p role="status" className="px-1 text-[13px] font-semibold text-text-2">Actualizando…</p>}

      <div aria-busy={actualizando} className={`space-y-4 transition-opacity ${actualizando ? 'opacity-60' : ''}`}>
        {reporte.isLoading ? <Esqueleto label="Cargando el reporte" filas={5} />
          : reporte.isError || !data ? (
            <div className={`${card} overflow-hidden`}>
              {mensajePeriodo
                ? <ErrorState title="No se puede mostrar ese período" message={mensajePeriodo} />
                : <ErrorState error={reporte.error} onRetry={() => void reporte.refetch()} message="No pudimos cargar el reporte de ventas." />}
            </div>
          ) : (
            <>
              {data.totales.ventas === 0 ? (
                <div className={card}>
                  <EmptyState
                    title={hayFiltro ? 'No hubo ventas de esto en el período' : 'No hubo ventas de mostrador en el período'}
                    hint={hayFiltro ? 'Probá con otro período o quitá el filtro.' : 'Lo que cobres en Ventas aparece acá: qué salió más, qué menos y qué días.'}
                    action={hayFiltro
                      ? <button type="button" className={btnGhost} onClick={() => filtrar({})}>Quitar el filtro</button>
                      : <Link to="/ventas" className={btnGhost}>Ir a Ventas</Link>}
                  />
                </div>
              ) : (
                <>
                  <KpisReporte reporte={data} />
                  <div className={columnas}>
                    <div className="min-w-0 space-y-4">
                      <VentasPorDia dias={data.dias} desde={data.desde} hasta={data.hasta} medida={medida} />
                      {ranking}
                    </div>
                    <div className="min-w-0 space-y-4">
                      <PorDiaDeSemana reporte={data} medida={medida} />
                      {/* Con un producto o una categoría elegida sería una sola barra. */}
                      {!filtro.articuloId && !filtro.categoria && <PorCategoria productos={data.productos} medida={medida} onFiltrar={filtrar} onOrganizar={organizar} />}
                    </div>
                  </div>
                </>
              )}
              {data.totales.ventas === 0 && data.productos.length > 0 && ranking}
              {data.desde < data.usoEnReparacionesDesde && (
                <p className="px-1 text-[13px] text-text-2">Lo usado en reparaciones se cuenta desde el {formatDate(data.usoEnReparacionesDesde)}.</p>
              )}
            </>
          )}

        {reposicion.isLoading ? <Esqueleto label="Cargando la recomendación de compra" />
          : reposicion.isError || !reposicion.data ? (
            <div className={`${card} overflow-hidden`}><ErrorState error={reposicion.error} onRetry={() => void reposicion.refetch()} message="No pudimos calcular la recomendación de compra." /></div>
          ) : (
            <>
              <QueComprar datos={reposicion.data} demora={demora} onDemora={setDemora} hoy={hoy} />
              <SinMovimiento datos={reposicion.data} />
            </>
          )}
        <ComoSeCalcula />
      </div>

      {resumenAbierto && data && <ResumenWhatsapp reporte={data} reposicion={reposicion.data} filtro={nombreFiltro} onClose={() => setResumenAbierto(false)} />}
      {organizando && <OrganizarCategoriasModal onClose={() => setOrganizando(false)} />}
    </div>
  );
};
