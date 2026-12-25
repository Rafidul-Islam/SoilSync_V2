#!/usr/bin/env bash
# SoilSync demo screenshot runner
# Usage: bash run.sh
# Outputs PNGs to docs/screenshots/

set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$SCRIPT_DIR/../.."
DIST="$ROOT/frontend/dist"
PORT=3099

echo "── Building app ──────────────────────────────────────"
cd "$ROOT"
npm run build -w frontend

echo ""
echo "── Starting static server on :$PORT ──────────────────"
cd "$DIST"
python3 -m http.server $PORT &
SERVER_PID=$!
trap "kill $SERVER_PID 2>/dev/null; echo 'Server stopped.'" EXIT

# Wait for the server to be ready
for i in $(seq 1 10); do
  if curl -s -o /dev/null -w "%{http_code}" http://localhost:$PORT | grep -q "200"; then
    break
  fi
  sleep 1
done

echo ""
echo "── Capturing screenshots ──────────────────────────────"
cd "$SCRIPT_DIR"
BASE_URL="http://localhost:$PORT" OUT_DIR="$ROOT/docs/screenshots" node capture.mjs

echo ""
echo "Done. PNGs are in: $ROOT/docs/screenshots/"
