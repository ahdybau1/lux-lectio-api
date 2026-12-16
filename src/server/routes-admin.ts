/**
 * Routes de la console d'administration : /v1/admin/*
 * Protégées par une clé distincte (LUXLECTIO_ADMIN_KEY, en-tête x-admin-key).
 * Sans clé configurée, la console est désactivée, même en mode local.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import type { Context, Hono } from "hono";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { timingSafeEqual } from "node:crypto";
import { RESSOURCES, type Ressource } from "../textes/composer.js";
import type { DepotTextes } from "../textes/depot.js";
import { type Correction, Corrections, DepotCorrige } from "../textes/corrections.js";
import type { LecteurContenus } from "../contenus/depot.js";
import type { Conflit } from "../outils/convertir-aelf.js";
import { type ContenusEdites, cheminsCollection, idChapitre, idSurchargeDocument, texteDepuisVersets, versetsDepuisTexte } from "../contenus/edites.js";
import { CONCILES } from "../outils/collecte/conciles.js";
import { type Surcharges, TYPES_EDITABLES, type TypeEditable } from "../contenus/surcharges.js";
import { PAPES } from "../donnees/papes.js";
import type { ClesApi } from "./cles-api.js";

export interface OptionsAdmin {
  cleAdmin?: string;
  dossierTextes?: string;
  corrections?: Corrections;
  /** Dépôts bruts (sans corrections) par zone. */
  zonesBrutes: Record<string, DepotTextes>;
  zones: () => string[];
  contenus?: LecteurContenus;
  edites?: ContenusEdites;
  surcharges?: Surcharges;
  clesApi?: ClesApi;
}

/** Champs modifiables par type de contenu (le reste est ignoré). */
const CHAMPS: Record<TypeEditable, string[]> = {
  saints: ["nom", "description", "statut", "naissance", "mort", "fetes", "biographieTexte", "imageUrl", "imageAuteur", "imageLicence", "imageSource"],
  prieres: ["titre", "categorie", "francais", "latin", "reference", "source", "aRelire"],
  citations: ["auteur", "auteurNom", "texte", "reference", "oeuvre"],
  papes: ["description", "nomCivil", "naissance", "mort", "biographieTexte", "imageUrl", "imageAuteur", "imageLicence", "imageSource"],
  documents: ["titre", "genre", "date", "langue", "texte", "source", "droits", "url"],
  bible: ["texte"],
  conciles: ["histoireTexte"],
  annexes: ["commentaire", "priereUniverselle", "publie"],
};
const OBLIGATOIRES: Record<TypeEditable, string[]> = { saints: ["nom"], prieres: ["titre", "categorie"], citations: ["auteurNom", "texte", "reference"], papes: [], documents: [], bible: [], conciles: [], annexes: [] };

function nettoyerDonnees(type: TypeEditable, brut: Record<string, unknown>): { donnees?: Record<string, unknown>; erreur?: string } {
  const d: Record<string, unknown> = {};
  for (const k of CHAMPS[type]) {
    if (!(k in brut)) continue;
    const v = brut[k];
    if (k === "fetes") {
      const l = (Array.isArray(v) ? v : String(v ?? "").split(/[,\s]+/)).map(String).filter(Boolean);
      if (l.some((f) => !/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(f))) return { erreur: "Fête au format MM-JJ (ex. 12-13), séparées par des virgules." };
      d[k] = l;
    } else if (k === "aRelire") d[k] = v === true || v === "true" || v === "on";
    else if (v === null || v === undefined) continue;
    else {
      const t = String(v);
      if (t.length > (["texte", "biographieTexte", "histoireTexte"].includes(k) ? 3_000_000 : 20_000)) return { erreur: `Champ « ${k} » trop long.` };
      if (k === "imageUrl" && t && !/^https:\/\//.test(t)) return { erreur: "L'adresse de l'image doit commencer par https://" };
      d[k] = t;
    }
  }
  for (const k of OBLIGATOIRES[type]) if (!d[k] || (typeof d[k] === "string" && !(d[k] as string).trim())) return { erreur: `Le champ « ${k} » est obligatoire.` };
  return { donnees: d };
}

const slugId = (t: string) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "fiche";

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
      .filter((x) => (filtre === "corriges" ? x.correction === "valide" : filtre === "brouillons" ? x.correction === "brouillon" : filtre === "masques" ? x.correction === "masque" : true));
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

  app.post("/v1/admin/textes/:zone/:ressource/:cle/masquer", (c) => {
    if (!corrections) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    const { zone, ressource, cle } = c.req.param();
    if (!ressourceValide(ressource) || !ID.test(cle) || !ID.test(zone)) return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    const base = o.zonesBrutes[zone]?.lire(ressource, cle);
    corrections.enregistrer(zone, {
      cle, ressource, source: base?.source ?? "AELF", zone, contenu: base?.contenu ?? {}, statut: "masque", origine: "edition",
      modifie: new Date().toISOString(), auteur: auteur(c.req.header("x-admin-auteur")),
    });
    return c.json({ ok: true });
  });

  // --- Contenus éditables : saints, prières, citations, papes ----------------------
  const typeValide = (t: string): t is TypeEditable => (TYPES_EDITABLES as readonly string[]).includes(t) && !["documents", "bible", "conciles", "annexes"].includes(t);
  const sansAccent = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  function listeType(type: TypeEditable): Record<string, unknown>[] {
    const e = o.edites;
    if (!e) return [];
    if (type === "saints") return (e.saints(true)?.saints ?? []).map((x) => ({ id: x.id, titre: x.nom, sous: [x.statut, x.fetes.join(", ")].filter(Boolean).join(" · "), origine: x.origine, supprime: !!x.supprime, biographie: !!x.biographie, image: !!x.image }));
    if (type === "prieres") return e.prieres(true).map((x) => ({ id: x.id, titre: x.titre, sous: x.categorie, origine: x.origine, supprime: !!x.supprime }));
    if (type === "citations") return (e.citations(true)?.citations ?? []).map((x) => ({ id: x.id, titre: x.texte.slice(0, 140), sous: `${x.auteurNom} — ${x.reference}`, origine: x.origine, supprime: !!x.supprime }));
    return PAPES.map((p) => {
      const f = e.fichePape(p.id);
      return { id: p.id, titre: `${p.numero}. ${p.nom}`, sous: [p.debut, p.fin].filter(Boolean).join(" – "), origine: f?.origine ?? "collecte", supprime: false, biographie: !!f?.biographie, image: !!f?.image };
    });
  }

  function ficheType(type: TypeEditable, id: string): { collecte: unknown; fiche: unknown } {
    const e = o.edites!;
    if (type === "saints") return { collecte: e.saintsCollectes()?.saints.find((x) => x.id === id) ?? null, fiche: e.saints(true)?.saints.find((x) => x.id === id) ?? null };
    if (type === "prieres") return { collecte: e.prieresCollectees().find((x) => x.id === id) ?? null, fiche: e.prieres(true).find((x) => x.id === id) ?? null };
    if (type === "citations") return { collecte: e.citationsCollectees()?.citations.find((x) => x.id === id) ?? null, fiche: e.citations(true)?.citations.find((x) => x.id === id) ?? null };
    const p = PAPES.find((x) => x.id === id);
    return { collecte: p ? { ...p, ...(o.contenus?.lire<Record<string, unknown>>(`papes/${id}.json`) ?? {}) } : null, fiche: p ? { ...p, ...(e.fichePape(id) ?? {}) } : null };
  }

  app.get("/v1/admin/contenus/:type", (c) => {
    const type = c.req.param("type");
    if (!typeValide(type)) return c.json({ error: "bad_request", message: "type inconnu" }, 400);
    const q = sansAccent(c.req.query("q") ?? "");
    const filtre = c.req.query("filtre");
    const liste = listeType(type).filter(
      (x) =>
        (!q || sansAccent(`${x.titre} ${x.sous}`).includes(q)) &&
        (filtre === "modifies" ? x.origine === "modifie" && !x.supprime : filtre === "ajoutes" ? x.origine === "ajoute" : filtre === "supprimes" ? x.supprime : filtre === "sans-biographie" ? !x.biographie : filtre === "sans-image" ? !x.image : true),
    );
    const page = Math.max(1, Number(c.req.query("page") ?? 1) || 1);
    return c.json({ type, nombre: liste.length, page, pages: Math.max(1, Math.ceil(liste.length / 50)), elements: liste.slice((page - 1) * 50, page * 50) });
  });

  app.get("/v1/admin/contenus/:type/:id", (c) => {
    const { type, id } = c.req.param();
    if (!typeValide(type) || !ID.test(id)) return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    const f = ficheType(type, id);
    const surcharge = o.surcharges?.lire(type, id) ?? null;
    if (!f.collecte && !surcharge) return c.json({ error: "introuvable", message: "fiche inconnue" }, 404);
    // Biographie actuellement servie (collectée ou écrite dans la console), pour pré-remplir le formulaire.
    let biographie: unknown = null;
    let biographieVatican: unknown = null;
    if (type === "saints" && f.fiche) biographie = o.edites!.biographieSaint(f.fiche as Parameters<NonNullable<typeof o.edites>["biographieSaint"]>[0]);
    if (type === "papes" && f.fiche) {
      biographie = (f.fiche as { biographie?: unknown }).biographie ?? null;
      biographieVatican = (f.fiche as { biographieVatican?: unknown }).biographieVatican ?? null;
    }
    return c.json({ type, id, ...f, surcharge, champs: CHAMPS[type], biographie, biographieVatican });
  });

  app.post("/v1/admin/contenus/:type", async (c) => {
    const type = c.req.param("type");
    if (!o.surcharges) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    if (!typeValide(type) || type === "papes") return c.json({ error: "bad_request", message: "création impossible pour ce type" }, 400);
    const corps = ((await c.req.json().catch(() => ({}))) as { donnees?: Record<string, unknown> }).donnees ?? {};
    const { donnees, erreur } = nettoyerDonnees(type, corps);
    if (erreur) return c.json({ error: "bad_request", message: erreur }, 400);
    const base = slugId(String(donnees!.nom ?? donnees!.titre ?? donnees!.auteurNom ?? "fiche"));
    const existants = new Set(listeType(type).map((x) => x.id as string));
    let id = `ll-${base}`;
    for (let i = 2; existants.has(id); i++) id = `ll-${base}-${i}`;
    if (type === "citations" && !donnees!.auteur) donnees!.auteur = id;
    const s = o.surcharges.enregistrer(type, id, donnees!, auteur(c.req.header("x-admin-auteur")));
    return c.json({ ok: true, id, surcharge: s }, 201);
  });

  app.put("/v1/admin/contenus/:type/:id", async (c) => {
    const { type, id } = c.req.param();
    if (!o.surcharges) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    if (!typeValide(type) || !ID.test(id)) return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    const f = ficheType(type, id);
    const avant = o.surcharges.lire(type, id);
    if (!f.collecte && !avant) return c.json({ error: "introuvable", message: "fiche inconnue" }, 404);
    const corps = ((await c.req.json().catch(() => ({}))) as { donnees?: Record<string, unknown> }).donnees ?? {};
    const { donnees, erreur } = nettoyerDonnees(type, { ...(f.collecte ? {} : avant?.donnees), ...corps });
    if (erreur) return c.json({ error: "bad_request", message: erreur }, 400);
    const s = o.surcharges.enregistrer(type, id, donnees!, auteur(c.req.header("x-admin-auteur")));
    return c.json({ ok: true, surcharge: s });
  });

  app.delete("/v1/admin/contenus/:type/:id", (c) => {
    const { type, id } = c.req.param();
    if (!o.surcharges) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    if (!typeValide(type) || !ID.test(id) || type === "papes") return c.json({ error: "bad_request", message: "suppression impossible" }, 400);
    const f = ficheType(type, id);
    if (!f.collecte && !o.surcharges.lire(type, id)) return c.json({ error: "introuvable", message: "fiche inconnue" }, 404);
    o.surcharges.supprimer(type, id, auteur(c.req.header("x-admin-auteur")), !!f.collecte);
    return c.json({ ok: true });
  });

  app.post("/v1/admin/contenus/:type/:id/retablir", (c) => {
    const { type, id } = c.req.param();
    if (!o.surcharges) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    if (!typeValide(type) || !ID.test(id)) return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    return o.surcharges.retablir(type, id, auteur(c.req.header("x-admin-auteur"))) ? c.json({ ok: true }) : c.json({ error: "introuvable", message: "aucune modification" }, 404);
  });

  // --- Documents du magistère ------------------------------------------------------
  app.get("/v1/admin/collections", (c) => {
    const e = o.edites;
    const n = (col: string) => e?.documents(col).length ?? 0;
    return c.json({
      collections: [
        ...PAPES.filter((p) => p.dossierDocuments).map((p) => ({ id: `papes_${p.id}`, nom: `${p.nom} — documents`, groupe: "Papes", nombre: n(`papes_${p.id}`) })),
        ...CONCILES.map((k) => ({ id: `conciles_${k.id}`, nom: `${k.nom} (${k.dates})`, groupe: "Conciles", nombre: n(`conciles_${k.id}`) })),
        { id: "doctrine", nom: "Dicastère pour la Doctrine de la Foi", groupe: "Curie romaine", nombre: n("doctrine") },
        ...PAPES.filter((p) => o.contenus?.lire(`ecrits/pape-${p.id}/index.json`)).map((p) => ({ id: `ecrits_pape-${p.id}`, nom: `${p.nom} — écrits`, groupe: "Écrits des papes", nombre: n(`ecrits_pape-${p.id}`) })),
        ...(e?.saints()?.saints ?? [])
          .filter((s) => (s.ecrits ?? 0) > 0 || (o.surcharges?.tout("documents").size && [...o.surcharges.tout("documents").keys()].some((k) => k.startsWith(`ecrits_${s.id}--`))))
          .sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
          .map((s) => ({ id: `ecrits_${s.id}`, nom: s.nom, groupe: "Écrits des saints", nombre: n(`ecrits_${s.id}`) })),
      ],
    });
  });

  app.get("/v1/admin/documents/:collection", (c) => {
    const col = c.req.param("collection");
    if (!cheminsCollection(col) || !o.edites) return c.json({ error: "bad_request", message: "collection inconnue" }, 400);
    const q = sansAccent(c.req.query("q") ?? "");
    const filtre = c.req.query("filtre");
    const liste = o.edites
      .documents(col, true)
      .filter((d) => (!q || sansAccent(`${d.titre} ${d.genre ?? ""}`).includes(q)) && (filtre === "masques" ? d.supprime : filtre === "modifies" ? d.origine !== "collecte" && !d.supprime : true));
    return c.json({ collection: col, nombre: liste.length, documents: liste.map(({ id, titre, genre, date, langue, origine, supprime }) => ({ id, titre, genre, date, langue, origine, supprime: !!supprime })) });
  });

  app.get("/v1/admin/documents/:collection/:id", (c) => {
    const { collection, id } = c.req.param();
    if (!cheminsCollection(collection) || !ID.test(id) || !o.edites) return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    const surcharge = o.surcharges?.lire("documents", idSurchargeDocument(collection, id)) ?? null;
    const fiche = o.edites.documents(collection, true).find((d) => d.id === id) ?? null;
    const doc = o.edites.document(collection, id);
    if (!fiche && !surcharge) return c.json({ error: "introuvable", message: "document inconnu" }, 404);
    const elements = (doc?.elements as { type: string; numero?: string; texte: string }[] | undefined) ?? [];
    // Texte complet, dans le format de saisie de la console (« # Titre », « 12. Paragraphe »).
    const texte = elements.map((e) => (e.type === "titre" ? `# ${e.texte}` : e.numero ? `${e.numero}. ${e.texte}` : e.texte)).join("\n\n");
    return c.json({ collection, id, fiche, surcharge, nombreElements: elements.length, apercu: elements.slice(0, 40), texte, source: doc?.source ?? null, droits: doc?.droits ?? null });
  });

  const ecrireDocument = async (c: Context, collection: string, id: string, nouveau: boolean) => {
    if (!o.surcharges || !o.edites) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    const corps = ((await c.req.json().catch(() => ({}))) as { donnees?: Record<string, unknown> }).donnees ?? {};
    const { donnees, erreur } = nettoyerDonnees("documents", corps);
    if (erreur) return c.json({ error: "bad_request", message: erreur }, 400);
    if (nouveau && (!donnees!.titre || !donnees!.texte)) return c.json({ error: "bad_request", message: "titre et texte obligatoires pour un nouveau document" }, 400);
    if (donnees!.date && !/^\d{4}(-\d{2}-\d{2})?$/.test(String(donnees!.date))) return c.json({ error: "bad_request", message: "date au format AAAA-MM-JJ" }, 400);
    const s = o.surcharges.enregistrer("documents", idSurchargeDocument(collection, id), donnees!, auteur(c.req.header("x-admin-auteur")));
    return c.json({ ok: true, id, surcharge: s }, nouveau ? 201 : 200);
  };

  app.post("/v1/admin/documents/:collection", async (c) => {
    const col = c.req.param("collection");
    if (!cheminsCollection(col) || !o.edites) return c.json({ error: "bad_request", message: "collection inconnue" }, 400);
    const brut = ((await c.req.raw.clone().json().catch(() => ({}))) as { donnees?: { titre?: string; date?: string } }).donnees ?? {};
    const existants = new Set(o.edites.documents(col, true).map((d) => d.id));
    const base = `${brut.date ? String(brut.date).slice(0, 10) + "-" : ""}${slugId(String(brut.titre ?? "document"))}`;
    let id = base;
    for (let i = 2; existants.has(id); i++) id = `${base}-${i}`;
    return ecrireDocument(c, col, id, true);
  });

  app.put("/v1/admin/documents/:collection/:id", async (c) => {
    const { collection, id } = c.req.param();
    if (!cheminsCollection(collection) || !ID.test(id)) return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    return ecrireDocument(c, collection, id, false);
  });

  app.delete("/v1/admin/documents/:collection/:id", (c) => {
    const { collection, id } = c.req.param();
    if (!o.surcharges || !o.edites || !cheminsCollection(collection) || !ID.test(id)) return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    const collecte = o.edites.documentsCollectes(collection).some((d) => d.id === id);
    o.surcharges.supprimer("documents", idSurchargeDocument(collection, id), auteur(c.req.header("x-admin-auteur")), collecte);
    return c.json({ ok: true });
  });

  app.post("/v1/admin/documents/:collection/:id/retablir", (c) => {
    const { collection, id } = c.req.param();
    if (!o.surcharges || !cheminsCollection(collection) || !ID.test(id)) return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    return o.surcharges.retablir("documents", idSurchargeDocument(collection, id), auteur(c.req.header("x-admin-auteur"))) ? c.json({ ok: true }) : c.json({ error: "introuvable", message: "aucune modification" }, 404);
  });

  // --- Clés d'API des applications ------------------------------------------------
  // --- Bible ----------------------------------------------------------------------
  const elementsEnTexte = (h: unknown) => {
    const el = (h as { elements?: { type: string; texte: string }[] } | null)?.elements ?? [];
    return el.map((x) => (x.type === "titre" ? `# ${x.texte}` : x.texte)).join("\n\n");
  };

  app.get("/v1/admin/bible", (c) => {
    const index = o.contenus?.lire<{ traduction: string; droits: string; livres: { id: string; nom: string; testament: string; chapitres: string[] }[] }>("bible/aelf/index.json");
    if (!index) return c.json({ error: "contenu_absent", message: "Bible non chargée (LUXLECTIO_CONTENUS)" }, 404);
    return c.json({ ...index, modifies: o.edites?.chapitresModifies() ?? [] });
  });

  app.get("/v1/admin/bible/:livre/:chapitre", (c) => {
    const { livre, chapitre } = c.req.param();
    if (!/^\w{1,5}$/.test(livre) || !/^\w{1,4}$/.test(chapitre)) return c.json({ error: "bad_request", message: "livre ou chapitre invalide" }, 400);
    const collecte = o.contenus?.lire<{ nomLivre?: string; versets: { n: string; texte: string }[] }>(`bible/aelf/${livre}/${chapitre}.json`) ?? null;
    const ch = o.edites?.chapitreBible(livre, chapitre) ?? collecte;
    if (!ch) return c.json({ error: "introuvable", message: `Pas de chapitre ${livre} ${chapitre}` }, 404);
    const index = o.contenus?.lire<{ livres: { id: string; nom: string; chapitres: string[] }[] }>("bible/aelf/index.json");
    const l = index?.livres.find((x) => x.id === livre);
    const i = l?.chapitres.indexOf(chapitre) ?? -1;
    return c.json({
      livre,
      nomLivre: l?.nom ?? collecte?.nomLivre ?? livre,
      chapitre,
      texte: texteDepuisVersets(ch.versets),
      texteCollecte: collecte ? texteDepuisVersets(collecte.versets) : null,
      versets: ch.versets.length,
      modifie: !!o.surcharges?.lire("bible", idChapitre(livre, chapitre)),
      precedent: l && i > 0 ? l.chapitres[i - 1] : null,
      suivant: l && i >= 0 && i < l.chapitres.length - 1 ? l.chapitres[i + 1] : null,
    });
  });

  app.put("/v1/admin/bible/:livre/:chapitre", async (c) => {
    const { livre, chapitre } = c.req.param();
    if (!o.surcharges) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    if (!/^\w{1,5}$/.test(livre) || !/^\w{1,4}$/.test(chapitre)) return c.json({ error: "bad_request", message: "livre ou chapitre invalide" }, 400);
    if (!o.contenus?.lire(`bible/aelf/${livre}/${chapitre}.json`)) return c.json({ error: "introuvable", message: "chapitre inconnu" }, 404);
    const texte = String(((await c.req.json().catch(() => ({}))) as { texte?: unknown }).texte ?? "");
    if (texte.length > 200000) return c.json({ error: "bad_request", message: "texte trop long" }, 400);
    const v = versetsDepuisTexte(texte);
    if (v.length === 0) return c.json({ error: "bad_request", message: "Aucun verset : une ligne par verset, « numéro texte »." }, 400);
    o.surcharges.enregistrer("bible", idChapitre(livre, chapitre), { texte: texteDepuisVersets(v) }, auteur(c.req.header("x-admin-auteur")));
    return c.json({ ok: true, versets: v.length });
  });

  app.delete("/v1/admin/bible/:livre/:chapitre", (c) => {
    const { livre, chapitre } = c.req.param();
    if (!o.surcharges) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    if (!/^\w{1,5}$/.test(livre) || !/^\w{1,4}$/.test(chapitre)) return c.json({ error: "bad_request", message: "livre ou chapitre invalide" }, 400);
    return o.surcharges.retablir("bible", idChapitre(livre, chapitre), auteur(c.req.header("x-admin-auteur"))) ? c.json({ ok: true }) : c.json({ error: "introuvable", message: "aucune modification" }, 404);
  });

  // --- Histoire des conciles ------------------------------------------------------
  app.get("/v1/admin/conciles/:id/histoire", (c) => {
    const k = CONCILES.find((x) => x.id === c.req.param("id"));
    if (!k) return c.json({ error: "introuvable", message: "concile inconnu" }, 404);
    const collectee = o.contenus?.lire<{ histoire?: unknown }>(`conciles/${k.id}/index.json`)?.histoire ?? null;
    const s = o.surcharges?.lire("conciles", k.id);
    const texte = typeof s?.donnees.histoireTexte === "string" ? s.donnees.histoireTexte : elementsEnTexte(collectee);
    return c.json({ id: k.id, nom: k.nom, texte, modifie: !!s, source: s ? "Lux Lectio" : ((collectee as { url?: string } | null)?.url ?? null), licence: s ? null : ((collectee as { licence?: string } | null)?.licence ?? null) });
  });

  app.put("/v1/admin/conciles/:id/histoire", async (c) => {
    const k = CONCILES.find((x) => x.id === c.req.param("id"));
    if (!o.surcharges) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    if (!k) return c.json({ error: "introuvable", message: "concile inconnu" }, 404);
    const t = String(((await c.req.json().catch(() => ({}))) as { histoireTexte?: unknown }).histoireTexte ?? "");
    if (!t.trim() || t.length > 200000) return c.json({ error: "bad_request", message: "Texte vide ou trop long." }, 400);
    o.surcharges.enregistrer("conciles", k.id, { histoireTexte: t }, auteur(c.req.header("x-admin-auteur")));
    return c.json({ ok: true });
  });

  app.delete("/v1/admin/conciles/:id/histoire", (c) => {
    const k = CONCILES.find((x) => x.id === c.req.param("id"));
    if (!o.surcharges) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    if (!k) return c.json({ error: "introuvable", message: "concile inconnu" }, 404);
    return o.surcharges.retablir("conciles", k.id, auteur(c.req.header("x-admin-auteur"))) ? c.json({ ok: true }) : c.json({ error: "introuvable", message: "aucune modification" }, 404);
  });

  app.get("/v1/admin/cles", (c) => c.json({ cles: (o.clesApi?.liste() ?? []).map(({ empreinte: _e, ...f }) => f) }));
  app.post("/v1/admin/cles", async (c) => {
    if (!o.clesApi) return c.json({ error: "indisponible", message: "gestion des clés non configurée" }, 503);
    const { nom } = (await c.req.json().catch(() => ({}))) as { nom?: string };
    if (!nom || !String(nom).trim()) return c.json({ error: "bad_request", message: "nom de l'application obligatoire" }, 400);
    const { cle, fiche } = o.clesApi.creer(String(nom).trim(), auteur(c.req.header("x-admin-auteur")));
    const { empreinte: _e, ...f } = fiche;
    return c.json({ cle, fiche: f }, 201);
  });
  app.delete("/v1/admin/cles/:id", (c) => {
    if (!o.clesApi) return c.json({ error: "indisponible", message: "gestion des clés non configurée" }, 503);
    return o.clesApi.revoquer(c.req.param("id")) ? c.json({ ok: true }) : c.json({ error: "introuvable", message: "clé inconnue ou déjà révoquée" }, 404);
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
