#!/bin/bash
#
# Copyright 2026 Călin-Andrei Burloiu
#
#    Licensed under the Apache License, Version 2.0 (the "License");
#    you may not use this file except in compliance with the License.
#    You may obtain a copy of the License at
#
#        http://www.apache.org/licenses/LICENSE-2.0
#
#    Unless required by applicable law or agreed to in writing, software
#    distributed under the License is distributed on an "AS IS" BASIS,
#    WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
#    See the License for the specific language governing permissions and
#    limitations under the License.

# Playwright's container image, which has the browsers and the Ubuntu packages that they need. For CI:
#
#   scripts/playwright-image.sh pull            # downloads it
#   scripts/playwright-image.sh run npm test    # runs a command in it, in the folder of the project

set -euo pipefail
cd "$(dirname "$0")/.."

# Playwright finds only the browsers of its own version, so the version is that of the installed package
VERSION=$(node -p 'require("@playwright/test/package.json").version')
IMAGE="mcr.microsoft.com/playwright:v$VERSION-resolute" # Ubuntu 26.04

case "${1:-}" in
  pull)
    # Takes some 20 s. If it hangs, the second try keeps the layers that are complete
    timeout 60 docker pull --quiet "$IMAGE" || timeout 120 docker pull --quiet "$IMAGE"
    ;;
  run)
    shift
    # As the current user, who then owns the reports, but has no home in the image
    docker run --rm --init --ipc=host --user "$(id -u):$(id -g)" --env HOME=/tmp --env CI --env GITHUB_ACTIONS \
      --volume "$PWD:$PWD" --workdir "$PWD" "$IMAGE" "$@"
    ;;
  *)
    echo "Usage: $0 pull | run <command>" >&2
    exit 2
    ;;
esac
