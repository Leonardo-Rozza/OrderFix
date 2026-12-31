import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormActions, Modal } from './Modal';
import { FormField } from './FormField';
import { AsyncCombobox, type AsyncComboboxOption } from './AsyncCombobox';
import { MoneyInput } from './MoneyInput';
import { CostoConMoneda, type MonedaCosto } from './CostoConMoneda';
import { SugerenciaPrecio } from './SugerenciaPrecio';
import { PreciosConfigModal } from './PreciosConfigModal';
import { UnsavedChangesGuard } from './UnsavedChangesGuard';
import { inputClass, btnGhost, btnPrimary } from './ui';
import {
  useCreateRepuestoMutation,
  useUpdateRepuestoMutation,
} from '../api/mutations/repuestos.mutations';
import {
  inventarioOptionsSource,
  useArticuloQuery,
  type ArticuloOptionMeta,
} from '../api/queries/inventario.queries';
import { getCamposInvalidos } from '../api/errors';
import { crearRepuestoSchema, type RepuestoFormData } from './repuestoSchema';
import { reparacionesOptionsSource } from '../features/reparaciones';
import { useFunciones } from '../api/queries/suscripcion.queries';
import { PlanCta } from './PlanCta';
import { useAuth } from '../store/auth.store';
import { useConfigPrecios } from '../hooks/useConfigPrecios';
import { dolaresAPesos } from '../utils/precios';
import type { Repuesto, RepuestoCreate, RepuestoUpdate } from '../types';
import { sinEmojis } from '../utils/texto';
import { EnteroInput } from './CampoFiltrado';
import { registroEntero } from '../utils/entero';

type FormData = RepuestoFormData;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  editing: Repuesto | null;
  /** Si viene, el repuesto queda asociado a esa reparación y se oculta el selector. */
  lockedReparacionId?: number;
}

const str = (v: string | undefined): string | undefined => (v && v.trim() !== '' ? v : undefined);
const numOpt = (v: number | '' | undefined): number | undefined =>
  v === '' || v === undefined || Number.isNaN(v) ? undefined : v;

export const RepuestoFormModal = ({
  isOpen,
  onClose,
  editing,
  lockedReparacionId,
}: Props) => {
  // El costo es dato del dueño: solo un administrador lo ve, lo carga y lo manda.
  const { isAdmin } = useAuth();
  const createMutation = useCreateRepuestoMutation();
  const updateMutation = useUpdateRepuestoMutation();
  // El inventario solo se ofrece al crear y si el plan lo habilita (PRO).
  const { inventario, isLoading: planCargando, isError: planConError } = useFunciones();
  const [articuloElegido, setArticuloElegido] = useState<ArticuloOptionMeta>();
  // El dólar y el recargo son del dueño: solo un administrador con el formulario abierto los pide.
  const { dolar, recargo, estadoDolar } = useConfigPrecios(isAdmin && isOpen);
  // Lo que eligió en el interruptor $ / US$; el costo guardado de un repuesto siempre está en pesos.
  const [monedaElegida, setMonedaElegida] = useState<MonedaCosto | null>(null);
  const [configAbierta, setConfigAbierta] = useState(false);
  const moneda: MonedaCosto = monedaElegida ?? 'ARS';
  // Se limpia al cerrar (no en un efecto): el próximo alta arranca sin artículo elegido.
  const cerrar = () => {
    setArticuloElegido(undefined);
    setMonedaElegida(null);
    setConfigAbierta(false);
    onClose();
  };
  const saving = createMutation.isPending || updateMutation.isPending;
  const selectedReparacion: AsyncComboboxOption | undefined = editing?.reparacionId
    ? {
        value: editing.reparacionId,
        label: `Reparación #${editing.reparacionId}`,
        sublabel: editing.reparacionEquipo?.trim() || 'Asociación actual',
      }
    : undefined;

  // Un repuesto vinculado a un artículo se puede reeditar: su cantidad mueve stock, que es del plan PRO.
  const vinculado = editing?.articuloId != null;
  const articuloVinculado = useArticuloQuery(editing?.articuloId, inventario && isOpen && vinculado);
  const usaInventario = !editing && articuloElegido !== undefined;
  const puedeCambiarCantidad = usaInventario || (vinculado && inventario);
  // Lo que se puede usar: el stock del artículo; al editar, también lo que este repuesto ya tiene tomado.
  const disponible = usaInventario
    ? articuloElegido?.stock
    : vinculado && articuloVinculado.data
      ? articuloVinculado.data.stock + (editing?.cantidad ?? 1)
      : undefined;
  const schema = useMemo(
    () => crearRepuestoSchema({ usaCantidad: puedeCambiarCantidad, disponible }),
    [puedeCambiarCantidad, disponible],
  );

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    trigger,
    control,
    formState: { errors, isDirty },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  // Si lo disponible cambia (llega el artículo), la cantidad ya escrita se vuelve a revisar.
  useEffect(() => {
    if (puedeCambiarCantidad && disponible !== undefined) void trigger('cantidad');
  }, [disponible, puedeCambiarCantidad, trigger]);

  useEffect(() => {
    if (!isOpen) return;
    reset({
      nombre: editing?.nombre ?? '',
      descripcion: editing?.descripcion ?? '',
      precio: editing?.precio ?? ('' as unknown as number),
      reparacionId: editing?.reparacionId ?? lockedReparacionId ?? '',
      articuloId: '',
      cantidad: editing?.articuloId != null ? (editing.cantidad ?? 1) : '',
      costo: isAdmin ? (editing?.costo ?? '') : '',
    });
  }, [isOpen, editing, lockedReparacionId, isAdmin, reset]);

  const costoEscrito = numOpt(useWatch({ control, name: 'costo' }));
  const costoEnPesos = costoEscrito === undefined
    ? null
    : moneda === 'USD' ? (dolar ? dolaresAPesos(costoEscrito, dolar.valor) : null) : costoEscrito;

  const onSubmit = async (data: FormData, commitAndClose: () => void) => {
    const artId = editing ? undefined : numOpt(data.articuloId);
    const reparacionId = editing && lockedReparacionId !== undefined
      ? (editing.reparacionId ?? lockedReparacionId)
      : (lockedReparacionId ?? numOpt(data.reparacionId));
    const base: RepuestoCreate = {
      nombre: data.nombre.trim(),
      precio: data.precio,
      descripcion: str(data.descripcion),
      // Un editor contextual nunca puede reasociar silenciosamente un repuesto
      // existente si la ruta cambia; fuera del contexto, el selector sí manda.
      reparacionId,
      articuloId: artId,
      cantidad: artId ? (numOpt(data.cantidad) ?? 1) : undefined,
    };
    // Al editar un repuesto vinculado la cantidad sólo viaja si cambió: no se reenvía una cantidad vieja.
    if (editing && vinculado && puedeCambiarCantidad) {
      const nueva = numOpt(data.cantidad);
      if (nueva !== undefined && nueva !== (editing.cantidad ?? 1)) base.cantidad = nueva;
    }

    if (isAdmin) {
      let costo = numOpt(data.costo);
      // En dólares se convierte acá: el servidor guarda el costo de un repuesto en pesos (una foto del día).
      if (moneda === 'USD' && costo !== undefined) {
        if (!dolar) {
          setError('costo', { message: 'No hay cotización del dólar para convertir. Cargá el costo en pesos.' });
          return;
        }
        costo = dolaresAPesos(costo, dolar.valor);
      }
      if (!editing) {
        if (costo !== undefined) base.costo = costo;
      } else if (costo !== (editing.costo ?? undefined)) {
        // Vaciar un costo guardado lo borra (null); si no cambió, no se manda.
        base.costo = costo ?? null;
      }
    }

    try {
      if (editing) {
        const payload: RepuestoUpdate = { id: editing.id, ...base };
        await updateMutation.mutateAsync(payload);
      } else {
        await createMutation.mutateAsync(base);
      }
    } catch (error) {
      // La mutación muestra el error; el formulario y su guard quedan activos. Si el servidor marcó campos, se ven en su campo.
      const campos = getCamposInvalidos(error);
      for (const campo of ['nombre', 'descripcion', 'precio', 'cantidad', 'costo'] as const) {
        if (campos[campo]) setError(campo, { message: campos[campo] });
      }
      return;
    }
    commitAndClose();
  };

  return (
    <>
    <UnsavedChangesGuard
      isOpen={isOpen}
      isDirty={isDirty}
      isBusy={saving}
      onClose={cerrar}
    >
      {({ requestClose, commitAndClose, isSuspended }) => (
        <Modal
          isOpen
          onClose={requestClose}
          title={editing ? 'Editar repuesto' : 'Nuevo repuesto'}
          size="md"
          preventClose={saving}
          suspended={isSuspended}
          footer={(
            <FormActions>
              <button type="button" className={btnGhost} onClick={requestClose} disabled={saving}>
                Cancelar
              </button>
              <button type="submit" form="repuesto-form" className={btnPrimary} disabled={saving || !!errors.cantidad}>
                {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear repuesto'}
              </button>
            </FormActions>
          )}
        >
          <form
            noValidate
            id="repuesto-form"
            onSubmit={handleSubmit((data) => onSubmit(data, commitAndClose))}
            aria-busy={saving}
          >
        <fieldset disabled={saving} className="m-0 min-w-0 space-y-4 border-0 p-0">
        {/* Tomar del inventario (solo al crear) → descuenta stock */}
        {!editing && inventario ? (
          <FormField label="Artículo del inventario (opcional)" htmlFor="articuloId">
            {(accessibility) => (
              <Controller
                control={control}
                name="articuloId"
                render={({ field }) => (
                  <AsyncCombobox<number, ArticuloOptionMeta>
                    ref={field.ref}
                    source={inventarioOptionsSource}
                    id="articuloId"
                    name={field.name}
                    enabled={isOpen}
                    disabled={saving}
                    value={typeof field.value === 'number' && !Number.isNaN(field.value) ? field.value : undefined}
                    emptyLabel="Cargar a mano (sin descontar stock)"
                    placeholder="Cargar a mano (sin descontar stock)"
                    searchPlaceholder="Buscar por nombre o SKU…"
                    searchAriaLabel="Buscar artículo del inventario"
                    entityName="artículo"
                    entityNamePlural="artículos"
                    errorMessage="No pudimos cargar el inventario. Podés continuar a mano."
                    aria-describedby={accessibility['aria-describedby']}
                    onBlur={field.onBlur}
                    onChange={(v, option) => {
                      field.onChange(v ?? '');
                      setArticuloElegido(option?.meta);
                      if (option?.meta) {
                        setValue('nombre', sinEmojis(option.meta.nombre), { shouldDirty: true, shouldValidate: true });
                        setValue('precio', option.meta.precio, { shouldDirty: true, shouldValidate: true });
                        setValue('cantidad', 1, { shouldDirty: true });
                        // Sin costo en el artículo el campo queda vacío: no se arrastra uno de otro artículo.
                        // El costo del artículo viene en pesos: se vuelve a pesos para no leerlo como dólares.
                        if (isAdmin) {
                          setMonedaElegida('ARS');
                          setValue('costo', option.meta.costo ?? '', { shouldDirty: true, shouldValidate: true });
                        }
                      }
                    }}
                  />
                )}
              />
            )}
          </FormField>
        ) : null}
        {!editing && !inventario && !planCargando && !planConError ? (
          <p className="rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] text-text-2">
            Descontar del inventario es una función del plan PRO. Por ahora cargá el repuesto a mano.{' '}
            <PlanCta />
          </p>
        ) : null}

        <FormField label="Nombre" required error={errors.nombre?.message} htmlFor="nombre">
          <input id="nombre" type="text" {...register('nombre')} className={inputClass(!!errors.nombre)} placeholder="Ej: Módulo de pantalla" />
        </FormField>

        <FormField label="Descripción" error={errors.descripcion?.message} htmlFor="descripcion">
          <textarea
            id="descripcion"
            rows={2}
            {...register('descripcion')}
            className={`${inputClass(!!errors.descripcion)} resize-none`}
            placeholder="Detalle opcional (calidad, origen…)"
          />
        </FormField>

        <div className={`grid grid-cols-1 gap-4 ${usaInventario || vinculado || isAdmin ? 'sm:grid-cols-2' : ''}`}>
          <FormField label="Precio" required error={errors.precio?.message} htmlFor="precio">
            {(accessibility) => (
              <>
                <Controller
                  control={control}
                  name="precio"
                  render={({ field }) => (
                    <MoneyInput
                      ref={field.ref}
                      id="precio"
                      name={field.name}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      hasError={!!errors.precio}
                      aria-invalid={accessibility['aria-invalid']}
                      aria-describedby={accessibility['aria-describedby']}
                      aria-required={accessibility['aria-required']}
                    />
                  )}
                />
                {isAdmin && (
                  <SugerenciaPrecio
                    costo={costoEnPesos}
                    recargo={recargo}
                    onUsar={(precio) => setValue('precio', precio, { shouldDirty: true, shouldValidate: true })}
                    onDefinir={() => setConfigAbierta(true)}
                  />
                )}
              </>
            )}
          </FormField>
          {isAdmin && (
            <FormField label="Costo (opcional)" error={errors.costo?.message} htmlFor="costo">
              {(accessibility) => (
                <>
                  <Controller
                    control={control}
                    name="costo"
                    render={({ field }) => (
                      <CostoConMoneda
                        inputRef={field.ref}
                        id="costo"
                        name={field.name}
                        moneda={moneda}
                        onMonedaChange={setMonedaElegida}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        hasError={!!errors.costo}
                        dolar={dolar}
                        estadoDolar={estadoDolar}
                        onConfigurarDolar={() => setConfigAbierta(true)}
                        aria-invalid={accessibility['aria-invalid']}
                        aria-describedby={['costo-ayuda', accessibility['aria-describedby']].filter(Boolean).join(' ')}
                      />
                    )}
                  />
                  <p id="costo-ayuda" className="text-[12.5px] text-text-3">
                    Lo que te costó a vos, por unidad. Solo lo ven los administradores.
                  </p>
                </>
              )}
            </FormField>
          )}
          {(usaInventario || vinculado) && (
            <FormField label="Cantidad (descuenta stock)" htmlFor="cantidad" error={errors.cantidad?.message}>
              {(accessibility) => (
                <>
                  <EnteroInput
                    id="cantidad"
                    digitos={7}
                    minimo={1}
                    maximo={disponible === undefined ? undefined : Math.max(1, disponible)}
                    vacio={1}
                    {...register('cantidad', { ...registroEntero, onChange: () => { if (puedeCambiarCantidad) void trigger('cantidad'); } })}
                    disabled={!puedeCambiarCantidad}
                    hasError={!!errors.cantidad}
                    placeholder="1"
                    aria-invalid={accessibility['aria-invalid']}
                    aria-describedby={['cantidad-ayuda', accessibility['aria-describedby']].filter(Boolean).join(' ')}
                  />
                  <p id="cantidad-ayuda" className="text-[12.5px] text-text-3">
                    {vinculado && !inventario
                      ? (planCargando ? '' : 'Cambiar la cantidad mueve stock del inventario, que es una función del plan PRO.')
                      : disponible !== undefined ? `Disponible: ${disponible}` : ''}
                  </p>
                </>
              )}
            </FormField>
          )}
        </div>

        {/* Selector de reparación solo si no viene fijada */}
        {lockedReparacionId === undefined ? (
          <FormField label="Reparación asociada" error={errors.reparacionId?.message} htmlFor="reparacionId">
            {(accessibility) => (
              <Controller
                control={control}
                name="reparacionId"
                render={({ field }) => (
                  <AsyncCombobox
                    key={editing?.id ?? 'new'}
                    ref={field.ref}
                    source={reparacionesOptionsSource}
                    id="reparacionId"
                    name={field.name}
                    enabled={isOpen}
                    disabled={saving}
                    value={typeof field.value === 'number' && !Number.isNaN(field.value) ? field.value : undefined}
                    selectedOption={selectedReparacion}
                    emptyLabel="Sin asociar"
                    placeholder="Sin asociar"
                    searchPlaceholder="Buscar por orden, equipo o cliente…"
                    searchAriaLabel="Buscar reparación"
                    entityName="reparación"
                    entityNamePlural="reparaciones"
                    partialEmptyMessage="No hay reparaciones abiertas entre las cargadas."
                    errorMessage="No pudimos cargar las reparaciones. Podés dejar el repuesto sin asociar."
                    hasError={!!errors.reparacionId}
                    aria-invalid={accessibility['aria-invalid']}
                    aria-describedby={accessibility['aria-describedby']}
                    onBlur={field.onBlur}
                    onChange={(value) => field.onChange(value ?? '')}
                  />
                )}
              />
            )}
          </FormField>
        ) : null}
        </fieldset>
          </form>
        </Modal>
      )}
    </UnsavedChangesGuard>
    <PreciosConfigModal isOpen={isOpen && configAbierta} onClose={() => setConfigAbierta(false)} />
    </>
  );
};
