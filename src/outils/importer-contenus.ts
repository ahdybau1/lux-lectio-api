/**
 * Import des contenus (version française) : Bible AELF, Catéchisme, Compendium,
 * Code de droit canonique, Concile Vatican II, documents pontificaux, saints.
 *
 * Usage :
 *   node dist/outils/importer-contenus.js --sources "<dossier outputs>" --sortie "<dossier contenus>"
 *
 * Le dossier sources contient AELF-France-prive/bible-json, Lux-Lectio-SaintSiege
 * et Lux-Lectio/public/corpus/saints (collecte du 9 décembre 2026).
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { PAPES } from "../donnees/papes.js";

// ---------------------------------------------------------------------------
// Modèle commun

export type Element =
  | { type: "titre"; niveau: number; texte: string }
  | { type: "paragraphe"; numero?: string; texte: string };

export interface DocumentLu {
  id: string;
  titre: string;
  date?: string;
  genre?: string;
  auteur?: string;
  source: string;
  droits: string;
  elements: Element[];
}

interface Bloc {
  type: string;
  texte: string;
}

const lireJson = <T>(chemin: string): T => JSON.parse(readFileSync(chemin, "utf8")) as T;
const ecrire = (chemin: string, donnees: unknown) => {
  mkdirSync(join(chemin, ".."), { recursive: true });
  writeFileSync(chemin, JSON.stringify(donnees));
};

/** Texte propre : retours à la ligne Windows, espaces multiples. */
export function nettoyer(t: string): string {
  return t
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .trim();
}

/** Blocs de navigation du site du Vatican à ignorer. */
export function estBruit(t: string): boolean {
  const s = t.trim();
  if (s.length <= 2) return true;
  if (/^\[?[A-Z]{2}( ?[-,] ?[A-Z]{2})+\]?$/.test(s.replace(/\n/g, " "))) return true; // barre de langues
  if (/^(AR|BE|DE|EN)\n- /.test(s)) return true;
  if (/^\[(Multimédia|Multimedia|Video|Vidéo|Audio)\]$/i.test(s)) return true;
  if (/Génération du PDF|IntraText|^Aide$|^Index$|^Précédent|^Suivant|^Retour|^Copyright ©/i.test(s)) return true;
  if (/^_{3,}$|^-{3,}$|^\*+$/.test(s)) return true;
  return false;
}

const TITRE_STRUCTURE = /^(PREMI[EÈ]RE|DEUXI[EÈ]ME|TROISI[EÈ]ME|QUATRI[EÈ]ME|CINQUI[EÈ]ME|SIXI[EÈ]ME|SEPTI[EÈ]ME|LIVRE|PARTIE|SECTION|TITRE|CHAPITRE|ARTICLE|Article|Paragraphe|PROLOGUE|INTRODUCTION|CONCLUSION|APPENDICE)\b/;

function niveauDe(t: string): number {
  if (/^(LIVRE|PREMI|DEUXI|TROISI|QUATRI|CINQUI|SIXI|SEPTI).*PARTIE|^.*PARTIE\b/.test(t)) return 1;
  if (/^LIVRE/.test(t)) return 1;
  if (/SECTION|^TITRE/.test(t)) return 2;
  if (/^CHAPITRE/.test(t)) return 3;
  if (/^(ARTICLE|Article)/.test(t)) return 4;
  return 5;
}

/**
 * Assemble des blocs en éléments : titres de structure, paragraphes numérotés.
 * Un paragraphe non numéroté qui suit un paragraphe numéroté lui est rattaché.
 * Les titres répétés en tête de chaque page (fil d'Ariane) ne sont gardés qu'une fois.
 */
export function assembler(blocs: Bloc[], numero: RegExp, options: { rattacher?: boolean } = {}): Element[] {
  const elements: Element[] = [];
  const titresActuels = new Map<number, string>();
  for (const b of blocs) {
    const t = nettoyer(b.texte);
    if (!t || estBruit(t)) continue;
    const ligne = t.replace(/\n/g, " ");
    if (TITRE_STRUCTURE.test(ligne) && ligne.length < 220 && !numero.test(ligne)) {
      const niveau = niveauDe(ligne);
      if (titresActuels.get(niveau) === ligne) continue; // titre répété d'une page à l'autre
      titresActuels.set(niveau, ligne);
      for (const n of [...titresActuels.keys()]) if (n > niveau) titresActuels.delete(n);
      elements.push({ type: "titre", niveau, texte: ligne });
      continue;
    }
    // Les retours à la ligne isolés viennent de la mise en page HTML : on les joint.
    const prose = t.replace(/(?<!\n)\n(?!\n)/g, " ");
    const m = numero.exec(prose);
    if (m) {
      elements.push({ type: "paragraphe", numero: m[1], texte: prose.slice(m[0].length).trim() });
      continue;
    }
    const dernier = elements.at(-1);
    if (options.rattacher && dernier?.type === "paragraphe" && dernier.numero) {
      dernier.texte += "\n\n" + prose;
      continue;
    }
    elements.push({ type: "paragraphe", texte: prose });
  }
  return elements;
}

/**
 * Un numéro n'apparaît qu'une fois : on garde son dernier exemplaire
 * (pages qui se chevauchent ; introduction du Compendium numérotée comme les questions).
 */
function sansDoublons(elements: Element[]): Element[] {
  const dernier = new Map<string, number>();
  elements.forEach((e, i) => {
    if (e.type === "paragraphe" && e.numero) dernier.set(e.numero, i);
  });
  return elements.filter((e, i) => e.type !== "paragraphe" || !e.numero || dernier.get(e.numero) === i);
}

interface IndexSaintSiege {
  droits: string;
  documents: { url: string; titre: string; json?: string }[];
}

function blocsDe(sources: string, cheminJson: string | undefined): Bloc[] {
  if (!cheminJson) return [];
  const p = join(sources, cheminJson);
  if (!existsSync(p)) return [];
  return lireJson<{ blocs: Bloc[] }>(p).blocs ?? [];
}

// ---------------------------------------------------------------------------
// Bible AELF

function importerBible(sources: string, sortie: string) {
  const dossier = join(sources, "AELF-France-prive", "bible-json");
  if (!existsSync(dossier)) return null;
  const index = lireJson<{ books: { book: string; chapters: { chapter: string; file: string }[] }[] }>(join(dossier, "index.json"));
  const livres: { id: string; nom: string; testament: "ancien" | "nouveau"; chapitres: string[] }[] = [];
  let versets = 0;
  let nouveau = false;
  for (const livre of index.books) {
    if (livre.book === "XXX") continue; // section sans livre dans l'index AELF
    if (livre.book === "Mt") nouveau = true;
    let nom = livre.book;
    const chapitres: string[] = [];
    for (const c of livre.chapters) {
      const p = join(dossier, c.file);
      if (!existsSync(p)) continue;
      const brut = lireJson<{ title: string; segments: { kind: string; label: string; text: string }[] }>(p);
      if (chapitres.length === 0) nom = brut.title.replace(/\s+\d+[A-Za-z]?$/, "").replace(/^Psaume$/, "Psaumes");
      const v = brut.segments.filter((s) => s.kind === "verse").map((s) => ({ n: s.label.replace(/^0+(?=\d)/, ""), texte: nettoyer(s.text) }));
      versets += v.length;
      ecrire(join(sortie, "bible", "aelf", livre.book, `${c.chapter}.json`), { livre: livre.book, nomLivre: nom, chapitre: c.chapter, versets: v });
      chapitres.push(c.chapter);
    }
    livres.push({ id: livre.book, nom, testament: nouveau ? "nouveau" : "ancien", chapitres });
  }
  ecrire(join(sortie, "bible", "aelf", "index.json"), { traduction: "AELF", droits: "© AELF, Paris", livres });
  return { livres: livres.length, chapitres: livres.reduce((n, l) => n + l.chapitres.length, 0), versets };
}

/**
 * Garde la plus longue suite 1, 2, 3... (Compendium : l'introduction et l'appendice
 * ont leurs propres « 1. », « 2. » qui ne sont pas des questions).
 */
export function suiteContinue(elements: Element[]): Element[] {
  let meilleur: Set<number> = new Set();
  elements.forEach((e, debut) => {
    if (e.type !== "paragraphe" || e.numero !== "1") return;
    const garde = new Set<number>([debut]);
    let attendu = 2;
    for (let i = debut + 1; i < elements.length; i++) {
      const x = elements[i]!;
      if (x.type === "paragraphe" && x.numero === String(attendu)) {
        garde.add(i);
        attendu++;
      }
    }
    if (garde.size >= meilleur.size) meilleur = garde; // à égalité, la suite la plus tardive (après l'introduction)
  });
  return elements.map((e, i) => (e.type === "paragraphe" && e.numero && !meilleur.has(i) ? { type: "paragraphe", texte: `${e.numero}. ${e.texte}` } : e));
}

// ---------------------------------------------------------------------------
// Catéchisme, Compendium, Code de droit canonique : un seul document numéroté chacun

function importerNumerote(
  sources: string,
  sortie: string,
  dossierSource: string,
  id: string,
  titre: string,
  numero: RegExp,
  suite = false,
): { elements: number; numerotes: number } | null {
  const base = join(sources, "Lux-Lectio-SaintSiege", dossierSource, "fr");
  if (!existsSync(join(base, "index.json"))) return null;
  const index = lireJson<IndexSaintSiege>(join(base, "index.json"));
  const blocs = index.documents.flatMap((d) => blocsDe(sources, d.json));
  const assembles = assembler(blocs, numero, { rattacher: true });
  const elements = suite ? suiteContinue(assembles) : sansDoublons(assembles);
  const doc: DocumentLu = { id, titre, source: "Saint-Siège — vatican.va", droits: index.droits, elements };
  ecrire(join(sortie, "magistere", `${id}.json`), doc);
  return { elements: elements.length, numerotes: elements.filter((e) => e.type === "paragraphe" && e.numero).length };
}

// ---------------------------------------------------------------------------
// Documents à part : Vatican II, documents pontificaux

const GENRES: Record<string, string> = {
  encyclicals: "Encyclique",
  apost_exhortations: "Exhortation apostolique",
  apost_letters: "Lettre apostolique",
  apost_constitutions: "Constitution apostolique",
  motu_proprio: "Motu proprio",
  const: "Constitution",
  decl: "Déclaration",
  decree: "Décret",
};

function dateDepuisChemin(chemin: string): string | undefined {
  const m = /(\d{4})(\d{2})(\d{2})/.exec(basename(chemin));
  return m ? `${m[1]}-${m[2]}-${m[3]}` : undefined;
}

function idDepuisChemin(chemin: string): string {
  const nom = basename(chemin, ".json");
  const m = /\d{8}[-_](.+?)(?:_fr)?$/.exec(nom);
  return (m ? m[1]! : nom).replace(/_/g, "-").toLowerCase();
}

function documentSeparé(sources: string, cheminJson: string, titreIndex: string, droits: string, genre: string, auteur?: string): DocumentLu {
  const elements = assembler(blocsDe(sources, cheminJson), /^(\d{1,4})\.\s+/, { rattacher: false });
  return {
    id: idDepuisChemin(cheminJson),
    titre: titreIndex.replace(/\s*\(\d{1,2} \S+ \d{4}\)\s*$/, "").trim(),
    date: dateDepuisChemin(cheminJson),
    genre,
    auteur,
    source: "Saint-Siège — vatican.va",
    droits,
    elements,
  };
}

function importerVatican2(sources: string, sortie: string) {
  const base = join(sources, "Lux-Lectio-SaintSiege", "concile-vatican-ii", "fr");
  if (!existsSync(join(base, "index.json"))) return null;
  const index = lireJson<IndexSaintSiege>(join(base, "index.json"));
  const liste = [];
  for (const d of index.documents) {
    if (!d.json) continue;
    const type = /vat-ii_(const|decl|decree)_/.exec(d.json)?.[1] ?? "const";
    const doc = documentSeparé(sources, d.json, d.titre, index.droits, GENRES[type] ?? "Document");
    if (doc.elements.length === 0) continue;
    ecrire(join(sortie, "magistere", "vatican-ii", `${doc.id}.json`), doc);
    liste.push({ id: doc.id, titre: doc.titre, genre: doc.genre, date: doc.date });
  }
  liste.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  ecrire(join(sortie, "magistere", "vatican-ii", "index.json"), { titre: "Concile Vatican II", documents: liste });
  return { documents: liste.length };
}

function importerPapes(sources: string, sortie: string, papes: { id: string; nom: string; dossierDocuments: string | null }[]) {
  const base = join(sources, "Lux-Lectio-SaintSiege", "documents-pontificaux");
  if (!existsSync(base)) return null;
  let total = 0;
  for (const pape of papes) {
    if (!pape.dossierDocuments) continue;
    const dossierPape = join(base, pape.dossierDocuments);
    if (!existsSync(dossierPape)) continue;
    const liste = [];
    for (const type of readdirSync(dossierPape)) {
      const idx = join(dossierPape, type, "fr", "index.json");
      if (!existsSync(idx)) continue;
      const index = lireJson<IndexSaintSiege>(idx);
      for (const d of index.documents) {
        if (!d.json || !existsSync(join(sources, d.json))) continue; // seulement l'index de la page, pas le texte
        const doc = documentSeparé(sources, d.json, d.titre, index.droits, GENRES[type] ?? "Document", pape.nom);
        if (doc.elements.length === 0) continue;
        ecrire(join(sortie, "magistere", "papes", pape.id, `${doc.id}.json`), doc);
        liste.push({ id: doc.id, titre: doc.titre, genre: doc.genre, date: doc.date });
      }
    }
    liste.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
    ecrire(join(sortie, "magistere", "papes", pape.id, "index.json"), { pape: pape.id, nom: pape.nom, documents: liste });
    total += liste.length;
  }
  return { documents: total };
}

// ---------------------------------------------------------------------------
// Saints (fiches Wikidata CC0, indexées par date)

const MOIS: Record<string, string> = {
  janvier: "01", février: "02", fevrier: "02", mars: "03", avril: "04", mai: "05", juin: "06",
  juillet: "07", août: "08", aout: "08", septembre: "09", octobre: "10", novembre: "11", décembre: "12", decembre: "12",
};

function importerSaints(sources: string, sortie: string) {
  const dossier = join(sources, "Lux-Lectio", "public", "corpus", "saints");
  if (!existsSync(join(dossier, "saints.json"))) return null;
  type Fiche = {
    id: string;
    names?: Record<string, string>;
    descriptions?: Record<string, string>;
    birthYears?: number[];
    deathYears?: number[];
    feasts?: { names?: Record<string, string> }[];
    links?: Record<string, string>;
  };
  const fiches = lireJson<Fiche[]>(join(dossier, "saints.json"));
  const saints = [];
  const parDate: Record<string, string[]> = {};
  for (const f of fiches) {
    const nom = f.names?.fr ?? f.names?.en ?? f.names?.la;
    if (!nom) continue;
    const fetes: string[] = [];
    for (const fe of f.feasts ?? []) {
      const m = /^(\d{1,2})(?:er)? (\S+)$/.exec(fe.names?.fr ?? "");
      const mois = m && MOIS[m[2]!.toLowerCase()];
      if (m && mois) fetes.push(`${mois}-${m[1]!.padStart(2, "0")}`);
    }
    saints.push({
      id: f.id,
      nom,
      description: f.descriptions?.fr ?? null,
      naissance: f.birthYears?.[0] ?? null,
      mort: f.deathYears?.[0] ?? null,
      fetes,
      liens: f.links ?? {},
    });
    for (const d of fetes) (parDate[d] ??= []).push(f.id);
  }
  saints.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  ecrire(join(sortie, "saints", "saints.json"), {
    source: "Wikidata (CC0), sélection du 9 décembre 2026",
    note: "Fêtes documentaires : le calendrier liturgique du jour vient du moteur, pas de ces fiches.",
    saints,
    parDate,
  });
  return { saints: saints.length, dates: Object.keys(parDate).length };
}

// ---------------------------------------------------------------------------

function argument(nom: string): string | undefined {
  const i = process.argv.indexOf(`--${nom}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

export function importer(sources: string, sortie: string, papes: { id: string; nom: string; dossierDocuments: string | null }[]) {
  // Après une collecte (outils/collecte), les documents des papes et les saints collectés sont plus complets :
  // l'import ne les remplace pas.
  const collecte = existsSync(join(sortie, "bilan-collecte.json"));
  const bilan = {
    bible: importerBible(sources, sortie),
    catechisme: importerNumerote(sources, sortie, "catechisme-eglise-catholique", "catechisme", "Catéchisme de l'Église catholique", /^(\d{1,4})\s+(?=\S)/),
    compendium: importerNumerote(sources, sortie, "compendium-catechisme", "compendium", "Compendium du Catéchisme de l'Église catholique", /^(\d{1,3})\.\s+/, true),
    droitCanonique: importerNumerote(sources, sortie, "code-droit-canonique-1983", "droit-canonique", "Code de droit canonique (1983)", /^Can\.\s*(\d{1,4})\s*[-–—]\s*/),
    vaticanII: importerVatican2(sources, sortie),
    papes: collecte ? "gardés (collecte plus complète)" : importerPapes(sources, sortie, papes),
    saints: collecte ? "gardés (collecte plus complète)" : importerSaints(sources, sortie),
  };
  ecrire(join(sortie, "bilan.json"), { genere: new Date().toISOString(), ...bilan });
  return bilan;
}

if (process.argv[1] && /importer-contenus\.(js|ts)$/.test(process.argv[1])) {
  const sources = argument("sources");
  const sortie = argument("sortie");
  if (!sources || !sortie) {
    console.error('Usage : node dist/outils/importer-contenus.js --sources "<dossier outputs>" --sortie "<dossier contenus>"');
    process.exit(1);
  }
  const bilan = importer(sources, sortie, PAPES);
  for (const [k, v] of Object.entries(bilan)) console.log(`${k.padEnd(15)} ${v ? JSON.stringify(v) : "source absente"}`);
}
