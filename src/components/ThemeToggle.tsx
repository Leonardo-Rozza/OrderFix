import type { ComponentProps, ReactNode } from 'react';
import { useTheme } from '../hooks/useTheme';
import type { ThemePreference } from '../store/theme.store';

type ButtonProps = ComponentProps<'button'>;

const LABELS: Record<ThemePreference, string> = {
  light: 'Tema: Claro',
  dark: 'Tema: Oscuro',
  system: 'Tema: Sistema (sigue a tu dispositivo)',
};

const ICONS: Record<ThemePreference, ReactNode> = {
  light: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  dark: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
  system: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
};

/** Cycles Claro, Oscuro, Sistema; the icon, tooltip and label always name the current mode. */
export const ThemeToggle = (props: Omit<ButtonProps, 'onClick' | 'children'>) => {
  const { preference, cyclePreference } = useTheme();
  const { className = '', ...rest } = props;

  return (
    <button
      type="button"
      aria-label={`${LABELS[preference]}. Tocá para cambiar`}
      title={LABELS[preference]}
      {...rest}
      onClick={cyclePreference}
      className={`grid h-9 w-9 place-items-center rounded-full border border-border-strong bg-surface text-text-2 transition-colors hover:bg-surface-2 hover:text-text ${className}`}
    >
      <svg
        data-theme-icon={preference}
        viewBox="0 0 24 24"
        width={17}
        height={17}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {ICONS[preference]}
      </svg>
    </button>
  );
};
