#!/bin/bash

# Note: SnapApp 0.3.45 or later required
# Install for free from the Mac App Store or https://snapapp.im/download

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Scrolling Screenshot
# @raycast.mode silent
# @raycast.packageName SnapApp

# Optional parameters:
# @raycast.icon images/snapapp.png

# Documentation:
# @raycast.description Capture a scrolling screenshot of a long window, chat, or page with SnapApp.
# @raycast.author SnapApp
# @raycast.authorURL https://snapapp.im

if ! open "snapapp://scroll" 2>/dev/null; then
  echo "SnapApp 0.3.45+ is required: https://snapapp.im/download"
  exit 1
fi
