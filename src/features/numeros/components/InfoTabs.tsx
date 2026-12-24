import { InfoPopover } from '../../../components/InfoPopover';

/** "¿Qué incluye?" of the Cobros tab: its text depends on whether the person sees a period or only today. */
export const InfoCobros = ({ soloHoy }: { soloHoy: boolean }) => (
  <InfoPopover label="¿Qué incluye Cobros?" title="Qué muestra Cobros">
    Incluye solo cobros registrados manualmente en OrdenFix {soloHoy ? 'hoy.' : 'durante el período seleccionado.'}{' '}
    Son los de reparaciones y los de ventas de mostrador.
    No es un balance contable, no representa el saldo de una cuenta bancaria o billetera ni confirma acreditaciones reales.
    No contempla egresos, gastos ni comisiones; el efectivo también depende de lo que registre el taller.
  </InfoPopover>
);

export const InfoProductos = () => (
  <InfoPopover label="¿Qué incluye Productos?" title="Qué cuenta Productos">
    Lo vendido son las ventas de mostrador del período, sin las anuladas. Lo usado como repuesto en reparaciones se muestra aparte y no suma como venta.
    «Qué volver a comprar» es una estimación: mira cuánto salió del stock en los últimos 60 días, cuánto queda, el mínimo de cada artículo y lo que tarda tu proveedor.
    No tiene en cuenta fechas especiales ni compras que ya pediste y no cargaste.
  </InfoPopover>
);

export const InfoGanancias = () => (
  <InfoPopover label="¿Qué incluye Ganancias?" title="Qué cuenta Ganancias">
    Acá se cuentan los trabajos entregados, no el dinero cobrado: eso está en Cobros.
    Las ventas de mostrador van aparte, abajo, y no entran en la comparación con el mes anterior.
    Tampoco se restan gastos fijos como alquiler y sueldos.
  </InfoPopover>
);
