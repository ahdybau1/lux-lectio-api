/**
 * Lecture des contenus importés (Bible, magistère, documents pontificaux, saints).
 * Structure produite par outils/importer-contenus :
 *   bible/aelf/index.json, bible/aelf/{livre}/{chapitre}.json
 *   magistere/{catechisme|compendium|droit-canonique}.json
 *   magistere/vatican-ii/index.json, magistere/vatican-ii/{id}.json
 *   magistere/papes/{pape}/index.json, magistere/papes/{pape}/{document}.json
 *   saints/saints.json
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { existsSync, readFileSync } from "node:fs";
import { join, normalize } from "node:path";

export interface LecteurContenus {
  lire<T = unknown>(chemin: string): T | null;
  /** Fichier binaire (images). */
  binaire?(chemin: string): Buffer | null;
}

/** Lit les fichiers JSON d'un dossier, avec un cache. Refuse tout chemin qui sortirait du dossier. */
export class ContenusDossier implements LecteurContenus {
  private cache = new Map<string, unknown>();
  constructor(private racine: string) {}
  lire<T = unknown>(chemin: string): T | null {
    const propre = normalize(chemin).replace(/^(\.\.[/\\])+/, "");
    if (propre.includes("..")) return null;
    if (this.cache.has(propre)) return this.cache.get(propre) as T;
    const p = join(this.racine, propre);
    if (!existsSync(p)) return null;
    const v = JSON.parse(readFileSync(p, "utf8")) as T;
    if (this.cache.size > 500) this.cache.clear();
    this.cache.set(propre, v);
    return v;
  }
  binaire(chemin: string): Buffer | null {
    const propre = normalize(chemin).replace(/^(\.\.[/\\])+/, "");
    if (propre.includes("..")) return null;
    const p = join(this.racine, propre);
    return existsSync(p) ? readFileSync(p) : null;
  }
}

/** Contenus en mémoire (tests). */
export class ContenusMemoire implements LecteurContenus {
  constructor(private fichiers: Record<string, unknown>) {}
  lire<T = unknown>(chemin: string): T | null {
    return (this.fichiers[chemin] as T) ?? null;
  }
}
