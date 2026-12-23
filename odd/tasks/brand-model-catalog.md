# Brand and model suggestions for equipment

## Objective and problem
Brand and model are free text, so every order is typed in full and the same brand ends up written in several ways.
After choosing the equipment type, suggest its well-known brands; after the brand, suggest its common models.
The owner approved stage 1 on 2026-12-22.

## Scope
- Stage 1 (this document): web only. Curated list, one field that searches and accepts free text, in both forms
  (new repair with a new customer, and equipment).
- Stage 2 (not started, needs its own go-ahead): suggest first what the workshop already loaded (small backend endpoint).

## Accepted design
- Suggestions never restrict: the backend contract stays free text (60 characters), no migration.
- Changing type or brand never erases what was typed.
- Nothing is highlighted while typing, so Enter or Tab never replaces the typed text with a similar model.
- A typed value that equals a suggestion except for case, accents or spaces takes the suggestion's spelling on leaving
  the field. Untouched old values are not rewritten (opening a form must not make it dirty).
- Curated models only for phones, tablets, consoles and joysticks. Notebooks, desktops, monitors and TVs have
  thousands of codes, so only brands are suggested there.
- "Otro / sin clasificar" is the default type: it offers the brands and models of every type.
- Upkeep: `src/features/equipos/catalogo.ts` is the only place to add new models, newest first.

## Constraints
- TDD on (standing project choice). Runner: `npx vitest run --maxWorkers=1`. Native review is off in this clone.
- Conventional commits without attribution. Merge and push need the owner's explicit yes.

## Tasks
- [x] C1 — Catalogue and search functions, with tests.
- [x] C2 — `SuggestInput` component (positioning shared with `Combobox`), with tests.
- [x] C3 — Use it in both forms, update "Qué muestra Equipos" and the public page copy, form tests and e2e.
- [x] C4 — Full checks and visual check on desktop and phone.

## Evidence
- C1 `6161f52`; C2 and C3 `6b7de45`. RED observed before each part (missing modules), then GREEN.
- Vitest 2871 pass (two shards), typecheck, ESLint and build clean, release guard 46 pass, browser suite 276 pass.
- Seen against the local backend: dark 1360 px, light 1280x640 (the list opens upwards) and 390 px phone.
- The list's accessible name must not start like the field's label: "Marcas sugeridas" made `getByLabel(/^marca/)`
  ambiguous, so the lists are "Sugerencias de marca" and "Sugerencias de modelo".
- 2026 launches (iPhone 18 Pro, iPhone Duo, Galaxy A08/A27/A37/A57/S26/Z8, Moto G17/G47/G67/G77, Redmi Note 15,
  Poco X8 Pro) were checked on the web on 2026-12-22. Older models come from general knowledge, not checked one by one.

- `fe8508d` adds the missing 2025 and older Samsung and Motorola models: 738 models and 69 brands in all.
- Published on 2026-12-23 with the owner's yes: web `main` = `fe8508d`, Vercel success, public pages 200.
  Final run on that commit: Vitest 2871 pass, build clean, repair browser tests 10 pass (the full browser suite ran on `6b7de45`).
- Google's public list of supported Android devices (play_public/supported_devices.csv) could cross-check the names;
  the owner decided on 2026-12-23 that the current list is enough for now.


## Phone follow-up (owner's report with an iPhone screenshot, 2026-12-23)
- [x] C5 — On an iPhone the floating list covered the field being typed in once the keyboard opened. The exact Safari
  geometry was not reproduced (no Xcode here), so the touch version no longer depends on the field's position.
  - Touch screens: `SuggestSheet` opens its own full-height dialog, search on top, list below, 48 px rows. Short lists
    open without the keyboard; lists over 25 items open ready to type. "Usar «…»" confirms free text.
  - Enter with matches on screen hides the keyboard instead of saving half-typed text.
  - `useKeyboardInset` leaves room for the keyboard at the end of the list. Desktop keeps the attached list.
  - RED then GREEN in `SuggestInput.touch.test.tsx`; Vitest 2880 pass; typecheck, ESLint and build clean.
  - `Combobox` (customers, existing equipment) still uses the attached list on phones: same risk, not changed here.

## Next step
Publish C5 when the owner says yes, then the owner checks it on the iPhone. Stage 2 (the workshop's own brands and
models first) needs its own go-ahead.
