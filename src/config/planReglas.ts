/** Reglas de plan en español, compartidas por las pantallas que quedan en solo lectura. */

export const PEDIR_AL_TITULAR = 'Pedile al titular que active PRO.';

/** Reparaciones por mes del plan gratis: el límite que queda al terminar la prueba. */
export const LIMITE_REPARACIONES_FREE = 25;

/** Motivo corto de una acción bloqueada por solo lectura; la explicación larga vive en el aviso de la pantalla. */
export const motivoSoloLectura = (isAdmin: boolean) =>
  isAdmin ? 'Solo lectura: activá PRO para editar.' : 'Solo lectura: pedile al titular que active PRO.';

/** Motivo de un alta bloqueada porque se agotó el cupo mensual del plan gratis. */
export const motivoCupoAgotado = (isAdmin: boolean) =>
  `Llegaste a las ${LIMITE_REPARACIONES_FREE} reparaciones de este mes en el plan gratis. ${isAdmin ? 'Activá PRO para seguir cargando.' : PEDIR_AL_TITULAR}`;
