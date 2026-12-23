import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

/** La curva de los paneles del sistema: sale rápido y frena suave. */
const CURVA = 'cubic-bezier(.32,.72,0,1)';
const ENTRADA_MS = 340;
const SALIDA_MS = 240;
const PASO_MS = 300;
/** Soltar el panel más abajo que esto, o más rápido, lo cierra. */
const DISTANCIA_CIERRE = 110;
const VELOCIDAD_CIERRE = 0.5;

/** Las pruebas no tienen `animate`; quien pidió menos movimiento tampoco lo usa. */
const seMueve = () => typeof Element.prototype.animate === 'function'
  && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const capas = (contenido: HTMLElement | null) => {
  const viewport = contenido?.closest<HTMLElement>('[data-modal-sheet]');
  const panel = viewport?.querySelector<HTMLElement>('[data-modal-panel]');
  const fondo = viewport?.querySelector<HTMLElement>('[data-modal-backdrop]');
  const cabecera = viewport?.querySelector<HTMLElement>('[data-modal-header]');
  return viewport && panel && fondo && cabecera ? { viewport, panel, fondo, cabecera } : null;
};

/** Copia que solo se mira: sin foco, sin nombre accesible y con la lista donde estaba. */
const copiar = (original: HTMLElement) => {
  const copia = original.cloneNode(true) as HTMLElement;
  [copia, ...copia.querySelectorAll<HTMLElement>('*')].forEach((nodo) => {
    ['id', 'role', 'name', 'aria-modal', 'aria-label', 'aria-labelledby'].forEach((atributo) => nodo.removeAttribute(atributo));
  });
  copia.setAttribute('aria-hidden', 'true');
  copia.inert = true;
  copia.style.pointerEvents = 'none';
  const desplazado = original.querySelector<HTMLElement>('[data-sheet-scroller]')?.scrollTop ?? 0;
  return {
    copia,
    /** Recién dentro del documento se puede desplazar. */
    ubicar: () => {
      const lista = copia.querySelector<HTMLElement>('[data-sheet-scroller]');
      if (lista) lista.scrollTop = desplazado;
    },
  };
};

interface Options {
  /** Elemento que envuelve el contenido de cada paso, dentro de un `Modal` con `sheetHeight`. */
  contentRef: RefObject<HTMLElement | null>;
  height: string;
  step: string;
  /** El paso actual se abrió desde otro: entra por la derecha. Si no, se está volviendo. */
  forward: boolean;
  onDismiss: () => void;
}

/**
 * Movimiento de un panel que sube desde abajo. React abre, cierra y cambia de paso en el momento, y lo que se ve salir
 * es una copia: así el foco y los valores nunca esperan a una animación.
 */
export const useSheetMotion = ({ contentRef, height, step, forward, onDismiss }: Options) => {
  const arrastre = useRef(0);
  const alto = useRef<{ px: number; animacion?: Animation } | null>(null);
  const pasoAnterior = useRef<{ step: string; copia?: ReturnType<typeof copiar> }>({ step });
  const cerrar = useRef(onDismiss);

  useEffect(() => { cerrar.current = onDismiss; }, [onDismiss]);

  useLayoutEffect(() => {
    const partes = capas(contentRef.current);
    if (!partes || !seMueve()) return;
    const animaciones = [
      partes.panel.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: ENTRADA_MS, easing: CURVA }),
      partes.fondo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ENTRADA_MS, easing: 'ease-out' }),
    ];
    return () => animaciones.forEach((animacion) => animacion.cancel());
  }, [contentRef]);

  useLayoutEffect(() => {
    const partes = capas(contentRef.current);
    if (!partes || !seMueve()) return;
    const desde = alto.current?.animacion?.playState === 'running' ? partes.panel.offsetHeight : alto.current?.px;
    alto.current?.animacion?.cancel();
    const px = partes.panel.offsetHeight;
    alto.current = {
      px,
      animacion: desde && desde !== px
        ? partes.panel.animate([{ height: `${desde}px` }, { height: `${px}px` }], { duration: PASO_MS, easing: CURVA })
        : undefined,
    };
  }, [contentRef, height]);

  useLayoutEffect(() => {
    const { step: anterior, copia: foto } = pasoAnterior.current;
    pasoAnterior.current = { step };
    const contenido = contentRef.current;
    const actual = contenido?.firstElementChild;
    if (anterior === step || !foto || !contenido || !actual || !seMueve()) return;

    foto.copia.style.position = 'absolute';
    foto.copia.style.inset = '0';
    foto.copia.style.zIndex = forward ? '0' : '2';
    contenido.append(foto.copia);
    foto.ubicar();
    const opciones = { duration: PASO_MS, easing: CURVA, fill: 'both' as const };
    const lejos = { transform: 'translateX(100%)' };
    const cerca = { transform: 'translateX(-30%)' };
    const quieto = { transform: 'none' };
    const entra = actual.animate([forward ? lejos : cerca, quieto], { duration: PASO_MS, easing: CURVA });
    const sale = foto.copia.animate([quieto, forward ? cerca : lejos], opciones);
    const quitar = () => foto.copia.remove();
    sale.finished.then(quitar, quitar);
    return () => { entra.cancel(); sale.cancel(); };
  }, [contentRef, forward, step]);

  // Arrastrar desde la cabecera: la lista ya usa el dedo para desplazarse.
  useEffect(() => {
    const partes = capas(contentRef.current);
    if (!partes) return;
    const { panel, fondo, cabecera } = partes;
    let inicio: { y: number; pointerId: number } | null = null;
    let ultimo = { y: 0, t: 0 };
    let velocidad = 0;

    const mover = (dy: number) => {
      arrastre.current = dy;
      panel.style.transform = dy > 0 ? `translateY(${dy}px)` : '';
      fondo.style.opacity = dy > 0 ? String(Math.max(0, 1 - dy / panel.offsetHeight)) : '';
    };
    const alTocar = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest('button')) return;
      inicio = { y: event.clientY, pointerId: event.pointerId };
      ultimo = { y: event.clientY, t: event.timeStamp };
      velocidad = 0;
      cabecera.setPointerCapture?.(event.pointerId);
    };
    const alMover = (event: PointerEvent) => {
      if (event.pointerId !== inicio?.pointerId) return;
      const pasaron = event.timeStamp - ultimo.t;
      if (pasaron > 0) velocidad = (event.clientY - ultimo.y) / pasaron;
      ultimo = { y: event.clientY, t: event.timeStamp };
      mover(Math.max(0, event.clientY - inicio.y));
    };
    const alSoltar = (event: PointerEvent) => {
      if (event.pointerId !== inicio?.pointerId) return;
      inicio = null;
      const dy = arrastre.current;
      if (event.type === 'pointerup' && dy > 0 && (dy > DISTANCIA_CIERRE || velocidad > VELOCIDAD_CIERRE)) {
        cerrar.current();
        return;
      }
      const opacidad = fondo.style.opacity;
      mover(0);
      if (dy > 0 && seMueve()) {
        panel.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: SALIDA_MS, easing: CURVA });
        fondo.animate([{ opacity: opacidad }, { opacity: 1 }], { duration: SALIDA_MS });
      }
    };

    cabecera.addEventListener('pointerdown', alTocar);
    cabecera.addEventListener('pointermove', alMover);
    cabecera.addEventListener('pointerup', alSoltar);
    cabecera.addEventListener('pointercancel', alSoltar);
    return () => {
      cabecera.removeEventListener('pointerdown', alTocar);
      cabecera.removeEventListener('pointermove', alMover);
      cabecera.removeEventListener('pointerup', alSoltar);
      cabecera.removeEventListener('pointercancel', alSoltar);
    };
  }, [contentRef]);

  /** Se llama antes de pedirle a React que cierre; lo que devuelve muestra la salida. */
  const prepararSalida = useCallback(() => {
    const partes = capas(contentRef.current);
    if (!partes || !seMueve()) return () => undefined;
    const desde = arrastre.current;
    const { copia, ubicar } = copiar(partes.viewport);
    return () => {
      document.body.append(copia);
      ubicar();
      const panel = copia.querySelector<HTMLElement>('[data-modal-panel]');
      const fondo = copia.querySelector<HTMLElement>('[data-modal-backdrop]');
      const opciones = { duration: SALIDA_MS, easing: CURVA, fill: 'both' as const };
      fondo?.animate([{ opacity: fondo.style.opacity || 1 }, { opacity: 0 }], opciones);
      const sale = panel?.animate([{ transform: `translateY(${desde}px)` }, { transform: 'translateY(100%)' }], opciones);
      const quitar = () => copia.remove();
      if (sale) sale.finished.then(quitar, quitar);
      else quitar();
    };
  }, [contentRef]);

  /** Se llama antes de cambiar de paso, para que el actual se vea salir. */
  const prepararPaso = useCallback(() => {
    const actual = contentRef.current?.firstElementChild;
    if (actual instanceof HTMLElement && seMueve()) pasoAnterior.current.copia = copiar(actual);
  }, [contentRef]);

  return { prepararSalida, prepararPaso };
};
