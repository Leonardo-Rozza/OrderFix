import { useState } from 'react';
import { useFunciones } from '../../../api/queries/suscripcion.queries';
import { FeatureLocked } from '../../../components/FeatureLocked';
import { ModuleInfo } from '../../../components/ModuleInfo';
import { PageToolbar } from '../../../components/PageToolbar';
import { SoloLecturaBanner } from '../../../components/SoloLecturaBanner';
import { btnPrimary } from '../../../components/ui';
import { DashboardLayout } from '../../../layouts/DashboardLayout';
import { useAuth } from '../../../store/auth.store';
import { hoyIso } from '../../numeros/periodo';
import { ListaSalidas } from '../components/ListaSalidas';
import { SalidaFormModal } from '../components/SalidaFormModal';
import { SeccionesSalidas } from '../components/SeccionesSalidas';

/** Salidas: lo que el taller gasta, compra o retira. */
export const SalidasPage = () => {
  const { salidas, soloLectura } = useFunciones();
  const { isAdmin } = useAuth();
  const [hoy, setHoy] = useState(() => hoyIso());
  const [registrando, setRegistrando] = useState(false);
  // Sin PRO se consultan las anteriores, pero no se registra.
  const lecturaPlan = !salidas && soloLectura === true;

  return (
    <DashboardLayout title="Salidas" ownHeading>
      {!salidas && !lecturaPlan ? (
        <FeatureLocked titulo="Salidas es una función PRO" detalle="Registrar gastos, compras y retiros, y ver cuánto entró y cuánto salió, está disponible en el plan PRO." />
      ) : (
        <div className="space-y-4">
          <PageToolbar
            title="Salidas"
            info={<ModuleInfo module="salidas" />}
            action={lecturaPlan ? undefined : (
              <button
                type="button"
                className={btnPrimary}
                onClick={() => {
                  // Con la pantalla abierta de un día para el otro, «hoy» se vuelve a leer.
                  setHoy(hoyIso());
                  setRegistrando(true);
                }}
              >
                Registrar salida
              </button>
            )}
          >
            <SeccionesSalidas activa="salidas" />
          </PageToolbar>
          {lecturaPlan && <SoloLecturaBanner seccion="Salidas" />}
          <ListaSalidas isAdmin={isAdmin} hoy={hoy} lecturaPlan={lecturaPlan} />
          {registrando && <SalidaFormModal isAdmin={isAdmin} hoy={hoy} onClose={() => setRegistrando(false)} />}
        </div>
      )}
    </DashboardLayout>
  );
};
