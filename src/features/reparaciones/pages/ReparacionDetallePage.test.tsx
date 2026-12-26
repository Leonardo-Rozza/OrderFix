import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { Link, MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Cobro, CobrosReparacion } from '../../../types';
import type { Reparacion } from '../types';

const mocks = vi.hoisted(() => ({
  useRepuestosQuery: vi.fn(),
  usePresupuestosQuery: vi.fn(),
  useCobrosQuery: vi.fn(),
  refetchRepuestos: vi.fn(),
  refetchPresupuestos: vi.fn(),
  refetchCobros: vi.fn(),
  cambiarEstado: vi.fn(),
  responder: vi.fn(),
  represupuestar: vi.fn(),
  deleteRepuesto: vi.fn(),
  isAdmin: true,
  cobrosEnabled: true,
  soloLectura: false,
  loading: false,
  override: null as Reparacion | null,
  tallerTelefono: '1145678900' as string | null,
  fotosHabilitadas: false,
  registrarAviso: vi.fn(),
  deshacerAviso: vi.fn(),
}));

const reparacion: Reparacion = {
  id: 7,
  equipoId: 3,
  equipoMarca: 'Apple',
  equipoModelo: 'iPhone 13',
  clienteId: 4,
  clienteNombre: 'Ana',
  clienteApellido: 'Pérez',
  clienteTelefono: '1122334455',
  descripcionProblema: 'No enciende',
  estado: 'INGRESADO',
  precioEstimado: 50000,
  precioFinal: null,
  fechaIngreso: '2026-08-20',
  fechaEstimadaEntrega: null,
  fechaEntrega: null,
  numeroOrden: 'ORD-2026-0007',
  total: 50000,
  estadoPago: 'SIN_COBRAR',
};

const layoutTitles: string[] = [];
vi.mock('../../../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children, title }: { children: ReactNode; title?: string }) => {
    layoutTitles.push(title ?? '');
    return <>{children}</>;
  },
}));

vi.mock('../api/reparaciones.queries', () => ({
  useReparacionQuery: () => ({
    data: mocks.loading ? undefined : (mocks.override ?? reparacion),
    isLoading: mocks.loading,
    isError: false,
    refetch: vi.fn(),
    credenciales: { patronDesbloqueo: null, pinDesbloqueo: null },
    limpiarCredenciales: vi.fn(),
    refetchCredenciales: vi.fn(),
  }),
}));

vi.mock('../../../api/queries/repuestos.queries', () => ({
  useRepuestosPorReparacionQuery: mocks.useRepuestosQuery,
}));

vi.mock('../../../api/queries/presupuestos.queries', () => ({
  usePresupuestosQuery: mocks.usePresupuestosQuery,
}));

vi.mock('../../../api/queries/perfil.queries', () => ({
  usePerfilQuery: () => ({ data: {
    taller: { id: 1, nombre: 'Taller', telefono: mocks.tallerTelefono },
    fotosHabilitadas: mocks.fotosHabilitadas,
  } }),
}));

vi.mock('../../../api/queries/cobros.queries', () => ({
  useCobrosQuery: mocks.useCobrosQuery,
}));

vi.mock('../../../api/queries/suscripcion.queries', () => ({
  useFunciones: () => ({ cobros: mocks.cobrosEnabled, soloLectura: mocks.soloLectura }),
}));

vi.mock('../../../api/mutations/presupuestos.mutations', () => ({
  useResponderPresupuestoTallerMutation: () => ({ isPending: false, mutate: mocks.responder }),
  useRepresupuestarMutation: () => ({ isPending: false, mutate: mocks.represupuestar }),
}));

vi.mock('../api/reparaciones.mutations', () => ({
  useCambiarEstadoMutation: () => ({ isPending: false, mutate: mocks.cambiarEstado }),
  useDeleteReparacionMutation: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));

vi.mock('../api/avisos.mutations', () => ({
  useRegistrarAvisoMutation: () => ({ isPending: false, mutateAsync: mocks.registrarAviso }),
  useDeshacerAvisoMutation: () => ({ isPending: false, mutate: mocks.deshacerAviso, mutateAsync: mocks.deshacerAviso }),
}));

vi.mock('../../../api/mutations/repuestos.mutations', () => ({
  useDeleteRepuestoMutation: () => ({ isPending: false, mutateAsync: mocks.deleteRepuesto }),
}));

vi.mock('../../../store/auth.store', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../../store/auth.store')>(),
  useAuth: () => ({ isAdmin: mocks.isAdmin }),
}));

vi.mock('../../../components/RepairPhotos', () => ({
  RepairPhotos: ({ repairId, estado }: { repairId: number; estado: string }) => (
    <section aria-label="Fotos del equipo">{repairId} {estado}</section>
  ),
}));

vi.mock('../components/DeliveryPhotoOffer', () => ({
  DeliveryPhotoOffer: ({ repairId }: { repairId: number }) => <div role="dialog" aria-label="Oferta de foto">{repairId}</div>,
}));

vi.mock('../../../components/RepairEmailStatusCard', () => ({
  RepairEmailStatusCard: ({ repairId }: { repairId: number }) => <section aria-label="Notificación por email">Estado de email {repairId}</section>,
}));

vi.mock('../components/ReparacionFormModal', () => ({
  ReparacionFormModal: ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div role="dialog" aria-label="Editar reparación" /> : null),
}));
vi.mock('../../../components/RepuestoFormModal', () => ({
  RepuestoFormModal: ({
    isOpen,
    lockedReparacionId,
  }: {
    isOpen: boolean;
    lockedReparacionId?: number;
  }) => (isOpen ? (
    <div role="dialog" aria-label="Editor de repuesto simulado">
      Orden {lockedReparacionId}
    </div>
  ) : null),
}));
// El diálogo del costo tiene su propio test; acá sólo importa que el detalle lo abra con el repuesto correcto.
vi.mock('../components/CostoRepuestoModal', () => ({
  CostoRepuestoModal: ({ repuesto }: { repuesto: { id: number; nombre: string } | null }) => (
    repuesto ? <div role="dialog" aria-label="Costo simulado">Repuesto {repuesto.id}: {repuesto.nombre}</div> : null
  ),
}));
vi.mock('../../../components/PresupuestoFormModal', () => ({ PresupuestoFormModal: () => null }));
vi.mock('../../../components/CobroFormModal', () => ({
  CobroFormModal: ({ isOpen }: { isOpen: boolean }) => isOpen ? <div role="dialog" aria-label="Cobro simulado" /> : null,
}));
vi.mock('../../../components/CobroAnulacionModal', () => ({
  CobroAnulacionModal: ({ isOpen, cobro }: { isOpen: boolean; cobro: Cobro | null }) => (
    isOpen ? <div role="dialog" aria-label="Anulación simulada">Cobro {cobro?.id}</div> : null
  ),
}));
vi.mock('../../../components/ReclamoGarantiaModal', () => ({ ReclamoGarantiaModal: () => null }));
vi.mock('../../../components/ConfirmDialog', () => ({
  ConfirmDialog: ({ isOpen, title, message, confirmLabel, onConfirm }: {
    isOpen: boolean; title: string; message: string; confirmLabel?: string; onConfirm: () => void;
  }) => (isOpen ? (
    <div role="dialog" aria-label={title}>
      <p>{message}</p>
      <button type="button" onClick={onConfirm}>{confirmLabel ?? 'Eliminar'}</button>
    </div>
  ) : null),
}));
// El diálogo de baja de repuestos tiene su propio test (lee el plan y el artículo); acá sólo importa que el detalle lo abra.
vi.mock('../../../components/EliminarRepuestoDialog', () => ({
  EliminarRepuestoDialog: ({ repuesto, onConfirm }: { repuesto: { nombre: string } | null; onConfirm: () => void }) => (
    repuesto ? (
      <div role="dialog" aria-label="Eliminar repuesto">
        <p>{`¿Seguro que querés eliminar "${repuesto.nombre}"?`}</p>
        <button type="button" onClick={onConfirm}>Eliminar</button>
      </div>
    ) : null
  ),
}));

import { authStore } from '../../../store/auth.store';
import { chargeAccount, prepareCharge } from '../../../utils/pendingCharge';
import { ReparacionDetallePage } from './ReparacionDetallePage';

const pendingResult = (refetch: ReturnType<typeof vi.fn>) => ({
  data: undefined,
  isPending: true,
  isError: false,
  isSuccess: false,
  refetch,
});

const errorResult = (refetch: ReturnType<typeof vi.fn>) => ({
  data: undefined,
  isPending: false,
  isError: true,
  isSuccess: false,
  refetch,
});

const successResult = <T,>(data: T, refetch: ReturnType<typeof vi.fn>) => ({
  data,
  isPending: false,
  isError: false,
  isSuccess: true,
  refetch,
});

const renderPage = () => render(
  <MemoryRouter initialEntries={['/reparaciones/7']}>
    <Routes>
      <Route path="/reparaciones/:id" element={<ReparacionDetallePage />} />
    </Routes>
  </MemoryRouter>,
);

describe('ReparacionDetallePage — estados honestos de subconsultas', () => {
  beforeEach(() => {
    mocks.refetchRepuestos.mockReset();
    mocks.refetchPresupuestos.mockReset();
    mocks.refetchCobros.mockReset();
    mocks.cambiarEstado.mockReset();
    mocks.registrarAviso.mockReset();
    mocks.deshacerAviso.mockReset();
    mocks.useRepuestosQuery.mockReturnValue(pendingResult(mocks.refetchRepuestos));
    mocks.usePresupuestosQuery.mockReturnValue(pendingResult(mocks.refetchPresupuestos));
    mocks.useCobrosQuery.mockReturnValue(pendingResult(mocks.refetchCobros));
    mocks.isAdmin = true;
    mocks.cobrosEnabled = true;
    mocks.soloLectura = false;
    mocks.loading = false;
    mocks.override = null;
    mocks.tallerTelefono = '1145678900';
    mocks.fotosHabilitadas = false;
    sessionStorage.clear();
    authStore.getState().logout();
  });

  it('sin fotos habilitadas no muestra nada de fotos; habilitadas, muestra la sección', () => {
    const { unmount } = renderPage();
    expect(screen.queryByRole('region', { name: 'Fotos del equipo' })).not.toBeInTheDocument();
    unmount();
    mocks.fotosHabilitadas = true;
    renderPage();
    expect(screen.getByRole('region', { name: 'Fotos del equipo' })).toHaveTextContent('7 INGRESADO');
  });

  describe('avisar al cliente', () => {
    const ultimoAviso = {
      id: 5, estado: 'INGRESADO' as const, canal: 'WHATSAPP' as const, fecha: '2026-12-19T14:30:00', usuario: 'Juan Pérez',
    };
    const ventana = { location: { href: '' }, close: vi.fn() };

    beforeEach(() => {
      ventana.close.mockReset();
      vi.stubGlobal('open', vi.fn(() => ventana));
      mocks.registrarAviso.mockResolvedValue({ aviso: ultimoAviso, whatsapp: null });
      mocks.deshacerAviso.mockResolvedValue(undefined);
    });
    afterEach(() => vi.unstubAllGlobals());

    it('records a WhatsApp notice with the tab opened in the click', async () => {
      renderPage();
      await userEvent.click(screen.getByRole('button', { name: 'Avisar por WhatsApp' }));

      expect(window.open).toHaveBeenCalledTimes(1);
      expect(mocks.registrarAviso).toHaveBeenCalledWith({ reparacionId: 7, canal: 'WHATSAPP', ventana });
    });

    it('does not record twice on a double click', async () => {
      let terminar: (valor: unknown) => void = () => undefined;
      mocks.registrarAviso.mockReturnValue(new Promise((resolve) => { terminar = resolve; }));
      renderPage();

      await userEvent.dblClick(screen.getByRole('button', { name: 'Avisar por WhatsApp' }));

      expect(mocks.registrarAviso).toHaveBeenCalledTimes(1);
      expect(window.open).toHaveBeenCalledTimes(1);
      await act(async () => { terminar({ aviso: ultimoAviso, whatsapp: null }); });
    });

    it('survives a failed record: the error is shown by the mutation, nothing else changes', async () => {
      mocks.registrarAviso.mockRejectedValue(new Error('boom'));
      renderPage();

      await userEvent.click(screen.getByRole('button', { name: 'Avisar por WhatsApp' }));

      expect(screen.queryByText(/Avisado/)).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Avisar por WhatsApp' })).toBeEnabled();
    });

    it('shows the last notice and undoes it', async () => {
      mocks.override = { ...reparacion, ultimoAviso };
      renderPage();

      expect(screen.getByText('Avisado por WhatsApp el 19/12 a las 14:30 · Juan Pérez')).toBeVisible();
      await userEvent.click(screen.getByRole('button', { name: 'Deshacer aviso' }));

      expect(mocks.deshacerAviso).toHaveBeenCalledWith({ reparacionId: 7, avisoId: 5 });
    });

    it('right after opening WhatsApp it says the message may not have gone out', async () => {
      mocks.override = { ...reparacion, ultimoAviso };
      renderPage();
      expect(screen.queryByText('Si no mandaste el mensaje, deshacelo.')).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Avisar por WhatsApp' }));

      expect(await screen.findByText('Si no mandaste el mensaje, deshacelo.')).toBeVisible();
    });

    it('shows nothing when the repair has no notice yet', () => {
      mocks.override = { ...reparacion, ultimoAviso: null };
      renderPage();
      expect(screen.queryByText(/Avisado/)).not.toBeInTheDocument();
    });
  });

  it('keeps an independent email panel below WhatsApp even without a phone', () => {
    const phone = reparacion.clienteTelefono;
    const code = reparacion.codigoSeguimiento;
    reparacion.clienteTelefono = undefined;
    reparacion.codigoSeguimiento = 'synthetic-tracking';
    try {
      renderPage();
      const whatsapp = screen.getByRole('button', { name: 'Avisar por WhatsApp' });
      const email = screen.getByRole('region', { name: 'Notificación por email' });
      expect(whatsapp).toBeDisabled();
      expect(email).toHaveTextContent('Estado de email 7');
      expect(whatsapp.compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Ver página →' })).toHaveAttribute('href', '/seguimiento/synthetic-tracking');
      expect(screen.getByRole('button', { name: 'Cambiar estado' })).toBeEnabled();
    } finally { reparacion.clienteTelefono = phone; reparacion.codigoSeguimiento = code; }
  });

  it.each([
    [null, true],
    ['1145678900', false],
  ])('workshop phone %s: contact warning on the tracking card is shown: %s', (telefono, warns) => {
    mocks.tallerTelefono = telefono;
    const code = reparacion.codigoSeguimiento;
    reparacion.codigoSeguimiento = 'synthetic-tracking';
    try {
      renderPage();
      expect(screen.queryByText(/taller no tiene teléfono cargado/) !== null).toBe(warns);
      expect(screen.getByRole('button', { name: 'Copiar link' })).toBeEnabled();
    } finally { reparacion.codigoSeguimiento = code; }
  });

  it.each(['paid', 'excess', 'unavailable', 'plan'])('permite abrir la recuperación sin habilitar nuevos cobros: %s', async (state) => {
    const token = `header.${btoa(JSON.stringify({ sid: 'test-session', auth_time: 1, iat: 1, sub: 'a@a.com', tallerId: 1, exp: Date.now() / 1000 + 3600 }))}.sig`;
    authStore.getState().login(token, 'a@a.com');
    prepareCharge(chargeAccount(token, true)!, 7, { monto: 500, metodo: 'EFECTIVO' });
    mocks.cobrosEnabled = state !== 'plan';
    mocks.useCobrosQuery.mockReturnValue(state === 'unavailable' ? errorResult(mocks.refetchCobros) : successResult({
      total: 500, cobrado: state === 'excess' ? 600 : 500, saldo: 0,
      excedente: state === 'excess' ? 100 : 0, requiereRevision: state === 'excess', pagado: true, cobros: [],
    }, mocks.refetchCobros));
    renderPage();
    if (state !== 'plan') expect(screen.getByRole('button', { name: 'Registrar cobro' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Recuperar cobro pendiente' }));
    expect(screen.getByRole('dialog', { name: 'Cobro simulado' })).toBeVisible();
  });

  it('usa el mismo título de página en carga y con la orden cargada', () => {
    layoutTitles.length = 0;
    mocks.loading = true;
    const loading = renderPage();
    loading.unmount();
    mocks.loading = false;
    renderPage();
    expect(new Set(layoutTitles)).toEqual(new Set(['Detalle de reparación']));
  });

  it('mientras baja la orden muestra un esqueleto con la forma de la página, sin datos ni acciones', () => {
    mocks.loading = true;
    const { container } = renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando reparación…');
    expect(container.querySelectorAll('.ofx-skel').length).toBeGreaterThan(3);
    expect(container.querySelector('.animate-spin')).toBeNull();
    expect(screen.getByRole('button', { name: 'Volver al tablero' })).toBeEnabled();
    expect(screen.queryByRole('region', { name: 'Cobros' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cambiar estado' })).not.toBeInTheDocument();
  });

  it('sin PRO muestra los cobros ya cargados en solo lectura y no deja registrar', () => {
    mocks.cobrosEnabled = false;
    mocks.soloLectura = true;
    mocks.useCobrosQuery.mockReturnValue(successResult({
      total: 5000, cobrado: 2000, saldo: 3000, excedente: 0, requiereRevision: false, pagado: false, cobros: [],
    }, mocks.refetchCobros));
    renderPage();

    expect(mocks.useCobrosQuery).toHaveBeenCalledWith(7);
    const cobros = screen.getByRole('region', { name: 'Cobros' });
    expect(within(cobros).getByRole('button', { name: 'Registrar cobro' })).toHaveAttribute('aria-disabled', 'true');
    expect(within(cobros).getByRole('link', { name: 'Resumen digital' })).toBeVisible();
  });

  it('muestra loaders locales, no inventa vacíos ni importes y bloquea las acciones dependientes', () => {
    renderPage();

    const repuestos = screen.getByRole('region', { name: 'Repuestos' });
    const presupuestos = screen.getByRole('region', { name: 'Presupuestos' });
    const cobros = screen.getByRole('region', { name: 'Cobros' });

    expect(within(repuestos).getByRole('status')).toHaveTextContent('Cargando repuestos');
    expect(within(presupuestos).getByRole('status')).toHaveTextContent('Cargando presupuestos');
    expect(within(cobros).getByRole('status')).toHaveTextContent('Cargando cobros');

    expect(within(repuestos).queryByText('Sin repuestos cargados.')).not.toBeInTheDocument();
    expect(within(presupuestos).queryByText(/Sin presupuestos/)).not.toBeInTheDocument();
    expect(within(cobros).queryByText('Sin cobros registrados.')).not.toBeInTheDocument();
    expect(within(repuestos).getByRole('button', { name: 'Agregar' })).toBeDisabled();
    expect(within(presupuestos).getByRole('button', { name: 'Nuevo' })).toBeDisabled();
    expect(within(cobros).getByRole('button', { name: 'Registrar cobro' })).toBeDisabled();
    expect(within(cobros).getByRole('link', { name: 'Resumen digital' }))
      .toHaveAttribute('aria-disabled', 'true');
    expect(within(cobros).queryByText('$0')).not.toBeInTheDocument();
  });

  it('muestra errores aislados y cada reintento actúa sólo sobre su sección', async () => {
    const user = userEvent.setup();
    mocks.useRepuestosQuery.mockReturnValue(errorResult(mocks.refetchRepuestos));
    mocks.usePresupuestosQuery.mockReturnValue(errorResult(mocks.refetchPresupuestos));
    mocks.useCobrosQuery.mockReturnValue(errorResult(mocks.refetchCobros));

    renderPage();

    const repuestos = screen.getByRole('region', { name: 'Repuestos' });
    const presupuestos = screen.getByRole('region', { name: 'Presupuestos' });
    const cobros = screen.getByRole('region', { name: 'Cobros' });

    expect(within(repuestos).getByRole('alert')).toHaveTextContent('No pudimos cargar los repuestos.');
    expect(within(presupuestos).getByRole('alert')).toHaveTextContent('No pudimos cargar los presupuestos.');
    expect(within(cobros).getByRole('alert')).toHaveTextContent('No pudimos cargar los cobros.');
    expect(within(repuestos).queryByText('Sin repuestos cargados.')).not.toBeInTheDocument();
    expect(within(presupuestos).queryByText(/Sin presupuestos/)).not.toBeInTheDocument();
    expect(within(cobros).queryByText('Sin cobros registrados.')).not.toBeInTheDocument();

    await user.click(within(repuestos).getByRole('button', { name: 'Reintentar' }));
    await user.click(within(presupuestos).getByRole('button', { name: 'Reintentar' }));
    await user.click(within(cobros).getByRole('button', { name: 'Reintentar' }));

    expect(mocks.refetchRepuestos).toHaveBeenCalledTimes(1);
    expect(mocks.refetchPresupuestos).toHaveBeenCalledTimes(1);
    expect(mocks.refetchCobros).toHaveBeenCalledTimes(1);
  });

  it('muestra los tres vacíos únicamente después de respuestas exitosas', () => {
    const cobrosVacios: CobrosReparacion = {
      total: 0,
      cobrado: 0,
      saldo: 0,
      excedente: 0,
      requiereRevision: false,
      pagado: false,
      cobros: [],
    };
    mocks.useRepuestosQuery.mockReturnValue(successResult([], mocks.refetchRepuestos));
    mocks.usePresupuestosQuery.mockReturnValue(successResult([], mocks.refetchPresupuestos));
    mocks.useCobrosQuery.mockReturnValue(successResult(cobrosVacios, mocks.refetchCobros));

    renderPage();

    expect(screen.getByText('Sin repuestos cargados.')).toBeInTheDocument();
    expect(screen.getByText(/Sin presupuestos/)).toBeInTheDocument();
    expect(screen.getByText('Sin cobros registrados.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Agregar' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Nuevo' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Registrar cobro' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Registrar cobro' })).toHaveAttribute(
      'title',
      'La reparación no tiene pendiente de cobro',
    );
    expect(screen.getByRole('link', { name: 'Resumen digital' }))
      .toHaveAttribute('href', '/reparaciones/7/resumen');
  });

  it('muestra activos y anulados como historia auditable, con acción sólo sobre el activo', async () => {
    const user = userEvent.setup();
    mocks.useRepuestosQuery.mockReturnValue(successResult([], mocks.refetchRepuestos));
    mocks.usePresupuestosQuery.mockReturnValue(successResult([], mocks.refetchPresupuestos));
    mocks.useCobrosQuery.mockReturnValue(successResult<CobrosReparacion>({
      total: 50000,
      cobrado: 10000,
      saldo: 40000,
      excedente: 0,
      requiereRevision: false,
      pagado: false,
      cobros: [{
        id: 2,
        reparacionId: 7,
        monto: 10000,
        metodo: 'TRANSFERENCIA',
        referencia: 'OP-123',
        observaciones: 'Seña inicial',
        fecha: '2026-08-20T10:00:00',
        estado: 'ACTIVO',
        anuladoAt: null,
        anuladoPorNombre: null,
        motivoAnulacion: null,
      }, {
        id: 3,
        reparacionId: 7,
        monto: 5000,
        metodo: 'EFECTIVO',
        referencia: null,
        observaciones: null,
        fecha: '2026-08-19T10:00:00',
        estado: 'ANULADO',
        anuladoAt: '2026-08-21T12:00:00',
        anuladoPorNombre: 'Juan Pérez',
        motivoAnulacion: 'Carga duplicada por error de caja',
      }],
    }, mocks.refetchCobros));

    renderPage();

    const cobros = screen.getByRole('region', { name: 'Cobros' });
    expect(within(cobros).getByText('Pendiente de cobro')).toBeVisible();
    expect(within(cobros).getByText(/40\.000/)).toBeVisible();
    expect(within(cobros).getByText(/Referencia:/)).toHaveTextContent('Referencia: OP-123');
    expect(within(cobros).getByText('Observación: Seña inicial')).toBeVisible();
    expect(within(cobros).getByRole('button', { name: 'Registrar cobro' })).toBeEnabled();
    expect(within(cobros).getByText('Anulado')).toBeVisible();
    expect(within(cobros).getByText(/Anulado el.*por Juan Pérez/)).toBeVisible();
    expect(within(cobros).getByText('Motivo: Carga duplicada por error de caja')).toBeVisible();

    const acciones = within(cobros).getAllByRole('button', { name: /Anular cobro de/i });
    expect(acciones).toHaveLength(1);
    expect(acciones[0]).toHaveAccessibleName(/Anular cobro de.*10\.000.*20/);
    await user.click(acciones[0]);
    expect(screen.getByRole('dialog', { name: 'Anulación simulada' })).toHaveTextContent('Cobro 2');
  });

  it('no ofrece anular movimientos a un empleado', () => {
    mocks.isAdmin = false;
    mocks.useRepuestosQuery.mockReturnValue(successResult([], mocks.refetchRepuestos));
    mocks.usePresupuestosQuery.mockReturnValue(successResult([], mocks.refetchPresupuestos));
    mocks.useCobrosQuery.mockReturnValue(successResult<CobrosReparacion>({
      total: 50000,
      cobrado: 10000,
      saldo: 40000,
      excedente: 0,
      requiereRevision: false,
      pagado: false,
      cobros: [{
        id: 2,
        reparacionId: 7,
        monto: 10000,
        metodo: 'EFECTIVO',
        referencia: null,
        observaciones: null,
        fecha: '2026-08-20T10:00:00',
        estado: 'ACTIVO',
        anuladoAt: null,
        anuladoPorNombre: null,
        motivoAnulacion: null,
      }],
    }, mocks.refetchCobros));

    renderPage();

    expect(screen.queryByRole('button', { name: /Anular cobro de/i })).not.toBeInTheDocument();
  });

  it('prioriza el excedente, oculta Cobro completo registrado y bloquea otro cobro', () => {
    mocks.useRepuestosQuery.mockReturnValue(successResult([], mocks.refetchRepuestos));
    mocks.usePresupuestosQuery.mockReturnValue(successResult([], mocks.refetchPresupuestos));
    mocks.useCobrosQuery.mockReturnValue(successResult<CobrosReparacion>({
      total: 50000,
      cobrado: 60000,
      saldo: 0,
      excedente: 10000,
      requiereRevision: true,
      pagado: true,
      cobros: [],
    }, mocks.refetchCobros));

    renderPage();

    const cobros = screen.getByRole('region', { name: 'Cobros' });
    expect(within(cobros).getByText('Excedente a revisar')).toBeVisible();
    expect(within(cobros).getByRole('alert')).toHaveTextContent(
      'Se cobraron $ 10.000 más que el total actual. Devolvé la diferencia al cliente, anulá el cobro y registrá de nuevo el importe correcto.',
    );
    expect(within(cobros).queryByText('Cobro completo registrado')).not.toBeInTheDocument();
    expect(within(cobros).getByRole('button', { name: 'Registrar cobro' })).toBeDisabled();
  });

  it('explica a quien no es admin que un administrador debe anular el cobro del excedente', () => {
    mocks.isAdmin = false;
    mocks.useRepuestosQuery.mockReturnValue(successResult([], mocks.refetchRepuestos));
    mocks.usePresupuestosQuery.mockReturnValue(successResult([], mocks.refetchPresupuestos));
    mocks.useCobrosQuery.mockReturnValue(successResult<CobrosReparacion>({
      total: 30000,
      cobrado: 35000,
      saldo: 0,
      excedente: 5000,
      requiereRevision: true,
      pagado: true,
      cobros: [],
    }, mocks.refetchCobros));

    renderPage();

    const cobros = screen.getByRole('region', { name: 'Cobros' });
    expect(within(cobros).getByRole('alert')).toHaveTextContent(
      'Se cobraron $ 5.000 más que el total actual. Devolvé la diferencia al cliente y pedile a un administrador que anule el cobro para registrarlo de nuevo con el importe correcto.',
    );
  });

  it('serializa los cambios de estado y bloquea todos los controles hasta finalizar', () => {
    mocks.useRepuestosQuery.mockReturnValue(successResult([], mocks.refetchRepuestos));
    mocks.usePresupuestosQuery.mockReturnValue(successResult([], mocks.refetchPresupuestos));
    mocks.useCobrosQuery.mockReturnValue(successResult({
      total: 0,
      cobrado: 0,
      saldo: 0,
      excedente: 0,
      requiereRevision: false,
      pagado: false,
      cobros: [],
    }, mocks.refetchCobros));

    renderPage();

    const advance = screen.getByRole('button', { name: /^(Pasar a|Entregar equipo)/ });
    fireEvent.click(advance);
    fireEvent.click(advance);

    expect(mocks.cambiarEstado).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Cambiar estado' })).toBeDisabled();
    expect(advance).toBeDisabled();

    const callbacks = mocks.cambiarEstado.mock.calls[0]?.[1] as { onSettled?: () => void };
    act(() => callbacks.onSettled?.());

    expect(screen.getByRole('button', { name: 'Cambiar estado' })).toBeEnabled();
    expect(advance).toBeEnabled();
  });

  it('descarta el estado de los editores al navegar a otra reparación', async () => {
    const user = userEvent.setup();
    mocks.useRepuestosQuery.mockReturnValue(successResult([], mocks.refetchRepuestos));
    mocks.usePresupuestosQuery.mockReturnValue(successResult([], mocks.refetchPresupuestos));
    mocks.useCobrosQuery.mockReturnValue(successResult({
      total: 0,
      cobrado: 0,
      saldo: 0,
      excedente: 0,
      requiereRevision: false,
      pagado: false,
      cobros: [],
    }, mocks.refetchCobros));

    render(
      <MemoryRouter initialEntries={['/reparaciones/7']}>
        <Link to="/reparaciones/8">Ir a otra reparación</Link>
        <Routes>
          <Route path="/reparaciones/:id" element={<ReparacionDetallePage />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Agregar' }));
    expect(screen.getByRole('dialog', { name: 'Editor de repuesto simulado' }))
      .toHaveTextContent('Orden 7');

    await user.click(screen.getByRole('link', { name: 'Ir a otra reparación' }));

    expect(screen.queryByRole('dialog', { name: 'Editor de repuesto simulado' }))
      .not.toBeInTheDocument();
  });

  describe('reglas visibles antes de actuar', () => {
    const cerrada: Reparacion = {
      ...reparacion, estado: 'ENTREGADO', precioFinal: 40000, editable: false, eliminable: false, transicionesPermitidas: [],
    };
    const motivoCerrada = 'Las reparaciones entregadas, canceladas o abandonadas no se editan, para que el historial y lo cobrado queden como estaban.';
    const motivoNoEliminable = 'Solo se eliminan reparaciones recién ingresadas, sin cobros, presupuestos ni repuestos. Para sacarla del tablero, cancelala.';

    it('una orden cerrada no se edita: el botón explica por qué, con un texto que se lee también en el celular', async () => {
      const user = userEvent.setup();
      mocks.override = cerrada;
      renderPage();

      const editar = screen.getByRole('button', { name: 'Editar' });
      expect(editar).toHaveAttribute('aria-disabled', 'true');
      expect(editar.parentElement).toHaveAttribute('title', motivoCerrada);
      expect(editar).not.toHaveAttribute('title');
      expect(editar).toHaveAccessibleDescription(motivoCerrada);
      expect(screen.getAllByText(motivoCerrada).length).toBeGreaterThan(0);
      await user.click(editar);
      expect(screen.queryByRole('dialog', { name: 'Editar reparación' })).not.toBeInTheDocument();
    });

    it('en una orden cerrada, Eliminar no sugiere cancelar (una orden cerrada no se cancela)', () => {
      mocks.override = cerrada;
      renderPage();

      const eliminar = screen.getByRole('button', { name: 'Eliminar' });
      expect(eliminar).toHaveAccessibleDescription('Solo se eliminan reparaciones recién ingresadas, sin cobros, presupuestos ni repuestos.');
    });

    it('en una orden cerrada no se agregan ni cambian repuestos ni presupuestos, y se explica por qué', async () => {
      const user = userEvent.setup();
      mocks.override = cerrada;
      mocks.useRepuestosQuery.mockReturnValue(successResult([
        { id: 5, nombre: 'Pantalla', descripcion: null, precio: 1000, reparacionId: 7 },
      ], mocks.refetchRepuestos));
      renderPage();
      const motivo = 'La reparación está cerrada: no se agregan ni cambian repuestos ni presupuestos, para que lo cobrado quede como estaba.';

      const repuestos = screen.getByRole('region', { name: 'Repuestos' });
      const presupuestos = screen.getByRole('region', { name: 'Presupuestos' });
      for (const boton of [
        within(repuestos).getByRole('button', { name: 'Agregar' }),
        within(repuestos).getByRole('button', { name: 'Editar' }),
        within(presupuestos).getByRole('button', { name: 'Nuevo' }),
      ]) {
        expect(boton).toHaveAttribute('aria-disabled', 'true');
        expect(boton).toHaveAccessibleDescription(motivo);
      }
      expect(screen.getByRole('button', { name: 'Agregar' })).toHaveAttribute('aria-disabled', 'true');
      await user.click(screen.getByRole('button', { name: 'Agregar' }));
      expect(screen.queryByRole('dialog', { name: /repuesto/i })).not.toBeInTheDocument();
    });

    it('en una orden cerrada, aprobar, rechazar, re-presupuestar y eliminar un repuesto no hacen nada', async () => {
      const user = userEvent.setup();
      mocks.override = cerrada;
      mocks.useRepuestosQuery.mockReturnValue(successResult([
        { id: 5, nombre: 'Pantalla', descripcion: null, precio: 1000, reparacionId: 7 },
      ], mocks.refetchRepuestos));
      const base = {
        reparacionId: 7, tipo: 'INICIAL', items: [], total: 100, manoDeObraTotal: 100, repuestosTotal: 0,
        validezDias: 7, validoHasta: '2999-01-01', observaciones: null, fechaRespuesta: null, createdAt: '2026-08-01T00:00:00',
      };
      mocks.usePresupuestosQuery.mockReturnValue(successResult([
        { ...base, id: 1, estado: 'PENDIENTE', vencido: false },
        { ...base, id: 2, estado: 'VENCIDO', vencido: true },
      ], mocks.refetchPresupuestos));
      renderPage();
      const presupuestos = screen.getByRole('region', { name: 'Presupuestos' });

      for (const nombre of ['Aprobar', 'Rechazar', 'Re-presupuestar']) {
        const boton = within(presupuestos).getByRole('button', { name: nombre });
        expect(boton).toHaveAttribute('aria-disabled', 'true');
        await user.click(boton);
      }
      const eliminarRepuesto = within(screen.getByRole('region', { name: 'Repuestos' })).getByRole('button', { name: 'Eliminar' });
      expect(eliminarRepuesto).toHaveAttribute('aria-disabled', 'true');
      await user.click(eliminarRepuesto);

      expect(mocks.responder).not.toHaveBeenCalled();
      expect(mocks.represupuestar).not.toHaveBeenCalled();
      expect(screen.queryByRole('dialog', { name: /eliminar repuesto/i })).not.toBeInTheDocument();
      expect(mocks.deleteRepuesto).not.toHaveBeenCalled();
    });

    it('una orden cerrada oculta el selector de estado y dice que no cambia más', () => {
      mocks.override = cerrada;
      renderPage();

      expect(screen.getByText('Reparación cerrada: no cambia más de estado.')).toBeVisible();
      expect(screen.queryByRole('button', { name: 'Cambiar estado' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^(Pasar a|Entregar equipo)/ })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Cancelar reparación' })).not.toBeInTheDocument();
    });

    it('lo cobrado y la garantía siguen disponibles en una orden cerrada', () => {
      mocks.override = { ...cerrada, garantiaFin: '2999-01-01', garantiaVigente: true, garantiaInicio: '2026-09-01' };
      mocks.useRepuestosQuery.mockReturnValue(successResult([], mocks.refetchRepuestos));
      mocks.usePresupuestosQuery.mockReturnValue(successResult([], mocks.refetchPresupuestos));
      mocks.useCobrosQuery.mockReturnValue(successResult({
        total: 40000, cobrado: 0, saldo: 40000, excedente: 0, requiereRevision: false, pagado: false, cobros: [],
      }, mocks.refetchCobros));
      renderPage();

      expect(screen.getByRole('button', { name: 'Reclamo en garantía' })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Registrar cobro' })).toBeEnabled();
    });

    it('en una orden editable, Editar abre el formulario', async () => {
      mocks.override = { ...reparacion, editable: true, eliminable: false, transicionesPermitidas: ['EN_DIAGNOSTICO', 'CANCELADO'] };
      renderPage();

      const editar = screen.getByRole('button', { name: 'Editar' });
      expect(editar).not.toHaveAttribute('aria-disabled');
      await userEvent.click(editar);
      expect(screen.getByRole('dialog', { name: 'Editar reparación' })).toBeInTheDocument();
    });

    it('Eliminar sólo está habilitado cuando el backend dice que se puede', () => {
      mocks.override = { ...reparacion, editable: true, eliminable: true, transicionesPermitidas: ['EN_DIAGNOSTICO', 'CANCELADO'] };
      renderPage();

      const eliminar = screen.getByRole('button', { name: 'Eliminar' });
      expect(eliminar).not.toHaveAttribute('aria-disabled');
      expect(screen.queryByText(motivoNoEliminable)).not.toBeInTheDocument();
    });

    it('si no se puede eliminar, lo explica y ofrece cancelar la orden', async () => {
      const user = userEvent.setup();
      mocks.override = { ...reparacion, editable: true, eliminable: false, transicionesPermitidas: ['EN_DIAGNOSTICO', 'CANCELADO'] };
      mocks.useRepuestosQuery.mockReturnValue(successResult([], mocks.refetchRepuestos));
      renderPage();

      const eliminar = screen.getByRole('button', { name: 'Eliminar' });
      expect(eliminar).toHaveAttribute('aria-disabled', 'true');
      expect(eliminar.parentElement).toHaveAttribute('title', motivoNoEliminable);
      expect(eliminar).not.toHaveAttribute('title');
      expect(eliminar).toHaveAccessibleDescription(motivoNoEliminable);
      await user.click(eliminar);
      expect(screen.queryByRole('dialog', { name: 'Eliminar reparación' })).not.toBeInTheDocument();

      // Cancelar pasa por el diálogo de estado: ahí se pide el cargo por revisión.
      await user.click(screen.getByRole('button', { name: 'Cancelar reparación' }));
      expect(mocks.cambiarEstado).not.toHaveBeenCalled();
      const dialog = screen.getByRole('dialog', { name: 'Cambiar estado' });
      expect(within(dialog).getByRole('radio', { name: 'Cancelado' })).toBeChecked();
      expect(within(dialog).getByLabelText(/Cargo por revisión/)).toBeVisible();
      await user.click(within(dialog).getByRole('button', { name: 'Cancelar reparación' }));
      expect(mocks.cambiarEstado).toHaveBeenCalledWith(
        { id: 7, estado: 'CANCELADO', precioFinal: 0 },
        expect.objectContaining({ onSuccess: expect.any(Function) }),
      );
    });

    it('cancelar manda el cargo por revisión y precarga lo ya cobrado', async () => {
      const user = userEvent.setup();
      mocks.override = {
        ...reparacion, editable: true, eliminable: false, totalRepuestos: 10000, cobrado: 25000,
        transicionesPermitidas: ['EN_DIAGNOSTICO', 'CANCELADO'],
      };
      mocks.useRepuestosQuery.mockReturnValue(successResult([], mocks.refetchRepuestos));
      renderPage();

      await user.click(screen.getByRole('button', { name: 'Cancelar reparación' }));
      const dialog = screen.getByRole('dialog', { name: 'Cambiar estado' });
      const cargo = within(dialog).getByLabelText(/Cargo por revisión/);
      expect(cargo).toHaveValue('25.000');
      await user.clear(cargo);
      await user.type(cargo, '20000');
      await user.click(within(dialog).getByRole('button', { name: 'Cancelar reparación' }));
      expect(mocks.cambiarEstado).toHaveBeenCalledWith(
        { id: 7, estado: 'CANCELADO', precioFinal: 20000 },
        expect.anything(),
      );
    });

    it('una orden cancelada con repuestos aclara que no se cobran', () => {
      mocks.override = { ...reparacion, estado: 'CANCELADO', editable: false, totalRepuestos: 10000 };
      renderPage();

      expect(screen.getByText('No se cobran: la reparación se canceló.')).toBeVisible();
    });

    it('confirmar la eliminación dice qué se borra y que no se puede deshacer', async () => {
      const user = userEvent.setup();
      mocks.override = { ...reparacion, editable: true, eliminable: true, transicionesPermitidas: ['EN_DIAGNOSTICO', 'CANCELADO'] };
      renderPage();

      await user.click(screen.getByRole('button', { name: 'Eliminar' }));

      expect(screen.getByRole('dialog', { name: 'Eliminar reparación' })).toHaveTextContent(
        /Se elimina la reparación ORD-2026-0007 \(Apple iPhone 13\) para siempre.*no se puede deshacer/,
      );
    });

    it('el selector de estado ofrece sólo lo permitido y avanzar a Entregado pasa por el diálogo', async () => {
      const user = userEvent.setup();
      mocks.override = { ...reparacion, estado: 'COMPLETADO', editable: true, eliminable: false, transicionesPermitidas: ['EN_PROCESO', 'ENTREGADO', 'ABANDONADO'] };
      renderPage();

      await user.click(screen.getByRole('button', { name: /Entregar equipo/i }));

      expect(mocks.cambiarEstado).not.toHaveBeenCalled();
      const dialog = screen.getByRole('dialog', { name: 'Cambiar estado' });
      expect(within(dialog).getAllByRole('radio')).toHaveLength(3);
      expect(within(dialog).getByRole('radio', { name: 'Entregado' })).toBeChecked();
      // El presupuesto viene precargado: se reemplaza por $0 (trabajo sin cargo).
      const precioFinal = within(dialog).getByLabelText(/Precio final/);
      await user.clear(precioFinal);
      await user.type(precioFinal, '0');
      await user.click(within(dialog).getByRole('button', { name: 'Entregar' }));
      expect(mocks.cambiarEstado).toHaveBeenCalledWith(
        { id: 7, estado: 'ENTREGADO', precioFinal: 0 },
        expect.anything(),
      );
    });

    it.each([true, false])('al confirmarse la entrega ofrece la foto sólo con fotos habilitadas: %s', async (habilitadas) => {
      const user = userEvent.setup();
      mocks.fotosHabilitadas = habilitadas;
      mocks.cobrosEnabled = false;
      mocks.cambiarEstado.mockImplementation((_vars: unknown, options: { onSuccess: () => void }) => options.onSuccess());
      mocks.override = { ...reparacion, estado: 'COMPLETADO', precioFinal: 100, editable: true, eliminable: false, transicionesPermitidas: ['ENTREGADO'] };
      renderPage();
      expect(screen.queryByRole('dialog', { name: 'Oferta de foto' })).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /Entregar equipo/i }));
      await user.click(screen.getByRole('button', { name: 'Entregar' }));
      expect(mocks.cambiarEstado).toHaveBeenCalledOnce();
      expect(screen.queryAllByRole('dialog', { name: 'Oferta de foto' })).toHaveLength(habilitadas ? 1 : 0);
    });
  });
});

describe('ReparacionDetallePage — ganancia', () => {
  const conGanancia = (cambios: Partial<Reparacion> = {}): Reparacion => ({
    ...reparacion,
    ganancia: {
      total: 50000, costoRepuestos: 3000, ganancia: null,
      repuestosSinCosto: [{ id: 21, nombre: 'Módulo OLED', cantidad: 1, costoSugerido: 7000 }],
    },
    ...cambios,
  });

  beforeEach(() => {
    mocks.useRepuestosQuery.mockReturnValue(successResult([], mocks.refetchRepuestos));
    mocks.usePresupuestosQuery.mockReturnValue(successResult([], mocks.refetchPresupuestos));
    mocks.useCobrosQuery.mockReturnValue(pendingResult(mocks.refetchCobros));
    mocks.isAdmin = true;
    mocks.override = null;
  });

  it('un administrador la ve justo después de los datos del cliente y los precios', () => {
    mocks.override = conGanancia();
    renderPage();
    const ganancia = screen.getByRole('region', { name: 'Ganancia' });
    const precios = screen.getByText('Total (con repuestos)');
    expect(precios.compareDocumentPosition(ganancia) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const estado = screen.getByRole('region', { name: 'Notificación por email' });
    expect(ganancia.compareDocumentPosition(estado) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(ganancia).toHaveTextContent('Falta el costo de 1 repuesto para calcular la ganancia.');
  });

  it('un empleado no la ve aunque el servidor la mandara', () => {
    mocks.isAdmin = false;
    mocks.override = conGanancia();
    renderPage();
    expect(screen.queryByRole('region', { name: 'Ganancia' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Cargar costo/)).not.toBeInTheDocument();
  });

  it('con un backend sin el módulo (sin el campo) el detalle sigue andando sin la tarjeta', () => {
    renderPage();
    expect(screen.getByText('Total (con repuestos)')).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Ganancia' })).not.toBeInTheDocument();
  });

  it('con ganancia null no hay tarjeta', () => {
    mocks.override = conGanancia({ ganancia: null });
    renderPage();
    expect(screen.queryByRole('region', { name: 'Ganancia' })).not.toBeInTheDocument();
  });

  it('en una reparación cerrada igual deja cargar el costo de un repuesto', async () => {
    mocks.override = conGanancia({ estado: 'ENTREGADO', editable: false });
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Cargar costo de Módulo OLED' }));
    expect(screen.getByRole('dialog', { name: 'Costo simulado' })).toHaveTextContent('Repuesto 21: Módulo OLED');
  });
});
