import { LIMITE_REPARACIONES_FREE } from '../../config/planReglas';
import { CAPTURES, type Capture } from '../public-site/captures';

/** Module copy (es-AR), derived from config/moduleInfo.ts and the screens themselves. */

export interface ModuleSection {
  id: string;
  title: string;
  intro: string;
  points: string[];
  /** Said in words next to the title. */
  pro?: boolean;
  captures?: Capture[];
  /** One short line per capture, for modules that show several. */
  captions?: string[];
}

export const MODULES: ModuleSection[] = [
  {
    id: 'inicio',
    title: 'Inicio',
    intro: 'Abrís la app y sabés cómo está el taller sin revisar orden por orden.',
    points: [
      'Cada equipo cuelga como una etiqueta en la etapa en la que está.',
      'Arriba de la lista queda lo que conviene resolver: atrasadas, clientes por avisar, equipos sin retirar y presupuestos sin respuesta.',
      'Las últimas reparaciones que ingresaron, a mano.',
      'Los importes los ven solo los administradores.',
    ],
    captures: [CAPTURES.inicio],
  },
  {
    id: 'reparaciones',
    title: 'Reparaciones',
    intro: 'Cada equipo tiene su orden, con su cliente, desde que entra hasta que se lo llevan.',
    points: [
      'Las ves por etapas, para moverlas hasta la entrega, o en una lista que podés buscar y ordenar.',
      'Al ingresarla anotás los accesorios que deja, los riesgos, el técnico y la garantía.',
      'Los repuestos y sus costos se cargan dentro de cada reparación.',
      `El plan gratis permite cargar hasta ${LIMITE_REPARACIONES_FREE} por mes.`,
    ],
    captures: [CAPTURES.etapas, CAPTURES.detalle],
    captions: ['El tablero por etapas.', 'La ficha de una reparación.'],
  },
  {
    id: 'presupuestos',
    title: 'Presupuestos',
    intro: 'El precio queda por escrito y la respuesta del cliente también, en lugar de perderse en llamadas y audios.',
    points: [
      'Armás el presupuesto por ítems, con cantidad, precio y fecha de validez.',
      'El cliente lo aprueba o lo rechaza desde su link de seguimiento.',
      'La orden muestra si respondió y si fue el cliente quien lo hizo.',
      'Si cambia el precio, volvés a presupuestar sobre la misma reparación.',
    ],
  },
  {
    id: 'seguimiento',
    title: 'Seguimiento',
    intro: 'Tu cliente mira el estado desde su celular, así no tiene que llamarte para preguntar si ya está.',
    points: [
      'Le pasás un link: no tiene que crear una cuenta ni instalar nada.',
      'Ve el estado, la fecha de ingreso, la entrega estimada y el presupuesto.',
      'Si cargaste el teléfono del taller, te puede escribir o llamar desde ahí.',
      '«Por avisar» junta a los clientes que esperan noticias: abrís WhatsApp o marcás el aviso a mano.',
    ],
    captures: [CAPTURES.mSeguimiento],
  },
  {
    id: 'clientes-y-equipos',
    title: 'Clientes y equipos',
    intro: 'Cuando alguien vuelve, ya tenés quién es y qué te trajo antes.',
    points: [
      'De cada cliente: nombre, teléfono, última visita y su ficha.',
      'De cada equipo: marca, modelo, serie o IMEI y de quién es.',
      'Al cargarlo te sugiere marcas y modelos conocidos, y si no está lo escribís.',
      'Podés buscar, ordenar, filtrar por tipo y abrir las reparaciones de cada equipo.',
      'No se puede eliminar un cliente con equipos ni un equipo con reparaciones.',
    ],
  },
  {
    id: 'numeros',
    title: 'Números',
    intro: 'Cuánto entró, cuánto ganaste y qué se vende, de un mes o de las fechas que elijas.',
    points: [
      'Ganancias cuenta las reparaciones entregadas, con el costo de sus repuestos, y la compara con el mes anterior sumándole la inflación del Banco Central. La ganancia de las ventas de mostrador se ve aparte.',
      'Cobros son los pagos que registraste, separados por método, con tus datos para cobrar y un resumen digital para el cliente. Registrar cobros está incluido en PRO.',
      'En Cobros también ves lo que salió: cuánto entró, cuánto salió y la diferencia.',
      'Productos muestra qué se vendió más y qué menos, qué días vendés más y una recomendación de compra estimada con tus propios datos. El resumen lo podés mandar por WhatsApp al taller.',
      'La ganancia no resta gastos como alquiler o sueldos. No es un balance contable ni confirma acreditaciones.',
    ],
    captures: [CAPTURES.ganancias, CAPTURES.cobros, CAPTURES.productos],
    captions: ['Ganancias de un mes.', 'Cobros por método de pago, y lo que entró y salió.', 'Lo que se vendió en el mostrador.'],
  },
  {
    id: 'inventario',
    title: 'Inventario',
    intro: 'Sabés qué repuestos tenés antes de prometer una fecha.',
    pro: true,
    points: [
      'Stock de cada artículo, con aviso cuando llega al mínimo.',
      'Si ya tenés tu lista en Excel, la subís como está: elegís qué es cada columna y ves qué se carga antes de guardar.',
      'Al sumar stock podés anotar lo que te costó y, si querés, el precio de venta lo acompaña.',
      'Si comprás en dólares, usás el oficial del Banco Central o el que te cobra tu proveedor.',
      'Con un recargo cargado, la app sugiere el precio y junta los que quedaron atrasados.',
      'Lo que ya usaste en una reparación se archiva y sigue en su historial.',
    ],
    captures: [CAPTURES.inventario],
  },
  {
    id: 'ventas',
    title: 'Ventas de mostrador',
    intro: 'Fundas, cargadores, vidrios: lo que vendés sin abrir una reparación.',
    pro: true,
    points: [
      'Tocás lo que lleva o pasás un lector de códigos, y el stock se descuenta al cobrar.',
      'También podés vender algo que no está en el inventario, con su nombre y su precio.',
      'En efectivo te dice cuánto vuelto dar. Si te equivocaste, deshacés la venta en el momento.',
      'Cada venta queda en Cobros con quién la hizo, y su ganancia se ve aparte de la de las reparaciones.',
      'En Números, la pestaña Productos te dice qué se vende y qué conviene reponer.',
      'No emite facturas ni procesa pagos.',
    ],
    captures: [CAPTURES.ventas],
  },
  {
    id: 'salidas',
    title: 'Salidas',
    intro: 'Lo que comprás, pagás o retirás también queda anotado.',
    pro: true,
    points: [
      'Registrás mercadería, envíos, alquiler, sueldos o un retiro, con el medio de pago y el día.',
      'Ves cuánto salió en el mes y en qué.',
      'En Cobros se comparan: cuánto entró, cuánto salió y la diferencia.',
      'Un empleado puede registrar un gasto del día; los sueldos y los retiros los registra y los ve solo el titular.',
      'Si algo se cargó mal, se anula con el motivo y queda a la vista.',
      'No paga por vos ni se conecta con tu banco.',
    ],
    captures: [CAPTURES.salidas],
  },
  {
    id: 'cierre-caja',
    title: 'Cierre de caja',
    intro: 'Contás el efectivo y sabés si coincide con lo que registraste.',
    pro: true,
    points: [
      'Te dice cuánto efectivo tendría que haber, sumando los cobros y restando las salidas.',
      'Al cerrar ves si coincide, si falta o si sobra, y anotás por qué.',
      'Podés dejar una parte para empezar el día siguiente y retirar el resto.',
      'Si lo que faltó aparece otro día, se cierra de nuevo y queda compensado.',
      'También puede cerrar un empleado: ve el resultado y sus propios cierres. El titular ve todos.',
      'Cada cierre queda en el historial con quién contó. Si estaba mal, se anula con el motivo.',
      'Solo cuenta el efectivo que registrás: no se conecta con tu banco ni con Mercado Pago.',
    ],
    captures: [CAPTURES.cierre],
  },
  {
    id: 'empleados',
    title: 'Empleados',
    intro: 'Cada persona del taller entra con su cuenta, sin compartir la contraseña del titular.',
    pro: true,
    points: [
      'El titular invita a un empleado y este crea su contraseña desde el email.',
      'Podés desactivar a quien ya no trabaja con vos.',
      'Cada reparación puede tener un técnico asignado.',
      'Las ganancias las ven solo los administradores.',
    ],
  },
  {
    id: 'exportacion',
    title: 'Exportación',
    intro: 'Tu información sale de la app cuando la necesitás, para guardarla o para trabajarla.',
    points: [
      'Respaldo ZIP con los datos del taller: lo solicitás, se prepara y lo descargás antes de que venza.',
      'Reporte Excel con las hojas Clientes, Órdenes, Cobros, Presupuestos y Salidas, del mes actual, del anterior o de todo.',
      'Solo el titular con el email verificado puede pedirlos, confirmando que es él.',
      'No incluyen contraseñas, PIN ni patrones de desbloqueo.',
    ],
  },
];
