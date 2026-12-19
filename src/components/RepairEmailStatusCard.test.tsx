import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RepairEmailState } from '../api/repairEmail';

const mocks = vi.hoisted(() => ({ notification: vi.fn(), refresh: vi.fn(), retry: vi.fn() }));
vi.mock('../api/queries/repairEmail.queries', () => ({ useRepairEmailNotification: mocks.notification }));
import { RepairEmailStatusCard } from './RepairEmailStatusCard';

const value = (estado: RepairEmailState = 'NO_EVENTO') => ({
  status: { estado, reintentable: false }, isLoading: false, isRefreshing: false,
  isRetrying: false, isError: false, retryFailed: false, isAvailable: true, canRetry: false,
  refresh: mocks.refresh, retry: mocks.retry,
});
beforeEach(() => { mocks.refresh.mockReset(); mocks.retry.mockReset(); mocks.notification.mockReturnValue(value()); });

describe('repair email status card', () => {
  it.each([
    ['NO_EVENTO', 'Sin aviso registrado'], ['DESHABILITADO', 'Envío desactivado'],
    ['SIN_EMAIL', 'Sin email válido'], ['PENDIENTE', 'Pendiente'], ['EN_CURSO', 'En proceso'],
    ['ACEPTADO', 'Aceptado por el servicio de correo'], ['FALLO_PREVIO', 'No se pudo iniciar el envío'],
    ['INCIERTO', 'Resultado incierto'], ['UNKNOWN', 'Estado no disponible'],
  ] as const)('shows honest %s metadata without offering unauthorized retry', (state, label) => {
    mocks.notification.mockReturnValue(value(state));
    render(<RepairEmailStatusCard repairId={9} repairState="COMPLETADO" />);
    const panel = screen.getByRole('region', { name: 'Notificación por email' });
    expect(within(panel).getByRole('status')).toHaveTextContent(label);
    expect(within(panel).queryByRole('button', { name: 'Reintentar email' })).not.toBeInTheDocument();
    expect(mocks.retry).not.toHaveBeenCalled();
  });
  it('explains provider acceptance is not inbox delivery and uncertain results cannot be resent', () => {
    mocks.notification.mockReturnValue(value('ACEPTADO'));
    const { rerender } = render(<RepairEmailStatusCard repairId={9} repairState="COMPLETADO" />);
    expect(screen.getByRole('status')).toHaveTextContent('Esto no confirma que haya llegado a la bandeja del cliente.');
    mocks.notification.mockReturnValue(value('INCIERTO'));
    rerender(<RepairEmailStatusCard repairId={9} repairState="COMPLETADO" />);
    expect(screen.getByRole('status')).toHaveTextContent('Para evitar duplicados, no se permite reenviar este aviso.');
  });
  it('exposes loading and fixed inline read errors without raw diagnostics', () => {
    mocks.notification.mockReturnValue({ ...value(), isLoading: true, isRefreshing: true });
    const { rerender } = render(<RepairEmailStatusCard repairId={9} repairState="COMPLETADO" />);
    expect(screen.getByRole('status')).toHaveTextContent('Consultando el estado del email');
    expect(screen.getByRole('button', { name: 'Actualizando estado…' })).toBeDisabled();
    mocks.notification.mockReturnValue({ ...value(), isError: true });
    rerender(<RepairEmailStatusCard repairId={9} repairState="COMPLETADO" />);
    expect(screen.getByRole('status')).toHaveTextContent('La reparación sigue disponible.');
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar estado' }));
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(mocks.retry).not.toHaveBeenCalled();
  });
  it('disables both actions for a pending retry and keeps the completion controls outside the card', () => {
    mocks.notification.mockReturnValue({ ...value('SIN_EMAIL'), canRetry: true });
    const { rerender } = render(<RepairEmailStatusCard repairId={9} repairState="COMPLETADO" />);
    fireEvent.click(screen.getByRole('button', { name: 'Enviar aviso por email' }));
    expect(mocks.retry).toHaveBeenCalledOnce();
    mocks.notification.mockReturnValue({ ...value('SIN_EMAIL'), isRetrying: true });
    rerender(<RepairEmailStatusCard repairId={9} repairState="COMPLETADO" />);
    expect(screen.getByRole('button', { name: 'Solicitando envío…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Actualizar estado' })).toBeDisabled();
  });
  it('requires refreshing after a failed attempt without claiming success', () => {
    mocks.notification.mockReturnValue({ ...value('SIN_EMAIL'), retryFailed: true });
    render(<RepairEmailStatusCard repairId={9} repairState="COMPLETADO" />);
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo confirmar el pedido de envío.');
    expect(screen.queryByRole('button', { name: 'Reintentar email' })).not.toBeInTheDocument();
  });
  it('does not allow refresh when there is no valid authenticated scope', () => {
    mocks.notification.mockReturnValue({ ...value(), isAvailable: false });
    render(<RepairEmailStatusCard repairId={9} repairState="COMPLETADO" />);
    expect(screen.getByRole('button', { name: 'Actualizar estado' })).toBeDisabled();
  });
  it('says how to load the missing email before offering to send', () => {
    mocks.notification.mockReturnValue(value('SIN_EMAIL'));
    render(<RepairEmailStatusCard repairId={9} repairState="COMPLETADO" />);
    expect(screen.getByRole('status')).toHaveTextContent('Este cliente no tiene un email válido cargado. Cargalo en Clientes y volvé acá para enviarle el aviso.');
    expect(screen.queryByRole('button', { name: 'Enviar aviso por email' })).not.toBeInTheDocument();
  });
  it('offers the first send, not a retry, once the customer has an email', () => {
    const ready = { ...value('SIN_EMAIL'), status: { estado: 'SIN_EMAIL', reintentable: true }, canRetry: true };
    mocks.notification.mockReturnValue(ready);
    const { rerender } = render(<RepairEmailStatusCard repairId={9} repairState="COMPLETADO" />);
    expect(screen.getByRole('status')).toHaveTextContent('Listo para enviar');
    expect(screen.getByRole('button', { name: 'Enviar aviso por email' })).toBeEnabled();
    // The retry revokes cached permission while in flight and after a failure: the email is still there.
    for (const state of [{ isRetrying: true }, { retryFailed: true }]) {
      mocks.notification.mockReturnValue({ ...value('SIN_EMAIL'), ...state });
      rerender(<RepairEmailStatusCard repairId={9} repairState="COMPLETADO" />);
      expect(screen.getByRole('status')).toHaveTextContent('Listo para enviar');
    }
  });
  it('keeps the retry wording after a failed delivery', () => {
    mocks.notification.mockReturnValue({ ...value('FALLO_PREVIO'), canRetry: true });
    render(<RepairEmailStatusCard repairId={9} repairState="COMPLETADO" />);
    expect(screen.getByRole('button', { name: 'Reintentar email' })).toBeEnabled();
  });
  it.each(['SIN_EMAIL', 'PENDIENTE', 'FALLO_PREVIO'] as const)('closes an unsent %s notice once the device was delivered', (state) => {
    mocks.notification.mockReturnValue(value(state));
    render(<RepairEmailStatusCard repairId={9} repairState="ENTREGADO" />);
    expect(screen.getByRole('status')).toHaveTextContent('El equipo ya se entregó, este aviso ya no hace falta.');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('does not talk about a delivery when the repair was abandoned', () => {
    mocks.notification.mockReturnValue(value('SIN_EMAIL'));
    render(<RepairEmailStatusCard repairId={9} repairState="ABANDONADO" />);
    expect(screen.getByRole('status')).toHaveTextContent('La reparación está cerrada, este aviso ya no se envía.');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it.each(['ACEPTADO', 'EN_CURSO', 'INCIERTO'] as const)('keeps the %s result after delivery', (state) => {
    mocks.notification.mockReturnValue(value(state));
    render(<RepairEmailStatusCard repairId={9} repairState="ENTREGADO" />);
    expect(screen.getByRole('status')).not.toHaveTextContent('ya no hace falta');
    expect(screen.getByRole('button', { name: 'Actualizar estado' })).toBeEnabled();
  });
  it('waits for completion when the repair went back to the bench', () => {
    mocks.notification.mockReturnValue(value('SIN_EMAIL'));
    render(<RepairEmailStatusCard repairId={9} repairState="EN_PROCESO" />);
    expect(screen.getByRole('status')).toHaveTextContent('El aviso se envía cuando la reparación está completada.');
  });
});
