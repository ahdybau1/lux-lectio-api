/**
 * Contenus servis par l'API : données collectées + modifications faites dans la console.
 * Un seul endroit pour la fusion, utilisé par les routes publiques et par la console.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import type { LecteurContenus } from "./depot.js";
import { type Origine, paragraphes, type Surcharges } from "./surcharges.js";
import { PRIERES } from "../donnees/prieres.js";
import { PAPES } from "../donnees/papes.js";

export interface Saint {
  id: string;
  nom: string;
  description: string | null;
  statut?: string;
  naissance: string | number | null;
  mort: string | number | null;
  fetes: string[];
  image?: { local?: string; miniature?: string; original?: string; auteur?: string; licence?: string; page?: string };
  biographie?: boolean;
  ecrits?: number;
  liens: Record<string, string>;
  origine?: Origine;
  supprime?: boolean;
  [k: string]: unknown;
}

export interface Priere {
  id: string;
  titre: string;
  categorie: string;
  francais?: string[];
  latin?: string[];
  reference?: string;
  source?: string;
  url?: string;
  droits?: string;
  aRelire?: boolean;
  origine?: Origine;
  supprime?: boolean;
  [k: string]: unknown;
}

export interface Citation {
  id: string;
  auteur: string;
  auteurNom: string;
  type: string;
  texte: string;
  reference: string;
  oeuvre?: string;
  source: string;
  licence: string;
  origine?: Origine;
  supprime?: boolean;
  [k: string]: unknown;
}

const LICENCE_PROPRE = "© Ahoufack Dylanne Baudouin — Lux Lectio";

/** Une fiche saisie dans la console devient une fiche complète. */
function normaliserSaint(s: Saint): Saint {
  const fetes = Array.isArray(s.fetes) ? s.fetes : typeof s.fetes === "string" ? String(s.fetes).split(/[,\s]+/).filter((f) => /^\d{2}-\d{2}$/.test(f)) : [];
  const image =
    typeof s.imageUrl === "string" && s.imageUrl
      ? { miniature: s.imageUrl, original: s.imageUrl, auteur: (s.imageAuteur as string) || undefined, licence: (s.imageLicence as string) || undefined, page: (s.imageSource as string) || undefined }
      : s.image;
  return {
    ...s,
    nom: s.nom ?? "",
    description: s.description ?? null,
    naissance: s.naissance || null,
    mort: s.mort || null,
    fetes,
    image,
    biographie: typeof s.biographieTexte === "string" && s.biographieTexte.trim() ? true : !!s.biographie,
    liens: s.liens ?? {},
  };
}

export class ContenusEdites {
  private cacheSaints: { v: number; base: unknown; r: { source: string; note?: string; saints: Saint[]; parDate: Record<string, string[]> } } | null = null;

  constructor(
    readonly contenus: LecteurContenus | undefined,
    readonly surcharges: Surcharges | undefined,
  ) {}

  // --- Saints -----------------------------------------------------------------
  saintsCollectes() {
    return this.contenus?.lire<{ source: string; note?: string; saints: Saint[]; parDate: Record<string, string[]> }>("saints/saints.json") ?? null;
  }

  /** Saints fusionnés ; parDate recalculé quand des fiches ont été modifiées. */
  saints(avecSupprimes = false) {
    const base = this.saintsCollectes();
    if (!this.surcharges) return base;
    const v = this.surcharges.version;
    if (!avecSupprimes && this.cacheSaints && this.cacheSaints.v === v && this.cacheSaints.base === base) return this.cacheSaints.r;
    const liste = this.surcharges.fusionner<Saint>("saints", base?.saints ?? [], (s) => s.id, avecSupprimes).map(normaliserSaint);
    const touche = this.surcharges.tout("saints").size > 0;
    let parDate = base?.parDate ?? {};
    if (touche) {
      parDate = {};
      for (const s of liste) if (!s.supprime) for (const f of s.fetes) (parDate[f] ??= []).push(s.id);
    }
    const r = { source: base?.source ?? "Lux Lectio", note: base?.note, saints: liste, parDate };
    if (!avecSupprimes) this.cacheSaints = { v, base, r };
    return r;
  }

  /** Biographie : celle écrite dans la console d'abord, sinon celle collectée. */
  biographieSaint(s: Saint): unknown {
    if (typeof s.biographieTexte === "string" && s.biographieTexte.trim()) {
      const elements = paragraphes(s.biographieTexte).map((texte) => (/^#{1,3}\s/.test(texte) ? { type: "titre", niveau: 2, texte: texte.replace(/^#+\s*/, "") } : { type: "paragraphe", texte }));
      const resume = elements.find((e) => e.type === "paragraphe")?.texte ?? "";
      return { titre: s.nom, url: null, licence: LICENCE_PROPRE, resume, elements };
    }
    return /^[\w-]{1,120}$/.test(s.id) ? (this.contenus?.lire(`saints/biographies/${s.id}.json`) ?? null) : null;
  }

  // --- Prières ----------------------------------------------------------------
  prieresCollectees(): Priere[] {
    const autres = this.contenus?.lire<{ prieres: Priere[] }>("prieres/collectees.json")?.prieres ?? [];
    return [...PRIERES.map((p) => ({ ...p, source: "Lux Lectio" }) as Priere), ...autres];
  }

  prieres(avecSupprimes = false): Priere[] {
    const base = this.prieresCollectees();
    if (!this.surcharges) return base;
    return this.surcharges.fusionner<Priere>("prieres", base, (p) => p.id, avecSupprimes).map((p) => ({
      ...p,
      francais: p.francais !== undefined ? paragraphes(p.francais) : undefined,
      latin: p.latin !== undefined ? paragraphes(p.latin) : undefined,
    }));
  }

  // --- Citations --------------------------------------------------------------
  citationsCollectees(): { source: string; citations: Citation[] } | null {
    return this.contenus?.lire<{ source: string; citations: Citation[] }>("citations/citations.json") ?? null;
  }

  citations(avecSupprimes = false): { source: string; citations: Citation[] } | null {
    const base = this.citationsCollectees();
    if (!this.surcharges) return base;
    const liste = this.surcharges.fusionner<Citation>("citations", base?.citations ?? [], (c) => c.id, avecSupprimes).map((c) => ({
      ...c,
      type: c.type ?? (PAPES.some((p) => p.id === c.auteur) ? "pape" : "saint"),
      source: c.source ?? "",
      licence: c.licence ?? (c.origine === "ajoute" ? LICENCE_PROPRE : ""),
    }));
    if (!base && liste.length === 0) return null;
    return { source: base?.source ?? "Lux Lectio", citations: liste };
  }

  // --- Papes ------------------------------------------------------------------
  fichePape(id: string): (Record<string, unknown> & { origine?: Origine }) | null {
    const base = this.contenus?.lire<Record<string, unknown>>(`papes/${id}.json`) ?? null;
    const s = this.surcharges?.lire("papes", id);
    if (!s || s.supprime) return base;
    const d = { ...s.donnees };
    if (typeof d.biographieTexte === "string" && d.biographieTexte.trim()) {
      const elements = paragraphes(d.biographieTexte).map((texte) => ({ type: "paragraphe", texte }));
      d.biographie = { titre: PAPES.find((p) => p.id === id)?.nom ?? id, url: null, licence: LICENCE_PROPRE, resume: elements[0]?.texte ?? "", elements };
    }
    if (typeof d.imageUrl === "string" && d.imageUrl) d.image = { miniature: d.imageUrl, original: d.imageUrl, auteur: d.imageAuteur, licence: d.imageLicence, page: d.imageSource };
    return { ...(base ?? { id }), ...d, origine: "modifie" };
  }
}

// --- Bible et histoire des conciles ----------------------------------------------------

export interface Verset {
  n: string;
  texte: string;
}

/** « 12 Texte du verset » par ligne → versets (une ligne sans numéro prolonge le verset précédent). */
export function versetsDepuisTexte(texte: string): Verset[] {
  const res: Verset[] = [];
  for (const ligne of texte.split(/\r?\n/)) {
    const l = ligne.trim();
    if (!l) continue;
    const m = /^(\d{1,3}[a-z]?)\s+(.+)$/i.exec(l);
    if (m) res.push({ n: m[1]!, texte: m[2]! });
    else if (res.length) res[res.length - 1]!.texte += ` ${l}`;
    else res.push({ n: "1", texte: l });
  }
  return res;
}

export const texteDepuisVersets = (v: Verset[]) => v.map((x) => `${x.n} ${x.texte}`).join("\n");
export const idChapitre = (livre: string, chapitre: string) => `${livre}--${chapitre}`;

/** Texte saisi (paragraphes, « # Titre ») → éléments. */
export function elementsDepuisTexte(texte: string) {
  return paragraphes(texte).map((t) => (/^#{1,3}\s/.test(t) ? { type: "titre", niveau: 2, texte: t.replace(/^#+\s*/, "") } : { type: "paragraphe", texte: t }));
}

declare module "./edites.js" {
  interface ContenusEdites {
    chapitreBible(livre: string, chapitre: string): { livre: string; nomLivre?: string; chapitre: string; versets: Verset[]; modifie?: boolean } | null;
    chapitresModifies(): string[];
    histoireConcile(id: string, collectee: unknown): unknown;
  }
}

ContenusEdites.prototype.chapitreBible = function (this: ContenusEdites, livre: string, chapitre: string) {
  if (!/^\w{1,5}$/.test(livre) || !/^\w{1,4}$/.test(chapitre)) return null;
  const lecteur = (this as unknown as { contenus?: LecteurContenus }).contenus;
  const base = lecteur?.lire<{ livre: string; nomLivre?: string; chapitre: string; versets: Verset[] }>(`bible/aelf/${livre}/${chapitre}.json`) ?? null;
  const s = (this as unknown as { surcharges?: Surcharges }).surcharges?.lire("bible", idChapitre(livre, chapitre));
  if (!s || s.supprime || typeof s.donnees.texte !== "string") return base;
  return { ...(base ?? { livre, chapitre }), versets: versetsDepuisTexte(s.donnees.texte), modifie: true };
};

ContenusEdites.prototype.chapitresModifies = function (this: ContenusEdites) {
  const surch = (this as unknown as { surcharges?: Surcharges }).surcharges;
  return surch ? [...surch.tout("bible").keys()] : [];
};

ContenusEdites.prototype.histoireConcile = function (this: ContenusEdites, id: string, collectee: unknown) {
  const s = (this as unknown as { surcharges?: Surcharges }).surcharges?.lire("conciles", id);
  const t = s && !s.supprime ? s.donnees.histoireTexte : undefined;
  if (typeof t !== "string" || !t.trim()) return collectee ?? null;
  const elements = elementsDepuisTexte(t);
  return { titre: null, url: null, licence: LICENCE_PROPRE, resume: elements.find((e) => e.type === "paragraphe")?.texte ?? "", elements };
};

// --- Documents du magistère (papes, conciles, Doctrine de la Foi) ---------------------

export interface FicheDocument {
  id: string;
  titre: string;
  genre?: string;
  date?: string;
  langue?: string;
  url?: string;
  origine?: Origine;
  supprime?: boolean;
  [k: string]: unknown;
}

/** Collections de documents : « papes_francois », « conciles_trente », « doctrine ». */
export function cheminsCollection(collection: string): { index: string; cleIndex: "documents" | "liste" | "oeuvres"; doc: (id: string) => string } | null {
  let m: RegExpExecArray | null;
  if ((m = /^ecrits_([\w-]{1,100})$/.exec(collection))) return { index: `ecrits/${m[1]}/index.json`, cleIndex: "oeuvres", doc: (id) => `ecrits/${m![1]}/${id}.json` };
  if ((m = /^papes_([a-z0-9-]+)$/.exec(collection))) return { index: `magistere/papes/${m[1]}/index.json`, cleIndex: "documents", doc: (id) => `magistere/papes/${m![1]}/${id}.json` };
  if ((m = /^conciles_([a-z0-9-]+)$/.exec(collection))) return { index: `conciles/${m[1]}/documents.json`, cleIndex: "liste", doc: (id) => `conciles/${m![1]}/${id}.json` };
  if (collection === "doctrine") return { index: "magistere/doctrine-foi/index.json", cleIndex: "documents", doc: (id) => `magistere/doctrine-foi/${id}.json` };
  return null;
}

export const idSurchargeDocument = (collection: string, doc: string) => `${collection}--${doc}`;

declare module "./edites.js" {
  interface ContenusEdites {
    documentsCollectes(collection: string): FicheDocument[];
    documents(collection: string, avecSupprimes?: boolean): FicheDocument[];
    document(collection: string, id: string): Record<string, unknown> | null;
  }
}

ContenusEdites.prototype.documentsCollectes = function (this: ContenusEdites, collection: string): FicheDocument[] {
  const c = cheminsCollection(collection);
  const lecteur = (this as unknown as { contenus?: LecteurContenus }).contenus;
  if (!c || !lecteur) return [];
  const brut = lecteur.lire<FicheDocument[] | { documents?: FicheDocument[]; oeuvres?: FicheDocument[] }>(c.index);
  let liste = Array.isArray(brut) ? brut : (brut?.documents ?? brut?.oeuvres ?? []);
  if (liste.length === 0 && collection === "conciles_vatican-ii") liste = lecteur.lire<{ documents: FicheDocument[] }>("magistere/vatican-ii/index.json")?.documents ?? [];
  return liste;
};

ContenusEdites.prototype.documents = function (this: ContenusEdites, collection: string, avecSupprimes = false): FicheDocument[] {
  const base = this.documentsCollectes(collection);
  const surch = (this as unknown as { surcharges?: Surcharges }).surcharges;
  if (!surch) return base;
  const prefixe = `${collection}--`;
  // Surcharges de cette collection seulement, ramenées à l'identifiant du document.
  const res: FicheDocument[] = [];
  const parId = new Map<string, { donnees: Record<string, unknown>; supprime?: boolean }>();
  for (const [id, s] of surch.tout("documents")) if (id.startsWith(prefixe)) parId.set(id.slice(prefixe.length), s);
  const vus = new Set<string>();
  for (const d of base) {
    vus.add(d.id);
    const s = parId.get(d.id);
    if (!s) res.push({ ...d, origine: "collecte" });
    else if (s.supprime) {
      if (avecSupprimes) res.push({ ...d, ...champsFiche(s.donnees), origine: "modifie", supprime: true });
    } else res.push({ ...d, ...champsFiche(s.donnees), origine: "modifie" });
  }
  for (const [id, s] of parId) {
    if (vus.has(id) || (s.supprime && !avecSupprimes)) continue;
    res.push({ id, titre: String(s.donnees.titre ?? id), ...champsFiche(s.donnees), origine: "ajoute", ...(s.supprime ? { supprime: true } : {}) });
  }
  return collection.startsWith("ecrits_") ? res : res.sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")));
};

ContenusEdites.prototype.document = function (this: ContenusEdites, collection: string, id: string): Record<string, unknown> | null {
  const c = cheminsCollection(collection);
  if (!c || !/^[\w-]{1,120}$/.test(id)) return null;
  const lecteur = (this as unknown as { contenus?: LecteurContenus }).contenus;
  let base = lecteur?.lire<Record<string, unknown>>(c.doc(id)) ?? null;
  if (!base && collection === "conciles_vatican-ii") base = lecteur?.lire<Record<string, unknown>>(`magistere/vatican-ii/${id}.json`) ?? null;
  const s = (this as unknown as { surcharges?: Surcharges }).surcharges?.lire("documents", idSurchargeDocument(collection, id));
  if (!s) return base;
  if (s.supprime) return null;
  const d = s.donnees;
  const elements = typeof d.texte === "string" && d.texte.trim() ? paragraphes(d.texte).map((t) => (/^#{1,3}\s/.test(t) ? { type: "titre", niveau: 2, texte: t.replace(/^#+\s*/, "") } : /^(\d{1,4})\.\s/.test(t) ? { type: "paragraphe", numero: /^(\d{1,4})\./.exec(t)![1], texte: t.replace(/^\d{1,4}\.\s*/, "") } : { type: "paragraphe", texte: t })) : undefined;
  return {
    ...(base ?? { id, source: String(d.source ?? "Lux Lectio"), droits: String(d.droits ?? "") }),
    ...champsFiche(d),
    ...(elements ? { elements } : {}),
  };
};

function champsFiche(d: Record<string, unknown>): Partial<FicheDocument> {
  const r: Partial<FicheDocument> = {};
  for (const k of ["titre", "genre", "date", "langue", "source", "droits", "url"]) if (typeof d[k] === "string" && (d[k] as string).trim()) (r as Record<string, unknown>)[k] = d[k];
  return r;
}
