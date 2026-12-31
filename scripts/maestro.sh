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

# Runs Maestro, the test tool for the iPhone app, and downloads it the first time. It needs Java 17 or newer.
# See docs/architecture/tooling.md#testing-the-iphone-app

set -euo pipefail

VERSION=2.14.0
SHA256=8ec4d45b57d8fe1cabac5063fba93fe8badd1b0768a01918be2c192b28b96500
CACHE="$HOME/.cache/xenharmonic-calculator"
MAESTRO="$CACHE/maestro-$VERSION"

if [[ ! -d "$MAESTRO" ]]; then
  mkdir -p "$CACHE"
  download=$(mktemp -d "$CACHE/download.XXXXXX")
  trap 'rm -rf "$download"' EXIT
  echo "Downloading Maestro $VERSION (334 MB) into $CACHE" >&2
  curl --fail --location --silent --show-error --output "$download/maestro.zip" \
    "https://github.com/mobile-dev-inc/maestro/releases/download/cli-$VERSION/maestro.zip"
  echo "$SHA256  $download/maestro.zip" | shasum -a 256 --check --quiet
  unzip -q "$download/maestro.zip" -d "$download"
  mv "$download/maestro" "$MAESTRO"
  rm -rf "$download"
fi

# Maestro writes logs and settings into the home folder: keep them out of the real one
export HOME="$CACHE"
export JAVA_OPTS="${JAVA_OPTS:-} \"-Duser.home=$CACHE\""
export MAESTRO_CLI_NO_ANALYTICS=true MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
exec "$MAESTRO/bin/maestro" "$@"
