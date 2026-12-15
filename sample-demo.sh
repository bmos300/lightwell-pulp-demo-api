#!/usr/bin/env bash
# Demo / pulp sample — talks to local lightwell-pulp-demo-api (Podman :9090).
# No SSO exchange: the local service attaches Lightwell auth when needed.
#
# Start the API first:
#   ./run-podman.sh
#
# Usage:
#   ./sample-demo.sh
#   LIMIT=10 ./sample-demo.sh

set -euo pipefail

BASE="${BASE:-http://localhost:9090}"
LIGHTWELL_API="${LIGHTWELL_API:-$BASE/api/lightwell/v0.1}"
PULP_API="${PULP_API:-$BASE/api/pulp-content/public-lightwell-demo}"
LIMIT="${LIMIT:-5}"

auth=(-H "Accept: application/json")

get() {
  local url="$1"
  shift
  echo
  echo "== GET $url $* =="
  curl -sS "${auth[@]}" "$url" "$@" | jq .
}

echo "== demo / pulp via $BASE =="
echo "Lightwell proxy: $LIGHTWELL_API"
echo "Pulp JSON:       $PULP_API/"

# Health
get "$BASE/health"

# Pulp public-lightwell-demo tree (HTML upstream → JSON here)
get "$PULP_API/"
get "$PULP_API/java/"
get "$PULP_API/java/remediated/"

# Lightwell OpenAPI collections (proxied; demo=true on server)
get "$LIGHTWELL_API/repositories" --get --data-urlencode "limit=${LIMIT}"
get "$LIGHTWELL_API/packages" --get \
  --data-urlencode "limit=${LIMIT}" \
  --data-urlencode "security_level=remediated"
get "$LIGHTWELL_API/package_versions" --get \
  --data-urlencode "limit=${LIMIT}" \
  --data-urlencode "security_level=validated"
get "$LIGHTWELL_API/advisories" --get --data-urlencode "limit=${LIMIT}"

# Combined snapshot
get "$BASE/api/demo/summary"
