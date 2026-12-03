#!/usr/bin/env bash
# Package the skill as greenskill-analyser.zip. The archive folder is renamed to match the
# skill `name` (agentskills.io requires name == directory name). Usage: package.sh [OUT_DIR]
set -euo pipefail
command -v zip >/dev/null || { echo "package.sh: zip is required" >&2; exit 1; }
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
out="$(mkdir -p "${1:-/tmp}" && cd "${1:-/tmp}" && pwd)"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
cp -R "$repo/.claude/skills/greenskill" "$stage/greenskill-analyser"
rm -f "$out/greenskill-analyser.zip"
(cd "$stage" && zip -qrX "$out/greenskill-analyser.zip" greenskill-analyser -x '*/.greenskill/*')
echo "$out/greenskill-analyser.zip"
