/** Reglas de plan en español, compartidas por las pantallas que quedan en solo lectura. */

export const PEDIR_AL_TITULAR = 'Pedile al titular que active PRO.';

/** Por qué una acción de escritura está bloqueada cuando el taller no tiene PRO. */
export const motivoSoloLectura = (seccion: 'Inventario' | 'Cobros', isAdmin: boolean) =>
  `${seccion} es PRO. Podés ver lo cargado; para sumar o editar, activá PRO.${isAdmin ? '' : ` ${PEDIR_AL_TITULAR}`}`;

/** Motivo de un alta bloqueada porque se agotó el cupo mensual del plan gratis. */
export const motivoCupoAgotado = (isAdmin: boolean) =>
  `Llegaste a las 25 reparaciones de este mes en el plan gratis. ${isAdmin ? 'Activá PRO para seguir cargando.' : PEDIR_AL_TITULAR}`;
