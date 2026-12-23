import { useMemo, useRef, useState, type Ref } from 'react';
import { FormField } from '../../../components/FormField';
import { SuggestInput } from '../../../components/SuggestInput';
import { SuggestSheet } from '../../../components/SuggestSheet';
import { enfocarAlCerrar } from '../../../utils/enfocarAlCerrar';
import { normalizar, sugerenciaIgual } from '../../../utils/sugerencias';
import { marcasSugeridas, modelosSugeridos } from '../catalogo';
import type { TipoEquipo } from '../types';

interface Campo {
  name: string;
  value: string | undefined;
  onChange: (value: string) => void;
  onBlur: () => void;
  ref: Ref<HTMLElement>;
  error?: string;
}

interface Props {
  tipo: TipoEquipo;
  marca: Campo;
  modelo: Campo;
}

const MAX = 60;

/** Marca y modelo con sugerencias: la marca según el tipo, el modelo según la marca. Siempre se puede escribir otro. */
export const MarcaModeloFields = ({ tipo, marca, modelo }: Props) => {
  const marcas = useMemo(() => marcasSugeridas(tipo), [tipo]);
  const modelos = useMemo(() => modelosSugeridos(tipo, marca.value ?? ''), [tipo, marca.value]);
  const { error: marcaError, value: marcaValue, ...marcaField } = marca;
  const { error: modeloError, value: modeloValue, ...modeloField } = modelo;
  // Marca antes de empezar a cambiarla y la última elegida; null si no se está cambiando.
  const cambio = useRef<{ desde: string; hasta: string } | null>(null);

  const cambiarMarca = (hasta: string) => {
    cambio.current = { desde: cambio.current?.desde ?? marca.value ?? '', hasta };
    marca.onChange(hasta);
  };

  /** Falta elegir el modelo: está vacío o era uno de la lista de la marca anterior. Lo escrito a mano se respeta. */
  const faltaModelo = (desde: string, hasta: string) => {
    const actual = modelo.value ?? '';
    return !actual.trim()
      || (normalizar(desde) !== normalizar(hasta) && !!sugerenciaIgual(modelosSugeridos('OTRO', desde), actual));
  };

  // Recién al terminar: mientras se escribe, cada letra sería otra marca.
  const terminarMarca = () => {
    const { desde = '', hasta = '' } = cambio.current ?? {};
    cambio.current = null;
    if (modelo.value?.trim() && faltaModelo(desde, hasta)) modelo.onChange('');
    marca.onBlur();
  };

  // En táctil los dos campos comparten el panel: elegida la marca, sigue con sus modelos.
  const [paso, setPaso] = useState<'marca' | 'modelo' | null>(null);

  const elegirMarca = (elegida: string) => {
    const falta = faltaModelo(marca.value ?? '', elegida);
    const sigue = falta && modelosSugeridos(tipo, elegida).length > 0;
    const aplicar = () => {
      marca.onChange(elegida);
      if (falta && modelo.value) modelo.onChange('');
      marca.onBlur();
      setPaso(sigue ? 'modelo' : null);
    };
    if (sigue) aplicar();
    else enfocarAlCerrar(aplicar, falta ? 'modelo' : 'marca');
    return sigue;
  };

  const elegirModelo = (elegido: string) => {
    enfocarAlCerrar(() => {
      modelo.onChange(elegido);
      modelo.onBlur();
      setPaso(null);
    }, 'modelo');
    return false;
  };

  const cerrar = (campo: 'marca' | 'modelo') => enfocarAlCerrar(() => {
    (campo === 'marca' ? marca : modelo).onBlur();
    setPaso(null);
  }, campo);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormField label="Marca" required error={marcaError} htmlFor="marca">
        <SuggestInput
          {...marcaField}
          onChange={cambiarMarca}
          onBlur={terminarMarca}
          id="marca"
          value={marcaValue ?? ''}
          suggestions={marcas}
          label="Marca"
          listLabel="Sugerencias de marca"
          searchPlaceholder="Buscá o escribí otra marca"
          maxLength={MAX}
          hasError={!!marcaError}
          placeholder="Elegí o escribí la marca"
          onOpenSheet={() => setPaso('marca')}
        />
      </FormField>
      <FormField label="Modelo" required error={modeloError} htmlFor="modelo">
        <SuggestInput
          {...modeloField}
          id="modelo"
          value={modeloValue ?? ''}
          suggestions={modelos}
          label="Modelo"
          listLabel="Sugerencias de modelo"
          searchPlaceholder="Buscá o escribí otro modelo"
          maxLength={MAX}
          hasError={!!modeloError}
          placeholder={modelos.length > 0 ? 'Elegí o escribí el modelo' : 'Escribí el modelo'}
          onOpenSheet={() => setPaso('modelo')}
        />
      </FormField>
      {paso ? (
        <SuggestSheet
          step={paso}
          maxLength={MAX}
          onClose={() => cerrar(paso)}
          {...(paso === 'marca' ? {
            title: 'Marca',
            value: marcaValue ?? '',
            suggestions: marcas,
            listLabel: 'Sugerencias de marca',
            searchPlaceholder: 'Buscá o escribí otra marca',
            onPick: elegirMarca,
          } : {
            title: `Modelo de ${marcaValue}`,
            value: modeloValue ?? '',
            suggestions: modelos,
            listLabel: 'Sugerencias de modelo',
            searchPlaceholder: 'Buscá o escribí otro modelo',
            onPick: elegirModelo,
            back: { label: 'Marca', onBack: () => setPaso('marca') },
          })}
        />
      ) : null}
    </div>
  );
};
