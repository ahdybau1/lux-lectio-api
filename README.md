# Lux Lectio — API (version française)

Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.

Moteur de calcul liturgique (rite romain, forme ordinaire) et API HTTP. Les textes liturgiques ne portent aucune date : chaque texte est rangé sous une **clé** qui décrit sa place dans l'année liturgique, et le moteur retrouve chaque jour la clé qui convient.

## Démarrer (Windows, terminal bash)

```bash
cd /c/Users/ahdybau
git clone https://github.com/ahdybau1/lux-lectio-api.git
cd /c/Users/ahdybau/lux-lectio-api
npm install
npm run build
npm test
```

### 1. Convertir toute l'archive AELF (toutes les zones, une seule commande)

```bash
cd /c/Users/ahdybau/lux-lectio-api
npm run build
node dist/outils/convertir-aelf.js --archive "/c/Users/ahdybau/Documents/lux-lectio-sources/AELF-France-prive" --sortie "/c/Users/ahdybau/lux-lectio-donnees/textes"
```

Le convertisseur trouve seul les zones présentes (france, afrique, belgique, canada, luxembourg, monaco, romain, suisse) et écrit un dossier par zone : `textes/{zone}/{ressource}/{clé}.json`, avec un rapport par ressource et un `bilan.json` général. Option `--zone afrique` (ou `france,afrique`) pour n'en traiter qu'une partie.

Chaque rapport contient :

- `conflits` : clés pour lesquelles l'AELF a donné des textes différents selon les années (traduction, forme longue ou brève). La version la plus récente est retenue ; les autres sont à relire dans la console d'administration ;
- `memoiresEnSuperposition` : célébrations qui ne remplacent que quelques parties de la férie (oraison, antiennes...) ;
- `nonRegression` : chaque date de l'archive est recalculée par la même règle que l'API et comparée au fichier AELF d'origine, au total et par année.

Seule la France a déjà son calendrier propre dans le moteur ; les autres zones utilisent le calendrier romain en attendant le leur, et leur taux montre l'écart à combler.

Les textes produits restent **hors du dépôt** : ils sont sous droits.

### 2. Importer la Bible, le magistère, les papes et les saints

```bash
cd /c/Users/ahdybau/lux-lectio-api
npm run build
node dist/outils/importer-contenus.js --sources "/c/Users/ahdybau/Documents/lux-lectio-sources" --sortie "/c/Users/ahdybau/lux-lectio-donnees/contenus"
```

Bible AELF, Catéchisme (§ 1-2865), Compendium (598 questions), Code de droit canonique, 16 documents de Vatican II, documents des 12 derniers papes, fiches de saints. La liste des 267 papes et les prières sont dans le code.

### 3. Collecter le reste sur Internet (saints, papes, conciles, prières, écrits)

À lancer sur ton PC, qui a accès à Internet. La collecte est longue (plusieurs heures la première fois) ; si elle s'arrête, relancer la même commande : ce qui est déjà téléchargé est lu dans le cache (`lux-lectio-donnees/cache-collecte`).

```bash
cd /c/Users/ahdybau/lux-lectio-api
npm run build
node dist/outils/collecte/index.js --sortie "/c/Users/ahdybau/lux-lectio-donnees/contenus"
```

| Étape (`--seulement`) | Source | Ce qui est collecté |
| --- | --- | --- |
| `papes-vatican` | vatican.va | Les grands documents des papes de Léon XIII à Léon XIV : encycliques, exhortations apostoliques (dont post-synodales), constitutions apostoliques, lettres apostoliques, motu proprio, bulles ; leur biographie officielle ; leurs prières. Pas d'homélies, d'audiences ni de discours (sauf `--toutes-rubriques`). Français d'abord, sinon latin, italien, anglais… |
| `conciles` | vatican.va, Wikipédia, Wikisource | Les 21 conciles œcuméniques : histoire, Vatican I et II complets, textes des autres conciles trouvés sur Wikisource (marqués « à vérifier ») |
| `doctrine` | vatican.va | Documents du Dicastère pour la Doctrine de la Foi |
| `papes` | Wikidata, Wikipédia, Commons, Wikisource | Les 267 papes : portrait, biographie, dates, écrits (Wikisource français et latin) |
| `saints` | Wikidata, Wikipédia, Commons, Wikisource | Tous les saints et bienheureux de l'Église catholique répertoriés : fête, dates, portrait, biographie, écrits |
| `citations` | Wikiquote | Citations des saints et des papes, avec leur référence (œuvre, chapitre). Les citations « rapportées » ou « attribuées », souvent fausses, sont écartées |
| `prieres` | vatican.va, Wikisource | Prières communes du Compendium, prières des papes, prières, litanies et hymnes de Wikisource |

Après la collecte des saints, écarter ceux que Wikidata rattache seulement à une autre Église (orthodoxe, anglicane…) :

```bash
cd /c/Users/ahdybau/lux-lectio-api
node dist/outils/collecte/epurer-saints.js --contenus "/c/Users/ahdybau/lux-lectio-donnees/contenus"
```

Options : `--seulement saints,papes`, `--papes leon-xiv,francois`, `--limite 50` (essai), `--sans-images`, `--sans-ecrits`, `--bavard`.

Droits : biographies Wikipédia sous CC BY-SA 4.0 (la source est affichée) ; images Commons avec auteur et licence de chaque fichier ; textes Wikisource du domaine public ; textes du Saint-Siège réservés aux clés d'API en ligne.

### 4. Lancer

```bash
cd /c/Users/ahdybau/lux-lectio-api
npm run lancer
```

Le serveur trouve seul `../lux-lectio-donnees/textes` et `../lux-lectio-donnees/contenus`. Ouvrir <http://127.0.0.1:8787/>.

| Page | Contenu |
| --- | --- |
| `/` | Aujourd'hui : messe et offices du jour |
| `/bible` | Bible AELF, livre par livre |
| `/saints` | Saints du jour (calendrier liturgique puis autres saints), recherche |
| `/magistere` | Catéchisme, Compendium, Droit canonique, Vatican II, les 267 papes et leurs documents |
| `/prieres` | Prières usuelles en français et en latin |
| `/documentation` | Documentation de l'API |

Sans `LUXLECTIO_OWNER_KEYS`, tout est ouvert (usage local). En ligne, ajouter `LUXLECTIO_OWNER_KEYS="cle1,cle2"` : les textes sous droits (AELF, Saint-Siège) ne sont servis qu'avec l'en-tête `x-api-key`.

## Console d'administration : installation et lancement en une commande

```bash
cd /c/Users/ahdybau/lux-lectio-api
git pull
npm run console
npm run tout
```

`npm run console` installe ou met à jour la console à côté de l'API (`../lux-lectio-admin`), crée la clé d'administration dans `.env` (jamais envoyé sur GitHub), la recopie dans la console et compile les deux. `npm run tout` lance l'API (http://127.0.0.1:8787/) et la console (http://127.0.0.1:3001/) ; Ctrl+C arrête les deux.

## Console d'administration (API)

Activée seulement si `LUXLECTIO_ADMIN_KEY` est définie (en-tête `x-admin-key`). Les corrections sont rangées dans `lux-lectio-donnees/corrections/{zone}/{ressource}/{clé}.json` ; une correction validée remplace le texte AELF, un brouillon ne change rien ; chaque action est inscrite dans `corrections/journal.jsonl`.

| Route | Rôle |
| --- | --- |
| `GET /v1/admin/etat` | Chiffres du tableau de bord, dernières actions |
| `GET /v1/admin/conflits?zone=&statut=ouverts` | Conflits AELF (versions différentes d'un même texte) |
| `GET /v1/admin/conflits/{zone}/{ressource}/{clé}` | Les versions avec leur texte |
| `POST /v1/admin/conflits/{zone}/{ressource}/{clé}` | `{ "empreinte": … }` garde une version, `{ "contenu": … }` une variante |
| `GET /v1/admin/textes?zone=&ressource=&q=&filtre=corriges\|brouillons` | Liste des textes |
| `GET/PUT/DELETE /v1/admin/textes/{zone}/{ressource}/{clé}` | Lire, corriger (`statut` brouillon ou valide), annuler une correction |
| `GET /v1/admin/saints?filtre=sans-biographie\|sans-image\|sans-fete` | Saints à compléter |
| `GET /v1/admin/historique` | Journal des corrections |

Pour que la console montre le texte des versions en conflit, reconvertir l'archive AELF une fois avec cette version (la conversion garde désormais le texte de chaque version).

## Routes

| Route | Renvoie |
| --- | --- |
| `GET /` | Lecteur du jour : messe et offices |
| `GET /documentation` | Documentation de l'API, une page par sujet |
| `GET /v1/zones` | Zones AELF, calendrier de chacune, textes chargés ou non |
| `GET /v1/bible`, `/v1/bible/{livre}/{chapitre}` | Bible AELF |
| `GET /v1/magistere/{catechisme\|compendium\|droit-canonique}?de=&a=` | Sommaire, ou paragraphes / questions / canons d'une plage |
| `GET /v1/magistere/vatican-ii`, `/v1/magistere/vatican-ii/{id}` | Documents du Concile |
| `GET /v1/papes`, `/v1/papes/{id}`, `/v1/papes/{id}/documents/{doc}` | Les 267 papes, leurs documents |
| `GET /v1/saints/jour/{date}?zone=`, `/v1/saints?q=` | Saints du jour, recherche |
| `GET /v1/papes/{id}?genre=&q=&page=` | Fiche, portrait, biographie, documents par rubrique, écrits |
| `GET /v1/papes/{id}/ecrits/{oeuvre}` | Écrit d'un pape (Wikisource) |
| `GET /v1/saints/{id}`, `/v1/saints/{id}/ecrits/{oeuvre}` | Fiche, portrait, biographie, écrits d'un saint |
| `GET /v1/conciles`, `/v1/conciles/{id}`, `/v1/conciles/{id}/{doc}` | Les 21 conciles, leur histoire, leurs textes |
| `GET /v1/magistere/doctrine-foi`, `/v1/magistere/doctrine-foi/{id}` | Dicastère pour la Doctrine de la Foi |
| `GET /v1/prieres?q=`, `/v1/prieres/{id}` | Prières (usuelles et collectées) |
| `GET /v1/citations?auteur=&q=`, `/v1/citations/jour/{date}`, `/v1/citations/aleatoire` | Citations (celle du jour vient de préférence d'un saint fêté ce jour-là) |
| `GET /media/images/{saints\|papes}/{fichier}` | Portraits |
| `GET /v1/jour/{date}?zone=romain` | Jour complet : célébration, couleur, temps ; pour la messe et chaque office, la clé du texte par défaut et les autres textes possibles |
| `GET /v1/jour/{date}?zone=romain&textes=0` | Idem sans les textes (clés seulement) |
| `GET /v1/textes/{ressource}/{clé}?zone=romain` | Un texte par sa clé (en-tête `x-api-key` requis) |
| `GET /v1/calendrier/jour/{date}?calendrier=fr` | Jour liturgique calculé par le moteur |
| `GET /v1/calendrier/periode?du=&au=&calendrier=` | Jours d'une période (366 au plus) |
| `GET /v1/calendrier/annee/{année}?calendrier=` | Année civile complète |
| `GET /v1/calendrier/dates-mobiles/{année}?calendrier=` | Dates mobiles |
| `GET /v1/calendriers` | Calendriers disponibles |
| `GET /v1/etat` | État du service |
| `GET /v1/recherche?q=&limite=` | Recherche globale (sans accents) : saints, papes, prières, citations, livres de la Bible, documents |

Pour un serveur en ligne : `LUXLECTIO_HOTE=0.0.0.0`, `LUXLECTIO_ORIGINES` (sites autorisés à appeler l'API depuis un navigateur, défaut `*`), `LUXLECTIO_LIMITE` (requêtes par minute et par adresse ; une clé valide a dix fois plus).

Les anciens chemins anglais (`/v1/calendar/…`, `/v1/mass/…`, `/v1/health`) restent acceptés.

Ressources : `messes`, `lectures` (office des lectures), `laudes`, `tierce`, `sexte`, `none`, `vepres`, `complies`.

## Clés des textes

| Clé | Signification |
| --- | --- |
| `avent-semaine-2-jeudi` | Jeudi de la 2e semaine de l'Avent |
| `avent-17-decembre` | Féries du 17 au 24 décembre, rangées par date du mois |
| `avent-dimanche-3-B` | 3e dimanche de l'Avent, année B |
| `noel-30-decembre` | Jour dans l'octave ou le temps de Noël |
| `to-dimanche-07-B` | 7e dimanche du temps ordinaire, année B |
| `to-semaine-07-mardi-I` | Messe : mardi de la 7e semaine, année impaire |
| `to-semaine-07-mardi` | Office : mardi de la 7e semaine (le psautier ne dépend pas de l'année) |
| `careme-cendres-jeudi` | Jeudi après les Cendres |
| `careme-semaine-2-mardi` | Mardi de la 2e semaine de Carême |
| `semaine-sainte-lundi`, `triduum-jeudi` | Semaine sainte et Triduum |
| `paques-octave-mardi`, `paques-dimanche-3-C` | Temps pascal |
| `christ-roi-A`, `sainte-famille-B` | Célébrations du temporal, selon l'année |
| `saint-joseph`, `saint-immaculate-conception` | Sanctoral (identifiant stable du saint) |

Règle de choix : la célébration retenue par le calendrier donne la clé par défaut ; si elle n'a pas de texte propre, l'API sert la férie. Les autres célébrations possibles du jour sont listées dans `autres`.

## Contenu

| Fichier | Rôle |
| --- | --- |
| `src/computus.ts` | Date de Pâques |
| `src/movable.ts` | Dates mobiles |
| `src/season.ts` | Temps, semaine, années A/B/C et I/II, semaine du psautier |
| `src/sanctoral.ts` | Calendrier romain général |
| `src/calendars.ts` | Calendriers `universal`, `fr`, `it` et exceptions annuelles |
| `src/calendar.ts` | Jour liturgique complet : préséance, reports, mémoires au choix |
| `src/cles.ts` | Clés des textes, sans année |
| `src/outils/convertir-aelf.ts` | Convertisseur de l'archive AELF |
| `src/textes/depot.ts` | Lecture des textes par clé |
| `src/server/` | API HTTP (Hono) et page de documentation |
| `supabase/migrations/` | Schéma de la base |
| `test/` | Tests (`npm test`) |

## À vérifier avant production

- Lancer le convertisseur sur toute l'archive (2016-2027) et relire les conflits.
- Office : la règle de la semaine du psautier pendant le temps de Noël.
- Étendue exacte de l'autorisation AELF (affichage dans l'application, hors connexion).

## En ligne (serveur Azure)

| Adresse | Rôle |
| --- | --- |
| https://luxlectio.org | site public (pour l'instant le lecteur liturgique ; plus tard l'application) |
| https://admin.luxlectio.org | console d'administration |
| https://api.luxlectio.org | API (`/v1/...`) et ses pages |

- Serveur Ubuntu (Azure for Students, Espagne centrale), installé par `deploy/installer-serveur.sh`, domaine branché par `deploy/configurer-domaines.sh`.
- API et console tournent comme services (`luxlectio-api`, `luxlectio-console`) derrière Caddy, qui gère le https.
- Réglages et clés : `/etc/luxlectio/*.env` (jamais sur GitHub). Données : `/var/lib/luxlectio/donnees`.
- Mise à jour : bouton « Mettre à jour » de la page Serveur de la console (récupère GitHub, compile, redémarre).
- Données : page Serveur → importer une archive ZIP de `textes`, `contenus` et `corrections`.
