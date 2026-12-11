/**
 * Dépôt des textes rangés par clé (produits par le convertisseur AELF).
 * Structure sur disque : {dossier}/{ressource}/{clé}.json
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Ressource, TexteStocke } from "./composer.js";

export type { TexteStocke } from "./composer.js";

export interface DepotTextes {
  a(ressource: Ressource, cle: string): boolean;
  lire(ressource: Ressource, cle: string): TexteStocke | null;
  ressources(): Ressource[];
}

/** Dépôt en mémoire (tests, données chargées depuis la base). */
export class DepotMemoire implements DepotTextes {
  private textes = new Map<string, TexteStocke>();
  constructor(textes: TexteStocke[] = []) {
    for (const t of textes) this.ajouter(t);
  }
  ajouter(t: TexteStocke): void {
    this.textes.set(`${t.ressource}/${t.cle}`, t);
  }
  a(ressource: Ressource, cle: string): boolean {
    return this.textes.has(`${ressource}/${cle}`);
  }
  lire(ressource: Ressource, cle: string): TexteStocke | null {
    return this.textes.get(`${ressource}/${cle}`) ?? null;
  }
  ressources(): Ressource[] {
    return [...new Set([...this.textes.values()].map((t) => t.ressource))];
  }
  cles(ressource: Ressource): string[] {
    return [...this.textes.values()].filter((t) => t.ressource === ressource).map((t) => t.cle).sort();
  }
}

/** Dépôt sur disque : l'index des clés est lu une fois, les textes à la demande. */
export class DepotDossier implements DepotTextes {
  private index = new Map<Ressource, Set<string>>();
  private cache = new Map<string, TexteStocke>();

  constructor(private dossier: string) {
    if (!existsSync(dossier)) throw new Error(`Dossier de textes introuvable : ${dossier}`);
    for (const r of readdirSync(dossier, { withFileTypes: true })) {
      if (!r.isDirectory()) continue;
      const cles = readdirSync(join(dossier, r.name))
        .filter((n) => n.endsWith(".json"))
        .map((n) => n.slice(0, -5));
      this.index.set(r.name as Ressource, new Set(cles));
    }
  }
  a(ressource: Ressource, cle: string): boolean {
    return this.index.get(ressource)?.has(cle) ?? false;
  }
  lire(ressource: Ressource, cle: string): TexteStocke | null {
    if (!this.a(ressource, cle)) return null;
    const k = `${ressource}/${cle}`;
    let t = this.cache.get(k);
    if (!t) {
      t = JSON.parse(readFileSync(join(this.dossier, ressource, `${cle}.json`), "utf8")) as TexteStocke;
      this.cache.set(k, t);
    }
    return t;
  }
  ressources(): Ressource[] {
    return [...this.index.keys()];
  }
  cles(ressource: Ressource): string[] {
    return [...(this.index.get(ressource) ?? [])].sort();
  }
}

/**
 * Charge toutes les zones d'un dossier produit par le convertisseur ({dossier}/{zone}/{ressource}/{clé}.json).
 * Un dossier qui contient directement les ressources est chargé comme une seule zone (zoneParDefaut).
 */
export function chargerZones(dossier: string, zoneParDefaut = "romain"): Record<string, DepotTextes> {
  if (!existsSync(dossier)) throw new Error(`Dossier de textes introuvable : ${dossier}`);
  const entrees = readdirSync(dossier, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  const ressources = new Set(["messes", "lectures", "laudes", "tierce", "sexte", "none", "vepres", "complies"]);
  if (entrees.some((n) => ressources.has(n))) return { [zoneParDefaut]: new DepotDossier(dossier) };
  const zones: Record<string, DepotTextes> = {};
  for (const z of entrees) zones[z] = new DepotDossier(join(dossier, z));
  return zones;
}
