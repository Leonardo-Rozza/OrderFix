import { useEffect, useRef, useState } from 'react';
import { DashboardLayout } from '../../../layouts/DashboardLayout';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { Pagination } from '../../../components/Pagination';
import { LIST_PAGE_SIZE } from '../../../config/lists';
import { useListParams } from '../../../hooks/useListParams';
import { usePageBounds } from '../../../hooks/usePageBounds';
import { useDeshacerAvisoMutation } from '../api/avisos.mutations';
import { useAvisosPendientesQuery } from '../api/avisos.queries';
import { AvisoPendienteFila } from '../components/AvisoPendienteFila';
import { AvisoRegistradoNotice } from '../components/AvisoRegistradoNotice';
import { useAvisarCliente } from '../hooks/useAvisarCliente';
import type { AvisoPendiente, CanalAviso } from '../types';

interface Registrado {
  avisoId: number;
  reparacionId: number;
  cliente: string;
  canal: CanalAviso;
}

const LIST_PARAMS = { size: LIST_PAGE_SIZE };

/** Clientes a los que todavía hay que avisar: abre WhatsApp o marca el aviso a mano, con deshacer. */
export const AvisosPendientesPage = () => {
  const { page, setPage, replacePage, size } = useListParams(LIST_PARAMS);
  const { data, isLoading, isError, isPlaceholderData, isFetching, refetch } = useAvisosPendientesQuery({ page, size });
  const { registrar, pending: registrando } = useAvisarCliente();
  const deshacer = useDeshacerAvisoMutation();
  const [registrado, setRegistrado] = useState<Registrado | null>(null);
  const avisoRef = useRef<HTMLDivElement>(null);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  usePageBounds(page, replacePage, data?.page, !isPlaceholderData);

  // La fila que tenía el foco ya no existe: el foco pasa al aviso, que además se anuncia solo.
  const avisoId = registrado?.avisoId;
  useEffect(() => {
    if (avisoId !== undefined) avisoRef.current?.focus();
  }, [avisoId]);

  const filas = data?.content ?? [];
  const ocupado = registrando || deshacer.isPending;

  const avisar = async (aviso: AvisoPendiente, canal: Exclude<CanalAviso, 'EMAIL'>) => {
    const resultado = await registrar(aviso.reparacionId, canal);
    if (resultado) {
      setRegistrado({ avisoId: resultado.aviso.id, reparacionId: aviso.reparacionId, cliente: aviso.cliente, canal });
    }
  };

  const cerrarAviso = () => {
    setRegistrado(null);
    tituloRef.current?.focus();
  };

  const deshacerAviso = async () => {
    if (!registrado) return;
    try {
      await deshacer.mutateAsync({ reparacionId: registrado.reparacionId, avisoId: registrado.avisoId });
      cerrarAviso();
    } catch {
      // El error ya se mostró; el aviso queda para reintentar o cerrar.
    }
  };

  const pagina = data?.page;
  // Una página que quedó fuera de rango (se avisó al último de la última) se corrige sola: mientras, carga.
  const fueraDeRango = !!pagina && filas.length === 0 && pagina.totalElements > 0;
  const vacia = !!pagina && !isPlaceholderData && pagina.totalElements === 0;

  return (
    <DashboardLayout title="Clientes por avisar" ownHeading>
      <div className="ofx-in mx-auto max-w-4xl space-y-4">
        <header>
          <h1 ref={tituloRef} tabIndex={-1} className="m-0 text-[24px] font-extrabold tracking-tight outline-none">
            Clientes por avisar
          </h1>
          <p className="mt-1 text-[14px] text-text-2">
            Les falta un aviso: reparación lista, presupuesto para responder o equipo sin retirar.
          </p>
        </header>

        {registrado && (
          <AvisoRegistradoNotice
            cliente={registrado.cliente}
            porWhatsapp={registrado.canal === 'WHATSAPP'}
            undoing={deshacer.isPending}
            noticeRef={avisoRef}
            onDeshacer={() => void deshacerAviso()}
            onCerrar={cerrarAviso}
          />
        )}

        {isError || (!isLoading && !data) ? (
          <div className="rounded-2xl border border-border bg-surface">
            <ErrorState onRetry={() => void refetch()} message="No pudimos cargar los clientes por avisar." />
          </div>
        ) : vacia ? (
          <div className="rounded-2xl border border-border bg-surface">
            <EmptyState title="No hay clientes por avisar" hint="Cuando una reparación quede lista, la vas a ver acá." />
          </div>
        ) : isLoading || fueraDeRango ? (
          <div
            role="status"
            aria-label="Cargando clientes por avisar"
            className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm"
          >
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-2 border-b border-border px-4 py-4 last:border-0">
                <div className="ofx-skel h-4 w-28 rounded" />
                <div className="ofx-skel h-4 w-2/3 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <>
            <div aria-busy={isFetching} className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
              {filas.map((aviso) => (
                <AvisoPendienteFila
                  key={aviso.reparacionId}
                  aviso={aviso}
                  pending={ocupado || isPlaceholderData}
                  onWhatsapp={(a) => void avisar(a, 'WHATSAPP')}
                  onManual={(a) => void avisar(a, 'MANUAL')}
                />
              ))}
            </div>
            <Pagination meta={pagina} onChange={setPage} disabled={isPlaceholderData} />
          </>
        )}
      </div>
    </DashboardLayout>
  );
};
