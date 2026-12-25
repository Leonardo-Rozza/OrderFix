import { useCallback, useEffect, useRef, useState } from 'react';
import { conCodigoDeAyuda } from '../api/supportCode';
import { Navigate } from 'react-router';
import { AccountExportError, downloadAccountExport, getAccountExportStatus, getCurrentAccountExport,
  reauthenticateExport, requestAccountExport, saveExportDownload,
  type AccountExportStatus, type CurrentAccountExport } from '../api/accountExport';
import { ExportReauthForm } from '../components/ExportReauthForm';
import type { ReauthSecret } from '../features/google-auth/contract';
import { btnGhost, btnPrimary, card } from '../components/ui';
import { useRetryAfter } from '../hooks/useRetryAfter';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { PageHeader } from '../components/PageHeader';
import { useAccountProfile } from '../router/accountProfile';
import { authStore } from '../store/auth.store';
import { formatDateTime } from '../utils/format';
import { sessionKey } from '../utils/jwt';
import { exportPeriodLabel, exportPeriodOptions, type ExportPeriod } from '../utils/exportPeriod';
import { isGoogleRejection } from '../features/google-auth/contract';

type Action = 'request' | 'zip' | 'excel';
const cardTitle = 'text-[18px] font-extrabold';
const includes = 'list-disc space-y-1 pl-5 text-sm leading-6 text-text-2';
const statusCopy: Record<AccountExportStatus['estado'], { title: string; detail: string }> = {
  QUEUED: { title: 'Solicitud recibida', detail: 'Lo estamos preparando: suele estar listo en unos segundos. Esta página se actualiza sola.' },
  RUNNING: { title: 'Preparando tu respaldo', detail: 'Estamos preparando la copia con los datos y archivos disponibles. Esta página se actualiza sola.' },
  READY: { title: 'Tu respaldo está listo', detail: 'Descargalo antes del vencimiento. Para protegerlo, te pediremos tu contraseña actual.' },
  FAILED: { title: 'No se pudo preparar el respaldo', detail: 'Podés solicitar otro archivo. Los datos de tu taller se conservan.' },
  EXPIRED: { title: 'El respaldo venció', detail: 'Solicitá uno nuevo para obtener una copia actualizada de tus datos.' },
  REVOKED: { title: 'Este respaldo ya no está disponible', detail: 'Si tu acceso sigue habilitado, podés solicitar una copia nueva.' },
};
const confirmation: Record<Action, { title: string; confirmLabel: string }> = {
  request: { title: 'Solicitar respaldo ZIP', confirmLabel: 'Confirmar solicitud' },
  zip: { title: 'Descargar respaldo ZIP', confirmLabel: 'Confirmar descarga' },
  excel: { title: 'Descargar reporte Excel', confirmLabel: 'Confirmar descarga' },
};
const mensajeDeFalla = (error: unknown) => {
  const failure = error instanceof AccountExportError ? error : null;
  if (isGoogleRejection(failure?.code)) return 'No pudimos confirmar tu cuenta de Google. Probá de nuevo.';
  if (failure?.code === 'GOOGLE_NO_RESPONDE') return 'Google no respondió. Probá de nuevo en un momento.';
  if (failure?.code === 'PASSWORD_ACTUAL_INVALIDA') return 'La contraseña actual no es correcta. Volvé a ingresarla.';
  if (failure?.code === 'REAUTENTICACION_INVALIDA') return 'La confirmación ya no es válida. Volvé a ingresar tu contraseña.';
  if (failure?.code === 'SOLICITUD_INVALIDA' && failure.status === 400) return 'El período elegido no es válido. Elegí otra opción e intentá de nuevo.';
  // El backend usa un único código (EXPORTACION_NO_PERMITIDA) para empleado y email sin verificar.
  if (failure?.status === 403) return 'Solo el titular del taller con el email verificado puede exportar. Si ya lo sos, volvé a iniciar sesión e intentá de nuevo.';
  if (failure?.status === 423) return 'El taller está en proceso de cierre: ya no se pueden descargar reportes Excel.';
  if (failure?.status === 401) return 'Tu sesión venció. Volvé a ingresar.';
  if (failure?.code === 'EXPORTACION_DEMASIADO_GRANDE') return 'El reporte de este período tiene más datos de los que entran en un Excel. Elegí un período más corto o descargá el respaldo ZIP.';
  if (failure?.status === 429) return 'Por ahora no podemos iniciar otra operación. Esperá el tiempo indicado antes de continuar.';
  if (failure?.status === 404 || failure?.status === 409) return 'El archivo ya no está disponible para descargar. Consultá su estado antes de continuar.';
  if (failure?.status === 503) return 'La exportación no está disponible en este momento. Podés volver a intentarlo más tarde.';
  return 'No pudimos completar la operación. Revisá tu conexión y volvé a intentar.';
};
const errorMessage = (error: unknown) => conCodigoDeAyuda(mensajeDeFalla(error), error);

const AdminExportPage = () => {
  const { taller, accesoTaller, usuario } = useAccountProfile();
  const restricted = accesoTaller === 'RESTRICTED';
  const [session] = useState(() => sessionKey(authStore.getState().token));
  const [current, setCurrent] = useState<CurrentAccountExport | null>(null);
  const [reading, setReading] = useState(true);
  const [readMessage, setReadMessage] = useState('');
  const [forbidden, setForbidden] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [periodOptions] = useState(() => exportPeriodOptions());
  const [excelPeriod, setExcelPeriod] = useState<ExportPeriod>('MES_ACTUAL');
  // El período queda fijo al abrir la confirmación: lo que se eligió es lo que se descarga.
  const [lockedPeriod, setLockedPeriod] = useState<ExportPeriod>('MES_ACTUAL');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const [now, setNow] = useState(Date.now);
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden');
  const readRequest = useRef<AbortController | null>(null);
  const operation = useRef<AbortController | null>(null);
  // Idempotencia de un resultado incierto, sólo en RAM y sin incluir pruebas o contraseñas.
  const requestKey = useRef<string | null>(null);
  const retry = useRetryAfter();
  const startRetryAfter = retry.startRetryAfter;
  const alive = useCallback((controller: AbortController) => !controller.signal.aborted
    && sessionKey(authStore.getState().token) === session, [session]);

  const refresh = useCallback(async (id?: string) => {
    if (readRequest.current || operation.current) return;
    const controller = new AbortController();
    readRequest.current = controller;
    setReading(true);
    try {
      if (id) {
        const status = await getAccountExportStatus(id, controller.signal);
        if (!alive(controller)) return;
        setCurrent((previous) => previous ? { ...previous, exportacion: status } : previous);
        if (!['QUEUED', 'RUNNING'].includes(status.estado)) setNotice('');
      } else {
        const result = await getCurrentAccountExport(controller.signal);
        if (!alive(controller)) return;
        setCurrent(result);
        if (result.exportacion && !['QUEUED', 'RUNNING'].includes(result.exportacion.estado)) setNotice('');
        setUncertain(false);
        // /actual puede devolver un trabajo anterior: sólo el POST con la misma
        // clave puede resolver inequívocamente una solicitud que perdió su respuesta.
      }
      setNow(Date.now());
      setReadMessage('');
      setForbidden(false);
    } catch (error) {
      if (!alive(controller)) return;
      startRetryAfter(error);
      setForbidden(error instanceof AccountExportError && error.status === 403);
      setReadMessage(errorMessage(error));
    } finally {
      if (readRequest.current === controller) readRequest.current = null;
      if (alive(controller)) setReading(false);
    }
  }, [alive, startRetryAfter]);

  useEffect(() => {
    void refresh();
    const visibilityChanged = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', visibilityChanged);
    const unsubscribe = authStore.subscribe((state) => {
      if (sessionKey(state.token) !== session) {
        readRequest.current?.abort(); operation.current?.abort(); requestKey.current = null;
      }
    });
    return () => {
      readRequest.current?.abort(); readRequest.current = null;
      operation.current?.abort(); operation.current = null; requestKey.current = null;
      document.removeEventListener('visibilitychange', visibilityChanged);
      unsubscribe();
    };
  }, [refresh, session]);

  const status = current?.exportacion;
  const state = status && Date.parse(status.expiresAt) <= now
    && ['QUEUED', 'RUNNING', 'READY'].includes(status.estado) ? 'EXPIRED' : status?.estado;
  const waiting = !restricted && (state === 'QUEUED' || state === 'RUNNING');
  useEffect(() => {
    if (!status || !waiting || !visible || busy || readMessage || retry.isCoolingDown) return;
    const timer = window.setInterval(() => void refresh(status.id), 5_000);
    return () => window.clearInterval(timer);
  }, [status, waiting, visible, busy, readMessage, retry.isCoolingDown, refresh]);
  useEffect(() => {
    if (!status || !['QUEUED', 'RUNNING', 'READY'].includes(status.estado)) return;
    const delay = Date.parse(status.expiresAt) - Date.now();
    if (delay <= 0) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(delay + 1, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [status]);

  const openConfirmation = (next: Action) => {
    if (operation.current || retry.isCoolingDown || forbidden || (restricted && next !== 'zip')) return;
    if (next === 'excel') setLockedPeriod(excelPeriod);
    setMessage(''); setNotice(''); setAction(next);
  };
  const confirm = async (password: ReauthSecret) => {
    if (!action || operation.current || retry.isCoolingDown || forbidden || (restricted && action !== 'zip')) return;
    const selected = action;
    if (selected === 'zip' && (!status || status.estado !== 'READY' || Date.parse(status.expiresAt) <= Date.now())) {
      setMessage('El respaldo venció. Cerrá esta confirmación y consultá su estado.'); return;
    }
    const controller = new AbortController();
    operation.current = controller;
    readRequest.current?.abort(); readRequest.current = null; setReading(false);
    setBusy(true); setMessage(''); setNotice('');
    let submitted = false;
    let proof = '';
    try {
      const grant = reauthenticateExport(password, selected === 'request' ? 'EXPORTAR' : 'DESCARGAR_EXPORTACION', controller.signal);
      password = '';
      proof = await grant;
      if (!alive(controller)) return;
      if (selected === 'request') {
        requestKey.current ??= crypto.randomUUID();
        submitted = true;
        const pending = requestAccountExport(requestKey.current, proof, controller.signal);
        proof = '';
        const result = await pending;
        if (!alive(controller)) return;
        setCurrent({ habilitada: true, exportacion: result }); setNow(Date.now());
        requestKey.current = null; setUncertain(false); setReadMessage('');
        setNotice(result.reused && ['FAILED', 'EXPIRED', 'REVOKED'].includes(result.estado)
          ? 'La solicitud anterior ya terminó. Podés solicitar un respaldo nuevo.'
          : 'Solicitud recibida. Podés consultar el avance en esta pantalla.');
      } else {
        const pending = downloadAccountExport(selected === 'zip' ? status!.id : null, proof, controller.signal,
          selected === 'excel' ? lockedPeriod : undefined);
        proof = '';
        const download = await pending;
        if (!alive(controller)) return;
        saveExportDownload(download);
        setNotice('Archivo listo. Revisá las descargas de tu navegador.');
      }
      setAction(null);
    } catch (error) {
      if (!alive(controller)) return;
      retry.startRetryAfter(error);
      if (submitted && (!(error instanceof AccountExportError) || error.status == null || error.status >= 500)) {
        setUncertain(true); setAction(null);
        setReadMessage(conCodigoDeAyuda('No pudimos confirmar la solicitud. Consultá el estado antes de volver a solicitar un archivo.', error));
      } else setMessage(errorMessage(error));
    } finally {
      proof = ''; password = '';
      if (operation.current === controller) operation.current = null;
      if (alive(controller)) setBusy(false);
    }
  };

  const blocked = busy || retry.isCoolingDown || forbidden;
  // Why the buttons are off, in words. Shown once: under the Excel button, or under the ZIP one when Excel is hidden.
  const blockReason = busy ? 'Procesando tu pedido. Esperá a que termine.'
    : retry.isCoolingDown ? `Esperá ${retry.secondsRemaining} s para volver a intentar.`
      : forbidden ? 'El reporte Excel no está disponible: solo el titular del taller con el email verificado puede exportar.'
        : '';
  const canRequest = !restricted && current?.habilitada && !uncertain && !readMessage && !reading
    && (!state || ['FAILED', 'EXPIRED', 'REVOKED'].includes(state));
  const canDownload = current?.habilitada && state === 'READY' && !readMessage;
  const copy = state ? restricted && state !== 'READY'
    ? { title: statusCopy[state].title, detail: 'Durante el cierre solo podés descargar un respaldo que ya estuviera listo y siga vigente. No se preparan archivos nuevos.' }
    : statusCopy[state] : null;
  return <DashboardLayout accountMode ownHeading title="Exportar datos">
    <div className="space-y-4">
      <PageHeader
        title="Exportar datos"
        back={{ to: '/cuenta', label: 'Volver a Cuenta' }}
        description={restricted
          ? `Consultá el respaldo previo de ${taller.nombre}. Cada descarga te pide confirmar que sos vos.`
          : `Guardá una copia de los datos de ${taller.nombre}. Cada solicitud y descarga te pide confirmar que sos vos.`}
      />

      {restricted && <p role="status" className="rounded-xl border border-border bg-surface-2 p-4 text-sm leading-6 text-text-2">
        El taller tiene acceso restringido. Podés descargar un respaldo previo que siga disponible; el cierre no amplía su vencimiento. No se pueden solicitar nuevos respaldos ni reportes Excel.
      </p>}

      {/* The two exports are equals: side by side from lg, with their actions at the bottom of each card. */}
      <div className={`grid gap-4 ${restricted ? '' : 'lg:grid-cols-2'}`}>
        <section aria-labelledby="export-zip-title" className={`${card} flex flex-col gap-4 p-4 sm:p-5`}>
          <div>
            <h2 id="export-zip-title" className={cardTitle}>Respaldo ZIP</h2>
            <p className="mt-2 text-sm leading-6 text-text-2">Una copia completa de tus datos, en un Excel.</p>
          </div>
          <ul className={includes}>
            <li>Datos del taller, empleados, clientes, equipos y reparaciones</li>
            <li>Inventario, presupuestos, cobros y suscripción</li>
            <li>Tus constancias legales y los QR y fotos disponibles</li>
          </ul>
          <details className="group rounded-xl border border-border bg-surface-2 px-3 py-2">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-md text-sm font-bold focus-visible:outline focus-visible:outline-primary">
              Contenido y exclusiones
              <svg aria-hidden="true" viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2}
                className="shrink-0 transition group-open:rotate-180"><path d="m6 9 6 6 6-6" /></svg>
            </summary>
            <div className="space-y-2 pb-2 text-sm leading-6 text-text-2">
              <p>Incluye información del taller, empleados, clientes, equipos, reparaciones, inventario, presupuestos, cobros manuales y suscripción. Los datos van en un Excel con una hoja por tema, junto con el QR de cobro y las fotos disponibles.</p>
              <p>No incluye contraseñas, PIN o patrones, tokens, códigos o enlaces de seguimiento ni aceptaciones personales de empleados. Las fotos vencidas, eliminadas o de origen no acreditado conservan su referencia, sin el archivo de imagen.</p>
              <p>El archivo LEEME del ZIP explica qué trae y qué queda afuera.</p>
            </div>
          </details>

          <div className="mt-auto border-t border-border pt-4" aria-busy={reading}>
            {copy ? <>
              <p className={`text-[15px] font-extrabold ${state === 'READY' ? 'text-success' : 'text-text'}`}>{copy.title}</p>
              <p className="mt-1 text-sm leading-6 text-text-2">{copy.detail}</p>
              {status && <p className="mt-2 text-[12.5px] text-text-3">Vencimiento: {formatDateTime(status.expiresAt)} · hora local</p>}
            </> : reading && !current ? <p role="status" className="text-sm text-text-2">Consultando exportaciones…</p>
              : current && <p className="text-sm text-text-2">Todavía no hay un respaldo para esta cuenta.</p>}
            {current?.habilitada === false && <p className="mt-2 text-sm leading-6 text-text-2">{restricted
              ? 'La descarga de respaldos no está disponible en este momento.'
              : 'La preparación de respaldos ZIP todavía no está habilitada. El reporte Excel se gestiona por separado.'}</p>}
            {readMessage && <p role="alert" className="mt-2 text-sm leading-6 text-danger-fg">{readMessage}</p>}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {canRequest && <button type="button" className={btnPrimary} disabled={blocked} onClick={() => openConfirmation('request')}>
                {state ? 'Solicitar nuevo respaldo ZIP' : 'Solicitar respaldo ZIP'}
              </button>}
              {canDownload && <button type="button" className={btnPrimary} disabled={blocked || reading} onClick={() => openConfirmation('zip')}>Descargar respaldo ZIP</button>}
              <button type="button" className={btnGhost} disabled={busy || reading || retry.isCoolingDown} onClick={() => void refresh()}>
                {reading ? 'Consultando…' : retry.isCoolingDown ? `Reintentá en ${retry.secondsRemaining} s` : 'Consultar estado'}
              </button>
            </div>
            {blockReason && restricted && canDownload && <p role="status" className="mt-2 text-[12.5px] text-text-2">{blockReason}</p>}
          </div>
        </section>

        {!restricted && <section id="excel" aria-labelledby="export-excel-title" className={`${card} flex scroll-mt-20 flex-col gap-4 p-4 sm:p-5`}>
          <div>
            <h2 id="export-excel-title" className={cardTitle}>Reporte Excel</h2>
            <p className="mt-2 text-sm leading-6 text-text-2">Para leer, filtrar o mandarle al contador.</p>
          </div>
          <div id="export-excel-contents" className="space-y-2">
            <ul className={includes}>
              <li>La lista completa de clientes</li>
              <li>Órdenes, cobros manuales y presupuestos del período elegido</li>
              <li>Una hoja para cada cosa, con filtros</li>
            </ul>
            <p className="text-[12.5px] leading-5 text-text-3">
              Las órdenes canceladas o abandonadas aparecen, pero no se suman en los totales; los cobros anulados tampoco. No reemplaza al respaldo ZIP.
            </p>
          </div>
          <div className="mt-auto space-y-3 border-t border-border pt-4">
          <fieldset role="radiogroup" aria-label="Período del reporte" aria-describedby="export-excel-contents" className="space-y-1" disabled={busy}>
            <legend className="text-sm font-bold">Período del reporte</legend>
            {periodOptions.map((option) => <label key={option.value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-1 text-sm">
              <input type="radio" name="periodo-excel" value={option.value} checked={excelPeriod === option.value}
                onChange={() => setExcelPeriod(option.value)} className="size-4 accent-primary" />
              {option.label}
            </label>)}
          </fieldset>
            <button type="button" className={btnPrimary} disabled={blocked} aria-describedby={blockReason ? 'export-excel-reason' : undefined}
              onClick={() => openConfirmation('excel')}>Descargar reporte Excel</button>
            {blockReason && <p id="export-excel-reason" role="status" className="text-[12.5px] text-text-2">{blockReason}</p>}
          </div>
        </section>}
      </div>
      <p className="text-[12.5px] leading-6 text-text-3">Los cobros reflejan lo registrado por el taller. OrdenFix no procesa pagos de tus clientes ni emite comprobantes fiscales.</p>
      {notice && <p role="status" className="rounded-xl border border-success/30 bg-success-soft p-4 text-sm font-semibold text-success">{notice}</p>}
    </div>
    {action && <ExportReauthForm key={action} {...confirmation[action]}
      title={action === 'excel' ? `${confirmation.excel.title} · ${exportPeriodLabel(lockedPeriod)}` : confirmation[action].title} pending={busy} message={message}
      google={usuario.tienePassword === false} retrySeconds={retry.secondsRemaining} onClose={() => { if (!operation.current) { setAction(null); setMessage(''); } }}
      onConfirm={(password) => { void confirm(password); }} />}
  </DashboardLayout>;
};

/** No monta estado, formularios ni requests de exportación para un empleado. */
export const AccountExportPage = () => {
  const profile = useAccountProfile();
  return profile.usuario.role === 'ADMIN' ? <AdminExportPage /> : <Navigate to="/cuenta" replace />;
};
