import { Link } from 'react-router';
import { container } from './styles';

const LINKS = [
  ['/funciones', 'Funciones'],
  ['/precios', 'Precios'],
  ['/terminos', 'Términos'],
  ['/privacidad', 'Privacidad'],
  ['/login', 'Entrar'],
] as const;

export const PublicFooter = () => (
  <footer className="border-t border-border">
    <div className={`${container} flex flex-col gap-3 py-8 sm:flex-row sm:items-center sm:justify-between`}>
      <p className="m-0 text-[14px] text-text-2">© {new Date().getFullYear()} OrdenFix</p>
      <nav aria-label="Pie de página" className="flex flex-wrap gap-x-6 text-[15px]">
        {LINKS.map(([to, label]) => (
          <Link key={to} to={to} className="inline-flex min-h-11 min-w-11 items-center text-text-2 underline underline-offset-4 hover:text-text">{label}</Link>
        ))}
      </nav>
    </div>
  </footer>
);
