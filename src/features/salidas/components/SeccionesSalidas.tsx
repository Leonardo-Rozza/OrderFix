import { Link } from 'react-router';
import { useFunciones } from '../../../api/queries/suscripcion.queries';
import { segmentedButton, segmentedGroup } from '../../../components/ui';

const SECCIONES = [
  { key: 'salidas', ruta: '/salidas', label: 'Salidas' },
  { key: 'cierre', ruta: '/salidas/cierre', label: 'Cierre de caja' },
] as const;

/** Lo que sale y el cierre de caja comparten lugar en el menú. Con un servidor sin cierre de caja no hay nada que elegir. */
export const SeccionesSalidas = ({ activa }: { activa: 'salidas' | 'cierre' }) => {
  const { arqueos, soloLectura } = useFunciones();
  if (!arqueos && !soloLectura) return null;
  return (
    <nav aria-label="Secciones de Salidas" className={`${segmentedGroup} flex w-full sm:w-fit`}>
      {SECCIONES.map(({ key, ruta, label }) => (
        <Link key={key} to={ruta} aria-current={key === activa ? 'page' : undefined} className={`${segmentedButton(key === activa)} inline-flex flex-1 items-center justify-center hover:text-text sm:flex-none`}>{label}</Link>
      ))}
    </nav>
  );
};
