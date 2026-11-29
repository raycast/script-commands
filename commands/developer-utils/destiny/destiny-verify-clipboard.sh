#!/bin/bash

# Dependency: This script requires destiny-verify cli installed: https://github.com/karany97/destiny
# Install via Homebrew: brew install karany97/destiny/destiny-verify

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Destiny Verify Clipboard
# @raycast.mode fullOutput
# @raycast.packageName Destiny
#
# Optional parameters:
# @raycast.icon 🛡️
# @raycast.argument1 { "type": "dropdown", "placeholder": "Check Mode", "data": [{"title": "Unicode / Trojan Source / ReDoS", "value": "unicode"}, {"title": "Citation Checksums (DOI/ISBN/ISSN/arXiv)", "value": "cite"}, {"title": "MCP Config Security Audit", "value": "mcp-audit"}, {"title": "HTTP Security Headers", "value": "headers"}, {"title": "llms.txt AEO Readiness", "value": "llms-txt"}, {"title": "JSON-LD @graph Audit", "value": "jsonld"}, {"title": "GitHub Actions Workflow Audit", "value": "gha-audit"}, {"title": "Sparkle appcast.xml Audit", "value": "appcast"}, {"title": "Portfolio Tail Risk (VaR/CVaR/Sharpe)", "value": "quant"}] }
#
# Documentation:
# @raycast.description Audit clipboard text offline via Destiny MIT security and citation verifier
# @raycast.author karany97
# @raycast.authorURL https://github.com/karany97/destiny

if ! command -v destiny-verify &> /dev/null; then
  echo "destiny-verify command is required (brew install karany97/destiny/destiny-verify).";
  exit 1;
fi

MODE="${1:-unicode}"
PAYLOAD="$(pbpaste)"
if [ -z "$PAYLOAD" ]; then
  echo "Clipboard is empty.";
  exit 1;
fi

exec destiny-verify "$MODE" "$PAYLOAD"
