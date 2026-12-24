import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router';
import { useFunciones } from '../../../api/queries/suscripcion.queries';
import type { MonedaCosto } from '../../../components/CostoConMoneda';
import { ErrorState } from '../../../components/ErrorState';
import { PageHeader } from '../../../components/PageHeader';
import { PreciosConfigModal } from '../../../components/PreciosConfigModal';
import { btnGhost, btnPrimary, card } from '../../../components/ui';
import { useConfigPrecios } from '../../../hooks/useConfigPrecios';
import { usePrecioConCosto } from '../../../hooks/usePrecioConCosto';
import { DashboardLayout } from '../../../layouts/DashboardLayout';
import { useAuth } from '../../../store/auth.store';
import { getErrorMessage } from '../../../utils/toast';
import { useImportarExcelMutation, useLeerExcelMutation, useRevisarExcelMutation } from '../api/importacion.mutations';
import { parecenTitulos, problemaDelArchivo, resumenDeCarga } from '../calculos';
import { ElegirArchivo } from '../components/ElegirArchivo';
import { ElegirColumnas } from '../components/ElegirColumnas';
import { RevisarFilas } from '../components/RevisarFilas';
import type { ColumnasElegidas, FilaRevisada, LecturaExcel, OpcionesImportacion, ResultadoImportacion } from '../types';

const NADIE: ReadonlySet<number> = new Set();

interface Preparado {
  archivo: File;
  lectura: LecturaExcel;
  columnas: ColumnasElegidas;
  sumarAlNombre: number[];
  moneda: MonedaCosto;
}

const Importador = () => {
  const [preparado, setPreparado] = useState<Preparado | null>(null);
  const [filas, setFilas] = useState<FilaRevisada[] | null>(null);
  const [omitidas, setOmitidas] = useState(NADIE);
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [configAbierta, setConfigAbierta] = useState(false);
  const [cambiarPrecio, setCambiarPrecio] = usePrecioConCosto();
  const { recargo } = useConfigPrecios(true);
  const leer = useLeerExcelMutation();
  const revisar = useRevisarExcelMutation();
  const importar = useImportarExcelMutation();
  const pasoRef = useRef<HTMLDivElement>(null);
  const paso = resultado ? 'listo' : filas ? 'revision' : preparado ? 'columnas' : 'archivo';

  // Cada paso reemplaza al anterior: el foco y la vista van a su comienzo.
  const pasoAnterior = useRef(paso);
  useEffect(() => {
    if (pasoAnterior.current === paso) return;
    pasoAnterior.current = paso;
    pasoRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [paso]);

  const abrir = async (archivo: File, hoja?: number) => {
    setError(null);
    const problema = problemaDelArchivo(archivo);
    if (problema) {
      setError(problema);
      return;
    }
    try {
      // Una copia en memoria: si lo guardan en Excel mientras tanto, el navegador ya no deja leer el original.
      const copia = hoja === undefined ? new File([await archivo.arrayBuffer()], archivo.name, { type: archivo.type }) : archivo;
      const lectura = await leer.mutateAsync({ archivo: copia, hoja });
      const { moneda, sumarAlNombre, ...columnas } = lectura.propuesta;
      setPreparado({ archivo: copia, lectura, columnas, sumarAlNombre, moneda });
    } catch (causa) {
      setError(getErrorMessage(causa, 'No pudimos leer el archivo. Probá de nuevo.'));
    }
  };

  const opciones = ({ lectura, columnas, sumarAlNombre, moneda }: Preparado, conPrecio: boolean): OpcionesImportacion =>
    ({ ...columnas, sumarAlNombre, hoja: lectura.hoja, moneda, cambiarPrecio: conPrecio, omitir: [] });

  const pedirRevision = async (conPrecio = cambiarPrecio): Promise<FilaRevisada[] | null> => {
    if (!preparado) return null;
    setError(null);
    try {
      const revisadas = await revisar.mutateAsync({ archivo: preparado.archivo, opciones: opciones(preparado, conPrecio) });
      setFilas(revisadas);
      return revisadas;
    } catch (causa) {
      setError(getErrorMessage(causa, 'No pudimos revisar el archivo. Probá de nuevo.'));
      return null;
    }
  };

  // Solo la primera vez: después manda lo que marcó la persona.
  const primeraRevision = async () => {
    const revisadas = await pedirRevision();
    if (preparado && revisadas) setOmitidas(new Set(parecenTitulos(revisadas, preparado.columnas)));
  };

  const cargar = async () => {
    if (!preparado) return;
    setError(null);
    try {
      setResultado(await importar.mutateAsync({
        archivo: preparado.archivo,
        opciones: { ...opciones(preparado, cambiarPrecio), omitir: [...omitidas] },
      }));
    } catch (causa) {
      setError(getErrorMessage(causa, 'No pudimos cargar los artículos. No se guardó ninguno: probá de nuevo.'));
    }
  };

  const empezar = () => {
    setPreparado(null);
    setFilas(null);
    setOmitidas(NADIE);
    setResultado(null);
    setError(null);
  };

  return (
    <div ref={pasoRef} tabIndex={-1} className="outline-none">
      {resultado ? (
        <Listo resultado={resultado} onOtro={empezar} />
      ) : filas ? (
        <RevisarFilas
          filas={filas}
          titulos={preparado ? parecenTitulos(filas, preparado.columnas) : []}
          conCosto={preparado?.columnas.costo != null}
          nombreCompleto={(preparado?.sumarAlNombre.length ?? 0) > 0}
          omitidas={omitidas}
          onOmitir={setOmitidas}
          cambiarPrecio={cambiarPrecio}
          // La respuesta se guarda recién cuando la revisión la muestra: lo que se ve es lo que se carga.
          onCambiarPrecio={async (conPrecio) => { if (await pedirRevision(conPrecio)) setCambiarPrecio(conPrecio); }}
          recargo={recargo}
          onDefinirRecargo={() => setConfigAbierta(true)}
          actualizando={revisar.isPending}
          guardando={importar.isPending}
          error={error}
          onVolver={() => { setFilas(null); setOmitidas(NADIE); setError(null); }}
          onCargar={() => void cargar()}
        />
      ) : preparado ? (
        <ElegirColumnas
          archivo={preparado.archivo.name}
          lectura={preparado.lectura}
          columnas={preparado.columnas}
          sumadas={preparado.sumarAlNombre}
          moneda={preparado.moneda}
          ocupado={leer.isPending || revisar.isPending}
          revisando={revisar.isPending}
          error={error}
          onHoja={(hoja) => void abrir(preparado.archivo, hoja)}
          onColumna={(campo, columna) => setPreparado({
            ...preparado,
            columnas: { ...preparado.columnas, [campo]: columna },
            sumarAlNombre: preparado.sumarAlNombre.filter((sumada) => sumada !== columna),
          })}
          onSumadas={(sumarAlNombre) => setPreparado({ ...preparado, sumarAlNombre })}
          onMoneda={(moneda) => setPreparado({ ...preparado, moneda })}
          onOtroArchivo={empezar}
          onRevisar={() => void primeraRevision()}
        />
      ) : (
        <ElegirArchivo leyendo={leer.isPending} error={error} onArchivo={(archivo) => void abrir(archivo)} />
      )}
      <PreciosConfigModal isOpen={configAbierta} onClose={() => { setConfigAbierta(false); void pedirRevision(); }} />
    </div>
  );
};

const Listo = ({ resultado, onOtro }: { resultado: ResultadoImportacion; onOtro: () => void }) => {
  const { titulo, detalle } = resumenDeCarga(resultado);
  return (
    <section className={`${card} max-w-2xl space-y-4 p-5`} aria-labelledby="importar-listo">
      <h2 id="importar-listo" className="text-[18px] font-bold text-text">{titulo}</h2>
      {detalle.length > 0 && <ul className="space-y-1 text-[14px] text-text-2">{detalle.map((parte) => <li key={parte}>{parte}.</li>)}</ul>}
      <div className="flex flex-wrap gap-3">
        <Link to="/inventario" className={btnPrimary}>Ver el inventario</Link>
        <button type="button" className={btnGhost} onClick={onOtro}>Cargar otro archivo</button>
      </div>
    </section>
  );
};

/** Artículos desde el Excel del taller: elegir el archivo, confirmar las columnas, revisar y recién ahí guardar. */
export const ImportarArticulosPage = () => {
  const { isAdmin } = useAuth();
  const { inventario, isLoading, isError, refetch } = useFunciones();
  // Es del dueño (hay costos) y del plan PRO: Inventario explica cada caso.
  if (!isAdmin || (!inventario && !isLoading && !isError)) return <Navigate to="/inventario" replace />;
  return (
    <DashboardLayout title="Cargar desde Excel" ownHeading>
      <div className="space-y-4">
        <PageHeader title="Cargar desde Excel" back={{ to: '/inventario', label: 'Inventario' }} />
        {isLoading ? <div role="status" aria-label="Cargando" className="ofx-skel h-40 rounded-2xl" />
          : isError ? <ErrorState onRetry={() => void refetch()} message="No pudimos comprobar tu plan." />
            : <Importador />}
      </div>
    </DashboardLayout>
  );
};
