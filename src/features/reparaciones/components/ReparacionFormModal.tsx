import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormActions, Modal } from '../../../components/Modal';
import { BotonConMotivo } from '../../../components/BotonConMotivo';
import { PlanCta } from '../../../components/PlanCta';
import { useSuscripcionQuery } from '../../../api/queries/suscripcion.queries';
import { quotaWarning } from '../../../utils/planStatus';
import { motivoCupoAgotado } from '../../../config/planReglas';
import { UnsavedChangesGuard } from '../../../components/UnsavedChangesGuard';
import { FormField } from '../../../components/FormField';
import { FotoUploader } from '../../../components/FotoUploader';
import { usePerfilQuery } from '../../../api/queries/perfil.queries';
import { PhotoConsentPanel } from '../../../components/PhotoConsentPanel';
import { btnGhost, btnPrimary, inputClass } from '../../../components/ui';
import { ESTADOS, ESTADOS_INICIALES, getEstadoMeta } from '../../../config/estados';
import { useAuth } from '../../../store/auth.store';
import { sessionKey } from '../../../utils/jwt';
import { tipoEquipoLabel, type TipoEquipo } from '../../equipos';
import { useGuardarReparacion, type PhotoTarget } from '../hooks/useGuardarReparacion';
import { useTecnicosAsignables } from '../hooks/useTecnicosAsignables';
import { clienteLabel, transicionesDe } from '../reparacion';
import { CAMPOS_EN_DETALLES, VALORES_POR_DEFECTO, valoresDeAlta, valoresDeEdicion } from '../reparacionForm';
import { reparacionFormSchema, MAX, type ReparacionFormData } from '../schemas';
import type { CuentaVinculada, Reparacion, ReparacionCredenciales } from '../types';
import { ReparacionFormClienteEquipoNuevo } from './ReparacionFormClienteEquipoNuevo';
import { ReparacionFormDetallesIngreso } from './ReparacionFormDetallesIngreso';
import { ReparacionFormEquipoExistente } from './ReparacionFormEquipoExistente';
import { ReparacionFormEstadoPrecios } from './ReparacionFormEstadoPrecios';
import { ReparacionFormModoSelector } from './ReparacionFormModoSelector';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** Cleanup al abandonar la ruta; no debe iniciar una segunda navegación. */
  onNavigationDiscard?: () => void;
  editing: Reparacion | null;
  /** Se llama tras crear por carga rápida, con el id de la reparación nueva. */
  onCreated?: (reparacionId: number) => void;
  /** Solo la ficha autenticada conoce estos valores; un listado nunca los pasa. */
  credenciales?: ReparacionCredenciales;
  /** Borra la copia efímera de la ficha antes de entregar el equipo. */
  onLimpiarCredenciales?: () => void;
  /** Si la entrega falla, vuelve a pedir el detalle seguro al backend. */
  onRefetchCredenciales?: () => Promise<ReparacionCredenciales>;
}

export const ReparacionFormModal = ({
  isOpen,
  onClose,
  onNavigationDiscard,
  editing,
  onCreated,
  credenciales,
  onLimpiarCredenciales,
  onRefetchCredenciales,
}: Props) => {
  const [fotosIngreso, setFotosIngreso] = useState<File[]>([]);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [photoTarget, setPhotoTarget] = useState<PhotoTarget | null>(null);
  const [preparingPhotos, setPreparingPhotos] = useState(false);
  const detallesRef = useRef<HTMLDetailsElement>(null);
  const formKeyRef = useRef<string | null>(null);
  const { isAdmin, token } = useAuth();
  const { data: perfil } = usePerfilQuery();
  // Sólo al crear: en una orden guardada las fotos se manejan desde la reparación.
  const pideFotos = !editing && Boolean(perfil?.fotosHabilitadas);
  const tecnicos = useTecnicosAsignables(isAdmin, editing);
  // El cupo mensual solo se mira al crear: editar o cambiar el estado de una orden no lo consume.
  const { data: suscripcion } = useSuscripcionQuery(isOpen && !editing);
  const cupo = !editing ? quotaWarning(suscripcion) : null;
  const motivoCupo = cupo?.agotada ? motivoCupoAgotado(isAdmin) : null;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    control,
    setError,
    formState: { errors, isDirty },
  } = useForm<ReparacionFormData>({
    resolver: zodResolver(reparacionFormSchema),
    defaultValues: VALORES_POR_DEFECTO,
  });

  const { guardar, saving } = useGuardarReparacion({
    editing,
    credenciales,
    puedeAsignarTecnico: isAdmin && !tecnicos.pending && !tecnicos.error,
    hayFotos: fotosIngreso.length > 0,
    photoTarget,
    setPhotoTarget,
    setErrorGeneral,
    setValue,
    setError,
    detallesRef,
    onCreated,
    onLimpiarCredenciales,
    onRefetchCredenciales,
  });

  const modo = watch('modo');
  const esRapido = !editing && modo === 'nuevo';
  const tipoNuevo = watch('equipoTipo');
  const [tipoSeleccionado, setTipoSeleccionado] = useState<TipoEquipo>('OTRO');
  const tipoActual = esRapido ? tipoNuevo : editing?.equipoTipo ?? tipoSeleccionado;
  const editingEquipoNombre = editing
    ? `${editing.equipoMarca ?? ''} ${editing.equipoModelo ?? ''}`.trim()
    : '';
  const editingEquipoOption = editing && editingEquipoNombre
    ? {
      value: editing.equipoId,
      label: editingEquipoNombre,
      sublabel: [tipoEquipoLabel(editing.equipoTipo), editing.clienteNombre ? clienteLabel(editing) : undefined].filter(Boolean).join(' · '),
      meta: { tipo: editing.equipoTipo ?? 'OTRO' },
    }
    : undefined;
  const cuentaVinculada = watch('tieneCuentaVinculada');
  const conoceCredenciales = watch('clienteConoceCredenciales');
  // Sólo lo que se puede elegir hoy: al crear, los tres estados de arranque; al editar, el actual y sus destinos.
  const estadosDisponibles = editing
    // Entregar, cancelar y abandonar se hacen desde "Cambiar estado": ahí se pide el precio (o el cargo por revisión) y se confirma el saldo.
    ? [editing.estado, ...transicionesDe(editing).filter((estado) => estado !== 'ENTREGADO' && estado !== 'CANCELADO' && estado !== 'ABANDONADO')].map((estado) => getEstadoMeta(estado))
    : ESTADOS_INICIALES.map((estado) => ESTADOS[estado]);
  const estadoElegido = watch('estado');

  useEffect(() => {
    if (!isOpen) {
      // El modal queda montado aunque esté oculto: borrar explícitamente los
      // secretos evita que sobrevivan en react-hook-form entre aperturas.
      setValue('patronDesbloqueo', '');
      setValue('pinDesbloqueo', '');
      setFotosIngreso([]);
      setPhotoTarget(null);
      formKeyRef.current = null;
      return;
    }

    // sessionKey sobrevive a la renovación del token: renovar no es cambiar de sesión.
    const formKey = `${sessionKey(token) ?? ''}:${editing ? `editar-${editing.id}` : 'crear'}`;
    // Una invalidación del detalle no debe pisar lo que el técnico ya escribió.
    if (formKeyRef.current === formKey) return;
    formKeyRef.current = formKey;
    setFotosIngreso([]);
    setPhotoTarget(null);

    if (editing) {
      reset(valoresDeEdicion(editing, credenciales));
    } else {
      setTipoSeleccionado('OTRO');
      reset(valoresDeAlta());
    }
  }, [isOpen, editing, credenciales, reset, setValue, token]);

  const onInvalid = (invalid: typeof errors) => {
    const campos = Object.keys(invalid);
    const plegado = campos.find((campo) => CAMPOS_EN_DETALLES.has(campo));
    if (!plegado) return;
    if (detallesRef.current) detallesRef.current.open = true;
    // Si además hay un error a la vista, el foco queda en ese: es el primero que se corrige.
    if (campos.some((campo) => !CAMPOS_EN_DETALLES.has(campo))) return;
    window.requestAnimationFrame(() => {
      const field = document.getElementById(plegado);
      field?.focus();
      field?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    });
  };

  const handleCuentaVinculadaChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const cuenta = event.target.value as CuentaVinculada;
    setValue('tieneCuentaVinculada', cuenta, { shouldDirty: true });
    if (cuenta === 'NINGUNA') {
      setValue('clienteConoceCredenciales', false, { shouldDirty: true });
    }
  };

  const partialCloseCopy = photoTarget
    ? {
      message: 'La reparación ya está guardada. Si cerrás ahora, estas fotos no se guardan: después podés agregarlas desde la reparación.',
      discardLabel: 'Cerrar y completar después',
    }
    : undefined;

  return (
    <UnsavedChangesGuard
      isOpen={isOpen}
      isDirty={isDirty || preparingPhotos || Boolean(photoTarget) || fotosIngreso.length > 0}
      isBusy={saving}
      onClose={onClose}
      onNavigationDiscard={onNavigationDiscard}
      copy={partialCloseCopy}
    >
      {(guard) => (
        <Modal
          isOpen
          onClose={guard.requestClose}
          title={photoTarget ? 'Fotos de la reparación guardada' : editing ? 'Editar reparación' : 'Nueva reparación'}
          size="lg"
          preventClose={saving}
          suspended={guard.isSuspended}
          footer={(
            <FormActions>
              <button type="button" className={btnGhost} onClick={guard.requestClose} disabled={saving}>
                {photoTarget ? 'Cerrar y completar después' : 'Cancelar'}
              </button>
              {!photoTarget && motivoCupo && (
                <BotonConMotivo className={`${btnPrimary} opacity-60`} onClick={() => undefined} motivo={motivoCupo} onMotivo={() => undefined}>
                  Crear reparación
                </BotonConMotivo>
              )}
              {!photoTarget && !motivoCupo && <button type="submit" form="reparacion-form" className={btnPrimary} disabled={saving || preparingPhotos}>
                {preparingPhotos
                  ? 'Preparando foto…'
                  : saving
                    ? 'Guardando…'
                    : editing
                      ? 'Guardar cambios'
                      : 'Crear reparación'}
              </button>}
            </FormActions>
          )}
        >
          {photoTarget ? <PhotoConsentPanel
            repairId={photoTarget.id}
            photos={fotosIngreso.map((file) => ({ file, momento: 'INGRESO' as const }))}
            onDone={() => {
              guard.commitAndClose();
              if (photoTarget.created) onCreated?.(photoTarget.id);
            }}
          /> : <form
            id="reparacion-form"
            onSubmit={handleSubmit((data) => (preparingPhotos ? undefined : guardar(data, guard.commitAndClose)), onInvalid)}
            noValidate
          >
            {cupo && (
              <p
                role="status"
                className="mb-4 rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-[13px] font-semibold text-warning"
              >
                {cupo.agotada
                  ? <>{motivoCupo}{' '}{isAdmin && <PlanCta />}</>
                  : <>Te quedan {cupo.restantes} de {suscripcion?.limiteReparacionesMes} este mes</>}
              </p>
            )}
            {errorGeneral && (
              <p role="alert" className="mb-4 rounded-lg border border-danger bg-danger-soft px-3 py-2 text-[13px] text-danger-fg">
                {errorGeneral}
              </p>
            )}
            <fieldset
              disabled={saving}
              aria-busy={saving}
              className="m-0 min-w-0 space-y-4 border-0 p-0"
            >
              {/* Selector de modo (solo al crear) */}
              {!editing && (
                <ReparacionFormModoSelector
                  modo={modo}
                  blocking={saving}
                  onChange={(m) => setValue('modo', m, { shouldDirty: true })}
                />
              )}

              {/* MODO NUEVO: datos mínimos de cliente + equipo */}
              {esRapido && (
                <ReparacionFormClienteEquipoNuevo control={control} register={register} errors={errors} blocking={saving} telefono={watch('clienteTelefono')} tipo={tipoNuevo} />
              )}

              {/* MODO EXISTENTE: seleccionar equipo */}
              {(editing || modo === 'existente') && (
                <ReparacionFormEquipoExistente
                  control={control}
                  errors={errors}
                  enabled={isOpen && !editing && modo === 'existente'}
                  selectedOption={editingEquipoOption}
                  disabled={!!editing || saving}
                  onTipoChange={setTipoSeleccionado}
                />
              )}

              <FormField label="Problema reportado" required error={errors.descripcionProblema?.message} htmlFor="descripcionProblema">
                <textarea
                  id="descripcionProblema"
                  rows={3}
                  maxLength={MAX.descripcion}
                  {...register('descripcionProblema')}
                  className={`${inputClass(!!errors.descripcionProblema)} resize-none`}
                  placeholder="Ej: No carga, pantalla rota, no enciende…"
                />
              </FormField>

              {pideFotos && (
                <div role="group" aria-labelledby="fotosIngreso-titulo" className="min-w-0 space-y-1.5">
                  <p id="fotosIngreso-titulo" className="text-[13px] font-bold text-text">Fotos de cómo llegó (opcional)</p>
                  <FotoUploader id="fotosIngreso" value={fotosIngreso} onChange={setFotosIngreso}
                    disabled={saving} onBusyChange={setPreparingPhotos}
                    hint="Se guardan después de crear la reparación, cuando confirmás que el cliente las autorizó." />
                </div>
              )}

              <div className="space-y-4">
                <ReparacionFormEstadoPrecios
                  register={register}
                  control={control}
                  errors={errors}
                  blocking={saving}
                  editando={!!editing}
                  estadosDisponibles={estadosDisponibles}
                  estadoElegido={estadoElegido}
                />
                <ReparacionFormDetallesIngreso
                  register={register}
                  errors={errors}
                  detallesRef={detallesRef}
                  tipoActual={tipoActual}
                  cuentaVinculada={cuentaVinculada}
                  conoceCredenciales={conoceCredenciales}
                  onCuentaVinculadaChange={handleCuentaVinculadaChange}
                  isAdmin={isAdmin}
                  tecnicos={tecnicos}
                />
              </div>
            </fieldset>
          </form>}
        </Modal>
      )}
    </UnsavedChangesGuard>
  );
};
