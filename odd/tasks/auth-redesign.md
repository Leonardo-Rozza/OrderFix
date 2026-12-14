# Auth screens redesign (direction A · Banco de trabajo)

## Objective
Restyle the public authentication screens with the chosen visual direction A
("Banco de trabajo"), including the first "wow" entrance animation, without
changing any auth behavior.

## Problem and why
The app works, but its look is generic. The owner chose direction A in the
design canvas (https://claude.ai/artifact/WrbysLq8q8dJ91jB3wqZCA, board
`Main.dc.html`): continuous dark blueprint grid, orange accent, condensed
Archivo headings with IBM Plex Mono, rounded sheets, and an exploded-view phone
illustration. The login is the first screen every user sees, and the auth
screens are isolated from the rest of the app, so they go first. The app shell
(top bar, inicio, light/dark) follows after the modules settle.

## Scope
- In: `/login`, `/register`, `/olvide-password`, `/reset-password`,
  `/verificar-email`; a shared auth layout; scoped theme tokens; new fonts; the
  new wrench mark for auth screens; GSAP entrance animation.
- Out: in-app screens, `src/components/ui.ts`, `Logo` defaults, the
  `[data-theme]` tokens, `AccountAccessExitPage`, backend, behavior changes.

## Constraints
- Auth screens are always dark (scoped tokens); the app theme toggle is untouched.
- Keep every label, placeholder, role, Spanish text and route that unit and
  e2e tests rely on (exactly one `role="status"` banner on login).
- Respect `prefers-reduced-motion`; GSAP must not run (or break) under jsdom.
- Rounded corners: sheet 24px, controls 12px, chips pill.
- Owner UX rule: rules visible, disabled actions explain why, simple UI.

## Policy
- TDD ON (explicit prior choice, `odd/tasks/charge-session-expiry.md:15`).
  Runner: Vitest (`npx vitest run <file>`); Playwright via `scripts/e2e-docker.sh`.
- Native RDD ON; review per work-unit commit.
- Delivery: ask-on-risk with cached `feature-branch-chain`. Forecast ~650–800
  authored lines; slices = one commit per task. No push/PR (owner pushes).

## Tasks
- [x] T1 Auth shell: scoped theme + fonts, `AuthLayout` (split variant), wrench
  mark, exploded-phone illustration; Login and Register adopt it; retire `AuthAside`.
  Route: delegated direct (writer trigger: 2+ non-trivial files).
- [x] T2 Centered variant for Olvidé contraseña, Reset password and Verificar email.
  Route: delegated direct.
- [x] T3 GSAP entrance animation (illustration assembly + sheet stagger) with
  reduced-motion and jsdom guards; drop `.ofx-in` on auth wrappers.
  Route: delegated direct.
- [x] T4 Verification: typecheck, lint, unit, build, auth-related e2e in Docker,
  visual check in the built-in browser (desktop and mobile widths).

## Acceptance
- Auth screens match board `Main.dc.html` in layout, palette, type and radius.
- Existing unit and e2e auth tests pass unchanged (or only with justified selector updates).
- With reduced motion, content renders immediately with no animation.

## Progress
- Branch `feat/auth-redesign` created from `fdb4950`.
- T1 done (route: delegated direct). TDD: RED `npx vitest run src/components/auth` failed
  (cannot resolve `./AuthLayout`); RED `npx vitest run src/pages/AuthPagesScope.test.tsx`
  failed 2/2 against the old pages (no `.auth-a`, no illustration). GREEN: both pass.
  Checks: lint, typecheck clean; `npx vitest run src/pages src/components src/config`
  66 files / 531 tests passed. Note: LoginPage.test.tsx still mocks the deleted
  `AuthAside` module (harmless, test left unchanged as instructed).

- T2 done. RED: extended `src/pages/AuthPagesScope.test.tsx` failed 3/3 (no `.auth-a`
  on olvide/reset/verificar pages). GREEN: 5/5. `npx vitest run src/pages src/components`
  62 files / 495 tests passed; typecheck clean; `npx eslint src` clean. (`npm run lint`
  scans the untracked `release-validation.local/` fixtures and fails there, pre-existing.)

- T3 done. RED: `npx vitest run src/components/auth/useAuthEntrance.test.tsx` failed 2/4
  (`gsap.timeline` never called; sheet blocks not animated). The two no-op cases passed
  vacuously before the hook existed. GREEN: 7/7 in `src/components/auth`. Full checks:
  typecheck clean, `npx eslint src` clean, `npx vitest run` 140 files / 1478 tests passed,
  `npm run build` ok. e2e left to the parent (Docker).

- Fit fix `13dc438` (inline, parent): the login scrolled 81px at 1440x900 and the headline
  rendered at 75% width because `.auth-display` (unlayered CSS) beat the `[font-stretch:68%]`
  utility. Illustration capped at `44dvh`, column padding trimmed, `.auth-display-tight` added.
  Browser check: 1440x900 scrollHeight 900, headline 68%; 375px mobile register and
  olvide-password with no horizontal overflow. `npx vitest run` on auth tests: 34 passed.
- T4 done. Parent spot check `npx tsc -b --noEmit`: clean. Full Playwright in Docker
  (`scripts/e2e-docker.sh`): 169 passed, 3 flaky, 1 failed — all mobile-webkit, none on auth
  screens; the failure (`navigation-mobile.spec.ts:84`, in-app "Más herramientas" sheet) passed
  2/2 on rerun (`--project=mobile-webkit --repeat-each=2`). Same WebKit instability as the
  `main` baseline. `npm run lint` fails only on the git-ignored `release-validation.local/`
  fixtures (pre-existing); `npx eslint src` clean. Animation timing was not observed at real
  frame rate (the browser pane was hidden, ~1-2 fps); final states were checked by
  fast-forwarding the GSAP timelines.
- Native review: range `fdb4950..13dc438` (19 files, 795 lines), risk high (auth signal).
  Owner granted consent; four lenses approved with no blocking findings; acknowledged
  (lineage `review-fec733cab662eb65`). Advisory follow-ups (non-blocking): stale
  `vi.mock('../components/AuthAside')` in `LoginPage.test.tsx`; string-replace for the error
  field class in `authClasses.ts`; palette literals duplicated outside `auth.css`; an untested
  single-wrapper branch in `useAuthEntrance.ts`; sheet content stays hidden until its tween runs.

- Owner decision (2026-12-13): the form appears together with the phone, not after it.
  `SHEET_START = 0.1s` in `useAuthEntrance.ts` for both variants. TDD: RED
  `npx vitest run src/components/auth/useAuthEntrance.test.tsx` failed "expected 1.15 to be less
  than or equal to 0.15"; GREEN 6/6, plus a test for the single-wrapper branch (review advisory).
  Auth tests 36 passed, typecheck and `eslint src/components/auth` clean. Browser: timeline frozen
  at 0.6s shows the full form while the phone is still assembling.

- Post-release fix (owner report on production, 2026-12-13), branch `fix/auth-viewport`:
  (1) iOS Safari showed a light strip under its floating toolbar because `<html>/<body>` kept
  the app background; `useAuthPageChrome` adds `html.auth-page` (dark page background) and swaps
  `theme-color` to #16171a while an auth screen is mounted, restoring both on leave.
  (2) The split layout scrolled a few px on laptop heights (1440x780: +34px, 1280x720: +45px):
  the headline now scales with `min(5.3vw, 9dvh)` and the illustration is capped at `42dvh`.
  (3) Owner asked to drop the "MANUAL DE TALLER — HOJA 01" caption and the "HECHO EN ARGENTINA
  PARA TALLERES DE LATAM" tagline. TDD: RED `npx vitest run src/components/auth/AuthLayout.test.tsx`
  2 failed (no `auth-page` class; theme-color stayed #0D9488); GREEN 5/5. Checks: `npx vitest run`
  140 files / 1482 tests passed, `npx eslint src` clean, typecheck clean, `npm run build` ok,
  Docker e2e auth/cuentas/mobile/session-idle/email-verification 61 passed. Browser: no overflow at
  1024x700, 1280x720, 1440x780, 1440x900 and 375x812; html/body background rgb(22,23,26).
  Real iOS Safari not tested here (emulation only); the owner confirms on the phone.

## Next step
Owner reviews the animation pace on a real screen, then pushes. After that: address the
advisory follow-ups in a small cleanup unit, and later the app shell (top bar, inicio).
