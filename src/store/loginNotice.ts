/**
 * Aviso para la pantalla de login que sobrevive a una recarga completa (el cierre
 * de sesión por 403 navega con `window.location`). Solo guarda un código fijo,
 * nunca datos de la cuenta.
 */
export type LoginNotice = 'plan-free-solo-titular';

const KEY = 'ofx:login-notice';
const NOTICES: readonly LoginNotice[] = ['plan-free-solo-titular'];

export const setLoginNotice = (notice: LoginNotice): void => {
  try { sessionStorage.setItem(KEY, notice); } catch { /* sin storage: se muestra el aviso del toast */ }
};

export const peekLoginNotice = (): LoginNotice | null => {
  try {
    const value = sessionStorage.getItem(KEY);
    return NOTICES.find((notice) => notice === value) ?? null;
  } catch { return null; }
};

export const clearLoginNotice = (): void => {
  try { sessionStorage.removeItem(KEY); } catch { /* nada que limpiar */ }
};
