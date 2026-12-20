/** Class strings shared by the auth screens. They rely on the tokens scoped by `.auth-a`. */
export const authField =
  'h-[50px] w-full min-w-0 rounded-xl border border-border-strong bg-surface px-3.5 text-base text-text outline-none transition placeholder:text-text-3 focus:border-primary focus:ring-[3px] focus:ring-[var(--ring)] disabled:opacity-60';
export const authLabel = 'auth-mono mb-2 block text-xs uppercase tracking-[0.1em] text-text-2';
export const authError = 'mt-1.5 text-[12.5px] text-danger-fg';
export const authButton =
  'inline-flex h-[54px] w-full items-center justify-center gap-2.5 rounded-xl bg-primary px-4 text-base font-bold tracking-[0.02em] text-primary-fg transition hover:bg-primary-hover hover:text-primary-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60';
export const authNotice = 'rounded-xl border border-border bg-surface p-3 text-sm leading-6 text-text-2';
export const authEyebrow = 'auth-mono text-xs uppercase tracking-[0.12em] text-primary';
export const authTitle = 'm-0 text-[34px] font-bold leading-tight tracking-[-0.01em]';
export const authFieldError = authField.replace('border-border-strong', 'border-danger');
export const authHeading = 'm-0 text-[28px] font-bold leading-tight tracking-[-0.01em]';
/** Outline twin of `authButton`: same height, radius and type, for "Continuar con Google". */
export const authGoogleButton =
  'inline-flex h-[54px] w-full items-center justify-center gap-3 rounded-xl border border-border-strong bg-surface px-4 text-base font-bold tracking-[0.02em] text-text transition hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60';
