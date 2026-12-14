import type { ToasterProps } from 'react-hot-toast';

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
