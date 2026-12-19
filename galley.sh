#!/usr/bin/env bash
# Galley helper for Linux (and macOS). Windows users: the .bat files do the same.
#   ./galley.sh setup      install dependencies exactly as pinned (npm ci)
#   ./galley.sh run        start the Expo dev server (scan QR with Expo Go / dev build)
#   ./galley.sh web        dev server in the browser
#   ./galley.sh pwa        build the offline PWA and serve it on http://localhost:8080
#   ./galley.sh apk        build a release APK locally (needs JDK 17 + Android SDK)
#   ./galley.sh test       typecheck + engine tests
set -euo pipefail
cd "$(dirname "$0")"

need_node() {
  command -v node >/dev/null || { echo "Node.js 22+ is required: https://nodejs.org (or: sudo apt install nodejs npm / your distro's package)"; exit 1; }
}
ensure_deps() { [ -d node_modules/expo ] || npm ci; }

case "${1:-help}" in
  setup) need_node; npm ci ;;
  run)   need_node; ensure_deps; npx expo start ;;
  web)   need_node; ensure_deps; npx expo start --web ;;
  pwa)
    need_node; ensure_deps
    EXPO_PUBLIC_GALLEY_PLUS_PREVIEW=1 npm run build:web
    echo "Open http://localhost:8080 in Chrome, Chromium, Edge or Brave and choose Install Galley."
    (command -v xdg-open >/dev/null && xdg-open http://localhost:8080 >/dev/null 2>&1 &) || true
    npm run serve:web ;;
  apk)   need_node; ensure_deps; EXPO_PUBLIC_GALLEY_PLUS_PREVIEW=1 npm run build:apk ;;
  test)  need_node; ensure_deps; npm run typecheck && npm test ;;
  *) sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//' ;;
esac
