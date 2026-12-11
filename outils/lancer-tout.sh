#!/usr/bin/env bash
# Lance l'API (port 8787) et la console (port 3001) ensemble. Ctrl+C arrête les deux.
# Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
API="$(cd "$(dirname "$0")/.." && pwd)"
ADMIN="$(dirname "$API")/lux-lectio-admin"
if [ ! -d "$ADMIN/.next" ]; then
  echo "La console n'est pas installée. Lancez d'abord : npm run console"
  exit 1
fi
arreter() {
  echo
  echo "Arrêt de l'API et de la console…"
  kill "$PID_API" "$PID_ADMIN" 2>/dev/null
  exit 0
}
trap arreter INT TERM
(cd "$API" && npm start) &
PID_API=$!
sleep 2
(cd "$ADMIN" && npm start) &
PID_ADMIN=$!
sleep 4
echo
echo "API     : http://localhost:8787/"
echo "Console : http://localhost:3001/"
echo "(Ctrl+C pour tout arrêter)"
wait
