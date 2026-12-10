/**
 * Collecte Wikimedia :
 *  - Wikidata (CC0) : liste des saints et bienheureux, des papes ; dates, fêtes, image ;
 *  - Wikipédia en français (CC BY-SA 4.0) : biographies ;
 *  - Wikimedia Commons : images, avec auteur et licence de chaque fichier ;
 *  - Wikisource en français (et en latin pour les papes) : écrits des saints et des papes.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { join } from "node:path";
import type { DocumentLu, Element } from "../importer-contenus.js";
import { pageWikimedia } from "./html.js";
import { ecrireJson, enParallele, Http, journal, slug } from "./http.js";

const WD = "https://www.wikidata.org/w/api.php";
const SPARQL = "https://query.wikidata.org/sparql";

export const LICENCE_WIKIPEDIA = "CC BY-SA 4.0 — contributeurs de Wikipédia";

// ---------------------------------------------------------------------------
// Wikidata

interface Valeur {
  mainsnak: { datavalue?: { value: unknown } };
  qualifiers?: Record<string, { datavalue?: { value: unknown } }[]>;
  rank?: string;
}
export interface Entite {
  id: string;
  labels?: Record<string, { value: string }>;
  descriptions?: Record<string, { value: string }>;
  claims?: Record<string, Valeur[]>;
  sitelinks?: Record<string, { title: string }>;
}

export async function sparql(http: Http, requete: string): Promise<Record<string, string>[]> {
  const r = await http.json<{ results: { bindings: Record<string, { value: string }>[] } }>(SPARQL, {
    methode: "POST",
    corps: "format=json&query=" + encodeURIComponent(requete),
    type: "application/x-www-form-urlencoded",
  });
  return (r?.results.bindings ?? []).map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));
}

export const qid = (uri: string) => uri.replace(/^.*\//, "");

export async function entites(http: Http, ids: string[], sites = "frwiki|frwikisource|lawikisource"): Promise<Map<string, Entite>> {
  const res = new Map<string, Entite>();
  const lots: string[][] = [];
  for (let i = 0; i < ids.length; i += 50) lots.push(ids.slice(i, i + 50));
  await enParallele(lots, 2, async (lot, k) => {
    const url = `${WD}?action=wbgetentities&format=json&ids=${lot.join("|")}&props=labels|descriptions|claims|sitelinks&languages=fr|it|es|en|la|de|nl|pt|pl&sitefilter=${sites}`;
    const r = await http.json<{ entities: Record<string, Entite> }>(url);
    for (const [id, e] of Object.entries(r?.entities ?? {})) res.set(id, e);
    if (k % 40 === 0) journal(`   Wikidata : ${Math.min((k + 1) * 50, ids.length)} / ${ids.length}`);
  });
  return res;
}

/** Nom français, sinon dans une langue latine proche, sinon anglais. */
export const libelle = (e: Entite | undefined) => {
  for (const l of ["fr", "it", "es", "la", "en", "pt", "de", "nl", "pl"]) if (e?.labels?.[l]?.value) return e.labels[l]!.value;
  return e?.id ?? "";
};
export const valeurs = (e: Entite, p: string) => (e.claims?.[p] ?? []).filter((c) => c.rank !== "deprecated");
export const itemDe = (v: Valeur) => (v.mainsnak.datavalue?.value as { id?: string } | undefined)?.id;

/** Date Wikidata (+1225-00-00T00:00:00Z, précision) en texte : « 1225 », « 1225-03 » ou « 1225-03-07 ». */
export function dateWikidata(v: Valeur | undefined): string | undefined {
  const d = v?.mainsnak.datavalue?.value as { time?: string; precision?: number } | undefined;
  if (!d?.time) return undefined;
  const m = /^([+-])(\d+)-(\d{2})-(\d{2})/.exec(d.time);
  if (!m) return undefined;
  const an = String(Number(m[2])) + (m[1] === "-" ? " av. J.-C." : "");
  if ((d.precision ?? 9) >= 11 && m[3] !== "00" && m[4] !== "00") return `${an}-${m[3]}-${m[4]}`;
  if ((d.precision ?? 9) === 10 && m[3] !== "00") return `${an}-${m[3]}`;
  if ((d.precision ?? 9) < 9) return `${an} (env.)`;
  return an;
}

const MOIS: Record<string, string> = {
  janvier: "01", février: "02", mars: "03", avril: "04", mai: "05", juin: "06",
  juillet: "07", août: "08", septembre: "09", octobre: "10", novembre: "11", décembre: "12",
};
/** « 13 décembre » → « 12-13 ». */
export function jourDepuisLibelle(t: string): string | undefined {
  const m = /^(\d{1,2})(?:er)? (\p{L}+)$/u.exec(t.trim().toLowerCase());
  if (!m || !MOIS[m[2]!]) return undefined;
  return `${MOIS[m[2]!]}-${m[1]!.padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Wikipédia, Commons, Wikisource

export interface Biographie {
  titre: string;
  url: string;
  licence: string;
  resume: string;
  elements: Element[];
}

export async function biographieWikipedia(http: Http, titre: string): Promise<Biographie | null> {
  const url = `https://fr.wikipedia.org/w/api.php?action=parse&format=json&formatversion=2&redirects=1&prop=text&disableeditsection=1&page=${encodeURIComponent(titre)}`;
  const r = await http.json<{ parse?: { title: string; text: string } }>(url);
  if (!r?.parse) return null;
  const elements = pageWikimedia(r.parse.text);
  if (elements.length === 0) return null;
  const resume = elements.find((e) => e.type === "paragraphe" && e.texte.length > 60)?.texte ?? "";
  return {
    titre: r.parse.title,
    url: `https://fr.wikipedia.org/wiki/${encodeURIComponent(r.parse.title.replace(/ /g, "_"))}`,
    licence: LICENCE_WIKIPEDIA,
    resume,
    elements,
  };
}

export interface ImageCommons {
  fichier: string;
  original: string;
  miniature: string;
  local?: string;
  auteur?: string;
  licence?: string;
  licenceUrl?: string;
  page: string;
}

const sansHtml = (t?: string) => t?.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() || undefined;

export async function imagesCommons(http: Http, fichiers: string[], largeur = 640): Promise<Map<string, ImageCommons>> {
  const res = new Map<string, ImageCommons>();
  const uniques = [...new Set(fichiers)];
  const lots: string[][] = [];
  for (let i = 0; i < uniques.length; i += 40) lots.push(uniques.slice(i, i + 40));
  await enParallele(lots, 2, async (lot) => {
    const titres = lot.map((f) => "File:" + f).join("|");
    const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=${largeur}&titles=${encodeURIComponent(titres)}`;
    const r = await http.json<{
      query?: {
        normalized?: { from: string; to: string }[];
        pages: { title: string; imageinfo?: { url: string; thumburl?: string; descriptionurl: string; extmetadata?: Record<string, { value: string }> }[] }[];
      };
    }>(url);
    const versOrigine = new Map((r?.query?.normalized ?? []).map((n) => [n.to, n.from]));
    for (const p of r?.query?.pages ?? []) {
      const ii = p.imageinfo?.[0];
      if (!ii) continue;
      const nom = (versOrigine.get(p.title) ?? p.title).replace(/^File:/, "");
      const m = ii.extmetadata ?? {};
      res.set(nom, {
        fichier: nom,
        original: ii.url,
        miniature: ii.thumburl ?? ii.url,
        auteur: sansHtml(m.Artist?.value),
        licence: sansHtml(m.LicenseShortName?.value),
        licenceUrl: sansHtml(m.LicenseUrl?.value),
        page: ii.descriptionurl,
      });
    }
  });
  return res;
}

/** Télécharge la miniature dans images/{dossier}/{id}.{ext} et renvoie le chemin relatif. */
export async function telechargerMiniature(http: Http, sortie: string, dossier: string, id: string, image: ImageCommons): Promise<string | undefined> {
  const ext = (/\.(jpe?g|png|gif|webp|svg)(?:\.png)?$/i.exec(new URL(image.miniature).pathname)?.[1] ?? "jpg").toLowerCase();
  const rel = `images/${dossier}/${id}.${ext === "jpeg" ? "jpg" : ext}`;
  return (await http.fichier(image.miniature, join(sortie, rel))) ? rel : undefined;
}

interface PageWs {
  title: string;
  text: string;
  links?: { ns: number; title: string; exists: boolean }[];
}

async function parseWs(http: Http, langue: string, titre: string, prop: string): Promise<PageWs | null> {
  const url = `https://${langue}.wikisource.org/w/api.php?action=parse&format=json&formatversion=2&redirects=1&prop=${prop}&page=${encodeURIComponent(titre)}`;
  const r = await http.json<{ parse?: PageWs }>(url);
  return r?.parse ?? null;
}

async function sousPages(http: Http, langue: string, titre: string): Promise<string[]> {
  const res: string[] = [];
  let suite = "";
  for (let tour = 0; tour < 10; tour++) {
    const url = `https://${langue}.wikisource.org/w/api.php?action=query&format=json&formatversion=2&list=allpages&apnamespace=0&aplimit=500&apprefix=${encodeURIComponent(titre + "/")}${suite}`;
    const r = await http.json<{ query?: { allpages: { title: string }[] }; continue?: { apcontinue: string } }>(url);
    res.push(...(r?.query?.allpages ?? []).map((p) => p.title));
    if (!r?.continue) break;
    suite = `&apcontinue=${encodeURIComponent(r.continue.apcontinue)}`;
  }
  return res;
}

export interface Ecrit extends DocumentLu {
  langue: string;
  url: string;
  sousTitres?: number;
}

/** Une œuvre Wikisource : la page principale et ses sous-pages (chapitres, livres, lettres). */
export async function oeuvreWikisource(http: Http, langue: string, titre: string, auteur: string, maxPages: number): Promise<Ecrit | null> {
  const principale = await parseWs(http, langue, titre, "text");
  if (!principale) return null;
  const elements: Element[] = [...pageWikimedia(principale.text)];
  const subs = (await sousPages(http, langue, principale.title)).slice(0, maxPages);
  for (const s of subs) {
    const p = await parseWs(http, langue, s, "text");
    if (!p) continue;
    const contenu = pageWikimedia(p.text);
    if (contenu.length === 0) continue;
    const profondeur = s.split("/").length - principale.title.split("/").length;
    elements.push({ type: "titre", niveau: Math.min(4, 1 + profondeur), texte: s.slice(principale.title.length + 1).replace(/\//g, " — ") });
    elements.push(...contenu);
  }
  const texte = elements.filter((e) => e.type === "paragraphe").reduce((n, e) => n + e.texte.length, 0);
  if (texte < 200) return null; // page d'homonymie ou sommaire vide
  return {
    id: slug(principale.title),
    titre: principale.title,
    auteur,
    source: `Wikisource (${langue})`,
    droits: "Domaine public (texte) — transcription Wikisource, CC BY-SA 4.0",
    langue,
    url: `https://${langue}.wikisource.org/wiki/${encodeURIComponent(principale.title.replace(/ /g, "_"))}`,
    sousTitres: subs.length,
    elements,
  };
}

/** Œuvres listées sur la page d'auteur (Auteur:… en français, Scriptor:… en latin). */
export async function oeuvresDeLAuteur(http: Http, langue: string, pageAuteur: string): Promise<string[]> {
  const p = await parseWs(http, langue, pageAuteur, "links");
  if (!p?.links) return [];
  return p.links
    .filter((l) => l.ns === 0 && l.exists && !/^(Wikisource|Aide|Portail)/.test(l.title))
    .map((l) => l.title.split("/")[0]!)
    .filter((t, i, tous) => tous.indexOf(t) === i);
}

export interface FicheEcrit {
  id: string;
  titre: string;
  langue: string;
  url: string;
}

/** Collecte tous les écrits d'un auteur et écrit ecrits/{id}/index.json et un fichier par œuvre. */
export async function collecterEcrits(
  http: Http,
  sortie: string,
  auteurId: string,
  nom: string,
  pages: { langue: string; page: string }[],
  options: { maxOeuvres: number; maxPagesParOeuvre: number },
): Promise<FicheEcrit[]> {
  const fiches: FicheEcrit[] = [];
  const vus = new Set<string>();
  for (const { langue, page } of pages) {
    const titres = (await oeuvresDeLAuteur(http, langue, page)).slice(0, options.maxOeuvres);
    for (const t of titres) {
      const e = await oeuvreWikisource(http, langue, t, nom, options.maxPagesParOeuvre);
      if (!e) continue;
      let id = e.id;
      while (vus.has(id)) id += "-b";
      vus.add(id);
      e.id = id;
      ecrireJson(join(sortie, "ecrits", auteurId, `${id}.json`), e);
      fiches.push({ id, titre: e.titre, langue, url: e.url });
    }
  }
  if (fiches.length) ecrireJson(join(sortie, "ecrits", auteurId, "index.json"), { auteur: auteurId, nom, oeuvres: fiches });
  return fiches;
}

/** Pages Wikisource d'une catégorie (prières, litanies, hymnes…). */
export async function pagesDeCategorie(http: Http, langue: string, categorie: string, profondeur = 1): Promise<string[]> {
  const res: string[] = [];
  let suite = "";
  for (let tour = 0; tour < 20; tour++) {
    const url = `https://${langue}.wikisource.org/w/api.php?action=query&format=json&formatversion=2&list=categorymembers&cmlimit=500&cmtitle=${encodeURIComponent(categorie)}${suite}`;
    const r = await http.json<{ query?: { categorymembers: { ns: number; title: string }[] }; continue?: { cmcontinue: string } }>(url);
    for (const m of r?.query?.categorymembers ?? []) {
      if (m.ns === 0) res.push(m.title);
      else if (m.ns === 14 && profondeur > 0) res.push(...(await pagesDeCategorie(http, langue, m.title, profondeur - 1)));
    }
    if (!r?.continue) break;
    suite = `&cmcontinue=${encodeURIComponent(r.continue.cmcontinue)}`;
  }
  return [...new Set(res)];
}

export async function rechercheWikisource(http: Http, langue: string, requete: string, limite = 20): Promise<string[]> {
  const url = `https://${langue}.wikisource.org/w/api.php?action=query&format=json&formatversion=2&list=search&srnamespace=0&srlimit=${limite}&srsearch=${encodeURIComponent(requete)}`;
  const r = await http.json<{ query?: { search: { title: string }[] } }>(url);
  return (r?.query?.search ?? []).map((s) => s.title);
}
