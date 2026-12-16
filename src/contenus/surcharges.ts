/**
 * Modifications faites dans la console sur les contenus (saints, prières, citations, papes).
 * Rangées à part des données collectées : {dossier}/contenus/{type}/{id}.json.
 *   - donnees : champs qui remplacent ceux de la donnée collectée (ou fiche entière si ajoutée)
 *   - supprime : la donnée est retirée de l'API (on peut la rétablir)
 * Chaque action est inscrite dans {dossier}/journal.jsonl.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const TYPES_EDITABLES = ["saints", "prieres", "citations", "papes", "documents", "bible", "conciles", "annexes"] as const;
export type TypeEditable = (typeof TYPES_EDITABLES)[number];

export interface Surcharge {
  id: string;
  type: TypeEditable;
  donnees: Record<string, unknown>;
  supprime?: boolean;
  modifie: string;
  auteur: string;
}

export type Origine = "collecte" | "modifie" | "ajoute";

const ID = /^[\w-]{1,120}$/;

export class Surcharges {
  /** Augmente à chaque écriture : sert à invalider les caches de fusion. */
  version = 0;
  private cache = new Map<TypeEditable, Map<string, Surcharge>>();

  constructor(readonly dossier: string) {}

  private rep(type: TypeEditable) {
    return join(this.dossier, "contenus", type);
  }

  /** Toutes les surcharges d'un type (lues une fois, puis gardées en mémoire). */
  tout(type: TypeEditable): Map<string, Surcharge> {
    let m = this.cache.get(type);
    if (m) return m;
    m = new Map();
    const r = this.rep(type);
    if (existsSync(r)) {
      for (const f of readdirSync(r)) {
        if (!f.endsWith(".json")) continue;
        const s = JSON.parse(readFileSync(join(r, f), "utf8")) as Surcharge;
        m.set(s.id, s);
      }
    }
    this.cache.set(type, m);
    return m;
  }

  lire(type: TypeEditable, id: string): Surcharge | null {
    return this.tout(type).get(id) ?? null;
  }

  enregistrer(type: TypeEditable, id: string, donnees: Record<string, unknown>, auteur: string): Surcharge {
    if (!ID.test(id)) throw new Error("identifiant invalide");
    const s: Surcharge = { id, type, donnees, modifie: new Date().toISOString(), auteur };
    this.ecrire(s);
    this.journal({ action: "contenu:enregistrer", type, id, auteur });
    return s;
  }

  supprimer(type: TypeEditable, id: string, auteur: string, existeDansLaBase: boolean): void {
    if (!ID.test(id)) throw new Error("identifiant invalide");
    if (existeDansLaBase) {
      const avant = this.lire(type, id);
      this.ecrire({ id, type, donnees: avant?.donnees ?? {}, supprime: true, modifie: new Date().toISOString(), auteur });
    } else {
      this.retirer(type, id);
    }
    this.journal({ action: "contenu:supprimer", type, id, auteur });
  }

  /** Retire la surcharge : la donnée collectée revient telle quelle. */
  retablir(type: TypeEditable, id: string, auteur: string): boolean {
    if (!ID.test(id)) throw new Error("identifiant invalide");
    const ok = this.retirer(type, id);
    if (ok) this.journal({ action: "contenu:retablir", type, id, auteur });
    return ok;
  }

  /**
   * Fusionne une liste collectée avec les surcharges : ajouts, champs modifiés, suppressions.
   * Avec `avecSupprimes`, les données supprimées restent dans la liste (marquées), pour la console.
   */
  fusionner<T extends Record<string, unknown>>(type: TypeEditable, base: T[], cle: (t: T) => string, avecSupprimes = false): (T & { origine: Origine; supprime?: boolean })[] {
    const surch = this.tout(type);
    const vus = new Set<string>();
    const res: (T & { origine: Origine; supprime?: boolean })[] = [];
    for (const b of base) {
      const id = cle(b);
      vus.add(id);
      const s = surch.get(id);
      if (!s) res.push({ ...b, origine: "collecte" });
      else if (s.supprime) {
        if (avecSupprimes) res.push({ ...b, ...s.donnees, origine: "modifie", supprime: true });
      } else res.push({ ...b, ...s.donnees, origine: "modifie" });
    }
    for (const [id, s] of surch) {
      if (vus.has(id) || (s.supprime && !avecSupprimes)) continue;
      res.push({ ...(s.donnees as T), id, origine: "ajoute", ...(s.supprime ? { supprime: true } : {}) });
    }
    return res;
  }

  historique(limite = 200): Record<string, unknown>[] {
    const p = join(this.dossier, "journal.jsonl");
    if (!existsSync(p)) return [];
    return readFileSync(p, "utf8").split("\n").filter(Boolean).slice(-limite).reverse().map((l) => JSON.parse(l) as Record<string, unknown>);
  }

  private ecrire(s: Surcharge) {
    const r = this.rep(s.type);
    mkdirSync(r, { recursive: true });
    writeFileSync(join(r, `${s.id}.json`), JSON.stringify(s, null, 2));
    this.tout(s.type).set(s.id, s);
    this.version++;
  }

  private retirer(type: TypeEditable, id: string): boolean {
    const p = join(this.rep(type), `${id}.json`);
    if (!existsSync(p)) return false;
    rmSync(p);
    this.tout(type).delete(id);
    this.version++;
    return true;
  }

  private journal(e: Record<string, unknown>) {
    mkdirSync(this.dossier, { recursive: true });
    appendFileSync(join(this.dossier, "journal.jsonl"), JSON.stringify({ date: new Date().toISOString(), ...e }) + "\n");
  }
}

/** Texte saisi dans la console (paragraphes séparés par une ligne vide) → liste de paragraphes. */
export function paragraphes(t: unknown): string[] {
  if (Array.isArray(t)) return t.map(String).filter((x) => x.trim());
  if (typeof t !== "string") return [];
  return t.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
}
