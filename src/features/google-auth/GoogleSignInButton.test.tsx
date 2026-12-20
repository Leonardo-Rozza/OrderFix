import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GoogleSignInButton } from './GoogleSignInButton';
import { resetGoogleAuthAvailabilityForTests, markGoogleAuthDisabledByApi } from './availability';
import * as identity from './googleIdentity';

vi.mock('./googleIdentity', async (original) => ({ ...await original<typeof import('./googleIdentity')>(), renderGoogleButton: vi.fn() }));
const renderButton = vi.mocked(identity.renderGoogleButton);

beforeEach(() => { renderButton.mockReset(); resetGoogleAuthAvailabilityForTests(); vi.unstubAllEnvs(); });

describe('GoogleSignInButton', () => {
  it('asks Google to draw the button and forwards the credential', async () => {
    const onCredential = vi.fn();
    renderButton.mockImplementation(async (_host, _opts, cb) => { cb('tok-1'); });
    render(<GoogleSignInButton context="signin" theme="dark" onCredential={onCredential} />);
    await vi.waitFor(() => expect(onCredential).toHaveBeenCalledWith('tok-1'));
    expect(renderButton).toHaveBeenCalledWith(expect.any(HTMLElement), { theme: 'dark', context: 'signin' }, expect.any(Function));
  });

  it('ignores credentials while disabled', async () => {
    const onCredential = vi.fn();
    let deliver: (c: string) => void = () => undefined;
    renderButton.mockImplementation(async (_h, _o, cb) => { deliver = cb; });
    render(<GoogleSignInButton context="signin" disabled onCredential={onCredential} />);
    await vi.waitFor(() => expect(renderButton).toHaveBeenCalled());
    await act(async () => { deliver('tok'); });
    expect(onCredential).not.toHaveBeenCalled();
  });

  it('explains why the button is missing and retries', async () => {
    renderButton.mockRejectedValueOnce(new identity.GoogleIdentityError('blocked'));
    render(<GoogleSignInButton context="signin" onCredential={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar el acceso con Google');
    renderButton.mockResolvedValueOnce(undefined);
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await vi.waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(renderButton).toHaveBeenCalledTimes(2);
  });

  it('says so when Google takes too long', async () => {
    renderButton.mockRejectedValueOnce(new identity.GoogleIdentityError('timeout'));
    render(<GoogleSignInButton context="signup" onCredential={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Google tardó demasiado');
  });

  it('renders nothing once the API reports the feature off', async () => {
    renderButton.mockResolvedValue(undefined);
    const { container } = render(<GoogleSignInButton context="signin" onCredential={vi.fn()} />);
    act(() => markGoogleAuthDisabledByApi());
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing and never loads Google when switched off at build time', () => {
    vi.stubEnv('VITE_GOOGLE_AUTH_ENABLED', 'false');
    const { container } = render(<GoogleSignInButton context="signin" onCredential={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
    expect(renderButton).not.toHaveBeenCalled();
  });
});
