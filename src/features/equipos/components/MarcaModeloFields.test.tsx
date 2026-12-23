import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

  describe('en el celular', () => {
    const dialogo = (name: string) => screen.queryByRole('dialog', { name });
    const elegir = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole('option', { name }));

    beforeEach(() => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query.includes('pointer: coarse'), addEventListener: vi.fn(), removeEventListener: vi.fn(),
      }));
    });

    it('elegir la marca pasa a sus modelos en el mismo panel, y el modelo lo cierra', async () => {
      const user = userEvent.setup();
      render(<Campos marca="" modelo="" />);
      await user.click(marca());
      await elegir(user, 'Nintendo');
      expect(dialogo('Marca')).not.toBeInTheDocument();
      expect(dialogo('Modelo de Nintendo')).toBeInTheDocument();
      expect(screen.getByRole('combobox')).not.toHaveFocus();

      await elegir(user, 'Switch OLED');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(marca()).toHaveTextContent('Nintendo');
      expect(modelo()).toHaveTextContent('Switch OLED');
      await waitFor(() => expect(modelo()).toHaveFocus());
    });

    it('desde los modelos se puede volver a la marca', async () => {
      const user = userEvent.setup();
      render(<Campos marca="" modelo="" />);
      await user.click(marca());
      await elegir(user, 'Nintendo');
      await user.click(screen.getByRole('button', { name: 'Volver a Marca' }));
      expect(dialogo('Marca')).toBeInTheDocument();
      expect(screen.getByRole('option', { name: 'Nintendo' })).toHaveAttribute('aria-selected', 'true');
    });

    it('cambiar de marca vacía el modelo de la anterior y ofrece los de la nueva', async () => {
      const user = userEvent.setup();
      render(<Campos marca="Samsung" modelo="Galaxy A54" />);
      await user.click(marca());
      await elegir(user, 'Nintendo');
      expect(dialogo('Modelo de Nintendo')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Cerrar' }));
      expect(modelo()).toHaveTextContent('Elegí o escribí el modelo');
    });

    it('con el modelo ya escrito, elegir la marca cierra el panel y no lo toca', async () => {
      const user = userEvent.setup();
      render(<Campos marca="Samsung" modelo="Prototipo 7" />);
      await user.click(marca());
      await elegir(user, 'Nintendo');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(modelo()).toHaveTextContent('Prototipo 7');
      await waitFor(() => expect(marca()).toHaveFocus());
    });

    it('una marca sin lista de modelos deja el cursor en el modelo para escribirlo', async () => {
      const user = userEvent.setup();
      render(<Campos marca="" modelo="" />);
      await user.click(marca());
      await user.type(screen.getByRole('combobox'), 'Marca del barrio');
      await user.click(screen.getByRole('button', { name: 'Usar «Marca del barrio»' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(modelo()).toHaveFocus();
      await user.keyboard('X1');
      expect(modelo()).toHaveValue('X1');
    });
  });
});
