#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN_DIR="$ROOT/.local-run"

if [[ -f "$RUN_DIR/backend.pid" || -f "$RUN_DIR/frontend.pid" || -f "$RUN_DIR/line-ngrok.pid" ]]; then
  echo "LaundryLab 已在執行；請先執行 ./stop.sh。" >&2
  exit 1
fi

if [[ ! -d "$ROOT/frontend/node_modules" ]]; then
  (cd "$ROOT/frontend" && npm ci)
fi
(cd "$ROOT/frontend" && npm run build)
trap 'status=$?; if (( status != 0 )); then "$ROOT/stop-line-tunnel.sh" >/dev/null 2>&1 || true; fi' EXIT
PREPARE_ONLY=true "$ROOT/start-line-tunnel.sh"
endpoint="$(< "$RUN_DIR/line-webhook-url")"
public_url="${endpoint%/api/line/webhook}"
PUBLIC_BASE_URL="$public_url" AUTH_SECURE_COOKIE=true "$ROOT/start.sh"
trap - EXIT
