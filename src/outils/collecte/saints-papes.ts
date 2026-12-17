/**
 * Saints, bienheureux et papes : fiche (Wikidata), biographie (Wikipédia), image (Commons),
 * écrits (Wikisource).
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { join } from "node:path";
import { PAPES } from "../../donnees/papes.js";
import { ecrireJson, enParallele, Http, journal, lireJsonSi, slug } from "./http.js";
import {
  biographieWikipedia,
  collecterEcrits,
  dateWikidata,
  entites,
  type Entite,
  type FicheEcrit,
  type ImageCommons,
  imagesCommons,
  itemDe,
  jourDepuisLibelle,
  libelle,
  qid,
  sparql,
  telechargerMiniature,
  valeurs,
} from "./wikimedia.js";

export interface OptionsPersonnes {
  limite?: number;
  images: boolean;
  biographies: boolean;
  ecrits: boolean;
  maxOeuvres: number;
  maxPagesParOeuvre: number;
}

const STATUTS: Record<string, string> = { Q43115: "saint", Q51626: "bienheureux" };
export const NON_CATHOLIQUE = /orthodoxe|anglican|luth[ée]rien|copte|arm[ée]nienne apostolique|syriaque orthodoxe|assyrienne|[ée]piscopal|[ée]glise d'angleterre|protestant|r[ée]form[ée]e|vieille-catholique|mormon/i;

/** Église catholique et principales Églises catholiques orientales (Wikidata). */
export const EGLISES_CATHOLIQUES = new Set(["Q9592", "Q1690991", "Q841208", "Q578227", "Q1342012", "Q838306", "Q1338133"]);

export interface FicheSaint {
  id: string;
  nom: string;
  description: string | null;
  statut: string;
  naissance: string | null;
  mort: string | null;
  fetes: string[];
  image?: ImageCommons;
  wikipedia?: string;
  wikisource?: string;
  biographie: boolean;
  ecrits: number;
  liens: { wikidata: string };
}

async function imagesEtMiniatures(http: Http, sortie: string, dossier: string, parId: Map<string, string>, telecharger: boolean) {
  const infos = await imagesCommons(http, [...parId.values()]);
  const res = new Map<string, ImageCommons>();
  const liste = [...parId];
  await enParallele(liste, 4, async ([id, fichier]) => {
    const im = infos.get(fichier);
    if (!im) return;
    if (telecharger) im.local = await telechargerMiniature(http, sortie, dossier, slug(id), im);
    res.set(id, im);
  });
  return res;
}

export async function collecterSaints(http: Http, sortie: string, o: OptionsPersonnes) {
  journal("Saints — liste Wikidata (saints et bienheureux)");
  const lignes = await sparql(
    http,
    `SELECT ?s ?statut (GROUP_CONCAT(DISTINCT ?par; separator="|") AS ?pars) WHERE {
       ?s p:P411 ?st . ?st ps:P411 ?statut . VALUES ?statut { wd:Q43115 wd:Q51626 }
       OPTIONAL { ?st pq:P1027 ?par }
     } GROUP BY ?s ?statut`,
  );
  if (lignes.length === 0) {
    console.warn("  ! Wikidata n'a rien renvoyé (service saturé ?). Relancez plus tard : le cache garde ce qui est fait.");
    return null;
  }
  const declarations = new Map<string, { statut: string; pars: string[] }[]>();
  for (const l of lignes) {
    const id = qid(l.s!);
    if (!/^Q\d+$/.test(id)) continue;
    if (!declarations.has(id)) declarations.set(id, []);
    declarations.get(id)!.push({ statut: qid(l.statut!), pars: (l.pars ?? "").split("|").filter(Boolean).map(qid) });
  }
  // Libellés des autorités qui ont conféré le titre, pour écarter les saints d'autres Églises seulement.
  const autorites = await entites(http, [...new Set([...declarations.values()].flat().flatMap((d) => d.pars))]);
  const catholique = (d: { pars: string[] }) => d.pars.length === 0 || d.pars.some((p) => !NON_CATHOLIQUE.test(libelle(autorites.get(p))));
  let ids = [...declarations].filter(([, ds]) => ds.some(catholique)).map(([id]) => id);
  journal(`   ${declarations.size} fiches Wikidata, ${ids.length} retenues (titre conféré par l'Église catholique ou sans précision)`);
  if (o.limite) ids = ids.slice(0, o.limite);

  const fiches = await entites(http, ids);
  const jours = await entites(http, [...new Set([...fiches.values()].flatMap((e) => valeurs(e, "P841").map(itemDe).filter((x): x is string => !!x)))]);

  const saints: FicheSaint[] = [];
  const fichierImage = new Map<string, string>();
  for (const id of ids) {
    const e = fiches.get(id);
    if (!e) continue;
    const ds = declarations.get(id)!.filter(catholique);
    // Sans autorité précisée, on ne garde que les saints de l'Église indivise (avant 1054)
    // ou ceux que Wikidata dit vénérés par l'Église catholique (P1049) : sinon, un saint
    // reconnu seulement par une Église orthodoxe ou anglicane passerait.
    if (ds.every((d) => d.pars.length === 0)) {
      const annee = Number((dateWikidata(valeurs(e, "P570")[0]) ?? "").replace(/^-/, "").slice(0, 4)) || null;
      const veneres = valeurs(e, "P1049").map(itemDe);
      const parLEglise = veneres.some((v) => v && EGLISES_CATHOLIQUES.has(v));
      const autreEglise = veneres.length > 0 && !parLEglise;
      if (autreEglise || (!parLEglise && (annee === null || annee >= 1054))) continue;
    }
    const statut = ds.some((d) => d.statut === "Q43115") ? "saint" : STATUTS[ds[0]!.statut] ?? "bienheureux";
    const fetes = [...new Set(valeurs(e, "P841").map((v) => jourDepuisLibelle(libelle(jours.get(itemDe(v) ?? "")))).filter((x): x is string => !!x))];
    const image = valeurs(e, "P18")[0]?.mainsnak.datavalue?.value as string | undefined;
    if (image) fichierImage.set(id, image);
    saints.push({
      id,
      nom: libelle(e),
      description: e.descriptions?.fr?.value ?? null,
      statut,
      naissance: dateWikidata(valeurs(e, "P569")[0]) ?? null,
      mort: dateWikidata(valeurs(e, "P570")[0]) ?? null,
      fetes,
      wikipedia: e.sitelinks?.frwiki?.title,
      wikisource: e.sitelinks?.frwikisource?.title,
      biographie: false,
      ecrits: 0,
      liens: { wikidata: `https://www.wikidata.org/wiki/${id}` },
    });
  }
  journal(`   ${saints.length} fiches, ${fichierImage.size} avec image, ${saints.filter((s) => s.wikipedia).length} avec un article Wikipédia`);

  journal("Saints — images (Commons)");
  const images = await imagesEtMiniatures(http, sortie, "saints", fichierImage, o.images);
  for (const s of saints) {
    const im = images.get(s.id);
    if (im) s.image = im;
  }

  if (o.biographies) {
    journal("Saints — biographies (Wikipédia)");
    const avecArticle = saints.filter((s) => s.wikipedia);
    let n = 0;
    await enParallele(avecArticle, 4, async (s) => {
      const chemin = join(sortie, "saints", "biographies", `${s.id}.json`);
      const deja = lireJsonSi(chemin);
      if (!deja) {
        const b = await biographieWikipedia(http, s.wikipedia!);
        if (!b) return;
        ecrireJson(chemin, { id: s.id, nom: s.nom, ...b });
      }
      s.biographie = true;
      if (++n % 250 === 0) journal(`   ${n} / ${avecArticle.length}`);
    });
  }

  if (o.ecrits) {
    const auteurs = saints.filter((s) => s.wikisource);
    journal(`Saints — écrits (Wikisource) : ${auteurs.length} auteurs`);
    await enParallele(auteurs, 2, async (s) => {
      const f = await collecterEcrits(http, sortie, s.id, s.nom, [{ langue: "fr", page: s.wikisource! }], o);
      s.ecrits = f.length;
      if (f.length) journal(`   ${s.nom} : ${f.length} œuvres`);
    });
  }

  const parDate: Record<string, string[]> = {};
  for (const s of saints) for (const f of s.fetes) (parDate[f] ??= []).push(s.id);
  saints.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  ecrireJson(join(sortie, "saints", "saints.json"), {
    source: "Wikidata (CC0) ; biographies Wikipédia (CC BY-SA 4.0) ; images Wikimedia Commons (licence propre à chaque image) ; écrits Wikisource",
    note: "Saints et bienheureux reconnus par l'Église catholique (ou sans précision de l'autorité) d'après Wikidata. Le calendrier liturgique officiel est donné par le moteur.",
    collecte: new Date().toISOString(),
    saints,
    parDate,
  });
  return {
    saints: saints.length,
    images: saints.filter((s) => s.image).length,
    biographies: saints.filter((s) => s.biographie).length,
    auteurs: saints.filter((s) => s.ecrits > 0).length,
    oeuvres: saints.reduce((n, s) => n + s.ecrits, 0),
  };
}

// ---------------------------------------------------------------------------
// Papes

const sansAccents = (t: string) =>
  t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s*\(.*\)$/, "").replace(/^saint\s+/, "").replace(/\s+/g, " ").trim();

/** Dernière année citée dans un texte de date de la liste du Vatican (« 2,12.III.1939 » → 1939, « 64 ou 67 » → 64). */
export function anneeDe(t: string | null): number | null {
  if (!t) return null;
  const tous = [...t.matchAll(/(?:^|[.\s,])(\d{2,4})(?![\d.])/g)].map((m) => Number(m[1]));
  return tous.length ? (t.includes(" ou ") ? tous[0]! : tous.at(-1)!) : null;
}

export async function collecterFichesPapes(http: Http, sortie: string, o: OptionsPersonnes) {
  journal("Papes — Wikidata");
  const lignes = await sparql(
    http,
    `SELECT ?p ?nom ?fin WHERE {
       ?p p:P39 ?st . ?st ps:P39 wd:Q19546 .
       OPTIONAL { ?st pq:P582 ?fin }
       OPTIONAL { ?p rdfs:label ?nom FILTER(LANG(?nom) = "fr") }
     }`,
  );
  const candidats = lignes.map((l) => ({ id: qid(l.p!), nom: sansAccents(l.nom ?? ""), fin: l.fin ? Number(/^-?(\d+)/.exec(l.fin)?.[1]) : null }));
  const choix = new Map<string, string>();
  for (const pape of PAPES) {
    const nom = sansAccents(pape.nom);
    const fin = pape.enCours ? null : anneeDe(pape.fin);
    const memeNom = candidats.filter((c) => c.nom === nom);
    const parFin = memeNom.filter((c) => (fin === null ? c.fin === null : c.fin !== null && Math.abs(c.fin - fin) <= 1));
    const trouve = parFin[0] ?? (memeNom.length === 1 ? memeNom[0] : undefined) ?? candidats.find((c) => fin !== null && c.fin === fin && c.nom.startsWith(nom.split(" ")[0]!));
    if (trouve) choix.set(pape.id, trouve.id);
  }
  journal(`   ${choix.size} / ${PAPES.length} papes reconnus sur Wikidata`);
  const fiches = await entites(http, [...new Set(choix.values())]);
  const fichierImage = new Map<string, string>();
  for (const [id, q] of choix) {
    const im = valeurs(fiches.get(q) ?? ({} as Entite), "P18")[0]?.mainsnak.datavalue?.value as string | undefined;
    if (im) fichierImage.set(id, im);
  }
  const images = await imagesEtMiniatures(http, sortie, "papes", fichierImage, o.images);

  let bios = 0;
  let oeuvres = 0;
  await enParallele(PAPES, 3, async (pape) => {
    const q = choix.get(pape.id);
    const e = q ? fiches.get(q) : undefined;
    const chemin = join(sortie, "papes", `${pape.id}.json`);
    const existante = lireJsonSi<Record<string, unknown>>(chemin) ?? {};
    const fiche: Record<string, unknown> = {
      ...existante,
      id: pape.id,
      wikidata: q,
      nomCivil: e?.labels?.la?.value,
      description: e?.descriptions?.fr?.value,
      naissance: e ? dateWikidata(valeurs(e, "P569")[0]) : undefined,
      mort: e ? dateWikidata(valeurs(e, "P570")[0]) : undefined,
      image: images.get(pape.id),
      wikipedia: e?.sitelinks?.frwiki?.title,
    };
    if (o.biographies && e?.sitelinks?.frwiki) {
      const b = await biographieWikipedia(http, e.sitelinks.frwiki.title);
      if (b) {
        fiche.biographie = b;
        bios++;
      }
    }
    if (o.ecrits && e) {
      const pages = [
        ...(e.sitelinks?.frwikisource ? [{ langue: "fr", page: e.sitelinks.frwikisource.title }] : []),
        ...(e.sitelinks?.lawikisource ? [{ langue: "la", page: e.sitelinks.lawikisource.title }] : []),
      ];
      if (pages.length) {
        const f: FicheEcrit[] = await collecterEcrits(http, sortie, `pape-${pape.id}`, pape.nom, pages, o);
        fiche.ecrits = f.length;
        oeuvres += f.length;
        if (f.length) journal(`   ${pape.nom} : ${f.length} écrits (Wikisource)`);
      }
    }
    ecrireJson(chemin, fiche);
  });
  journal(`   Papes : ${images.size} images, ${bios} biographies, ${oeuvres} écrits Wikisource`);
  return { reconnus: choix.size, images: images.size, biographies: bios, ecrits: oeuvres };
}
