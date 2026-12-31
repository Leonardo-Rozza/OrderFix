import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { FormActions, Modal } from './Modal';
import { UnsavedChangesGuard } from './UnsavedChangesGuard';
import { FormField } from './FormField';
import { CostoDeEntrada, type CostoEscrito } from './CostoDeEntrada';
import { inputClass, btnGhost, btnPrimary } from './ui';
import { useAjustarStockMutation } from '../api/mutations/inventario.mutations';
import { getCamposInvalidos } from '../api/errors';
import { useConfigPrecios } from '../hooks/useConfigPrecios';
import { precioQueSube } from '../utils/precios';
import { usePrecioConCosto } from '../hooks/usePrecioConCosto';
import { useAuth } from '../store/auth.store';
import { MOTIVO_MAX, STOCK_MAX } from './articuloSchema';
import type { Articulo } from '../types';
import { errorDeTexto, limpiarTexto } from '../utils/texto';
import { EnteroInput } from './CampoFiltrado';

const ETIQUETA_TIPO = { entrada: 'Entrada', salida: 'Salida' } as const;

interface Props {
  onClose: () => void;
  /** Sin el precio no se pregunta el costo: al vender, el ajuste es para corregir el stock y seguir cobrando. */
  articulo: Pick<Articulo, 'id' | 'nombre' | 'stock'> & Partial<Pick<Articulo, 'precio' | 'costo' | 'costoUsd'>>;
}

/** Se monta solo cuando hay un artículo a ajustar (estado fresco en cada apertura). */
export const AjusteStockModal = ({ onClose, articulo }: Props) => {
  const ajustar = useAjustarStockMutation();
  const [tipo, setTipo] = useState<'entrada' | 'salida'>('entrada');
  const [cantidad, setCantidad] = useState('');
  const [motivo, setMotivo] = useState('');
  // El costo es dato del dueño: un empleado suma stock sin verlo.
  const { isAdmin } = useAuth();
  const guardado: CostoEscrito = articulo.costoUsd != null
    ? { valor: articulo.costoUsd, moneda: 'USD' }
    : { valor: articulo.costo ?? '', moneda: 'ARS' };
  const [costo, setCosto] = useState(guardado);
  const [cambiarPrecio, setCambiarPrecio] = usePrecioConCosto();
  const [intentoEnvio, setIntentoEnvio] = useState(false);
  // Lo que el servidor marcó por campo; se limpia en cuanto el usuario vuelve a escribir.
  const [errorServidor, setErrorServidor] = useState<{ cantidad?: string; motivo?: string; costo?: string }>({});

  const pideCosto = isAdmin && tipo === 'entrada' && articulo.precio !== undefined;
  const cant = Number(cantidad);
  const esEnteroPositivo = Number.isInteger(cant) && cant > 0;
  const dejaStockNegativo = tipo === 'salida' && esEnteroPositivo && cant > articulo.stock;
  const motivoLimpio = limpiarTexto(motivo);
  const motivoInvalido = errorDeTexto(motivoLimpio, MOTIVO_MAX);
  const pasaElTope = cant > STOCK_MAX || (tipo === 'entrada' && articulo.stock + cant > STOCK_MAX);
  const valido = esEnteroPositivo && !dejaStockNegativo && !pasaElTope && !motivoInvalido;
  const delta = tipo === 'entrada' ? cant : -cant;
  const cantidadError =
    (intentoEnvio || cantidad !== '') && !esEnteroPositivo
      ? 'La cantidad debe ser un número entero mayor a 0'
      : dejaStockNegativo
        ? `La salida no puede superar el stock actual (${articulo.stock})`
        : pasaElTope
          ? 'Un artículo puede tener hasta 1.000.000 de unidades'
          : errorServidor.cantidad;
  const motivoError = motivoInvalido ?? errorServidor.motivo;
  const costoTocado = costo.valor !== guardado.valor || costo.moneda !== guardado.moneda;
  // Vacío o cero es "no lo sé": se suma el stock y queda el costo que ya tenía.
  const costoNuevo = pideCosto && costoTocado && costo.valor !== '' && costo.valor > 0 ? costo.valor : null;
  // El precio cambia solo si la persona vio cuánto sube y lo aceptó: lo recordado sin la propuesta a la vista no alcanza.
  const { dolar, recargo } = useConfigPrecios(pideCosto);
  const subePrecio = cambiarPrecio && costoNuevo !== null && precioQueSube(articulo.precio ?? 0, costo, dolar, recargo) !== null;
  const isDirty = costoTocado || tipo !== 'entrada' || cantidad !== '' || motivo.trim() !== '';

  const onSubmit = async (event: FormEvent<HTMLFormElement>, commitAndClose: () => void) => {
    event.preventDefault();
    setIntentoEnvio(true);
    if (!valido) return;
    try {
      await ajustar.mutateAsync({
        id: articulo.id,
        delta,
        motivo: motivoLimpio || undefined,
        ...(costoNuevo !== null && { [costo.moneda === 'USD' ? 'costoUsd' : 'costo']: costoNuevo, cambiarPrecio: subePrecio }),
      });
    } catch (error) {
      // La mutación muestra el aviso; si el servidor marcó campos, se ven bajo su campo.
      const campos = getCamposInvalidos(error);
      setErrorServidor({ cantidad: campos.delta, motivo: campos.motivo, costo: campos.costo ?? campos.costoUsd });
      return;
    }
    commitAndClose();
  };

  const onFormKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement) || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.requestSubmit();
  };

  return (
    <UnsavedChangesGuard
      isOpen
      isDirty={isDirty}
      isBusy={ajustar.isPending}
      onClose={onClose}
    >
      {(guard) => (
        <Modal
          isOpen
          onClose={guard.requestClose}
          title={`Ajustar stock · ${articulo.nombre}`}
          size="sm"
          preventClose={ajustar.isPending}
          suspended={guard.isSuspended}
          footer={(
            <FormActions>
              <button type="button" className={btnGhost} onClick={guard.requestClose} disabled={ajustar.isPending}>
                Cancelar
              </button>
              <button type="submit" form="ajuste-stock-form" className={btnPrimary} disabled={ajustar.isPending}>
                {ajustar.isPending ? 'Guardando…' : subePrecio ? 'Aplicar y subir el precio' : 'Aplicar ajuste'}
              </button>
            </FormActions>
          )}
        >
          <form
            id="ajuste-stock-form"
            onSubmit={(event) => onSubmit(event, guard.commitAndClose)}
            onKeyDown={onFormKeyDown}
            noValidate
            aria-busy={ajustar.isPending}
          >
        <fieldset disabled={ajustar.isPending} className="m-0 min-w-0 space-y-4 border-0 p-0">
        <div className="text-[13px] text-text-2">
          Stock actual: <span className="font-mono font-bold text-text">{articulo.stock}</span>
        </div>

        <div className="flex rounded-lg bg-surface-3 p-1" role="group" aria-label="Tipo de ajuste">
          {(['entrada', 'salida'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTipo(t);
                setIntentoEnvio(false);
                setErrorServidor({});
              }}
              aria-pressed={tipo === t}
              className={`min-h-11 flex-1 touch-manipulation rounded-md px-3 py-2 text-[13px] font-bold transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-0 ${
                tipo === t ? 'bg-surface text-text shadow-sm' : 'text-text-2'
              }`}
            >
              {ETIQUETA_TIPO[t]}
            </button>
          ))}
        </div>

        <FormField label="Cantidad" error={cantidadError} htmlFor="cantidad">
          <EnteroInput
            id="cantidad"
            digitos={7}
            minimo={1}
            maximo={STOCK_MAX}
            value={cantidad}
            onChange={(e) => {
              setCantidad(e.target.value);
              setIntentoEnvio(false);
              setErrorServidor((previo) => ({ ...previo, cantidad: undefined }));
            }}
            hasError={!!cantidadError}
            placeholder="0"
          />
        </FormField>

        {pideCosto && articulo.precio !== undefined && (
          <CostoDeEntrada
            precio={articulo.precio}
            costo={costo}
            onCostoChange={(siguiente) => {
              setCosto(siguiente);
              setErrorServidor((previo) => ({ ...previo, costo: undefined }));
            }}
            cambio={costoNuevo !== null}
            cambiarPrecio={cambiarPrecio}
            onCambiarPrecio={setCambiarPrecio}
            error={errorServidor.costo}
          />
        )}

        <FormField label="Motivo" error={motivoError} htmlFor="motivo">
          {(accessibility) => (
            <>
              <input
                id="motivo"
                type="text"
                value={motivo}
                onChange={(e) => {
                  setMotivo(e.target.value);
                  setErrorServidor((previo) => ({ ...previo, motivo: undefined }));
                }}
                className={inputClass(!!motivoError)}
                placeholder="Ej: compra, conteo, rotura…"
                aria-invalid={accessibility['aria-invalid']}
                aria-describedby={['motivo-ayuda', accessibility['aria-describedby']].filter(Boolean).join(' ')}
              />
              <p id="motivo-ayuda" className="text-[12.5px] text-text-3">Queda en el historial del artículo.</p>
            </>
          )}
        </FormField>

        {valido && (
          <div className="text-[13px] text-text-2">
            Nuevo stock: <span className="font-mono font-bold text-text">{articulo.stock + delta}</span>
          </div>
        )}
        </fieldset>
          </form>
        </Modal>
      )}
    </UnsavedChangesGuard>
  );
};
