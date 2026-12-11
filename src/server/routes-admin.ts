/**
 * Routes de la console d'administration : /v1/admin/*
 * Protégées par une clé distincte (LUXLECTIO_ADMIN_KEY, en-tête x-admin-key).
 * Sans clé configurée, la console est désactivée, même en mode local.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import type { Hono } from "hono";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { timingSafeEqual } from "node:crypto";
import { RESSOURCES, type Ressource } from "../textes/composer.js";
import type { DepotTextes } from "../textes/depot.js";
import { type Correction, Corrections, DepotCorrige } from "../textes/corrections.js";
import type { LecteurContenus } from "../contenus/depot.js";
import type { Conflit } from "../outils/convertir-aelf.js";

export interface OptionsAdmin {
  cleAdmin?: string;
  dossierTextes?: string;
  corrections?: Corrections;
  /** Dépôts bruts (sans corrections) par zone. */
  zonesBrutes: Record<string, DepotTextes>;
  zones: () => string[];
  contenus?: LecteurContenus;
}

const ID = /^[\w-]{1,160}$/;

function egal(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function routesAdmin(app: Hono, o: OptionsAdmin) {
  const corrections = o.corrections;

  app.use("/v1/admin/*", async (c, next) => {
    if (!o.cleAdmin) return c.json({ error: "console_desactivee", message: "Définissez LUXLECTIO_ADMIN_KEY pour activer la console." }, 503);
    const cle = c.req.header("x-admin-key") ?? "";
    if (!egal(cle, o.cleAdmin)) return c.json({ error: "non_autorise", message: "clé d'administration invalide" }, 401);
    await next();
    return;
  });

  const auteur = (h?: string) => (h ?? "console").slice(0, 120);
  const ressourceValide = (r: string): r is Ressource => (RESSOURCES as readonly string[]).includes(r);

  type ConflitZone = Conflit & { zone: string; ressource: Ressource };
  const conflitsDe = (zone?: string): ConflitZone[] => {
    if (!o.dossierTextes) return [];
    const res: ConflitZone[] = [];
    for (const z of o.zones()) {
      if (zone && z !== zone) continue;
      for (const r of RESSOURCES) {
        const p = join(o.dossierTextes, z, `rapport-${r}.json`);
        if (!existsSync(p)) continue;
        const rapport = JSON.parse(readFileSync(p, "utf8")) as { conflits?: Conflit[] };
        for (const k of rapport.conflits ?? []) res.push({ ...k, zone: z, ressource: r });
      }
    }
    return res;
  };
  const resolu = (k: { zone: string; ressource: string; cle: string }) => corrections?.lire(k.zone, k.ressource, k.cle)?.statut === "valide";

  // --- Tableau de bord ---------------------------------------------------------
  app.get("/v1/admin/etat", (c) => {
    const conflits = conflitsDe();
    const toutes = corrections?.liste() ?? [];
    const saints = o.contenus?.lire<{ saints: { biographie?: boolean }[] }>("saints/saints.json")?.saints ?? [];
    const textes: Record<string, number> = {};
    for (const z of o.zones()) {
      const d = o.zonesBrutes[z] as DepotTextes & { cles?: (r: Ressource) => string[] };
      textes[z] = RESSOURCES.reduce((n, r) => n + (d?.cles?.(r).length ?? 0), 0);
    }
    return c.json({
      zones: o.zones(),
      textes,
      conflits: { total: conflits.length, aResoudre: conflits.filter((k) => !resolu(k)).length },
      corrections: { validees: toutes.filter((x) => x.statut === "valide").length, brouillons: toutes.filter((x) => x.statut === "brouillon").length },
      saints: { total: saints.length, sansBiographie: saints.filter((s) => !s.biographie).length },
      contenus: !!o.contenus,
      historique: corrections?.historique(15) ?? [],
    });
  });

  // --- Conflits AELF -----------------------------------------------------------
  app.get("/v1/admin/conflits", (c) => {
    const zone = c.req.query("zone");
    const liste = conflitsDe(zone).map((k) => ({
      zone: k.zone,
      ressource: k.ressource,
      cle: k.cle,
      versions: k.versions.map((v) => ({ empreinte: v.empreinte, dates: v.dates })),
      retenue: k.retenue,
      resolu: resolu(k),
    }));
    const statut = c.req.query("statut");
    return c.json({ nombre: liste.length, conflits: statut === "ouverts" ? liste.filter((k) => !k.resolu) : liste });
  });

  app.get("/v1/admin/conflits/:zone/:ressource/:cle", (c) => {
    const { zone, ressource, cle } = c.req.param();
    const k = conflitsDe(zone).find((x) => x.ressource === ressource && x.cle === cle);
    if (!k) return c.json({ error: "introuvable", message: "conflit inconnu" }, 404);
    return c.json({ ...k, correction: corrections?.lire(zone, ressource, cle) ?? null });
  });

  app.post("/v1/admin/conflits/:zone/:ressource/:cle", async (c) => {
    if (!corrections) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    const { zone, ressource, cle } = c.req.param();
    if (!ressourceValide(ressource) || !ID.test(cle) || !ID.test(zone)) return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    const k = conflitsDe(zone).find((x) => x.ressource === ressource && x.cle === cle);
    if (!k) return c.json({ error: "introuvable", message: "conflit inconnu" }, 404);
    const corps = (await c.req.json().catch(() => ({}))) as { empreinte?: string; contenu?: unknown; note?: string };
    let contenu: unknown;
    let versionChoisie: string | undefined;
    if (corps.empreinte) {
      const v = k.versions.find((x) => x.empreinte === corps.empreinte);
      if (!v || v.contenu === undefined) return c.json({ error: "bad_request", message: "version inconnue (reconvertissez l'archive AELF pour avoir le texte des versions)" }, 400);
      contenu = v.contenu;
      versionChoisie = v.empreinte;
    } else if (corps.contenu !== undefined) {
      contenu = corps.contenu;
    } else return c.json({ error: "bad_request", message: "empreinte ou contenu attendu" }, 400);
    const base = o.zonesBrutes[zone]?.lire(ressource, cle);
    const correction: Correction = {
      cle,
      ressource,
      source: "AELF",
      zone,
      ...(base?.dates ? { dates: base.dates } : {}),
      contenu,
      statut: "valide",
      origine: "conflit",
      modifie: new Date().toISOString(),
      auteur: auteur(c.req.header("x-admin-auteur")),
      ...(corps.note ? { note: String(corps.note).slice(0, 2000) } : {}),
      ...(versionChoisie ? { versionChoisie } : {}),
    };
    corrections.enregistrer(zone, correction);
    return c.json({ ok: true, correction });
  });

  // --- Textes ------------------------------------------------------------------
  app.get("/v1/admin/textes", (c) => {
    const zone = c.req.query("zone") ?? o.zones()[0] ?? "romain";
    const ressource = c.req.query("ressource") ?? "messes";
    if (!ressourceValide(ressource)) return c.json({ error: "bad_request", message: "ressource inconnue" }, 400);
    const d = o.zonesBrutes[zone] as (DepotTextes & { cles?: (r: Ressource) => string[] }) | undefined;
    const q = (c.req.query("q") ?? "").toLowerCase();
    const parCle = new Map((corrections?.liste(zone) ?? []).filter((x) => x.ressource === ressource).map((x) => [x.cle, x]));
    const cles = [...new Set([...(d?.cles?.(ressource) ?? []), ...parCle.keys()])].filter((k) => !q || k.includes(q)).sort();
    const filtre = c.req.query("filtre");
    const liste = cles
      .map((cle) => ({ cle, correction: parCle.get(cle)?.statut ?? null, superposition: false }))
      .filter((x) => (filtre === "corriges" ? x.correction === "valide" : filtre === "brouillons" ? x.correction === "brouillon" : true));
    const page = Math.max(1, Number(c.req.query("page") ?? 1) || 1);
    return c.json({ zone, ressource, nombre: liste.length, page, pages: Math.max(1, Math.ceil(liste.length / 100)), textes: liste.slice((page - 1) * 100, page * 100) });
  });

  app.get("/v1/admin/textes/:zone/:ressource/:cle", (c) => {
    const { zone, ressource, cle } = c.req.param();
    if (!ressourceValide(ressource)) return c.json({ error: "bad_request", message: "ressource inconnue" }, 400);
    const original = o.zonesBrutes[zone]?.lire(ressource, cle) ?? null;
    const correction = corrections?.lire(zone, ressource, cle) ?? null;
    if (!original && !correction) return c.json({ error: "introuvable", message: "texte inconnu" }, 404);
    return c.json({ zone, ressource, cle, original, correction });
  });

  app.put("/v1/admin/textes/:zone/:ressource/:cle", async (c) => {
    if (!corrections) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    const { zone, ressource, cle } = c.req.param();
    if (!ressourceValide(ressource) || !ID.test(cle) || !ID.test(zone)) return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    const corps = (await c.req.json().catch(() => null)) as { contenu?: unknown; statut?: string; note?: string } | null;
    if (!corps || corps.contenu === undefined || typeof corps.contenu !== "object") return c.json({ error: "bad_request", message: "contenu attendu" }, 400);
    const statut = corps.statut === "valide" ? "valide" : "brouillon";
    const base = o.zonesBrutes[zone]?.lire(ressource, cle);
    const correction: Correction = {
      cle,
      ressource,
      source: base?.source ?? "Lux Lectio",
      zone,
      ...(base?.dates ? { dates: base.dates } : {}),
      contenu: corps.contenu,
      statut,
      origine: "edition",
      modifie: new Date().toISOString(),
      auteur: auteur(c.req.header("x-admin-auteur")),
      ...(corps.note ? { note: String(corps.note).slice(0, 2000) } : {}),
    };
    corrections.enregistrer(zone, correction);
    return c.json({ ok: true, correction });
  });

  app.delete("/v1/admin/textes/:zone/:ressource/:cle", (c) => {
    if (!corrections) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    const { zone, ressource, cle } = c.req.param();
    try {
      const ok = corrections.supprimer(zone, ressource, cle, auteur(c.req.header("x-admin-auteur")));
      return ok ? c.json({ ok: true }) : c.json({ error: "introuvable", message: "aucune correction" }, 404);
    } catch {
      return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    }
  });

  app.get("/v1/admin/historique", (c) => c.json({ historique: corrections?.historique(Number(c.req.query("limite") ?? 200)) ?? [] }));

  // --- Saints ------------------------------------------------------------------
  app.get("/v1/admin/saints", (c) => {
    type S = { id: string; nom: string; statut?: string; fetes: string[]; biographie?: boolean; image?: unknown; ecrits?: number; description?: string | null };
    const saints = o.contenus?.lire<{ saints: S[] }>("saints/saints.json")?.saints ?? [];
    const q = (c.req.query("q") ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const filtre = c.req.query("filtre");
    const liste = saints.filter(
      (s) =>
        (!q || s.nom.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(q)) &&
        (filtre === "sans-biographie" ? !s.biographie : filtre === "sans-image" ? !s.image : filtre === "sans-fete" ? s.fetes.length === 0 : true),
    );
    const page = Math.max(1, Number(c.req.query("page") ?? 1) || 1);
    return c.json({
      nombre: liste.length,
      page,
      pages: Math.max(1, Math.ceil(liste.length / 50)),
      saints: liste.slice((page - 1) * 50, page * 50).map((s) => ({ id: s.id, nom: s.nom, statut: s.statut, fetes: s.fetes, biographie: !!s.biographie, image: !!s.image, ecrits: s.ecrits ?? 0, description: s.description ?? null })),
    });
  });
}

export { DepotCorrige };
