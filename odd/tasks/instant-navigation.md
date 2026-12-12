# Instant navigation

**Status:** closed: implemented, verified and reviewed. Merge and push belong to the user. Branch `feat/instant-navigation`, cut from `main` at `faf9b15`.

## Objective

Moving between sections must feel immediate, and opening the app must download only what the first screen needs.

## Problem and evidence (2026-12-12)

| Cause | Evidence |
| --- | --- |
| Every page ships in one bundle | `src/router/index.tsx` imports all pages eagerly. `vite build`: entry 674.57 kB / 194.27 kB gzip, about 290 kB gzip of initial JS. A customer opening `/seguimiento/:codigo` downloads the whole workshop panel |
| Entering or leaving `/cuenta` blanks the app | `AccountRoute` creates a new `account-session` query with a blocking full-page loader; the menu disappears until `/perfil` answers |
| Data is only requested after the page mounts | No prefetch anywhere. Unused data is dropped after 5 minutes (default `gcTime`) |
| Repair detail shows a full loader | `ReparacionDetallePage.tsx` is the only section without a skeleton |
| Scroll position leaks between pages | No `ScrollRestoration`; search-param updates already pass `preventScrollReset` |

## Constraints

- Account pages keep demanding a fresh `/perfil` observation before showing their content.
- `reparacion.detail` keeps `refetchOnMount: 'always'` and is never data-prefetched: its credentials live outside the cache.
- Never prefetch or lengthen: `repair-email`, `suscripcion`, `legal.*`, `account-session`, `stateCounts`.
- `inventario`, `caja`, `cobros` and `datos-cobro` keep the default `gcTime`; prefetch only when the cached plan enables them. `usuarios` only for ADMIN.
- No data prefetch for a restricted workshop, an unverified email, a missing cached subscription or a missing/expired token.
- A failed prefetch is silent: no toast and no upgrade modal.
- No new dependencies. UI copy in Spanish, as the rest of the app. Never read `.env` files. Never push.

## Decisions

- **Route `lazy`, not `React.lazy`:** the previous screen stays visible while the next one downloads, `useNavigation` exposes the pending state, and download failures reach `RouteError`. Cost: on a cold load the page chunk precedes `/perfil`.
- **Stale chunks after a deploy:** Vercel rewrites unknown paths to `index.html`, so an old chunk URL fails as a module. `RouteError` reloads once automatically (never when offline), then falls back to the existing retry screen.
- **The shell is not hoisted to a layout route:** keeping the old page during the download already avoids the blank screen; hoisting touches 20 pages for little visible gain.

## Tasks

- [x] **N1 Split routes.** Guards become layout routes with `<Outlet />`; every page uses route `lazy` through one shared loader map. Root `HydrateFallback`, delayed navigation progress bar, one-time reload for stale chunks.
- [x] **N2 Keep the shell around Cuenta.** With a cached profile, `AccountRoute` shows the shell plus a content skeleton while validating. For `purpose="session"` it renders from the cached profile and revalidates in the background; a failed background check does not replace the screen.
- [x] **N3 Prefetch.** Page chunks when idle; section data on hover, focus and pointer down, with the exact key of the page's first render. `queryOptions` extracted and shared by hook and prefetch. `gcTime` 30 minutes for clientes, equipos, repuestos, reparaciones (list and board).
- [x] **N4 Detail skeleton and scroll.** Skeleton for the repair detail; `ScrollRestoration` at the root.
- [x] **N5 Verify.** Full checks, bundle comparison, and a real browser pass against a mock API.

## Acceptance

- Initial JS for `/seguimiento/:codigo` and `/login` contains no workshop page; entry chunk well under the 674 kB baseline.
- Returning from Cuenta to a section shows no loader when the profile is cached.
- Hovering a section and clicking it produces one request, not two.
- Session, role, plan and legal gates behave as before: existing tests stay green without weakening them.

## Checks

TDD is **ON** (earlier user choice, `odd/tasks/charge-session-expiry.md`). Runner: `npx vitest run <file>`. Closure: `npx vitest run`, `npm run typecheck`, `npx eslint src e2e-real`, `npx vite build`.
Known failures on the base: `npm run test:release` 1 of 45; lint errors only inside git-ignored `release-validation.local/`.
Playwright suites are not run locally: installing its browsers was declined. CI runs `e2e/` after a push.

## Delivery

Forecast: about 800 authored lines. Work-unit commits on the branch, no pull request; the user merges and pushes. Reviewed boundary starts at `faf9b15`.
Engram mirror: pending, its tools are unavailable in this session.

## Evidence

| Task | Commits | Route |
| --- | --- | --- |
| N1 | `b7f8d2e`, `89943dd` | delegated writer; vendor split inline |
| N2 | `141852b`, `455998a` | delegated writer; correction inline after reading the diff |
| N3 | `eaf05f9`, `61f6a5a` | delegated writer, interrupted when the external disk unmounted; finished inline |
| N4 | `c980168` | inline |

**Correction accepted during N2:** a cached profile that denies access (restricted workshop, unverified email) never decides. Redirecting from stale data would expel a user whose access was just restored.

**Checks on `c980168`:** vitest 129 files / 1317 tests, typecheck and `eslint src e2e-real` clean, build without size warnings. After the last full run only a type import in `prefetch.test.tsx` changed; `src/router` and the detail page tests were rerun (115/115).

**Initial JS (gzip):** about 289 kB before, 178 kB after. App code downloaded again on each deploy: 194 kB before, 37 kB after plus the pages opened.

**Real browser pass** (production build, fake API with 400 ms latency, desktop viewport):

| Step | Screen | Data |
| --- | --- | --- |
| Section hovered 600 ms, then clicked | 12 to 28 ms | same moment, one request |
| Section clicked without hover | 11 ms | 422 ms, skeleton meanwhile |
| Cuenta | 14 ms, menu always present | 428 ms |
| Back from Cuenta to a section | 12 ms | same moment, `/perfil` in the background |

Also observed: the tracking page downloads no panel page; a new page opens at the top and Back restores the position; a missing chunk reloads the app exactly once, then shows the retry screen, and retry recovers.

**Not run:** Playwright suites (CI runs `e2e/` after a push) and a touch device. `npm run test:release` was not rerun.
**Known limit:** a stale board with several loaded pages refetches all of them on hover, as it already did on mount.

**Review:** granted by the user; one consolidated reliability lens, approved and acknowledged (lineage `review-f6359464c1faaf00`, medium risk). Its two non-blocking warnings were checked and need no change:

- *Clientes and board prefetches could toast on failure.* Both fetchers always pass `errorMode: 'inline'` (`clientes.queries.ts:49`, `reparaciones.queries.ts:84`).
- *Account pages now share one `/perfil` observation.* Not introduced here: a probe with the previous flat route shape showed the guard already stayed mounted between sibling routes. A fresh observation is required on entering Cuenta, not between its pages.
