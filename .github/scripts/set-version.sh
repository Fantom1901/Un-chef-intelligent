#!/usr/bin/env bash
# Прописывает версию из $VERSION во все манифесты проекта.
# Используется CI (release workflow) и может запускаться локально:
#   VERSION=0.2.0 bash .github/scripts/set-version.sh
set -euo pipefail

if [[ -z "${VERSION:-}" ]]; then
  echo "VERSION env is empty" >&2
  exit 1
fi

# Убираем ведущий "v", если пришёл тег вида v0.2.0
VERSION="${VERSION#v}"

echo "Setting version -> $VERSION"

# package.json
jq --arg v "$VERSION" '.version = $v' package.json > package.json.tmp
mv package.json.tmp package.json

# src-tauri/tauri.conf.json
jq --arg v "$VERSION" '.version = $v' src-tauri/tauri.conf.json > src-tauri/tauri.conf.json.tmp
mv src-tauri/tauri.conf.json.tmp src-tauri/tauri.conf.json

# src-tauri/Cargo.toml (первое вхождение version = "...")
sed -i -E "0,/^version = \".*\"/s//version = \"$VERSION\"/" src-tauri/Cargo.toml

echo "Done."
