#!/bin/bash

# Dependency: This script requires the `kanti-tts` cli: https://www.npmjs.com/package/kanti-tts
# Install via npm: `npm install -g kanti-tts`

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Speak Text
# @raycast.mode compact

# Optional parameters:
# @raycast.icon images/kanti-tiny.png
# @raycast.packageName Kanti Tiny
# @raycast.argument1 { "type": "text", "placeholder": "Text" }

# Documentation:
# @raycast.description Read text aloud in a small offline English voice.
# @raycast.author Kanti AI
# @raycast.authorURL https://github.com/kantiai

# Raycast does not read the shell profile, so add the usual places for npm commands.
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.npm-global/bin:$HOME/.volta/bin"

if ! command -v kanti-tts &> /dev/null; then
  echo "kanti-tts is required. Run: npm install -g kanti-tts"
  exit 1
fi

text="$1"
if [ -z "${text//[[:space:]]/}" ]; then
  echo "Nothing to read"
  exit 1
fi

folder=$(mktemp -d)
trap 'rm -rf "$folder"' EXIT

kanti-tts "$text" "$folder/speech.wav" || exit 1
afplay "$folder/speech.wav"
echo "Done"
