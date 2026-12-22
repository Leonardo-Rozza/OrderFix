# Cloudflare hosting

## Objective
Serve the frontend from Cloudflare Workers static assets with the same behaviour it has on Vercel, then put the API behind Cloudflare too.

## Problem and why
Vercel's free plan is non-commercial, and the owner wants an extra protection layer in front of the app before hard testing. Static asset requests on Workers are free and unlimited; only requests that reach the Worker script count towards the daily free quota.

## Scope
- In this branch: Worker, configuration, headers, tests, local run with `wrangler dev`. `vercel.json` stays: both hosts must work until the domain moves.
- Later, with the owner in the panels: account, build variables, DNS, API subdomain, trusted proxies.

## Design
- Assets first. The Worker runs only when no file matches, so public pages, scripts and images never use the quota.
- Cloudflare's SPA mode is not usable: it answers unknown paths with `index.html`, which here is the prerendered landing. The Worker answers them with the empty shell (`app.html`).
- A missing file (a path with an extension) is a real 404, not the shell.
- `_headers` does not apply to responses the Worker produces, so the Worker adds the same headers. Tests keep `vercel.json`, `_headers` and the Worker in step.
- Cloudflare does not add HSTS by itself; Vercel does. It must be set here.

## Tasks
- [x] C1 Worker, `wrangler.jsonc`, `_headers`, parity tests, local run (delegated: 2+ non-trivial files).
  - Commits: `6448d25` (release guard), `93fd68f` (Worker, configuration, headers, tests, DEPLOY.md).
  - TDD: red first (Worker module missing; `main` on Workers Builds resolved to `runtime`), then green. Vitest `src/config` + `src/seo` 94/94, release tests 46/46, `tsc -b --noEmit`, ESLint and `npm run build` pass.
  - Local run with `wrangler dev` 4.176.2: public pages 200 with their title and h1, `/precios/` 307, app and token routes 200 with the shell (token routes `noindex` and `no-referrer`), hashed assets immutable, missing asset 404, POST 405, conditional shell request 304, `/app` `noindex`, `/app.html` 307.
  - Unchecked: no deploy, so nothing observed on Cloudflare itself (builder variables, edge headers, HTTPS); no browser pass for CSP console errors; Docker e2e not run.
- [ ] C2 Preview on `workers.dev` (owner: account and GitHub connection). Google sign-in and the API need that origin allowed, or a preview without login.
- [ ] C3 DNS: copy every Vercel record, including the Resend ones under `cuenta` and DMARC, then change the nameservers at the registrar (owner).
- [ ] C4 API at a subdomain through Cloudflare: Railway custom domain, `VITE_API_BASE_URL`, trusted proxies, and closing the direct Railway address.
- [ ] C5 Redirect from the bare domain to `www`, Vercel off after a quiet period.

## DNS inventory (read from ns1.vercel-dns.com, 2026-12-21)
Registrar: NIC Argentina. DNSSEC off, so the nameservers can change without an earlier step. Records to carry over, all "DNS only":
- `send.cuenta` MX 10 `feedback-smtp.sa-east-1.amazonses.com`
- `send.cuenta` TXT `v=spf1 include:amazonses.com ~all`
- `resend._domainkey.cuenta` TXT, the Resend DKIM key (copy it from the Resend panel, never by hand)
- `_dmarc` TXT, the current DMARC policy
- The bare domain and `www` keep pointing to Vercel until the Worker takes them. Vercel answers any subdomain with a wildcard; nothing else is in use as far as DNS shows.

## Constraints
- TDD (runner: `npx vitest run`). Conventional commits, no attribution. Push, DNS and account changes need the owner.
- Keep Cloudflare features that inject scripts (Web Analytics, email obfuscation, JavaScript detections) off: the CSP forbids them.

## Acceptance criteria
- `/`, `/precios`, `/funciones` answer 200 with their own title and h1; `/dashboard` and `/seguimiento/x` answer 200 with the empty shell.
- Token pages carry `noindex` and `no-referrer`. A missing `/assets/x.js` answers 404.
- Emails keep passing SPF and DKIM after C3.

## Next step
C2 (needs the owner).
