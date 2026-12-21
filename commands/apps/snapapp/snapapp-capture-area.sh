#!/bin/bash

# Note: SnapApp 0.3.26 or later required
# Install for free from the Mac App Store or https://snapapp.im/download

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Capture Area
# @raycast.mode silent
# @raycast.packageName SnapApp

# Optional parameters:
# @raycast.icon images/snapapp.png

# Documentation:
# @raycast.description Capture an area of the screen with SnapApp and open it in the markup editor.
# @raycast.author SnapApp
# @raycast.authorURL https://snapapp.im

if ! open "snapapp://capture" 2>/dev/null; then
  echo "SnapApp is required: https://snapapp.im/download"
  exit 1
fi
