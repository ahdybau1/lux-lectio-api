# Lux Lectio — API (version française)

Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.

Moteur de calcul liturgique (rite romain, forme ordinaire) et API HTTP. Les textes liturgiques ne portent aucune date : chaque texte est rangé sous une **clé** qui décrit sa place dans l'année liturgique, et le moteur retrouve chaque jour la clé qui convient.

## Démarrer (Windows)

```powershell
cd C:\Users\ahdybau\lux-lectio-api
npm install
npm run build
npm test
```

### 1. Convertir l'archive AELF en textes par clé

```powershell
cd C:\Users\ahdybau\lux-lectio-api
npm run build
node dist/outils/convertir-aelf.js --archive "C:\Users\ahdybau\Documents\Codex\2026-12-07\bo\outputs\AELF-France-prive" --sortie "C:\Users\ahdybau\lux-lectio-donnees\textes" --zone france --calendrier fr
```

Le convertisseur écrit un fichier par clé (`messes/avent-semaine-2-jeudi.json`, `laudes/...`) et un rapport par ressource :

- `conflits` : clés pour lesquelles l'AELF a donné des textes différents selon les années (correction, forme longue ou brève). La version la plus récente est retenue ; les autres sont à relire dans la console d'administration ;
- `memoiresSuivantLaFerie` : mémoires sans lectures propres, qui reprennent la férie ;
- `nonRegression` : chaque date de l'archive est recalculée par la même règle que l'API et comparée au fichier AELF d'origine (objectif : 100 %).

Les textes produits restent **hors du dépôt** (`donnees/` et `textes/` sont ignorés par Git) : ils sont sous droits.

### 2. Lancer l'API avec ces textes

```powershell
cd C:\Users\ahdybau\lux-lectio-api
$env:LUXLECTIO_TEXTES = "C:\Users\ahdybau\lux-lectio-donnees\textes"
$env:LUXLECTIO_OWNER_KEYS = "remplace-par-une-cle-secrete"
npm run build
node dist/server/main.js
```

Puis ouvrir <http://localhost:8787/> : documentation et essai en direct.

## Routes

| Route | Renvoie |
| --- | --- |
| `GET /` | Documentation de l'API (charte Lux Lectio) |
| `GET /v1/jour/{date}?calendrier=fr` | Jour complet : célébration, couleur, temps ; pour la messe et chaque office, la clé du texte par défaut et les autres textes possibles |
| `GET /v1/jour/{date}?calendrier=fr&textes=1` | Idem avec les textes (en-tête `x-api-key` requis) |
| `GET /v1/textes/{ressource}/{clé}` | Un texte par sa clé (en-tête `x-api-key` requis) |
| `GET /v1/calendar/day/{date}?calendar=fr` | Jour liturgique calculé par le moteur |
| `GET /v1/calendar/range?from=&to=&calendar=` | Jours d'une période (366 au plus) |
| `GET /v1/calendar/year/{année}?calendar=` | Année civile complète |
| `GET /v1/calendar/moveable/{année}?calendar=` | Dates mobiles |
| `GET /v1/calendars` | Calendriers disponibles |
| `GET /v1/health` | État du service |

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
- Calendrier propre du Cameroun (puis des autres pays francophones).
- Étendue exacte de l'autorisation AELF (affichage dans l'application, hors connexion).
