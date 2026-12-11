#!/usr/bin/env bash
# Branche le nom de domaine propre sur le serveur.
# Usage (en root) : bash configurer-domaines.sh luxlectio.org [ancienne-adresse]
#   https://<domaine>        → site public (pour l'instant le lecteur de l'API ; plus tard l'application)
#   https://admin.<domaine>  → console d'administration
#   https://api.<domaine>    → API
# L'ancienne adresse (ex. *.cloudapp.azure.com) reste une adresse de secours : console + API.
set -euo pipefail
DOMAINE="${1:?domaine attendu, ex. luxlectio.org}"
ANCIEN="${2:-}"
CONF=/etc/luxlectio

# Réglages : liens publics de la console vers l'API, pages de l'API à la racine.
sed -i "s#^LUXLECTIO_API_PUBLIC=.*#LUXLECTIO_API_PUBLIC=https://api.$DOMAINE#" "$CONF/console.env"
sed -i "s#^LUXLECTIO_BASE=.*#LUXLECTIO_BASE=#" "$CONF/api.env"

cat > /etc/caddy/Caddyfile <<CADDY
(commun) {
	encode zstd gzip
	header {
		Strict-Transport-Security "max-age=31536000"
		-Server
	}
}

api.$DOMAINE {
	import commun
	request_body {
		max_size 16MB
	}
	reverse_proxy 127.0.0.1:8787
}

admin.$DOMAINE {
	import commun
	request_body {
		max_size 16MB
	}
	# Images des saints et des papes : servies par l'API, sous l'adresse de la console.
	@media path /media/*
	handle @media {
		reverse_proxy 127.0.0.1:8787
	}
	handle {
		reverse_proxy 127.0.0.1:3001
	}
}

$DOMAINE {
	import commun
	reverse_proxy 127.0.0.1:8787
}

www.$DOMAINE {
	redir https://$DOMAINE{uri} permanent
}
CADDY
if [ -n "$ANCIEN" ]; then
cat >> /etc/caddy/Caddyfile <<CADDY

$ANCIEN {
	import commun
	request_body {
		max_size 16MB
	}
	@api path /v1/* /media/*
	handle @api {
		reverse_proxy 127.0.0.1:8787
	}
	handle {
		reverse_proxy 127.0.0.1:3001
	}
}
CADDY
fi

caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
systemctl reload caddy
systemctl restart luxlectio-api luxlectio-console
echo "Domaines configurés : https://$DOMAINE  https://admin.$DOMAINE  https://api.$DOMAINE"
