# Números: Cobros and Ganancias in one section

Branch `feat/numeros` (frontend only; the API already covers both). TDD on (Vitest + msw).
Owner approval 2026-12-20: "el módulo ejemplo ese, Números, me gusta. ¿Podemos implementarlo?"

## Problem
Cobros (money that came in) and Ganancias (what delivered repairs earned) look like separate islands,
each with its own period selector. The owner wants the money modules to feel like one place.

## Decisions
- One nav item "Números" replaces "Cobros" and "Ganancias" (desktop and mobile nav).
- Routes `/numeros/cobros` and `/numeros/ganancias` (`/numeros` → the tab the person can see first).
  Old `/caja` and `/ganancias` redirect keeping their query string, so bookmarks and Inicio links keep working.
- Two tabs, "Cobros" and "Ganancias" (accessible tablist, URL-driven).
- ONE period control above the tabs, shared by both: month arrows + the range calendar (DateRangePicker),
  kept in the URL (`?mes=` or `?desde=&hasta=`), so switching tabs keeps the period.
  Default: the current month for both (Cobros used to default to today; "Hoy" stays one click away).
- A short summary row on top for admins: Cobrado (Cobros), Total trabajado and Ganancia (Ganancias) of the
  same period, each linking to its tab, with one line that says why "cobrado" and "trabajado" differ.
- Permissions unchanged: Ganancias is ADMIN only; an employee sees only the Cobros tab with today's
  cobros (existing CAJA_SOLO_DEL_DIA rule), and the period control explains why it is locked.
- "¿Qué incluye?" for Números explains both tabs; each tab keeps its own explanation.
- Inicio's Caja card links into Números.
- Inventario stays its own module (operations), not part of Números.

## Tasks
- [x] N1 Números shell: route, redirects, nav item, tabs, shared period in the URL, permissions.
- [x] N2 Move Cobros and Ganancias content into the tabs, reusing their components and queries.
- [x] N3 Summary row and Inicio links.
- [ ] N4 Checks (2026-12-20: summary cards became the tabs in 42737dd; Vitest 1405+1305, tsc, eslint, full Docker e2e 257 passed, screens checked at 1440 dark and 320; pending owner hands-on and deploy): Vitest shards, tsc, eslint, Docker e2e, screens at 1440 and 320 in both themes, owner hands-on.

## Progress

### N1-N3 (2026-12-20)
- N1 `54ceb0f`: period module (`features/numeros/periodo.ts`, `usePeriodoNumeros`, `SelectorPeriodo`), `NumerosTabs` (WAI-ARIA tabs, URL driven), `LegacyRedirect`.
- N2 `3294da8`: `NumerosPage` shell at `/numeros` and `/numeros/:tab`, `CobrosTab` / `GananciasTab` extracted from the old pages (deleted), `/caja` and `/ganancias` redirect keeping query and hash, one "Numeros" nav item (`siempreParaAdmin`: Ganancias does not depend on the plan), prefetch and preview page updated, old tests ported, e2e specs updated, new `e2e/numeros.spec.ts` and three 320/390 specs in `mobile.spec.ts`.
- N3: `ResumenNumeros` (admins only, same query keys as the tabs), Inicio Caja card links to `/numeros/cobros` (today and month) and `/numeros/ganancias`.
- Route declaration: all inline (one writer, tightly coupled files).
- Decisions: Cobros month -> `desde`=1st, `hasta`=min(last day, today) (API rejects future days); the Cobros API error is now inline so RANGO_* codes are explained; a single tab (employees) draws no tablist; employees see the "solo hoy" note instead of a period control; per-tab info buttons are "¿Qué incluye Cobros?" / "¿Qué incluye Ganancias?"; "Hoy" button added to the period control (one-day range).
- Checks: Vitest 2 shards, tsc and eslint clean; e2e (Docker) numeros, date-input, list-url-state, period-range, navigation-mobile, gating, ui-email-integration, inicio and mobile (-g numeros|ganancias|cobros, 320/390): all green (numeros.spec 5, mobile 10 at 320/390, the rest 41).
- N4 pending: screens at 1440/320 in both themes, owner hands-on.

### Follow-up: cards are the tabs (2026-12-20)
- The summary row is gone; `NumerosTabs` now draws two selectable cards (WAI-ARIA tablist, URL driven): Cobros shows Cobrado, Ganancias shows Total trabajado and Ganancia (Pérdida when negative; a dash when unknown or failed). Figures come from `useResumenNumeros` (same query keys as the tabs). Selected card: primary border and soft fill. Explanatory line kept under the cards.
- Tab bodies no longer repeat the totals: Cobros keeps "N cobros · dates", "Por método" and the list (employees keep "Cobrado hoy"); `ResumenMes` keeps Trabajos entregados and Costo de repuestos.
- Cards sit side by side on mobile; "Hoy" shares the row of the date picker (aria-label "Ver solo hoy"). Tab panel has a heading plus its "¿Qué incluye?".
- Checks: Vitest 2 shards, tsc, eslint, Docker e2e (numeros, gating, date-input, list-url-state, period-range, navigation-mobile, ui-email-integration, inicio: 42 green; mobile -g numeros|ganancias|cobros at 320/390/landscape/webkit: 20 green).
- Not verified: screenshots at 1440/320 in both themes.
