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
- Since C10 every type has models, TVs, monitors and desktops included (before, those only had brands).
- "Otro / sin clasificar" is the default type: it offers the brands and models of every type.
- Upkeep: models live in `src/features/equipos/modelos/`, one file per type. TVs go by inches; monitors of most brands,
  by code; the rest, newest first inside each family. `catalogo.ts` only puts them together.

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

C5 was published on 2026-12-23 (`8dfe313`; Vercel and CI success; full browser suite 280 pass).

## Second follow-up (owner's report with two iPhone screenshots, 2026-12-23)
The second screenshot shows the attached list, without the title and search box of C5: most likely a tab opened before
the 09:04 publication. The site was already serving the new files. The owner approved both improvements below.
- [x] C6 — Changing the brand clears the model when it was a listed model of the previous brand (`994344c`). It happens
  on leaving the field, not on each letter. A hand-written model, a corrected spelling of the same brand, and a brand
  chosen after the model all keep the model. RED then GREEN in `MarcaModeloFields.test.tsx`.
- [x] C7 — `VersionNuevaBanner` tells people when a new version is published (`b57a037`). It never reloads by itself.
  - `lib/versionNueva.ts` compares the main file this page started with and the one `/login` serves now. It asks only
    the web hosting, never the backend, so it does not wake Railway.
  - It asks when the person returns to the tab (at most every 5 minutes) and every 30 minutes while visible.
  - No connection, a site error or an unknown page never count as a new version. In development it does not ask.
  - The first version with the notice cannot announce itself: tabs opened before it still need one manual reload.
- Checks: Vitest 2892 pass; typecheck, ESLint and build clean; the new browser test passes on four phone sizes, WebKit
  included; seen on screen in dark, light and desktop. Full browser suite: 284 passed.
- Published on 2026-12-23 (`c3aa686`; Vercel success, live bundle checked).

## Third follow-up (owner's iPhone screenshot, 2026-12-23)
The owner chose Notebook and Apple and saw no models: the list was empty on purpose. That decision was wrong for use.
- [x] C8 — 602 notebook models or lines in 19 brands, and 35 Apple desktops. A type without a list now says "Escribí el
  modelo". RED then GREEN in `catalogo.test.ts`.
  - MacBook names and years follow Apple's own "Identify your MacBook Air / Pro" pages, read on 2026-12-23.
  - The other brands come from general knowledge plus a web search for recent names, not from an official list.
    Exo, Bangho and Positivo BGH have few entries: only names seen in shops. CX, Noblex, PCBox and Ken Brown have none.
  - Full browser suite: 284 passed; typecheck, ESLint and build clean.
  - Not checked: iMac and Mac mini released in 2026 (Apple's pages answered "too many requests").

C8 was published on 2026-12-23 (`0002a28`; Vercel success, live bundle checked). CI failed on that commit: one timing
assertion in `FotoUploader.test.tsx`, unrelated to the catalogue, which also skipped the browser suite there. The test now
waits for the preview address. An earlier version of this line said CI had passed; that was wrong.

## Fourth follow-up (owner's iPhone screenshot, 2026-12-23)
The owner confirmed that C5 works but "does not feel fluid". Causes found in the code: no animation at all, full height
even for ten brands, and two separate trips for brand and model. The owner approved the design below.
- [x] C9 — One bottom sheet for both fields on touch screens. Desktop unchanged.
  - The sheet rises over the dimmed form, as tall as its list needs (at least 70 %), and grows to the top on search.
  - Picking a brand slides to its models in the same sheet; "‹ Marca" goes back. It closes instead when the model is
    already set. A brand without a list closes it and puts the cursor in the model field.
  - It closes by dragging the header down, tapping outside, the X or Escape. Dragging from the list only scrolls it.
  - The keyboard appears only when the search box is tapped, for long lists too (this replaces the C5 rule): focusing
    while the sheet moves can make iOS pan the page.
  - `useSheetMotion` animates copies of what leaves, so React closes at once and focus never waits. No movement with
    `prefers-reduced-motion`.
  - RED then GREEN in `MarcaModeloFields.test.tsx` and `SuggestInput.touch.test.tsx`; Vitest 2897 pass; typecheck,
    ESLint and build clean; browser tests for the flow and the drag pass on four phone sizes, WebKit included.
  - Full browser suite: 288 passed. Not tested: the real iPhone keyboard and touch feel (no Xcode here).

## Full catalogue (owner's request, 2026-12-23)
The owner asked to fill every brand of every type as far as possible before publishing, together with C9.
- [x] C10 — 13,265 models (1,375 before). By type: notebooks 3,338, monitors 3,014, TVs 2,984, phones 2,284,
  desktops 974, tablets 437, joysticks 146, consoles 88.
  - Sources: TV codes from the firmware lists of firmwareparatv.com and shop pages; notebooks, desktops and monitors from
    general knowledge cross-checked and extended with real computers reported to linuxhw/DMI and linuxhw/EDID (CC BY 4.0);
    phones and tablets from general knowledge cross-checked with Google's list of supported Android devices.
  - From general knowledge only, not checked one by one: recent Samsung, LG, Sony, Xiaomi and Panasonic TV series (some
    size and series pairs may not have been sold here), Apple monitors, and part of the recent monitors.
  - Codes seen only a few times in the public reports were left out: they made the lists long without helping.
  - Empty on purpose: "Armada" and CX desktops (no model names) and Grundig TVs (no reliable source). Ken Brown was
    removed from notebooks: no model was found.
  - Few entries because few were found: CX, Noblex, PCBox, Bangho, Exo and Positivo BGH computers, Noblex monitors, Aiwa,
    Kodak, Skyworth and ViewSonic TVs.
  - The search ignores hyphens: "kb322212" finds "KB-32-2212-LED".
  - `SuggestionList` draws 60 rows first and the rest in batches. Longest list (580 Samsung TVs) with the processor six
    times slower: the longest block on opening went from 437 ms to 131 ms.
  - The lazy file with the catalogue went from 24 kB to 170 kB (46 kB compressed); it loads only with the forms.
  - RED then GREEN in `catalogo.test.ts`, `sugerencias.test.ts` and `SuggestionList.test.tsx`. Vitest 2904 pass;
    typecheck, ESLint and build clean. Full browser suite on the final code (`e267f23`): 288 passed, no
    retries, with `--workers=2`.
  - Earlier runs with the default workers had 2 to 20 timeouts while the computer was overloaded (an iPhone simulator was
    open for part of it). The same test on the previous and the new version, three rounds each: 17.4 s and 20.0 s on average.

## Next step
Publish C9 and C10 together when the owner says yes, then the owner tries it on the iPhone. If they like it, move the customer and
existing equipment pickers (`Combobox`) to the same sheet. Stage 2 needs its own go-ahead.
