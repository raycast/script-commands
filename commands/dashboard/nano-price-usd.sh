#!/bin/bash

# Required parameters:
# @raycast.schemaVersion 1
# @raycast.title Nano Price
# @raycast.mode inline
# @raycast.refreshTime 1h
# @raycast.packageName Dashboard

# Optional parameters:
# @raycast.author dhyabi2
# @raycast.authorURL https://github.com/dhyabi2
# @raycast.description Get the current Nano (XNO) price in USD from CoinGecko.
# @raycast.icon 💸

# No dependencies: CoinGecko's simple price endpoint answers {"nano":{"usd":0.218}},
# which sed can read without python or jq. A failed or timed-out request (curl -f
# also fails on HTTP errors such as a 429) and a body that is not the complete object
# both end in "Price unavailable", so a truncated download never shows as a price.
if ! response=$(curl -sf --max-time 10 "https://api.coingecko.com/api/v3/simple/price?ids=nano&vs_currencies=usd"); then
  echo "Price unavailable"
  exit 1
fi
price=$(echo "$response" | sed -nE 's/^[[:space:]]*\{"nano":\{"usd":([0-9.eE+-]+)\}\}[[:space:]]*$/\1/p')

if [ -z "$price" ]; then
  echo "Price unavailable"
  exit 1
fi

echo "\$${price}"
