#!/bin/sh

# Requires TuneBar running from /Applications on an Apple silicon Mac.
# Install the DMG from https://github.com/yshrkume/tunebar#install

# @raycast.schemaVersion 1
# @raycast.title TuneBar Previous Track
# @raycast.mode silent
# @raycast.packageName TuneBar
# @raycast.icon 🎵

set -eu

app=/Applications/TuneBar.app/Contents/MacOS/tunebar
if [ ! -x "$app" ]; then
    echo "Install TuneBar.app in /Applications and try again."
    exit 1
fi

if ! /bin/ps -ww -U "$(/usr/bin/id -u)" -o comm= | /usr/bin/grep -Fxq "$app"; then
    echo "Open TuneBar and try again."
    exit 1
fi

if ! "$app" --remote previous; then
    echo "Could not send the command. Restart TuneBar and try again."
    exit 1
fi
