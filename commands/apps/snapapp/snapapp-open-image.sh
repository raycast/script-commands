#!/bin/bash

# Note: SnapApp 0.3.26 or later required
# Install for free from the Mac App Store or https://snapapp.im/download

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Open Image to Mark Up
# @raycast.mode silent
# @raycast.packageName SnapApp

# Optional parameters:
# @raycast.icon images/snapapp.png

# Documentation:
# @raycast.description Pick an image and open it in SnapApp's markup editor to add arrows, boxes, text and numbered steps.
# @raycast.author SnapApp
# @raycast.authorURL https://snapapp.im

if ! open "snapapp://open" 2>/dev/null; then
  echo "SnapApp is required: https://snapapp.im/download"
  exit 1
fi
