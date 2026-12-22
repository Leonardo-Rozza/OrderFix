import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardDinero, DashboardTaller } from '../types';
import { DashboardPage } from './DashboardPage';

const mocks = vi.hoisted(() => ({
  dashboard: {
    data: undefined as unknown,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
  clientes: {
    data: undefined as unknown,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
  funciones: { inventario: false, cobros: false, empleadosMultiples: false },
  identity: {
    nombreSaludo: 'Juan Pérez',
    taller: 'CelExpress',
    isLoading: false,
  },
}));

const dineroData: DashboardDinero = {
  cobradoHoy: 15000,
  cobradoMes: 480000,
  pendienteDeCobro: 92000,
  ordenesConSaldo: 4,
  ticketPromedioMes: 38500,
  entregadasMes: 12,
};

const tallerData: DashboardTaller = {
  activas: 9,
  atrasadas: 2,
  listosParaRetirar: 5,
  listosDemorados: 3,
  diasDemora: 7,
  presupuestosEsperando: 4,
  tiempoPromedioDias: 6.5,
};

const tecnicosData = [
  { tecnicoId: 1, nombre: 'Marcos', activas: 5, terminadasMes: 11 },
  { tecnicoId: null, nombre: 'Sin asignar', activas: 4, terminadasMes: 0 },
];

const dashboardData = {
  reparacionesPorEstado: { EN_PROCESO: 1 },
  totalReparaciones: 1,
  equiposListos: 0,
  reparacionesEsteMes: 1,
  limiteReparacionesMes: null as number | null,
  cupoUsadoMes: 1,
  dinero: dineroData as DashboardDinero | null,
  taller: tallerData,
  tecnicos: tecnicosData,
  articulosStockBajo: 0,
  ultimasReparaciones: [
    {
      id: 7,
      equipoId: 3,
      equipoMarca: 'Samsung',
      equipoModelo: 'S24',
      clienteNombre: 'Ana',
      clienteApellido: 'Pérez',
      descripcionProblema: 'No carga',
      estado: 'EN_PROCESO',
      precioEstimado: 1000,
      precioFinal: 2000,
      total: 34567,
      saldo: 12345,
      excedente: 0,
      requiereRevision: false,
      estadoPago: 'PARCIAL',
      fechaIngreso: '2026-08-20',
      fechaEstimadaEntrega: null,
      fechaEntrega: null,
    },
  ],
};

const clientesData = { content: [], page: { totalElements: 1 } };

const stateCounts = [
  { key: 'INGRESADO', label: 'Ingresado', count: 1 },
  { key: 'EN_DIAGNOSTICO', label: 'En diagnóstico', count: 2 },
  { key: 'PRESUPUESTADO', label: 'Presupuestado', count: 3 },
  { key: 'ESPERANDO_ADICIONAL', label: 'Esperando adicional', count: 4 },
  { key: 'EN_PROCESO', label: 'En proceso', count: 5 },
  { key: 'ESPERANDO_REPUESTO', label: 'Esperando repuesto', count: 6 },
  { key: 'NO_REPARABLE', label: 'No reparable', count: 7 },
  { key: 'COMPLETADO', label: 'Completado', count: 8 },
  { key: 'LISTO_SIN_REPARAR', label: 'Listo sin reparar', count: 9 },
  { key: 'ENTREGADO', label: 'Entregado', count: 10 },
  { key: 'ABANDONADO', label: 'Abandonado', count: 11 },
  { key: 'CANCELADO', label: 'Cancelado', count: 12 },
];

const distributedData = {
  ...dashboardData,
  reparacionesPorEstado: Object.fromEntries(stateCounts.map(({ key, count }) => [key, count])),
  totalReparaciones: 78,
};

const RepairsDestination = () => {
  const location = useLocation();
  return <output aria-label="Destino de reparaciones">{location.pathname}{location.search}</output>;
};

vi.mock('../layouts/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('../components/ExportExcelButton', () => ({ ExportExcelButton: () => null }));
vi.mock('../api/queries/dashboard.queries', () => ({
  useDashboardQuery: () => mocks.dashboard,
}));
vi.mock('../features/clientes/api/clientes.queries', () => ({
  useClientesQuery: () => mocks.clientes,
}));
vi.mock('../api/queries/suscripcion.queries', () => ({
  useFunciones: () => mocks.funciones,
}));
vi.mock('../hooks/useSessionIdentity', () => ({
  useSessionIdentity: () => mocks.identity,
}));

const renderPage = () => render(
  <MemoryRouter initialEntries={['/dashboard']}>
    <Routes>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/reparaciones" element={<RepairsDestination />} />
      <Route path="/reparaciones/por-avisar" element={<div>Pantalla por avisar</div>} />
      <Route path="/reparaciones/7" element={<div>Detalle de la reparación 7</div>} />
    </Routes>
  </MemoryRouter>,
);

// Browsers read "Ingresado 1"; jsdom has no layout and joins the label and the figure.
const stateLink = (label: string, count: number) => new RegExp(`^${label}\\s?${count}$`);

describe('DashboardPage — consistencia de indicadores', () => {
  beforeEach(() => {
    mocks.dashboard.data = dashboardData;
    mocks.dashboard.isLoading = false;
    mocks.dashboard.isError = false;
    mocks.dashboard.refetch.mockReset();
    mocks.clientes.data = clientesData;
    mocks.clientes.isLoading = false;
    mocks.clientes.isError = false;
    mocks.clientes.refetch.mockReset();
    mocks.identity.nombreSaludo = 'Juan Pérez';
    mocks.identity.taller = 'CelExpress';
    mocks.identity.isLoading = false;
    mocks.funciones.inventario = false;
    dashboardData.articulosStockBajo = 0;
    dashboardData.equiposListos = 0;
    dashboardData.limiteReparacionesMes = null;
    dashboardData.dinero = dineroData;
    dashboardData.taller = tallerData;
    dashboardData.tecnicos = tecnicosData;
    dashboardData.ultimasReparaciones[0].saldo = 12345;
    dashboardData.ultimasReparaciones[0].excedente = 0;
    dashboardData.ultimasReparaciones[0].requiereRevision = false;
    dashboardData.ultimasReparaciones[0].estadoPago = 'PARCIAL';
    dashboardData.ultimasReparaciones[0].estado = 'EN_PROCESO';
  });

  describe('clientes por avisar', () => {
    const conAvisos = (avisosPendientes?: number) => {
      mocks.dashboard.data = { ...dashboardData, taller: { ...tallerData, avisosPendientes } };
    };

    it.each([
      [3, '3 clientes por avisar'],
      [1, '1 cliente por avisar'],
    ])('con %i pendiente(s) muestra el aviso y lleva a la lista', async (cantidad, texto) => {
      conAvisos(cantidad);
      renderPage();

      const link = screen.getByRole('link', { name: new RegExp(texto) });
      expect(link).toHaveAttribute('href', '/reparaciones/por-avisar');
      await userEvent.click(link);
      expect(screen.getByText('Pantalla por avisar')).toBeVisible();
    });

    it.each([[0], [undefined]])('con %s pendientes (o un backend anterior) no muestra nada', (cantidad) => {
      conAvisos(cantidad);
      renderPage();
      expect(screen.queryByRole('link', { name: /por avisar/ })).not.toBeInTheDocument();
    });
  });

  it('el título dice cómo está el taller, sin saludo, y ubica la fecha y el taller', () => {
    renderPage();

    const titulo = screen.getByRole('heading', { level: 1 });
    expect(titulo).toHaveTextContent('9 equipos en el taller, 2 atrasados');
    expect(screen.queryByText(/Buen día|Buenas tardes|Buenas noches|Hola/)).not.toBeInTheDocument();
    expect(screen.getByText(/^(Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo) \d{1,2} de [a-z]+ en CelExpress$/)).toBeVisible();
  });

  it('explica qué incluye el módulo', async () => {
    renderPage();
    await userEvent.setup().click(screen.getByRole('button', { name: '¿Qué incluye?' }));
    expect(screen.getByRole('note', { name: 'Qué muestra Inicio' })).toHaveTextContent('Acá no se edita nada');
  });

  it('mientras carga no inventa el título y con error muestra el nombre del taller', () => {
    mocks.dashboard.data = undefined;
    mocks.dashboard.isLoading = true;
    const { unmount } = renderPage();
    expect(screen.getByRole('status', { name: 'Cargando el estado del taller' })).toBeVisible();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    unmount();

    mocks.dashboard.isLoading = false;
    mocks.dashboard.isError = true;
    renderPage();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^CelExpress$/);
  });

  it('la identidad en carga no bloquea el título ni los números', () => {
    mocks.identity.isLoading = true;

    renderPage();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('9 equipos en el taller');
    expect(screen.queryByText(/CelExpress/)).not.toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Taller' })).getByText('Ingresadas')).toBeVisible();
    expect(screen.getByText('Total histórico')).toBeVisible();
  });

  it('muestra "Sin precio" en una reciente sin ningún precio', () => {
    const [primera] = dashboardData.ultimasReparaciones;
    mocks.dashboard.data = {
      ...dashboardData,
      ultimasReparaciones: [{ ...primera, total: 0, precioEstimado: null, precioFinal: null, saldo: 0 }],
    };
    renderPage();

    const reciente = screen.getByRole('link', { name: 'Abrir reparación #7 — Samsung S24' });
    expect(within(reciente).getByText('Sin precio')).toBeInTheDocument();
    expect(within(reciente).queryByText(/\$\s?0/)).not.toBeInTheDocument();
  });

  it('muestra total y pendiente derivados de una orden terminada aunque cobros no esté habilitado', () => {
    dashboardData.ultimasReparaciones[0].estado = 'COMPLETADO';
    renderPage();

    const reciente = screen.getByRole('link', { name: 'Abrir reparación #7 — Samsung S24' });
    expect(within(reciente).getByText('Samsung S24')).toBeInTheDocument();
    expect(within(reciente).getByText('Ana Pérez')).toBeInTheDocument();
    expect(within(reciente).getAllByText('Completado')).toHaveLength(1);
    expect(within(reciente).getByText(/34\.567/)).toBeInTheDocument();
    expect(within(reciente).getAllByText(/Pendiente de cobro.*12\.345/)).toHaveLength(1);
    expect(within(reciente).queryByText(/\b2\.000/)).not.toBeInTheDocument();
  });

  it('prioriza el excedente de una reparación reciente sobre Cobro completo registrado', () => {
    dashboardData.ultimasReparaciones[0].saldo = 0;
    dashboardData.ultimasReparaciones[0].excedente = 88323;
    dashboardData.ultimasReparaciones[0].requiereRevision = true;
    dashboardData.ultimasReparaciones[0].estadoPago = 'PAGADO';

    renderPage();

    expect(screen.getByText(/Excedente a revisar.*88\.323/)).toBeVisible();
    expect(screen.queryByText('Cobro completo registrado')).not.toBeInTheDocument();
  });

  it('mantiene todo el bloque de KPI como desconocido mientras carga', () => {
    mocks.dashboard.data = undefined;
    mocks.dashboard.isLoading = true;
    mocks.clientes.data = undefined;
    mocks.clientes.isLoading = true;

    renderPage();

    const indicadores = screen.getByRole('region', { name: 'Indicadores del taller' });
    expect(indicadores).toHaveAttribute('aria-busy', 'true');
    expect(within(indicadores).queryByText('Ingresadas')).not.toBeInTheDocument();
    expect(screen.queryByText('Total histórico')).not.toBeInTheDocument();
    expect(screen.queryByText('Todavía no hay reparaciones')).not.toBeInTheDocument();
  });

  it('presenta error y reintento sin convertir métricas desconocidas en cero', () => {
    mocks.dashboard.data = undefined;
    mocks.dashboard.isError = true;
    mocks.clientes.data = undefined;
    mocks.clientes.isError = true;

    renderPage();

    const indicadores = screen.getByRole('region', { name: 'Indicadores del taller' });
    expect(within(indicadores).getByText('No pudimos cargar los indicadores del taller.')).toBeInTheDocument();
    expect(within(indicadores).queryByText('Ingresadas')).not.toBeInTheDocument();
    expect(screen.getByText('No pudimos cargar los ingresos recientes.')).toBeInTheDocument();
    expect(screen.getByText('No pudimos cargar la distribución por estado.')).toBeInTheDocument();

    fireEvent.click(within(indicadores).getByRole('button', { name: 'Reintentar' }));
    expect(mocks.dashboard.refetch).toHaveBeenCalledOnce();
    expect(mocks.clientes.refetch).toHaveBeenCalledOnce();
  });

  it('abre una reparación reciente con un enlace real, por clic o Enter', async () => {
    const user = userEvent.setup();
    renderPage();
    const reciente = screen.getByRole('link', { name: 'Abrir reparación #7 — Samsung S24' });
    expect(reciente).toHaveAttribute('href', '/reparaciones/7');

    reciente.focus();
    await user.keyboard('{Enter}');

    expect(screen.getByText('Detalle de la reparación 7')).toBeInTheDocument();
  });

  it('"Ver reparaciones" es un enlace a la lista', () => {
    renderPage();
    expect(screen.getByRole('link', { name: /Ver reparaciones/ })).toHaveAttribute('href', '/reparaciones');
  });

  it('sin reparaciones invita a cargar la primera, sin inventar filas ni estados', () => {
    mocks.dashboard.data = { ...dashboardData, reparacionesPorEstado: {}, totalReparaciones: 0, ultimasReparaciones: [] };
    renderPage();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Todavía no entró ningún equipo');
    expect(screen.getByRole('link', { name: 'Cargar la primera reparación' })).toHaveAttribute('href', '/reparaciones?nuevo=1');
    expect(screen.getByText('Todavía no hay reparaciones')).toBeVisible();
    expect(screen.queryByRole('link', { name: /Abrir reparación/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Cobro completo registrado|Excedente a revisar/)).not.toBeInTheDocument();
  });

  it('con reparaciones cargadas no ofrece cargar la primera', () => {
    renderPage();
    expect(screen.queryByRole('link', { name: 'Cargar la primera reparación' })).not.toBeInTheDocument();
  });

  it('resume los doce estados en seis etapas sin perder cantidades ni el total', () => {
    mocks.dashboard.data = distributedData;
    renderPage();

    const panel = screen.getByRole('region', { name: 'Reparaciones por estado' });
    expect(within(panel).getByRole('heading', { name: 'Reparaciones por estado' })).toBeVisible();
    const expectedPhases = [
      ['Ingreso', '1'], ['Diagnóstico', '2'], ['Aprobación', '7'],
      ['En trabajo', '18'], ['Listo', '17'], ['Cerradas', '33'],
    ];
    for (const [label, count] of expectedPhases) {
      const term = within(panel).getByRole('link', { name: label }).closest('dt')!;
      expect(within(term.parentElement!).getByText(count, { exact: true })).toBeVisible();
    }
    expect(within(panel).getByText('Total histórico')).toBeVisible();
    expect(within(panel).getByText('78', { exact: true })).toBeVisible();
    expect(within(panel).getAllByRole('link').map((l) => l.getAttribute('href'))).toEqual(
      ['INGRESO', 'DIAGNOSTICO', 'APROBACION', 'EN_TRABAJO', 'LISTO', 'CERRADAS'].map((etapa) => `/reparaciones?vista=board&etapa=${etapa}`),
    );
    expect(within(panel).getByRole('button', { name: 'Ver todos los estados' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('expande y contrae con teclado, conserva aria-controls y muestra el desglose exacto', async () => {
    mocks.dashboard.data = distributedData;
    const user = userEvent.setup();
    renderPage();

    const panel = screen.getByRole('region', { name: 'Reparaciones por estado' });
    const toggle = within(panel).getByRole('button', { name: 'Ver todos los estados' });
    const controls = toggle.getAttribute('aria-controls');
    expect(controls).toBeTruthy();
    toggle.focus();
    await user.keyboard('{Enter}');

    expect(within(panel).getByRole('button', { name: 'Ver menos' })).toHaveAttribute('aria-expanded', 'true');
    const details = document.getElementById(controls!);
    expect(details).toBeVisible();
    expect(within(details!).getAllByRole('link')).toHaveLength(12);
    for (const { key, label, count } of stateCounts) {
      const link = within(details!).getByRole('link', { name: stateLink(label, count) });
      expect(link).toHaveAttribute('href', `/reparaciones?vista=list&estado=${key}`);
      expect(within(link).getByText(String(count), { exact: true })).toBeVisible();
    }
    expect(within(panel).getByText('78', { exact: true })).toBeVisible();

    await user.keyboard(' ');
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('aria-controls', controls);
    expect(toggle).toHaveAccessibleName('Ver todos los estados');
    expect(document.getElementById(controls!)).not.toBeVisible();
  });

  it.each([
    { key: 'EN_PROCESO', label: 'En proceso', count: 1 },
    { key: 'ESPERANDO_ADICIONAL', label: 'Esperando adicional', count: 0 },
  ])('abre la lista filtrada por $key aunque el conteo sea $count', async ({ key, label, count }) => {
    const user = userEvent.setup();
    renderPage();
    const panel = screen.getByRole('region', { name: 'Reparaciones por estado' });
    await user.click(within(panel).getByRole('button', { name: 'Ver todos los estados' }));
    const link = within(panel).getByRole('link', { name: stateLink(label, count) });
    expect(within(link).getByText(String(count), { exact: true })).toBeVisible();
    await user.click(link);
    expect(screen.getByLabelText('Destino de reparaciones')).toHaveTextContent(`/reparaciones?vista=list&estado=${key}`);
  });

  it('con cero reparaciones conserva seis etapas en cero y un único vacío de ingresos', async () => {
    mocks.dashboard.data = { ...dashboardData, reparacionesPorEstado: {}, totalReparaciones: 0, equiposListos: 0, reparacionesEsteMes: 0, ultimasReparaciones: [] };
    const user = userEvent.setup();
    renderPage();
    const panel = screen.getByRole('region', { name: 'Reparaciones por estado' });
    for (const label of ['Ingreso', 'Diagnóstico', 'Aprobación', 'En trabajo', 'Listo', 'Cerradas']) {
      const term = within(panel).getByRole('link', { name: label }).closest('dt')!;
      expect(within(term.parentElement!).getByText('0', { exact: true })).toBeVisible();
    }
    expect(screen.getAllByText('Todavía no hay reparaciones')).toHaveLength(1);
    expect(within(panel).queryByText(/sin reparaciones|todavía no hay reparaciones/i)).not.toBeInTheDocument();
    const toggle = within(panel).getByRole('button', { name: 'Ver todos los estados' });
    await user.click(toggle);
    const links = within(document.getElementById(toggle.getAttribute('aria-controls')!)!).getAllByRole('link');
    expect(links).toHaveLength(12);
    for (const link of links) expect(within(link).getByText('0', { exact: true })).toBeVisible();
  });

  it('el panel en carga no inventa conteos ni permite desplegar estados', () => {
    mocks.dashboard.data = undefined;
    mocks.dashboard.isLoading = true;
    renderPage();

    const panel = screen.getByRole('region', { name: 'Reparaciones por estado' });
    expect(panel).toHaveAttribute('aria-busy', 'true');
    expect(within(panel).getByLabelText('Cargando reparaciones por estado')).toBeInTheDocument();
    expect(within(panel).queryByText(/^0$/)).not.toBeInTheDocument();
    expect(within(panel).queryByText('Total histórico')).not.toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: 'Ver todos los estados' })).not.toBeInTheDocument();
    expect(within(panel).queryAllByRole('link')).toHaveLength(0);
  });

  it.each([
    { scenario: 'sin respuesta', data: undefined, isError: false },
    { scenario: 'error con datos previos', data: distributedData, isError: true },
    { scenario: 'mapa de estados ausente', data: { ...dashboardData, reparacionesPorEstado: undefined }, isError: false },
    { scenario: 'total ausente', data: { ...dashboardData, totalReparaciones: undefined }, isError: false },
  ])('el panel distingue $scenario de un total cero y permite reintentar', ({ data, isError }) => {
    mocks.dashboard.data = data;
    mocks.dashboard.isError = isError;
    renderPage();

    const panel = screen.getByRole('region', { name: 'Reparaciones por estado' });
    expect(within(panel).getByText('No pudimos cargar la distribución por estado.')).toBeVisible();
    expect(within(panel).queryByText(/^0$|^78$/)).not.toBeInTheDocument();
    expect(within(panel).queryByText('Total histórico')).not.toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: 'Ver todos los estados' })).not.toBeInTheDocument();
    expect(within(panel).queryAllByRole('link')).toHaveLength(0);
    fireEvent.click(within(panel).getByRole('button', { name: 'Reintentar' }));
    expect(mocks.dashboard.refetch).toHaveBeenCalledOnce();
    expect(mocks.clientes.refetch).not.toHaveBeenCalled();
  });

  it('suma el stock bajo a "Para resolver" solo con inventario', () => {
    dashboardData.articulosStockBajo = 3;
    const { unmount } = renderPage();
    expect(screen.queryByRole('link', { name: /stock bajo/ })).not.toBeInTheDocument();
    unmount();

    mocks.funciones.inventario = true;
    renderPage();
    const panel = screen.getByRole('region', { name: 'Para resolver' });
    expect(within(panel).getByRole('link', { name: /3 artículos con stock bajo/ })).toHaveAttribute('href', '/inventario');
  });
});

describe('DashboardPage — dinero, taller y técnicos', () => {
  beforeEach(() => {
    mocks.dashboard.data = dashboardData;
    mocks.dashboard.isLoading = false;
    mocks.dashboard.isError = false;
    mocks.clientes.data = clientesData;
    mocks.clientes.isLoading = false;
    mocks.clientes.isError = false;
    mocks.identity.isLoading = false;
    mocks.funciones.inventario = false;
    dashboardData.limiteReparacionesMes = null;
    dashboardData.cupoUsadoMes = 1;
    dashboardData.dinero = dineroData;
    dashboardData.taller = tallerData;
    dashboardData.tecnicos = tecnicosData;
  });

  it('Caja (admin) muestra cada número con su período', () => {
    renderPage();

    const caja = screen.getByRole('region', { name: 'Caja' });
    const card = (label: string) => within(caja).getByText(label).closest('[data-kpi]')!;
    expect(card('Cobrado hoy')).toHaveTextContent(/15\.000/);
    expect(card('Cobrado hoy')).not.toHaveTextContent('Cobros de hoy');
    expect(card('Cobrado del mes')).toHaveTextContent(/480\.000/);
    expect(card('Pendiente de cobro')).toHaveTextContent(/92\.000/);
    expect(card('Pendiente de cobro')).toHaveTextContent('4 terminadas');
    expect(card('Ticket promedio')).toHaveTextContent(/38\.500/);
    expect(card('Ticket promedio')).toHaveTextContent('12 entregas este mes');
  });

  it('Caja usa singular y explica un ticket promedio sin entregas', () => {
    dashboardData.dinero = { ...dineroData, ordenesConSaldo: 1, ticketPromedioMes: null, entregadasMes: 0 };
    renderPage();

    const caja = screen.getByRole('region', { name: 'Caja' });
    expect(within(caja).getByText('1 terminada')).toBeVisible();
    const ticket = within(caja).getByText('Ticket promedio').closest('[data-kpi]')!;
    expect(ticket).toHaveTextContent('—');
    expect(ticket).toHaveTextContent('Sin entregas este mes');
  });

  it('un empleado no ve la sección Caja ni ninguna cifra de dinero en Inicio', () => {
    dashboardData.dinero = null;
    renderPage();

    expect(screen.queryByRole('region', { name: 'Caja' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Cobrado|Pendiente de cobro|Ticket promedio/)).not.toBeInTheDocument();
  });

  it('un empleado ve los ingresos recientes sin precio ni estado de pago', () => {
    dashboardData.dinero = null;
    dashboardData.ultimasReparaciones[0].estado = 'COMPLETADO';
    renderPage();

    const reciente = screen.getByRole('link', { name: 'Abrir reparación #7 — Samsung S24' });
    expect(within(reciente).getByText('Samsung S24')).toBeVisible();
    expect(within(reciente).queryByText(/\$/)).not.toBeInTheDocument();
    expect(within(reciente).queryByText(/Pendiente de cobro|Sin precio/)).not.toBeInTheDocument();
    expect(screen.queryByText('Total')).not.toBeInTheDocument();
  });

  it('Taller muestra cada número con su período', () => {
    renderPage();

    const taller = screen.getByRole('region', { name: 'Taller' });
    const fila = (label: string) => within(taller).getByText(label).closest('[data-kpi]')!;
    expect(fila('Tiempo promedio')).toHaveTextContent('6,5 días');
    expect(fila('Tiempo promedio')).toHaveTextContent('Últimos 90 días');
    expect(fila('Ingresadas')).toHaveTextContent('1');
    expect(fila('Ingresadas')).toHaveTextContent('Este mes');
    expect(fila('Clientes')).toHaveTextContent('1');
  });

  it('Taller explica un tiempo promedio sin datos', () => {
    dashboardData.taller = { ...tallerData, tiempoPromedioDias: null };
    renderPage();

    const tiempo = within(screen.getByRole('region', { name: 'Taller' })).getByText('Tiempo promedio').closest('[data-kpi]')!;
    expect(tiempo).toHaveTextContent('—');
    expect(tiempo).toHaveTextContent('Sin entregas en 90 días');
  });

  it('Taller muestra "Menos de 1 día" cuando las reparaciones se entregan en el día', () => {
    dashboardData.taller = { ...tallerData, tiempoPromedioDias: 0.4 };
    renderPage();

    const taller = screen.getByRole('region', { name: 'Taller' });
    const tiempo = within(taller).getByText('Tiempo promedio').closest('[data-kpi]')!;
    expect(tiempo).toHaveTextContent('Menos de 1 día');
    expect(tiempo).not.toHaveTextContent('0,4');
  });

  it('Técnicos lista nombre, activas y terminadas este mes', () => {
    renderPage();

    const tecnicos = screen.getByRole('region', { name: 'Técnicos' });
    expect(within(tecnicos).getByRole('columnheader', { name: 'Activas' })).toBeVisible();
    expect(within(tecnicos).getByRole('columnheader', { name: 'Terminadas este mes' })).toBeVisible();
    const marcos = within(tecnicos).getByRole('row', { name: /Marcos/ });
    expect(within(marcos).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Marcos', '5', '11']);
    const sin = within(tecnicos).getByRole('row', { name: /Sin asignar/ });
    expect(within(sin).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Sin asignar', '4', '0']);
  });

  it('oculta Técnicos si no hay ninguno', () => {
    dashboardData.tecnicos = [];
    renderPage();
    expect(screen.queryByRole('region', { name: 'Técnicos' })).not.toBeInTheDocument();
  });

  it('muestra el cupo del mes en el plan FREE con enlace a planes', () => {
    dashboardData.limiteReparacionesMes = 25;
    dashboardData.cupoUsadoMes = 18;
    renderPage();

    const taller = screen.getByRole('region', { name: 'Taller' });
    expect(within(taller).getByText('Este mes, 18 de 25 del plan')).toBeVisible();
    expect(within(taller).getByRole('link', { name: /Ver planes/ })).toHaveAttribute('href', '/planes');
  });

  it('oculta el cupo en prueba PRO o PRO (sin límite)', () => {
    dashboardData.limiteReparacionesMes = null;
    renderPage();
    expect(screen.queryByText(/del plan/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Ver planes/ })).not.toBeInTheDocument();
  });

  it('mientras carga no inventa Caja, Taller ni Técnicos', () => {
    mocks.dashboard.data = undefined;
    mocks.dashboard.isLoading = true;
    renderPage();

    expect(screen.queryByRole('region', { name: 'Caja' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Taller' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Técnicos' })).not.toBeInTheDocument();
  });

  it('aclara que los estados son el historial completo', () => {
    renderPage();
    const panel = screen.getByRole('region', { name: 'Reparaciones por estado' });
    expect(within(panel).getByText('Total histórico')).toBeVisible();
  });
});
