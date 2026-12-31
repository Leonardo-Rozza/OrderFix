import { AccountContacts } from '../components/AccountContacts';
import { AccountLegalHistory } from '../components/AccountLegalHistory';
import { AccountNameForm } from '../components/AccountNameForm';
import { AccountNombreTallerForm } from '../components/AccountNombreTallerForm';
import { AccountPasswordForm } from '../components/AccountPasswordForm';
import { AccountTelefonoTallerForm } from '../components/AccountTelefonoTallerForm';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { PageHeader } from '../components/PageHeader';
import { useAccountProfile } from '../router/accountProfile';
import { Link } from 'react-router';
import { btnGhost } from '../components/ui';
import { nombreDeRol } from '../utils/roles';
import { workshopClosureEnabled } from '../config/workshopClosure';

export const AccountPage = () => {
  const { usuario, taller, accesoTaller } = useAccountProfile();
  const restricted = accesoTaller === 'RESTRICTED';
  const isAdmin = usuario.role === 'ADMIN';

  return (
    <DashboardLayout accountMode ownHeading title="Tu cuenta">
      <div className="space-y-4">
        <PageHeader title="Tu cuenta" description="Consultá tu identidad, tus aceptaciones y las opciones disponibles para tus datos." />

        {restricted && <section aria-labelledby="account-restricted-title" className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <h2 id="account-restricted-title" className="text-[16px] font-extrabold">El acceso al taller está restringido</h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-text-2">El trabajo del taller está suspendido. Podés consultar tu cuenta y los respaldos que sigan disponibles durante el plazo de recuperación.</p>
          {!workshopClosureEnabled && <p className="mt-2 text-[13.5px] leading-relaxed text-text-2">La gestión del cierre y la restauración no está habilitada en este entorno. Esto no modifica ni amplía el plazo de recuperación.</p>}
        </section>}

        {/* Desde lg: tus datos a un lado; aceptaciones, copia de datos y ayuda al otro. */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          <div className="min-w-0 space-y-4">
            <section aria-labelledby="account-identity-title" className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
              <h2 id="account-identity-title" className="text-[16px] font-extrabold">Usuario y taller</h2>
              <dl className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2">
                {[
                  ['Nombre', usuario.username],
                  ['Email de la cuenta', usuario.email],
                  ['Rol', nombreDeRol(usuario.role)],
                  ['Taller', taller.nombre],
                  ['Teléfono del taller', taller.telefono?.trim() || 'No informado'],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-[12.5px] font-bold text-text-3">{label}</dt>
                    <dd className="mt-1 text-[14px] font-semibold [overflow-wrap:anywhere]">{value}</dd>
                  </div>
                ))}
              </dl>
              {!isAdmin && <p className="mt-4 text-[13px] leading-relaxed text-text-2">Solo el titular puede cambiar el nombre y el teléfono del taller.</p>}
            </section>

            {/* Con el taller en cierre el servidor rechaza estos cambios (423 CUENTA_EN_CIERRE). */}
            {!restricted && <>
              <AccountNameForm key={usuario.username} username={usuario.username} />
              {isAdmin && <AccountNombreTallerForm key={`nombre-${taller.nombre}`} nombre={taller.nombre} />}
              {isAdmin && <AccountTelefonoTallerForm key={taller.telefono ?? ''} telefono={taller.telefono} />}
              <AccountPasswordForm googleOnly={usuario.tienePassword === false} email={usuario.email} />
            </>}
          </div>

          <div className="min-w-0 space-y-4">
            <AccountLegalHistory />
            {isAdmin && <section aria-labelledby="account-export-title" className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
              <h2 id="account-export-title" className="text-[16px] font-extrabold">Una copia de los datos de tu taller</h2>
              <p className="mt-2 text-[13.5px] leading-relaxed text-text-2">{restricted
                ? 'Consultá un respaldo previo que siga disponible. Cada descarga te pide confirmar que sos vos; el cierre no amplía su vencimiento.'
                : 'Consultá tus respaldos ZIP o descargá el reporte Excel. Para solicitar o descargar un archivo, confirmá con tu contraseña actual.'}</p>
              <Link to="/cuenta/exportacion" className={`${btnGhost} mt-3`}>Exportar datos</Link>
            </section>}
            <AccountContacts isAdmin={isAdmin} tallerTelefono={taller.telefono} workshopClosureAvailable={isAdmin && workshopClosureEnabled} />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
