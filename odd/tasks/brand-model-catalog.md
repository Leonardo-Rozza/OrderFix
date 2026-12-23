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
- [ ] C1 — Catalogue and search functions, with tests.
- [ ] C2 — `SuggestInput` component (positioning shared with `Combobox`), with tests.
- [ ] C3 — Use it in both forms, update "Qué muestra Equipos" and the public page copy, form tests and e2e.
- [ ] C4 — Full checks and visual check on desktop and phone.

## Evidence
