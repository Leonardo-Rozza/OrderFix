import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';
import { OlvidePasswordPage } from './OlvidePasswordPage';
import { ResetPasswordPage } from './ResetPasswordPage';
import { VerificarEmailPage } from './VerificarEmailPage';
import { API, server } from '../test/server';

const mount = (page: React.ReactElement, url = '/') => {
  server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([])));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}><MemoryRouter initialEntries={[url]}>{page}</MemoryRouter></QueryClientProvider>,
  );
};

describe('auth pages render inside the always-dark auth scope', () => {
  it.each([
    ['login', <LoginPage key="l" />],
    ['register', <RegisterPage key="r" />],
  ])('%s uses the split layout with the decorative illustration', (_name, page) => {
    const { container } = mount(page);
    expect(container.firstElementChild).toHaveClass('auth-a');
    expect(container.querySelector('svg[data-auth-illustration][aria-hidden="true"]')).not.toBeNull();
    expect(container.querySelector('.ofx-in')).toBeNull();
  });
});

describe('account recovery pages render inside the centered auth scope', () => {
  it.each([
    ['olvide-password', <OlvidePasswordPage key="o" />, '/olvide-password'],
    ['reset-password', <ResetPasswordPage key="r" />, '/reset-password?token=abc'],
    ['verificar-email', <VerificarEmailPage key="v" />, '/verificar-email?token=abc'],
  ])('%s uses the centered layout without the illustration', (_name, page, url) => {
    const { container } = mount(page, url);
    expect(container.firstElementChild).toHaveClass('auth-a');
    expect(container.querySelector('[data-auth-sheet]')).not.toBeNull();
    expect(container.querySelector('svg[data-auth-illustration]')).toBeNull();
    expect(container.querySelector('.ofx-in')).toBeNull();
  });
});
