import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GoogleSignInButton } from './GoogleSignInButton';
import { resetGoogleAuthAvailabilityForTests, markGoogleAuthDisabledByApi } from './availability';
import * as identity from './googleIdentity';

vi.mock('./googleIdentity', async (original) => ({
  ...await original<typeof import('./googleIdentity')>(),
  loadGoogleIdentity: vi.fn(),
  requestGoogleAccessToken: vi.fn(),
}));
const load = vi.mocked(identity.loadGoogleIdentity);
const request = vi.mocked(identity.requestGoogleAccessToken);
const api = { initTokenClient: vi.fn() };

beforeEach(() => {
  load.mockReset().mockResolvedValue(api);
  request.mockReset();
  resetGoogleAuthAvailabilityForTests();
  vi.unstubAllEnvs();
});

const ready = async (name = 'Continuar con Google') => screen.findByRole('button', { name });

describe('GoogleSignInButton', () => {
  it('preloads Google on mount and stays disabled, saying so, until it is there', async () => {
    let resolve: (value: typeof api) => void = () => undefined;
    load.mockReturnValue(new Promise((done) => { resolve = done; }));
    render(<GoogleSignInButton variant="auth" onCredential={vi.fn()} />);
    expect(load).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Cargando Google…' })).toBeDisabled();
    await act(async () => resolve(api));
    expect(await ready()).toBeEnabled();
  });

  it('opens the popup synchronously on click and forwards the access token', async () => {
    const onCredential = vi.fn();
    request.mockImplementation((_api, handlers) => handlers.onToken('ya29.tok'));
    render(<GoogleSignInButton variant="auth" onCredential={onCredential} />);
    await userEvent.click(await ready());
    expect(request).toHaveBeenCalledWith(api, expect.any(Object));
    expect(onCredential).toHaveBeenCalledWith('ya29.tok');
  });

  it('shows the busy state while the popup is open', async () => {
    request.mockImplementation(() => undefined);
    render(<GoogleSignInButton variant="auth" onCredential={vi.fn()} />);
    await userEvent.click(await ready());
    const busy = screen.getByRole('button', { name: 'Conectando con Google…' });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');
  });

  it('says nothing and unlocks the button when the person closes the popup', async () => {
    request.mockImplementation((_api, handlers) => handlers.onFailure('cancelled'));
    render(<GoogleSignInButton variant="auth" onCredential={vi.fn()} />);
    await userEvent.click(await ready());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(await ready()).toBeEnabled();
  });

  it('explains how to fix a blocked popup', async () => {
    request.mockImplementation((_api, handlers) => handlers.onFailure('popup_blocked'));
    render(<GoogleSignInButton variant="auth" onCredential={vi.fn()} />);
    await userEvent.click(await ready());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu navegador bloqueó la ventana de Google. Permití las ventanas emergentes para este sitio y probá de nuevo.');
    expect(await ready()).toBeEnabled();
  });

  it('shows the generic message for any other failure and clears it on the next try', async () => {
    request.mockImplementationOnce((_api, handlers) => handlers.onFailure('failed'));
    render(<GoogleSignInButton variant="auth" onCredential={vi.fn()} />);
    await userEvent.click(await ready());
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos entrar con Google. Probá de nuevo en un momento.');
    request.mockImplementationOnce(() => undefined);
    await userEvent.click(await ready());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('is disabled while the screen is busy', async () => {
    render(<GoogleSignInButton variant="auth" disabled onCredential={vi.fn()} />);
    expect(await ready()).toBeDisabled();
  });

  it('uses the label of the reauthentication dialogs', async () => {
    render(<GoogleSignInButton variant="app" label="Confirmar con Google" onCredential={vi.fn()} />);
    expect(await ready('Confirmar con Google')).toBeEnabled();
  });

  it('draws the official four-colour G, hidden from assistive technology', async () => {
    render(<GoogleSignInButton variant="auth" onCredential={vi.fn()} />);
    const logo = (await ready()).querySelector('svg');
    expect(logo).toHaveAttribute('aria-hidden', 'true');
    expect(logo?.querySelectorAll('path')).toHaveLength(4);
    expect([...logo!.querySelectorAll('path')].map((path) => path.getAttribute('fill')))
      .toEqual(['#4285F4', '#34A853', '#FBBC05', '#EA4335']);
  });

  it('explains why Google did not load and retries', async () => {
    load.mockRejectedValueOnce(new identity.GoogleIdentityError('blocked'));
    render(<GoogleSignInButton variant="auth" onCredential={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar el acceso con Google');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await ready()).toBeEnabled();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('says so when Google takes too long', async () => {
    load.mockRejectedValueOnce(new identity.GoogleIdentityError('timeout'));
    render(<GoogleSignInButton variant="auth" onCredential={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Google tardó demasiado');
  });

  it('ignores a token that arrives after the screen went away', async () => {
    const onCredential = vi.fn();
    let finish: (token: string) => void = () => undefined;
    request.mockImplementation((_api, handlers) => { finish = handlers.onToken; });
    const { unmount } = render(<GoogleSignInButton variant="auth" onCredential={onCredential} />);
    await userEvent.click(await ready());
    unmount();
    finish('late');
    expect(onCredential).not.toHaveBeenCalled();
  });

  it('renders nothing once the API reports the feature off', async () => {
    const { container } = render(<GoogleSignInButton variant="auth" onCredential={vi.fn()} />);
    await ready();
    act(() => markGoogleAuthDisabledByApi());
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing and never loads Google when switched off at build time', () => {
    vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'false');
    const { container } = render(<GoogleSignInButton variant="auth" onCredential={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
    expect(load).not.toHaveBeenCalled();
  });
});
