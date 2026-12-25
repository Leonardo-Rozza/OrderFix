# Public prices with the founder offer, and Números brought up to date

Status: published 2026-12-25 with the owner's yes (web `489f857`, backend `e5871e1`; Railway healthy, Cloudflare success).
Authorized by the owner on 2026-12-25 ("tenemos que actualizar la web donde dice los precios... la oferta, por 6 meses...
y hay que actualizar la parte de números que quedó vieja. Toda esa información").

## Problem
- `/precios` says "the price is shown in the app"; the owner now wants the amounts and the founder offer in public.
- The captures are from 2026-12-21, before Productos, Ventas, Salidas and Cierre de caja: the landing shows a menu and a
  Números screen that no longer exist, and the Excel list misses the Salidas sheet.

## Decisions
- One file holds the public amounts, `src/config/precioPublico.ts`. The release guard still blocks every other PRO amount in
  the source, and in the build it accepts only the amounts of that file. The app keeps showing what the server answers.
- The page does not ask the API for the price: the server sleeps on purpose and every visit would wake it up.
- While charges are off the page says so (`CONTRATACION_ABIERTA`). `OFERTA_FUNDADOR_VIGENTE` removes the offer when the 20 places
  are taken.
- Every figure next to a capture is the figure of the capture, from an invented workshop ("Taller Centro").

## Tasks
- [x] W1 Public price: config, guard, `/precios`, landing teaser and question, description of the page.
- [x] W2 Números and exports: landing section, `/funciones` (Números, Ventas, Salidas, Cierre de caja), Excel sheets.
- [x] W3 Captures again: 12 screens, 5 stages of the journey in the workshop and in the customer's phone.
- [x] W4 Checks: Vitest, tsc, ESLint, build, release checks, Docker e2e, visual review on phone and desktop.

TDD on (project configuration), runner `npx vitest run`. RDD off in this clone.

## When it changes
- Prices or offer: `src/config/precioPublico.ts` and the `MP_*` variables of the server, together.
- Charges activated: `CONTRATACION_ABIERTA = true` in the same publication.

## Evidence (2026-12-25)
- RED: 11 web tests and the new guard test failed before the change. Green: 3,108 Vitest, 47 release checks, tsc, ESLint, build.
- The prerendered `/`, `/precios` and the description of `/precios` carry the price; no page error nor horizontal overflow at
  1366, 390 and 320 px.
- Known, from before: in `public` mode (not the one production uses) the guard also flags the "$ 99.999.999,99" and dollar
  limits of the forms as PRO amounts. It has to be narrowed before publishing the legal documents.
- Docker e2e, first run: 316 passed, 3 flaky, 5 failed, all `mobile-webkit` on screens this change does not touch, with the
  machine overloaded (an iOS simulator from another project). Stopped on the owner's request; the whole suite has to run again
  and be green before publishing. The owner said to publish both repositories once it is.
- Docker e2e again, with the machine free: 324 passed, no retries (7.9 min).
