import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MarcaModeloFields } from './MarcaModeloFields';

const Campos = ({ marca: marcaInicial, modelo: modeloInicial }: { marca: string; modelo: string }) => {
  const [marca, setMarca] = useState(marcaInicial);
  const [modelo, setModelo] = useState(modeloInicial);
  const campo = { onBlur: () => undefined, ref: () => undefined };
  return (
    <>
      <MarcaModeloFields
        tipo="OTRO"
        marca={{ ...campo, name: 'marca', value: marca, onChange: setMarca }}
        modelo={{ ...campo, name: 'modelo', value: modelo, onChange: setModelo }}
      />
      <button type="button">Otro lugar</button>
    </>
  );
};

const marca = () => screen.getByLabelText(/^Marca/);
const modelo = () => screen.getByLabelText(/^Modelo/);
const cambiarMarca = async (texto: string) => {
  const user = userEvent.setup();
  await user.clear(marca());
  await user.type(marca(), texto);
  await user.click(screen.getByRole('button', { name: 'Otro lugar' }));
};

describe('MarcaModeloFields', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('al cambiar de marca vacía el modelo que era de la anterior', async () => {
    render(<Campos marca="Samsung" modelo="Galaxy A54" />);
    await cambiarMarca('Nintendo');
    expect(modelo()).toHaveValue('');
  });

  it('no toca un modelo escrito a mano', async () => {
    render(<Campos marca="Samsung" modelo="Prototipo 7" />);
    await cambiarMarca('Nintendo');
    expect(modelo()).toHaveValue('Prototipo 7');
  });

  it('corregir la escritura o volver a la misma marca conserva el modelo', async () => {
    render(<Campos marca="samsung" modelo="Galaxy A54" />);
    await cambiarMarca('Samsung');
    expect(modelo()).toHaveValue('Galaxy A54');
  });

  it('elegir la marca después de escribir el modelo lo conserva', async () => {
    render(<Campos marca="" modelo="Galaxy A54" />);
    await cambiarMarca('Samsung');
    expect(modelo()).toHaveValue('Galaxy A54');
  });

  it('en el celular también lo vacía al elegir otra marca', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('pointer: coarse'), addEventListener: vi.fn(), removeEventListener: vi.fn(),
    }));
    const user = userEvent.setup();
    render(<Campos marca="Samsung" modelo="Galaxy A54" />);
    await user.click(marca());
    await user.type(screen.getByRole('combobox'), 'nintendo');
    await user.click(screen.getByRole('option', { name: 'Nintendo' }));
    expect(marca()).toHaveTextContent('Nintendo');
    expect(modelo()).toHaveTextContent('Elegí o escribí el modelo');
  });
});
