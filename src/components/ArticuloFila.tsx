import { useId, useState, type ReactNode } from 'react';
import { formatMoney } from '../utils/format';
import { formatPesos } from '../utils/precios';
import {
  MOTIVO_ARCHIVAR_SOLO_ADMIN,
  MOTIVO_ARTICULO_EN_USO,
  MOTIVO_ARTICULO_EN_USO_ARCHIVADO,
  MOTIVO_ELIMINAR_SOLO_ADMIN,
  MOTIVO_REACTIVAR_SOLO_ADMIN,
} from '../config/inventarioReglas';
import { COLUMNAS_ARTICULO } from './articuloColumnas';
import type { Articulo } from '../types';

interface Props {
  articulo: Articulo;
  isAdmin: boolean;
  /** La lista se está actualizando: las acciones esperan. */
  disabled: boolean;
  onAjustar: () => void;
  onMovimientos: () => void;
  onEditar: () => void;
  onArchivar: () => void;
  onReactivar: () => void;
  onEliminar: () => void;
  /** Sin PRO el inventario es de solo lectura: bloquea todo lo que modifica y dice por qué. */
  motivoPlan?: string;
}

const botonBase =
  'inline-flex min-h-11 touch-manipulation items-center justify-center gap-1.5 rounded-btn border border-border-strong bg-surface px-3 text-[13px] font-bold text-text-2 transition focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)] sm:h-8 sm:min-h-0 sm:w-8 sm:px-0';

const Icono = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

interface AccionProps {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  disabled: boolean;
  tone?: 'normal' | 'danger';
  /** Por qué no se puede: el botón queda activo para el foco y el toque, pero no actúa y muestra el motivo. */
  motivo?: string;
  onMotivo: (motivo: string | null) => void;
  motivoId: string;
}

const Accion = ({ label, icon, onClick, disabled, tone = 'normal', motivo, onMotivo, motivoId }: AccionProps) => {
  const bloqueada = motivo !== undefined;
  return (
    <>
    <button
      type="button"
      aria-disabled={bloqueada || undefined}
      aria-describedby={bloqueada ? motivoId : undefined}
      disabled={disabled}
      onClick={() => {
        if (bloqueada) onMotivo(motivo);
        else onClick();
      }}
      className={`${botonBase} disabled:cursor-wait disabled:opacity-60 ${
        bloqueada ? 'cursor-not-allowed opacity-60' : tone === 'danger' ? 'hover:border-danger hover:text-danger' : 'hover:border-primary hover:text-primary'
      }`}
    >
      <Icono>{icon}</Icono>
      <span className="sm:sr-only">{label}</span>
    </button>
    {bloqueada && <span id={motivoId} className="sr-only">{motivo}</span>}
    </>
  );
};

const claseStock = (a: Articulo) =>
  a.stock === 0
    ? 'bg-danger-soft text-danger-fg'
    : a.stockBajo
      ? 'bg-warning-soft text-warning'
      : 'bg-surface-3 text-text-2';

const Etiqueta = ({ tone, children }: { tone: 'danger' | 'warning' | 'neutral'; children: ReactNode }) => (
  <span
    className={`inline-block rounded-full px-2 py-0.5 text-[11.5px] font-extrabold ${
      tone === 'danger' ? 'bg-danger-soft text-danger-fg' : tone === 'warning' ? 'bg-warning-soft text-warning' : 'bg-surface-3 text-text-2'
    }`}
  >
    {children}
  </span>
);

/** Una fila del inventario: qué es, cuánto hay y qué se puede hacer; lo que no se puede dice por qué. */
export const ArticuloFila = ({
  articulo: a,
  isAdmin,
  disabled,
  onAjustar,
  onMovimientos,
  onEditar,
  onArchivar,
  onReactivar,
  onEliminar,
  motivoPlan,
}: Props) => {
  const id = useId();
  const [motivoVisible, setMotivoVisible] = useState<string | null>(null);
  const archivado = !a.activo;
  // El atraso es dato del dueño: solo un administrador lo ve, y dice con texto cuánto convendría cobrar.
  const precioAtrasado = isAdmin && a.precioAtrasado === true;

  const motivoEliminar = motivoPlan ?? (!isAdmin
    ? MOTIVO_ELIMINAR_SOLO_ADMIN
    : a.enUso
      ? (archivado ? MOTIVO_ARTICULO_EN_USO_ARCHIVADO : MOTIVO_ARTICULO_EN_USO)
      : undefined);
  const motivoArchivo = motivoPlan ?? (isAdmin ? undefined : archivado ? MOTIVO_REACTIVAR_SOLO_ADMIN : MOTIVO_ARCHIVAR_SOLO_ADMIN);

  const resumenMovil = [
    `Stock ${a.stock}`,
    a.stockMinimo > 0 ? `mín. ${a.stockMinimo}` : null,
    formatMoney(a.precio),
  ].filter(Boolean).join(' · ');

  const accion = (key: string) => ({ onMotivo: setMotivoVisible, motivoId: `${id}-${key}`, disabled });

  return (
    <div data-articulo={a.id} className="border-b border-border px-4 py-3 transition last:border-0 hover:bg-surface-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:flex-nowrap sm:gap-3">
        <div className={`min-w-0 basis-full ${COLUMNAS_ARTICULO.articulo}`}>
          <div className="break-words text-[14px] font-bold sm:truncate">{a.nombre}</div>
          {(a.categoria || a.sku) && (
            <div className="truncate text-[12px] text-text-3">
              {a.categoria && <span className="font-semibold">{a.categoria}</span>}
              {a.categoria && a.sku && ', '}
              {a.sku && <span className="font-mono">{a.sku}</span>}
            </div>
          )}
          {(archivado || a.stock === 0 || a.stockBajo || precioAtrasado) && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {archivado && <Etiqueta tone="neutral">Archivado</Etiqueta>}
              {a.stock === 0 ? (
                <Etiqueta tone="danger">Sin stock</Etiqueta>
              ) : a.stockBajo ? (
                <Etiqueta tone="warning">Stock bajo · mín. {a.stockMinimo}</Etiqueta>
              ) : null}
              {precioAtrasado && (
                <Etiqueta tone="warning">
                  Precio atrasado{a.precioSugerido != null ? ` · sugerido ${formatPesos(a.precioSugerido)}` : ''}
                </Etiqueta>
              )}
            </div>
          )}
          <div className="mt-1 font-mono text-[12.5px] text-text-2 sm:hidden">{resumenMovil}</div>
        </div>
        <div className={`hidden font-mono text-[13.5px] font-bold sm:block ${COLUMNAS_ARTICULO.precio}`}>{formatMoney(a.precio)}</div>
        <div className={`hidden sm:block ${COLUMNAS_ARTICULO.stock}`}>
          <span className={`inline-block rounded-full px-2.5 py-1 font-mono text-[12.5px] font-extrabold ${claseStock(a)}`}>{a.stock}</span>
          {a.stockMinimo > 0 && <div className="mt-0.5 text-[11.5px] text-text-3">mín. {a.stockMinimo}</div>}
        </div>
        <div className={`flex w-full flex-wrap gap-2 sm:flex-nowrap sm:justify-end sm:gap-1 ${COLUMNAS_ARTICULO.acciones}`}>
          <Accion label="Ajustar stock" onClick={onAjustar} motivo={motivoPlan} {...accion('ajustar')} icon={<path d="M7 20V4M7 4 4 7M7 4l3 3M17 4v16M17 20l-3-3M17 20l3-3" />} />
          <Accion label="Movimientos" onClick={onMovimientos} {...accion('movimientos')} icon={<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2" />} />
          <Accion label="Editar" onClick={onEditar} motivo={motivoPlan} {...accion('editar')} icon={<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />} />
          {archivado ? (
            <Accion label="Reactivar" onClick={onReactivar} motivo={motivoArchivo} {...accion('archivo')} icon={<path d="M3 4h18v4H3zM5 8v12h14V8M12 17v-6M9 14l3-3 3 3" />} />
          ) : (
            <Accion label="Archivar" onClick={onArchivar} motivo={motivoArchivo} {...accion('archivo')} icon={<path d="M3 4h18v4H3zM5 8v12h14V8M10 12h4" />} />
          )}
          <Accion label="Eliminar" onClick={onEliminar} tone="danger" motivo={motivoEliminar} {...accion('eliminar')} icon={<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />} />
        </div>
      </div>
      {motivoVisible && (
        <p role="status" className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-[12.5px] text-text-2">{motivoVisible}</p>
      )}
    </div>
  );
};
