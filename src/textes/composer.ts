/**
 * Composition d'un texte du jour.
 *
 * Une mémoire n'a souvent que quelques parties propres (oraison, antiennes, une lecture) :
 * elle est alors stockée en « superposition » sur la férie, et l'on assemble les deux.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

/** Ressources AELF. */
export const RESSOURCES = ["messes", "lectures", "laudes", "tierce", "sexte", "none", "vepres", "complies"] as const;
export type Ressource = (typeof RESSOURCES)[number];

export interface TexteStocke {
  cle: string;
  ressource: Ressource;
  source: string;
  zone?: string;
  /** Dates AELF d'origine : traçabilité, pas utilisées pour le choix. */
  dates?: string[];
  /** Texte complet. Pour une superposition : le texte entier de la dernière célébration connue (repli si la férie manque). */
  contenu?: unknown;
  /** Vrai quand seules les parties propres sont stockées : elles se posent sur la férie. */
  superposition?: boolean;
  champs?: Record<string, unknown>;
}

type Objet = Record<string, unknown>;
const estObjet = (v: unknown): v is Objet => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Découpe un texte en parties comparables.
 * Messe à formulaire unique : une partie par lecture (« lecture_1#1 », « psaume#1 », « evangile#1 »).
 * Office : une partie par élément (antienne_1, psaume_1, hymne, oraison...).
 */
export function champsDe(ressource: Ressource, contenu: unknown): Map<string, unknown> {
  const champs = new Map<string, unknown>();
  if (!estObjet(contenu)) {
    champs.set("*", contenu);
    return champs;
  }
  if (ressource === "messes") {
    const messes = contenu.messes;
    if (Array.isArray(messes) && messes.length === 1 && estObjet(messes[0]) && Array.isArray(messes[0].lectures)) {
      const vus = new Map<string, number>();
      for (const l of messes[0].lectures as Objet[]) {
        const type = String(l.type ?? "lecture");
        const n = (vus.get(type) ?? 0) + 1;
        vus.set(type, n);
        champs.set(`${type}#${n}`, l);
      }
      return champs;
    }
    champs.set("*", contenu);
    return champs;
  }
  const office = contenu[ressource];
  if (estObjet(office)) {
    for (const [k, v] of Object.entries(office)) champs.set(k, v);
    return champs;
  }
  champs.set("*", contenu);
  return champs;
}

/** Pose des parties propres sur un texte de base (la férie). */
export function fusionner(ressource: Ressource, base: unknown, propres: Record<string, unknown>): unknown {
  if ("*" in propres) return propres["*"];
  const copie = structuredClone(base) as Objet;
  if (ressource === "messes") {
    const messe = (copie.messes as Objet[] | undefined)?.[0];
    const lectures = (messe?.lectures as Objet[] | undefined) ?? [];
    const vus = new Map<string, number>();
    const index = new Map<string, number>();
    lectures.forEach((l, i) => {
      const type = String(l.type ?? "lecture");
      const n = (vus.get(type) ?? 0) + 1;
      vus.set(type, n);
      index.set(`${type}#${n}`, i);
    });
    for (const [champ, valeur] of Object.entries(propres)) {
      const i = index.get(champ);
      if (i === undefined) lectures.push(valeur as Objet);
      else lectures[i] = valeur as Objet;
    }
    return copie;
  }
  const office = copie[ressource];
  if (estObjet(office)) Object.assign(office, propres);
  return copie;
}

export interface TexteCompose {
  cle: string;
  /** Clé de la férie utilisée sous une superposition. */
  base?: string;
  contenu: unknown;
}

/**
 * Le texte du jour : la célébration retenue si elle a un texte, sinon la férie ;
 * une mémoire en superposition est assemblée avec la férie.
 */
export function composerTexte(
  lire: (cle: string) => TexteStocke | null,
  cles: { principale: string; temporal: string },
): TexteCompose | null {
  const propre = lire(cles.principale);
  if (propre && !propre.superposition) return { cle: propre.cle, contenu: propre.contenu };
  const ferie = cles.principale === cles.temporal ? null : lire(cles.temporal);
  if (propre?.superposition) {
    if (ferie?.contenu !== undefined) {
      return { cle: propre.cle, base: ferie.cle, contenu: fusionner(propre.ressource, ferie.contenu, propre.champs ?? {}) };
    }
    return propre.contenu !== undefined ? { cle: propre.cle, contenu: propre.contenu } : null;
  }
  if (ferie?.contenu !== undefined) return { cle: ferie.cle, contenu: ferie.contenu };
  return null;
}
