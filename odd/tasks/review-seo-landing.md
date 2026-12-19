# Review: SEO, share previews, icons, theme and cross-module consistency

Branch: `review/seo-landing` (frontend). Backend untouched unless a task says otherwise.

## Objective

Make OrdenFix discoverable and presentable before Google login:

- a public landing page at `/`;
- correct share previews (Open Graph and Twitter) and icons on every platform;
- a theme that follows the operating system;
- the UX inconsistencies between modules found in the audit fixed.

## Owner decisions

- 2026-12-18: build a public landing page at `/` ("Armemos la landing pública en /"). Logged-out visitors see the landing; a visitor with a session goes to `/dashboard`.

## Current state (audit 2026-12-18)

- No landing: `/` redirects to `/dashboard`, which redirects to `/login`. The app is a client-rendered SPA with no prerender.
- `index.html` has one description, a static `<title>OrdenFix</title>`, a static `theme-color` `#16171A`, and no `og:*`, `twitter:*` or canonical tags.
- Missing files:
  - There is no `favicon.ico`. `vercel.json` rewrites every path to `/`, so `/favicon.ico`, `/robots.txt` and `/sitemap.xml` all return `index.html` with a 200.
  - There is no `apple-touch-icon` and no web manifest.
  - Effect: Safari, iOS and some crawlers fall back to a generic icon on a white tile.
- `document.title` is set only by Seguimiento (`usePublicPageMeta`), so every other route shows "OrdenFix".
- Theme:
  - It follows the OS only on first load, and only while `ThemeToggle` (and so `useTheme`) is mounted.
  - The first click persists a choice forever, and there is no way back to "Sistema".
  - The `theme-color` meta never follows the theme.
- Token pages (`/reset-password`, `/invitacion`, `/verificar-email`) are indexable, and their referrer policy is `strict-origin-when-cross-origin`.
- On mobile and tablet, list pages have no h1 (the sr-only h1 lives in the desktop-only TopBar).
- Disabled actions with no visible reason:
  - AccountExportPage (download blocked by busy, cooldown or forbidden).
  - AccountClosurePage (confirm).
  - AccountAccessExitPage (confirm).
  - SeguimientoPage (approve and reject while blocked or cooling down).
- Copy drift:
  - "Orden #…" vs "reparación" in Repuestos, Caja, Presupuesto, Resumen and Fotos.
  - Page titles that do not match the h1: Cuenta, Baja, Detalle.
  - Local date formatters instead of `utils/format.ts` in LegalDocument, AccountExport, AccountClosure, AccountLegalHistory.

Out of scope, kept as follow-ups:

- A shared PageHeader and a width scale for list pages: these belong to the pending app-shell redesign.
- Unifying the three loading idioms.
- Renaming "Guardar" to "Guardar cambios" everywhere.
- Prerendering any route other than `/`.

## Constraints

- UI copy stays in the app's Rioplatense Spanish. Code, comments and docs are in English.
- Owner UX rule: disabled actions explain why in visible text, and the UI stays simple.
- CSP in `vercel.json` forbids inline scripts. `img-src` allows https.
- The PRO price is not public, because only the authenticated subscription endpoint returns it. The landing shows these facts without a price:
  - 14 días de prueba, sin tarjeta (`plan.trial-dias=14`).
  - Plan gratis de hasta 25 reparaciones por mes (`plan.free.max-reparaciones-mes`).
- Keep Seguimiento's existing `noindex` and `no-referrer`.
- No new heavy dependencies. Images are generated once and committed as static files.
- No AI attribution in commits.

## Implementation choices

- **Theme:**
  - The default and the mode after a reset is "Sistema", which follows the OS live (the listener lives in `ThemeBootstrapper`, mounted always).
  - The toggle cycles Claro, Oscuro, Sistema, with a visible label or tooltip saying the current mode.
  - The `theme-color` meta follows the effective theme.
- **Landing SEO:**
  - The build prerenders the landing markup into `dist/index.html`. Every other path is served from an app shell without landing markup, so deep links never flash the landing.
  - Tradeoff: a visitor with a session who opens `/` sees the landing for an instant until the app redirects.
- **Share image:** a 1200×630 PNG rendered from HTML with the Playwright Docker image already used by `scripts/e2e-docker.sh`. Playwright is never installed locally.

## Tasks

TDD ON (prior explicit choice, `odd/tasks/charge-session-expiry.md:15`). The runner is Vitest (`npx vitest run`), with e2e through `scripts/e2e-docker.sh`.

- [x] T1 Icons and share metadata (delegated, c2e9a3d)
  - Add `favicon.ico` (16/32/48), `apple-touch-icon.png` (180, opaque), `icon-192.png`, `icon-512.png` and a maskable 512, plus `site.webmanifest`.
  - Add `og-image.png` (1200×630) and static OG/Twitter/canonical tags in the HTML served at `/`.
  - Make sure `/favicon.ico`, `/robots.txt`, `/sitemap.xml` and `/site.webmanifest` are served as real files, not the SPA.
- [x] T2 Theme follows the OS (delegated, 8b9bfe7)
  - The listener lives in `ThemeBootstrapper`.
  - Three modes, Claro, Oscuro and Sistema, with a visible label.
  - The `theme-color` meta follows the effective theme.
- [x] T3 Titles, indexing and headings (delegated, 182db5e)
  - Add `usePageTitle` ("Clientes · OrdenFix") in DashboardLayout, AuthLayout and LegalDocumentPage, and align the titles with the h1.
  - Split `useNoIndex` out of `usePublicPageMeta` and apply it to the token pages.
  - Set `Referrer-Policy: no-referrer` for the token pages in `vercel.json`.
  - Add `robots.txt` (disallow the app routes) and `sitemap.xml` (`/`, `/register`, `/login`, `/terminos`, `/privacidad`).
  - Move the h1 from the TopBar to DashboardLayout so every breakpoint has one.
- [x] T4 Public landing at `/` (delegated, 0b47fde and 38e48ab)
  - The page shows what OrdenFix is, the main modules, how the client follows the repair, the plans without a price, the FAQ and the CTAs "Probar gratis" (`/register`) and "Entrar" (`/login`).
  - A visitor with a session goes to `/dashboard`.
  - Build-time prerender into `dist/index.html`; deep links use the app shell.
  - Follow design direction A (dark blueprint, orange, Archivo and IBM Plex Mono) and honour reduced motion.
- [x] T5 Cross-module UX consistency (delegated, ed49746, 1981d21 and 585f235)
  - Give the disabled actions in Export, Closure, AccessExit and Seguimiento a visible reason.
  - Change "Orden #…" to the "reparación" wording, keeping "N.º de orden" only for the OF code.
  - Reuse the `utils/format.ts` date helpers.
  - Align empty-state copy.
- [x] T6 Checks and hands-on
  - Full Vitest, tsc, eslint and build, then the Docker e2e.
  - Local hands-on: landing, share tags, icons in light and dark tabs, theme modes, titles.

## Acceptance criteria

- A logged-out visitor sees the landing at `/` with real HTML content without JS (view-source contains the headline). A visitor with a session ends on `/dashboard`.
- Share debuggers would read `og:title`, `og:description`, `og:image` (an absolute https URL, 1200×630) and `twitter:card=summary_large_image`.
- `/favicon.ico` serves an icon. iOS gets an opaque apple-touch-icon. Chrome and Safari tabs show the orange tile with no white box.
- Theme: "Sistema" follows OS changes live on every page, the toggle shows its mode, and `theme-color` matches.
- Every route has a specific `document.title`. Token pages are `noindex` and use `no-referrer`.
- No disabled primary action without a visible reason in the touched pages.

## Progress

- 2026-12-18: audit done and the landing decision taken.

- 2026-12-18: T1 (c2e9a3d), T2 (8b9bfe7) and T3 (182db5e) done, route delegated for each. A first T3 writer was interrupted; a second one reviewed its worktree, kept it, and finished.
  - Evidence at T3: `npx vitest run` 188 files / 2061 tests pass; `npx tsc -b --noEmit` clean; `npx eslint src e2e vite.config.ts` clean; `npm run build` ok with robots.txt, sitemap.xml, favicon.ico, site.webmanifest and og-image.png in dist/.
  - RED observed by stubbing usePageTitle, useNoIndex and the DashboardLayout h1: 10 real assertion failures across hooks, DashboardLayout, AuthLayout, LegalDocumentPage and ResetPasswordPage; GREEN after restoring. The ResumenDigital title test was RED before its one-line implementation.
  - Deviations: `useNoIndex` now sends `noindex, nofollow` (Seguimiento sent `noindex`; its unit and e2e assertions updated). Pages that draw their own h1 pass `ownHeading` to DashboardLayout (Inicio, Planes, Cuenta, Export, Cierre, Baja, Suscripcion, previews, locked Inventario and Cobros). ResumenDigital got a title too. Auth titles: Iniciá sesión, Creá tu taller, Recuperar contraseña, Restablecer contraseña, Aceptar invitación, Verificar email.
  - E2E not run (Docker e2e is T6); only the Seguimiento robots assertion needed a change.

- 2026-12-18: T4 done, route delegated (one writer), commits 0b47fde (landing, route, e2e) and 38e48ab (prerender, app shell, JSON-LD).
  - Evidence: `npx vitest run` 191 files / 2082 tests pass; `npx tsc -b --noEmit` clean; `npx eslint src e2e vite.config.ts` clean; `npm run build` ok. `dist/index.html` has one `<h1` with the headline and the JSON-LD; `dist/app.html` has an empty root div and the og tags; `dist-ssr` is gone. E2E not run (T6).
  - RED observed first: stubbed LandingPage (`<main />`) and injectRootMarkup (identity) gave 12 real failures (4 AssertionError on the injection, 8 landmark/heading lookups and `expected '<main></main>' to contain '<h1'`); useLandingEntrance stub failed `expected "from" to be called 1 times, but got 0 times`; the routes test for `/` failed on the missing h1; the JSON-LD and `/app.html` rewrite tests failed (`expected null not to be null`, rewrite mismatch).
  - Deviations:
    - The landing is imported statically in `routes.tsx` (not `lazy`), so the router never shows `HydrateFallback` over the prerendered markup.
    - `LandingRoute` (guards.tsx) decides synchronously: the auth store is hydrated from localStorage, so there is no unknown-session state. A valid token goes to `/dashboard` with replace, with no profile request and no spinner; ProtectedRoute validates against the backend there. An expired token shows the landing.
    - The client uses `createRoot` and replaces the static markup. The entrance animation only slides blocks by 14px and never touches opacity, so the swap does not blink. The only markup difference is the current-year footer text, which is the year of the build.
    - `useAuthPageChrome` adds the `auth-page` class to `<html>` only after mount, so the prerendered page has no dark overscroll background until JS runs.
    - JSON-LD lives in `index.html`, so `app.html` and the dev server carry it too (harmless, the app routes are disallowed in robots.txt).
    - The SSR build uses `configFile: false` with only the React plugin, because the app config's `manualChunks` does not apply to SSR. Tailwind is not needed there: the CSS comes from the client build.
    - `build:public` also runs the prerender.
    - The feature grid has 7 cards (the brief listed 7): the Excel card spans the full row.
  - Landing copy for owner approval:
    - h1: "Gestioná tu taller de reparaciones, de la recepción a la entrega."
    - Sub: "Órdenes, clientes, presupuestos y cobros en un solo lugar. Tu cliente sigue su equipo desde un link."
    - CTAs: "Probar gratis", "Ya tengo cuenta". Note: "14 días de prueba, sin tarjeta."
    - Sections: "Todo lo que pasa en el taller" (7 cards, PRO badge on Cobros y caja and Inventario de repuestos), "Cómo funciona" (Cargá el equipo, Reparalo y avisá, Entregá), "Planes" (Plan gratis: "Gratis", hasta 25 reparaciones por mes, 1 usuario; PRO: "Precio en la app"; "Probá PRO 14 días, sin tarjeta. Al terminar, tu taller pasa al plan gratis."), "Preguntas frecuentes" (5), final CTA "Ordená tu taller desde hoy.".
    - All copy lives in `src/features/landing/landingContent.ts`.
  - Open questions for the owner: the hero headline and the "Ejemplo ilustrativo" order card; whether to drop the PRO footnote; whether the Excel export deserves its full-width card.

- 2026-12-18: T5 done, route delegated (one writer), commits ed49746 (date helpers), 1981d21 (disabled reasons) and 585f235 (copy).
  - Evidence: `npx vitest run` 191 files / 2094 tests pass; `npx tsc -b --noEmit` clean; `npx eslint src e2e vite.config.ts` clean; `npm run build` ok. E2E not run (T6); e2e specs edited for the new copy.
  - RED observed: the new format helper tests failed first with `TypeError: formatDateTimeLong is not a function` (not an assertion RED); the export, closure, access-exit and tracking reason tests failed with real `Unable to find an element with the text` errors, and 17 existing tests failed on the old copy before they were updated.
  - Disabled reasons (visible text, plus `aria-describedby` on the buttons that have one):
    - Export: one line under the Excel button (under the ZIP button when restricted): "Procesando tu pedido. Esperá a que termine." / "Esperá N s para volver a intentar." / "El reporte Excel no está disponible: solo el titular del taller con el email verificado puede exportar."
    - Closure: "Para continuar, escribí tu contraseña actual y la frase CERRAR MI TALLER." (or only the missing part, or the 100-character limit).
    - Access exit: "Para continuar, escribí tu contraseña actual y marcá la confirmación." (or only the missing part).
    - Seguimiento: "Todavía no podés responder: estamos actualizando el presupuesto." / "Para responder, primero actualizá el presupuesto." The cooldown line "Demasiadas solicitudes. Reintentá en N s." already existed.
  - Copy (old → new):
    - "Orden #id" → "Reparación #id" (Repuestos, Caja, RepuestoFormModal selected label); "Orden y fecha" → "Reparación y fecha"; Caja and Email preview "Orden" column → "Reparación".
    - "Orden 0040" → "Reparación 0040" (MovimientosArticuloModal); "Orden OF-…" → "Reparación OF-…" and "la orden" → "la reparación" in ResumenDigitalPage (h1, back link, detail, QR alt, errors).
    - "la orden pasa a …" → "la reparación pasa a …"; PhotoUploadPanel, FotoUploader, repairPhotos "orden" → "reparación".
    - "Usado en / Cambio en / Quitado de orden" → "… reparación"; "Orden cerrada: no cambia más de estado." → "Reparación cerrada: …".
    - Empty states: "Sin clientes/equipos/repuestos/empleados/movimientos/artículos/cobros…" → "No hay …"; filtered lists in Clientes, Equipos, Repuestos and Inventario → "Sin resultados para tu búsqueda".
  - Dates: added `formatDateLong` and `formatDateTimeLong` to utils/format.ts (same local-time convention as the existing helpers, graceful on invalid input). LegalDocumentPage, AccountClosurePage and AccountLegalHistory use them; AccountExportPage uses `formatDateTime` ("18 dic 2026, 14:30" instead of the Intl medium style).
  - Skipped: DataTable's default empty text (no usages); RepuestosSection `disabled` plus `aria-disabled` (different conditions, deliberate: it keeps the closed-repair button focusable with its reason, so not a bug); the Dashboard "Orden" column header, the many remaining "la orden" strings in the repair detail, estados, reparacionReglas and form/error copy, and ReparacionesLista's "No encontramos reparaciones" (it cannot tell filtered from empty). Left for a follow-up pass.

- T6 (inline, 2026-12-18):
  - First Docker e2e: 172 passed, 7 failed. Every failure came from specs still clicking the old "Activar modo oscuro" toggle.
  - Added the `setThemePreference` and `themeToggle` helpers in `e2e/helpers.ts`, and updated export, kanban and mobile specs (`test(e2e): pick the theme…`). The three specs then passed 59 out of 59.
  - Full Docker e2e rerun: 178 passed, 1 flaky. The flaky one is the known `navigation-mobile.spec.ts:84` on mobile-webkit, unrelated. Exit 0.
  - Hands-on (Vite dev):
    - The landing renders on desktop and mobile. Hero CTAs moved into the first screen and the header links stay on one line (`c041611`).
    - Titles are per route ("Iniciá sesión · OrdenFix", "Términos y condiciones · OrdenFix").
    - Head carries `favicon.ico`, the SVG, the opaque `apple-touch-icon` and the manifest, and `og:image` is absolute.
    - On reload, a light OS gives `data-theme=light` and `theme-color #F5F5F3`.
    - Live OS switching could not be exercised in the built-in browser: its color-scheme emulation fires no `change` events (a probe listener got 0). It is covered by `ThemeBootstrapper.test.tsx` "follows OS changes live".
  - `npm run build`: `dist/index.html` h1 is the hero headline, `dist/app.html` has an empty root, and the vercel rewrite points to `/app.html`.
  - Pending for production: the Vercel `/` vs `/app.html` serving, `/favicon.ico` and `/robots.txt` served as files, and a share preview check.

## Next step

Owner approval of the landing copy, then deploy (frontend only) and the production checks above.

## Follow-up batch (2026-12-19)
- Branch `review/copy-headers`, on top of `fix/repair-email-card`.
- Copy: "orden" became "reparación" wherever it names the job. It stays for the order number and document ("Orden" column, "Orden de trabajo"), the approved landing copy, and the Excel export page, whose sheet is called "Órdenes". Backend messages and the WhatsApp text for cancelled repairs still say "la orden".
- Headers: `PageHeader` is shared by Cuenta, Exportar, Cierre, Baja de acceso, Planes and the email-verification preview. List pages keep the hidden h1 and their toolbar, which were already uniform.
