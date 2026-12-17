import { beforeEach, describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router';
import { LimitePlanModal } from './LimitePlanModal';
import { LIMITE_PLAN_EVENT } from '../api/axios';
import { Modal } from './Modal';

const auth = vi.hoisted(() => ({ isAdmin: true }));
vi.mock('../store/auth.store', () => ({ useAuth: () => auth }));

const renderModal = (withBaseForm = false) =>
  render(
    <MemoryRouter initialEntries={['/reparaciones']}>
      <Routes>
        <Route
          path="/reparaciones"
          element={(
            <>
              {withBaseForm ? (
                <Modal isOpen onClose={() => undefined} title="Editar reparación">
                  <input aria-label="Detalle de la reparación" />
                </Modal>
              ) : null}
              <LimitePlanModal />
            </>
          )}
        />
        <Route path="/planes" element={<div>PANTALLA PLANES</div>} />
      </Routes>
    </MemoryRouter>,
  );

const dispararLimite = (message?: string, code?: string) =>
  act(() => {
    window.dispatchEvent(new CustomEvent(LIMITE_PLAN_EVENT, { detail: { message, code } }));
  });

describe('LimitePlanModal', () => {
  beforeEach(() => { auth.isAdmin = true; });
  it('no muestra nada hasta que llega el evento de límite', () => {
    renderModal();
    expect(screen.queryByText(/límite de tu plan/i)).not.toBeInTheDocument();
  });

  it('aparece con el mensaje del backend al recibir el evento 402', () => {
    renderModal();
    dispararLimite('Alcanzaste el límite de 50 reparaciones.');
    expect(screen.getByRole('dialog', { name: /límite de tu plan/i })).toBeInTheDocument();
    expect(screen.getByText(/50 reparaciones/i)).toBeInTheDocument();
    expect(screen.getByText('Cobros manuales y varios empleados')).toBeVisible();
    expect(screen.queryByText(/cobros, caja/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Consultá las opciones disponibles para el plan/)).toBeVisible();
    expect(screen.queryByText(/Pasá a PRO/)).not.toBeInTheDocument();
  });

  it('queda como único diálogo, atrapa el foco y reactiva el formulario al cerrar', async () => {
    const { container } = renderModal(true);
    const baseField = screen.getByLabelText('Detalle de la reparación');
    await waitFor(() => expect(baseField).toHaveFocus());

    dispararLimite('Alcanzaste el límite de 50 reparaciones.');

    const planDialog = await screen.findByRole('dialog', { name: /límite de tu plan/i });
    const safeAction = screen.getByRole('button', { name: 'Ahora no' });
    const baseLayer = document.querySelector('[data-modal-layer="base"]');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(planDialog).toHaveAttribute('aria-modal', 'true');
    expect(planDialog).toHaveAccessibleDescription(/50 reparaciones/i);
    expect(planDialog.closest('[data-modal-layer]')).toHaveAttribute('data-modal-layer', 'global');
    expect(baseLayer).toHaveAttribute('aria-hidden', 'true');
    expect(baseLayer).toHaveAttribute('inert');
    expect(container).toHaveAttribute('aria-hidden', 'true');
    expect(container).toHaveAttribute('inert');
    await waitFor(() => expect(safeAction).toHaveFocus());

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(screen.getByRole('dialog', { name: 'Editar reparación' })).toBeVisible());
    await waitFor(() => expect(baseField).toHaveFocus());
    expect(container).not.toHaveAttribute('aria-hidden');
    expect(container).not.toHaveAttribute('inert');

    dispararLimite();
    const reopenedDialog = await screen.findByRole('dialog', { name: /límite de tu plan/i });
    const backdrop = reopenedDialog.parentElement?.firstElementChild;
    fireEvent.click(backdrop as Element);

    await waitFor(() => expect(reopenedDialog).not.toBeInTheDocument());
    await waitFor(() => expect(baseField).toHaveFocus());
  });

  it('navega a /planes al tocar "Consultar plan" sin prometer una contratación', async () => {
    const user = userEvent.setup();
    renderModal();
    dispararLimite();
    await user.click(screen.getByRole('button', { name: 'Consultar plan' }));
    expect(screen.getByText('PANTALLA PLANES')).toBeInTheDocument();
  });

  it('se cierra con "Ahora no"', async () => {
    const user = userEvent.setup();
    renderModal();
    dispararLimite();
    await user.click(screen.getByRole('button', { name: /ahora no/i }));
    expect(screen.queryByText(/límite de tu plan/i)).not.toBeInTheDocument();
  });

  it('orienta al empleado al titular sin ofrecerle contratar', () => {
    auth.isAdmin = false;
    renderModal();
    dispararLimite();

    expect(screen.getByText(/Pedile al titular que active PRO/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Consultar plan|Ver planes/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entendido' })).toBeVisible();
    expect(screen.queryByText(/Pasá a PRO|Consultá las opciones disponibles/)).not.toBeInTheDocument();
  });

  it.each([
    ['LIMITE_PLAN_ALCANZADO', /límite de tu plan/i, 'Consultar plan'],
    ['FUNCION_PRO', /Esto es una función PRO/, 'Ver planes PRO'],
    ['SUSCRIPCION_NO_VIGENTE', /Tu suscripción venció/, 'Ver planes PRO'],
    ['PLAN_SIN_SUSCRIPCION', /Tu suscripción venció/, 'Ver planes PRO'],
    ['EMPLEADOS_PLAN_FREE', /plan gratis tiene 1 usuario/i, 'Ver planes PRO'],
  ])('para %s muestra el título propio y el CTA del titular', async (code, titulo, cta) => {
    const user = userEvent.setup();
    renderModal();
    dispararLimite('Mensaje del servidor.', code);
    expect(screen.getByRole('dialog', { name: titulo })).toBeVisible();
    expect(screen.getByText(/Mensaje del servidor\./)).toBeVisible();
    await user.click(screen.getByRole('button', { name: cta }));
    expect(screen.getByText('PANTALLA PLANES')).toBeInTheDocument();
  });

  it.each(['FUNCION_PRO', 'SUSCRIPCION_NO_VIGENTE', 'EMPLEADOS_PLAN_FREE'])(
    'para %s un empleado solo ve la orientación al titular',
    (code) => {
      auth.isAdmin = false;
      renderModal();
      dispararLimite('Mensaje del servidor.', code);
      expect(screen.getByText(/Pedile al titular que active PRO/)).toBeVisible();
      expect(screen.queryByRole('button', { name: /Ver planes|Consultar plan/ })).not.toBeInTheDocument();
    },
  );
});
