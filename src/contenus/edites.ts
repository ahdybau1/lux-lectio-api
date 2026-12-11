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
    private contenus: LecteurContenus | undefined,
    private surcharges: Surcharges | undefined,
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
