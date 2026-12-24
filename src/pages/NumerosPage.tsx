import { Navigate, useLocation, useParams } from 'react-router';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { ModuleInfo } from '../components/ModuleInfo';
import { PageToolbar } from '../components/PageToolbar';
import { CobrosTab } from '../features/numeros/components/CobrosTab';
import { GananciasTab } from '../features/numeros/components/GananciasTab';
import { InfoCobros, InfoGanancias, InfoProductos } from '../features/numeros/components/InfoTabs';
import { NumerosTabs } from '../features/numeros/components/NumerosTabs';
import { SelectorPeriodo } from '../features/numeros/components/SelectorPeriodo';
import { esTab, ETIQUETAS, panelId, rutaDeTab, TABS, type NumerosTab } from '../features/numeros/tabs';
import { useAccesoNumeros } from '../features/numeros/useAccesoNumeros';
import { usePeriodoNumeros } from '../features/numeros/usePeriodoNumeros';
import { ProductosTab } from '../features/reportes';

/**
 * Números: the money of the workshop in one place. One period (month or range, in the URL) is shared by
 * the tabs, so switching between them keeps it. Employees only get Cobros, and only today's.
 */
export const NumerosPage = () => {
  const { tab } = useParams();
  const { search } = useLocation();
  const { isAdmin, cobrosHabilitado, soloHoy } = useAccesoNumeros();
  const periodo = usePeriodoNumeros();

  const tabs: readonly NumerosTab[] = isAdmin ? TABS : ['cobros'];
  if (!esTab(tab) || !tabs.includes(tab)) {
    // An administrator without PRO has no cobros to see: the first tab they can use is Ganancias.
    const primera: NumerosTab = isAdmin && !cobrosHabilitado ? 'ganancias' : 'cobros';
    return <Navigate to={{ pathname: rutaDeTab(primera), search }} replace />;
  }

  const conTabs = tabs.length > 1;
  return (
    <DashboardLayout title="Números" ownHeading>
      <div className="space-y-4">
        <PageToolbar title="Números" info={<ModuleInfo module="numeros" />}>
          {isAdmin && <SelectorPeriodo periodo={periodo} />}
        </PageToolbar>

        {conTabs && <NumerosTabs tabs={tabs} activa={tab} periodo={periodo} />}

        <div
          {...(conTabs ? { role: 'tabpanel', id: panelId(tab), 'aria-label': ETIQUETAS[tab] } : {})}
          className="space-y-3"
        >
          <div className="flex flex-wrap items-center gap-x-1">
            <h2 className="text-[16px] font-extrabold text-text">
              {tab === 'cobros' ? (soloHoy ? 'Cobros de hoy' : 'Cobros del período') : tab === 'ganancias' ? 'Ganancias del período' : 'Productos del período'}
            </h2>
            {tab === 'cobros' ? <InfoCobros soloHoy={soloHoy} /> : tab === 'ganancias' ? <InfoGanancias /> : <InfoProductos />}
          </div>
          {tab === 'cobros' ? <CobrosTab periodo={periodo} /> : tab === 'ganancias' ? <GananciasTab periodo={periodo} /> : <ProductosTab periodo={periodo} />}
        </div>
      </div>
    </DashboardLayout>
  );
};
