#!/usr/bin/env bash
# Runs the Playwright suite in the official Linux image, as CI does, without
# installing browsers on the host. It copies the git-visible tree (tracked and
# untracked files, never ignored ones such as .env*) and keeps the container's
# node_modules in a Docker volume.
# Usage: scripts/e2e-docker.sh [playwright args...]   e.g. --retries=1, e2e/caja.spec.ts
set -euo pipefail
ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
VERSION=$(node -p "require('$ROOT/node_modules/@playwright/test/package.json').version")
WORK=${E2E_DOCKER_WORKDIR:-${TMPDIR:-/tmp}/ordenfix-e2e-docker}
rm -rf "$WORK/tree"
mkdir -p "$WORK/tree"
(cd "$ROOT" && git ls-files -co --exclude-standard) > "$WORK/files"
rsync -a --files-from="$WORK/files" "$ROOT/" "$WORK/tree/"
echo "Playwright $VERSION, tree copied to $WORK/tree (reports in its test-results/)"
docker run --rm --ipc=host --init -e CI=1 \
  -v "$WORK/tree:/work" -v ordenfix-e2e-node-modules:/work/node_modules -w /work \
  "mcr.microsoft.com/playwright:v$VERSION-noble" \
  bash -c 'npm ci --no-audit --no-fund --loglevel=error >/dev/null && npx playwright test --reporter=list "$@"' _ "$@"
