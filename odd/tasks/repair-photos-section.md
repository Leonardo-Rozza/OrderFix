# "Fotos del equipo" section in the repair

## Objective
In a repair, see and add photos of how the device arrived and how it was delivered, with the intake details tidy beside them.

## Problem and why
Photos were hidden in the edit form, shown one at a time without thumbnails, uploaded at full size, and blocked once the repair was delivered. The owner approved this design on 2026-12-21 and considers it an important feature.

## Scope
- P1 Shrink in the browser before uploading.
- P2 Section with "Cómo llegó" and "Cómo se entregó", thumbnails, enlarged viewer, take or choose a photo.
- P3 Intake photos visible in the new repair form; photo fields leave the edit form.
- P4 Offer the delivery photo after marking Entregado, from the repair and from the board.
- P5 Tidy intake details card.
- Out of scope: photos for the customer, video, changing storage to R2 (next stage), enabling photos in production.

## Contract
- `perfil.fotosHabilitadas` (missing means false): when false nothing about photos is shown.
- `ENTREGADO`: delivery photos can be added and deleted, intake photos cannot. `CANCELADO`/`ABANDONADO`: read only.
- Private bytes stay in memory: no query cache, no storage, object URLs revoked, destroyed when the session or repair changes, kept when the token renews.

## Tasks
Route for P1 to P5: delegated, one writer (2+ non-trivial files). TDD: a failing run was observed before each behaviour.
- [x] P1 `9787756` shrink to 2000 px JPEG 0.82 before uploading; WebP accepted; 60 MB input cap.
- [x] P2 `cd50caf` section, thumbnails, viewer, add dialog; `fotosHabilitadas` read from the profile.
- [x] P3 `988e9e3` arrival photos in the new repair form; no photo fields when editing.
- [x] P4 `59f8231` delivery photo offer from the repair, board and list.
- [x] P5 `bbc97db` "Detalles del ingreso" card. Legacy URL photos stay visible even with the flag off.
- [x] Mobile e2e written at `d5716ad` (not run yet; runs in P6).

Observed after `d5716ad`: `npx vitest run --maxWorkers=2 src/features/reparaciones src/components src/pages src/api` 170 files, 1972 tests passed; `npx tsc -b --noEmit` and `npx eslint src e2e` clean.

- [x] P6 Local run on a phone and a desktop size against the real API, full Vitest and Docker e2e.
  - 2026-12-21, files on disk standing in for the storage provider. Checked: create a repair with a photo, add from the gallery, view, delete, deliver from the repair and from the board with the offer, no overflow at 320 px.
  - A 9.9 MB rotated photo with GPS metadata was stored upright at 1500x2000, under 0.4 MB, without metadata.
  - Polish after the run (`3005ea6`): readable photos of a batch are kept when one fails, smaller remove mark, shorter dialogs.
  - Vitest 1465 + 1362 passed, Docker e2e 274 passed, tsc, ESLint, build and release tests (46) pass.
  - Not checked: a real phone camera, HEIC files, the real storage provider.

## Constraints
TDD on (Vitest). Conventional commits without attribution. Disabled actions explain why in visible text. Never the word "plata". Delivery strategy: ask-on-risk; one push after the backend.

## Next step
Publish after the owner approves, backend first; then R2 storage before enabling photos.
