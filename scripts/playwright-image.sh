#!/usr/bin/env bash
# Playwright's container image, which has the browsers and the Ubuntu packages that they need. For CI:
#   scripts/playwright-image.sh pull             downloads it, with a time limit and a second try
#   scripts/playwright-image.sh run npm test     runs a command in it, in this folder
set -euo pipefail

# The browsers in the image fit only the same version of Playwright, so it comes from the installed package
version=$(node -p "require('@playwright/test/package.json').version")
image="mcr.microsoft.com/playwright:v$version-resolute"

case "${1:-}" in
  pull)
    # The second try keeps the layers that the first has finished
    timeout 90 docker pull --quiet "$image" || timeout 180 docker pull --quiet "$image"
    ;;
  run)
    shift
    # As the current user, so that the reports can be read outside. That user has no home in the image
    exec docker run --rm --init --ipc=host --user "$(id -u):$(id -g)" --env HOME=/tmp --env CI --env GITHUB_ACTIONS \
      --volume "$PWD:$PWD" --workdir "$PWD" "$image" "$@"
    ;;
  *)
    echo "Usage: $0 pull | run <command>" >&2
    exit 2
    ;;
esac
