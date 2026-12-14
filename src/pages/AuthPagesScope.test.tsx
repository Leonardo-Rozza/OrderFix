import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { LoginPage } from './LoginPage';
import { RegisterPage } from './RegisterPage';
import { API, server } from '../test/server';

const mount = (page: React.ReactElement) => {
  server.use(http.get(`${API}/legales/documentos`, () => HttpResponse.json([])));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}><MemoryRouter>{page}</MemoryRouter></QueryClientProvider>,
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
