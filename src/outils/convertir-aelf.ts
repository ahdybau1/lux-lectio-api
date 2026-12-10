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
import { clesDuJour, choisirCle, type TypeTexte } from "../cles.js";

export const RESSOURCES = ["messes", "lectures", "laudes", "tierce", "sexte", "none", "vepres", "complies"] as const;
export type Ressource = (typeof RESSOURCES)[number];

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
}

interface Observation {
  date: string;
  principale: string;
  temporal: string;
  /** Vrai quand la célébration du jour est une mémoire ou une commémoraison (lectures souvent de la férie). */
  memoire: boolean;
  empreinte: string;
}

export interface TexteConverti {
  cle: string;
  ressource: Ressource;
  empreinte: string;
  /** Dates AELF d'où vient ce texte (traçabilité). */
  dates: string[];
  contenu: unknown;
}

export interface Conflit {
  cle: string;
  retenue: string;
  versions: { empreinte: string; dates: string[] }[];
}

export interface Rapport {
  ressource: Ressource;
  zone: string;
  calendrier: string;
  fichiers: number;
  cles: number;
  memoiresSuivantLaFerie: string[];
  conflits: Conflit[];
  nonRegression: { total: number; identiques: number; taux: number; differences: { date: string; cle: string | null }[] };
  erreurs: { date: string; message: string }[];
}

/** Cœur du convertisseur, sans accès disque (testable). */
export function convertir(
  entrees: EntreeDatee[],
  ressource: Ressource,
  calendrier: string,
  zone = "france",
): { textes: TexteConverti[]; rapport: Rapport } {
  const type = typeDeRessource(ressource);
  const contenus = new Map<string, unknown>(); // empreinte -> contenu
  const obs: Observation[] = [];
  const erreurs: Rapport["erreurs"] = [];

  for (const e of entrees) {
    try {
      const jour = liturgicalDay(e.date, calendrier);
      const cles = clesDuJour(jour, type);
      const h = empreinte(e.contenu);
      if (!contenus.has(h)) contenus.set(h, e.contenu);
      const rang = jour.celebration.rank;
      obs.push({
        date: e.date,
        principale: cles.principale,
        temporal: cles.temporal,
        memoire: cles.principale !== cles.temporal && (rang === "obligatory_memorial" || rang === "optional_memorial" || rang === "commemoration"),
        empreinte: h,
      });
    } catch (err) {
      erreurs.push({ date: e.date, message: (err as Error).message });
    }
  }

  // 1. Empreintes vues sous chaque clé du temporal (jours sans mémoire).
  const parTemporal = new Map<string, Set<string>>();
  for (const o of obs) {
    if (o.principale !== o.temporal) continue;
    const s = parTemporal.get(o.temporal) ?? new Set<string>();
    s.add(o.empreinte);
    parTemporal.set(o.temporal, s);
  }

  // 2. Les mémoires : lectures propres ou reprise de la férie ?
  const versionsMemoire = new Map<string, Set<string>>();
  for (const o of obs) {
    if (!o.memoire) continue;
    const s = versionsMemoire.get(o.principale) ?? new Set<string>();
    s.add(o.empreinte);
    versionsMemoire.set(o.principale, s);
  }
  const suitLaFerie = new Set<string>();
  for (const o of obs) {
    if (!o.memoire) continue;
    const variable = (versionsMemoire.get(o.principale)?.size ?? 0) > 1;
    const egaleFerie = parTemporal.get(o.temporal)?.has(o.empreinte) ?? false;
    if (variable || egaleFerie) suitLaFerie.add(o.principale);
  }

  // 3. Regroupement final par clé.
  const groupes = new Map<string, Map<string, string[]>>(); // clé -> empreinte -> dates
  const cleRetenue = (o: Observation) => (o.memoire && suitLaFerie.has(o.principale) ? o.temporal : o.principale);
  for (const o of obs) {
    const cle = cleRetenue(o);
    const g = groupes.get(cle) ?? new Map<string, string[]>();
    const d = g.get(o.empreinte) ?? [];
    d.push(o.date);
    g.set(o.empreinte, d);
    groupes.set(cle, g);
  }

  const textes: TexteConverti[] = [];
  const conflits: Conflit[] = [];
  const choisie = new Map<string, string>();
  for (const [cle, g] of groupes) {
    // La version la plus récente l'emporte (corrections de l'AELF).
    const versions = [...g.entries()].map(([h, dates]) => ({ empreinte: h, dates: dates.sort() }));
    versions.sort((a, b) => (a.dates.at(-1)! < b.dates.at(-1)! ? 1 : -1));
    const retenue = versions[0]!;
    choisie.set(cle, retenue.empreinte);
    if (versions.length > 1) conflits.push({ cle, retenue: retenue.empreinte, versions });
    textes.push({
      cle,
      ressource,
      empreinte: retenue.empreinte,
      dates: versions.flatMap((v) => v.dates).sort(),
      contenu: contenus.get(retenue.empreinte),
    });
  }

  // 4. Non-régression : chaque date, recalculée par la même règle que l'API, redonne-t-elle le texte AELF ?
  const differences: Rapport["nonRegression"]["differences"] = [];
  let identiques = 0;
  for (const o of obs) {
    const cle = choisirCle(o, (c) => choisie.has(c));
    if (cle !== null && choisie.get(cle) === o.empreinte) identiques++;
    else differences.push({ date: o.date, cle });
  }

  textes.sort((a, b) => a.cle.localeCompare(b.cle));
  conflits.sort((a, b) => a.cle.localeCompare(b.cle));
  return {
    textes,
    rapport: {
      ressource,
      zone,
      calendrier,
      fichiers: entrees.length,
      cles: textes.length,
      memoiresSuivantLaFerie: [...suitLaFerie].sort(),
      conflits,
      nonRegression: {
        total: obs.length,
        identiques,
        taux: obs.length ? Math.round((identiques / obs.length) * 10000) / 100 : 0,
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

function principal(): void {
  const archive = argument("archive");
  const sortie = argument("sortie");
  if (!archive || !sortie) {
    console.error('Usage : node dist/outils/convertir-aelf.js --archive "<dossier>" --sortie "<dossier>" [--zone france] [--calendrier fr]');
    process.exit(1);
  }
  const zone = argument("zone", "france")!;
  const calendrier = argument("calendrier", "fr")!;
  const du = argument("du", "0000-00-00")!;
  const au = argument("au", "9999-99-99")!;
  const ressources = (argument("ressources")?.split(",") ?? [...RESSOURCES]) as Ressource[];

  const bilan: Record<string, unknown>[] = [];
  for (const ressource of ressources) {
    const dossier = join(archive, zone, ressource);
    if (!existsSync(dossier)) {
      console.warn(`Absent : ${dossier}`);
      continue;
    }
    const entrees: EntreeDatee[] = [];
    for (const nom of readdirSync(dossier).sort()) {
      const m = /^(\d{4}-\d{2}-\d{2})\.json$/.exec(nom);
      if (!m || m[1]! < du || m[1]! > au) continue;
      try {
        const fichier = JSON.parse(readFileSync(join(dossier, nom), "utf8")) as Record<string, unknown>;
        entrees.push({ date: m[1]!, contenu: contenuDe(fichier) });
      } catch {
        console.warn(`Illisible : ${nom}`);
      }
    }

    const { textes, rapport } = convertir(entrees, ressource, calendrier, zone);
    const dossierSortie = join(sortie, ressource);
    mkdirSync(dossierSortie, { recursive: true });
    for (const t of textes) {
      writeFileSync(join(dossierSortie, `${t.cle}.json`), JSON.stringify({ ...t, source: "AELF", zone }, null, 2));
    }
    writeFileSync(join(sortie, `rapport-${ressource}.json`), JSON.stringify(rapport, null, 2));
    const ligne = {
      ressource,
      fichiers: rapport.fichiers,
      cles: rapport.cles,
      conflits: rapport.conflits.length,
      nonRegression: `${rapport.nonRegression.taux} %`,
      erreurs: rapport.erreurs.length,
    };
    bilan.push(ligne);
    console.log(`${ressource.padEnd(9)} ${String(ligne.fichiers).padStart(5)} fichiers -> ${String(ligne.cles).padStart(5)} clés · ${ligne.conflits} conflits · non-régression ${ligne.nonRegression}`);
  }
  writeFileSync(join(sortie, "bilan.json"), JSON.stringify({ zone, calendrier, genere: new Date().toISOString(), bilan }, null, 2));
}

if (process.argv[1] && /convertir-aelf\.(js|ts)$/.test(process.argv[1])) principal();
