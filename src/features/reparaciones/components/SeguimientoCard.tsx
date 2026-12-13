import { card } from '../../../components/ui';

export const SeguimientoCard = ({ codigoSeguimiento }: { codigoSeguimiento: string }) => (
  <div className={`${card} p-4`}>
    <div className="text-[12px] font-extrabold uppercase tracking-wide text-text-3">Seguimiento del cliente</div>
    <div className="mt-1.5 flex items-center justify-between gap-2">
      <span className="font-mono text-[14px] font-bold">{codigoSeguimiento}</span>
      <a
        href={`/seguimiento/${codigoSeguimiento}`}
        target="_blank"
        rel="noreferrer"
        className="text-[12.5px] font-bold text-primary hover:underline"
      >
        Ver página →
      </a>
    </div>
  </div>
);
