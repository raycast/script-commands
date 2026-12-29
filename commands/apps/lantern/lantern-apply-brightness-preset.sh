#!/bin/bash

# Requires Lantern by Khaos Studios, running with a saved brightness preset.
# Install in Applications from https://khaosstudio.com/lantern/releases/mac/
# Manual brightness is free. Presets require Lantern Pro (seven-day trial, then US$4.99 once).

# @raycast.schemaVersion 1
# @raycast.title Apply Brightness Preset
# @raycast.mode compact
# @raycast.platform macos
# @raycast.packageName Lantern
# @raycast.icon 🌗
# @raycast.argument1 { "type": "text", "placeholder": "Preset name", "percentEncoded": false }
# @raycast.description Recall a saved Lantern brightness preset on this Mac and available paired computers.
# @raycast.author Khaos Studios
# @raycast.authorURL https://khaosstudio.com/lantern/

if [[ $# -ne 1 || $1 != *[![:space:]]* ]]; then
  echo "Enter one preset name from Lantern’s Controls & Presets."
  exit 1
fi

# The Mac executable handles this internal argument before parsing preset names.
if [[ $1 == --hardware-helper ]]; then
  echo "Rename this preset in Lantern before using it here."
  exit 1
fi

# An unrelated VPN also installs Lantern.app. Check the publisher and bundle ID.
requirement='identifier "com.lightsync.app" and anchor apple generic and certificate leaf[subject.OU] = "BASVLACGQU"'
for app in "/Applications/Lantern.app" "$HOME/Applications/Lantern.app"; do
  cli="$app/Contents/MacOS/Lantern"
  [[ -x "$cli" ]] || continue
  /usr/bin/codesign --verify --strict -R="$requirement" "$app" 2>/dev/null || continue

  # Keep the CLI's display IDs and diagnostics out of Raycast. Never retry a write.
  if error=$("$cli" --preset "$1" --wait 2>&1 >/dev/null); then
    echo "Brightness confirmed on available displays."
    exit 0
  fi
  case "$error" in
    *"Unknown preset"*) echo "Check the exact preset name in Lantern’s Controls & Presets." ;;
    *"needs Lantern running"*) echo "Open Lantern on this Mac, then try again." ;;
    *"No preset displays"*) echo "Connect a display saved in this preset and try again." ;;
    *) echo "Brightness unconfirmed. Check your displays and license in Lantern." ;;
  esac
  exit 1
done

echo "Install the signed Lantern by Khaos Studios in Applications."
exit 1
