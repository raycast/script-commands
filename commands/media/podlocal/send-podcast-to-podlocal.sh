#!/bin/bash

# Note: Requires a running PodLocal server (default http://127.0.0.1:8765)
# Install PodLocal (MIT open source): https://github.com/JinghaoZhao/podlocal

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Send Podcast to PodLocal
# @raycast.mode compact

# Optional parameters:
# @raycast.icon 🎙️
# @raycast.argument1 { "type": "text", "placeholder": "Podcast URL (optional, uses clipboard)", "optional": true }
# @raycast.packageName PodLocal

# Documentation:
# @raycast.description Queue any Apple Podcasts, Spotify, Xiaoyuzhou, YouTube, Substack, or RSS URL in your local PodLocal server.
# @raycast.author Jinghao Zhao
# @raycast.authorURL https://github.com/JinghaoZhao

set -euo pipefail

if ! command -v python3 >/dev/null 2>&1; then
  echo "python3 is required to run this script."
  exit 1
fi

# Configuration (Raycast runs scripts in a non-login shell, so ~/.zshrc exports are not loaded):
# - Works out of the box with a local PodLocal server at http://127.0.0.1:8765.
# - To use a remote Mac/NAS/Tailscale server or Bearer auth, edit the defaults below
#   in your local copy of this script (or pass PODLOCAL_URL / PODLOCAL_API_TOKEN in the environment).
PODLOCAL_URL="${PODLOCAL_URL:-http://127.0.0.1:8765}"
PODLOCAL_API_TOKEN="${PODLOCAL_API_TOKEN:-}"
INPUT_URL="${1:-}"

if [[ -z "${INPUT_URL}" ]] && command -v pbpaste >/dev/null 2>&1; then
  INPUT_URL="$(pbpaste | tr -d '\r\n' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//')"
fi

if [[ -z "${INPUT_URL}" ]]; then
  echo "No podcast URL provided and clipboard is empty."
  exit 1
fi

PODLOCAL_URL="${PODLOCAL_URL}" PODLOCAL_API_TOKEN="${PODLOCAL_API_TOKEN}" INPUT_URL="${INPUT_URL}" python3 - <<'PY'
import json
import os
import sys
import urllib.error
import urllib.request

base_url = os.environ["PODLOCAL_URL"].rstrip("/")
token = os.environ.get("PODLOCAL_API_TOKEN", "").strip()
url = os.environ["INPUT_URL"].strip()

if not url.startswith(("http://", "https://")):
    print(f"Unsupported URL: {url[:80]} (expected http:// or https://)")
    sys.exit(1)

payload = json.dumps({"url": url, "llm": "auto"}).encode("utf-8")
headers = {"Content-Type": "application/json", "Accept": "application/json"}
if token:
    headers["Authorization"] = f"Bearer {token}"

req = urllib.request.Request(f"{base_url}/api/jobs", data=payload, headers=headers, method="POST")
try:
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = json.loads(resp.read().decode("utf-8"))
except urllib.error.HTTPError as exc:
    detail = exc.read().decode("utf-8", errors="replace").strip()
    print(f"PodLocal API error ({exc.code}): {detail[:140]}")
    sys.exit(1)
except Exception as exc:
    print(f"Could not reach PodLocal at {base_url} — start PodLocal first ({exc})")
    sys.exit(1)

job_id = data.get("job_id") or data.get("id") or "queued"
print(f"Queued in PodLocal ({job_id}): {url}")
PY
