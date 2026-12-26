const POR_FALLA = 3;
const POR_HORA = 20;
const HORA_MS = 3_600_000;

/**
 * El plan de Sentry cuenta cada aviso del mes: una pantalla que falla en cada intento lo gastaría en un rato.
 * Lo que queda afuera ya está avisado; sirve para saber que algo falla, no para contar cuántas veces.
 */
export const createReportBudget = () => {
  let desde = Date.now();
  let total = 0;
  const enviados = new Map<string, number>();

  return (falla: string): boolean => {
    if (Date.now() - desde >= HORA_MS) {
      desde = Date.now();
      total = 0;
      enviados.clear();
    }
    const veces = enviados.get(falla) ?? 0;
    if (total >= POR_HORA || veces >= POR_FALLA) return false;
    enviados.set(falla, veces + 1);
    total += 1;
    return true;
  };
};
