import { useState } from 'react';
import { useFunciones } from '../../../api/queries/suscripcion.queries';
import { ErrorState } from '../../../components/ErrorState';
import { FeatureLocked } from '../../../components/FeatureLocked';
import { ModuleInfo } from '../../../components/ModuleInfo';
import { PageToolbar } from '../../../components/PageToolbar';
import { SoloLecturaBanner } from '../../../components/SoloLecturaBanner';
import { btnPrimary, card, sideColumnLg } from '../../../components/ui';
import { DashboardLayout } from '../../../layouts/DashboardLayout';
import { useAuth } from '../../../store/auth.store';
import { SeccionesSalidas } from '../../salidas/components/SeccionesSalidas';
import { useCajaActualQuery } from '../api/arqueos.queries';
import { CerrarCajaModal } from '../components/CerrarCajaModal';
import { EfectivoEnCaja } from '../components/EfectivoEnCaja';
import { EmpezarCajaModal } from '../components/EmpezarCajaModal';
import { HistorialArqueos } from '../components/HistorialArqueos';

/** Cierre de caja: cuánto efectivo tendría que haber, cuánto hay y si coincide. */
export const CierreCajaPage = () => {
  const { arqueos, soloLectura } = useFunciones();
  const { isAdmin } = useAuth();
  // Sin PRO se consultan los anteriores, pero no se cierra.
  const lecturaPlan = !arqueos && soloLectura === true;
  const { data: caja, isError, refetch } = useCajaActualQuery(arqueos || lecturaPlan);
  const [abierto, setAbierto] = useState<'empezar' | 'cerrar' | null>(null);
  const cerrarModal = () => setAbierto(null);

  if (!arqueos && !lecturaPlan) {
    return (
      <DashboardLayout title="Cierre de caja" ownHeading>
        <FeatureLocked titulo="Cierre de caja es una función PRO" detalle="Contar el efectivo y saber si coincide con lo que registraste está disponible en el plan PRO." />
      </DashboardLayout>
    );
  }

  const estado = !caja ? (
    isError
      ? <div className={`${card} overflow-hidden`}><ErrorState onRetry={() => void refetch()} message="No pudimos cargar la caja." /></div>
      : <div role="status" aria-label="Cargando la caja" className="ofx-skel h-44 rounded-2xl" />
  ) : caja.iniciado ? (
    <EfectivoEnCaja caja={caja} isAdmin={isAdmin} onReiniciar={isAdmin && !lecturaPlan ? () => setAbierto('empezar') : undefined} />
  ) : (
    <section aria-label="Empezar" className={`${card} p-5`}>
      <h2 className="text-[16px] font-extrabold">{lecturaPlan ? 'El cierre de caja está sin empezar' : 'Para saber si la caja coincide, primero contala'}</h2>
      <p className="mt-1.5 max-w-prose text-[13.5px] leading-relaxed text-text-2">
        Anotás cuánto efectivo hay ahora. Desde ahí sumamos los cobros en efectivo y restamos las salidas en efectivo que registres. Cuando cierres, contás de nuevo y te decimos si coincide, falta o sobra.
      </p>
      {!lecturaPlan && (isAdmin
        ? <button type="button" className={`${btnPrimary} mt-4 w-full sm:w-auto`} onClick={() => setAbierto('empezar')}>Empezar</button>
        : <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2.5 text-[13px] font-semibold text-text-2">Lo empieza un administrador.</p>)}
    </section>
  );

  return (
    <DashboardLayout title="Cierre de caja" ownHeading>
      <div className="space-y-4">
        <PageToolbar
          title="Cierre de caja"
          info={<ModuleInfo module="cierreCaja" />}
          action={caja?.iniciado && !lecturaPlan
            ? <button type="button" className={btnPrimary} onClick={() => setAbierto('cerrar')}>Cerrar caja</button>
            : undefined}
        >
          <SeccionesSalidas activa="cierre" />
        </PageToolbar>
        {lecturaPlan && <SoloLecturaBanner seccion="Cierre de caja" />}
        <div className={caja?.iniciado ? sideColumnLg : 'space-y-4'}>
          {/* En el celular la cuenta va antes que el historial. */}
          <div className="min-w-0 lg:order-2">{estado}</div>
          <HistorialArqueos isAdmin={isAdmin} lecturaPlan={lecturaPlan} iniciado={caja?.iniciado === true} />
        </div>
        {abierto === 'empezar' && <EmpezarCajaModal deNuevo={caja?.iniciado === true} onClose={cerrarModal} />}
        {abierto === 'cerrar' && caja && (
          <CerrarCajaModal esperado={caja.esperado} releer={async () => (await refetch()).data?.esperado ?? null} onClose={cerrarModal} />
        )}
      </div>
    </DashboardLayout>
  );
};
