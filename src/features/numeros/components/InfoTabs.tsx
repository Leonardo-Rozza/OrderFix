import { InfoPopover } from '../../../components/InfoPopover';

/** "¿Qué incluye?" of the Cobros tab: its text depends on whether the person sees a period or only today. */
export const InfoCobros = ({ soloHoy }: { soloHoy: boolean }) => (
  <InfoPopover label="¿Qué incluye Cobros?" title="Qué muestra Cobros">
    Incluye solo cobros registrados manualmente en OrdenFix {soloHoy ? 'hoy.' : 'durante el período seleccionado.'}{' '}
    No es un balance contable, no representa el saldo de una cuenta bancaria o billetera ni confirma acreditaciones reales.
    No contempla egresos, gastos ni comisiones; el efectivo también depende de lo que registre el taller.
  </InfoPopover>
);

export const InfoGanancias = () => (
  <InfoPopover label="¿Qué incluye Ganancias?" title="Qué cuenta Ganancias">
    Acá se cuentan los trabajos entregados, no el dinero cobrado: eso está en Cobros.
    Tampoco se restan gastos fijos como alquiler y sueldos.
  </InfoPopover>
);
