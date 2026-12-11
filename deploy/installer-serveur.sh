#!/usr/bin/env bash
# Installe Lux Lectio (API + console) sur un serveur Ubuntu neuf.
# Usage (en root) : bash installer-serveur.sh <nom-de-domaine>
# Ex. : bash installer-serveur.sh luxlectio.italynorth.cloudapp.azure.com
# Relançable sans risque : ce qui existe déjà est gardé (clés, données).
set -euo pipefail

DOMAINE="${1:?nom de domaine attendu}"
RACINE=/opt/luxlectio
DONNEES=/var/lib/luxlectio/donnees
CONF=/etc/luxlectio
UTIL=luxlectio
SUPABASE_URL="https://dxrfbmrdayarqqxcfppk.supabase.co"
SUPABASE_PUBLISHABLE_KEY="sb_publishable_bCS-No0NQ3dcwso8h6kPBw_cHO_86Hf"

echo "== Paquets"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q curl git unzip ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y -q nodejs
fi
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q
  apt-get install -y -q caddy
fi

echo "== Mémoire de secours (2 Go)"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q /swapfile /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "== Utilisateur et dossiers"
id "$UTIL" >/dev/null 2>&1 || useradd --system --create-home --home-dir /home/$UTIL --shell /usr/sbin/nologin "$UTIL"
mkdir -p "$RACINE" "$DONNEES" "$CONF"
chown -R "$UTIL:$UTIL" "$RACINE" /var/lib/luxlectio

echo "== Clés (créées une seule fois)"
if [ ! -f "$CONF/api.env" ]; then
  CLE_ADMIN=$(openssl rand -hex 32)
  CLE_PROPRIETAIRE="ll_$(openssl rand -hex 24)"
  cat > "$CONF/api.env" <<ENV
PORT=8787
LUXLECTIO_HOTE=127.0.0.1
LUXLECTIO_DONNEES=$DONNEES
LUXLECTIO_ADMIN_KEY=$CLE_ADMIN
LUXLECTIO_OWNER_KEYS=$CLE_PROPRIETAIRE
LUXLECTIO_TEXTES_PUBLICS=1
LUXLECTIO_LIMITE=600
LUXLECTIO_BASE=/api
LUXLECTIO_COMMANDE_MAJ=sudo -n /usr/bin/systemctl start --no-block luxlectio-maj.service
ENV
  cat > "$CONF/console.env" <<ENV
PORT=3001
HOSTNAME=127.0.0.1
LUXLECTIO_API_URL=http://127.0.0.1:8787
LUXLECTIO_API_PUBLIC=https://$DOMAINE
LUXLECTIO_ADMIN_KEY=$CLE_ADMIN
SUPABASE_URL=$SUPABASE_URL
SUPABASE_PUBLISHABLE_KEY=$SUPABASE_PUBLISHABLE_KEY
NODE_ENV=production
ENV
fi
chmod 640 "$CONF"/*.env
chown root:"$UTIL" "$CONF"/*.env

echo "== Code"
for depot in lux-lectio-api lux-lectio-admin; do
  if [ ! -d "$RACINE/$depot/.git" ]; then
    sudo -u "$UTIL" git clone -q "https://github.com/ahdybau1/$depot.git" "$RACINE/$depot"
  fi
done
install -m 755 "$RACINE/lux-lectio-api/deploy/mettre-a-jour.sh" /usr/local/bin/luxlectio-mettre-a-jour

echo "== Services"
cat > /etc/systemd/system/luxlectio-api.service <<UNIT
[Unit]
Description=Lux Lectio — API
After=network-online.target
[Service]
User=$UTIL
WorkingDirectory=$RACINE/lux-lectio-api
EnvironmentFile=$CONF/api.env
ExecStart=/usr/bin/node dist/server/main.js
Restart=always
RestartSec=2
[Install]
WantedBy=multi-user.target
UNIT
cat > /etc/systemd/system/luxlectio-console.service <<UNIT
[Unit]
Description=Lux Lectio — console d'administration
After=network-online.target luxlectio-api.service
[Service]
User=$UTIL
WorkingDirectory=$RACINE/lux-lectio-admin
EnvironmentFile=$CONF/console.env
ExecStart=/usr/bin/node node_modules/next/dist/bin/next start -p 3001 -H 127.0.0.1
Restart=always
RestartSec=2
[Install]
WantedBy=multi-user.target
UNIT
cat > /etc/systemd/system/luxlectio-maj.service <<UNIT
[Unit]
Description=Lux Lectio — mise à jour depuis GitHub
[Service]
Type=oneshot
ExecStart=/usr/local/bin/luxlectio-mettre-a-jour
UNIT
echo "$UTIL ALL=(root) NOPASSWD: /usr/bin/systemctl start --no-block luxlectio-maj.service" > /etc/sudoers.d/luxlectio
chmod 440 /etc/sudoers.d/luxlectio
systemctl daemon-reload

echo "== Compilation (quelques minutes sur un petit serveur)"
/usr/local/bin/luxlectio-mettre-a-jour

echo "== Serveur web (https automatique)"
cat > /etc/caddy/Caddyfile <<CADDY
$DOMAINE {
	encode zstd gzip
	@api path /v1/* /media/*
	handle @api {
		reverse_proxy 127.0.0.1:8787
	}
	handle_path /api/* {
		reverse_proxy 127.0.0.1:8787
	}
	handle {
		reverse_proxy 127.0.0.1:3001
	}
	request_body {
		max_size 16MB
	}
	header {
		Strict-Transport-Security "max-age=31536000"
		-Server
	}
}
CADDY
systemctl enable --now luxlectio-api luxlectio-console caddy
systemctl reload caddy

echo
echo "== Terminé"
echo "Console : https://$DOMAINE/"
echo "API     : https://$DOMAINE/v1/etat   (pages : https://$DOMAINE/api/)"
echo "Clé d'API du propriétaire (pour tes applications) : $(grep ^LUXLECTIO_OWNER_KEYS "$CONF/api.env" | cut -d= -f2)"
