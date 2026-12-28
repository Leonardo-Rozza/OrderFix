import { Link } from 'react-router';

/** Names set by Disposición 954/2025: they are not reworded. */
const LINKS = [
  ['/arrepentimiento', 'Botón de arrepentimiento'],
  ['/baja', 'Botón de baja de servicio'],
] as const;

const looks = {
  /** Public site, where they have to be found at a glance. */
  button: {
    nav: 'flex flex-col gap-3 sm:flex-row sm:flex-wrap',
    link: 'inline-flex min-h-11 items-center justify-center rounded-btn border border-border-strong px-5 text-[15px] font-semibold text-text hover:border-primary hover:text-text',
  },
  text: {
    nav: 'flex flex-wrap justify-center gap-x-4 gap-y-1 text-[12.5px]',
    link: 'font-semibold text-primary underline-offset-2 hover:underline',
  },
} as const;

export const ConsumerRightsLinks = ({ look, className = '' }: { look: keyof typeof looks; className?: string }) => (
  <nav aria-label="Derechos del consumidor" className={`${looks[look].nav} ${className}`}>
    {LINKS.map(([to, label]) => <Link key={to} to={to} className={looks[look].link}>{label}</Link>)}
  </nav>
);
