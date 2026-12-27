# WhatsApp button with its logo, and rounder action buttons

Status: published on 2026-12-26 (`3ef9b11`). Authorized by the owner on 2026-12-26: finish this before publishing the pending branches.
Branch `feat/botones-redondos-whatsapp`, on top of `feat/presupuesto-simple-y-fotos`. Web only, no API change.
TDD on (Vitest). Native review off in this clone. Publishing needs its own yes.

## Problem
- "Avisar por WhatsApp" is one more rectangle. People recognize and tap the logo, so the logo has to be the button.
- Action buttons look square next to the round ones of the top bar.
- The cross that removes a chosen photo before saving it is small and easy to miss.

## Decisions
- WhatsApp works like the Google button: our outline button, their logo in its green (`LogoWhatsapp`). The owner chose it
  on 2026-12-26 (design A) after seeing the first version, a green circle with the text below, which was too loud.
- The customer card shows only the logo, at the height of the name.
- The sign-in screens are sized for Chrome on an iPhone, about 393x660 between its bars: sign-in fits without scrolling.
- Action buttons share one radius token (`rounded-btn`), a pill at every height. Fields, segmented controls, cards and
  panels keep theirs: a field must not look like a button.
- Removing a photo that is not saved yet stays immediate. Deleting a saved one keeps its confirmation: it cannot be undone.

## Tasks
- [x] W1 WhatsApp logo in the repair, the customers to notify, the customer card, the sales summary and the customer page.
- [x] W2 Radius of the action buttons in the app, the sign-in screens and the public site.
- [x] W3 A cross that is easy to see on the chosen photos.
- [x] W5 Sign-in without scroll in Chrome on an iPhone; device icon centred with its text in the repair.
- [x] W4 Full checks, browser tests, a look at phone and desktop size.

## Known limits
- Creating a workshop still scrolls on a phone (five fields), and sign-in scrolls about 57 px on an iPhone SE.
- Sizes measured in Chromium, not on a real iPhone.
- The pictures of the public site show the previous buttons until they are captured again.
