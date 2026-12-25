/**
 * "¿Qué incluye?" of each module: what the page lists, what counts and what it does not do.
 * Números has one here; each of its tabs (Cobros, Ganancias, Productos) keeps its own next to the tab, because Cobros' text depends on the period.
 * Rule: every module page has one (see CONVENTIONS.md).
 */
export const MODULE_INFO = {
  numeros: {
    title: 'Qué muestra Números',
    text: 'Acá ves cuánto entró y cuánto dejaron las reparaciones, de un mes o de las fechas que elijas; el período es el mismo en las tres pestañas. Cobros son los pagos que registraste, de reparaciones y de ventas; Ganancias cuenta las reparaciones entregadas, se hayan cobrado o no, con el costo de sus repuestos, y muestra aparte las ventas de mostrador. Productos dice qué se vende más y menos, una recomendación de compra estimada con tus datos y qué no se mueve. Las salidas que registres se comparan con lo cobrado en Cobros; de la ganancia no se restan gastos como alquiler o sueldos.',
  },
  inicio: {
    title: 'Qué muestra Inicio',
    text: 'Es el resumen del taller: cuántas reparaciones hay en cada etapa, qué conviene resolver primero (atrasadas, clientes por avisar, equipos sin retirar, presupuestos sin respuesta) y las últimas que ingresaron. Los importes los ven solo los administradores. Acá no se edita nada: para cargar o cambiar una reparación, andá a Reparaciones.',
  },
  reparaciones: {
    title: 'Qué muestra Reparaciones',
    text: 'Acá están las reparaciones del taller: en etapas, para moverlas hasta la entrega, o en una lista que podés buscar y ordenar. Cada reparación es de un equipo y de un cliente. «Por avisar» junta a los clientes que esperan noticias tuyas. Los repuestos y los costos se cargan dentro de cada reparación.',
  },
  clientes: {
    title: 'Qué muestra Clientes',
    text: 'Acá están las personas que te traen equipos: nombre, teléfono y última visita. Podés buscar, ordenar y abrir la ficha de cada una. Un cliente solo se puede eliminar si no tiene equipos.',
  },
  equipos: {
    title: 'Qué muestra Equipos',
    text: 'Acá están los equipos que pasaron por el taller: marca, modelo, serie o IMEI y de qué cliente son. Al cargar uno, te sugerimos marcas y modelos conocidos; si el tuyo no está, lo escribís. Podés filtrar por tipo y ver las reparaciones de cada uno. Un equipo solo se puede eliminar si no tiene reparaciones, y eso lo hace un administrador.',
  },
  repuestos: {
    title: 'Qué muestra Repuestos',
    text: 'Acá están los repuestos que cargaste, con su precio y la reparación a la que pertenecen; los que no tienen reparación figuran como «Sin asociar». No lleva el stock: eso es Inventario.',
  },
  inventario: {
    title: 'Qué muestra Inventario',
    text: 'Acá llevás el stock de tus artículos. Stock bajo son los que llegaron a su mínimo (con mínimo 0 no avisa). Los archivados salen de la lista y no se pueden vender ni elegir como repuesto, pero siguen en sus reparaciones y ventas. Un artículo ya usado no se puede eliminar: solo archivar. Un administrador puede cargar todos juntos desde un Excel y, al sumar stock, actualizar lo que costaron. El precio de venta de un artículo ya cargado solo lo cambia el titular del taller. Es parte del plan PRO.',
  },
  ventas: {
    title: 'Qué hace Ventas',
    text: 'Acá vendés lo que no es una reparación: fundas, cargadores, vidrios. Lo que sale del inventario descuenta stock; también podés vender un artículo suelto, que no lo toca. Cada venta queda en Cobros y su ganancia va aparte de la de las reparaciones. No emite factura ni procesa pagos: registra lo que ya cobraste. Es parte del plan PRO.',
  },
  salidas: {
    title: 'Qué hace Salidas',
    text: 'Acá registrás lo que sale del taller: mercadería, envíos, alquiler, sueldos o lo que retirás. En Cobros ves cuánto entró, cuánto salió y la diferencia. Una compra no suma stock (eso se carga en Inventario) y las salidas no cambian tu ganancia: ahí el costo de cada repuesto ya se cuenta cuando lo usás o lo vendés. No se editan ni se borran: si hay un error, se anulan con el motivo. Los sueldos y los retiros los registra solo el titular, y un empleado ve solo las suyas de hoy. No paga nada ni se conecta con tu banco. Es parte del plan PRO.',
  },
  cierreCaja: {
    title: 'Qué hace Cierre de caja',
    text: 'Acá comparás el efectivo que contás con el que tendría que haber: lo que quedó en el conteo anterior, más los cobros en efectivo, menos las salidas en efectivo. Transferencias, tarjetas y MercadoPago no entran. Cerrás cuando querés, y cada cierre cuenta desde el anterior, aunque hayan pasado varios días. El resultado depende de que esté todo registrado: si falta anotar un cobro, va a sobrar. Quien cierra ve si falta o sobra, para volver a contar o anotar qué pasó. Si algo que faltó aparece otro día, se pone en la caja y se cierra de nuevo: queda compensado. Un empleado ve sus propios cierres; un administrador, todos. Un cierre no se edita: si está mal, se anula el último con el motivo. Es parte del plan PRO.',
  },
  empleados: {
    title: 'Qué muestra Empleados',
    text: 'Acá gestionás a las personas que usan el taller con vos: si están activas y si ya confirmaron el email. Solo el titular puede invitar o desactivar empleados. Un empleado nuevo recibe un email para crear su contraseña. Sumar empleados es parte del plan PRO.',
  },
} as const;

export type ModuleKey = keyof typeof MODULE_INFO;
