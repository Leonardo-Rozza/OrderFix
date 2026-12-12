import { readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { expect, type Page, type Request, type TestInfo } from '@playwright/test';
import type { AuthResponse, Perfil } from '../src/types';

export const api = new URL(process.env.ORDENFIX_E2E_API_URL!).origin;
const runId = process.env.ORDENFIX_E2E_RUN_ID!;
const report = process.env.ORDENFIX_E2E_REPORT!;
export const password = 'Clave-sintetica-E2E-123';

/** Published legal document as served by GET /api/legales/documentos. */
export type LegalDoc = {
  id: number; tipo: 'TERMINOS' | 'PRIVACIDAD'; version: string; titulo: string; sha256: string; publicadoEn: string; contenido: string;
};
/** Only ids and hashes reach the report: the backend harness verifies them against the database. */
type Evidence = {
  case: 'created'; project: string; email: string; documentIds: number[]; historyDocumentIds: number[];
  recovery: { resetTokenHash: string; replacedTokenHash: string };
} | {
  case: 'blocked'; project: string; email: string;
} | {
  case: 'gate'; project: string; email: string; documentIds: number[]; gateVersion: string;
} | {
  case: 'employees'; project: string; email: string; documentIds: number[]; employeeDocumentIds: number[];
  employee: { id: number; email: string }; client: { id: number }; ownerId: number; otherOwnerId: number;
} | {
  case: 'repair-approved' | 'repair-rejected'; project: string; email: string;
  ownerId: number; clientId: number; equipmentId: number; repairId: number; budgetId: number; trackingCode: string;
} | {
  case: 'collections'; project: string; email: string; documentIds: number[]; employeeDocumentIds: number[];
  ownerId: number; employee: { id: number; email: string }; otherOwnerId: number;
  clientId: number; equipmentId: number; repairId: number; originalCobroId: number; correctedCobroId: number;
};

export const matches = (url: string, path: string) => url === `${api}${path}`;
export const emailFor = (kind: string, info: TestInfo) => `${kind}-${info.project.name}-${runId}@ordenfix-e2e.test`;
export const saveEvidence = (entry: Evidence) => {
  // Un worker y reporte exclusivo de esta ejecución: no almacena password ni JWT.
  const previous: Evidence[] = existsSync(report) ? JSON.parse(readFileSync(report, 'utf8')) : [];
  writeFileSync(report, JSON.stringify([...previous, entry], null, 2));
};
export const fill = async (page: Page, email: string) => {
  await page.getByLabel('Nombre del taller', { exact: true }).fill('Laboratorio OrdenFix');
  await page.getByLabel('Tu nombre', { exact: true }).fill('Prueba local');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
};

export const acceptCheckbox = (page: Page) => page.getByRole('checkbox', { name: /^Acepto/ });

/** Opens /register, reads the published documents, fills the form and ticks the (initially unchecked) checkbox. */
export const openRegister = async (page: Page, email: string): Promise<LegalDoc[]> => {
  const listed = page.waitForResponse((response) => matches(response.url(), '/api/legales/documentos') && response.request().method() === 'GET');
  await page.goto('/register');
  const response = await listed;
  expect(response.status()).toBe(200);
  expect(response.request().headers().authorization).toBeUndefined();
  const docs = await response.json() as LegalDoc[];
  expect(docs.map((doc) => doc.tipo).sort()).toEqual(['PRIVACIDAD', 'TERMINOS']);
  await fill(page, email);
  const checkbox = acceptCheckbox(page);
  await expect(checkbox).toBeVisible();
  await expect(checkbox).not.toBeChecked();
  await checkbox.check();
  await noHorizontalOverflow(page);
  return docs;
};

/** The register POST carries exactly the published ids and no session token. */
export const verifyRegistrationRequest = (request: Request, docs: LegalDoc[]) => {
  expect(request.headers().authorization).toBeUndefined();
  const body = request.postDataJSON() as { documentosAceptados?: number[] };
  expect(body.documentosAceptados).toEqual(docs.map((doc) => doc.id));
};


export const verifySession = (page: Page, email: string, beforeEmailConfirmation?: () => Promise<void>) => {
  // Estos GET nacen del frontend y atraviesan JWT, tenant, CORS y servicios reales.
  const profile = page.waitForResponse((response) => matches(response.url(), '/api/perfil'));
  const operationalRequests: string[] = [];
  const observe = (request: Request) => {
    if (matches(request.url(), '/api/suscripcion') || matches(request.url(), '/api/dashboard')) {
      operationalRequests.push(new URL(request.url()).pathname);
    }
  };
  page.on('request', observe);
  return async () => {
    try {
      await expect(page).toHaveURL(/\/dashboard$/);
      const pendingProfile = await profile;
      expect(pendingProfile.status()).toBe(200);
      expect(await pendingProfile.json()).toMatchObject({
        usuario: { email, role: 'ADMIN', emailVerificado: false }, taller: { nombre: 'Laboratorio OrdenFix' },
      });
      await expect(page.getByText('Vista previa', { exact: true })).toBeVisible();
      expect(operationalRequests).toEqual([]);
      if (beforeEmailConfirmation) {
        await beforeEmailConfirmation();
        await page.goto('/dashboard');
        await expect(page.getByText('Vista previa', { exact: true })).toBeVisible();
        expect(operationalRequests).toEqual([]);
      }
      const subscription = page.waitForResponse((response) => matches(response.url(), '/api/suscripcion'));
      const dashboard = page.waitForResponse((response) => matches(response.url(), '/api/dashboard'));
      await confirmMailboxEmail(page, email);
      for (const response of await Promise.all([subscription, dashboard])) {
        expect(response.status()).toBe(200);
        expect(response.request().headers().authorization).toMatch(/^Bearer /);
      }
      await expect(page.getByRole('heading', { name: /Hola, Prueba local/ })).toBeVisible();
    } finally {
      page.off('request', observe);
    }
  };
};

/** Cuenta usa el JWT real y consulta exclusivamente el historial del principal. */
const confirmMailboxEmail = async (page: Page, email: string) => {
  const directory = process.env.ORDENFIX_E2E_MAILBOX;
  if (!directory) throw new Error('Falta el buzón efímero de verificación del harness.');
  const mailbox = join(directory, `${Buffer.from(email).toString('base64url')}.txt`);
  await expect.poll(() => existsSync(mailbox), { message: 'El correo de verificación debe llegar al buzón efímero.' }).toBe(true);
  const verificationToken = readFileSync(mailbox, 'utf8').trim();
  expect(verificationToken.length > 0).toBe(true);
  await page.goto(`/verificar-email?token=${encodeURIComponent(verificationToken)}`);
  const verified = page.waitForResponse((response) => matches(response.url(), '/api/auth/verificar-email') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Confirmar mi email', exact: true }).click();
  expect((await verified).status()).toBe(200);
  await expect(page.getByRole('heading', { name: /Email verificado/ })).toBeVisible();
  const profile = page.waitForResponse((response) => matches(response.url(), '/api/perfil') && response.request().method() === 'GET');
  await page.getByRole('link', { name: 'Ir a OrdenFix', exact: true }).click();
  const response = await profile;
  expect(response.status()).toBe(200);
  const identity = await response.json() as Perfil;
  expect(identity.usuario).toMatchObject({ email, emailVerificado: true });
  await expect(page).toHaveURL(/\/dashboard$/);
  return identity;
};
export const noHorizontalOverflow = async (page: Page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
};

export const storedTokenMatches = (page: Page, token: string) => page.evaluate((expected) => {
  const stored = JSON.parse(localStorage.getItem('ordenfix-auth') ?? '{}');
  return stored.state?.token === expected;
}, token);

// Fetch del navegador conserva CORS y el JWT original: los rechazos no pasan por
// el interceptor que podría cerrar la sesión y falsear el siguiente control.
export const authenticated = async <T = unknown>(page: Page, token: string, path: string, method = 'GET', body?: unknown) => {
  return page.evaluate(async (input) => {
    const response = await fetch(input.url, {
      method: input.method,
      headers: {
        Authorization: `Bearer ${input.token}`,
        ...(input.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(input.body === undefined ? {} : { body: JSON.stringify(input.body) }),
    });
    const text = await response.text();
    return { status: response.status, body: (text ? JSON.parse(text) : null) as T };
  }, { url: `${api}${path}`, token, method, body });
};


export const verifyNoPasswordStorage = async (page: Page) => {
  const storage = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
  expect(storage).not.toContain(password);
};


/** Acceptance ids a user accepted through the re-acceptance gate, by email (filled by `login`). */
export const gateAcceptances = new Map<string, number[]>();

export const gateDialog = (page: Page) => page.getByRole('dialog', { name: 'Actualizamos nuestros documentos legales', exact: true });

/** Accepts the blocking re-acceptance dialog and returns the document ids sent. */
export const acceptGate = async (page: Page): Promise<number[]> => {
  const dialog = gateDialog(page);
  await expect(dialog).toBeVisible();
  const accept = dialog.getByRole('button', { name: 'Aceptar y continuar', exact: true });
  await expect(accept).toBeDisabled();
  await dialog.getByRole('checkbox').check();
  const posted = page.waitForResponse((response) => matches(response.url(), '/api/legales/aceptaciones') && response.request().method() === 'POST');
  await accept.click();
  const response = await posted;
  expect(response.status()).toBe(200);
  const ids = (response.request().postDataJSON() as { documentos: number[] }).documentos;
  await expect(dialog).toHaveCount(0);
  return ids;
};

export const login = async (page: Page, email: string, credentials = password, options: { reuseLoginPage?: boolean } = {}) => {
  if (options.reuseLoginPage) await expect(page).toHaveURL(/\/login$/);
  else await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(credentials);
  const responsePromise = page.waitForResponse((response) => matches(response.url(), '/api/auth/login') && response.request().method() === 'POST');
  const profilePromise = page.waitForResponse((response) => matches(response.url(), '/api/perfil') && response.request().method() === 'GET');
  const subscriptionPromise = page.waitForResponse((response) => matches(response.url(), '/api/suscripcion') && response.request().method() === 'GET');
  const pendingPromise = page.waitForResponse((response) => matches(response.url(), '/api/legales/pendientes') && response.request().method() === 'GET', { timeout: 20_000 }).catch(() => null);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  const [response, profile] = await Promise.all([responsePromise, profilePromise]);
  expect(response.status()).toBe(200);
  expect(profile.status()).toBe(200);
  const session = await response.json() as AuthResponse;
  expect(typeof session.token === 'string' && session.token.length > 0).toBe(true);
  await expect(page).toHaveURL(/\/dashboard$/);
  expect(await storedTokenMatches(page, session.token)).toBe(true);
  let identity = await profile.json() as Perfil;
  expect(identity.usuario.email).toBe(email);
  if (!identity.usuario.emailVerificado) {
    await expect(page.getByText('Vista previa', { exact: true })).toBeVisible();
    identity = await confirmMailboxEmail(page, email);
  }
  expect(identity.usuario.emailVerificado).toBe(true);
  expect((await subscriptionPromise).status()).toBe(200);
  // Users who have not accepted the published documents (for example employees on their first login) meet the gate.
  const pending = await pendingPromise;
  expect(pending, 'the verified session must ask for pending legal documents').not.toBeNull();
  if (((await pending!.json()) as unknown[]).length > 0) gateAcceptances.set(email, await acceptGate(page));
  expect(await storedTokenMatches(page, session.token)).toBe(true);
  await noHorizontalOverflow(page);
  return { token: session.token, profile: identity };
};

/** Recuperación por UI y correo HTML real: sólo los hashes llegan al reporte. */
export const verifyPasswordRecovery = async (page: Page, email: string, previousToken: string, missingEmail: string) => {
  const directory = process.env.ORDENFIX_E2E_RESET_MAILBOX;
  if (!directory) throw new Error('Falta el buzón efímero de recuperación del harness.');
  const mailbox = (recipient: string) => join(directory, `${Buffer.from(recipient).toString('base64url')}.html`);
  const newPassword = 'Clave-renovada-E2E-456';
  const frontendOrigin = new URL(page.url()).origin;
  const openedPages: Page[] = [];
  const genericResponse = { message: 'Si el email está registrado, te enviamos un link para restablecer la contraseña.' };
  const genericNotice = 'Si <email> está registrado, te mandamos un link para crear una contraseña nueva. Vence en 1 hora — si no llega, revisá spam.';

  const requestReset = async (recipient: string) => {
    await page.goto('/olvide-password');
    await page.getByLabel('Email', { exact: true }).fill(recipient);
    const responsePromise = page.waitForResponse((response) => matches(response.url(), '/api/auth/password/olvide') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Enviarme el link', exact: true }).click();
    const response = await responsePromise;
    expect(response.status()).toBe(200);
    expect(response.request().headers().authorization).toBeUndefined();
    expect(response.request().postDataJSON()).toEqual({ email: recipient });
    expect(await response.json()).toEqual(genericResponse);
    await expect(page.getByRole('heading', { name: 'Revisá tu casilla 📬', exact: true })).toBeVisible();
    await expect(page.getByText(genericNotice.replace('<email>', recipient), { exact: true })).toBeVisible();
    await noHorizontalOverflow(page);
  };
  const readEmail = async (previousHtml?: string) => {
    await expect.poll(() => {
      if (!existsSync(mailbox(email))) return false;
      const html = readFileSync(mailbox(email), 'utf8');
      return html.includes('</html>') && html !== previousHtml;
    }, { message: 'El nuevo correo HTML debe llegar al buzón efímero.' }).toBe(true);
    return readFileSync(mailbox(email), 'utf8');
  };
  const openEmail = async (html: string) => {
    const emailPage = await page.context().newPage();
    openedPages.push(emailPage);
    await emailPage.setContent(html);
    await expect(emailPage.getByRole('heading', { name: 'Creá una nueva contraseña', exact: true })).toBeVisible();
    await expect(emailPage.getByText('Este enlace vence en 1 hora y se puede usar una sola vez.', { exact: true })).toBeVisible();
    await noHorizontalOverflow(emailPage);
    const action = emailPage.getByRole('link', { name: 'Crear nueva contraseña', exact: true });
    const href = await action.getAttribute('href');
    expect(typeof href === 'string' && href.length > 0).toBe(true);
    const link = new URL(href!);
    expect(link.origin).toBe(frontendOrigin);
    expect(link.pathname).toBe('/reset-password');
    expect([...link.searchParams.keys()]).toEqual(['token']);
    const token = link.searchParams.get('token')!;
    expect(token.length > 0).toBe(true);
    const links = await emailPage.getByRole('link').evaluateAll((elements) => elements.map((element) => element.getAttribute('href')));
    expect(links.length === 2 && links.every((value) => value === href)).toBe(true);
    await action.click();
    await expect(emailPage.getByRole('heading', { name: 'Creá tu nueva contraseña', exact: true })).toBeVisible();
    expect(new URL(emailPage.url()).searchParams.get('token') === token).toBe(true);
    return { page: emailPage, hash: createHash('sha256').update(token).digest('hex') };
  };
  const submitReset = async (resetPage: Page, expectedStatus: 200 | 400) => {
    const token = new URL(resetPage.url()).searchParams.get('token');
    await resetPage.getByLabel('Nueva contraseña', { exact: true }).fill(newPassword);
    await resetPage.getByLabel('Repetila', { exact: true }).fill(newPassword);
    const responsePromise = resetPage.waitForResponse((response) => matches(response.url(), '/api/auth/password/reset') && response.request().method() === 'POST');
    await resetPage.getByRole('button', { name: 'Cambiar contraseña', exact: true }).click();
    const response = await responsePromise;
    expect(response.status()).toBe(expectedStatus);
    expect(response.request().headers().authorization).toBeUndefined();
    const body = response.request().postDataJSON();
    expect(Object.keys(body).sort()).toEqual(['nuevaPassword', 'token']);
    expect(body.token === token && body.nuevaPassword === newPassword).toBe(true);
    if (expectedStatus === 400) {
      await expect(resetPage.getByText('El link no es válido o ya venció. Pedí uno nuevo.', { exact: true })).toBeVisible();
      await expect(resetPage.getByRole('heading', { name: 'Creá tu nueva contraseña', exact: true })).toBeVisible();
    } else {
      await expect(resetPage).toHaveURL(/\/login$/);
      await expect(resetPage.getByText('Contraseña actualizada. Ya podés iniciar sesión.', { exact: true })).toBeVisible();
    }
    await noHorizontalOverflow(resetPage);
  };

  try {
    await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await requestReset(missingEmail);
    expect(existsSync(mailbox(missingEmail))).toBe(false);
    await requestReset(email);
    const firstHtml = await readEmail();
    await requestReset(email);
    const secondHtml = await readEmail(firstHtml);
    const replaced = await openEmail(firstHtml);
    await submitReset(replaced.page, 400);
    const current = await openEmail(secondHtml);
    expect(current.hash).not.toBe(replaced.hash);
    await submitReset(current.page, 200);
    expect([401, 403]).toContain((await authenticated(current.page, previousToken, '/api/perfil')).status);

    await current.page.getByLabel('Email', { exact: true }).fill(email);
    await current.page.getByLabel('Contraseña', { exact: true }).fill(password);
    const rejectedLogin = current.page.waitForResponse((response) => matches(response.url(), '/api/auth/login') && response.request().method() === 'POST');
    await current.page.getByRole('button', { name: 'Ingresar', exact: true }).click();
    expect((await rejectedLogin).status()).toBe(401);
    await expect(current.page).toHaveURL(/\/login$/);
    const session = await login(current.page, email, newPassword, { reuseLoginPage: true });
    const reused = await openEmail(secondHtml);
    expect(reused.hash).toBe(current.hash);
    await submitReset(reused.page, 400);
    expect(await storedTokenMatches(reused.page, session.token)).toBe(true);
    expect((await authenticated(reused.page, session.token, '/api/perfil')).status).toBe(200);
    expect(existsSync(mailbox(missingEmail))).toBe(false);
    const storage = await reused.page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
    expect(storage.includes(newPassword) || storage.includes(password)).toBe(false);
    return { resetTokenHash: current.hash, replacedTokenHash: replaced.hash };
  } finally {
    for (const openedPage of openedPages) await openedPage.close();
  }
};
/** Opens Cuenta and checks that the acceptance history lists each document once, with the given context and a link to its version. */
export const openAccountHistory = async (
  page: Page, contextLabel: 'Registro de cuenta' | 'Nueva aceptación', docs: LegalDoc[], options: { navigateInApp?: boolean } = {},
) => {
  const historyPromise = page.waitForResponse((response) => matches(response.url(), '/api/legales/aceptaciones') && response.request().method() === 'GET');
  if (options.navigateInApp) {
    if ((page.viewportSize()?.width ?? 1280) >= 1024) {
      await page.locator('aside').getByRole('link', { name: 'Cuenta', exact: true }).click();
    } else {
      await page.getByRole('button', { name: 'Más', exact: true }).click();
      await page.getByRole('dialog', { name: 'Más herramientas', exact: true })
        .getByRole('link', { name: 'Cuenta', exact: true }).click();
    }
  } else await page.goto('/cuenta');
  const response = await historyPromise;
  expect(response.status()).toBe(200);
  const history = await response.json() as { documentoId: number; contexto: string }[];
  expect(history.map((item) => item.documentoId).sort()).toEqual(docs.map((doc) => doc.id).sort());
  const section = page.getByRole('region', { name: 'Tu historial legal', exact: true });
  await expect(section.getByRole('listitem')).toHaveCount(docs.length);
  for (const doc of docs) {
    await expect(section.getByRole('link', { name: `Leer ${doc.titulo} versión ${doc.version}`, exact: true }))
      .toHaveAttribute('href', `/legales/${doc.id}`);
  }
  await expect(section.getByText(contextLabel)).toHaveCount(docs.length);
  await noHorizontalOverflow(page);
  return history.map((item) => item.documentoId);
};

/** Asks the backend harness to publish a newer terms version and waits until it is live. */
export const requestPublish = async (version: string) => {
  const directory = process.env.ORDENFIX_E2E_CONTROL;
  if (!directory) throw new Error('Falta el directorio de control del harness.');
  const name = `terms-${version}`;
  writeFileSync(join(directory, `${name}.tmp`), version);
  renameSync(join(directory, `${name}.tmp`), join(directory, `${name}.request`));
  await expect.poll(() => existsSync(join(directory, `${name}.done`)), { message: 'El harness debe publicar la nueva versión.', timeout: 20_000 }).toBe(true);
};
