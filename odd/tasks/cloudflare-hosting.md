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
- [x] C2 Preview on `workers.dev` (owner: account and GitHub connection).
  - Checked 2026-12-23 (AR) on the build of `main`, against the live Vercel site: same page scripts and styles, same security headers and `cache-control` on `/login`, public pages and app routes 200, missing files 404 (Vercel answers those with the shell), hashed assets immutable. Landing and `/login` render in a browser with no CSP errors.
  - Not checked: signing in. The API rejects that origin (CORS), as expected. Opening it would need two Railway changes and restarts for a preview only; `www` is already allowed, so sign-in is checked there when the domain moves.
- [x] C3 DNS: copy every Vercel record, including the Resend ones under `cuenta` and DMARC, then change the nameservers at the registrar (owner).
  - 2026-12-23: zone created with six records, all "DNS only": bare domain A `216.198.79.1`, `www` CNAME `cname.vercel-dns.com`, and the four email ones. Both assigned nameservers (`ian`, `jule`) answer the email records exactly as Vercel does. Cloudflare's automatic scan filled the 200-record quota because of Vercel's wildcard; it was emptied and the six were imported from a file.
  - The owner entered both nameservers at NIC Argentina. The same night all five `.com.ar` servers listed Cloudflare and the zone became active. The email records still answer the same.
- [x] C4 (live 2026-12-27; only closing the direct Railway address is left, after C7) API at a subdomain through Cloudflare: Railway custom domain, `VITE_API_BASE_URL`, trusted proxies, and closing the direct Railway address.
- [x] C5 `www` on the Worker as a custom domain, "Always Use HTTPS" on, and a redirect rule from the bare domain to `www` (301, path and query kept; the bare domain's A record is proxied so the rule runs). Checked against Cloudflare's own addresses: public pages and app routes 200, missing asset 404, token route `noindex` and `no-referrer`, HTTP to HTTPS, the API accepts the origin.
  - `16861fb` was the first version published by both hosts from the same push; both serve the same entry bundle.
- [ ] C6 Owner: sign in on `www` (password and Google), save and delete a photo, once their DNS shows Cloudflare.
- [ ] C7 From 2026-12-30: turn Vercel off and `workers_dev` off. Not earlier: on 2026-12-23 two of four public resolvers still used Vercel's nameservers (one with almost 24 h left), and they read the email records there too. First check that no resolver lists Vercel.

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
C6 (owner), then C7 from 2026-12-30.
