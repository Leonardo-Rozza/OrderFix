/**
 * WhatsApp se abre en una pestaña que se crea en el click (gesto del usuario, si no el navegador
 * la bloquea) y se redirige cuando el backend devuelve la URL.
 */
export const abrirPestanaVacia = (): Window | null => window.open('', '_blank');

/** Redirige la pestaña; sin pestaña (popup bloqueado) navega esta misma; sin URL la cierra. */
export const irAWhatsapp = (ventana: Window | null | undefined, url: string | undefined): void => {
  if (!url) {
    ventana?.close();
    return;
  }
  if (ventana) ventana.location.href = url;
  else window.location.href = url;
};
