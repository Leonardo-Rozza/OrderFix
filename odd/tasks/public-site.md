# Public site: landing, features, pricing and legal pages

## Objective
Give OrdenFix a complete public site that shows the real app and explains it, ready for the January launch.

## Problem and why
The landing at `/` is text cards plus one illustration. It shows no screenshot of the app, does not mention Números, and the owner wants stronger GSAP motion, a pricing page, an explanations page, and legal pages that say what data is used and how to download it (ZIP and Excel). In production no legal document is published, so `/terminos` and `/privacidad` open with a "not published yet" notice.

## Design thesis
The memorable element is the workshop rail from the dashboard: coloured repair tags hanging from a line. One tag travels through the five stages while the visitor scrolls, and the pricing page fills the same rail to its free limit. Everything around it stays quiet. No uppercase mono labels above headings, no identical card grids, no fade-up on every section.

## Scope
- `/`: hero with the rail and the dashboard capture, the journey of one repair, Números, data ownership, plans teaser, FAQ, closing CTA.
- `/funciones`: each module explained with captures.
- `/precios`: usage slider on the rail, plan comparison, plan questions.
- Shared public header and footer.
- Prerender, metadata, sitemap and rewrites for the two new routes.
- Legal drafts (`docs/legal/drafts`).

## Constraints
- Every claim maps to an existing feature.
- PRO amounts only in `src/config/precioPublico.ts` (owner's decision of 2026-12-25, see `public-prices-and-numbers.md`); the release guard blocks any other.
- Captures come from an invented local workshop ("Taller Centro"); no real person or phone.
- Prerendered text must never blink or depend on JS. With reduced motion or no JS, all content is visible.
- App copy is Rioplatense Spanish. The word "plata" never appears.
- CSP: no inline scripts, assets self-hosted.
- TDD on (project configuration); runner `npx vitest run`. RDD is off in this clone. Delivery: one branch, pushed only with the owner's yes.

## Tasks
- [x] P0 Captures (inline): seeded workshop, nine screens in `public/landing/`.
- [x] P1 Public shell, routes, prerender and SEO (delegated: 2+ non-trivial files).
- [x] P2 Landing `/` with the travelling tag (delegated).
- [x] P3 `/precios` with the usage rail (delegated).
- [x] P4 `/funciones` (delegated).
- [x] P5 Legal drafts: data use, providers, ZIP and Excel, Google sign-in (inline).
- [x] P6 Visual review on desktop and mobile, Vitest, tsc, eslint, build, full Docker e2e.
- [x] P7 Export screen: both backups side by side on the shared page width (delegated, then corrected inline).

## Evidence (2026-12-21)
- P1 `14dd6a4`, P2 `e050bb7`, P3 `94a15a3`, P4 `d4a035f`, P5 `cf7640c`. Second design pass: `80951ac`, `32517db`, `f5bac83`; details `afc28f0`.
- P7 `03f9cdd`, `1d79b08`. The shared page-width rule failed on the first version; the export screen now follows it. Closure and access exit are centred narrow forms, the only two exceptions.
- Real browser at 1366x768 and 390x844: no page errors, no horizontal overflow. The ZIP was requested and downloaded from the screen (ready after 5.5 s).
- Vitest 2762 passed, tsc, eslint, build and release-guard tests clean, Docker e2e 270 passed.
- Not checked: Lighthouse, Safari on a real iPhone, 320 and 1920 px on the public pages.

## Acceptance criteria
- `dist/index.html`, `dist/precios.html` and `dist/funciones.html` contain their own h1, title, description and canonical.
- A session on `/precios` or `/funciones` can still read the page; `/` keeps redirecting to the dashboard.
- No horizontal scroll from 320 to 1920 px. Keyboard focus is visible.
- Lighthouse-sensitive assets: only the hero capture loads eagerly; the rest are lazy and carry width and height.

## Before publishing (owner)
- Identity data for the legal documents, plus legal and accounting review.
- Confirm in production that Cuenta → Exportación prepares the ZIP: the worker only runs when `exports.jobs.enabled=true` in Railway.

## Next step
Owner approves publishing: backend first, then the four Railway variables, then the frontend.
