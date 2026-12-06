#!/bin/bash

# Dependency: This script requires the Zero Shot CLI (`zs`): https://zeroshot.now
# Install via Homebrew: `brew install MikeClintonAI/tap/zs` or `curl -fsSL https://zeroshot.now/install.sh | sh`

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Soften Clipboard (Diplomat)
# @raycast.mode silent
# @raycast.packageName Zero Shot

# Optional parameters:
# @raycast.icon images/zeroshot.png

# Documentation:
# @raycast.description Soften harsh or passive-aggressive clipboard text in place using the Zero Shot Diplomat lens.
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

if "$ZS_BIN" clip -l diplomat -q >/dev/null; then
  echo "Softened clipboard with Zero Shot (Diplomat)"
else
  echo "Zero Shot failed. Run 'zs login' or 'zs doctor' in Terminal."
  exit 1
fi
