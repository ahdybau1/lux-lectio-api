/**
 * Corrections faites dans la console d'administration.
 * Rangées à part des textes convertis : {dossier}/{zone}/{ressource}/{clé}.json.
 * Une correction validée remplace le texte AELF ; un brouillon ne change rien à ce que l'API sert.
 * Chaque action est inscrite dans {dossier}/journal.jsonl.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Ressource, TexteStocke } from "./composer.js";
import type { DepotTextes } from "./depot.js";

/** brouillon : sans effet ; valide : remplace le texte AELF ; masque : le texte n'est plus servi. */
export type StatutCorrection = "brouillon" | "valide" | "masque";

export interface Correction extends TexteStocke {
  statut: StatutCorrection;
  origine: "edition" | "conflit";
  modifie: string;
  auteur: string;
  note?: string;
  /** Empreinte de la version AELF choisie, pour un conflit résolu par « garder la version ». */
  versionChoisie?: string;
}

const SUR = /^[\w-]{1,160}$/;

export class Corrections {
  constructor(readonly dossier: string) {}

  private chemin(zone: string, ressource: string, cle: string) {
    if (!SUR.test(zone) || !SUR.test(ressource) || !SUR.test(cle)) throw new Error("identifiant invalide");
    return join(this.dossier, zone, ressource, `${cle}.json`);
  }

  lire(zone: string, ressource: string, cle: string): Correction | null {
    const p = this.chemin(zone, ressource, cle);
    return existsSync(p) ? (JSON.parse(readFileSync(p, "utf8")) as Correction) : null;
  }

  enregistrer(zone: string, c: Correction): void {
    const p = this.chemin(zone, c.ressource, c.cle);
    mkdirSync(join(p, ".."), { recursive: true });
    writeFileSync(p, JSON.stringify(c, null, 2));
    this.journal({ action: c.statut === "valide" ? "valider" : c.statut === "masque" ? "masquer" : "brouillon", zone, ressource: c.ressource, cle: c.cle, auteur: c.auteur, origine: c.origine });
  }

  supprimer(zone: string, ressource: string, cle: string, auteur: string): boolean {
    const p = this.chemin(zone, ressource, cle);
    if (!existsSync(p)) return false;
    rmSync(p);
    this.journal({ action: "annuler", zone, ressource, cle, auteur });
    return true;
  }

  /** Toutes les corrections d'une zone (ou de toutes les zones). */
  liste(zone?: string): (Correction & { zoneCorrigee: string })[] {
    if (!existsSync(this.dossier)) return [];
    const res: (Correction & { zoneCorrigee: string })[] = [];
    for (const z of readdirSync(this.dossier, { withFileTypes: true })) {
      if (!z.isDirectory() || (zone && z.name !== zone)) continue;
      for (const r of readdirSync(join(this.dossier, z.name), { withFileTypes: true })) {
        if (!r.isDirectory()) continue;
        for (const f of readdirSync(join(this.dossier, z.name, r.name))) {
          if (!f.endsWith(".json")) continue;
          res.push({ ...(JSON.parse(readFileSync(join(this.dossier, z.name, r.name, f), "utf8")) as Correction), zoneCorrigee: z.name });
        }
      }
    }
    return res;
  }

  historique(limite = 100): Record<string, unknown>[] {
    const p = join(this.dossier, "journal.jsonl");
    if (!existsSync(p)) return [];
    return readFileSync(p, "utf8")
      .split("\n")
      .filter(Boolean)
      .slice(-limite)
      .reverse()
      .map((l) => JSON.parse(l) as Record<string, unknown>);
  }

  private journal(e: Record<string, unknown>) {
    mkdirSync(this.dossier, { recursive: true });
    appendFileSync(join(this.dossier, "journal.jsonl"), JSON.stringify({ date: new Date().toISOString(), ...e }) + "\n");
  }
}

/** Dépôt d'une zone avec ses corrections validées par-dessus les textes convertis. */
export class DepotCorrige implements DepotTextes {
  constructor(
    private base: DepotTextes | undefined,
    private corrections: Corrections,
    private zone: string,
  ) {}
  private valide(ressource: Ressource, cle: string): Correction | null {
    const c = this.corrections.lire(this.zone, ressource, cle);
    return c?.statut === "valide" ? c : null;
  }
  private masque(ressource: Ressource, cle: string): boolean {
    return this.corrections.lire(this.zone, ressource, cle)?.statut === "masque";
  }
  a(ressource: Ressource, cle: string): boolean {
    if (this.masque(ressource, cle)) return false;
    return (this.base?.a(ressource, cle) ?? false) || this.valide(ressource, cle) !== null;
  }
  lire(ressource: Ressource, cle: string): TexteStocke | null {
    if (this.masque(ressource, cle)) return null;
    const c = this.valide(ressource, cle);
    if (c) {
      const { statut: _s, origine: _o, modifie, auteur: _a, note: _n, versionChoisie: _v, ...texte } = c;
      return { ...texte, source: `${texte.source} (corrigé le ${modifie.slice(0, 10)})` };
    }
    return this.base?.lire(ressource, cle) ?? null;
  }
  ressources(): Ressource[] {
    return this.base?.ressources() ?? [];
  }
  /** Clés connues d'une ressource (pour la liste de la console). */
  cles(ressource: Ressource): string[] {
    const b = this.base as { cles?: (r: Ressource) => string[] } | undefined;
    return b?.cles?.(ressource) ?? [];
  }
}
