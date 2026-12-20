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
- [ ] N1 Números shell: route, redirects, nav item, tabs, shared period in the URL, permissions.
- [ ] N2 Move Cobros and Ganancias content into the tabs, reusing their components and queries.
- [ ] N3 Summary row and Inicio links.
- [ ] N4 Checks: Vitest shards, tsc, eslint, Docker e2e, screens at 1440 and 320 in both themes, owner hands-on.

## Progress
