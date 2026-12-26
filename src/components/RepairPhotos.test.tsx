import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RepairPhotos } from './RepairPhotos';
import { formatDateTime } from '../utils/format';
import { clearPhotoQueue } from '../lib/photoQueue';
import { authStore } from '../store/auth.store';
import {
  deletePrivatePhoto, getPhotoRequirements, getPrivatePhoto, listPrivatePhotos, preparePhotoAttempt, uploadPhotoAttempt,
  PhotoIntentTerminalError, type PhotoAttempt, type PrivatePhoto,
} from '../api/repairPhotos';
import { decodePhoto, encodeJpeg } from '../utils/photoCanvas';

vi.mock('../api/repairPhotos', async (original) => ({
  ...await original<typeof import('../api/repairPhotos')>(),
  deletePrivatePhoto: vi.fn(), getPrivatePhoto: vi.fn(), listPrivatePhotos: vi.fn(),
  getPhotoRequirements: vi.fn(), preparePhotoAttempt: vi.fn(), uploadPhotoAttempt: vi.fn(),
}));
vi.mock('../utils/photoCanvas', () => ({ decodePhoto: vi.fn(), encodeJpeg: vi.fn() }));

const id = '00000000-0000-4000-8000-000000000001';
const photo: PrivatePhoto = { id, momento: 'INGRESO', mimeType: 'image/jpeg', bytes: 3, sha256: 'a'.repeat(64), createdAt: '2026-09-09T12:00:00Z' };
const second: PrivatePhoto = { ...photo, id: '00000000-0000-4000-8000-000000000002', createdAt: '2026-09-10T12:00:00Z' };
const delivered: PrivatePhoto = { ...photo, id: '00000000-0000-4000-8000-000000000003', momento: 'POST_REPARACION' };
/** The same session (`sid`) with a different token string, as a renewal leaves it. */
const sessionToken = (sid: string, iat: number) => `e30.${btoa(JSON.stringify({ sid, auth_time: 1, iat, exp: 4_000_000_000 }))}.firma`;

const llego = () => screen.getByRole('region', { name: 'Cómo llegó' });
const entrego = () => screen.getByRole('region', { name: 'Cómo se entregó' });
const thumb = (name: RegExp) => screen.findByRole('button', { name });
const primera = /Ver foto 1 de cómo llegó/;
const viewer = () => screen.getByRole('dialog', { name: /Cómo llegó/ });

beforeEach(() => {
  vi.resetAllMocks();
  URL.createObjectURL = vi.fn(() => 'blob:private-photo');
  URL.revokeObjectURL = vi.fn();
  vi.mocked(listPrivatePhotos).mockResolvedValue([photo]);
  vi.mocked(getPrivatePhoto).mockResolvedValue(new Blob(['abc'], { type: 'image/jpeg' }));
  vi.mocked(decodePhoto).mockResolvedValue({ width: 10, height: 10, source: {} as CanvasImageSource, close: () => undefined });
  vi.mocked(encodeJpeg).mockResolvedValue(new Blob(['jpeg'], { type: 'image/jpeg' }));
  vi.mocked(getPhotoRequirements).mockResolvedValue({
    atestacionTexto: 'Confirmo que el cliente autorizó registrar fotos de su equipo.',
    limites: { maxBytes: 8_000_000, mimeTypes: ['image/jpeg', 'image/png'], maxFotos: 100 },
  });
});
afterEach(() => { act(() => clearPhotoQueue()); vi.unstubAllGlobals(); });

const section = (repairId = 9) => <RepairPhotos repairId={repairId} estado="EN_PROCESO" editable />;

describe('RepairPhotos — sección', () => {
  it('carga la lista sola, separa llegada y entrega, y lee cada miniatura sin URL de proveedor', async () => {
    const { container, unmount } = render(section());
    expect(screen.getByRole('heading', { name: 'Fotos del equipo' })).toBeVisible();
    expect(screen.getByText('Solo las ve tu taller.')).toBeVisible();
    await thumb(primera);
    await waitFor(() => expect(within(llego()).getByRole('presentation')).toHaveAttribute('src', 'blob:private-photo'));
    expect(within(entrego()).getByText('Todavía no hay fotos de cómo se entregó.')).toBeVisible();
    expect(getPrivatePhoto).toHaveBeenCalledWith(9, id, expect.any(AbortSignal));
    expect(container.querySelector('a[href]')).toBeNull();
    expect(localStorage.length).toBe(0);
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:private-photo');
    expect(vi.mocked(getPrivatePhoto).mock.calls[0][2].aborted).toBe(true);
  });

  it('con IntersectionObserver sólo pide los bytes cuando la miniatura se acerca a la pantalla', async () => {
    let intersect: (entries: { isIntersecting: boolean }[]) => void = () => undefined;
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: typeof intersect) { intersect = callback; }
      observe() {} disconnect() {}
    });
    render(section());
    await thumb(primera);
    expect(getPrivatePhoto).not.toHaveBeenCalled();
    act(() => intersect([{ isIntersecting: true }]));
    expect(getPrivatePhoto).toHaveBeenCalledOnce();
  });

  it('un fallo de la lista nunca se muestra como vacío y se puede reintentar', async () => {
    const user = userEvent.setup();
    vi.mocked(listPrivatePhotos).mockRejectedValueOnce(new Error('503'));
    render(section());
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar las fotos.');
    expect(screen.queryByText(/Todavía no hay fotos/)).not.toBeInTheDocument();
    expect(getPrivatePhoto).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    await thumb(primera);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('el visor reutiliza los bytes, recorre sólo su grupo con botones y flechas, y muestra momento y fecha', async () => {
    const user = userEvent.setup();
    vi.mocked(listPrivatePhotos).mockResolvedValue([photo, delivered, second]);
    render(section());
    await user.click(await thumb(primera));
    expect(within(viewer()).getByAltText('Foto de cómo llegó')).toHaveAttribute('src', 'blob:private-photo');
    expect(viewer()).toHaveAccessibleName('Cómo llegó · foto 1 de 2');
    expect(within(viewer()).getByText(`Guardada el ${formatDateTime(photo.createdAt)}`)).toBeVisible();
    await user.click(within(viewer()).getByRole('button', { name: 'Siguiente' }));
    expect(viewer()).toHaveAccessibleName('Cómo llegó · foto 2 de 2');
    await user.keyboard('{ArrowRight}');
    expect(viewer()).toHaveAccessibleName('Cómo llegó · foto 1 de 2');
    await user.keyboard('{ArrowLeft}');
    expect(viewer()).toHaveAccessibleName('Cómo llegó · foto 2 de 2');
    await user.click(within(viewer()).getByRole('button', { name: 'Anterior' }));
    expect(getPrivatePhoto).toHaveBeenCalledTimes(3);
  });

  it('si una foto no se pudo leer, el visor lo dice y permite reintentar', async () => {
    const user = userEvent.setup();
    vi.mocked(getPrivatePhoto).mockRejectedValueOnce(new Error('red'));
    render(section());
    await user.click(await thumb(primera));
    expect(await within(viewer()).findByRole('alert')).toHaveTextContent('No pudimos leer esta foto.');
    await user.click(within(viewer()).getByRole('button', { name: 'Reintentar lectura' }));
    expect(await within(viewer()).findByAltText('Foto de cómo llegó')).toBeVisible();
  });

  it('el borrado fallido mantiene la foto y sólo la retira después de la confirmación remota', async () => {
    const user = userEvent.setup();
    vi.mocked(deletePrivatePhoto).mockRejectedValueOnce(new Error('provider')).mockResolvedValueOnce(undefined);
    render(section());
    await user.click(await thumb(primera));
    await user.click(within(viewer()).getByRole('button', { name: 'Eliminar foto' }));
    expect(deletePrivatePhoto).not.toHaveBeenCalled();
    await user.click(within(viewer()).getByRole('button', { name: 'Sí, eliminar foto' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se confirmó el borrado');
    expect(within(viewer()).getByAltText('Foto de cómo llegó')).toBeVisible();
    await user.click(within(viewer()).getByRole('button', { name: 'Sí, eliminar foto' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: primera })).not.toBeInTheDocument();
    expect(vi.mocked(deletePrivatePhoto).mock.calls.map(([repairId, photoId]) => [repairId, photoId])).toEqual([[9, id], [9, id]]);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:private-photo');
  });

  it.each(['sesión', 'reparación'] as const)('un cambio de %s destruye fotos y visor', async (change) => {
    const user = userEvent.setup();
    const { rerender } = render(section());
    await user.click(await thumb(primera));
    vi.mocked(listPrivatePhotos).mockReturnValue(new Promise(() => undefined));
    if (change === 'reparación') rerender(section(10));
    else act(() => authStore.setState({ token: 'different-session' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: primera })).not.toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:private-photo');
    expect(vi.mocked(getPrivatePhoto).mock.calls[0][2].aborted).toBe(true);
    expect(getPrivatePhoto).toHaveBeenCalledTimes(1);
    if (change === 'sesión') act(() => authStore.setState({ token: null }));
  });

  it('renovar el token de la misma sesión no cierra el visor ni vuelve a descargar', async () => {
    const user = userEvent.setup();
    authStore.setState({ token: sessionToken('s1', 1) });
    render(section());
    await user.click(await thumb(primera));
    act(() => authStore.setState({ token: sessionToken('s1', 2) }));
    expect(within(viewer()).getByAltText('Foto de cómo llegó')).toBeVisible();
    expect(vi.mocked(getPrivatePhoto).mock.calls[0][2].aborted).toBe(false);
    expect(listPrivatePhotos).toHaveBeenCalledTimes(1);
    act(() => authStore.setState({ token: null }));
  });

  it('entregada: las fotos de llegada no cambian y las de entrega sí', async () => {
    const user = userEvent.setup();
    render(<RepairPhotos repairId={9} estado="ENTREGADO" editable={false} />);
    const motivo = /ya se entregó: las fotos de cómo llegó quedan como están/;
    expect(within(llego()).getByText(motivo)).toBeVisible();
    expect(within(llego()).queryByRole('button', { name: 'Agregar fotos' })).not.toBeInTheDocument();
    expect(within(entrego()).getByRole('button', { name: 'Agregar fotos' })).toBeEnabled();
    await user.click(await thumb(primera));
    const eliminar = within(viewer()).getByRole('button', { name: 'Eliminar foto' });
    expect(eliminar).toHaveAttribute('aria-disabled', 'true');
    expect(eliminar).toHaveAccessibleDescription(expect.stringMatching(motivo));
    expect(within(viewer()).getByText(motivo)).toBeVisible();
    await user.click(eliminar);
    expect(screen.queryByRole('button', { name: 'Sí, eliminar foto' })).not.toBeInTheDocument();
    expect(deletePrivatePhoto).not.toHaveBeenCalled();
  });

  it.each(['CANCELADO', 'ABANDONADO'] as const)('%s: sólo lectura, explicado en cada grupo', (estado) => {
    render(<RepairPhotos repairId={9} estado={estado} editable={false} />);
    expect(screen.getAllByText(/está cerrada: las fotos se pueden ver, pero no agregar ni eliminar/)).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Agregar fotos' })).not.toBeInTheDocument();
  });

  it('en pantalla táctil ofrece sacar la foto o elegirla de la galería', () => {
    vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
      matches: query === '(pointer: coarse)', addEventListener: vi.fn(), removeEventListener: vi.fn(),
    })));
    render(section());
    expect(within(llego()).getByRole('button', { name: 'Sacar foto' })).toBeVisible();
    expect(within(llego()).getByRole('button', { name: 'Elegir de la galería' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Agregar fotos' })).not.toBeInTheDocument();
    expect(llego().querySelector('input[capture="environment"]')).not.toBeNull();
    expect(llego().querySelector('input[multiple]')).not.toBeNull();
  });

  const elegir = async (user: ReturnType<typeof userEvent.setup>, group = llego) => {
    fireEvent.change(group().querySelector('input[multiple]')!, { target: { files: [new File(['a'], 'a.jpg', { type: 'image/jpeg' })] } });
    await screen.findByAltText('Foto local 1');
    await user.click(await screen.findByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Confirmar y guardar fotos' }));
  };

  it('al confirmar, el diálogo se cierra y la foto se ve enseguida; cuando se guarda se puede abrir sin bajarla de nuevo', async () => {
    const user = userEvent.setup();
    let finish: (value: PrivatePhoto) => void = () => undefined;
    vi.mocked(preparePhotoAttempt).mockResolvedValue({ key: 'k' } as PhotoAttempt);
    vi.mocked(uploadPhotoAttempt).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    render(section());
    await thumb(primera);
    await elegir(user, entrego);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(entrego()).getByAltText('Foto de cómo se entregó, guardándose')).toBeVisible();
    expect(within(entrego()).queryByText(/Todavía no hay fotos/)).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Podés seguir trabajando; no cierres OrdenFix hasta que terminen.');
    expect(vi.mocked(preparePhotoAttempt).mock.calls[0][0].momento).toBe('POST_REPARACION');

    await act(async () => finish(delivered));
    await user.click(await thumb(/Ver foto 1 de cómo se entregó/));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(await screen.findByAltText('Foto de cómo se entregó')).toBeVisible();
    expect(vi.mocked(getPrivatePhoto).mock.calls.map((call) => call[1])).toEqual([id]);
  });

  it('las fotos elegidas no se descartan sin preguntar', async () => {
    const user = userEvent.setup();
    render(section());
    fireEvent.change(llego().querySelector('input[multiple]')!, { target: { files: [new File(['a'], 'a.jpg', { type: 'image/jpeg' })] } });
    await screen.findByAltText('Foto local 1');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(screen.getByRole('button', { name: 'Descartar fotos' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(uploadPhotoAttempt).not.toHaveBeenCalled();
  });

  it('una foto que no se pudo guardar queda a la vista, se reintenta y solo se descarta confirmando', async () => {
    const user = userEvent.setup();
    vi.mocked(listPrivatePhotos).mockResolvedValue([]);
    vi.mocked(preparePhotoAttempt).mockResolvedValue({ key: 'k' } as PhotoAttempt);
    vi.mocked(uploadPhotoAttempt).mockRejectedValue(new PhotoIntentTerminalError());
    render(section());
    await elegir(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('No se guardó 1 foto.');
    expect(screen.getByAltText('Foto de cómo llegó, sin guardar')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(uploadPhotoAttempt).toHaveBeenCalledTimes(2));
    await user.click(await screen.findByRole('button', { name: 'Descartar' }));
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }));
    expect(screen.getByAltText('Foto de cómo llegó, sin guardar')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Descartar' }));
    await user.click(screen.getByRole('button', { name: 'Descartar fotos' }));
    expect(screen.queryByAltText('Foto de cómo llegó, sin guardar')).not.toBeInTheDocument();
    expect(within(llego()).getByText('Todavía no hay fotos de cómo llegó.')).toBeVisible();
  });
});
