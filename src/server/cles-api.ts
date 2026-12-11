/**
 * Clés d'API des applications (mobile, sites), créées dans la console.
 * Seule l'empreinte SHA-256 de chaque clé est gardée : la clé n'est montrée qu'une fois, à sa création.
 * Fichier : {dossier}/cles-api.json
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface CleApi {
  id: string;
  nom: string;
  prefixe: string;
  empreinte: string;
  creee: string;
  auteur: string;
  revoquee?: string;
  derniereUtilisation?: string;
  utilisations: number;
}

const empreinte = (cle: string) => createHash("sha256").update(cle).digest("hex");

export class ClesApi {
  private cles: CleApi[] | null = null;
  private sale = false;

  constructor(private dossier: string) {}

  private chemin() {
    return join(this.dossier, "cles-api.json");
  }

  liste(): CleApi[] {
    if (!this.cles) this.cles = existsSync(this.chemin()) ? (JSON.parse(readFileSync(this.chemin(), "utf8")) as CleApi[]) : [];
    return this.cles;
  }

  private sauver() {
    mkdirSync(this.dossier, { recursive: true });
    writeFileSync(this.chemin(), JSON.stringify(this.liste(), null, 2));
    this.sale = false;
  }

  /** Crée une clé ; renvoie la clé en clair (à montrer une seule fois). */
  creer(nom: string, auteur: string): { cle: string; fiche: CleApi } {
    const cle = `ll_${randomBytes(24).toString("base64url")}`;
    const fiche: CleApi = {
      id: randomBytes(6).toString("hex"),
      nom: nom.slice(0, 80) || "Application",
      prefixe: cle.slice(0, 10),
      empreinte: empreinte(cle),
      creee: new Date().toISOString(),
      auteur,
      utilisations: 0,
    };
    this.liste().push(fiche);
    this.sauver();
    return { cle, fiche };
  }

  revoquer(id: string): boolean {
    const f = this.liste().find((x) => x.id === id && !x.revoquee);
    if (!f) return false;
    f.revoquee = new Date().toISOString();
    this.sauver();
    return true;
  }

  /** Vrai si la clé est valide (non révoquée). Note l'utilisation (écrite au plus une fois par minute). */
  valide(cle: string | undefined): boolean {
    if (!cle || !cle.startsWith("ll_")) return false;
    const e = Buffer.from(empreinte(cle));
    const f = this.liste().find((x) => !x.revoquee && x.empreinte.length === e.length && timingSafeEqual(Buffer.from(x.empreinte), e));
    if (!f) return false;
    const avant = f.derniereUtilisation;
    f.derniereUtilisation = new Date().toISOString();
    f.utilisations++;
    if (!avant || Date.now() - Date.parse(avant) > 60_000 || this.sale) this.sauver();
    else this.sale = true;
    return true;
  }
}
