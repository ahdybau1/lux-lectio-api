/**
 * Client HTTP de la collecte : file d'attente par site, nouvelles tentatives,
 * cache disque (une collecte interrompue reprend là où elle s'est arrêtée).
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const AGENT = "LuxLectioCollecte/0.4 (https://github.com/ahdybau1/lux-lectio-api)";

export interface OptionsHttp {
  /** Dossier du cache disque. */
  cache: string;
  /** Requêtes simultanées par site. */
  parSite?: number;
  /** Pause minimale entre deux requêtes vers le même site (ms). */
  pause?: number;
  /** Affiche chaque requête. */
  bavard?: boolean;
}

interface File {
  actives: number;
  attente: (() => void)[];
  dernier: number;
}

export class Http {
  private files = new Map<string, File>();
  readonly stats = { reseau: 0, cache: 0, erreurs: 0, absents: 0 };
  constructor(private o: OptionsHttp) {
    mkdirSync(o.cache, { recursive: true });
  }

  private chemin(url: string, corps?: string) {
    const h = createHash("sha1").update(url + (corps ?? "")).digest("hex");
    return join(this.o.cache, h.slice(0, 2), h);
  }

  private async tour(site: string): Promise<() => void> {
    let f = this.files.get(site);
    if (!f) this.files.set(site, (f = { actives: 0, attente: [], dernier: 0 }));
    const max = this.o.parSite ?? 3;
    if (f.actives >= max) await new Promise<void>((r) => f!.attente.push(r));
    f.actives++;
    const pause = this.o.pause ?? 250;
    const attendre = f.dernier + pause - Date.now();
    f.dernier = Math.max(Date.now(), f.dernier + pause);
    if (attendre > 0) await new Promise((r) => setTimeout(r, attendre));
    return () => {
      f!.actives--;
      f!.attente.shift()?.();
    };
  }

  /**
   * Texte d'une adresse, ou null si la page n'existe pas (404).
   * Les réponses réussies et les 404 sont gardées dans le cache.
   */
  async texte(url: string, init?: { methode?: "GET" | "POST"; corps?: string; type?: string }): Promise<string | null> {
    const p = this.chemin(url, init?.corps);
    if (existsSync(p)) {
      this.stats.cache++;
      const v = readFileSync(p, "utf8");
      return v === "\u0000404" ? null : v;
    }
    const site = new URL(url).host;
    for (let essai = 1; essai <= 5; essai++) {
      const fin = await this.tour(site);
      try {
        if (this.o.bavard) console.log("  ↓", url);
        const r = await fetch(url, {
          method: init?.methode ?? "GET",
          body: init?.corps,
          headers: {
            "User-Agent": AGENT,
            Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
            ...(init?.type ? { "Content-Type": init.type } : {}),
          },
          signal: AbortSignal.timeout(60_000),
        });
        if (r.status === 404 || r.status === 410) {
          this.ecrireCache(p, "\u0000404");
          this.stats.absents++;
          return null;
        }
        if (r.status === 429 || r.status >= 500) throw new Error(`HTTP ${r.status}`);
        if (!r.ok) {
          this.stats.erreurs++;
          console.warn(`  ! ${r.status} ${url}`);
          return null;
        }
        const t = await r.text();
        this.ecrireCache(p, t);
        this.stats.reseau++;
        return t;
      } catch (e) {
        if (essai === 5) {
          this.stats.erreurs++;
          console.warn(`  ! abandon après 5 essais : ${url} (${(e as Error).message})`);
          return null;
        }
        await new Promise((r) => setTimeout(r, 2000 * essai * essai));
      } finally {
        fin();
      }
    }
    return null;
  }

  async json<T>(url: string, init?: { methode?: "GET" | "POST"; corps?: string; type?: string }): Promise<T | null> {
    const t = await this.texte(url, init);
    if (t === null) return null;
    try {
      return JSON.parse(t) as T;
    } catch {
      console.warn(`  ! réponse non JSON : ${url}`);
      return null;
    }
  }

  /** Fichier binaire (images). Écrit directement à destination ; ne retélécharge pas un fichier présent. */
  async fichier(url: string, destination: string): Promise<boolean> {
    if (existsSync(destination)) return true;
    const site = new URL(url).host;
    for (let essai = 1; essai <= 4; essai++) {
      const fin = await this.tour(site);
      try {
        const r = await fetch(url, { headers: { "User-Agent": AGENT }, signal: AbortSignal.timeout(60_000) });
        if (r.status === 404) return false;
        if (r.status === 429 || r.status >= 500) throw new Error(`HTTP ${r.status}`);
        if (!r.ok) return false;
        mkdirSync(join(destination, ".."), { recursive: true });
        writeFileSync(destination, Buffer.from(await r.arrayBuffer()));
        this.stats.reseau++;
        return true;
      } catch {
        await new Promise((r) => setTimeout(r, 2000 * essai * essai));
      } finally {
        fin();
      }
    }
    return false;
  }

  private ecrireCache(p: string, v: string) {
    mkdirSync(join(p, ".."), { recursive: true });
    writeFileSync(p, v);
  }
}

/** Exécute `travail` sur chaque élément avec au plus `n` tâches en parallèle. */
export async function enParallele<T>(elements: T[], n: number, travail: (e: T, i: number) => Promise<void>) {
  let i = 0;
  const ouvriers = Array.from({ length: Math.min(n, elements.length) }, async () => {
    while (i < elements.length) {
      const k = i++;
      await travail(elements[k]!, k);
    }
  });
  await Promise.all(ouvriers);
}

export function ecrireJson(chemin: string, donnees: unknown) {
  mkdirSync(join(chemin, ".."), { recursive: true });
  writeFileSync(chemin, JSON.stringify(donnees));
}

export function lireJsonSi<T>(chemin: string): T | null {
  return existsSync(chemin) ? (JSON.parse(readFileSync(chemin, "utf8")) as T) : null;
}

/** Identifiant de fichier : minuscules, sans accents ni ponctuation. */
export function slug(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 90);
}

export function journal(...t: unknown[]) {
  console.log(`[${new Date().toLocaleTimeString("fr-FR")}]`, ...t);
}
