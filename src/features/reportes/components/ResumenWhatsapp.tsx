import { useId, useState } from 'react';
import { Link } from 'react-router';
import { usePerfilQuery } from '../../../api/queries/perfil.queries';
import { FormActions, Modal } from '../../../components/Modal';
import { btnGhost, btnPrimary } from '../../../components/ui';
import { whatsappLink } from '../../../utils/format';
import { whatsappNumber } from '../../../utils/telefono';
import { armarResumen } from '../resumen';
import type { ReporteProductos, ReposicionProductos } from '../types';

interface Props {
  reporte: ReporteProductos;
  reposicion: ReposicionProductos | undefined;
  filtro: string | null;
  hoy: string;
  onClose: () => void;
}

/** Muestra el mensaje antes de abrir WhatsApp: OrdenFix lo deja escrito y la persona lo envía. */
export const ResumenWhatsapp = ({ reporte, reposicion, filtro, hoy, onClose }: Props) => {
  const { data: perfil, isPending } = usePerfilQuery();
  const [conGanancia, setConGanancia] = useState(false);
  const [copia, setCopia] = useState<'ok' | 'error' | null>(null);
  const textoId = useId();
  const texto = armarResumen({ reporte, reposicion, filtro, conGanancia, hoy });
  const telefono = perfil?.taller.telefono ?? null;
  const numero = whatsappNumber(telefono);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopia('ok');
    } catch {
      setCopia('error');
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Enviar resumen por WhatsApp"
      footer={(
        <FormActions>
          <button type="button" className={btnGhost} onClick={() => void copiar()}>Copiar texto</button>
          <a className={numero ? btnGhost : btnPrimary} href={`https://wa.me/?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer">Elegir contacto</a>
          {numero && <a className={btnPrimary} href={whatsappLink(telefono, texto)} target="_blank" rel="noopener noreferrer">Enviar al taller</a>}
        </FormActions>
      )}
    >
      <div className="space-y-4">
        <p className="text-[13.5px] text-text-2">
          {numero ? <>Se abre WhatsApp con este mensaje escrito para el número del taller, <strong className="text-text">{telefono}</strong>. Ahí tocás enviar.</>
            : isPending ? 'Se abre WhatsApp con este mensaje escrito. Ahí tocás enviar.'
              : (
                <>
                  {telefono ? 'Al teléfono del taller le falta la característica' : 'Tu taller no tiene teléfono cargado'}, así que por ahora elegís el contacto en WhatsApp.{' '}
                  <Link to="/cuenta" className="font-bold text-primary underline">{telefono ? 'Corregirlo en Cuenta' : 'Cargarlo en Cuenta'}</Link>
                </>
              )}
        </p>
        <div>
          <h3 id={textoId} className="text-[13px] font-bold text-text">Mensaje</h3>
          <div role="region" aria-labelledby={textoId} tabIndex={0} className="mt-1.5 max-h-[45dvh] overflow-y-auto whitespace-pre-wrap rounded-md border border-border bg-surface-2 p-3.5 text-[13.5px] text-text [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]">{texto}</div>
        </div>
        {reporte.totales.ganancia !== null && (
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[13.5px] text-text">
            <input type="checkbox" checked={conGanancia} onChange={(event) => { setConGanancia(event.target.checked); setCopia(null); }} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]" />
            <span>Incluir la ganancia<span className="block text-[13px] text-text-2">Tenelo en cuenta si otras personas leen ese teléfono.</span></span>
          </label>
        )}
        <p role="status" className="text-[13px] text-text-2 empty:hidden">
          {copia === 'ok' && 'Texto copiado'}
          {copia === 'error' && 'No se pudo copiar. Seleccioná el mensaje y copialo a mano.'}
        </p>
      </div>
    </Modal>
  );
};
