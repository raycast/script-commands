#!/bin/bash

# License: MIT
# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Search Mac App Index
# @raycast.mode silent
# @raycast.packageName Web Searches

# Optional parameters:
# @raycast.icon 🔎
# @raycast.argument1 { "type": "text", "placeholder": "App or category", "percentEncoded": true }

# Documentation:
# @raycast.description Search curated macOS apps on Mac App Index.
# @raycast.author Mac App Index
# @raycast.authorURL https://macappindex.com

open "https://macappindex.com/apps?q=${1}"
