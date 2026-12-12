# Instant navigation

**Status:** in progress. Branch `feat/instant-navigation`, cut from `main` at `faf9b15`.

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

- [ ] **N1 Split routes.** Guards become layout routes with `<Outlet />`; every page uses route `lazy` through one shared loader map. Root `HydrateFallback`, delayed navigation progress bar, one-time reload for stale chunks.
- [ ] **N2 Keep the shell around Cuenta.** With a cached profile, `AccountRoute` shows the shell plus a content skeleton while validating. For `purpose="session"` it renders from the cached profile and revalidates in the background; a failed background check does not replace the screen.
- [ ] **N3 Prefetch.** Page chunks when idle; section data on hover, focus and pointer down, with the exact key of the page's first render. `queryOptions` extracted and shared by hook and prefetch. `gcTime` 30 minutes for clientes, equipos, repuestos, reparaciones (list and board).
- [ ] **N4 Detail skeleton and scroll.** Skeleton for the repair detail; `ScrollRestoration` at the root.
- [ ] **N5 Verify.** Full checks, bundle comparison, and a real browser pass against a mock API.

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

