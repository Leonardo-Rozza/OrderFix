import { useId } from 'react';
import { isAxiosError } from 'axios';
import { Link } from 'react-router';
import type { LegalAcceptance } from '../api/legal';
import { useAcceptancesQuery } from '../api/queries/legal.queries';
import { btnGhost, card } from './ui';

const contextLabels: Record<LegalAcceptance['contexto'], string> = {
  REGISTRO: 'Registro de cuenta', REACEPTACION: 'Nueva aceptación',
};
const dateFormat = new Intl.DateTimeFormat('es-AR', { dateStyle: 'long', timeStyle: 'short' });

/** Documents accepted by the current user, newest first, each linking to the exact version. */
export const AccountLegalHistory = () => {
  const titleId = useId();
  const query = useAcceptancesQuery();
  // 404: the backend does not expose the history (older version), so the section is hidden.
  if (query.isError && isAxiosError(query.error) && query.error.response?.status === 404) return null;

  return <section aria-labelledby={titleId} className={`${card} min-w-0 space-y-4 p-4 sm:p-5`}>
    <div className="space-y-1">
      <h2 id={titleId} className="text-base font-extrabold">Tu historial legal</h2>
      <p className="text-sm text-text-2">Los documentos que aceptaste, con la versión de cada uno.</p>
    </div>
    {query.isPending && <p role="status" className="text-sm">Cargando tu historial legal…</p>}
    {query.isError && <div className="space-y-2">
      <p role="alert" className="text-sm text-danger-fg">No pudimos consultar tu historial legal. Este error no indica que no tengas registros.</p>
      <button type="button" className={btnGhost} onClick={() => void query.refetch()}>Reintentar historial</button>
    </div>}
    {query.isSuccess && query.data.length === 0 && <p className="text-sm text-text-2">Todavía no aceptaste documentos.</p>}
    {query.isSuccess && query.data.length > 0 && <ul className="space-y-3">
      {query.data.map((acceptance) => <li key={acceptance.id} className="min-w-0 space-y-1 border-t border-border pt-3">
        <p className="text-sm font-bold">{acceptance.titulo} · versión {acceptance.version}</p>
        <p className="text-xs text-text-3">
          {contextLabels[acceptance.contexto]} · <time dateTime={acceptance.aceptadoEn}>{dateFormat.format(new Date(acceptance.aceptadoEn))}</time>
        </p>
        <Link to={`/legales/${acceptance.documentoId}`} className="inline-block text-sm font-semibold text-primary underline">
          Leer {acceptance.titulo} versión {acceptance.version}
        </Link>
      </li>)}
    </ul>}
  </section>;
};
