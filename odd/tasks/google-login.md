# Sign in with Google (frontend)

Plan, decisions and API contract live in the backend repo:
`mvrg-backend/odd/tasks/google-login.md` (task G2 is this document). The request and response types are in
`src/features/google-auth/contract.ts`: a contract change is one edit there.

## Tasks

- [x] G2.1 CSP for Google Identity Services (`vercel.json`, `securityHeaders.test.ts`).
- [x] G2.2 GIS loader and button renderer (`googleIdentity.ts`), config and runtime switch (`config.ts`, `availability.ts`).
- [x] G2.3 `/auth/google` mutation, `GoogleSignInButton`, sign-in and sign-up sections, pending registration step.
- [x] G2.4 Reauthentication with Google (export, workshop closure, access exit) when `usuario.tienePassword === false`.
- [x] G2.5 Cuenta: password link by email for Google-only accounts.
- [x] G2.6 e2e specs with a `window.google` stub (`e2e/googleStub.ts`, `e2e/google-login.spec.ts`).
- [x] G2.7 Legal drafts (`privacidad.md`, `terminos.md`).
- [ ] G2.8 Parent: Docker e2e run, hands-on sign-in on localhost.

## Progress

Commits on `feat/google-login`, oldest first:

1. `feat(csp): allow Google Identity Services scripts, styles and frames`
2. `feat(google-auth): add the Google Identity Services loader and button renderer`
3. `feat(google-auth): add the /auth/google mutation and runtime availability switch`
4. `feat(auth): continue with Google on sign-in and sign-up, with the pending registration step`
5. `feat(google-auth): let the reauthentication services take a Google credential`
6. `feat(google-auth): confirm export, closure and access exit with Google when the account has no password`
7. `feat(account): offer a password link by email to accounts that sign in with Google`
8. `test(e2e): cover sign-in, pending registration and the 320 px step with a Google Identity stub`
9. `docs(legal): mention optional Google sign-in in the privacy and terms drafts`

Checks (observed): Vitest shard 1/2 113 files, 1328 tests passed; shard 2/2 112 files, 1227 tests passed;
`tsc -b --noEmit` exit 0; `eslint src e2e vite.config.ts` exit 0; `vite build` ok and `dist/index.html` has no
`accounts.google.com`. The Docker e2e was not run by the writer.

## Change: own button with the token client

The owner found Google's rendered iframe button out of place on the sign-in UI. It is replaced by our own button
(`GoogleSignInButton`) driven by the Google Identity Services OAuth token client.

- Flow: the GIS script is preloaded on mount so `initTokenClient(...).requestAccessToken()` runs synchronously in the click
  (popups only open inside the user's click). The scope is `openid email profile`, `prompt: 'select_account'`.
- Contract (`contract.ts`): `POST /auth/google` sends `{ accessToken, ... }` instead of `credential`; the reauthentication bodies
  keep `credencialGoogle`, now holding the access token. New error: 503 `GOOGLE_NO_RESPONDE` ("Google no respondió. Probá de nuevo
  en un momento."), explained inline and never a logout.
- Popup outcomes: closed popup or refused consent say nothing; `popup_failed_to_open` explains how to allow popups; anything else
  shows the generic message.
- Look: auth screens use `authGoogleButton` (h-[54px], outline, same radius and type as `authButton`, 20 px four-colour "G");
  in-app reauth dialogs use `btnGhost` with "Confirmar con Google".
- CSP: `vercel.json` unchanged. `script-src` gsi/client is required; `frame-src` and `style-src` gsi entries are no longer proven
  necessary but were kept as a precaution until the flow is exercised in a real browser.
- Tests: the fake GIS and the e2e stub now fake `accounts.oauth2.initTokenClient`; e2e adds the height-equals-"Ingresar" and
  closed/blocked popup checks (not run by the writer).
