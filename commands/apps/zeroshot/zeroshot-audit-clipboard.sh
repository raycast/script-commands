#!/bin/bash

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Audit Clipboard Draft
# @raycast.mode fullOutput
# @raycast.packageName Zero Shot

# Optional parameters:
# @raycast.icon images/zeroshot.png

# Documentation:
# @raycast.description Audit clipboard text for AI-slop tells, tone risks, clarity score, and recommended Zero Shot lenses (free, no account required).
# @raycast.author Mike Clinton
# @raycast.authorURL https://github.com/MikeClintonAI

set -euo pipefail

export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"

TEXT="$(pbpaste)"
if [[ -z "${TEXT//[[:space:]]/}" ]]; then
  echo "Clipboard is empty. Copy some text and try again."
  exit 1
fi

ENDPOINT="https://api.zeroshot.now/v1/agent/route"

has_working_python3() {
  local py
  py="$(command -v python3 2>/dev/null)" || return 1
  if [[ "$py" == "/usr/bin/python3" ]] && ! xcode-select -p >/dev/null 2>&1; then
    return 1
  fi
  "$py" -c 'import json, sys' </dev/null >/dev/null 2>&1
}

if has_working_python3; then
  PAYLOAD="$(printf '%s' "$TEXT" | python3 -c 'import json, sys; print(json.dumps({"text": sys.stdin.read()}))')"
  RESPONSE="$(curl -fsS -m 15 -X POST "$ENDPOINT" -H "Content-Type: application/json" -d "$PAYLOAD")" || {
    echo "Failed to reach Zero Shot API ($ENDPOINT)."
    exit 1
  }

  printf '%s' "$RESPONSE" | python3 -c '
import json, sys

data = json.load(sys.stdin)
audit = data.get("audit") or {}
stats = audit.get("stats") or {}

clarity = audit.get("clarityScore", "n/a")
slop = audit.get("slopScore", "n/a")
words = stats.get("words", 0)
sentences = stats.get("sentences", 0)
should_rewrite = data.get("shouldRewrite", False)
lens = data.get("lensId") or "none"
reason = data.get("reason") or ""
confidence = data.get("confidence")

worth = "Yes" if should_rewrite else "No"

print("Zero Shot Draft Audit (Free)")
print("============================")
print(f"Clarity Score : {clarity}/100")
print(f"AI-Slop Score : {slop}/100")
print(f"Length        : {words} words, {sentences} sentences")
print(f"Worth Rewrite : {worth}")

if should_rewrite and lens != "none":
    conf_str = f" ({int(round(confidence * 100))}% confidence)" if isinstance(confidence, (int, float)) else ""
    print(f"Top Lens      : {lens}{conf_str}")
    if reason:
        print(f"Why           : {reason}")

tells = audit.get("slopTells") or []
if tells:
    print("")
    print("AI-Slop Tells:")
    print("  " + ", ".join(str(t) for t in tells))

risks = audit.get("toneRisks") or []
if risks:
    print("")
    print("Tone Risks:")
    for r in risks:
        sev = str(r.get("severity", "info")).upper()
        detail = r.get("detail") or r.get("kind") or ""
        print(f"  - [{sev}] {detail}")

alts = data.get("alternatives") or []
if alts:
    print("")
    print("Alternative Lenses:")
    for a in alts[:3]:
        a_lens = a.get("lensId", "")
        a_reason = a.get("reason", "")
        print(f"  - {a_lens}: {a_reason}")

print("")
if should_rewrite and lens != "none":
    print(f"Next step: zs clip -l {lens}  (or try free at https://zeroshot.now/demo)")
else:
    print("Draft looks clean. Try more lenses at https://zeroshot.now/demo")
'
elif command -v jq >/dev/null 2>&1; then
  PAYLOAD="$(printf '%s' "$TEXT" | jq -Rs '{text: .}')"
  RESPONSE="$(curl -fsS -m 15 -X POST "$ENDPOINT" -H "Content-Type: application/json" -d "$PAYLOAD")" || {
    echo "Failed to reach Zero Shot API ($ENDPOINT)."
    exit 1
  }

  printf '%s' "$RESPONSE" | jq -r '
    "Zero Shot Draft Audit (Free)",
    "============================",
    "Clarity Score : \((.audit.clarityScore // "n/a"))/100",
    "AI-Slop Score : \((.audit.slopScore // "n/a"))/100",
    "Length        : \((.audit.stats.words // 0)) words, \((.audit.stats.sentences // 0)) sentences",
    "Worth Rewrite : \(if .shouldRewrite then "Yes" else "No" end)",
    (if .shouldRewrite and (.lensId // "") != "" then
      "Top Lens      : \(.lensId)\(if .confidence then " (\((.confidence * 100 | round))% confidence)" else "" end)",
      (if (.reason // "") != "" then "Why           : \(.reason)" else empty end)
    else empty end),
    (if ((.audit.slopTells // []) | length) > 0 then
      "", "AI-Slop Tells:", "  \((.audit.slopTells | join(", ")))"
    else empty end),
    (if ((.audit.toneRisks // []) | length) > 0 then
      "", "Tone Risks:", (.audit.toneRisks[] | "  - [\((.severity // "info") | ascii_upcase)] \(.detail // .kind // "")")
    else empty end),
    (if ((.alternatives // []) | length) > 0 then
      "", "Alternative Lenses:", (.alternatives[:3][] | "  - \(.lensId): \(.reason)")
    else empty end),
    "",
    (if .shouldRewrite and (.lensId // "") != "" then
      "Next step: zs clip -l \(.lensId)  (or try free at https://zeroshot.now/demo)"
    else
      "Draft looks clean. Try more lenses at https://zeroshot.now/demo"
    end)
  '
else
  echo "python3 or jq is required to run this script."
  echo "Install jq via Homebrew: brew install jq"
  exit 1
fi
