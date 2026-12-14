# In-app redesign: tokens, top bar shell and Dashboard (direction A)

## Objective
Bring the in-app UI to design direction A ("Banco de trabajo"), starting with the global
palette and type, the navigation shell and the Dashboard, without changing app behavior.

## Problem and why
The auth screens already use direction A (`odd/tasks/auth-redesign.md`); the app behind them
still has the old teal look and a left sidebar. The owner chose: no sidebar, a horizontal top bar
(logo left, nav centered, "+" and account right), a mobile bottom bar with icon + label, rounded
corners, and both light and dark themes. Design boards (canvas
https://claude.ai/artifact/WrbysLq8q8dJ91jB3wqZCA): `A-Inicio.dc.html` (dark),
`A-Inicio-Claro.dc.html` (light), `A-Movil.dc.html` (mobile).

## Scope
- In: global tokens (both themes), fonts, radius, Logo mark, favicon/theme-color, toasts,
  DataTable palette bypass; app shell (top bar, account menu, mobile header and bottom bar);
  DashboardPage and DashboardRepairSummary.
- Out: auth screens (own scoped theme), other pages' layouts (they inherit tokens only),
  backend, behavior changes.

## Constraints
- Keep the theme toggle: dark tokens = board A dark, light tokens = board A light.
- Light theme accent is #C2410C (white text) instead of the board's bright fill, so text links
  and buttons pass WCAG AA; dark theme keeps #FF6A1A with dark text.
- Keep accessibility contracts: `header` landmark, `nav[aria-label="Principal"]`, logo link
  name `OrdenFix — Taller X — Ir al inicio`, skip link, 44px targets on mobile, Más sheet.
- Owner rule: rules visible, disabled actions explain why, simple UI.
- Remove the "HOJA" style captions everywhere (owner disliked them on the login).

## Policy
- TDD ON (explicit prior choice, `odd/tasks/charge-session-expiry.md:15`). Runner: Vitest;
  Playwright via `scripts/e2e-docker.sh`.
- Native RDD ON. Owner pre-granted review consent for this redesign stream (2026-12-13) and
  authorized Claude to merge into main and push after all checks pass. No AI attribution in commits.
- Delivery: feature-branch-chain; one commit (slice) per task, each reviewed.

## Tasks
- [x] U1 Global tokens and type: palette for both themes, Archivo/IBM Plex Mono, display
  font utility, radius scale (controls 12px, cards 18px), Logo wrench mark, favicon,
  theme-color, `::selection`, themed toasts, DataTable on tokens. Route: delegated direct.
- [x] U2 Shell: desktop top bar replaces Sidebar + Navbar (logo / centered nav / "+" new repair,
  theme toggle, account menu with plan usage, Empleados, Cuenta, Cerrar sesión); mobile header
  and bottom bar restyled. Update unit and e2e selectors that pinned the sidebar. Route: delegated direct.
- [x] U3 Dashboard per board: date + greeting, KPI row, stage bar with legend (keeps the
  dt/dd summary and the 12 state links), recent intakes, "Para revisar" panel. Route: delegated direct.
- [x] U4 Verification: typecheck, eslint src, full Vitest, build, full e2e in Docker, browser
  check desktop/mobile in both themes; reviews; merge and push.

## Acceptance
- Dashboard matches the boards in layout, palette, type and radius in both themes.
- No sidebar on any width; top bar never wraps (nav scrolls or collapses gracefully).
- Existing unit and e2e suites pass, with selector updates justified in this document.

## Progress
- Branch `feat/app-shell-redesign` from `e6789ae`.

- U1 (route: delegated direct, one writer). RED: 4 new test files, 6 failing tests (missing
  `WrenchMark`, `toasterOptions`, DataTable `gray-`/`dark:` classes, Logo mark/wordmark). GREEN: same
  tests pass. No existing test needed changes. Checks: `npx vitest run` 144 files / 1490 tests
  passed; `npm run typecheck` clean; `npx eslint src` clean; `npm run build` ok (built CSS has
  `.font-display`, `.rounded-xl`=`--r-md`, `.rounded-2xl`=`--r-lg`).
- U1 decisions: `rounded-xl`/`rounded-2xl` remapped through `--radius-xl/2xl` (12/18px); `card` uses
  `rounded-lg` (18px); `font-display` is a Tailwind `@utility` (Archivo, stretch 70%, weight 800);
  Manrope/JetBrains removed from the Google Fonts link (no other use; CSP unchanged); toasts via
  `components/toasterOptions.ts`; `--selection` token added; wrench art lives in
  `components/brand/WrenchMark.tsx`. `public/favicon-32x32.png` (alternate icon) is still teal: no
  SVG rasterizer available here; regenerate it later.
- U1 contrast (WCAG ratios; dark / light): text on bg 14.90 / 16.42; text on surface 14.15 / 17.92;
  text-2 on bg 7.00 / 6.04; text-2 on surface 6.65 / 6.60; text-3 on bg 5.11 / 4.18; text-3 on
  surface 4.85 / 4.56; text-3 on surface-3 4.54 / 3.93 (>= 3 required); primary on bg 6.26 / 4.74;
  primary-fg on primary 6.26 / 5.18; primary-soft-fg on primary-soft 8.33 / 6.43. No adjustments needed.

- U2 (route: delegated direct, one writer). Folded in two U1 follow-ups: wordmark is "OrdenFix" in the DOM
  with CSS `uppercase` (Logo, AuthMark; `Logo` gained `wordmarkClassName`), and the radius scale is strictly
  increasing `--r-sm 8 / md 12 / lg 14 / xl 16 / 2xl 18` (`card` stays `rounded-2xl` = 18px; documented in
  index.css; `rounded-xl` now 16px, `rounded-lg` 14px).
- U2 shell: new `TopBar` (desktop `header`, `hidden lg:block`; logo link / centered nowrap scrolling nav /
  "+ Nueva reparación" -> `/reparaciones?nuevo=1` / ThemeToggle / account menu) and `AccountMenu`
  (@floating-ui, non-modal group "Cuenta": identity, FREE usage block, Plan, Cuenta, Empleados, Cerrar
  sesión, Reintentar perfil; Escape and focus return). `Navbar` is now the mobile header only
  (`lg:hidden`); `BottomNav` restyled (soft-orange pill behind the icon, rounded top). `Sidebar` deleted;
  `DashboardLayout` lost `lg:pl-64`. The page title is a visually hidden `h1` in TopBar (same as before:
  desktop-only). `nav.tsx` exports `topBarSections` / `accountMenuSections` (renamed in U3 from `topNavItems` / `accountMenuItems`, whose comment described the wrong group). The "+" is hidden in restricted,
  preview and account modes. Two `header` elements exist, one is `display:none` per breakpoint.
- U2 tests: RED observed for the follow-ups and nav groups (Logo, AuthLayout, nav.test, radiusScale: 9
  failing before the change). TopBar/AccountMenu tests (32) were written before the components but their
  first run was together with the implementation, so no separate RED run is recorded for them. Sidebar and
  Navbar assertions were ported (logo link names, plan usage 7/25 and CTA matrix, identity, retry,
  Cobros -> /caja, Cuenta aria-current on subroutes, prefetch, logout -> /login, restricted/preview).
  Navbar.test now asserts no desktop identity or heading (justified: moved to TopBar/AccountMenu).
  Checks: `npx vitest run` 147 files / 1516 tests passed; `npm run typecheck` clean; `npx eslint src`
  clean; `npm run build` ok. Playwright not run.
- U2 e2e edits (not run; parent to run): `e2e/helpers.ts` (new `openAccountMenu`; decides by viewport width >= 1024 in U3, no-op below);
  `e2e/unsaved-forms.spec.ts` (Clientes link now in the header nav; dashboard "Nueva reparación" was scoped to
  `#contenido` in U2 because the page button shared the top-bar "+" name; U3 removed the page button and
  restored the unscoped locator there and in `e2e/list-url-state.spec.ts`);
  `e2e/account.spec.ts` (Cuenta current state read from the account menu; logout opens the menu first);
  `e2e/email-verification.spec.ts` (header nav replaces `aside nav`; logout visibility opens the menu;
  "Nueva reparación" scoped to `#contenido`). `navigation-mobile.spec` needed no change (hidden navs are display:none, so role
  queries resolve to the visible one); `planes.spec` was fixed by the coordinator in 299c53c (opens the
  account menu before checking the plan link).

- U3 (route: delegated direct, one writer). U2 follow-ups: `openAccountMenu` waits on the viewport and the
  "Cuenta" group; the desktop bar shows a visible "Reintentar perfil" button next to the avatar when the
  profile fails; the mobile header has the "+" (44px, hidden in restricted/preview/account modes); BottomNav
  labels are `<span class="text-[11px]">` (the unlayered `button { font: inherit }` base rule overrides
  utilities on the button element itself, which made "Más" 16px); nav exports renamed.
- U3 dashboard: `greeting.ts` (time-of-day greeting, first name, short es-AR date); header with mono date,
  display-font greeting (`Buen día, Juan.`) and subtitle, ExportExcelButton kept, page-level "Nueva
  reparación" removed (top bar "+" / mobile header "+"); KPI cards with mono label, display number and hint
  (label's grandparent is still the card for dashboard-compact.spec); `DashboardRepairSummary` is full
  width with the segmented stage bar (`aria-hidden`, one segment per non-empty phase, phase dot colors)
  above the unchanged dt/dd phases (now 6 columns on lg), total moved to the section header, toggle and 12
  links (grid on wide screens); recent entries as an aligned column grid on sm+ (order, equipment, client,
  status+payment, total) and stacked on mobile; "Para revisar" panel (stock bajo when inventory is on, and
  "equipos listos para retirar" linking to `/reparaciones?vista=board&etapa=LISTO`), hidden when empty.
- U3 tests: RED observed before implementation: 10 failing tests plus the missing `greeting` module
  (DashboardPage greeting/date/Para revisar/no page button, stage bar, mobile "+", TopBar retry, BottomNav
  label size). GREEN afterwards. Existing DashboardPage assertions changed only for the removed page button
  and the new greeting (regex on the time-of-day word). Checks: `npx vitest run` 149 files / 1539 tests
  passed; `npm run typecheck` clean; `npx eslint src` clean; `npm run build` ok. Playwright not run.
- U3 e2e edits (not run): `helpers.ts` (`greetingHeading`, viewport-based `openAccountMenu`); `auth.spec.ts`,
  `mobile.spec.ts`, `session-idle.spec.ts`, `unsaved-forms.spec.ts` (greeting matcher instead of
  "Hola, ..."); `unsaved-forms.spec.ts` and `list-url-state.spec.ts` (shell "+" is the only "Nueva
  reparación" on the dashboard). `pulido-inicio-clientes.spec.ts:159` (320px empty state) now finds the
  mobile header "+" and needs no edit; `dashboard-compact.spec.ts` keeps its DOM contract (see KPI note) but
  its desktop vertical-fit assertion on the empty dashboard is the one to watch.

- U2/U3 e2e executed (Docker): after U2 the full suite had 171 passed, 1 failed (`planes.spec.ts`: the
  plan link moved into the account menu; fixed in 299c53c) and 1 known WebKit flake. After U3, 171 passed with
  2 known mobile-webkit flakes (kanban.mobile, navigation-mobile "Más"); `dashboard-compact.spec.ts` passed,
  including the empty-dashboard vertical fit.
- U4 fixes found by screenshots and the U3 review: order numbers wrapped in the recent intakes table
  (cce0d01, wider first column + nowrap); "Para revisar" repeated each count as a separate figure (81df1b6,
  RED test first: count shown once, inside its sentence).
- U4 checks on 81df1b6: `npx vitest run` 149 files / 1539 tests passed; typecheck clean; `npx eslint src`
  clean; build ok; full Docker e2e 173 passed, 0 failed, 0 flaky. Screenshots (Docker chromium, mocked API)
  checked at 1440x900 dark/light, 1100x760 dark and 390x844 dark/light, account menu open on desktop.
- Reviews (owner pre-granted consent): U1 review-5421839191e9e6db approved (7 advisories), U2
  review-e5c4463b21c97f5e approved (10 advisories; the profile-retry, openAccountMenu, nav naming and task
  log items folded into U3), U3 review-3b11acabc8f172ac approved (7 advisories; duplicated counts fixed in
  81df1b6). Open advisories for a later cleanup: shared create-button component (Navbar/TopBar), dense
  greeting regex in e2e helpers, hardcoded section id, "Ver listos" link contract test, radius test cwd.

## Next step
Merge to main and push (owner-authorized for the redesign stream). Then: other in-app pages inherit the
tokens; next module work per the v1 roadmap.
