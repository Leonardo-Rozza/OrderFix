export type NumerosTab = 'cobros' | 'ganancias';

export const TABS: readonly NumerosTab[] = ['cobros', 'ganancias'];
export const ETIQUETAS: Record<NumerosTab, string> = { cobros: 'Cobros', ganancias: 'Ganancias' };

export const tabId = (tab: NumerosTab) => `numeros-tab-${tab}`;
export const panelId = (tab: NumerosTab) => `numeros-panel-${tab}`;
export const rutaDeTab = (tab: NumerosTab) => `/numeros/${tab}`;
export const esTab = (valor: string | undefined): valor is NumerosTab => TABS.includes(valor as NumerosTab);
