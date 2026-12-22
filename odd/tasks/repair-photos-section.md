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
- [ ] P1 to P5 (delegated: one writer, 2+ non-trivial files).
- [ ] P6 Local run on a phone and a desktop size against the real API, full Vitest and Docker e2e.

## Constraints
TDD on (Vitest). Conventional commits without attribution. Disabled actions explain why in visible text. Never the word "plata". Delivery strategy: ask-on-risk; one push after the backend.

## Next step
P1.
