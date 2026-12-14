import type { CSSProperties } from 'react';
import type { ToasterProps } from 'react-hot-toast';

/** Keeps toasts below the 64px top bar (desktop) and mobile header so they never cover its buttons. */
export const toasterContainerStyle: CSSProperties = { top: 72 };

/** Toast look driven only by theme tokens, so it follows light and dark. */
export const toasterOptions: NonNullable<ToasterProps['toastOptions']> = {
  duration: 3500,
  style: {
    background: 'var(--surface)',
    color: 'var(--text)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--r-md)',
    boxShadow: 'var(--shadow-md)',
    fontFamily: 'var(--font-sans)',
    fontSize: '14px',
  },
};
