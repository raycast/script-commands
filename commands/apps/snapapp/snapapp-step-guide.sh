#!/bin/bash

# Note: SnapApp 0.3.42 or later required
# Install for free from the Mac App Store or https://snapapp.im/download

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Step-by-Step Guide
# @raycast.mode silent
# @raycast.packageName SnapApp

# Optional parameters:
# @raycast.icon images/snapapp.png

# Documentation:
# @raycast.description Start recording a numbered step-by-step guide with SnapApp.
# @raycast.author SnapApp
# @raycast.authorURL https://snapapp.im

if ! open "snapapp://guide" 2>/dev/null; then
  echo "SnapApp 0.3.42+ is required: https://snapapp.im/download"
  exit 1
fi
