import { useMemo, type Ref } from 'react';
import { FormField } from '../../../components/FormField';
import { SuggestInput } from '../../../components/SuggestInput';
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

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormField label="Marca" required error={marcaError} htmlFor="marca">
        <SuggestInput
          {...marcaField}
          id="marca"
          value={marcaValue ?? ''}
          suggestions={marcas}
          label="Marca"
          listLabel="Sugerencias de marca"
          searchPlaceholder="Buscá o escribí otra marca"
          maxLength={MAX}
          hasError={!!marcaError}
          placeholder="Elegí o escribí la marca"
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
          placeholder={modelos.length > 0 ? 'Elegí o escribí el modelo' : 'Modelo del equipo'}
        />
      </FormField>
    </div>
  );
};
