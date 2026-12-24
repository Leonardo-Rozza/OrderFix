import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormActions, Modal } from './Modal';
import { CategoriaInput } from './CategoriaInput';
import { MoneyInput } from './MoneyInput';
import { CostoConMoneda, type MonedaCosto } from './CostoConMoneda';
import { SugerenciaPrecio } from './SugerenciaPrecio';
import { PreciosConfigModal } from './PreciosConfigModal';
import { FormField } from './FormField';
import { inputClass, btnGhost, btnPrimary } from './ui';
import { useCreateArticuloMutation, useUpdateArticuloMutation } from '../api/mutations/inventario.mutations';
import type { Articulo, ArticuloCreate, ArticuloUpdate } from '../types';
import { UnsavedChangesGuard } from './UnsavedChangesGuard';
import { articuloSchema, type ArticuloFormData } from './articuloSchema';
import { getCamposInvalidos } from '../api/errors';
import { useAuth } from '../store/auth.store';
import { AYUDA_STOCK_MINIMO } from '../config/inventarioReglas';
import { useConfigPrecios } from '../hooks/useConfigPrecios';
import { dolaresAPesos, formatPesos } from '../utils/precios';

type FormData = ArticuloFormData;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  editing: Articulo | null;
}

const num = (v: number | '' | undefined): number | undefined =>
  v === '' || v === undefined || Number.isNaN(v) ? undefined : v;
const str = (v: string | undefined): string | undefined => (v && v.trim() !== '' ? v : undefined);

export const ArticuloFormModal = ({ isOpen, onClose, editing }: Props) => {
  // El costo es dato del dueño: un empleado no lo recibe, no lo ve y no lo manda.
  const { isAdmin } = useAuth();
  const createMutation = useCreateArticuloMutation();
  const updateMutation = useUpdateArticuloMutation();
  const saving = createMutation.isPending || updateMutation.isPending;
  // El dólar y el recargo son del dueño: solo un administrador con el formulario abierto los pide.
  const { dolar, recargo, estadoDolar } = useConfigPrecios(isAdmin && isOpen);
  // Lo que eligió el usuario; mientras no toque el interruptor manda cómo está guardado el artículo.
  const [monedaElegida, setMonedaElegida] = useState<MonedaCosto | null>(null);
  const [configAbierta, setConfigAbierta] = useState(false);
  const moneda: MonedaCosto = monedaElegida ?? (editing?.costoUsd != null ? 'USD' : 'ARS');
  const cerrar = () => {
    setMonedaElegida(null);
    setConfigAbierta(false);
    onClose();
  };

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    control,
    formState: { errors, isDirty },
  } = useForm<FormData>({ resolver: zodResolver(articuloSchema) });

  useEffect(() => {
    if (!isOpen) return;
    reset({
      nombre: editing?.nombre ?? '',
      sku: editing?.sku ?? '',
      descripcion: editing?.descripcion ?? '',
      categoria: editing?.categoria ?? '',
      precio: editing?.precio ?? ('' as unknown as number),
      // Un artículo cargado en dólares muestra su importe en dólares, no la conversión.
      costo: editing?.costoUsd ?? editing?.costo ?? '',
      // Los inputs nativos con `valueAsNumber` representan el vacío como NaN;
      // usar el mismo valor como baseline evita un dirty espurio.
      stock: Number.NaN,
      stockMinimo: editing?.stockMinimo ?? Number.NaN,
    });
  }, [isOpen, editing, reset]);

  const costoEscrito = num(useWatch({ control, name: 'costo' }));
  const costoEnPesos = costoEscrito === undefined
    ? null
    : moneda === 'USD' ? (dolar ? dolaresAPesos(costoEscrito, dolar.valor) : null) : costoEscrito;

  const onSubmit = async (data: FormData, commitAndClose: () => void) => {
    const importe = num(data.costo);
    // En dólares va solo costoUsd (el servidor rechaza los dos juntos); en pesos, costo y costoUsd en null.
    const costos: Pick<ArticuloCreate, 'costo' | 'costoUsd'> = moneda === 'USD'
      ? { costoUsd: importe ?? null }
      : { costo: importe, costoUsd: null };
    const base: ArticuloCreate = {
      nombre: data.nombre.trim(),
      sku: str(data.sku),
      descripcion: str(data.descripcion),
      categoria: str(data.categoria?.trim()) ?? null,
      // Solo el titular cambia un precio: el empleado devuelve el que recibió.
      precio: editing && !isAdmin ? editing.precio : data.precio,
      ...(isAdmin ? costos : {}),
      // Vaciar el campo significa "sin mínimo": se guarda 0, no se conserva el valor anterior.
      stockMinimo: num(data.stockMinimo) ?? 0,
    };

    try {
      if (editing) {
        // El stock no se cambia con PUT (se mueve con ajustes)
        const payload: ArticuloUpdate = { id: editing.id, ...base };
        await updateMutation.mutateAsync(payload);
      } else {
        await createMutation.mutateAsync({ ...base, stock: num(data.stock) });
      }
    } catch (error) {
      // La mutación muestra el error; el formulario y su guard quedan activos. Si el servidor marcó campos, se ven en su campo.
      const campos = getCamposInvalidos(error);
      for (const campo of ['nombre', 'sku', 'descripcion', 'categoria', 'precio', 'costo', 'stock', 'stockMinimo'] as const) {
        if (campos[campo]) setError(campo, { message: campos[campo] });
      }
      // El costo en dólares se muestra en el mismo campo de costo.
      if (campos.costoUsd) setError('costo', { message: campos.costoUsd });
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
          title={editing ? 'Editar artículo' : 'Nuevo artículo'}
          size="md"
          preventClose={saving}
          suspended={isSuspended}
          footer={(
            <FormActions>
              <button type="button" className={btnGhost} onClick={requestClose} disabled={saving}>
                Cancelar
              </button>
              <button type="submit" form="articulo-form" className={btnPrimary} disabled={saving}>
                {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear artículo'}
              </button>
            </FormActions>
          )}
        >
          <form
            id="articulo-form"
            onSubmit={handleSubmit((data) => onSubmit(data, commitAndClose))}
            noValidate
            aria-busy={saving}
          >
        <fieldset disabled={saving} className="m-0 min-w-0 space-y-4 border-0 p-0">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.6fr_1fr]">
          <FormField label="Nombre" required error={errors.nombre?.message} htmlFor="nombre">
            <input id="nombre" type="text" {...register('nombre')} className={inputClass(!!errors.nombre)} placeholder="Ej: Pantalla iPhone 11" />
          </FormField>
          <FormField label="SKU" error={errors.sku?.message} htmlFor="sku">
            <input id="sku" type="text" {...register('sku')} className={inputClass(!!errors.sku)} placeholder="PANT-IP11" />
          </FormField>
        </div>

        <FormField label="Descripción" error={errors.descripcion?.message} htmlFor="descripcion">
          <input id="descripcion" type="text" {...register('descripcion')} className={inputClass(!!errors.descripcion)} placeholder="Opcional" />
        </FormField>

        <FormField label="Categoría" error={errors.categoria?.message} htmlFor="categoria">
          {(accessibility) => (
            <Controller
              control={control}
              name="categoria"
              render={({ field }) => (
                <CategoriaInput
                  id="categoria"
                  value={field.value ?? ''}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  hasError={!!errors.categoria}
                  aria-invalid={accessibility['aria-invalid']}
                  aria-describedby={accessibility['aria-describedby']}
                />
              )}
            />
          )}
        </FormField>

        <div className={`grid grid-cols-1 gap-4 ${isAdmin ? 'sm:grid-cols-2' : ''}`}>
          {editing && !isAdmin ? (
            <div className="space-y-1 text-[13px]">
              <p className="font-bold text-text">Precio venta</p>
              <p className="text-[15px] text-text">{formatPesos(editing.precio)}</p>
              <p className="text-[12.5px] text-text-3">Solo el titular del taller puede cambiarlo.</p>
              {errors.precio?.message && <p role="alert" className="text-danger-fg">{errors.precio.message}</p>}
            </div>
          ) : <FormField label="Precio venta" required error={errors.precio?.message} htmlFor="precio">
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
                    precioActual={editing?.precio}
                    onUsar={(precio) => setValue('precio', precio, { shouldDirty: true, shouldValidate: true })}
                    onDefinir={() => setConfigAbierta(true)}
                  />
                )}
              </>
            )}
          </FormField>}
          {isAdmin && (
            <FormField label="Costo" error={errors.costo?.message} htmlFor="costo">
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
                  <p id="costo-ayuda" className="text-[12.5px] text-text-3">Solo lo ven los administradores.</p>
                </>
              )}
            </FormField>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {!editing && (
            <FormField label="Stock inicial" error={errors.stock?.message} htmlFor="stock">
              <input id="stock" type="number" step="1" min="0" {...register('stock', { valueAsNumber: true })} className={inputClass(!!errors.stock)} placeholder="0" />
            </FormField>
          )}
          <FormField label="Stock mínimo" error={errors.stockMinimo?.message} htmlFor="stockMinimo">
            {(accessibility) => (
              <>
                <input
                  id="stockMinimo"
                  type="number"
                  step="1"
                  min="0"
                  {...register('stockMinimo', { valueAsNumber: true })}
                  className={inputClass(!!errors.stockMinimo)}
                  placeholder="0"
                  aria-invalid={accessibility['aria-invalid']}
                  aria-describedby={['stockMinimo-ayuda', accessibility['aria-describedby']].filter(Boolean).join(' ')}
                />
                <p id="stockMinimo-ayuda" className="text-[12.5px] text-text-3">{AYUDA_STOCK_MINIMO}</p>
              </>
            )}
          </FormField>
        </div>
        {editing && (
          <p className="text-[12px] text-text-3">El stock se mueve con ajustes (+/−), no desde acá.</p>
        )}
        </fieldset>
          </form>
        </Modal>
      )}
    </UnsavedChangesGuard>
    <PreciosConfigModal isOpen={isOpen && configAbierta} onClose={() => setConfigAbierta(false)} />
    </>
  );
};
