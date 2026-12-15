#!/usr/bin/env bash
# Build and run lightwell-pulp-demo-api on Podman (default host port 9090).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
IMAGE="${IMAGE:-localhost/lightwell-pulp-demo-api:local}"
NAME="${NAME:-lightwell-pulp-demo-api}"
HOST_PORT="${HOST_PORT:-9090}"

# Optional: offline token for Lightwell catalog (pulp HTML indexes need no auth)
OFFLINE_TOKEN="${OFFLINE_TOKEN:-${LIGHTWELL_OFFLINE_TOKEN:-}}"
if [[ -z "$OFFLINE_TOKEN" || "$OFFLINE_TOKEN" == "..." ]]; then
  if [[ -f "$ROOT/.env" ]]; then
    OFFLINE_TOKEN="$(sed -n 's/^OFFLINE_TOKEN=//p' "$ROOT/.env" | head -1 | tr -d '"' | tr -d "'")"
  fi
fi

echo "Building image ${IMAGE}…"
cd "$ROOT"
podman build -t "$IMAGE" -f "$ROOT/Containerfile" "$ROOT"

echo "Stopping existing ${NAME} (if any)…"
podman rm -f "$NAME" 2>/dev/null || true

RUN_ARGS=(
  run -d
  --name "$NAME"
  -p "${HOST_PORT}:9090"
  -e "PORT=9090"
)

if [[ -n "${OFFLINE_TOKEN:-}" && "$OFFLINE_TOKEN" != "..." ]]; then
  RUN_ARGS+=(-e "OFFLINE_TOKEN=${OFFLINE_TOKEN}")
  echo "OFFLINE_TOKEN provided (${#OFFLINE_TOKEN} chars) — Lightwell catalog proxy enabled"
else
  echo "No OFFLINE_TOKEN — pulp JSON listings still work; Lightwell proxy may 401"
fi

echo "Starting on http://localhost:${HOST_PORT}/ …"
podman "${RUN_ARGS[@]}" "$IMAGE"

sleep 1
echo "Health: $(curl -sS "http://localhost:${HOST_PORT}/health" || true)"
echo "Pulp JSON: http://localhost:${HOST_PORT}/api/pulp-content/public-lightwell-demo/"
echo "Summary:   http://localhost:${HOST_PORT}/api/demo/summary"
