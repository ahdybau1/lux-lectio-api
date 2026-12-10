/**
 * Routes des contenus : Bible, magistère, papes, saints, prières.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import type { Hono } from "hono";
import type { LecteurContenus } from "../contenus/depot.js";
import { PAPES, SOURCE_PAPES } from "../donnees/papes.js";
import { PRIERES, CATEGORIES_PRIERES } from "../donnees/prieres.js";
import { liturgicalDay } from "../calendar.js";
import { CALENDRIER_DE_ZONE } from "../calendars.js";
import { GENERAL_ROMAN_CALENDAR } from "../sanctoral.js";
import type { Element, DocumentLu } from "../outils/importer-contenus.js";

interface Options {
  contenus?: LecteurContenus;
  /** Vrai si la requête peut recevoir des textes sous droits (AELF, Saint-Siège). */
  autorise: (cleApi: string | undefined) => boolean;
}

const DOCUMENTS_NUMEROTES: Record<string, string> = {
  catechisme: "Catéchisme de l'Église catholique",
  compendium: "Compendium du Catéchisme",
  "droit-canonique": "Code de droit canonique (1983)",
};

/** Sommaire d'un document : ses titres, avec le premier numéro qui suit chacun. */
function sommaire(elements: Element[]) {
  const s: { niveau: number; titre: string; premier?: string }[] = [];
  for (const e of elements) {
    if (e.type === "titre") s.push({ niveau: e.niveau, titre: e.texte });
    else if (e.numero && s.length && s.at(-1)!.premier === undefined) s.at(-1)!.premier = e.numero;
  }
  return s;
}

/** Éléments entre deux numéros (titres compris). */
function plage(elements: Element[], de: number, a: number): Element[] {
  const sortie: Element[] = [];
  let dedans = false;
  for (const e of elements) {
    if (e.type === "paragraphe" && e.numero) {
      const n = Number(e.numero);
      if (n > a) break;
      dedans = n >= de;
    }
    if (dedans || (e.type === "titre" && sortie.length > 0)) sortie.push(e);
  }
  // Un titre qui précède immédiatement le premier numéro de la plage le présente.
  return sortie;
}

const sansAccent = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function routesContenus(app: Hono, options: Options) {
  const { contenus } = options;
  const absent = (quoi: string) => ({ error: "contenu_absent", message: `${quoi} : contenus non chargés sur ce serveur (LUXLECTIO_CONTENUS)` });
  const licence = { error: "licence_requise", message: "clé d'API requise pour ce texte" };

  // --- Bible --------------------------------------------------------------
  app.get("/v1/bible", (c) => {
    const index = contenus?.lire("bible/aelf/index.json");
    return index ? c.json(index) : c.json(absent("Bible"), 404);
  });

  app.get("/v1/bible/:livre/:chapitre", (c) => {
    if (!options.autorise(c.req.header("x-api-key"))) return c.json(licence, 401);
    const { livre, chapitre } = c.req.param();
    if (!/^[\w]{1,5}$/.test(livre) || !/^\w{1,4}$/.test(chapitre)) return c.json({ error: "bad_request", message: "livre ou chapitre invalide" }, 400);
    const ch = contenus?.lire(`bible/aelf/${livre}/${chapitre}.json`);
    if (!ch) return c.json({ error: "introuvable", message: `Pas de chapitre ${livre} ${chapitre}` }, 404);
    return c.json({ ...(ch as object), traduction: "AELF", mention: "Bible liturgique © AELF, Paris." });
  });

  // --- Magistère ----------------------------------------------------------
  app.get("/v1/magistere", (c) =>
    c.json({
      documents: Object.entries(DOCUMENTS_NUMEROTES).map(([id, titre]) => ({ id, titre, disponible: !!contenus?.lire(`magistere/${id}.json`) })),
      concile: { id: "vatican-ii", titre: "Concile Vatican II", disponible: !!contenus?.lire("magistere/vatican-ii/index.json") },
      papes: { route: "/v1/papes", nombre: PAPES.length },
    }),
  );

  app.get("/v1/magistere/vatican-ii", (c) => {
    const index = contenus?.lire("magistere/vatican-ii/index.json");
    return index ? c.json(index) : c.json(absent("Vatican II"), 404);
  });

  app.get("/v1/magistere/vatican-ii/:id", (c) => {
    if (!options.autorise(c.req.header("x-api-key"))) return c.json(licence, 401);
    const id = c.req.param("id");
    if (!/^[\w-]+$/.test(id)) return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    const doc = contenus?.lire(`magistere/vatican-ii/${id}.json`);
    return doc ? c.json(doc) : c.json({ error: "introuvable", message: "document inconnu" }, 404);
  });

  app.get("/v1/magistere/:document", (c) => {
    const id = c.req.param("document");
    if (!DOCUMENTS_NUMEROTES[id]) return c.json({ error: "introuvable", message: "document inconnu" }, 404);
    const doc = contenus?.lire<DocumentLu>(`magistere/${id}.json`);
    if (!doc) return c.json(absent(DOCUMENTS_NUMEROTES[id]!), 404);
    const de = c.req.query("de");
    const a = c.req.query("a") ?? de;
    if (!de) {
      // Sans plage : le sommaire (titres et premiers numéros).
      return c.json({ id, titre: doc.titre, droits: doc.droits, sommaire: sommaire(doc.elements) });
    }
    if (!options.autorise(c.req.header("x-api-key"))) return c.json(licence, 401);
    const n1 = Number(de);
    const n2 = Math.min(Number(a), n1 + 200);
    if (!Number.isInteger(n1) || !Number.isInteger(n2) || n2 < n1) return c.json({ error: "bad_request", message: "plage invalide (?de=&a=)" }, 400);
    return c.json({ id, titre: doc.titre, droits: doc.droits, de: n1, a: n2, elements: plage(doc.elements, n1, n2) });
  });

  // --- Papes --------------------------------------------------------------
  const documentsDe = (id: string) =>
    contenus?.lire<{ documents: { id: string; titre: string; genre?: string; date?: string }[] }>(`magistere/papes/${id}/index.json`)?.documents ?? [];

  app.get("/v1/papes", (c) =>
    c.json({
      source: SOURCE_PAPES,
      nombre: PAPES.length,
      papes: PAPES.map((p) => ({ ...p, dossierDocuments: undefined, documents: p.dossierDocuments ? documentsDe(p.id).length : 0 })),
    }),
  );

  app.get("/v1/papes/:id", (c) => {
    const pape = PAPES.find((p) => p.id === c.req.param("id") || String(p.numero) === c.req.param("id"));
    if (!pape) return c.json({ error: "introuvable", message: "pape inconnu" }, 404);
    return c.json({ ...pape, dossierDocuments: undefined, documents: documentsDe(pape.id) });
  });

  app.get("/v1/papes/:id/documents/:doc", (c) => {
    if (!options.autorise(c.req.header("x-api-key"))) return c.json(licence, 401);
    const { id, doc } = c.req.param();
    if (!/^[\w-]+$/.test(id) || !/^[\w-]+$/.test(doc)) return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    const d = contenus?.lire(`magistere/papes/${id}/${doc}.json`);
    return d ? c.json(d) : c.json({ error: "introuvable", message: "document inconnu" }, 404);
  });

  // --- Saints -------------------------------------------------------------
  type Saints = {
    source: string;
    saints: { id: string; nom: string; description: string | null; naissance: number | null; mort: number | null; fetes: string[]; liens: Record<string, string> }[];
    parDate: Record<string, string[]>;
  };
  const saints = () => contenus?.lire<Saints>("saints/saints.json") ?? null;

  app.get("/v1/saints/jour/:date", (c) => {
    const date = c.req.param("date");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return c.json({ error: "bad_request", message: "date attendue au format AAAA-MM-JJ" }, 400);
    const zone = c.req.query("zone") ?? "romain";
    const calendrier = CALENDRIER_DE_ZONE[zone];
    if (!calendrier) return c.json({ error: "bad_request", message: `zone inconnue : ${zone}` }, 400);
    const jour = liturgicalDay(date, calendrier);
    // Le calendrier liturgique (officiel) d'abord, puis les autres saints fêtés ce jour-là.
    const liturgie = [jour.celebration, ...jour.options]
      .filter((x) => x.source !== "temporal")
      .map((x) => ({ celebration: x.id, nom: x.name, rang: x.rank, couleurs: x.colors, empeche: false }));
    // Saints du calendrier général à cette date qui ne sont pas célébrés cette année (dimanche, Carême, etc.).
    const [, mm, jj] = date.split("-").map(Number);
    for (const e of GENERAL_ROMAN_CALENDAR) {
      if (e.month !== mm || e.day !== jj || liturgie.some((l) => l.celebration === e.celebration.id)) continue;
      liturgie.push({ celebration: e.celebration.id, nom: e.celebration.name, rang: e.celebration.rank, couleurs: e.celebration.colors, empeche: true });
    }
    const base = saints();
    const autres = (base?.parDate[date.slice(5)] ?? [])
      .map((id) => base!.saints.find((s) => s.id === id))
      .filter(Boolean);
    return c.json({ date, zone, liturgie, autres, sourceAutres: base?.source ?? null });
  });

  app.get("/v1/saints/:id", (c) => {
    const s = saints()?.saints.find((x) => x.id === c.req.param("id"));
    return s ? c.json(s) : c.json({ error: "introuvable", message: "saint inconnu" }, 404);
  });

  app.get("/v1/saints", (c) => {
    const base = saints();
    if (!base) return c.json(absent("Saints"), 404);
    const q = sansAccent(c.req.query("q") ?? "");
    const liste = q ? base.saints.filter((s) => sansAccent(s.nom).includes(q)) : base.saints;
    return c.json({ source: base.source, nombre: liste.length, saints: liste.slice(0, 200) });
  });

  // --- Prières ------------------------------------------------------------
  app.get("/v1/prieres", (c) =>
    c.json({
      categories: CATEGORIES_PRIERES,
      prieres: PRIERES.map(({ id, titre, categorie }) => ({ id, titre, categorie })),
    }),
  );

  app.get("/v1/prieres/:id", (c) => {
    const p = PRIERES.find((x) => x.id === c.req.param("id"));
    return p ? c.json(p) : c.json({ error: "introuvable", message: "prière inconnue" }, 404);
  });
}
