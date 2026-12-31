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

# Runs and tests the iPhone app in its own simulator: `npm run ios:run`, `npm run ios:test`.

set -euo pipefail
cd "$(dirname "$0")/.."

SIMULATOR=xc-qa
DEVICE='iPhone 17e'
APP_ID=org.calinburloiu.xenharmoniccalculator
BUILD=ios/DerivedData

find_simulator() {
  xcrun simctl list devices available | sed -nE "s/^ *$SIMULATOR \(([0-9A-F-]{36})\).*/\1/p" | head -1
}

run() {
  local id
  id=$(find_simulator)
  if [[ -z "$id" ]]; then
    id=$(xcrun simctl create "$SIMULATOR" "$DEVICE") # with the newest iOS that is installed
  fi
  xcrun simctl bootstatus "$id" -b >/dev/null # starts it if needed, and waits

  xcodebuild build -quiet -project ios/App/App.xcodeproj -scheme App -configuration Debug \
    -destination "id=$id" -derivedDataPath "$BUILD" CODE_SIGNING_ALLOWED=NO
  xcrun simctl install "$id" "$BUILD/Build/Products/Debug-iphonesimulator/App.app"
  xcrun simctl launch --terminate-running-process "$id" "$APP_ID"
}

test_flows() {
  local id
  id=$(find_simulator)
  if [[ -z "$id" ]]; then
    echo "There is no simulator $SIMULATOR: do \"npm run ios:run\" first" >&2
    exit 1
  fi
  xcrun simctl bootstatus "$id" -b >/dev/null
  scripts/maestro.sh --device "$id" test --test-output-dir test-results/ios "${@:-tests/ios}"
}

case "${1:-}" in
  run) run ;;
  test) test_flows "${@:2}" ;;
  *)
    echo "Usage: $0 run | test [flow]" >&2
    exit 2
    ;;
esac
