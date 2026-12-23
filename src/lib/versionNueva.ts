/**
 * Detecta que se publicó otra versión mientras la app estaba abierta. Compara el archivo principal con el que arrancó
 * esta página y el que entrega hoy el sitio: su nombre cambia en cada publicación con cambios. Solo le pregunta al
 * hosting de la web, nunca al backend.
 */
const PRINCIPAL = /<script[^>]*\ssrc="(\/assets\/index-[\w-]+\.js)"/;
/** Volver a la pestaña no pregunta más seguido que esto. */
const ESPERA_MS = 5 * 60_000;
/** Con la app siempre a la vista, cada cuánto pregunta. */
const INTERVALO_MS = 30 * 60_000;

let hayVersionNueva = false;
let ultimaConsulta = 0;
const avisar = new Set<() => void>();

/** En desarrollo no hay archivo principal y no se pregunta nada. */
const versionAbierta = () => document.querySelector('script[type="module"][src^="/assets/index-"]')?.getAttribute('src');

const consultar = async () => {
  const abierta = versionAbierta();
  if (!abierta || hayVersionNueva || document.visibilityState !== 'visible' || Date.now() - ultimaConsulta < ESPERA_MS) return;
  ultimaConsulta = Date.now();
  try {
    const respuesta = await fetch('/login', { cache: 'no-store', credentials: 'omit' });
    const publicada = respuesta.ok ? (await respuesta.text()).match(PRINCIPAL)?.[1] : undefined;
    if (!publicada || publicada === abierta) return;
    hayVersionNueva = true;
    avisar.forEach((callback) => callback());
  } catch {
    // Sin conexión no se sabe si hay otra versión: se vuelve a probar más tarde.
  }
};

export const observarVersion = (callback: () => void) => {
  if (ultimaConsulta === 0) ultimaConsulta = Date.now();
  avisar.add(callback);
  const consultarSinEsperar = () => void consultar();
  document.addEventListener('visibilitychange', consultarSinEsperar);
  const intervalo = window.setInterval(consultarSinEsperar, INTERVALO_MS);
  return () => {
    avisar.delete(callback);
    document.removeEventListener('visibilitychange', consultarSinEsperar);
    window.clearInterval(intervalo);
  };
};

export const leerVersionNueva = () => hayVersionNueva;

export const recargarPagina = () => window.location.reload();

/** Solo para pruebas: el estado vive fuera de React para sobrevivir al cambio de página. */
export const resetVersionNueva = () => {
  hayVersionNueva = false;
  ultimaConsulta = 0;
};
