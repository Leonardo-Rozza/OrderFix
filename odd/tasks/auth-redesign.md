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
- [ ] T4 Verification: typecheck, lint, unit, build, auth-related e2e in Docker,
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

## Next step
T4 (verification: e2e in Docker, visual check desktop and mobile).
