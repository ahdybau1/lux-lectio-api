#!/usr/bin/env bash
# Installe l'application web (dépôt privé lux-lectio-app, branche « site ») sur le serveur.
# 1) bash installer-appli.sh cle     → crée une clé de déploiement (lecture seule) et l'affiche ;
#    l'ajouter dans GitHub : dépôt lux-lectio-app > Settings > Deploy keys.
# 2) bash installer-appli.sh cloner luxlectio.org [ancienne-adresse]
#                                  → récupère l'application et la sert à la racine du domaine.
set -euo pipefail
UTIL=luxlectio
RACINE=/opt/luxlectio
CLE=/home/$UTIL/.ssh/lux-lectio-app
case "${1:-}" in
  cle)
    install -d -m 700 -o "$UTIL" -g "$UTIL" "/home/$UTIL/.ssh"
    [ -f "$CLE" ] || sudo -u "$UTIL" ssh-keygen -q -t ed25519 -N "" -C "serveur-luxlectio" -f "$CLE"
    sudo -u "$UTIL" bash -c "cat > /home/$UTIL/.ssh/config <<CONF
Host github-appli
  HostName github.com
  User git
  IdentityFile $CLE
  IdentitiesOnly yes
  StrictHostKeyChecking accept-new
CONF"
    chmod 600 "/home/$UTIL/.ssh/config"
    cat "$CLE.pub"
    ;;
  cloner)
    DOMAINE="${2:?domaine attendu}"
    if [ ! -d "$RACINE/lux-lectio-app/.git" ]; then
      sudo -u "$UTIL" git clone -q --depth 1 --branch site git@github-appli:ahdybau1/lux-lectio-app.git "$RACINE/lux-lectio-app"
    else
      sudo -u "$UTIL" git -C "$RACINE/lux-lectio-app" fetch -q --depth 1 origin site
      sudo -u "$UTIL" git -C "$RACINE/lux-lectio-app" reset -q --hard origin/site
    fi
    bash "$RACINE/lux-lectio-api/deploy/configurer-domaines.sh" "$DOMAINE" "${3:-}"
    ;;
  *) echo "usage : $0 cle | cloner <domaine> [ancienne-adresse]"; exit 1 ;;
esac
