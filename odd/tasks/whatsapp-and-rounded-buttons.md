# WhatsApp button with its logo, and rounder action buttons

Status: in progress. Authorized by the owner on 2026-12-26: finish this before publishing the pending branches.
Branch `feat/botones-redondos-whatsapp`, on top of `feat/presupuesto-simple-y-fotos`. Web only, no API change.
TDD on (Vitest). Native review off in this clone. Publishing needs its own yes.

## Problem
- "Avisar por WhatsApp" is one more rectangle. People recognize and tap the logo, so the logo has to be the button.
- Action buttons look square next to the round ones of the top bar.
- The cross that removes a chosen photo before saving it is small and easy to miss.

## Decisions
- One component, `BotonWhatsapp`: a green circle with the logo and its description below, both inside the same target.
- Action buttons share one radius token (`rounded-btn`), a pill at every height. Fields, segmented controls, cards and
  panels keep theirs: a field must not look like a button.
- Removing a photo that is not saved yet stays immediate. Deleting a saved one keeps its confirmation: it cannot be undone.

## Tasks
- [x] W1 `BotonWhatsapp` in the repair, the customers to notify, the customer card, the sales summary and the customer page.
- [ ] W2 Radius of the action buttons in the app, the sign-in screens and the public site.
- [ ] W3 A cross that is easy to see on the chosen photos.
- [ ] W4 Full checks, browser tests, a look at phone and desktop size.

## Known limits
- The pictures of the public site show the previous buttons until they are captured again.
