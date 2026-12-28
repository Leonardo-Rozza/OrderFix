import { legalPath } from '../api/legal';
import { useLegalDocumentsQuery } from '../api/queries/legal.queries';

const linkClass = 'font-semibold text-primary underline-offset-2 hover:underline';

/** Terms/privacy links for public screens. Renders nothing until something is published. */
export const LegalFooterLinks = () => {
  const { data } = useLegalDocumentsQuery();
  if (!data?.length) return null;
  return (
    <nav aria-label="Documentos legales" className="mt-3 short:mt-0 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[12.5px] text-text-3">
      {data.map((document) => (
        // New tab so a half-filled form is never lost.
        <a key={document.id} href={legalPath(document.tipo)} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {document.titulo}
        </a>
      ))}
    </nav>
  );
};

/** Next to the button that starts a paid plan. Renders nothing until the terms are published. */
export const ContractTermsNote = ({ className }: { className: string }) => {
  const { data } = useLegalDocumentsQuery();
  const terms = data?.find((document) => document.tipo === 'TERMINOS');
  if (!terms) return null;
  return (
    <p className={className}>
      Se aplican los{' '}
      <a href={legalPath(terms.tipo)} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">{terms.titulo}</a>.
    </p>
  );
};
