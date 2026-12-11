#!/usr/bin/env bash
# Télécharge les tableaux (domaine public, Wikimedia Commons) illustrant les grandes fêtes.
# Usage : images-fetes.sh [--force]
set -uo pipefail
CONTENUS=$(grep -s '^LUXLECTIO_CONTENUS=' /etc/luxlectio/api.env | cut -d= -f2-)
CONTENUS=${CONTENUS:-/var/lib/luxlectio/donnees/contenus}
DOSSIER="$CONTENUS/images/fetes"
mkdir -p "$DOSSIER"
UA="LuxLectio/1.0 (https://luxlectio.org)"
API="https://commons.wikimedia.org/w/api.php"
# image|fichier exact (ou vide)|recherche de secours
LISTE='sainte-famille|Sagrada Familia del pajarito (Murillo).jpg|Murillo Holy Family bird
immaculee|Inmaculada Concepción (Murillo, 1662).jpg|Murillo Immaculate Conception
nativite||Gerard van Honthorst Adoration of the Shepherds 1622
marie-mere-de-dieu||Sassoferrato Virgin in Prayer National Gallery
epiphanie||Gentile da Fabriano Adoration of the Magi Uffizi
bapteme||Verrocchio Leonardo Baptism of Christ Uffizi
presentation||Fra Angelico Presentation of Jesus in the Temple San Marco
annonciation||Fra Angelico Annunciation Prado
rameaux||Giotto Entry into Jerusalem Scrovegni
crucifixion||Velázquez Christ Crucified Prado
resurrection||Piero della Francesca Resurrection Sansepolcro
ascension||Giotto Ascension Scrovegni
pentecote||El Greco Pentecost Prado
sacre-coeur||Pompeo Batoni Sacred Heart of Jesus Gesù
christ-roi||Christ Pantocrator Saint Catherine Sinai icon
assomption||Titian Assumption of the Virgin Frari
toussaint||Fra Angelico Forerunners of Christ with Saints and Martyrs
transfiguration||Raphael Transfiguration Vatican'
while IFS='|' read -r nom fichier recherche; do
  cible="$DOSSIER/$nom.jpg"
  [ -s "$cible" ] && [ "${1:-}" != "--force" ] && { echo "$nom : déjà là"; continue; }
  url=""
  if [ -n "$fichier" ]; then
    url=$(curl -sfG -A "$UA" "$API" --data-urlencode "action=query" --data-urlencode "titles=File:$fichier" --data-urlencode "prop=imageinfo" --data-urlencode "iiprop=url" --data-urlencode "iiurlwidth=1000" --data-urlencode "format=json" | python3 -c 'import json,sys;p=list(json.load(sys.stdin)["query"]["pages"].values())[0];print(p.get("imageinfo",[{}])[0].get("thumburl",""))' 2>/dev/null)
  fi
  if [ -z "$url" ]; then
    url=$(curl -sfG -A "$UA" "$API" --data-urlencode "action=query" --data-urlencode "generator=search" --data-urlencode "gsrsearch=$recherche filetype:bitmap" --data-urlencode "gsrnamespace=6" --data-urlencode "gsrlimit=8" --data-urlencode "prop=imageinfo" --data-urlencode "iiprop=url|size|mime" --data-urlencode "iiurlwidth=1000" --data-urlencode "format=json" | python3 -c '
import json,sys
d=json.load(sys.stdin).get("query",{}).get("pages",{})
for p in sorted(d.values(), key=lambda p:p.get("index",99)):
  i=p.get("imageinfo",[{}])[0]
  if i.get("mime")=="image/jpeg" and i.get("width",0)>=700: print(p["title"]+"\t"+i["thumburl"]); break' 2>/dev/null)
    echo "$nom : ${url%%	*}"; url=${url#*	}
  fi
  [ -z "$url" ] && { echo "$nom : introuvable"; continue; }
  curl -sfL -A "$UA" "$url" -o "$cible.tmp" && [ "$(head -c 2 "$cible.tmp" | od -An -tx1 | tr -d ' ')" = "ffd8" ] && mv "$cible.tmp" "$cible" && echo "$nom : ok ($(stat -c %s "$cible") o)" || { rm -f "$cible.tmp"; echo "$nom : échec"; }
  sleep 1
done <<< "$LISTE"
chown -R luxlectio: "$DOSSIER" 2>/dev/null || true
