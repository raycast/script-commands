#!/bin/bash

# Dependency: This script requires the `caprock` command line tool, which comes with the Caprock app: https://caprock.dev/?ref=raycast-script
# Install via Homebrew: `brew install --cask dspv/tap/caprock-app`
# Caprock must be running; the script only reads from it.

# @raycast.schemaVersion 1
# @raycast.title Caprock Report
# @raycast.mode fullOutput
# @raycast.packageName Caprock

# Optional parameters:
# @raycast.icon 📊

# Documentation:
# @raycast.description Prints what your captured coding agent usage comes to at API list prices, in a form you can paste somewhere.
# @raycast.author Dima Solodukha
# @raycast.authorURL https://caprock.dev/?ref=raycast-script

# Raycast runs scripts in a non-login shell, so add the usual Homebrew locations.
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

if ! command -v caprock &> /dev/null; then
  echo "Caprock is needed: brew install --cask dspv/tap/caprock-app"
  echo "https://caprock.dev/?ref=raycast-script"
  exit 1
fi

caprock report
