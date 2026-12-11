#!/usr/bin/env bash
# Récupère la dernière version des deux dépôts, compile et redémarre (lancé par la console ou à l'installation).
set -euo pipefail
RACINE=/opt/luxlectio
UTIL=luxlectio
JOURNAL=/var/lib/luxlectio/mise-a-jour.log
exec > >(tee -a "$JOURNAL") 2>&1
echo "=== $(date -Is) mise à jour"
export NODE_OPTIONS=--max-old-space-size=1536 NEXT_TELEMETRY_DISABLED=1
for depot in lux-lectio-api lux-lectio-admin; do
  sudo -u "$UTIL" git -C "$RACINE/$depot" pull -q --ff-only
done
# Application web (branche « site », fichiers déjà compilés) si elle est installée.
if [ -d "$RACINE/lux-lectio-app/.git" ]; then
  sudo -u "$UTIL" git -C "$RACINE/lux-lectio-app" fetch -q --depth 1 origin site
  sudo -u "$UTIL" git -C "$RACINE/lux-lectio-app" reset -q --hard origin/site
fi
cd "$RACINE/lux-lectio-api" && sudo -u "$UTIL" -E npm ci --no-audit --no-fund --loglevel=error && sudo -u "$UTIL" -E npm run build
cd "$RACINE/lux-lectio-admin" && sudo -u "$UTIL" -E npm ci --no-audit --no-fund --loglevel=error
# La console a besoin de ses réglages pendant la compilation (après npm ci : NODE_ENV=production y retirerait les outils de compilation).
( set -a; . /etc/luxlectio/console.env; set +a; sudo -u "$UTIL" -E npx next build )
# Réglages : limite publique relevée (120 bloquait un usage normal derrière une même adresse).
sed -i 's/^LUXLECTIO_LIMITE=120$/LUXLECTIO_LIMITE=600/' /etc/luxlectio/api.env
install -m 755 "$RACINE/lux-lectio-api/deploy/mettre-a-jour.sh" /usr/local/bin/luxlectio-mettre-a-jour
systemctl restart luxlectio-api luxlectio-console 2>/dev/null || true
echo "=== $(date -Is) terminé"
