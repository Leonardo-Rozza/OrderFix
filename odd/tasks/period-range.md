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
- [x] R1 backend: range query on /api/ganancias with tests and API docs (backend 0949f97; estimate 67e5c0f).
- [x] R2 frontend: "¿Qué incluye?" popovers, smaller empty states, DateRangePicker on Ganancias and Cobros, tests.
- [x] R3 checks (automated part done 2026-12-20: Vitest 1368+1282, tsc, eslint, Docker e2e 244 passed, `./mvnw test` 2506; Google switched to our own button + access-token flow, backend 96a9e80, frontend 8f799bf; owner tried Google and the screens; deployed 2026-12-20: backend main 67e5c0f, frontend main 4ba45c4): full Vitest, tsc, eslint, Docker e2e, `./mvnw test`, hands-on with the owner.

## Follow-up (owner feedback 2026-12-20, second round)
- [x] R4 "¿Qué incluye?" on every module page (Inicio, Reparaciones, Clientes, Equipos, Repuestos, Inventario, Cobros, Ganancias): short text of what the module shows. Rule for new modules: always add it.
- [x] R5 Ganancias header: the range trigger sits right after the month label, on the same row; remove the long hint next to the arrows ("Diciembre es el mes en curso…"); the disabled next arrow keeps explaining why through its tooltip/label.
- [x] R6 Estimated inflation: for a CLOSED month whose inflation is not published yet (INDEC publishes mid next month) and whose previous month's inflation is known, the comparison card asks "¿Querés estimarla con la inflación de <mes anterior> (X %)?". Accepting shows the comparison labelled "Estimado con la inflación de <mes anterior> (X %). Se reemplaza cuando se publique la de <mes>." The choice is remembered on this device with a visible "No estimar" action. The in-progress month keeps no comparison: a partial month against a full month would always look like a drop.
  API: `GET /api/ganancias?mes=YYYY-MM&inflacionEstimada=true`. Only acts when the month's inflation is missing and the previous one exists; then `comparacion` is computed with the previous month's rate and gains `estimada: true` and `inflacionDe: "YYYY-MM"` (both always present: `false`/null otherwise). When the estimate is possible but not requested, the response says so with `estimacionDisponible: {mes: "YYYY-MM", inflacion: <rate>}` (null otherwise). Ignored for ranges and the in-progress month.

## Progress

### R2 frontend (2026-12-20)
Commits on `feat/period-range`:
- 172e347 feat(ui): move module explanations behind a ¿Qué incluye? popover (InfoPopover, `PageToolbar` prop `info`, Cobros and Ganancias asides removed)
- cd811dd style(ui): make empty-state titles one step smaller (EmptyState and the Dashboard empty block: 14px bold)
- 2a70a6e feat(ui): add a DateRangePicker with a shaded two-month calendar (phone: Modal sheet, md+: floating dialog)
- b21a145 feat(ganancias): choose any range of days with the period picker (types, query key, error copy, URL `?desde&hasta`)
- 90a3815 feat(cobros): pick the period with the range calendar (drafts and typed dates removed; same `desde`/`hasta` params)
- 5075838 test(e2e): cover the period picker and the ¿Qué incluye? popover (new e2e/period-range.spec.ts, mobile.spec.ts, helpers mockApi range support, Cobros specs moved to the picker)

Decisions: "Volver al mes" and "Limpiar" in Ganancias go to the month where the range ends; ranges over 366 days are accepted by the calendar as a draft but cannot be applied (reason shown); a deep link with a too-long, future or reversed range reaches the backend and shows its 400 message without a retry button; a link carrying only one end in Cobros shows "Desde el ..." / "Hasta el ...".

Checks: `npx vitest run --maxWorkers=2 --shard=1/2` 114 files, 1341 tests passed; `--shard=2/2` 114 files, 1262 tests passed; `npx tsc -b --noEmit` clean; `npx eslint src e2e vite.config.ts` clean. Playwright specs written but not run (the parent runs them). Not checked in a browser: the range shading CSS and the 320px layout.


### R4–R6 frontend (2026-12-20, second round)
- R5: `SelectorMes` is now a single row (‹ label ›) with the range trigger right after it; the long hint is gone; a disabled arrow keeps `disabled`, a sr-only description (`aria-describedby`) and a Tooltip on its wrapper (mouse only; touch has the aria text only).
- R6: `useInflacionEstimada` (localStorage `ordenfix-ganancias-inflacion-estimada`), `inflacionEstimada=true` sent only when on and in month mode, query key `['ganancias', mes, 'estimada']`; card asks / labels / "No estimar".
- R4: `src/config/moduleInfo.ts` holds the texts (Inicio, Reparaciones, Clientes, Equipos, Repuestos, Inventario, Empleados); the Empleados permanent hint moved into it; rule added to CONVENTIONS.md. Planes and Cuenta are not modules and have none.
