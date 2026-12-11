#!/usr/bin/env bash
# Installe (ou met à jour) la console d'administration à côté de l'API, crée la clé
# d'administration partagée et compile les deux. À relancer sans risque.
# Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
set -e
API="$(cd "$(dirname "$0")/.." && pwd)"
ADMIN="$(dirname "$API")/lux-lectio-admin"

echo "== API : $API"
echo "== Console : $ADMIN"

if [ -d "$ADMIN/.git" ]; then
  git -C "$ADMIN" pull --ff-only
else
  git clone https://github.com/ahdybau1/lux-lectio-admin.git "$ADMIN"
fi

# Clé d'administration : créée une fois, gardée dans lux-lectio-api/.env (jamais envoyée sur GitHub).
if [ -f "$API/.env" ] && grep -q '^LUXLECTIO_ADMIN_KEY=' "$API/.env"; then
  CLE="$(grep '^LUXLECTIO_ADMIN_KEY=' "$API/.env" | head -1 | cut -d= -f2-)"
else
  CLE="$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")"
  echo "LUXLECTIO_ADMIN_KEY=$CLE" >> "$API/.env"
  echo "== Clé d'administration créée dans $API/.env"
fi

[ -f "$ADMIN/.env.local" ] || cp "$ADMIN/.env.example" "$ADMIN/.env.local"
if grep -q '^LUXLECTIO_ADMIN_KEY=' "$ADMIN/.env.local"; then
  sed -i "s|^LUXLECTIO_ADMIN_KEY=.*|LUXLECTIO_ADMIN_KEY=$CLE|" "$ADMIN/.env.local"
else
  echo "LUXLECTIO_ADMIN_KEY=$CLE" >> "$ADMIN/.env.local"
fi

# Réglages Supabase (adresse et clé publique) : ajoutés s'ils manquent dans un ancien .env.local.
for VAR in SUPABASE_URL SUPABASE_PUBLISHABLE_KEY; do
  if ! grep -q "^$VAR=" "$ADMIN/.env.local"; then
    grep "^$VAR=" "$ADMIN/.env.example" >> "$ADMIN/.env.local"
    echo "== $VAR ajouté à $ADMIN/.env.local"
  fi
done

# L'API n'écoute plus que sur ce PC (127.0.0.1) : adresse mise à jour dans un ancien .env.local.
sed -i 's#^LUXLECTIO_API_URL=http://localhost:8787#LUXLECTIO_API_URL=http://127.0.0.1:8787#' "$ADMIN/.env.local"

echo "== Compilation de l'API"
(cd "$API" && npm install --no-fund --no-audit && npm run build)
echo "== Compilation de la console"
(cd "$ADMIN" && npm install --no-fund --no-audit && npm run build)
echo
echo "Installation terminée. Pour tout lancer : cd \"$API\" && npm run tout"
