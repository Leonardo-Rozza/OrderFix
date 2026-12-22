import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server, API } from '../test/server';
import { authStore } from '../store/auth.store';
import { queryClient } from '../api/queryClient';
import { AccountExportPage } from './AccountExportPage';
import { installFakeGoogle, uninstallFakeGoogle } from '../test/fakeGoogleIdentity';

const mocks = vi.hoisted(() => ({ role: 'ADMIN', accesoTaller: 'OPERATIVE', tienePassword: undefined as boolean | undefined }));
vi.mock('../router/accountProfile', () => ({ useAccountProfile: () => ({
  accesoTaller: mocks.accesoTaller,
  usuario: { id: 1, role: mocks.role, username: 'Ana', email: 'ana@taller.test', emailVerificado: true, tienePassword: mocks.tienePassword },
  taller: { id: 1, nombre: 'Taller del Centro', telefono: null },
}) }));
vi.mock('../layouts/DashboardLayout', () => ({ DashboardLayout: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('../lib/sentry', () => ({ captureError: vi.fn() }));
const id = '10000000-0000-4000-8000-000000000001';
const status = { id, estado: 'READY', expiresAt: '2042-01-01T00:00:00Z', reused: false };
const password = 'clave-de-prueba';
const proof = 'a'.repeat(43);
const login = (suffix = 'firma') => authStore.getState().login(
  `header.${btoa(JSON.stringify({ sid: `session-${suffix}`, auth_time: 1, iat: 1, role: 'ROLE_ADMIN', exp: 4_000_000_000 }))}.${suffix}`, 'ana@taller.test',
);
const setup = () => render(<MemoryRouter><AccountExportPage /></MemoryRouter>);
const fillConfirmation = async () => {
  const dialog = await screen.findByRole('dialog');
  await userEvent.type(within(dialog).getByLabelText('Contraseña actual', { exact: false }), password);
  return within(dialog).getByRole('button', { name: /confirmar solicitud|confirmar descarga/i });
};

beforeEach(() => {
  vi.restoreAllMocks(); mocks.role = 'ADMIN'; mocks.accesoTaller = 'OPERATIVE'; mocks.tienePassword = undefined; login(); queryClient.clear();
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:export-test') });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  server.use(
    http.get(`${API}/exportaciones/actual`, () => HttpResponse.json({ habilitada: true, exportacion: null })),
    http.post(`${API}/cuenta/reauthenticaciones`, async ({ request }) => {
      const body = await request.json() as { proposito: string };
      return HttpResponse.json({ reauthToken: proof, proposito: body.proposito, expiresAt: status.expiresAt });
    }),
  );
});
afterEach(() => { vi.useRealTimers(); queryClient.clear(); });

describe('AccountExportPage', () => {
  it.each(['QUEUED', 'RUNNING', 'FAILED', 'EXPIRED', 'REVOKED', null])('acceso restringido y estado %s no ofrecen ZIP ni Excel nuevos', async (estado) => {
    mocks.accesoTaller = 'RESTRICTED';
    let writes = 0;
    server.use(
      http.get(`${API}/exportaciones/actual`, () => HttpResponse.json({ habilitada: true, exportacion: estado ? { ...status, estado } : null })),
      http.post(`${API}/exportaciones`, () => { writes++; return HttpResponse.json({}); }),
      http.post(`${API}/export/excel`, () => { writes++; return HttpResponse.json({}); }),
    );
    setup();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Consultar estado' })).toBeEnabled());
    expect(screen.getByText(/el cierre no amplía su vencimiento/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /Solicitar.*respaldo|Descargar reporte Excel|Descargar respaldo ZIP/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Solicitá uno nuevo|Podés solicitar otro archivo/)).not.toBeInTheDocument();
    expect(writes).toBe(0);
  });

  it('acceso restringido no permite descargar un READY que alcanzó su vencimiento', async () => {
    mocks.accesoTaller = 'RESTRICTED';
    server.use(http.get(`${API}/exportaciones/actual`, () => HttpResponse.json({
      habilitada: true, exportacion: { ...status, expiresAt: '2000-01-01T00:00:00Z' },
    })));
    setup();
    expect(await screen.findByText('El respaldo venció')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Descargar respaldo ZIP' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Solicitar/ })).not.toBeInTheDocument();
  });
  it('no monta ni consulta exportaciones para un empleado', async () => {
    mocks.role = 'USER'; let reads = 0;
    server.use(http.get(`${API}/exportaciones/actual`, () => { reads++; return HttpResponse.json({}); }));
    setup();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(reads).toBe(0);
  });
  describe('distribución', () => {
    it('usa todo el ancho de la página y pone los dos respaldos a la par', async () => {
      setup();
      const zip = await screen.findByRole('region', { name: 'Respaldo ZIP' });
      const excel = screen.getByRole('region', { name: 'Reporte Excel' });
      expect(zip.parentElement).toBe(excel.parentElement);
      expect(zip.parentElement).toHaveClass('grid', 'lg:grid-cols-2');
      expect(zip.parentElement!.parentElement!.className).not.toMatch(/max-w-/);
    });
    it('cada respaldo dice cuándo usarlo y qué incluye, sin antetítulos', async () => {
      setup();
      const zip = within(await screen.findByRole('region', { name: 'Respaldo ZIP' }));
      const excel = within(screen.getByRole('region', { name: 'Reporte Excel' }));
      expect(zip.getByText('Una copia completa de tus datos, en un Excel.')).toBeVisible();
      expect(excel.getByText('Para leer, filtrar o mandarle al contador.')).toBeVisible();
      for (const card of [zip, excel]) expect(card.getAllByRole('listitem').length).toBeGreaterThanOrEqual(3);
      expect(screen.queryByText(/· ZIP|· Excel/)).not.toBeInTheDocument();
    });
  });
  it('mientras se prepara consulta cada 5 segundos y dice que la página se actualiza sola', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let polls = 0;
    server.use(
      http.get(`${API}/exportaciones/actual`, () => HttpResponse.json({ habilitada: true, exportacion: { ...status, estado: 'QUEUED' } })),
      http.get(`${API}/exportaciones/${id}`, () => HttpResponse.json({ ...status, estado: ++polls < 2 ? 'RUNNING' : 'READY' })),
    );
    setup();
    expect(await screen.findByText(/preparando.*se actualiza sola/i, { selector: 'p' })).toBeVisible();
    await act(async () => { await vi.advanceTimersByTimeAsync(3_000); });
    expect(polls).toBe(0);
    await act(async () => { await vi.advanceTimersByTimeAsync(2_500); });
    await waitFor(() => expect(polls).toBe(1));
    expect(await screen.findByText('Preparando tu respaldo')).toBeVisible();
    await act(async () => { await vi.advanceTimersByTimeAsync(5_500); });
    expect(await screen.findByText('Tu respaldo está listo')).toBeVisible();
    expect(polls).toBe(2);
  });
  it('ZIP apagado conserva Excel protegido y no ofrece solicitar ZIP', async () => {
    server.use(http.get(`${API}/exportaciones/actual`, () => HttpResponse.json({ habilitada: false, exportacion: null })));
    setup();
    expect(await screen.findByText(/respaldos ZIP todavía no está habilitada/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Solicitar respaldo ZIP' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Descargar reporte Excel' })).toBeEnabled();
  });
  it('sólo confirma un request, limpia contraseña y no introduce secretos en caches o storage', async () => {
    let calls = 0; let finish!: () => void;
    const pending = new Promise<void>((resolve) => { finish = resolve; });
    server.use(http.post(`${API}/exportaciones`, async ({ request }) => {
      expect(request.headers.get('x-reauth-token')).toBe(proof);
      expect(request.headers.get('idempotency-key')).toMatch(/^[a-f0-9-]{36}$/);
      expect(new URL(request.url).search).toBe(''); calls++;
      await pending;
      return HttpResponse.json({ ...status, estado: 'QUEUED' }, { status: 202 });
    }));
    setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Solicitar respaldo ZIP' }));
    const button = await fillConfirmation();
    fireEvent.click(button); fireEvent.click(button);
    try {
      await waitFor(() => expect(calls).toBe(1));
      expect(screen.getByLabelText('Contraseña actual', { exact: false })).toHaveValue('');
      expect(button).toBeDisabled();
      expect(JSON.stringify(queryClient.getMutationCache().getAll())).not.toContain(password);
      expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
      expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
      expect(JSON.stringify(localStorage)).not.toContain(password);
      expect(JSON.stringify(localStorage)).not.toContain(proof);
      expect(JSON.stringify(sessionStorage)).not.toContain(proof);
      finish();
      expect(await screen.findByText('Solicitud recibida')).toBeVisible();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    } finally { finish(); }
  });
  it.each(['OPERATIVE', 'RESTRICTED'])('%s recupera READY y exige una nueva contraseña y proof en cada descarga', async (accesoTaller) => {
    mocks.accesoTaller = accesoTaller;
    server.use(http.get(`${API}/exportaciones/actual`, () => HttpResponse.json({ habilitada: true, exportacion: status })));
    let grants = 0, downloads = 0;
    const tokens = ['b'.repeat(43), 'c'.repeat(43)];
    server.use(
      http.post(`${API}/cuenta/reauthenticaciones`, async ({ request }) => {
        expect(await request.json()).toEqual({ passwordActual: password, proposito: 'DESCARGAR_EXPORTACION' });
        return HttpResponse.json({ reauthToken: tokens[grants++], proposito: 'DESCARGAR_EXPORTACION', expiresAt: status.expiresAt });
      }),
      http.post(`${API}/exportaciones/${id}/archivo`, ({ request }) => {
        expect(request.headers.get('x-reauth-token')).toBe(tokens[downloads++]);
        return new HttpResponse('PK sintético', { headers: { 'content-type': 'application/zip', 'content-disposition': 'attachment; filename="taller.zip"' } });
      }),
    );
    setup();
    for (let index = 0; index < 2; index++) {
      await userEvent.click(await screen.findByRole('button', { name: 'Descargar respaldo ZIP' }));
      expect(screen.getByLabelText('Contraseña actual', { exact: false })).toHaveValue('');
      await userEvent.click(await fillConfirmation());
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    }
    expect(grants).toBe(2); expect(downloads).toBe(2);
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
    expect(document.querySelector('a[download]')).toBeNull();
  });
  describe('reporte Excel por período', () => {
    const xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    // jsdom's Blob has no text(); browsers do, and safeError relies on it to read the error code.
    beforeEach(() => {
      if (typeof Blob.prototype.text !== 'function') Object.defineProperty(Blob.prototype, 'text', { configurable: true, value() {
        return new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error);
          reader.readAsText(this as Blob);
        });
      } });
    });
    const downloadExcel = async () => {
      await userEvent.click(await screen.findByRole('button', { name: 'Descargar reporte Excel' }));
      await userEvent.click(await fillConfirmation());
    };
    it('ofrece los tres períodos, con Este mes elegido, y explica qué contiene el reporte', async () => {
      setup();
      const group = await screen.findByRole('radiogroup', { name: 'Período del reporte' });
      const options = within(group).getAllByRole('radio');
      expect(options.map((option) => option.closest('label')?.textContent)).toEqual([
        expect.stringMatching(/^Este mes \([a-záéíóú]+ \d{4}\)$/), expect.stringMatching(/^Mes anterior \([a-záéíóú]+ \d{4}\)$/), 'Todo el historial']);
      expect(options[0]).toBeChecked();
      expect(screen.getByText(/lista completa de clientes/)).toBeVisible();
      expect(screen.getByText(/canceladas o abandonadas aparecen, pero no se suman/)).toBeVisible();
    });
    it('descarga el período por defecto', async () => {
      let search = '';
      server.use(http.post(`${API}/export/excel`, ({ request }) => {
        search = new URL(request.url).search;
        return new HttpResponse('PK', { headers: { 'content-type': xlsx, 'content-disposition': 'attachment; filename="ordenfix-export-2026-12.xlsx"' } });
      }));
      setup(); await downloadExcel();
      await waitFor(() => expect(search).toBe('?periodo=MES_ACTUAL'));
      expect(await screen.findByText('Archivo listo. Revisá las descargas de tu navegador.')).toBeVisible();
    });
    it('lo elegido al abrir la confirmación es lo que se descarga y el título lo dice', async () => {
      let search = '';
      server.use(http.post(`${API}/export/excel`, ({ request }) => {
        search = new URL(request.url).search;
        return new HttpResponse('PK', { headers: { 'content-type': xlsx } });
      }));
      setup();
      await userEvent.click(await screen.findByRole('radio', { name: 'Todo el historial' }));
      await userEvent.click(screen.getByRole('button', { name: 'Descargar reporte Excel' }));
      expect(await screen.findByRole('dialog', { name: /Descargar reporte Excel · todo el historial/ })).toBeVisible();
      await userEvent.click(await fillConfirmation());
      await waitFor(() => expect(search).toBe('?periodo=TODO'));
    });
    it('el ZIP no lleva período', async () => {
      let search: string | null = null;
      server.use(
        http.get(`${API}/exportaciones/actual`, () => HttpResponse.json({ habilitada: true, exportacion: status })),
        http.post(`${API}/exportaciones/${id}/archivo`, ({ request }) => {
          search = new URL(request.url).search;
          return new HttpResponse('PK', { headers: { 'content-type': 'application/zip' } });
        }));
      setup();
      await userEvent.click(await screen.findByRole('button', { name: 'Descargar respaldo ZIP' }));
      await userEvent.click(await fillConfirmation());
      await waitFor(() => expect(search).toBe(''));
    });
    it.each([
      [400, 'SOLICITUD_INVALIDA', /El período elegido no es válido/],
      [403, 'EXPORTACION_NO_PERMITIDA', /Solo el titular del taller con el email verificado puede exportar/],
      [423, 'CUENTA_EN_CIERRE', /El taller está en proceso de cierre/],
    ])('muestra un mensaje claro para %s %s', async (status, code, text) => {
      server.use(http.post(`${API}/export/excel`, () => HttpResponse.json({ code }, { status })));
      setup(); await downloadExcel();
      expect(await screen.findByRole('alert')).toHaveTextContent(text);
    });
  });
  it('la contraseña incorrecta queda inline, se borra y no cierra la sesión', async () => {
    server.use(http.post(`${API}/cuenta/reauthenticaciones`, () => HttpResponse.json({
      code: 'PASSWORD_ACTUAL_INVALIDA', message: 'Detalle no presentado',
    }, { status: 400 })));
    setup(); await screen.findByRole('button', { name: 'Solicitar respaldo ZIP' });
    await userEvent.click(screen.getByRole('button', { name: 'Descargar reporte Excel' }));
    await userEvent.click(await fillConfirmation());
    expect(await screen.findByText(/La contraseña actual no es correcta/)).toBeVisible();
    expect(screen.getByLabelText('Contraseña actual', { exact: false })).toHaveValue('');
    expect(authStore.getState().isAuthenticated).toBe(true);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
  it('no habilita solicitudes tras resultado incierto hasta consultar; reintenta con la misma key', async () => {
    const keys: string[] = []; let requests = 0;
    server.use(http.post(`${API}/exportaciones`, ({ request }) => {
      keys.push(request.headers.get('idempotency-key')!);
      return ++requests === 1 ? HttpResponse.error() : HttpResponse.json({ ...status, estado: 'QUEUED' }, { status: 202 });
    }));
    setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Solicitar respaldo ZIP' }));
    await userEvent.click(await fillConfirmation());
    expect(await screen.findByText(/No pudimos confirmar la solicitud/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Solicitar respaldo ZIP' })).not.toBeInTheDocument();
    expect(requests).toBe(1);
    await userEvent.click(screen.getByRole('button', { name: 'Consultar estado' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Solicitar respaldo ZIP' }));
    await userEvent.click(await fillConfirmation());
    expect(await screen.findByText('Solicitud recibida')).toBeVisible();
    expect(keys[0]).toBe(keys[1]);
  });
  it('una lectura de otro trabajo anterior no cambia la clave de una solicitud incierta', async () => {
    const keys: string[] = []; let requests = 0, reads = 0;
    server.use(
      http.get(`${API}/exportaciones/actual`, () => HttpResponse.json({ habilitada: true,
        exportacion: ++reads === 1 ? null : { ...status, id: '20000000-0000-4000-8000-000000000002', estado: 'FAILED' },
      })),
      http.post(`${API}/exportaciones`, ({ request }) => {
        keys.push(request.headers.get('idempotency-key')!);
        return ++requests === 1 ? HttpResponse.error() : HttpResponse.json({ ...status, estado: 'QUEUED' }, { status: 202 });
      }),
    );
    setup();
    await userEvent.click(await screen.findByRole('button', { name: 'Solicitar respaldo ZIP' }));
    await userEvent.click(await fillConfirmation());
    await screen.findByText(/No pudimos confirmar la solicitud/);
    await userEvent.click(screen.getByRole('button', { name: 'Consultar estado' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Solicitar nuevo respaldo ZIP' }));
    await userEvent.click(await fillConfirmation());
    expect(await screen.findByText('Solicitud recibida')).toBeVisible();
    expect(keys[0]).toBe(keys[1]);
  });
  it('un 403 con perfil vigente explica los requisitos y conserva la sesión sin consultar suscripción', async () => {
    let profiles = 0;
    server.use(
      http.get(`${API}/exportaciones/actual`, () => HttpResponse.json({ code: 'EXPORTACION_NO_PERMITIDA' }, { status: 403 })),
      http.get(`${API}/perfil`, () => { profiles++; return HttpResponse.json({}); }),
    );
    setup();
    expect(await screen.findByText(/Solo el titular del taller con el email verificado puede exportar/)).toBeVisible();
    expect(authStore.getState().isAuthenticated).toBe(true);
    expect(screen.getByRole('button', { name: 'Descargar reporte Excel' })).toBeDisabled();
    expect(profiles).toBe(1);
  });

  it('respeta Retry-After sin reintentar automáticamente', async () => {
    let calls = 0;
    server.use(http.post(`${API}/cuenta/reauthenticaciones`, () => {
      calls++; return HttpResponse.json({ code: 'EXPORTACION_LIMITE' }, { status: 429, headers: { 'retry-after': '45' } });
    }));
    setup(); await screen.findByRole('button', { name: 'Solicitar respaldo ZIP' });
    await userEvent.click(screen.getByRole('button', { name: 'Descargar reporte Excel' }));
    await userEvent.click(await fillConfirmation());
    expect(await screen.findByText(/Por ahora no podemos iniciar otra operación/)).toBeVisible();
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: /Reintentá en \d+ s/ })).toBeDisabled();
    expect(calls).toBe(1);
  });
  it('un reporte demasiado grande dice qué hacer, sin pedir que espere', async () => {
    server.use(http.post(`${API}/export/excel`, () => HttpResponse.json({ code: 'EXPORTACION_DEMASIADO_GRANDE' }, { status: 422 })));
    setup(); await screen.findByRole('button', { name: 'Solicitar respaldo ZIP' });
    await userEvent.click(screen.getByRole('button', { name: 'Descargar reporte Excel' }));
    await userEvent.click(await fillConfirmation());
    expect(await screen.findByText(/más datos de los que entran en un Excel. Elegí un período más corto o descargá el respaldo ZIP/)).toBeVisible();
    expect(screen.queryByText(/Esperá/)).not.toBeInTheDocument();
  });
  describe('motivo visible de las descargas bloqueadas', () => {
    it('un 403 dice por qué el reporte Excel no se puede descargar', async () => {
      server.use(http.get(`${API}/exportaciones/actual`, () => HttpResponse.json({ code: 'EXPORTACION_NO_PERMITIDA' }, { status: 403 })));
      setup();
      const reason = await screen.findByText(/El reporte Excel no está disponible: solo el titular del taller con el email verificado/);
      expect(reason).toBeVisible();
      expect(screen.getByRole('button', { name: 'Descargar reporte Excel' })).toHaveAccessibleDescription(reason.textContent!);
    });
    it('tras un límite de intentos muestra cuántos segundos esperar', async () => {
      server.use(http.post(`${API}/cuenta/reauthenticaciones`, () =>
        HttpResponse.json({ code: 'EXPORTACION_LIMITE' }, { status: 429, headers: { 'retry-after': '45' } })));
      setup(); await screen.findByRole('button', { name: 'Solicitar respaldo ZIP' });
      await userEvent.click(screen.getByRole('button', { name: 'Descargar reporte Excel' }));
      await userEvent.click(await fillConfirmation());
      await screen.findByText(/Por ahora no podemos iniciar otra operación/);
      await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Volver' }));
      expect(screen.getByRole('button', { name: 'Descargar reporte Excel' })).toBeDisabled();
      expect(screen.getByText(/Esperá \d+ s para volver a intentar/)).toBeVisible();
    });
    it('mientras se procesa un pedido avisa que hay que esperar', async () => {
      let release!: () => void;
      server.use(http.post(`${API}/cuenta/reauthenticaciones`, async () => {
        await new Promise<void>((resolve) => { release = resolve; });
        return HttpResponse.json({ code: 'PASSWORD_ACTUAL_INVALIDA' }, { status: 400 });
      }));
      setup(); await screen.findByRole('button', { name: 'Solicitar respaldo ZIP' });
      expect(screen.queryByText(/Procesando tu pedido/)).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Descargar reporte Excel' }));
      await userEvent.click(await fillConfirmation());
      expect(await screen.findByText(/Procesando tu pedido. Esperá a que termine/)).toBeVisible();
      release();
      await waitFor(() => expect(screen.queryByText(/Procesando tu pedido/)).not.toBeInTheDocument());
    });
  });
  it.each(['EXPIRED', 'FAILED', 'REVOKED'])('estado $s permite solicitar otro y no descargar', async (estado) => {
    server.use(http.get(`${API}/exportaciones/actual`, () => HttpResponse.json({ habilitada: true, exportacion: { ...status, estado } })));
    setup();
    expect(await screen.findByRole('button', { name: 'Solicitar nuevo respaldo ZIP' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Descargar respaldo ZIP' })).not.toBeInTheDocument();
  });
  it('una respuesta de descarga posterior al cambio de sesión no crea un archivo', async () => {
    let reached!: () => void; let finish!: () => void;
    const received = new Promise<void>((resolve) => { reached = resolve; });
    const response = new Promise<void>((resolve) => { finish = resolve; });
    server.use(http.post(`${API}/export/excel`, async () => {
      reached(); await response; return new HttpResponse('PK', { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' } });
    }));
    setup(); await screen.findByRole('button', { name: 'Solicitar respaldo ZIP' });
    await userEvent.click(screen.getByRole('button', { name: 'Descargar reporte Excel' }));
    await userEvent.click(await fillConfirmation());
    await received;
    await act(async () => { login('sesion-nueva'); finish(); await response; });
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});

describe('AccountExportPage — cuenta que entra con Google', () => {
  beforeEach(() => { installFakeGoogle(); mocks.tienePassword = false; });
  afterEach(uninstallFakeGoogle);

  it('confirma la solicitud con Google: sin campo de contraseña y con credencialGoogle en el body', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(
      http.post(`${API}/cuenta/reauthenticaciones`, async ({ request }) => {
        const body = await request.json() as Record<string, unknown>;
        bodies.push(body);
        return HttpResponse.json({ reauthToken: proof, proposito: body.proposito, expiresAt: status.expiresAt });
      }),
      http.post(`${API}/exportaciones`, () => HttpResponse.json({ ...status, estado: 'QUEUED' }, { status: 202 })),
    );
    setup();
    await userEvent.click(await screen.findByRole('button', { name: /Solicitar.*respaldo/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText('Contraseña actual', { exact: false })).not.toBeInTheDocument();
    const confirm = within(dialog).getByRole('button', { name: 'Confirmar solicitud' });
    expect(confirm).toBeDisabled();
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Confirmar con Google' }));
    await waitFor(() => expect(confirm).toBeEnabled());
    await userEvent.click(confirm);
    await waitFor(() => expect(bodies).toEqual([{ credencialGoogle: 'token-google-1', proposito: 'EXPORTAR' }]));
  });
});
