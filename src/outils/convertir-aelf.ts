/**
 * Convertisseur AELF : archive datée -> textes rangés par clé, sans année.
 *
 * Usage :
 *   node dist/outils/convertir-aelf.js --archive "<dossier AELF-France-prive>" --sortie "<dossier>"
 *     [--zone france] [--calendrier fr] [--ressources messes,laudes] [--du 2016-01-02] [--au 2027-10-25]
 *
 * Pour chaque fichier {zone}/{ressource}/{AAAA-MM-JJ}.json :
 *  1. le moteur calcule le jour liturgique et sa clé ;
 *  2. les textes identiques sont regroupés sous la même clé ;
 *  3. une mémoire dont les lectures changent d'une année à l'autre reprend la férie ;
 *  4. un test de non-régression recalcule chaque date et compare au fichier AELF d'origine.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { liturgicalDay } from "../calendar.js";
import { clesPourRessource, type TypeTexte } from "../cles.js";
import { fromDay, toDay } from "../date.js";
import type { Celebration } from "../types.js";
import { champsDe, composerTexte, type Ressource, type TexteStocke } from "../textes/composer.js";

import { RESSOURCES as LISTE } from "../textes/composer.js";
export { RESSOURCES, type Ressource } from "../textes/composer.js";
const RESSOURCES = LISTE;

export function typeDeRessource(r: Ressource): TypeTexte {
  return r === "messes" ? "messe" : "office";
}

/** JSON stable : clés triées, pour que deux contenus identiques aient la même empreinte. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(o[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(v);
}

const ENTITES: Record<string, string> = {
  nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", laquo: "«", raquo: "»", rsquo: "’", lsquo: "‘",
  rdquo: "”", ldquo: "“", hellip: "…", ndash: "–", mdash: "—", oelig: "œ", OElig: "Œ", aelig: "æ", AElig: "Æ",
};

/** Décode les entités HTML (&eacute;, &#233;, &#xE9;...). */
export function decoderEntites(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    if (ENTITES[e]) return ENTITES[e]!;
    // Lettres accentuées : &eacute; -> é, &Agrave; -> À, &ccedil; -> ç...
    const acc = /^([a-z])(acute|grave|circ|uml|cedil|tilde)$/i.exec(e);
    if (acc) {
      const marque = { acute: "\u0301", grave: "\u0300", circ: "\u0302", uml: "\u0308", cedil: "\u0327", tilde: "\u0303" }[acc[2]!.toLowerCase() as "acute"];
      return (acc[1]! + marque).normalize("NFC");
    }
    return m;
  });
}

/**
 * Forme comparable d'un texte : sans balises HTML, sans espaces (insécables compris),
 * null et chaîne vide confondus, références sans « Ps » ni « cf. ».
 * Deux fichiers AELF qui ne diffèrent que par la mise en forme ont ainsi la même empreinte.
 */
export function normaliser(v: unknown, champ = ""): unknown {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.map((x) => normaliser(x, champ));
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    return Object.fromEntries(Object.keys(o).map((k) => [k, normaliser(o[k], k)]));
  }
  if (typeof v !== "string") return v;
  let s = decoderEntites(v.replace(/<[^>]*>/g, " "));
  if (/^(ref|reference)/.test(champ)) s = s.replace(/\(\d+\)/g, "").replace(/^\s*(cf\.)?\s*(Ps)?/i, "");
  // Seuls les lettres et les chiffres comptent : la ponctuation et les espaces varient d'une année à l'autre.
  s = s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  return s;
}

export function empreinte(contenu: unknown): string {
  return createHash("sha256").update(stable(normaliser(contenu))).digest("hex").slice(0, 16);
}

/** Retire les informations du jour : seul le texte compte. */
export function contenuDe(fichier: Record<string, unknown>): unknown {
  const { informations: _ignore, ...reste } = fichier;
  return reste;
}

export interface EntreeDatee {
  date: string;
  contenu: unknown;
  /** Bloc « informations » du fichier AELF : dit quelle célébration l'AELF a retenue. */
  informations?: Record<string, unknown>;
}

interface Observation {
  date: string;
  principale: string;
  temporal: string;
  /** Mémoire ou commémoraison célébrée ce jour-là (texte souvent composé sur la férie). */
  memoire: boolean;
  empreinte: string;
  champs: Map<string, string>;
  contenu: unknown;
}

export interface TexteConverti extends TexteStocke {
  empreinte: string;
  dates: string[];
}

export interface Conflit {
  cle: string;
  retenue: string;
  /** Chaque version, avec son texte (pour la console : comparaison et choix). */
  versions: { empreinte: string; dates: string[]; contenu?: unknown }[];
}

export interface Rapport {
  ressource: Ressource;
  zone: string;
  calendrier: string;
  fichiers: number;
  /** Fichiers AELF dont une partie est vide : écartés. */
  incomplets: string[];
  cles: number;
  memoiresSuivantLaFerie: string[];
  memoiresEnSuperposition: string[];
  conflits: Conflit[];
  nonRegression: {
    total: number;
    identiques: number;
    taux: number;
    /** Par année civile : les années anciennes souffrent des changements de traduction (Missel 2021). */
    parAnnee: Record<string, { total: number; identiques: number; taux: number }>;
    differences: { date: string; cle: string | null }[];
  };
  erreurs: { date: string; message: string }[];
}

const COULEURS_AELF: Record<string, string> = { violet: "violet", blanc: "white", vert: "green", rouge: "red", rose: "rose", noir: "black" };

/** L'AELF a-t-elle célébré une mémoire facultative ? On le voit à la couleur principale du jour. */
function optionCelebree(options: Celebration[], temporal: Celebration, info: Record<string, unknown> | undefined): Celebration | null {
  if (!info || options.length === 0) return null;
  const couleur = COULEURS_AELF[String(info.couleur ?? "").toLowerCase()];
  if (!couleur || temporal.colors.includes(couleur as Celebration["colors"][number])) return null;
  return options.find((o) => o.colors.includes(couleur as Celebration["colors"][number])) ?? null;
}

/** Un fichier dont une lecture ou une partie est vide n'est pas une source fiable. */
function incomplet(ressource: Ressource, contenu: unknown): boolean {
  if (ressource !== "messes") return false;
  for (const v of champsDe(ressource, contenu).values()) {
    const l = v as Record<string, unknown>;
    if (l && typeof l === "object" && "contenu" in l && !String(normaliser(l.contenu) ?? "")) return true;
  }
  return false;
}

/** Cœur du convertisseur, sans accès disque (testable). */
export function convertir(
  entrees: EntreeDatee[],
  ressource: Ressource,
  calendrier: string,
  zone = "france",
): { textes: TexteConverti[]; rapport: Rapport } {
  const obs: Observation[] = [];
  const erreurs: Rapport["erreurs"] = [];
  const incomplets: string[] = [];

  for (const e of entrees) {
    try {
      if (incomplet(ressource, e.contenu)) {
        incomplets.push(e.date);
        continue;
      }
      const jour = liturgicalDay(e.date, calendrier);
      const cles = clesPourRessource(jour, ressource, () => liturgicalDay(fromDay(toDay(e.date) + 1), calendrier));
      let principale = cles.principale;
      // Toute célébration autre que la férie peut n'avoir que quelques parties propres.
      let memoire = cles.principale !== cles.temporal;
      // Mémoire facultative célébrée par l'AELF : on range le texte sous la mémoire, pas sous la férie.
      if (cles.principale === cles.temporal) {
        const o = optionCelebree(jour.options, jour.celebration, e.informations);
        const autre = o && cles.autres.find((a) => a.celebration === o.id);
        if (autre) {
          principale = autre.cle;
          memoire = true;
        }
      }
      const champs = new Map<string, string>();
      for (const [k, v] of champsDe(ressource, e.contenu)) champs.set(k, empreinte(v));
      obs.push({ date: e.date, principale, temporal: cles.temporal, memoire, empreinte: empreinte(e.contenu), champs, contenu: e.contenu });
    } catch (err) {
      erreurs.push({ date: e.date, message: (err as Error).message });
    }
  }

  const plusRecent = (a: Observation, b: Observation) => (a.date < b.date ? b : a);

  // 1. Textes des jours sans mémoire, par clé.
  const parCle = new Map<string, Observation[]>();
  const ajouter = (cle: string, o: Observation) => parCle.set(cle, [...(parCle.get(cle) ?? []), o]);
  for (const o of obs) if (!o.memoire) ajouter(o.principale, o);

  // Parties de la férie de référence (version la plus récente), figées avant de traiter les mémoires.
  const refFerie = new Map<string, Map<string, string>>();
  for (const [cle, l] of parCle) refFerie.set(cle, l.reduce(plusRecent).champs);

  // 2. Mémoires : texte entièrement propre, reprise de la férie, ou parties propres posées sur la férie.
  const memoires = new Map<string, Observation[]>();
  for (const o of obs) if (o.memoire) memoires.set(o.principale, [...(memoires.get(o.principale) ?? []), o]);

  const superpositions = new Map<string, { champs: Record<string, unknown>; dates: string[]; empreinte: string; contenu: unknown }>();
  const suitLaFerie: string[] = [];
  for (const [cle, liste] of memoires) {
    const ref = liste.reduce(plusRecent);
    const noms = [...ref.champs.keys()];
    const comparables = liste.filter((o) => refFerie.has(o.temporal));
    let propres: string[];
    if (comparables.length === 0 || noms.includes("*")) {
      // Férie jamais observée (ex. Ascension toujours un dimanche) : le texte est entièrement propre.
      propres = noms;
    } else {
      // Une partie est propre quand elle diffère de la férie la plupart des années
      // (les traductions changent : on ne demande pas qu'elle soit identique chaque année).
      propres = noms.filter((n) => {
        let differe = 0;
        for (const o of comparables) if (refFerie.get(o.temporal)!.get(n) !== o.champs.get(n)) differe++;
        return differe * 2 > comparables.length;
      });
    }
    if (propres.length === 0) {
      suitLaFerie.push(cle);
      // Aucun texte ne doit se perdre : une férie jamais vue ailleurs reçoit celui de ce jour.
      for (const o of liste) if (!refFerie.has(o.temporal)) ajouter(o.temporal, o);
    } else if (propres.length === noms.length || comparables.length === 0) {
      for (const o of liste) ajouter(cle, o); // texte entièrement propre
    } else {
      const valeurs = champsDe(ressource, ref.contenu);
      const champs = Object.fromEntries(propres.map((n) => [n, valeurs.get(n)]));
      superpositions.set(cle, { champs, dates: liste.map((o) => o.date).sort(), empreinte: empreinte(champs), contenu: ref.contenu });
    }
  }

  // 3. Version retenue par clé : la plus récente (corrections de l'AELF).
  const textes: TexteConverti[] = [];
  const conflits: Conflit[] = [];
  for (const [cle, liste] of parCle) {
    const versions = new Map<string, Observation[]>();
    for (const o of liste) versions.set(o.empreinte, [...(versions.get(o.empreinte) ?? []), o]);
    const triees = [...versions.entries()]
      .map(([h, l]) => ({ empreinte: h, dates: l.map((o) => o.date).sort(), ref: l.reduce(plusRecent) }))
      .sort((a, b) => (a.dates.at(-1)! < b.dates.at(-1)! ? 1 : -1));
    const retenue = triees[0]!;
    if (triees.length > 1)
      conflits.push({ cle, retenue: retenue.empreinte, versions: triees.map(({ empreinte: e, dates, ref }) => ({ empreinte: e, dates, contenu: ref.contenu })) });
    textes.push({ cle, ressource, source: "AELF", zone, empreinte: retenue.empreinte, dates: liste.map((o) => o.date).sort(), contenu: retenue.ref.contenu });
  }
  for (const [cle, s] of superpositions) {
    textes.push({ cle, ressource, source: "AELF", zone, empreinte: s.empreinte, dates: s.dates, superposition: true, champs: s.champs, contenu: s.contenu });
  }

  // 4. Non-régression : chaque date, recomposée par la même règle que l'API, redonne-t-elle le texte AELF ?
  const index = new Map(textes.map((t) => [t.cle, t]));
  const differences: Rapport["nonRegression"]["differences"] = [];
  let identiques = 0;
  const parAnnee: Rapport["nonRegression"]["parAnnee"] = {};
  for (const o of obs) {
    const t = composerTexte((c) => index.get(c) ?? null, { principale: o.principale, temporal: o.temporal });
    const a = (parAnnee[o.date.slice(0, 4)] ??= { total: 0, identiques: 0, taux: 0 });
    a.total++;
    if (t && empreinte(t.contenu) === o.empreinte) {
      identiques++;
      a.identiques++;
    } else differences.push({ date: o.date, cle: t?.cle ?? null });
  }
  for (const a of Object.values(parAnnee)) a.taux = Math.round((a.identiques / a.total) * 10000) / 100;

  textes.sort((a, b) => a.cle.localeCompare(b.cle));
  conflits.sort((a, b) => a.cle.localeCompare(b.cle));
  return {
    textes,
    rapport: {
      ressource,
      zone,
      calendrier,
      fichiers: entrees.length,
      incomplets,
      cles: textes.length,
      memoiresSuivantLaFerie: suitLaFerie.sort(),
      memoiresEnSuperposition: [...superpositions.keys()].sort(),
      conflits,
      nonRegression: {
        total: obs.length,
        identiques,
        taux: obs.length ? Math.round((identiques / obs.length) * 10000) / 100 : 0,
        parAnnee,
        differences,
      },
      erreurs,
    },
  };
}

// ---------------------------------------------------------------------------
// Ligne de commande

function argument(nom: string, defaut?: string): string | undefined {
  const i = process.argv.indexOf(`--${nom}`);
  return i >= 0 ? process.argv[i + 1] : defaut;
}

export { CALENDRIER_DE_ZONE } from "../calendars.js";
import { CALENDRIER_DE_ZONE } from "../calendars.js";

/** Années futures sur lesquelles on vérifie que chaque jour trouve un texte. */
const COUVERTURE = { du: "2028-01-01", au: "2031-12-31" };

/** Chaque jour des années à venir doit trouver un texte : sinon la clé calculée n'existe pas. */
export function verifierCouverture(textes: TexteConverti[], ressource: Ressource, calendrier: string, du = COUVERTURE.du, au = COUVERTURE.au) {
  const index = new Map(textes.map((t) => [t.cle, t]));
  const sansTexte: { date: string; cle: string }[] = [];
  for (let d = toDay(du); d <= toDay(au); d++) {
    const date = fromDay(d);
    const jour = liturgicalDay(date, calendrier);
    const cles = clesPourRessource(jour, ressource, () => liturgicalDay(fromDay(d + 1), calendrier));
    if (!composerTexte((c) => index.get(c) ?? null, cles)) sansTexte.push({ date, cle: cles.principale });
  }
  return { du, au, sansTexte };
}

/** Zones présentes dans l'archive : dossiers qui contiennent au moins une ressource AELF. */
function zonesDeLArchive(archive: string): string[] {
  return readdirSync(archive, { withFileTypes: true })
    .filter((d) => d.isDirectory() && RESSOURCES.some((r) => existsSync(join(archive, d.name, r))))
    .map((d) => d.name)
    .sort();
}

function convertirZone(archive: string, sortie: string, zone: string, calendrier: string, ressources: Ressource[], du: string, au: string) {
  const bilan: Record<string, unknown>[] = [];
  for (const ressource of ressources) {
    const dossier = join(archive, zone, ressource);
    if (!existsSync(dossier)) continue;
    const entrees: EntreeDatee[] = [];
    for (const nom of readdirSync(dossier).sort()) {
      const m = /^(\d{4}-\d{2}-\d{2})\.json$/.exec(nom);
      if (!m || m[1]! < du || m[1]! > au) continue;
      try {
        const fichier = JSON.parse(readFileSync(join(dossier, nom), "utf8")) as Record<string, unknown>;
        entrees.push({ date: m[1]!, contenu: contenuDe(fichier), informations: fichier.informations as Record<string, unknown> | undefined });
      } catch {
        console.warn(`Illisible : ${zone}/${ressource}/${nom}`);
      }
    }

    const { textes, rapport } = convertir(entrees, ressource, calendrier, zone);
    const couverture = verifierCouverture(textes, ressource, calendrier);
    const dossierSortie = join(sortie, ressource);
    mkdirSync(dossierSortie, { recursive: true });
    for (const t of textes) writeFileSync(join(dossierSortie, `${t.cle}.json`), JSON.stringify(t, null, 2));
    writeFileSync(join(sortie, `rapport-${ressource}.json`), JSON.stringify({ ...rapport, couverture }, null, 2));
    const ligne = {
      zone,
      sansTexte: couverture.sansTexte.length,
      ressource,
      fichiers: rapport.fichiers,
      cles: rapport.cles,
      conflits: rapport.conflits.length,
      superpositions: rapport.memoiresEnSuperposition.length,
      incomplets: rapport.incomplets.length,
      nonRegression: rapport.nonRegression.taux,
      nonRegression2026: rapport.nonRegression.parAnnee["2026"]?.taux ?? null,
      erreurs: rapport.erreurs.length,
    };
    bilan.push(ligne);
    console.log(
      `${zone.padEnd(10)} ${ressource.padEnd(9)} ${String(ligne.fichiers).padStart(5)} fichiers -> ${String(ligne.cles).padStart(5)} clés · ${String(ligne.conflits).padStart(3)} conflits · non-régression ${ligne.nonRegression} % (2026 : ${ligne.nonRegression2026 ?? "-"} %) · ${ligne.sansTexte} jours sans texte ${COUVERTURE.du.slice(0, 4)}-${COUVERTURE.au.slice(0, 4)}`,
    );
  }
  writeFileSync(join(sortie, "bilan.json"), JSON.stringify({ zone, calendrier, genere: new Date().toISOString(), bilan }, null, 2));
  return bilan;
}

function principal(): void {
  const archive = argument("archive");
  const sortie = argument("sortie");
  if (!archive || !sortie) {
    console.error('Usage : node dist/outils/convertir-aelf.js --archive "<dossier>" --sortie "<dossier>" [--zone toutes|france|afrique...]');
    process.exit(1);
  }
  const demande = argument("zone", "toutes")!;
  const du = argument("du", "0000-00-00")!;
  const au = argument("au", "9999-99-99")!;
  const ressources = (argument("ressources")?.split(",") ?? [...RESSOURCES]) as Ressource[];
  const zones = demande === "toutes" ? zonesDeLArchive(archive) : demande.split(",");
  if (zones.length === 0) {
    console.error(`Aucune zone trouvée dans ${archive}`);
    process.exit(1);
  }

  const bilan: Record<string, unknown>[] = [];
  for (const zone of zones) {
    const calendrier = argument("calendrier") ?? CALENDRIER_DE_ZONE[zone] ?? "universal";
    // Une zone par dossier : {sortie}/{zone}/{ressource}/{clé}.json
    bilan.push(...convertirZone(archive, join(sortie, zone), zone, calendrier, ressources, du, au));
  }
  writeFileSync(join(sortie, "bilan.json"), JSON.stringify({ zones, genere: new Date().toISOString(), bilan }, null, 2));
}

if (process.argv[1] && /convertir-aelf\.(js|ts)$/.test(process.argv[1])) principal();
