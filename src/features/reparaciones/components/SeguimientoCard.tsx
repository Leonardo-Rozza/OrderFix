import { useState } from 'react';
import { Link } from 'react-router';
import { btnGhost, card } from '../../../components/ui';

interface Props {
  codigoSeguimiento: string;
  /** Teléfono del taller: undefined mientras se carga, null si no cargó ninguno. */
  tallerTelefono?: string | null;
  /** Solo el titular puede cargar el teléfono del taller. */
  esTitular?: boolean;
}

export const SeguimientoCard = ({ codigoSeguimiento, tallerTelefono, esTitular = false }: Props) => {
  const [copia, setCopia] = useState<'idle' | 'ok' | 'error'>('idle');

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/seguimiento/${codigoSeguimiento}`);
      setCopia('ok');
    } catch {
      setCopia('error');
    }
  };

  return (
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
      <button type="button" onClick={() => void copiar()} className={`${btnGhost} mt-3 w-full`}>
        Copiar link
      </button>
      <p role="status" className="mt-2 text-[12.5px] text-text-2 empty:hidden">
        {copia === 'ok' && 'Link copiado'}
        {copia === 'error' && 'No se pudo copiar. Abrí la página y copiá la dirección desde el navegador.'}
      </p>
      {tallerTelefono === null && (
        <p className="mt-2 text-[12.5px] text-text-2">
          Tu taller no tiene teléfono cargado, así que el cliente no verá botones para escribirte o llamarte desde el link.{' '}
          {esTitular
            ? <Link to="/cuenta" className="font-bold text-primary underline">Cargalo en Cuenta</Link>
            : 'Pedile al titular que lo cargue.'}
        </p>
      )}
    </div>
  );
};
