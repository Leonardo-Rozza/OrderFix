import { card } from '../../../components/ui';

const EXPLICACION: { tema: string; texto: string }[] = [
  { tema: 'Lo vendido', texto: 'Suma cada venta de mostrador que registraste en el período, al precio que cobraste. Las anuladas no cuentan. Cada venta va al día y la hora de Argentina en que se hizo.' },
  { tema: 'La ganancia', texto: 'Es el precio cobrado menos el costo que tenía el artículo en el momento de la venta. Si cambiás el costo después, lo ya vendido no cambia. Lo que no tiene costo queda afuera y te avisamos. No resta comisiones, impuestos ni gastos.' },
  { tema: 'La comparación', texto: 'Un mes se compara con los mismos días del mes anterior; otras fechas, con los días justo antes. Si el período sigue en curso, el anterior se corta a la misma hora. No se compara con fechas en las que todavía no registrabas ventas.' },
  { tema: 'El día que más se vende', texto: 'Es un promedio que cuenta también los días sin ventas. No incluye el día de hoy, porque no terminó, ni los días de antes de tu primera venta.' },
  { tema: 'La recomendación de compra', texto: 'Mira lo que salió del stock en ventas y reparaciones en los últimos 60 días, cuánto queda, el mínimo que cargaste y lo que tarda tu proveedor. Pide al menos 14 días de historia y salidas en 3 días distintos. No sabe de pedidos ya hechos, temporadas ni promociones: la decisión es tuya.' },
  { tema: 'Lo que no se mueve', texto: 'Artículos con 30 días o más en stock y ninguna salida registrada.' },
  { tema: 'Los decimales', texto: 'Las cuentas se hacen con centavos. En las cifras de arriba redondeamos al peso solo para mostrarlas.' },
];

/** De dónde sale cada número, para poder comprobarlo. */
export const ComoSeCalcula = () => (
  <details className={`${card} px-4 sm:px-5`}>
    <summary className="flex min-h-12 cursor-pointer items-center rounded-md text-[14px] font-bold text-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ring)]">Cómo se calculan estos números</summary>
    <dl className="grid gap-x-8 gap-y-4 pb-5 pt-1 lg:grid-cols-2">
      {EXPLICACION.map(({ tema, texto }) => (
        <div key={tema}>
          <dt className="text-[13.5px] font-bold text-text">{tema}</dt>
          <dd className="mt-0.5 max-w-prose text-[13px] text-text-2">{texto}</dd>
        </div>
      ))}
    </dl>
  </details>
);
