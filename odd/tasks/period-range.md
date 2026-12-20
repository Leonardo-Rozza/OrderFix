# Period range picker and quieter module pages

Branch `feat/period-range` in both repos, built on `feat/google-login` (deployed together).
TDD: on (Vitest + msw in the frontend, `./mvnw test` in the backend).

## Objective
Owner feedback 2026-12-20 on Cobros and Ganancias:
1. The side panels that explain a module ("Qué muestra Cobros", "Qué cuenta Ganancias") add noise.
   Move them behind a small "¿Qué incluye?" control next to the page title that opens a popover
   (click or tap, keyboard reachable, Escape closes). Same text, nothing lost.
2. Empty-state titles feel too big: one step smaller everywhere.
3. Ganancias: keep the month arrows and add a range calendar (two months side by side on desktop,
   one on mobile, the chosen days shaded, like travel sites) to see any range of days or months.
   Cobros uses the same range calendar instead of its two separate date fields.

## API contract (backend G-R1)
`GET /api/ganancias?desde=YYYY-MM-DD&hasta=YYYY-MM-DD` (both required together; `mes` and a range are exclusive).
- Inclusive days in Argentina time, `desde <= hasta <= today`, at most 366 days.
- Errors 400 with codes: `RANGO_INVALIDO` (bad or reversed dates, mixed with `mes`), `RANGO_MUY_LARGO`, `RANGO_FUTURO`.
- Response: the monthly DTO plus `desde` and `hasta` (always present; for `mes` they are the month's
  first and last day). For a range, `mes` is null, `enCurso` is true when `hasta` is today,
  `anterior` and `comparacion` are null and `sinComparacion` is `RANGO`.
- Frontend copy for `RANGO`: "La comparación con el mes anterior y la inflación se ve eligiendo un mes entero."

## Tasks
- [ ] R1 backend: range query on /api/ganancias with tests and API docs.
- [ ] R2 frontend: "¿Qué incluye?" popovers, smaller empty states, DateRangePicker on Ganancias and Cobros, tests.
- [ ] R3 checks: full Vitest, tsc, eslint, Docker e2e, `./mvnw test`, hands-on with the owner.

## Progress
