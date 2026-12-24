import { Link, Navigate, useParams } from 'react-router';
import { useFunciones } from '../../../api/queries/suscripcion.queries';
import { FeatureLocked } from '../../../components/FeatureLocked';
import { ModuleInfo } from '../../../components/ModuleInfo';
import { PageToolbar } from '../../../components/PageToolbar';
import { segmentedButton, segmentedGroup } from '../../../components/ui';
import { DashboardLayout } from '../../../layouts/DashboardLayout';
import { Vender } from '../components/Vender';
import { VentasHechas } from '../components/VentasHechas';

const VISTAS = [
  { ruta: '/ventas', label: 'Vender' },
  { ruta: '/ventas/hechas', label: 'Ventas hechas' },
];

/** Ventas de mostrador: vender (`/ventas`) y las ya hechas (`/ventas/hechas`). */
export const VentasPage = () => {
  const { vista } = useParams();
  const { ventas, soloLectura } = useFunciones();
  // Sin PRO se consultan las ventas anteriores, pero no se vende.
  const lecturaPlan = !ventas && soloLectura === true;
  const enHechas = vista === 'hechas';

  if (vista !== undefined && !enHechas) return <Navigate to="/ventas" replace />;
  if (lecturaPlan && !enHechas) return <Navigate to="/ventas/hechas" replace />;
  if (!ventas && !lecturaPlan) {
    return (
      <DashboardLayout title="Ventas" ownHeading>
        <FeatureLocked titulo="Ventas es una función PRO" detalle="Vender artículos en el mostrador, con el stock y el cobro al día, está disponible en el plan PRO." />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Ventas" ownHeading>
      <div className="space-y-4">
        <PageToolbar title="Ventas" info={<ModuleInfo module="ventas" />}>
          {!lecturaPlan && (
            <nav aria-label="Secciones de Ventas" className={`${segmentedGroup} flex w-full sm:w-fit`}>
              {VISTAS.map(({ ruta, label }) => {
                const activa = (ruta === '/ventas/hechas') === enHechas;
                return (
                  <Link key={ruta} to={ruta} aria-current={activa ? 'page' : undefined} className={`${segmentedButton(activa)} inline-flex flex-1 items-center justify-center hover:text-text sm:flex-none`}>{label}</Link>
                );
              })}
            </nav>
          )}
        </PageToolbar>
        {enHechas ? <VentasHechas lecturaPlan={lecturaPlan} /> : <Vender />}
      </div>
    </DashboardLayout>
  );
};
