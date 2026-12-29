#!/bin/bash
#
# Copyright 2026 Calin-Andrei Burloiu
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

# Builds and serves the app: `serve.sh current <port>` as it is in this folder, `serve.sh main <port>` as it is in the
# commit of `main` that this branch starts from. BASE=<commit or branch> compares with something else than `main`.
set -euo pipefail
cd "$(dirname "$0")/../.."

if [ "$1" = main ]; then
  base=$(git merge-base "${BASE:-origin/main}" HEAD)
  echo "comparing with $(git log -1 --format='%h %s' "$base")"
  dir=dist/qa-main
  rm -rf "$dir"
  mkdir -p "$dir"
  git archive "$base" | tar -x -C "$dir"
  if git diff --quiet "$base" -- package-lock.json; then
    ln -s "$PWD/node_modules" "$dir/node_modules"
  else
    (cd "$dir" && npm ci --silent)
  fi
  cd "$dir"
fi

npx vite build --outDir dist/qa --emptyOutDir --logLevel warn
# The lock would refuse this server while another one runs for the project
exec npx vite preview --outDir dist/qa --port "$2" --strictPort --bypass-lock --logLevel warn
