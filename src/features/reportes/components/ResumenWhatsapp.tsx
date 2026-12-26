import { useState } from 'react';
import { Link } from 'react-router';
import { usePerfilQuery } from '../../../api/queries/perfil.queries';
import { LogoWhatsapp } from '../../../components/LogoWhatsapp';
import { FormActions, Modal } from '../../../components/Modal';
import { btnGhost } from '../../../components/ui';
import { whatsappLink } from '../../../utils/format';
import { whatsappNumber } from '../../../utils/telefono';
import { alcanceDe, armarResumen, delPeriodo } from '../resumen';
import type { ReporteProductos, ReposicionProductos } from '../types';

interface Props {
  reporte: ReporteProductos;
  reposicion: ReposicionProductos | undefined;
  filtro: string | null;
  onClose: () => void;
}

/** Pregunta qué se manda y a quién, sin mostrar el mensaje: se lee en WhatsApp. Lo envía la persona, no OrdenFix. */
export const ResumenWhatsapp = ({ reporte, reposicion, filtro, onClose }: Props) => {
  const { data: perfil, isPending } = usePerfilQuery();
  const [conGanancia, setConGanancia] = useState(false);
  const texto = armarResumen({ reporte, reposicion, taller: perfil?.taller.nombre ?? null, filtro, conGanancia });
  const alcance = alcanceDe(reporte);
  const telefono = perfil?.taller.telefono ?? null;
  const numero = whatsappNumber(telefono);
  const elegir = `https://wa.me/?text=${encodeURIComponent(texto)}`;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Enviar resumen por WhatsApp"
      footer={(
        <FormActions>
          <a className={btnGhost} href={elegir} target="_blank" rel="noopener noreferrer">{!numero && <LogoWhatsapp />}{numero ? 'Elegir otro contacto' : 'Elegir contacto'}</a>
          {numero && <a className={btnGhost} href={whatsappLink(telefono, texto)} target="_blank" rel="noopener noreferrer"><LogoWhatsapp />Enviar al taller</a>}
        </FormActions>
      )}
    >
      <div className="space-y-4">
        <div>
          <p className="text-[16px] font-bold text-text">
            ¿Querés enviar por WhatsApp el resumen de ventas {delPeriodo(reporte)}?
          </p>
          {(alcance || filtro) && (
            <p className="mt-1.5 text-[13.5px] text-text-2">{[alcance, filtro && `Solo ${filtro}`].filter(Boolean).map((dato) => `${dato}.`).join(' ')}</p>
          )}
        </div>
        <p className="text-[13.5px] text-text-2">
          {reporte.totales.ventas > 0
            ? 'Lleva lo vendido, el mejor día, lo que más y lo que menos se vendió y la recomendación de compra.'
            : 'En este período no hay ventas: lleva solo la recomendación de compra, si hay alguna.'}
        </p>
        <p className="text-[13.5px] text-text-2">
          {numero ? <>Se abre el chat del taller, <strong className="text-text">{telefono}</strong>, con el mensaje listo. Ahí tocás enviar.</>
            : isPending ? 'Se abre WhatsApp con el mensaje listo. Ahí tocás enviar.'
              : (
                <>
                  {telefono ? 'Al teléfono del taller le falta la característica' : 'Tu taller no tiene teléfono cargado'}, así que por ahora elegís el contacto en WhatsApp.{' '}
                  <Link to="/cuenta" className="font-bold text-primary underline">{telefono ? 'Corregirlo en Cuenta' : 'Cargarlo en Cuenta'}</Link>
                </>
              )}
        </p>
        {reporte.totales.ganancia !== null && (
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[13.5px] text-text">
            <input type="checkbox" checked={conGanancia} onChange={(event) => setConGanancia(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]" />
            <span>Incluir la ganancia<span className="block text-[13px] text-text-2">Tenelo en cuenta si otras personas leen ese teléfono.</span></span>
          </label>
        )}
      </div>
    </Modal>
  );
};
