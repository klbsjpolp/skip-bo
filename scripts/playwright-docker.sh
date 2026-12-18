#!/usr/bin/env bash
# Run the web app's Playwright suite inside the official Playwright Linux image,
# the same image CI uses, so screenshots match the committed -linux baselines
# pixel for pixel from a macOS (or any) machine.
#
#   scripts/playwright-docker.sh [playwright test args...]
#
# The repository is mounted read-write (so --update-snapshots writes baselines
# back into the checkout), but every node_modules folder is shadowed by a
# Docker volume: the host's macOS binaries (rolldown, tailwind oxide, esbuild)
# cannot run in Linux, so dependencies are installed again inside the
# container. Volumes are keyed by checkout path, so worktrees do not share them.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if ! command -v docker >/dev/null 2>&1; then
  echo "docker not found. Install Docker Desktop or OrbStack, or regenerate the" >&2
  echo "baselines in CI: gh workflow run update-visual-baselines.yml --ref <branch>" >&2
  exit 1
fi

# The image tag must match the Playwright the lockfile resolves, not the range.
PW_VERSION="$(sed -n "s/^  '@playwright\/test@\([0-9][0-9.]*\)':.*/\1/p" "$ROOT/pnpm-lock.yaml" | head -1)"
PNPM_VERSION="$(node -p "require('$ROOT/package.json').packageManager.split('@')[1].split('+')[0]")"
IMAGE="mcr.microsoft.com/playwright:v${PW_VERSION}-noble"

KEY="skipbo-pw-$(printf '%s' "$ROOT" | shasum | cut -c1-10)"
VOLUMES=(-v "$ROOT:/work" -v "skipbo-pw-pnpm-store:/pnpm-store" -v "$KEY-root:/work/node_modules")
for dir in "$ROOT"/apps/* "$ROOT"/packages/*; do
  [ -f "$dir/package.json" ] || continue
  rel="${dir#"$ROOT"/}"
  VOLUMES+=(-v "$KEY-${rel//\//-}:/work/$rel/node_modules")
done

TTY=()
[ -t 1 ] && TTY=(-t)

exec docker run --rm -i ${TTY[@]+"${TTY[@]}"} --ipc=host --init \
  "${VOLUMES[@]}" \
  -w /work \
  -e HUSKY=0 \
  -e CI \
  "$IMAGE" \
  bash -c '
    set -euo pipefail
    npm install -g --silent "pnpm@'"$PNPM_VERSION"'" >/dev/null
    pnpm config set store-dir /pnpm-store >/dev/null
    pnpm install --frozen-lockfile --prefer-offline --reporter=silent
    cd apps/web
    exec pnpm exec playwright test "$@"
  ' playwright-docker "$@"
