# UI consistency and a home screen of its own

## Objective

Owner request 2026-12-20: every screen uses a different width (Inicio 1152, Clientes 1100, Repuestos 1000, Cobros
900, Reparaciones 1800), so the app looks uneven. Make the UI consistent and fluid, and replace the "Buen día,
nombre" home, which "every app has", with something of its own. Keep it simple.

Branch `feat/ui-consistency` (frontend only, no API change). TDD: on. Runners: `npx vitest run`, `npx tsc -b --noEmit`,
`npx eslint src e2e vite.config.ts`, `scripts/e2e-docker.sh`. Engram mirror: pending (MCP unavailable).
Gentle AI review: off clone-local by owner decision. Push only after the owner sees it and says yes.

## Design rules

- **One frame.** The top bar and every in-app screen share the same outer edges (`pageFrame` in `components/ui.ts`:
  max 1600 px, same side padding). A page never sets its own outer width.
- **The left edge never moves.** Screens made of text or forms (cierre, baja, exportar) keep a readable column, but it
  starts at the frame's left edge; it is not centered.
- **Wide screens use the space.** Secondary content (notes, settings, totals) goes to a side column instead of
  stretching or leaving the sides empty.
- **One header.** On desktop every section shows its title in the display face, with its toolbar on the same row. On
  mobile the title stays for screen readers only, because the bottom bar already names the section.
- **One control height.** Search, selects and buttons in a toolbar are 44 px high. Fields and selects use the 12 px control radius;
  action buttons use `rounded-btn`, a pill (2026-12-26, `whatsapp-and-rounded-buttons.md`).
- **WhatsApp like Google.** Whatever opens WhatsApp is one of our outline buttons with `LogoWhatsapp` in its green. Never a green button.
- **No re-entrance.** Pages do not fade and slide in on every visit. Changing section is a short cross-fade, and the
  mark under the active section moves to the new one. `prefers-reduced-motion` turns it off.
- **Inicio says the state of the workshop**, not a greeting: "9 equipos en el taller, 2 atrasados." Devices hang from a
  rail as repair tags, one per device, by stage. Below: what needs attention today, and the money.

## Tasks

- [x] C1 Frame, header, toolbar and controls on every screen except Inicio; modal corners; scrollbar shift; section
  change. Route: delegated writer (2+ non-trivial files). Commits c54c1bd..66ed06e.
- [x] C2 Inicio: headline, rail, attention list, money. Route: inline prototype in the browser (visual iteration on one
  screen), then ported with tests. Code in `src/features/inicio`. Commit 811c01f.
  - Owner accepted the direction on 2026-12-20 and asked for a subtle GSAP detail like the sign-in one
    (`useRielMotion`): the bar is drawn and the tags swing until they rest, once per load of the app; with the mouse
    a stage swings a little. It moves only transforms and opacity; with reduced motion nothing runs.
  - Two states of one stage that share a colour (Presupuestado, Esperando adicional) are told apart by an outline.
  - Past 36 devices in a stage the tags are scaled down; the number is always the real one.
- [x] Found in the review: the `font: inherit` reset was outside the layers, so the text size and weight utilities of
  buttons and fields never applied (87d312f and the next two `fix(ui)`); `:read-only` matches every select, so they
  looked disabled (08fcf80).
- [x] C3 Parent review on screen (320, 390, 1440 and 1920 px, light and dark, empty and loaded workshop; not every
  screen at every width). Checks 2026-12-20: 2458 unit tests, tsc, eslint and build clean, 223 Docker e2e passed.
- [x] C5 Stage changes explain themselves (owner, 2026-12-20: "if I press Avanzar, where does it go?"). Commits
  54e24e2..4e6c099. Every advance button names its destination ("Pasar a En diagnóstico", "Entregar equipo") in the
  board, the list and the detail; with mouse or keyboard a tip explains it and the destination stage is marked; each
  stage has one line of meaning; "¿Cómo avanza una reparación?" opens the whole path, derived from `ESTADOS` and
  `TRANSICIONES`; a tag flies to the new stage (`useVueloEtiqueta`, only when card and stage are on screen).
  Also: the buttons of "Cambiar estado" were glued to the last option because they lived in the body and the
  fieldset's `m-0` cancels the `space-y-*` gap (Tailwind v4); they are in the dialog footer now.
- [ ] C4 Deploy with the owner's go-ahead.
