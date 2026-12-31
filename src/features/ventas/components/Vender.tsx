import { useRef, useState } from 'react';
import { getApiErrorBody } from '../../../api/errors';
import { AjusteStockModal } from '../../../components/AjusteStockModal';
import { Modal } from '../../../components/Modal';
import { btnPrimary, card } from '../../../components/ui';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { authStore, isChargeSessionCurrent } from '../../../store/auth.store';
import { cuentaVentaStore, type ArticuloVendible, type LineaVenta } from '../../../store/cuentaVenta.store';
import { formatMoney } from '../../../utils/format';
import { chargeAccount, chargeGeneration } from '../../../utils/pendingCharge';
import { getErrorMessage } from '../../../utils/toast';
import { useAnularVentaMutation, useVenderMutation } from '../api/ventas.mutations';
import { useLecturaDeArticulos, useVendiblesQuery } from '../api/ventas.queries';
import { MAX_LINEAS, totalDe } from '../calculos';
import type { VentaCreate } from '../types';
import { ArticuloSueltoModal } from './ArticuloSueltoModal';
import { CuentaVenta, type ErrorCobro } from './CuentaVenta';
import { Estanteria } from './Estanteria';
import { limpiarTexto } from '../../../utils/texto';

/** Un código de barras tiene seis dígitos o más; menos que eso es alguien buscando. */
const ES_CODIGO = /^\d{6,}$/;
const CUENTA_LLENA = `Entran hasta ${MAX_LINEAS} artículos distintos por venta. Cobrá esta y seguí en otra.`;

const pedidoDe = ({ operacionId, metodo, referencia, lineas }: ReturnType<typeof cuentaVentaStore.getState>): VentaCreate | null => (metodo ? {
  operacionId,
  metodo,
  ...(metodo !== 'EFECTIVO' && limpiarTexto(referencia) ? { referencia: limpiarTexto(referencia) } : {}),
  items: lineas.map(({ articuloId, nombre, cantidad, precio }) => ({
    ...(articuloId === null ? { nombre } : { articuloId }), cantidad, precio: precio || 0,
  })),
} : null);

/** Vender: tocar o escanear lo que lleva, cobrar y, si hubo un error, deshacer. */
export const Vender = () => {
  const cuenta = cuentaVentaStore();
  const { lineas, ultima } = cuenta;
  const escritorio = useMediaQuery('(min-width: 1024px)');
  const [q, setQ] = useState('');
  const buscado = useDebouncedValue(q.trim(), 300);
  const vendibles = useVendiblesQuery(buscado);
  const { encontrar, leer } = useLecturaDeArticulos();
  const vender = useVenderMutation();
  const anular = useAnularVentaMutation();
  const [avisoBusqueda, setAvisoBusqueda] = useState<string | null>(null);
  const [avisoCuenta, setAvisoCuenta] = useState<string | null>(null);
  const [error, setError] = useState<ErrorCobro | null>(null);
  const [cuentaAbierta, setCuentaAbierta] = useState(false);
  const [sueltoAbierto, setSueltoAbierto] = useState(false);
  const [ajuste, setAjuste] = useState<{ id: number; nombre: string; stock: number } | null>(null);
  const escrito = useRef(q);

  const escribir = (texto: string) => {
    escrito.current = texto;
    setQ(texto);
    setAvisoBusqueda(null);
  };
  const limpiarAvisos = () => {
    setAvisoCuenta(null);
    setAvisoBusqueda(null);
    setError(null);
  };
  const agregar = (articulo: ArticuloVendible) => {
    limpiarAvisos();
    if (!cuenta.agregar(articulo)) setAvisoBusqueda(CUENTA_LLENA);
  };

  const onEnter = async () => {
    const texto = q.trim();
    if (!texto || vender.isPending) return;
    // Un código se borra enseguida: si no, el próximo escaneo se escribe a continuación.
    const esCodigo = ES_CODIGO.test(texto);
    if (esCodigo) escribir('');
    try {
      const { articulo, coincidencias } = await encontrar(texto);
      if (articulo) {
        agregar(articulo);
        if (escrito.current.trim() === texto) escribir('');
      } else if (coincidencias === 0) {
        setAvisoBusqueda(esCodigo ? `Ningún artículo tiene el código ${texto}.` : `Ningún artículo coincide con «${texto}».`);
      } else {
        setAvisoBusqueda(`Hay ${coincidencias} que coinciden. Tocá el que lleva.`);
        if (esCodigo) { escrito.current = texto; setQ(texto); }
      }
    } catch {
      setAvisoBusqueda('No pudimos buscarlo. Revisá la conexión y probá de nuevo.');
    }
  };

  const cobrar = async (vuelto: number) => {
    const pedido = pedidoDe(cuentaVentaStore.getState());
    const { token, isAuthenticated } = authStore.getState();
    const account = chargeAccount(token, isAuthenticated);
    if (!pedido || vender.isPending) return;
    if (!account) {
      setError({ tipo: 'mensaje', texto: 'Tu sesión venció. Volvé a entrar para cobrar.' });
      return;
    }
    const session = { account, generation: chargeGeneration() };
    limpiarAvisos();
    try {
      const venta = await vender.mutateAsync({ venta: pedido, session });
      if (!isChargeSessionCurrent(session)) return;
      cuentaVentaStore.getState().cobrada(venta, vuelto);
      escribir('');
    } catch (fallo) {
      if (!isChargeSessionCurrent(session)) return;
      const cuerpo = getApiErrorBody(fallo);
      const { articuloId, stock, numero } = cuerpo?.details ?? {};
      if (cuerpo?.code === 'STOCK_INSUFICIENTE' && typeof articuloId === 'number' && typeof stock === 'number') {
        cuenta.actualizarArticulo(articuloId, { stock });
        setError({ tipo: 'mensaje', texto: 'El stock cambió mientras armabas la cuenta. No se cobró nada: corregí lo marcado.' });
      } else if (cuerpo?.code === 'ARTICULO_ARCHIVADO' && typeof articuloId === 'number') {
        cuenta.actualizarArticulo(articuloId, { archivado: true });
        setError({ tipo: 'mensaje', texto: 'Un artículo ya no está a la venta. No se cobró nada: corregí lo marcado.' });
      } else if (cuerpo?.code === 'VENTA_OPERACION_CONFLICTO') {
        setError({ tipo: 'conflicto', numero: typeof numero === 'number' ? numero : null });
      } else if (!cuerpo?.code) {
        // Sin respuesta clara no se sabe si entró: la misma cuenta conserva su identidad y se puede reintentar.
        setError({ tipo: 'mensaje', texto: 'No pudimos confirmar el cobro. Tocá Cobrar de nuevo: si ya había entrado, no se repite.' });
      } else {
        setError({ tipo: 'mensaje', texto: getErrorMessage(fallo, 'No se pudo cobrar. Probá de nuevo.') });
      }
    }
  };

  const deshacer = async () => {
    if (!ultima || anular.isPending) return;
    setError(null);
    try {
      await anular.mutateAsync({ id: ultima.venta.id, motivo: 'Se deshizo al momento', devolverStock: true });
    } catch (fallo) {
      // Ya anulada es lo que se buscaba: pudo perderse la respuesta del primer intento.
      if (getApiErrorBody(fallo)?.code !== 'VENTA_YA_ANULADA') {
        setError({ tipo: 'mensaje', texto: getErrorMessage(fallo, 'No se pudo deshacer. Probá de nuevo.') });
        return;
      }
    }
    cuentaVentaStore.getState().recuperar();
    setAvisoCuenta(`Se deshizo la Venta N.º ${ultima.venta.numero}. Todo volvió a la cuenta para corregirlo.`);
  };

  const vaciar = () => {
    cuenta.vaciar();
    limpiarAvisos();
    setCuentaAbierta(false);
  };
  const cerrarCuenta = () => {
    setCuentaAbierta(false);
    if (ultima && lineas.length === 0) cuenta.cerrarUltima();
  };
  const cerrarAjuste = async (id: number) => {
    setAjuste(null);
    try {
      cuenta.actualizarArticulo(id, { stock: (await leer(id)).stock });
    } catch {
      // La línea conserva lo último que se supo; el servidor vuelve a controlar al cobrar.
    }
  };
  const corregirStock = ({ articuloId, nombre, stock }: LineaVenta) => {
    if (articuloId !== null) setAjuste({ id: articuloId, nombre, stock: stock ?? 0 });
  };

  const unidades = lineas.reduce((suma, { cantidad }) => suma + cantidad, 0);
  const llevados = new Map(lineas.flatMap(({ articuloId, cantidad }): [number, number][] => (articuloId === null ? [] : [[articuloId, cantidad]])));
  const contenido = (
    <CuentaVenta
      // Otra cuenta empieza sin las marcas del intento anterior.
      key={cuenta.operacionId}
      cobrando={vender.isPending}
      deshaciendo={anular.isPending}
      error={error}
      aviso={avisoCuenta}
      onCobrar={(vuelto) => void cobrar(vuelto)}
      onDeshacer={() => void deshacer()}
      onVaciar={vaciar}
      onCorregirStock={corregirStock}
      onListo={escritorio ? undefined : cerrarCuenta}
    />
  );

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Estanteria
          q={q}
          onBuscar={escribir}
          onEnter={() => void onEnter()}
          aviso={avisoBusqueda}
          articulos={vendibles.data?.content ?? []}
          total={vendibles.data?.page?.totalElements ?? 0}
          cargando={vendibles.isLoading}
          error={vendibles.error}
          onReintentar={() => void vendibles.refetch()}
          llevados={llevados}
          bloqueada={vender.isPending}
          onElegir={agregar}
          onSuelto={() => setSueltoAbierto(true)}
        />
        {escritorio && (
          <section aria-label="Cuenta" className={`${card} ofx-scroll sticky top-20 max-h-[calc(100dvh-11rem)] min-h-28 overflow-y-auto px-4 pt-3`}>{contenido}</section>
        )}
      </div>

      {!escritorio && lineas.length > 0 && (
        <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-20 mt-4">
          <button type="button" className={`${btnPrimary} min-h-13! w-full justify-between! px-4 text-[15px] shadow-lg`} onClick={() => setCuentaAbierta(true)}>
            <span>Ver la cuenta · {unidades === 1 ? '1 artículo' : `${unidades} artículos`}</span>
            <span className="font-mono font-extrabold">{formatMoney(totalDe(lineas))}</span>
          </button>
        </div>
      )}
      {!escritorio && cuentaAbierta && (
        <Modal isOpen onClose={cerrarCuenta} title="Cuenta" size="sm" bodyClassName="pb-0!" preventClose={vender.isPending || anular.isPending}>{contenido}</Modal>
      )}
      {sueltoAbierto && (
        <ArticuloSueltoModal
          onClose={() => setSueltoAbierto(false)}
          onAgregar={(nombre, precio) => {
            limpiarAvisos();
            if (!cuenta.agregarSuelto(nombre, precio)) setAvisoBusqueda(CUENTA_LLENA);
          }}
        />
      )}
      {ajuste && <AjusteStockModal articulo={ajuste} onClose={() => void cerrarAjuste(ajuste.id)} />}
    </>
  );
};
