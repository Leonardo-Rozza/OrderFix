/** Clases reutilizables basadas en los design tokens de OrdenFix. */

/** Outer edges shared by the top bar and every in-app screen. A page never sets its own outer width. */
export const pageFrame = 'mx-auto w-full min-w-0 max-w-[1600px] px-4 lg:px-6 xl:px-10';

/** Page title face. The size goes with the component that draws it (PageToolbar, PageHeader). */
export const pageTitle = 'font-display uppercase leading-none';

/** Main column plus a 360px side column for secondary content. One column below the breakpoint. */
export const sideColumnLg = 'grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]';
export const sideColumnXl = 'grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]';

/** Segmented control: 44px in all. The height comes from its buttons because touch screens enforce 44px on each. */
export const segmentedGroup = 'rounded-md bg-surface-3 p-1';
export const segmentedButton = (active: boolean) =>
  `min-h-11 rounded-sm px-3.5 text-[13px] font-bold transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:min-h-9 ${
    active ? 'bg-surface text-text shadow-sm' : 'text-text-2'
  }`;

/** `:read-only` also matches every select, so it is left out: it would look disabled. */
export const inputClass = (hasError = false) =>
  `min-h-11 w-full min-w-0 rounded-md border bg-surface px-3.5 py-2.5 text-base text-text outline-none transition placeholder:text-text-3 focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] [&:read-only:not(select)]:cursor-default [&:read-only:not(select)]:bg-surface-2 [&:read-only:not(select)]:text-text-2 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-text-3 disabled:opacity-70 sm:min-h-0 sm:text-[14px] ${
    hasError ? 'border-danger' : 'border-border-strong'
  }`;

export const btnPrimary =
  'inline-flex min-h-11 min-w-0 touch-manipulation items-center justify-center gap-2 rounded-btn bg-primary px-4 py-2.5 text-[14px] font-bold text-primary-fg shadow-sm transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0';

export const btnGhost =
  'inline-flex min-h-11 min-w-0 touch-manipulation items-center justify-center gap-2 rounded-btn border border-border-strong bg-surface px-4 py-2.5 text-[14px] font-bold text-text transition hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0';

export const btnDanger =
  'inline-flex min-h-11 min-w-0 touch-manipulation items-center justify-center gap-2 rounded-btn border border-transparent bg-danger-soft px-4 py-2.5 text-[14px] font-bold text-danger-fg transition hover:border-danger focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-0';

export const card = 'rounded-2xl border border-border bg-surface shadow-sm';
