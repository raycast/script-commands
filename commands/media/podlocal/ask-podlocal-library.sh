#!/bin/bash

# Note: Requires a running PodLocal server (default http://127.0.0.1:8765)
# Install PodLocal (MIT open source): https://github.com/JinghaoZhao/podlocal

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Ask PodLocal Library
# @raycast.mode fullOutput

# Optional parameters:
# @raycast.icon ✨
# @raycast.argument1 { "type": "text", "placeholder": "Ask across your transcribed podcasts..." }
# @raycast.packageName PodLocal

# Documentation:
# @raycast.description Query your local PodLocal podcast knowledge base with timestamped [HH:MM:SS] citations.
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
QUESTION="${1:-}"

if [[ -z "${QUESTION}" ]]; then
  echo "Please enter a question to ask your PodLocal library."
  exit 1
fi

PODLOCAL_URL="${PODLOCAL_URL}" PODLOCAL_API_TOKEN="${PODLOCAL_API_TOKEN}" QUESTION="${QUESTION}" python3 - <<'PY'
import json
import os
import sys
import urllib.error
import urllib.request

base_url = os.environ["PODLOCAL_URL"].rstrip("/")
token = os.environ.get("PODLOCAL_API_TOKEN", "").strip()
question = os.environ["QUESTION"].strip()

payload = json.dumps({"question": question, "llm": "auto", "top_k": 6}).encode("utf-8")
headers = {"Content-Type": "application/json", "Accept": "application/json"}
if token:
    headers["Authorization"] = f"Bearer {token}"

req = urllib.request.Request(f"{base_url}/api/ask", data=payload, headers=headers, method="POST")
try:
    with urllib.request.urlopen(req, timeout=45) as resp:
        data = json.loads(resp.read().decode("utf-8"))
except urllib.error.HTTPError as exc:
    detail = exc.read().decode("utf-8", errors="replace").strip()
    print(f"PodLocal API error ({exc.code}): {detail[:160]}")
    sys.exit(1)
except Exception as exc:
    print(f"Could not reach PodLocal at {base_url} — start PodLocal first ({exc})")
    sys.exit(1)

answer = (data.get("answer") or "").strip()
print(answer if answer else "No answer returned from PodLocal.")

citations = data.get("citations") or data.get("sources") or []
if citations:
    print("\n--- Sources ---")
    for item in citations[:6]:
        ep = item.get("episode_title") or item.get("episode_id") or "Episode"
        ts = item.get("timestamp") or item.get("start_ts") or ""
        quote = (item.get("quote") or item.get("text") or "").strip().replace("\n", " ")
        prefix = f"[{ts}] " if ts else ""
        if quote:
            print(f"- {prefix}{ep}: {quote[:160]}")
        else:
            print(f"- {prefix}{ep}")
PY
