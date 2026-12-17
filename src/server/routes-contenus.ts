/**
 * Routes des contenus : Bible, magistère, papes, saints, prières.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import type { Hono } from "hono";
import type { LecteurContenus } from "../contenus/depot.js";
import { PAPES, SOURCE_PAPES } from "../donnees/papes.js";
import { CATEGORIES_PRIERES } from "../donnees/prieres.js";
import { liturgicalDay } from "../calendar.js";
import { CALENDRIER_DE_ZONE } from "../calendars.js";
import { GENERAL_ROMAN_CALENDAR } from "../sanctoral.js";
import type { Element, DocumentLu } from "../outils/importer-contenus.js";
import { CONCILES } from "../outils/collecte/conciles.js";
import { ContenusEdites } from "../contenus/edites.js";

interface Options {
  contenus?: LecteurContenus;
  bibles?: LecteurContenus;
  /** Contenus avec les modifications de la console (sinon : données collectées seules). */
  edites?: ContenusEdites;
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

/** Prières de Wikisource retenues après relecture (la collecte ramenait aussi des hymnes nationaux, des chants politiques et des poèmes). */
const PRIERES_WIKISOURCE = new Set([
  "ws-cantique-des-creatures",
  "ws-consecration-a-jesus-christ",
  "ws-hodie-christus-natus-est-bilingue",
  "ws-litanies-du-sacre-coeur-de-jesus",
  "ws-priere-a-jesus-crucifie",
  "ws-priere-de-wessobrunn",
  "ws-priere-scoute",
  "ws-priere-des-chefs-scouts",
  "ws-sainte-mere-de-dieu",
  "ws-jeanne-d-arc-hymne-a-la-sainte-vierge",
]);

const sansAccent = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function routesContenus(app: Hono, options: Options) {
  const edites = options.edites ?? new ContenusEdites(options.contenus, undefined);
  const { contenus } = options;
  const absent = (quoi: string) => ({ error: "contenu_absent", message: `${quoi} : contenus non chargés sur ce serveur (LUXLECTIO_CONTENUS)` });
  const licence = { error: "licence_requise", message: "clé d'API requise pour ce texte" };
  const ID = /^[\w-]{1,120}$/;
  const invalide = { error: "bad_request", message: "identifiant invalide" };
  /** Texte sous droits (AELF, Saint-Siège) : réservé aux clés autorisées. Domaine public et Wikimédia : libres. */
  const sousDroits = (d: { droits?: string; source?: string }) =>
    !/domaine public|CC BY|CC0/i.test(d.droits ?? "") && /©|AELF|Saint-Siège|vatican/i.test(`${d.droits ?? ""} ${d.source ?? ""}`);

  // --- Images (miniatures des saints et des papes) ------------------------
  app.get("/media/*", (c) => {
    const chemin = decodeURIComponent(c.req.path.replace(/^\/media\//, ""));
    if (!/^images\/(saints|papes|fetes)\/[\w.-]+\.(jpg|png|gif|webp|svg)$/i.test(chemin)) return c.notFound();
    const b = contenus?.binaire?.(chemin);
    if (!b) return c.notFound();
    const ext = chemin.split(".").pop()!.toLowerCase();
    const type = { jpg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml" }[ext] ?? "application/octet-stream";
    return c.body(new Uint8Array(b), 200, { "Content-Type": type, "Cache-Control": "public, max-age=604800" });
  });

  // --- Bible --------------------------------------------------------------
  type Edition = { id: string; nom: string; langue: string; droits?: string; source?: string };
  const editions = new Map<string, Edition>([
    ["aelf", { id: "aelf", nom: "Traduction liturgique officielle", langue: "fr" }],
    ["crampon-1923", { id: "crampon-1923", nom: "Bible Augustin Crampon (1923)", langue: "fr" }],
  ]);
  const sources = options.bibles?.lire<{ editions: Edition[] }>("sources.json");
  for (const edition of sources?.editions ?? []) {
    if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(edition.id) && !editions.has(edition.id)) {
      editions.set(edition.id, edition);
    }
  }
  const indexBible = (edition: string) => {
    if (!editions.has(edition)) return null;
    type Index = { livres: { id: string; testament: string }[] };
    const index = edition === "aelf"
      ? contenus?.lire<Index>("bible/aelf/index.json")
      : options.bibles?.lire<Index>(`${edition}/index.json`);
    return index && { ...index, livres: index.livres.map((l) => l.id === "Ps" ? { ...l, testament: "ancien" } : l) };
  };
  app.get("/v1/bibles", (c) => c.json({ editions: [...editions.values()].filter((e) => indexBible(e.id)) }));

  app.get("/v1/bible", (c) => {
    const index = indexBible(c.req.query("edition") ?? "aelf");
    return index ? c.json(index) : c.json(absent("Bible"), 404);
  });

  // Chapitres signalés dans TVTMS (STEPBible.org, CC BY 4.0).
  // https://github.com/STEPBible/STEPBible-Data/tree/master/Versification
  const variantes: Record<string, string> = {
    '1Ch': "5,6,11,12,20",
    '1Co': "7,10,11,13,16",
    '1EsG': "1,2,3,5,6,8",
    '1Jn': "2,5",
    '1M': "1,12,13",
    '1P': "2,3",
    '1R': "2,3,4,5,6,7,8,9,10,11,12,13,14,16,17,18,19,20,21,22",
    '1S': "17,18,20,21,23,24",
    '1Th': "1,2,4,5",
    '1Tm': "6",
    '2Ch': "1,2,13,14,36,37",
    '2Co': "1,2,5,8,10,11,13",
    '2M': "2,12,15",
    '2R': "11,12",
    '2S': "18,19",
    '2Th': "1,2,3",
    '2Tm': "4",
    '3Jn': "1,14",
    '4M': "7,8,12",
    'Ac': "2,3,4,5,7,8,9,11,13,14,15,16,18,19,24,28",
    'Ag': "1,2",
    'Am': "6",
    'Ap': "2,12,13,17,18",
    'Ba': "3,6",
    'Bel': "1",
    'Col': "1,4",
    'Ct': "1,5,6,7",
    'Dn': "3,4,5,6,12,13,14",
    'Dt': "5,12,13,14,22,23,24,28,29",
    'Ep': "1,2,3,5,6",
    'Est': "1,3,4,5,8,9,10,11,12,13,14,15,16",
    'EstG': "1,3,4,5,8,10,11,12,13,14,15,16",
    'Ex': "7,8,20,21,22,25,28,35,36,37,38,39,40",
    'Ez': "2,7,20,21",
    'Ga': "2,5,6",
    'Gn': "2,3,5,6,31,32,36,37,49,50",
    'He': "1,3,7,10,12,13",
    'Is': "2,8,9,45,56,63,64",
    'Jb': "16,22,27,29,33,35,36,38,39,40,41,42",
    'Jdt': "1,2,3,4,5,7,8,9,10,11,13,14,15,16",
    'Jg': "5,21",
    'Jl': "2,3,4",
    'Jn': "1,4,5,6,7,8,9,11,13",
    'Jon': "1,2",
    'Jos': "4,5,6,8,9,10,13,21,24",
    'Jr': "8,9,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51",
    'Lc': "1,4,6,7,8,9,10,14,16,17,19,20,22,23,24",
    'Lv': "5,6,7,14,16,26",
    'Mc': "3,4,6,7,8,9,11,12,13,15,16",
    'Mi': "4,5",
    'Ml': "3,4",
    'Mt': "2,5,6,9,10,12,15,17,18,20,21,23,24,27",
    'Na': "1,2",
    'Nb': "1,6,10,11,12,13,16,17,20,25,26,29,30",
    'Ne': "3,4,7,9,10,12",
    'Os': "1,2,6,11,12,13,14",
    'Ph': "1,2,3,4",
    'Phm': "1",
    'Pr': "4,18,19,20",
    'Ps': "2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119,120,121,122,123,124,125,126,127,128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,144,145,146,147,151",
    'Ps151': "1",
    'Qo': "4,5,6,7",
    'Rm': "1,3,5,7,9,14,16",
    'Sg': "2,5,6,9,11,12,17,19",
    'Si': "1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51",
    'So': "2,3",
    'Sus': "1",
    'Tb': "1,2,3,4,5,6,7,8,9,10,11,13,14",
    'Tt': "3",
    'Za': "1,2,3,4",
  };
  const livresARevoir = new Set(["Ps", "Est", "Dn", "Jr", "Ba", "Tb", "Si", "Jdt", "1M", "2M"]);
  type ChapitreBiblique = { versets?: { n: string; texte: string }[] };
  const numeros = (texte: ChapitreBiblique) => (texte.versets ?? [])
    .filter((verset) => verset.texte.trim())
    .map((verset) => verset.n);
  const comparaisons = (edition: string, livre: string, chapitre: string, texte: ChapitreBiblique) => {
    if (edition !== "aelf" && edition !== "crampon-1923") return [];
    const numero = Number(chapitre);
    const hebreu = edition === "aelf" ? (
      numero <= 8 ? numero : numero >= 10 && numero <= 112 ? numero + 1
        : numero >= 116 && numero <= 145 ? numero + 1 : numero >= 148 ? numero : null
    ) : numero;
    const latin = hebreu === null ? null : hebreu <= 8 ? hebreu
      : hebreu >= 11 && hebreu <= 113 || hebreu >= 117 && hebreu <= 146 ? hebreu - 1
      : hebreu >= 148 ? hebreu : null;
    const psautier = livre === "Ps" && hebreu === 23;
    const relu = psautier ? ["1", "2", "3", "4", "5", "6"]
      : livre === "Jn" && chapitre === "1" || livre === "Gn" && chapitre === "1" ? ["1", "2", "3"]
      : edition === "aelf" && livre === "Jr" && chapitre === "10" ? ["11"] : [];
    const divergent = livresARevoir.has(livre) || variantes[livre]?.split(",").includes(chapitre);
    const originaux = numeros(texte);
    const resultats: { edition: string; nom: string; chapitre: string; versets: string[]; correspondances?: Record<string, string> }[] = [];
    for (const id of ["wlc", "sblgnt", "septante-swete", "vulgate-clementine"]) {
      const fiche = editions.get(id);
      if (!fiche) continue;
      function ajouter(cible: string, debut: number, fin: number, decalage: number) {
        const source = options.bibles?.lire<ChapitreBiblique>(`${id}/${livre}/${cible}.json`);
        if (!source) return;
        const disponibles = numeros(source);
        const versets = originaux.filter(n => /^\d+$/.test(n) && Number(n) >= debut && Number(n) <= fin);
        if (!versets.length || !versets.every(n => disponibles.includes(String(Number(n) + decalage)))) return;
        const correspondances = Object.fromEntries(versets.map(n => [n, String(Number(n) + decalage)]));
        const entree = resultats.find(r => r.edition === id && r.chapitre === cible);
        if (entree) {
          entree.versets.push(...versets);
          Object.assign(entree.correspondances ??= {}, correspondances);
        } else {
          resultats.push({ edition: id, nom: fiche!.nom, chapitre: cible, versets, correspondances });
        }
      }
      const traductionAncienne = id === "septante-swete" || id === "vulgate-clementine";
      if (livre === "Ps" && id !== "sblgnt") {
        const parties: Record<string, [string, string, number, number, number]> = {
          "9A": ["9", "9", 1, 21, 0],
          "9B": ["10", "9", 1, 18, 21],
          "113A": ["114", "113", 1, 8, 0],
          "113B": ["115", "113", 1, 18, 8],
          "114": ["116", "114", 1, 9, 0],
          "115": ["116", "115", 10, 19, -9],
          "146": ["147", "146", 1, 11, 0],
          "147": ["147", "147", 12, 20, -11],
        };
        const partie = edition === "aelf" ? parties[chapitre] : undefined;
        if (partie) {
          const [hebreu, latin, debut, fin, decalage] = partie;
          if (originaux.length === fin - debut + 1) ajouter(id === "wlc" ? hebreu : latin, debut, fin, id === "wlc" ? 0 : decalage);
          continue;
        }
        if (edition === "crampon-1923" && [9, 10, 114, 115, 116, 147].includes(numero)) {
          if (id === "wlc") ajouter(chapitre, 1, originaux.length, 0);
          else if (numero === 9 || numero === 10) ajouter("9", 1, originaux.length, numero === 10 ? 21 : 0);
          else if (numero === 114 || numero === 115) ajouter("113", 1, originaux.length, numero === 115 ? 8 : 0);
          else if (numero === 116) {
            ajouter("114", 1, 9, 0);
            ajouter("115", 10, 19, -9);
          } else {
            ajouter("146", 1, 11, 0);
            ajouter("147", 12, 20, -11);
          }
          continue;
        }
      }
      if (livre === "Gn" && numero === 50 && originaux.length === 26) {
        if (id === "vulgate-clementine") {
          ajouter("50", 1, 22, 0);
          ajouter("50", 23, 26, -1);
        } else ajouter("50", 1, 26, 0);
        continue;
      }
      if (livre === "Ex" && (numero === 7 || numero === 8)) {
        if (numero === 7 && originaux.length === 29) {
          if (traductionAncienne) {
            ajouter("7", 1, 25, 0);
            ajouter("8", 26, 29, -25);
          } else ajouter("7", 1, 29, 0);
        }
        if (numero === 8 && originaux.length === 28) ajouter("8", 1, 28, traductionAncienne ? 4 : 0);
        continue;
      }
      if (livre === "Ml" && numero === 3 && traductionAncienne && originaux.length === 24) {
        ajouter("3", 1, 18, 0);
        ajouter("4", 19, 24, -18);
        continue;
      }
      if (livre === "Jl" && traductionAncienne && (numero === 3 || numero === 4)) {
        if (numero === 3 && originaux.length === 5) ajouter("2", 1, 5, 27);
        if (numero === 4 && originaux.length === 21) ajouter("3", 1, 21, 0);
        continue;
      }
      const cible = livre === "Ps" ? (id === "wlc" ? hebreu : latin)?.toString() : chapitre;
      if (!cible) continue;
      const source = options.bibles?.lire<ChapitreBiblique>(`${id}/${livre}/${cible}.json`);
      if (!source) continue;
      const versetsSource = numeros(source);
      const psaumeSansFusion = livre === "Ps" && hebreu !== null && latin !== null;
      const memeSuite = (!divergent || psaumeSansFusion) && originaux.length > 0
        && originaux.length === versetsSource.length
        && originaux.every((n, i) => /^\d+$/.test(n) && n === versetsSource[i]);
      const versets = memeSuite ? originaux : relu.filter((n) => originaux.includes(n) && versetsSource.includes(n));
      if (versets.length) resultats.push({ edition: id, nom: fiche.nom, chapitre: cible, versets });
    }
    return resultats;
  };

  app.get("/v1/bible/:livre/:chapitre", (c) => {
    const edition = c.req.query("edition") ?? "aelf";
    if (edition !== "aelf") {
      const fiche = editions.get(edition);
      const { livre, chapitre } = c.req.param();
      if (!fiche || !/^[A-Za-z0-9]{1,6}$/.test(livre) || !/^\d{1,3}$/.test(chapitre)) return c.json(invalide, 400);
      const texte = options.bibles?.lire<ChapitreBiblique>(`${edition}/${livre}/${chapitre}.json`);
      return texte ? c.json({ ...texte, versionComparaisons: 2, comparaisons: comparaisons(edition, livre, chapitre, texte) }) : c.json(absent(fiche.nom), 404);
    }
    if (!options.autorise(c.req.header("x-api-key"))) return c.json(licence, 401);
    const { livre, chapitre } = c.req.param();
    if (!/^[\w]{1,5}$/.test(livre) || !/^\w{1,4}$/.test(chapitre)) return c.json({ error: "bad_request", message: "livre ou chapitre invalide" }, 400);
    const ch = edites.chapitreBible(livre, chapitre);
    if (!ch) return c.json({ error: "introuvable", message: `Pas de chapitre ${livre} ${chapitre}` }, 404);
    return c.json({ ...(ch as object), versionComparaisons: 2, comparaisons: comparaisons(edition, livre, chapitre, ch as ChapitreBiblique), traduction: "AELF", mention: "Bible liturgique © AELF, Paris." });
  });

  // --- Magistère ----------------------------------------------------------
  app.get("/v1/magistere", (c) =>
    c.json({
      documents: Object.entries(DOCUMENTS_NUMEROTES).map(([id, titre]) => ({ id, titre, disponible: !!contenus?.lire(`magistere/${id}.json`) })),
      concile: { id: "vatican-ii", titre: "Concile Vatican II", disponible: !!contenus?.lire("magistere/vatican-ii/index.json") },
      conciles: { route: "/v1/conciles", nombre: CONCILES.length },
      doctrineFoi: { route: "/v1/magistere/doctrine-foi", disponible: !!contenus?.lire("magistere/doctrine-foi/index.json") },
      papes: { route: "/v1/papes", nombre: PAPES.length },
    }),
  );

  app.get("/v1/magistere/vatican-ii", (c) => {
    const index = contenus?.lire("magistere/vatican-ii/index.json");
    return index ? c.json(index) : c.json(absent("Vatican II"), 404);
  });

  app.get("/v1/magistere/presentations", (c) => c.json(PRESENTATIONS_MAGISTERE));

  app.get("/v1/magistere/vatican-ii/:id", (c) => {
    if (!options.autorise(c.req.header("x-api-key"))) return c.json(licence, 401);
    const id = c.req.param("id");
    if (!/^[\w-]+$/.test(id)) return c.json({ error: "bad_request", message: "identifiant invalide" }, 400);
    const doc = contenus?.lire(`magistere/vatican-ii/${id}.json`);
    return doc ? c.json(doc) : c.json({ error: "introuvable", message: "document inconnu" }, 404);
  });

  app.get("/v1/magistere/doctrine-foi", (c) => {
    const documents = edites.documents("doctrine");
    if (!contenus?.lire("magistere/doctrine-foi/index.json") && documents.length === 0) return c.json(absent("Dicastère pour la Doctrine de la Foi"), 404);
    return c.json({ titre: "Dicastère pour la Doctrine de la Foi", documents: documents.map(({ origine: _o, ...d }) => d) });
  });

  app.get("/v1/magistere/doctrine-foi/:id", (c) => {
    if (!options.autorise(c.req.header("x-api-key"))) return c.json(licence, 401);
    const id = c.req.param("id");
    if (!ID.test(id)) return c.json(invalide, 400);
    const doc = edites.document("doctrine", id);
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
  type FicheDoc = { id: string; titre: string; genre?: string; date?: string; langue?: string };
  type FichePape = Record<string, unknown> & { image?: { local?: string; miniature?: string }; description?: string; ecrits?: number };
  const documentsDe = (id: string) => edites.documents(`papes_${id}`) as FicheDoc[];
  const fichePape = (id: string) => edites.fichePape(id) as FichePape | null;
  const ecritsDe = (auteur: string) => edites.documents(`ecrits_${auteur}`).map(({ id, titre, langue, url }) => ({ id, titre, langue, url }));
  const portrait = (im?: { local?: string; miniature?: string }) => (im?.local ? `/media/${im.local}` : im?.miniature);

  app.get("/v1/papes", (c) =>
    c.json({
      source: SOURCE_PAPES,
      nombre: PAPES.length,
      papes: PAPES.map((p) => {
        const f = fichePape(p.id);
        return { ...p, dossierDocuments: undefined, documents: documentsDe(p.id).length, ecrits: ecritsDe(`pape-${p.id}`).length, portrait: portrait(f?.image), description: f?.description };
      }),
    }),
  );

  app.get("/v1/papes/:id", (c) => {
    const pape = PAPES.find((p) => p.id === c.req.param("id") || String(p.numero) === c.req.param("id"));
    if (!pape) return c.json({ error: "introuvable", message: "pape inconnu" }, 404);
    const tous = documentsDe(pape.id);
    const genres: Record<string, number> = {};
    for (const d of tous) genres[d.genre ?? "Document"] = (genres[d.genre ?? "Document"] ?? 0) + 1;
    const genre = c.req.query("genre");
    const q = sansAccent(c.req.query("q") ?? "");
    const filtres = tous.filter((d) => (!genre || d.genre === genre) && (!q || sansAccent(d.titre).includes(q)));
    const page = Math.max(1, Number(c.req.query("page") ?? 1) || 1);
    const parPage = 100;
    const f = fichePape(pape.id) ?? {};
    const { biographie, biographieVatican, ...fiche } = f as FichePape & { biographie?: unknown; biographieVatican?: unknown };
    return c.json({
      ...pape,
      dossierDocuments: undefined,
      ...fiche,
      portrait: portrait(f.image),
      biographie: biographie ?? null,
      biographieVatican: biographieVatican && options.autorise(c.req.header("x-api-key")) ? biographieVatican : biographieVatican ? { restreint: true } : null,
      genres,
      totalDocuments: tous.length,
      documentsTrouves: filtres.length,
      page,
      pages: Math.max(1, Math.ceil(filtres.length / parPage)),
      documents: filtres.slice((page - 1) * parPage, page * parPage),
      ecrits: ecritsDe(`pape-${pape.id}`),
      citations: citationsDe(pape.id),
    });
  });

  app.get("/v1/papes/:id/documents/:doc", (c) => {
    if (!options.autorise(c.req.header("x-api-key"))) return c.json(licence, 401);
    const { id, doc } = c.req.param();
    if (!ID.test(id) || !ID.test(doc)) return c.json(invalide, 400);
    const d = edites.document(`papes_${id}`, doc);
    return d ? c.json(d) : c.json({ error: "introuvable", message: "document inconnu" }, 404);
  });

  app.get("/v1/papes/:id/ecrits/:oeuvre", (c) => {
    const { id, oeuvre } = c.req.param();
    if (!ID.test(id) || !ID.test(oeuvre)) return c.json(invalide, 400);
    const d = edites.document(`ecrits_pape-${id}`, oeuvre) as DocumentLu | null;
    if (!d) return c.json({ error: "introuvable", message: "écrit inconnu" }, 404);
    if (sousDroits(d) && !options.autorise(c.req.header("x-api-key"))) return c.json(licence, 401);
    return c.json(d);
  });

  // --- Conciles -----------------------------------------------------------
  app.get("/v1/conciles", (c) => {
    const index = contenus?.lire<{ conciles: Record<string, unknown>[] }>("conciles/index.json");
    const parId = new Map((index?.conciles ?? []).map((x) => [x.id as string, x]));
    return c.json({
      nombre: CONCILES.length,
      note: "Les 21 conciles œcuméniques reconnus par l'Église catholique.",
      conciles: CONCILES.map((k) => ({ numero: k.numero, id: k.id, nom: k.nom, dates: k.dates, lieu: k.lieu, papes: k.papes, documents: (parId.get(k.id)?.documents as number) ?? 0 })),
    });
  });

  app.get("/v1/conciles/:id", (c) => {
    const k = CONCILES.find((x) => x.id === c.req.param("id") || String(x.numero) === c.req.param("id"));
    if (!k) return c.json({ error: "introuvable", message: "concile inconnu" }, 404);
    const fiche = contenus?.lire<Record<string, unknown>>(`conciles/${k.id}/index.json`);
    const documents = edites.documents(`conciles_${k.id}`).map(({ origine: _o, ...d }) => d);
    return c.json({ ...k, motsCles: undefined, histoire: edites.histoireConcile(k.id, fiche?.histoire), documents });
  });

  app.get("/v1/conciles/:id/:doc", (c) => {
    const { id, doc } = c.req.param();
    if (!ID.test(id) || !ID.test(doc)) return c.json(invalide, 400);
    const d = edites.document(`conciles_${id}`, doc) as DocumentLu | null;
    if (!d) return c.json({ error: "introuvable", message: "document inconnu" }, 404);
    if (sousDroits(d) && !options.autorise(c.req.header("x-api-key"))) return c.json(licence, 401);
    return c.json(d);
  });

  // --- Saints -------------------------------------------------------------
  type Saint = {
    id: string;
    nom: string;
    description: string | null;
    statut?: string;
    naissance: string | number | null;
    mort: string | number | null;
    fetes: string[];
    image?: { local?: string; miniature?: string; auteur?: string; licence?: string; page?: string };
    biographie?: boolean;
    ecrits?: number;
    liens: Record<string, string>;
  };
  type Saints = { source: string; saints: Saint[]; parDate: Record<string, string[]> };
  const avecPortrait = (s: Saint) => ({ ...s, portrait: portrait(s.image) });
  const saints = () => edites.saints() as Saints | null;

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
      .filter((s): s is Saint => !!s)
      .map(avecPortrait);
    return c.json({ date, zone, liturgie, autres, sourceAutres: base?.source ?? null });
  });

  app.get("/v1/saints/:id", (c) => {
    const s = saints()?.saints.find((x) => x.id === c.req.param("id"));
    if (!s) return c.json({ error: "introuvable", message: "saint inconnu" }, 404);
    const biographie = edites.biographieSaint(s as never);
    return c.json({ ...avecPortrait(s), biographie, ecrits: ecritsDe(s.id), citations: citationsDe(s.id) });
  });

  app.get("/v1/saints/:id/ecrits/:oeuvre", (c) => {
    const { id, oeuvre } = c.req.param();
    if (!ID.test(id) || !ID.test(oeuvre)) return c.json(invalide, 400);
    const d = edites.document(`ecrits_${id}`, oeuvre) as DocumentLu | null;
    if (!d) return c.json({ error: "introuvable", message: "écrit inconnu" }, 404);
    if (sousDroits(d) && !options.autorise(c.req.header("x-api-key"))) return c.json(licence, 401);
    return c.json(d);
  });

  app.get("/v1/saints", (c) => {
    const base = saints();
    if (!base) return c.json(absent("Saints"), 404);
    const q = sansAccent(c.req.query("q") ?? "");
    const statut = c.req.query("statut");
    const liste = base.saints.filter((s) => (!q || sansAccent(s.nom).includes(q)) && (!statut || s.statut === statut));
    const page = Math.max(1, Number(c.req.query("page") ?? 1) || 1);
    return c.json({ source: base.source, nombre: liste.length, total: base.saints.length, page, saints: liste.slice((page - 1) * 100, page * 100).map(avecPortrait) });
  });

  // --- Citations ----------------------------------------------------------
  type Cit = { id: string; auteur: string; auteurNom: string; type: string; texte: string; reference: string; oeuvre?: string; source: string; licence: string };
  const citations = () => edites.citations() as { source: string; citations: Cit[] } | null;
  const citationsDe = (auteur: string) => citations()?.citations.filter((x) => x.auteur === auteur) ?? [];
  /** Choix stable pour une date : la même citation toute la journée. */
  const auHasard = <T>(liste: T[], graine: string): T | undefined => {
    let h = 2166136261;
    for (const ch of graine) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return liste[Math.abs(h) % Math.max(1, liste.length)];
  };

  app.get("/v1/citations", (c) => {
    const base = citations();
    if (!base) return c.json(absent("Citations"), 404);
    const q = sansAccent(c.req.query("q") ?? "");
    const auteur = c.req.query("auteur");
    const liste = base.citations.filter((x) => (!auteur || x.auteur === auteur) && (!q || sansAccent(x.texte + " " + x.auteurNom).includes(q)));
    const page = Math.max(1, Number(c.req.query("page") ?? 1) || 1);
    return c.json({ source: base.source, nombre: liste.length, page, citations: liste.slice((page - 1) * 50, page * 50) });
  });

  app.get("/v1/citations/aleatoire", (c) => {
    const base = citations();
    if (!base?.citations.length) return c.json(absent("Citations"), 404);
    return c.json(base.citations[Math.floor(Math.random() * base.citations.length)]);
  });

  app.get("/v1/citations/jour/:date", (c) => {
    const date = c.req.param("date");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return c.json({ error: "bad_request", message: "date attendue au format AAAA-MM-JJ" }, 400);
    const base = citations();
    if (!base?.citations.length) return c.json(absent("Citations"), 404);
    // De préférence un saint fêté ce jour-là ; sinon n'importe quel auteur.
    const fetes = new Set(saints()?.parDate[date.slice(5)] ?? []);
    const duJour = base.citations.filter((x) => fetes.has(x.auteur));
    const choix = auHasard(duJour.length ? duJour : base.citations, date)!;
    return c.json({ date, saintDuJour: duJour.length > 0, ...choix });
  });

  // --- Prières ------------------------------------------------------------
  /** Langue d'une prière du Saint-Siège, d'après son adresse (…/content/<pape>/<langue>/…). */
  const langueDe = (p: { url?: unknown }): string => (typeof p.url === "string" ? (/\/content\/[^/]+\/([a-z]{2})\//.exec(p.url)?.[1] ?? "fr") : "fr");
  /**
   * Prières publiques : en français (jamais de traduction automatique) et, pour la collecte de
   * Wikisource, seulement les vraies prières chrétiennes (la collecte ramenait aussi des hymnes
   * nationaux, des chants politiques et des poèmes).
   */
  const publique = (p: { id: string; url?: unknown }) => langueDe(p) === "fr" && (!p.id.startsWith("ws-") || PRIERES_WIKISOURCE.has(p.id));
  const prieresFrancaises = () => edites.prieres().filter(publique);

  app.get("/v1/prieres", (c) => {
    const toutes = c.req.query("langues") === "toutes" ? edites.prieres() : prieresFrancaises();
    const categories: Record<string, string> = { ...CATEGORIES_PRIERES };
    for (const p of toutes) categories[p.categorie] ??= p.categorie;
    const q = sansAccent(c.req.query("q") ?? "");
    const liste = toutes.map(({ id, titre, categorie }) => ({ id, titre, categorie })).filter((p) => !q || sansAccent(p.titre).includes(q));
    return c.json({ categories, nombre: liste.length, prieres: liste });
  });

  app.get("/v1/prieres/:id", (c) => {
    const k = edites.prieres().find((x) => x.id === c.req.param("id") && (x.id.startsWith("ws-") ? PRIERES_WIKISOURCE.has(x.id) : true));
    if (!k) return c.json({ error: "introuvable", message: "prière inconnue" }, 404);
    if (sousDroits({ droits: k.droits, source: k.source }) && !options.autorise(c.req.header("x-api-key"))) return c.json(licence, 401);
    const { origine: _o, ...p } = k;
    return c.json({ ...p, langue: langueDe(p), reference: p.reference ?? ([p.source, p.droits].filter(Boolean).join(" — ") || undefined) });
  });

  // --- Recherche globale ---------------------------------------------------------
  /** Sans accents ni majuscules, pour comparer. */
  const plat = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  app.get("/v1/recherche", (c) => {
    const q = plat((c.req.query("q") ?? "").trim());
    if (q.length < 2) return c.json({ error: "bad_request", message: "paramètre q obligatoire (2 caractères au moins)" }, 400);
    const max = Math.min(Math.max(Number(c.req.query("limite") ?? 10) || 10, 1), 50);
    const mots = q.split(/\s+/).filter(Boolean);
    const trouve = (...champs: (string | undefined | null)[]) => {
      const t = plat(champs.filter(Boolean).join(" "));
      return mots.every((m) => t.includes(m));
    };
    const garder = <T,>(liste: T[]) => ({ nombre: liste.length, resultats: liste.slice(0, max) });

    const lesSaints = (saints()?.saints ?? []).filter((x) => trouve(x.nom, x.description)).map((x) => ({ id: x.id, nom: x.nom, fetes: x.fetes, route: `/v1/saints/${x.id}` }));
    const papes = PAPES.filter((p) => trouve(p.nom, p.id)).map((p) => ({ id: p.id, nom: p.nom, numero: p.numero, route: `/v1/papes/${p.id}` }));
    const prieres = prieresFrancaises().filter((p) => trouve(p.titre, p.categorie)).map((p) => ({ id: p.id, titre: p.titre, categorie: p.categorie, route: `/v1/prieres/${p.id}` }));
    const citations = (edites.citations()?.citations ?? []).filter((x) => trouve(x.texte, x.auteurNom)).map((x) => ({ id: x.id, auteur: x.auteurNom, texte: x.texte, reference: x.reference }));
    const index = options.contenus?.lire<{ livres: { id: string; nom: string; chapitres: string[] }[] }>("bible/aelf/index.json");
    const livres = (index?.livres ?? []).filter((l) => trouve(l.nom, l.id)).map((l) => ({ id: l.id, nom: l.nom, chapitres: l.chapitres.length, route: `/v1/bible/${l.id}/${l.chapitres[0] ?? "1"}` }));
    const documents: { collection: string; id: string; titre: string; date?: string; route: string }[] = [];
    for (const p of PAPES.filter((x) => x.dossierDocuments)) {
      for (const d of edites.documents(`papes_${p.id}`)) if (trouve(String(d.titre ?? ""))) documents.push({ collection: p.nom, id: String(d.id), titre: String(d.titre), date: d.date as string | undefined, route: `/v1/papes/${p.id}/documents/${d.id}` });
    }
    for (const d of edites.documents("doctrine")) if (trouve(String(d.titre ?? ""))) documents.push({ collection: "Doctrine de la Foi", id: String(d.id), titre: String(d.titre), date: d.date as string | undefined, route: `/v1/magistere/doctrine-foi/${d.id}` });

    return c.json({
      q: c.req.query("q"),
      saints: garder(lesSaints),
      papes: garder(papes),
      prieres: garder(prieres),
      citations: garder(citations),
      bible: garder(livres),
      documents: garder(documents),
    });
  });
}
import { PRESENTATIONS_MAGISTERE } from "../contenus/presentations.js";
