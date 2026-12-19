import { act } from '@testing-library/react';
import { authStore } from '../store/auth.store';

/** Inicia sesión con un JWT de prueba del rol indicado. */
export const entrarComo = (role: 'ROLE_ADMIN' | 'ROLE_USER') => {
  const claims = { sid: 'test-session', auth_time: 1, iat: 1, sub: 'owner@synthetic.invalid', tallerId: 1, role, exp: Math.floor(Date.now() / 1000) + 3600 };
  act(() => { authStore.getState().login(`header.${btoa(JSON.stringify(claims))}.signature`, claims.sub); });
};
