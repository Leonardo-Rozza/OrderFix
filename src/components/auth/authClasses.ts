/**
 * Class strings shared by the auth screens. They rely on the tokens scoped by `.auth-a`.
 * The base sizes are the phone ones: sign-in has to fit in Chrome on an iPhone, about 660 px between its two bars.
 */
export const authField =
  'h-12 sm:h-[50px] short:h-10 w-full min-w-0 rounded-xl border border-border-strong bg-surface px-3.5 text-base short:text-[15px] text-text outline-none transition placeholder:text-text-3 focus:border-primary focus:ring-[3px] focus:ring-[var(--ring)] disabled:opacity-60';
export const authLabel = 'auth-mono mb-2 short:mb-1 block text-xs short:text-[11px] uppercase tracking-[0.1em] text-text-2';
export const authError = 'mt-1.5 short:mt-1 text-[12.5px] short:text-xs text-danger-fg';
export const authButton =
  'inline-flex h-12 sm:h-[54px] short:h-11 w-full items-center justify-center gap-2.5 rounded-btn bg-primary px-4 text-base short:text-[15px] font-bold tracking-[0.02em] text-primary-fg transition hover:bg-primary-hover hover:text-primary-fg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60';
export const authNotice = 'rounded-xl border border-border bg-surface p-3 short:p-2.5 text-sm short:text-[13px] leading-6 short:leading-5 text-text-2';
export const authEyebrow = 'auth-mono text-xs uppercase tracking-[0.12em] text-primary';
export const authTitle = 'm-0 text-[28px] sm:text-[34px] short:text-[26px] font-bold leading-tight tracking-[-0.01em]';
/** Subtitle under the page title. */
export const authLead = 'm-0 text-[15px] short:text-[13.5px] text-text-2';
/** Vertical rhythm of a whole auth sheet / of its form, tightened on short desktop viewports. */
export const authStack = 'flex flex-col gap-4 sm:gap-5 short:gap-2.5';
export const authFormStack = 'space-y-4 sm:space-y-5 short:space-y-2.5';
export const authFieldError = authField.replace('border-border-strong', 'border-danger');
export const authHeading = 'm-0 text-[26px] sm:text-[28px] short:text-[24px] font-bold leading-tight tracking-[-0.01em]';
/** Outline twin of `authButton`: same height, radius and type, for "Continuar con Google". */
export const authGoogleButton =
  'inline-flex h-12 sm:h-[54px] short:h-11 w-full items-center justify-center gap-3 rounded-btn border border-border-strong bg-surface px-4 text-base short:text-[15px] font-bold tracking-[0.02em] text-text transition hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] disabled:cursor-not-allowed disabled:opacity-60';
