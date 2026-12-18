import { Link } from 'react-router';
import { usePerfilQuery } from '../api/queries/perfil.queries';
import { useAuth } from '../store/auth.store';
import { btnGhost } from './ui';

const DownloadIcon = ({ size = 17 }: { size?: number }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
  </svg>
);

/**
 * Acceso al reporte operativo. La descarga exige reautenticación en Cuenta.
 * Si el perfil ya informa que el taller está en cierre o el email sin verificar,
 * no se ofrece un enlace que terminaría en un error: se explica el motivo.
 */
export const ExportExcelButton = () => {
  const { isAdmin } = useAuth();
  const { data: perfil } = usePerfilQuery();
  if (!isAdmin) return null;

  const reason = perfil?.accesoTaller === 'RESTRICTED' ? 'No disponible mientras la cuenta está en cierre.'
    : perfil?.usuario.emailVerificado === false ? 'Verificá tu email para exportar.' : null;
  if (reason) {
    return (
      <div className="flex flex-col items-start gap-1">
        <button type="button" disabled aria-describedby="export-excel-reason" className={btnGhost}>
          <DownloadIcon />
          Exportar a Excel
        </button>
        <p id="export-excel-reason" className="text-[12.5px] leading-5 text-text-3">{reason}</p>
      </div>
    );
  }

  return (
    <Link
      to="/cuenta/exportacion#excel"
      title="Ir a la descarga protegida de clientes, órdenes, cobros y presupuestos"
      className={btnGhost}
    >
      <DownloadIcon />
      Exportar a Excel
    </Link>
  );
};
