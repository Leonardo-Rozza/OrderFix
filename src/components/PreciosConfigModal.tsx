import { useEffect } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormActions, Modal } from './Modal';
import { FormField } from './FormField';
import { MoneyInput } from './MoneyInput';
import { ErrorState } from './ErrorState';
import { btnGhost, btnPrimary, inputClass } from './ui';
import { usePreciosConfigQuery } from '../api/queries/precios.queries';
import { useGuardarPreciosConfigMutation } from '../api/mutations/precios.mutations';
import { getCamposInvalidos } from '../api/errors';
import { useAuth } from '../store/auth.store';
import { fechaCorta, formatPesos, precioSugerido } from '../utils/precios';
import { leerRecargo, preciosConfigSchema, type PreciosConfigFormData } from './preciosConfigSchema';
import type { PreciosConfig, PreciosConfigUpdate } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const FORM_ID = 'precios-config-form';
const EJEMPLO_COSTO = 10_000;

const numeroAdmin = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const aFormulario = (config: PreciosConfig): PreciosConfigFormData => ({
  // El dólar propio, si existe, es el que manda; sin oficial publicado no hay otra opción.
  fuente: config.dolarPropio != null || !config.dolarOficial ? 'PROPIO' : 'OFICIAL',
  dolarPropio: config.dolarPropio ?? '',
  recargo: config.recargo == null ? '' : String(config.recargo).replace('.', ','),
});

const aPayload = (datos: PreciosConfigFormData): PreciosConfigUpdate => ({
  dolarPropio: datos.fuente === 'PROPIO' && typeof datos.dolarPropio === 'number' ? datos.dolarPropio : null,
  recargo: leerRecargo(datos.recargo) ?? null,
});

const opcionClase =
  'flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-border-strong bg-surface px-3 py-2.5 transition has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-70 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-[var(--ring)]';

/** Dólar que usa el taller y cuánto le suma al costo para sugerir un precio. Solo administradores. */
export const PreciosConfigModal = ({ isOpen, onClose }: Props) => {
  const { isAdmin } = useAuth();
  const configQuery = usePreciosConfigQuery(isOpen && isAdmin);
  const mutation = useGuardarPreciosConfigMutation();
  const saving = mutation.isPending;
  const config = configQuery.data;

  if (!isOpen || !isAdmin) return null;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Dólar y precios"
      size="md"
      preventClose={saving}
      footer={(
        <FormActions>
          <button type="button" className={btnGhost} onClick={onClose} disabled={saving}>Cancelar</button>
          <button type="submit" form={FORM_ID} className={btnPrimary} disabled={saving || !config}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </FormActions>
      )}
    >
      {config ? (
        <Contenido
          config={config}
          saving={saving}
          onGuardar={async (datos, setError) => {
            try {
              await mutation.mutateAsync(aPayload(datos));
            } catch (error) {
              // La mutación ya avisó; si el servidor marcó campos, se ven en su lugar y el diálogo sigue abierto.
              const campos = getCamposInvalidos(error);
              for (const campo of ['dolarPropio', 'recargo'] as const) {
                if (campos[campo]) setError(campo, { message: campos[campo] });
              }
              return;
            }
            onClose();
          }}
        />
      ) : configQuery.isError ? (
        <ErrorState error={configQuery.error} message="No pudimos cargar la configuración de precios." onRetry={() => void configQuery.refetch()} />
      ) : (
        <div role="status" aria-label="Cargando configuración de precios" className="space-y-3">
          <div className="ofx-skel h-12 w-full rounded-lg" />
          <div className="ofx-skel h-12 w-full rounded-lg" />
          <div className="ofx-skel h-10 w-40 rounded-lg" />
        </div>
      )}
    </Modal>
  );
};

interface ContenidoProps {
  config: PreciosConfig;
  saving: boolean;
  onGuardar: (
    datos: PreciosConfigFormData,
    setError: (campo: 'dolarPropio' | 'recargo', error: { message: string }) => void,
  ) => Promise<void>;
}

const Contenido = ({ config, saving, onGuardar }: ContenidoProps) => {
  const { register, handleSubmit, control, setError, setFocus, formState: { errors } } = useForm<PreciosConfigFormData>({
    resolver: zodResolver(preciosConfigSchema),
    defaultValues: aFormulario(config),
  });
  const fuente = useWatch({ control, name: 'fuente' });
  const recargoTexto = useWatch({ control, name: 'recargo' });
  const oficial = config.dolarOficial;
  const ejemplo = precioSugerido(EJEMPLO_COSTO, leerRecargo(recargoTexto ?? ''));
  const oficialViejo = !!oficial && config.dolar?.origen === 'OFICIAL' && config.dolar.desactualizado;

  useEffect(() => {
    if (fuente === 'PROPIO') setFocus('dolarPropio');
  }, [fuente, setFocus]);

  return (
    <form id={FORM_ID} onSubmit={handleSubmit((datos) => onGuardar(datos, setError))} noValidate aria-busy={saving}>
      <fieldset disabled={saving} className="m-0 min-w-0 space-y-5 border-0 p-0">
        {/* Sin m-0: pisaría la separación con el campo de abajo que pone space-y. */}
        <fieldset className="min-w-0 space-y-2 border-0 p-0">
          <legend className="mb-2 block text-[13px] font-bold text-text">Qué dólar usar</legend>
          <label className={opcionClase}>
            <input type="radio" value="OFICIAL" disabled={!oficial} {...register('fuente')} className="mt-1 h-4 w-4 shrink-0 accent-[var(--primary)]" />
            <span className="min-w-0">
              <span className="block text-[14px] font-bold text-text">Dólar oficial (Banco Central)</span>
              <span className="block text-[12.5px] text-text-2">
                {oficial
                  ? `US$ 1 = $ ${numeroAdmin.format(oficial.valor)}. Dólar del ${fechaCorta(oficial.fecha)}.`
                  : 'Todavía no hay una cotización del Banco Central.'}
              </span>
            </span>
          </label>
          {oficialViejo && config.dolarOficial && (
            <p className="rounded-lg bg-warning-soft px-3 py-2.5 text-[12.5px] text-warning">
              El dólar del Banco Central está viejo: lo último que publicaron es del {fechaCorta(config.dolarOficial.fecha)}.
              Si tu proveedor te cobra otro, cargá tu propio dólar.
            </p>
          )}
          <label className={opcionClase}>
            <input type="radio" value="PROPIO" {...register('fuente')} className="mt-1 h-4 w-4 shrink-0 accent-[var(--primary)]" />
            <span className="min-w-0">
              <span className="block text-[14px] font-bold text-text">Mi propio dólar</span>
              <span className="block text-[12.5px] text-text-2">Para cuando tu proveedor te cobra otro valor.</span>
            </span>
          </label>
          {fuente === 'PROPIO' && (
            <FormField label="Valor de mi dólar" error={errors.dolarPropio?.message} htmlFor="dolarPropio">
              {(accessibility) => (
                <Controller
                  control={control}
                  name="dolarPropio"
                  render={({ field }) => (
                    <MoneyInput
                      ref={field.ref}
                      id="dolarPropio"
                      name={field.name}
                      cents
                      maxDigits={4}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      hasError={!!errors.dolarPropio}
                      aria-invalid={accessibility['aria-invalid']}
                      aria-describedby={accessibility['aria-describedby']}
                    />
                  )}
                />
              )}
            </FormField>
          )}
        </fieldset>

        <FormField label="Cuánto le sumás al costo (%)" error={errors.recargo?.message} htmlFor="recargo">
          {(accessibility) => (
            <>
              <input
                id="recargo"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Ej: 40"
                {...register('recargo')}
                className={inputClass(!!errors.recargo)}
                aria-invalid={accessibility['aria-invalid']}
                aria-describedby={['recargo-ayuda', accessibility['aria-describedby']].filter(Boolean).join(' ')}
              />
              <div id="recargo-ayuda" className="space-y-1 text-[12.5px] text-text-3">
                {ejemplo !== null ? (
                  <p className="font-semibold text-text-2">
                    Un repuesto que te cuesta {formatPesos(EJEMPLO_COSTO)} se sugiere a {formatPesos(ejemplo)}
                  </p>
                ) : (
                  <p>Si lo dejás vacío no te sugerimos precios.</p>
                )}
                <p>Redondeamos el precio a los $ 100 de arriba.</p>
              </div>
            </>
          )}
        </FormField>
      </fieldset>
    </form>
  );
};
