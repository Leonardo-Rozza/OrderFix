import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { DashboardLayout } from '../../../layouts/DashboardLayout';
import { RepairEmailStatusCard } from '../../../components/RepairEmailStatusCard';
import { RepairPhotos } from '../../../components/RepairPhotos';
import { RepuestoFormModal } from '../../../components/RepuestoFormModal';
import { PresupuestoFormModal } from '../../../components/PresupuestoFormModal';
import { CobroFormModal } from '../../../components/CobroFormModal';
import { CobroAnulacionModal } from '../../../components/CobroAnulacionModal';
import { ReclamoGarantiaModal } from '../../../components/ReclamoGarantiaModal';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { EliminarRepuestoDialog } from '../../../components/EliminarRepuestoDialog';
import { getEstadoMeta } from '../../../config/estados';
import { MOTIVO_NO_ELIMINABLE, MOTIVO_NO_ELIMINABLE_CERRADA } from '../../../config/reparacionReglas';
import {
  useResponderPresupuestoTallerMutation,
  useRepresupuestarMutation,
} from '../../../api/mutations/presupuestos.mutations';
import { usePerfilQuery } from '../../../api/queries/perfil.queries';
import { useDeleteRepuestoMutation } from '../../../api/mutations/repuestos.mutations';
import { useAuth } from '../../../store/auth.store';
import type { Cobro, Repuesto } from '../../../types';
import { useReparacionQuery } from '../api/reparaciones.queries';
import { useDeleteReparacionMutation } from '../api/reparaciones.mutations';
import { useDeshacerAvisoMutation } from '../api/avisos.mutations';
import { AccionesOrden } from '../components/AccionesOrden';
import { CambioEstadoModal } from '../components/CambioEstadoModal';
import { ClientePreciosCard } from '../components/ClientePreciosCard';
import { CobroRecuperacionCard, CobrosSection } from '../components/CobrosSection';
import { CostoRepuestoModal } from '../components/CostoRepuestoModal';
import { DeliveryPhotoOffer } from '../components/DeliveryPhotoOffer';
import { DetalleCabecera } from '../components/DetalleCabecera';
import { BackToBoard, DetalleError, DetalleNoEncontrado, DetalleSkeleton } from '../components/DetalleEstados';
import { EstadoOrdenCard } from '../components/EstadoOrdenCard';
import { GananciaCard } from '../components/GananciaCard';
import { GarantiaCard } from '../components/GarantiaCard';
import { OrdenTrabajoCard } from '../components/OrdenTrabajoCard';
import { PresupuestosSection } from '../components/PresupuestosSection';
import { ReparacionFormModal } from '../components/ReparacionFormModal';
import { RepuestosSection } from '../components/RepuestosSection';
import { SeguimientoCard } from '../components/SeguimientoCard';
import { useAvisarCliente } from '../hooks/useAvisarCliente';
import { useCambiarEstadoSeguro } from '../hooks/useCambiarEstadoSeguro';
import { useCobroPendiente } from '../hooks/useCobroPendiente';
import { useRepuestoDialogs } from '../hooks/useRepuestoDialogs';
import { useSeccionesDeOrden } from '../hooks/useSeccionesDeOrden';
import { equipoLabel, ordenLabel, esEditable, esEliminable, transicionesDe } from '../reparacion';
import { sideColumnLg } from '../../../components/ui';
import type { EstadoReparacion, RepuestoParaCosto } from '../types';

const EMPTY_REPUESTOS: Repuesto[] = [];

export const ReparacionDetallePage = () => {
  const { id } = useParams();
  return <ReparacionDetalleContent key={id} reparacionId={Number(id)} />;
};

/**
 * React Router reutiliza el elemento cuando sólo cambia `:id`. La clave del
 * wrapper fuerza una sesión nueva para que ningún modal, selección o lock de
 * la orden anterior sobreviva sobre el detalle siguiente.
 */
const ReparacionDetalleContent = ({ reparacionId }: { reparacionId: number }) => {
  const navigate = useNavigate();
  const volverAlTablero = () => navigate('/reparaciones');

  const {
    data: rep,
    isLoading,
    isError,
    refetch,
    credenciales,
    limpiarCredenciales,
    refetchCredenciales,
  } = useReparacionQuery(reparacionId);
  const { repuestos: repuestosQuery, presupuestos: presupuestosQuery, cobros: cobrosQuery, cobrosHabilitado, cobrosSoloLectura, cobrosVisible } =
    useSeccionesDeOrden(reparacionId);
  const { data: cobros, isSuccess: cobrosSuccess } = cobrosQuery;
  const responderPresupuesto = useResponderPresupuestoTallerMutation(reparacionId);
  const represupuestarPresupuesto = useRepresupuestarMutation(reparacionId);
  const { isAdmin } = useAuth();
  const { data: perfil } = usePerfilQuery();
  const hasChargeRecovery = useCobroPendiente(reparacionId);
  const deleteMutation = useDeleteReparacionMutation();
  const deleteRepuesto = useDeleteRepuestoMutation();
  const repuestoDialogs = useRepuestoDialogs();
  const avisarCliente = useAvisarCliente();
  const deshacerAviso = useDeshacerAvisoMutation();
  // Aviso por WhatsApp registrado hace un momento: se aclara que no sabemos si el mensaje salió.
  const [avisoRecienId, setAvisoRecienId] = useState<number | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [ofrecerFoto, setOfrecerFoto] = useState(false);
  const [versionFotos, setVersionFotos] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cambioEstado, setCambioEstado] = useState<{ estadoInicial?: EstadoReparacion } | null>(null);
  const [presupuestoOpen, setPresupuestoOpen] = useState(false);
  const [cobroOpen, setCobroOpen] = useState(false);
  const [cobroToCancel, setCobroToCancel] = useState<Cobro | null>(null);
  const [reclamoOpen, setReclamoOpen] = useState(false);
  const [costoDe, setCostoDe] = useState<RepuestoParaCosto | null>(null);

  const repuestos = repuestosQuery.data ?? EMPTY_REPUESTOS;
  const presupuestos = presupuestosQuery.data ?? [];
  const cobroSeleccionado = cobroToCancel
    ? (cobros?.cobros.find((cobro) => cobro.id === cobroToCancel.id) ?? cobroToCancel)
    : null;

  const {
    cambiarEstadoSeguro,
    pending: estadoPending,
  } = useCambiarEstadoSeguro({
    reparacion: rep,
    limpiarCredenciales,
    refetchCredenciales,
    onSuccess: (estado) => {
      setCambioEstado(null);
      if (estado === 'ENTREGADO') setOfrecerFoto(true);
    },
  });

  if (isLoading) {
    return (
      <DashboardLayout title="Detalle de reparación">
        <DetalleSkeleton onBack={volverAlTablero} />
      </DashboardLayout>
    );
  }

  if (isError) {
    return (
      <DashboardLayout title="Detalle de reparación">
        <DetalleError onRetry={() => refetch()} onBack={volverAlTablero} />
      </DashboardLayout>
    );
  }

  if (!rep) {
    return (
      <DashboardLayout title="Detalle de reparación">
        <DetalleNoEncontrado onBack={volverAlTablero} />
      </DashboardLayout>
    );
  }

  const meta = getEstadoMeta(rep.estado);
  const transiciones = transicionesDe(rep);
  const editable = esEditable(rep);
  const eliminable = esEliminable(rep);
  const puedeCancelar = transiciones.includes('CANCELADO');
  // Una orden cerrada no se puede cancelar: no se le sugiere.
  const motivoNoEliminable = puedeCancelar ? MOTIVO_NO_ELIMINABLE : MOTIVO_NO_ELIMINABLE_CERRADA;
  const avisar = async () => {
    const resultado = await avisarCliente.registrar(rep.id, 'WHATSAPP');
    if (resultado) setAvisoRecienId(resultado.aviso.id);
  };
  const siguiente = meta.next && transiciones.includes(meta.next) ? meta.next : null;

  // Entregar pide precio final y confirmar saldo, y cancelar pide el cargo por revisión: pasan siempre por el diálogo de cambio de estado.
  const avanzar = (destino: EstadoReparacion) => {
    if (destino === 'ENTREGADO') setCambioEstado({ estadoInicial: destino });
    else cambiarEstadoSeguro({ estado: destino });
  };

  return (
    <DashboardLayout title="Detalle de reparación">
      <div>
        <BackToBoard onBack={volverAlTablero} />

        <div className={sideColumnLg}>
          {/* Columna principal */}
          <div className="flex min-w-0 flex-col gap-4">
            <DetalleCabecera reparacion={rep} onVerOrigen={(origenId) => navigate(`/reparaciones/${origenId}`)} />
            <RepuestosSection
              repuestos={repuestos}
              totalServidor={rep.totalRepuestos}
              pending={repuestosQuery.isPending}
              error={repuestosQuery.isError}
              success={repuestosQuery.isSuccess}
              editable={editable}
              noSeCobran={rep.estado === 'CANCELADO'}
              isAdmin={isAdmin}
              onRetry={() => void repuestosQuery.refetch()}
              onAgregar={repuestoDialogs.openNew}
              onEditar={repuestoDialogs.openEdit}
              onEliminar={repuestoDialogs.askDelete}
              onCambiarCosto={(r) => setCostoDe({
                id: r.id, nombre: r.nombre, cantidad: r.cantidad ?? 1, costoSugerido: null, costoActual: r.costo ?? undefined,
              })}
            />
            <OrdenTrabajoCard reparacion={rep} credenciales={credenciales} />
            {perfil?.fotosHabilitadas && <RepairPhotos repairId={rep.id} estado={rep.estado} editable={editable} version={versionFotos} />}
            <PresupuestosSection
              presupuestos={presupuestos}
              pending={presupuestosQuery.isPending}
              error={presupuestosQuery.isError}
              success={presupuestosQuery.isSuccess}
              editable={editable}
              responderPending={responderPresupuesto.isPending}
              represupuestarPending={represupuestarPresupuesto.isPending}
              onRetry={() => void presupuestosQuery.refetch()}
              onNuevo={() => setPresupuestoOpen(true)}
              onResponder={(presupuestoId, accion) => responderPresupuesto.mutate({ presupuestoId, accion })}
              onRepresupuestar={(presupuestoId) => represupuestarPresupuesto.mutate({ presupuestoId })}
            />
            {hasChargeRecovery && <CobroRecuperacionCard onRecuperar={() => setCobroOpen(true)} />}
            {/* Cobros (PRO) */}
            {cobrosVisible && (
              <CobrosSection
                reparacionId={rep.id}
                cobros={cobros}
                pending={cobrosQuery.isPending}
                error={cobrosQuery.isError}
                success={cobrosSuccess}
                isAdmin={isAdmin}
                soloLectura={cobrosSoloLectura}
                onRetry={() => void cobrosQuery.refetch()}
                onRegistrar={() => setCobroOpen(true)}
                onAnular={setCobroToCancel}
              />
            )}
          </div>

          {/* Columna lateral */}
          <div className="flex min-w-0 flex-col gap-4">
            <ClientePreciosCard reparacion={rep} />
            {/* Solo un administrador la ve; un backend anterior al módulo no manda `ganancia`. */}
            {isAdmin && rep.ganancia && <GananciaCard reparacion={rep} onCargarCosto={setCostoDe} />}
            <EstadoOrdenCard
              descripcion={meta.descripcion}
              conTransiciones={transiciones.length > 0}
              siguiente={siguiente}
              pending={estadoPending}
              clienteTelefono={rep.clienteTelefono ?? null}
              onAvanzar={avanzar}
              onCambiar={() => setCambioEstado({})}
              onAvisar={() => void avisar()}
              avisando={avisarCliente.pending}
              ultimoAviso={rep.ultimoAviso}
              avisoReciente={rep.ultimoAviso?.id === avisoRecienId}
              deshaciendo={deshacerAviso.isPending}
              onDeshacerAviso={(avisoId) => deshacerAviso.mutate({ reparacionId: rep.id, avisoId })}
            />
            <RepairEmailStatusCard repairId={rep.id} repairState={rep.estado} />
            <GarantiaCard reparacion={rep} onReclamo={() => setReclamoOpen(true)} />
            {rep.codigoSeguimiento && <SeguimientoCard codigoSeguimiento={rep.codigoSeguimiento} tallerTelefono={perfil?.taller.telefono} esTitular={perfil?.usuario?.role === 'ADMIN'} />}
            <AccionesOrden
              editable={editable}
              eliminable={eliminable}
              isAdmin={isAdmin}
              puedeCancelar={puedeCancelar}
              motivoNoEliminable={motivoNoEliminable}
              onEditar={() => setEditOpen(true)}
              onEliminar={() => setConfirmOpen(true)}
              onCancelar={() => setCambioEstado({ estadoInicial: 'CANCELADO' })}
            />
          </div>
        </div>
      </div>

      <ReparacionFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        editing={rep}
        credenciales={credenciales}
        onLimpiarCredenciales={limpiarCredenciales}
        onRefetchCredenciales={refetchCredenciales}
      />
      <ConfirmDialog
        isOpen={confirmOpen}
        title="Eliminar reparación"
        message={`Se elimina la reparación ${ordenLabel(rep)} (${equipoLabel(rep)}) para siempre: no queda en el historial y no se puede deshacer. Si solo querés sacarla del tablero, cancelala.`}
        loading={deleteMutation.isPending}
        onClose={() => setConfirmOpen(false)}
        onConfirm={async () => {
          try {
            await deleteMutation.mutateAsync(rep.id);
            navigate('/reparaciones');
          } catch {
            // El aviso ya explica el motivo; se vuelve a leer la orden por si cambió desde que se abrió.
            void refetch();
          }
          setConfirmOpen(false);
        }}
      />
      <CambioEstadoModal
        reparacion={cambioEstado ? rep : null}
        estadoInicial={cambioEstado?.estadoInicial}
        controlaCobros={cobrosHabilitado}
        pending={estadoPending}
        onClose={() => setCambioEstado(null)}
        onConfirm={cambiarEstadoSeguro}
      />

      {ofrecerFoto && perfil?.fotosHabilitadas && (
        <DeliveryPhotoOffer repairId={rep.id} onDone={() => {
          setOfrecerFoto(false);
          setVersionFotos((version) => version + 1);
        }} />
      )}

      <RepuestoFormModal
        isOpen={repuestoDialogs.formOpen}
        onClose={repuestoDialogs.closeForm}
        editing={repuestoDialogs.editing}
        lockedReparacionId={rep.id}
      />
      <PresupuestoFormModal
        isOpen={presupuestoOpen}
        onClose={() => setPresupuestoOpen(false)}
        reparacionId={rep.id}
        hasPendingBudget={presupuestos.some((p) => p.estado === 'PENDIENTE' && !p.vencido)}
      />
      <CostoRepuestoModal repuesto={isAdmin ? costoDe : null} onClose={() => setCostoDe(null)} />
      <ReclamoGarantiaModal isOpen={reclamoOpen} onClose={() => setReclamoOpen(false)} reparacion={rep} />
      <CobroFormModal
        isOpen={cobroOpen}
        onClose={() => setCobroOpen(false)}
        reparacionId={rep.id}
        saldo={cobrosSuccess ? cobros?.saldo : undefined}
        excedente={cobrosSuccess ? cobros?.excedente : undefined}
        requiereRevision={cobrosSuccess ? cobros?.requiereRevision : undefined}
      />
      <EliminarRepuestoDialog
        repuesto={repuestoDialogs.toDelete}
        loading={deleteRepuesto.isPending}
        onClose={repuestoDialogs.closeDelete}
        onConfirm={async () => {
          if (!repuestoDialogs.toDelete) return;
          await deleteRepuesto.mutateAsync(repuestoDialogs.toDelete.id);
          repuestoDialogs.closeDelete();
        }}
      />
      <CobroAnulacionModal
        isOpen={!!cobroToCancel}
        onClose={() => setCobroToCancel(null)}
        reparacionId={rep.id}
        cobro={cobroSeleccionado}
      />
    </DashboardLayout>
  );
};
