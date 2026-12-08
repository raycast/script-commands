#!/bin/bash

# Dependency: This script requires the Zero Shot CLI (`zs`): https://zeroshot.now
# Install via Homebrew: `brew install MikeClintonAI/tap/zs` or `curl -fsSL https://zeroshot.now/install.sh | sh`

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Polish Clipboard
# @raycast.mode silent
# @raycast.packageName Zero Shot

# Optional parameters:
# @raycast.icon images/zeroshot.png

# Documentation:
# @raycast.description Remove AI-slop clichés and polish clipboard text in place using Zero Shot.
# @raycast.author Mike Clinton
# @raycast.authorURL https://github.com/MikeClintonAI

set -euo pipefail

export PATH="$PATH:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin"

ZS_BIN="$(command -v zs || true)"
if [[ -z "$ZS_BIN" ]]; then
  echo "Zero Shot CLI (zs) is required. Install: brew install MikeClintonAI/tap/zs"
  exit 1
fi

TEXT="$(pbpaste)"
if [[ -z "${TEXT//[[:space:]]/}" ]]; then
  echo "Clipboard is empty"
  exit 1
fi

if "$ZS_BIN" clip -l polish -q >/dev/null; then
  echo "Polished clipboard with Zero Shot"
else
  echo "Zero Shot failed. Run 'zs login' or 'zs doctor' in Terminal."
  exit 1
fi
