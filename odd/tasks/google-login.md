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
