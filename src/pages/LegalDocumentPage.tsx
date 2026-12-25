import { isAxiosError } from 'axios';
import { Link, useParams } from 'react-router';
import { useLegalDocumentQuery, useLegalDocumentsQuery } from '../api/queries/legal.queries';
import type { LegalDocument, LegalDocumentType } from '../api/legal';
import { ErrorState } from '../components/ErrorState';
import { Loader } from '../components/Loader';
import { Logo } from '../components/Logo';
import { Markdown } from '../lib/markdown';
import { useAuth } from '../store/auth.store';
import { usePageTitle } from '../hooks/usePageTitle';
import { formatDateLong } from '../utils/format';

const Shell = ({ title, children }: { title: string; children: React.ReactNode }) => {
  const { isAuthenticated } = useAuth();
  usePageTitle(title);
  return (
    <div className="min-h-dvh bg-bg text-text">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Logo size={32} />
          <Link to={isAuthenticated ? '/dashboard' : '/login'} className="text-sm font-bold text-primary">
            {isAuthenticated ? 'Volver a OrdenFix' : 'Ir a iniciar sesión'}
          </Link>
        </div>
      </header>
      <main id="contenido" className="mx-auto max-w-3xl px-4 py-8">{children}</main>
    </div>
  );
};

const TYPE_TITLES: Record<LegalDocumentType, string> = {
  TERMINOS: 'Términos y condiciones',
  PRIVACIDAD: 'Política de privacidad',
};

const Notice = ({ children }: { children: React.ReactNode }) => (
  <p role="status" className="rounded-lg bg-surface-2 p-4 text-[15px] text-text-2">{children}</p>
);

const DocumentBody = ({ document }: { document: LegalDocument }) => (
  <article>
    <Markdown source={document.contenido} />
    <p className="mt-6 border-t border-border pt-3 text-[13px] text-text-3">
      Versión {document.version} · publicada el{' '}
      <time dateTime={document.publicadoEn}>{formatDateLong(document.publicadoEn)}</time>
    </p>
  </article>
);

const Loading = () => (
  <div role="status" aria-live="polite" className="flex justify-center py-12">
    <Loader size="lg" /><span className="sr-only">Cargando documento…</span>
  </div>
);

/** /terminos and /privacidad: the current published document of that type. */
export const LegalTypePage = ({ tipo }: { tipo: LegalDocumentType }) => {
  const query = useLegalDocumentsQuery();
  const document = query.data?.find((candidate) => candidate.tipo === tipo);
  return (
    <Shell title={TYPE_TITLES[tipo]}>
      {query.isPending && <Loading />}
      {query.isError && <ErrorState error={query.error} title="No pudimos cargar el documento" onRetry={() => void query.refetch()} />}
      {query.isSuccess && !document && <Notice>Este documento todavía no está publicado.</Notice>}
      {document && <DocumentBody document={document} />}
    </Shell>
  );
};

/** /legales/:id: one specific version, used by the acceptance history. */
export const LegalVersionPage = () => {
  const { id } = useParams();
  const numeric = id && /^[1-9]\d{0,9}$/.test(id) ? Number(id) : undefined;
  const query = useLegalDocumentQuery(numeric);
  const notFound = numeric === undefined || (isAxiosError(query.error) && query.error.response?.status === 404);
  return (
    <Shell title={query.data?.titulo ?? 'Documento legal'}>
      {!notFound && query.isPending && <Loading />}
      {notFound && <Notice>No encontramos esa versión del documento.</Notice>}
      {!notFound && query.isError && <ErrorState error={query.error} title="No pudimos cargar el documento" onRetry={() => void query.refetch()} />}
      {!notFound && query.data && <DocumentBody document={query.data} />}
    </Shell>
  );
};
