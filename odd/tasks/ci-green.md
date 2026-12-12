# CI green

**Status:** closed 2026-12-12: CI green on `main` at `dc1dda0`, first green run since August.

## Objective

`main` CI passes end to end, Playwright included, and every change is proven locally before it is pushed.

## Problem and evidence (2026-12-12)

- CI was red on every `main` run since August; Playwright never ran, so the e2e suite was never checked against the current code.
- Node 22 broke 16 unit tests (jsdom cross-realm objects); CI moved to Node 24 (`314066d`).
- The first Playwright run surfaced stale account mocks after the legal module replacement and a register check that measured before the lazy page rendered (`252a201`).
- The next run left 3 failures in `e2e/account-access-exit.spec.ts`: `/login` never shows "Tu acceso fue desactivado". Reproduced locally in Docker.

## Root cause of the login notice loss

Since `b7f8d2e` (`perf(router): load each page on demand`) `/login` is a lazy route. `AccountAccessExitPage` and `AccountClosurePage` call `logout()` and then `navigate('/login', { state })`. Logging out re-renders `AccountRoute`/`ProtectedRoute`, whose `<Navigate to="/login" replace />` carries no state and replaces the pending navigation while the chunk loads. Production users lose the deactivation notice and the closure notice and its return to `/cuenta/cierre`.

## Decision

`src/store/loginHandoff.ts` keeps the login state in memory (never persisted) before `logout()`. `LoginPage` reads `location.state`, falling back to the handoff, and clears it on mount. Rejected: navigating before `logout()` (`PublicRoute` would send an authenticated user to `/dashboard`) and preloading the chunk (still async, still racy).

## Root cause of the stale Cobros range after Back

`CajaPage` keys its date drafts by `location.key`. React Router writes `history` synchronously but commits the new location in a transition. When Back arrives before that commit, React merges both navigations, the new entry never renders, and the draft keyed to the previous entry survives: Back shows "Hasta" `15/08/2026` while the URL has no `hasta`, and the Cobros query uses the stale draft. Diagnosed with a temporary history probe: 2/6 stale before the fix, 0/30 after. Fix: `updateSearchParams(..., { flushSync: true })` for the range push, so the entry commits before the browser can leave it. No unit test: `act()` flushes transitions, so it passes with or without the fix; the e2e at `e2e/list-url-state.spec.ts:136` is the regression check (2/5 before, 15/15 after).

## Known, not fixed

`e2e/navigation-mobile.spec.ts:84` on `mobile-webkit` stalls in Playwright actionability ("waiting for element to be visible, enabled and stable") with the dialog open and the target present and not animated: 2 of 3 full local runs, 0/20 alone with one worker, never on the CI x64 runner, and it passes on retry. Points to headless WebKit stopping frames under load in the arm64 container, not to the app. Revisit if it shows up in CI.

## Local verification harness

`scripts/e2e-docker.sh [playwright args]` runs Playwright in `mcr.microsoft.com/playwright:v<installed version>-noble` (Node 24, Linux arm64; CI is x64) over a copy of the git-visible tree (no `.env*`, no host `node_modules`), with `CI=1`. No browsers are installed on the host.

## Tasks

- [x] T1 Run CI on Node 24 (`314066d`).
- [x] T2 Align account e2e mocks with the legal module; wait for the register form (`252a201`).
- [x] T3 Keep login notices through the guard redirect; unit tests for the handoff.
- [x] T4 Commit the Cobros range push synchronously; Cobros Back/Forward e2e stable.
- [x] T5 Full Playwright suite green locally, flaky tests investigated.
- [x] T6 Owner pushes; CI green on `main`: run 48988312323 at `dc1dda0`, every step green, Playwright 168 passed, no flaky.

## Checks

TDD: off (no project or session setting). Per task: `npx tsc -b`, `npm run lint` (excluding the ignored local `release-validation.local/`), `npm test`, full Playwright suite in Docker.

## Progress

- T3: `tsc -b`, eslint on touched files and 41 tests in `LoginPage`, `AccountAccessExitPage`, `AccountClosurePage` pass; `e2e/account-access-exit.spec.ts` 4/4 in Docker (3 failing before).
- T4: history probe 0/30 stale (2/6 before); `list-url-state.spec.ts:136` 15/15 (2/5 before).
- T5, final run on the whole tree: lint (excluding `release-validation.local/`), build, 1319 unit tests, 45 release tests pass; full Playwright suite twice with `--retries=1`: 168/168, then 167 passed + 1 flaky (the WebKit stall above).
- Review: `gentle-ai review assess` from `252a201`, committed only: risk medium, 132 changed lines, `review_due: false` (`under_budget`); stays pending in the slice.
- T6: CI run 48988312323 green end to end; the WebKit stall seen locally did not appear on the x64 runner.
