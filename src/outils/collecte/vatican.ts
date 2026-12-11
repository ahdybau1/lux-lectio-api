/**
 * Collecte sur vatican.va :
 *  - tous les documents des papes qui ont un dossier sur le site (Léon XIII → Léon XIV),
 *    dans toutes les rubriques (encycliques, exhortations, lettres, constitutions, motu proprio,
 *    bulles, homélies, audiences, Angélus, discours, messages, prières, voyages, méditations) ;
 *  - la biographie officielle de chaque pape ;
 *  - les conciles Vatican I et Vatican II ;
 *  - les documents du Dicastère pour la Doctrine de la Foi ;
 *  - les prières communes (appendice du Compendium).
 *
 * Le français est pris quand il existe, sinon la langue suivante de --langues.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { DocumentLu, Element } from "../importer-contenus.js";
import { PAPES } from "../../donnees/papes.js";
import { liensDe, pageVatican } from "./html.js";
import { ecrireJson, enParallele, Http, journal, lireJsonSi, slug } from "./http.js";

const SITE = "https://www.vatican.va";
const DROITS_VATICAN = "© Dicastère pour la Communication — Libreria Editrice Vaticana";

export const GENRES_VATICAN: Record<string, string> = {
  encyclicals: "Encyclique",
  apost_exhortations: "Exhortation apostolique",
  apost_letters: "Lettre apostolique",
  apost_constitutions: "Constitution apostolique",
  motu_proprio: "Motu proprio",
  bulls: "Bulle",
  letters: "Lettre",
  homilies: "Homélie",
  audiences: "Audience générale",
  angelus: "Angélus / Regina caeli",
  speeches: "Discours",
  messages: "Message",
  prayers: "Prière",
  travels: "Voyage apostolique",
  cotidie: "Méditation matinale",
  biography: "Biographie",
  "pont-messages": "Message",
  urbi: "Message Urbi et Orbi",
  lent: "Message pour le Carême",
  peace: "Message pour la Journée mondiale de la paix",
  youth: "Message pour la Journée mondiale de la jeunesse",
  sick: "Message pour la Journée mondiale du malade",
  missions: "Message pour la Journée missionnaire mondiale",
  vocations: "Message pour la Journée mondiale de prière pour les vocations",
  communications: "Message pour la Journée mondiale des communications sociales",
  migration: "Message pour la Journée mondiale du migrant et du réfugié",
  poveri: "Message pour la Journée mondiale des pauvres",
  speeches_: "Discours",
};

/**
 * Rubriques retenues : les grands documents du magistère pontifical.
 * « prayers » sert seulement à la page Prières ; « biography » à la fiche du pape.
 * Homélies, audiences, Angélus, discours, messages, lettres ordinaires et voyages sont exclus
 * (sauf avec --toutes-rubriques).
 */
export const RUBRIQUES_MAJEURES = new Set(["encyclicals", "apost_exhortations", "apost_constitutions", "apost_letters", "motu_proprio", "bulls", "prayers", "biography"]);

/**
 * Rubriques où le Saint-Siège publie aussi des actes de gouvernement en latin seulement
 * (érection de diocèses, patronages, titres de basiliques…). Un document de ces rubriques
 * n'est retenu que s'il existe dans une langue moderne : les grands textes sont toujours traduits.
 */
export const RUBRIQUES_A_TRADUCTION = new Set(["apost_constitutions", "apost_letters", "bulls", "motu_proprio"]);

/** Garde-t-on ce document ? `langues` : langues dans lesquelles le Vatican le publie. */
export function documentRetenu(rel: string, langues: Set<string>, toutesRubriques: boolean): boolean {
  if (toutesRubriques) return true;
  const rubrique = rel.split(/[./]/)[0]!;
  if (!RUBRIQUES_A_TRADUCTION.has(rubrique)) return true;
  return [...langues].some((l) => l !== "la");
}

export interface FicheDocument {
  id: string;
  titre: string;
  genre: string;
  date?: string;
  langue: string;
  url: string;
}

export function dateDepuisNom(nom: string): string | undefined {
  // papa-francesco_20240101_..., hf_l-xiii_enc_15051891_..., 20260515-magnifica-humanitas
  const iso = /(?:^|[_-])((?:19|20)\d{2})(\d{2})(\d{2})(?=[_-])/.exec(nom);
  if (iso && Number(iso[2]) <= 12 && Number(iso[3]) <= 31) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const jma = /(?:^|_)(\d{2})(\d{2})(1[89]\d{2})(?=_)/.exec(nom); // 15051891 (jour, mois, année)
  if (jma && Number(jma[2]) <= 12) return `${jma[3]}-${jma[2]}-${jma[1]}`;
  return undefined;
}

export function idDocument(nom: string): string {
  const base = nom.replace(/\.html?$/, "").replace(/_[a-z]{2}$/, "");
  const date = dateDepuisNom(base);
  const reste = /\d{8}[-_](.+)$/.exec(base)?.[1] ?? base;
  return slug(date ? `${date}-${reste}` : reste);
}

function genreDepuis(chemin: string): string {
  const segments = chemin.split("/").filter((s) => s && s !== "documents");
  for (let i = segments.length - 2; i >= 0; i--) {
    const s = segments[i]!;
    if (/^\d{4}$/.test(s) || /^(inside|outside|january|february|march|april|may|june|july|august|september|october|november|december)$/.test(s)) continue;
    if (GENRES_VATICAN[s]) return GENRES_VATICAN[s]!;
  }
  return GENRES_VATICAN[segments[0] ?? ""] ?? "Document";
}

/** Parcourt les pages d'index d'un pape dans une langue ; renvoie les documents trouvés (chemin relatif → adresse). */
async function inventaire(http: Http, dossier: string, langue: string, rubriques: Set<string> | null): Promise<Map<string, string>> {
  const racine = `${SITE}/content/${dossier}/${langue}`;
  const aVoir = [`${racine}.html`];
  const vus = new Set(aVoir);
  const documents = new Map<string, string>();
  while (aVoir.length) {
    const lot = aVoir.splice(0, 8);
    await Promise.all(
      lot.map(async (url) => {
        const html = await http.texte(url);
        if (!html) return;
        for (const l of liensDe(html, url)) {
          if (!l.startsWith(racine + "/")) continue;
          const rel = l.slice(racine.length + 1).replace(/\?.*$/, "");
          const rubrique = rel.split(/[./]/)[0]!;
          if (rubriques && !rubriques.has(rubrique)) continue;
          if (/\/documents\/[^/]+\.html$/.test(rel)) {
            documents.set(rel, l);
          } else if (/\.index(\.\d+)?\.html$/.test(rel) && !rel.startsWith("events") && !vus.has(l)) {
            vus.add(l);
            aVoir.push(l);
          }
        }
      }),
    );
  }
  return documents;
}

function versDocument(html: string, url: string, info: { id: string; genre: string; date?: string; langue: string; auteur?: string }): DocumentLu & { langue: string; url: string } {
  const p = pageVatican(html, url);
  return {
    id: info.id,
    titre: p.titre,
    date: info.date,
    genre: info.genre,
    auteur: info.auteur,
    source: "Saint-Siège — vatican.va",
    droits: DROITS_VATICAN,
    langue: info.langue,
    url,
    elements: p.elements,
  };
}

export async function collecterPapes(http: Http, sortie: string, langues: string[], seulement?: Set<string>, toutesRubriques = false) {
  const rubriques = toutesRubriques ? null : RUBRIQUES_MAJEURES;
  const bilan: Record<string, number> = {};
  for (const pape of PAPES) {
    if (!pape.dossierDocuments) continue;
    if (seulement && !seulement.has(pape.id)) continue;
    journal(`Vatican — ${pape.nom} : inventaire des rubriques`);
    const parChemin = new Map<string, { langue: string; url: string }>();
    const languesDe = new Map<string, Set<string>>();
    for (const langue of langues) {
      const docs = await inventaire(http, pape.dossierDocuments, langue, rubriques);
      journal(`   ${langue} : ${docs.size} documents`);
      for (const [rel, url] of docs) {
        if (!parChemin.has(rel)) parChemin.set(rel, { langue, url });
        if (!languesDe.has(rel)) languesDe.set(rel, new Set());
        languesDe.get(rel)!.add(langue);
      }
    }
    const fiches: FicheDocument[] = [];
    const prieres: FicheDocument[] = [];
    let biographie: (DocumentLu & { url: string }) | null = null;
    const ids = new Set<string>();
    const avant = parChemin.size;
    for (const rel of [...parChemin.keys()]) if (!documentRetenu(rel, languesDe.get(rel)!, toutesRubriques)) parChemin.delete(rel);
    if (avant > parChemin.size) journal(`   ${avant - parChemin.size} actes en latin seulement écartés (diocèses, patronages…)`);
    await enParallele([...parChemin], 4, async ([rel, { langue, url }]) => {
      const html = await http.texte(url);
      if (!html) return;
      const nom = rel.split("/").pop()!;
      let genre = genreDepuis(rel);
      let id = idDocument(nom);
      while (ids.has(id)) id += "-b";
      ids.add(id);
      const doc = versDocument(html, url, { id, genre, date: dateDepuisNom(nom), langue, auteur: pape.nom });
      if (doc.elements.length === 0) return;
      if (genre === "Exhortation apostolique" && /post-?synodale/i.test(doc.titre + " " + doc.elements.slice(0, 6).map((e) => e.texte).join(" "))) {
        genre = doc.genre = "Exhortation apostolique post-synodale";
      }
      if (genre === "Biographie") {
        if (!biographie || langue === "fr") biographie = doc;
        return;
      }
      ecrireJson(join(sortie, "magistere", "papes", pape.id, `${id}.json`), doc);
      (genre === "Prière" ? prieres : fiches).push({ id, titre: doc.titre, genre, date: doc.date, langue, url });
    });
    fiches.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || a.titre.localeCompare(b.titre));
    ecrireJson(join(sortie, "magistere", "papes", pape.id, "index.json"), { pape: pape.id, nom: pape.nom, documents: fiches, prieres });
    // Fichiers d'une collecte précédente qui ne sont plus retenus (homélies, discours…) : supprimés.
    const gardes = new Set([...fiches, ...prieres].map((f) => `${f.id}.json`).concat("index.json"));
    const dossierPape = join(sortie, "magistere", "papes", pape.id);
    let retires = 0;
    for (const f of readdirSync(dossierPape)) if (f.endsWith(".json") && !gardes.has(f)) { rmSync(join(dossierPape, f)); retires++; }
    if (retires) journal(`   ${retires} anciens fichiers retirés (rubriques non retenues)`);
    if (biographie) {
      const chemin = join(sortie, "papes", `${pape.id}.json`);
      const fiche = lireJsonSi<Record<string, unknown>>(chemin) ?? { id: pape.id };
      ecrireJson(chemin, { ...fiche, biographieVatican: biographie });
    }
    bilan[pape.id] = fiches.length;
    journal(`   ${pape.nom} : ${fiches.length} documents enregistrés`);
  }
  return bilan;
}

/**
 * Liste de documents à suffixe de langue (…_fr.html, …_it.html) :
 * archives des conciles, dicastères. Garde une version par document, dans la meilleure langue.
 */
async function documentsSuffixes(http: Http, indexUrl: string, filtre: (url: string) => boolean, langues: string[]) {
  const html = await http.texte(indexUrl);
  if (!html) return [];
  const groupes = new Map<string, Map<string, string>>();
  for (const l of liensDe(html, indexUrl)) {
    if (!filtre(l)) continue;
    const nom = l.split("/").pop()!.replace(/\?.*$/, "");
    const m = /^(.+?)_([a-z]{2})\.html?$/.exec(nom);
    const contenu = /\/content\/[^/]+\/([a-z]{2})\//.exec(l);
    const base = m ? m[1]! : nom.replace(/\.html?$/, "");
    const langue = m ? m[2]! : contenu?.[1] ?? "fr";
    if (!groupes.has(base)) groupes.set(base, new Map());
    groupes.get(base)!.set(langue, l);
  }
  const choisis: { base: string; langue: string; url: string }[] = [];
  for (const [base, parLangue] of groupes) {
    const langue = langues.find((x) => parLangue.has(x)) ?? [...parLangue.keys()][0]!;
    choisis.push({ base, langue, url: parLangue.get(langue)! });
  }
  return choisis;
}

export async function collecterConcilesVatican(http: Http, sortie: string, langues: string[]) {
  const conciles = [
    { id: "vatican-i", index: `${SITE}/archive/hist_councils/i-vatican-council/index_fr.htm`, dossier: "/archive/hist_councils/i-vatican-council/" },
    { id: "vatican-ii", index: `${SITE}/archive/hist_councils/ii_vatican_council/index_fr.htm`, dossier: "/archive/hist_councils/ii_vatican_council/" },
  ];
  const bilan: Record<string, number> = {};
  for (const c of conciles) {
    const docs = await documentsSuffixes(http, c.index, (u) => u.includes(c.dossier) && u.includes("/documents/"), langues);
    const fiches: FicheDocument[] = [];
    await enParallele(docs, 3, async (d) => {
      const html = await http.texte(d.url);
      if (!html) return;
      const genre = /_const_/.test(d.base) ? "Constitution" : /_decl_/.test(d.base) ? "Déclaration" : /_decree_/.test(d.base) ? "Décret" : "Document";
      const doc = versDocument(html, d.url, { id: idDocument(d.base), genre, date: dateDepuisNom(d.base), langue: d.langue });
      if (doc.elements.length === 0) return;
      ecrireJson(join(sortie, "conciles", c.id, `${doc.id}.json`), doc);
      fiches.push({ id: doc.id, titre: doc.titre, genre, date: doc.date, langue: d.langue, url: d.url });
    });
    fiches.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
    ecrireJson(join(sortie, "conciles", c.id, "documents.json"), fiches);
    bilan[c.id] = fiches.length;
    journal(`Vatican — ${c.id} : ${fiches.length} documents`);
  }
  return bilan;
}

export async function collecterDicastere(http: Http, sortie: string, langues: string[]) {
  const index = `${SITE}/roman_curia/congregations/cfaith/doc_doc_index_fr.htm`;
  const docs = await documentsSuffixes(
    http,
    index,
    (u) => /\/roman_curia\/congregations\/cfaith\/documents\//.test(u) || /\/content\/romancuria\/[a-z]{2}\/dicasteri\/dicastero-dottrina-fede\/documenti\//.test(u),
    langues,
  );
  const fiches: FicheDocument[] = [];
  await enParallele(docs, 3, async (d) => {
    const html = await http.texte(d.url);
    if (!html) return;
    const doc = versDocument(html, d.url, { id: idDocument(d.base), genre: "Document", date: dateDepuisNom(d.base), langue: d.langue, auteur: "Dicastère pour la Doctrine de la Foi" });
    if (doc.elements.length === 0) return;
    ecrireJson(join(sortie, "magistere", "doctrine-foi", `${doc.id}.json`), doc);
    fiches.push({ id: doc.id, titre: doc.titre, genre: "Document", date: doc.date, langue: d.langue, url: d.url });
  });
  fiches.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  ecrireJson(join(sortie, "magistere", "doctrine-foi", "index.json"), { titre: "Dicastère pour la Doctrine de la Foi", documents: fiches });
  journal(`Vatican — Doctrine de la Foi : ${fiches.length} documents`);
  return fiches.length;
}

export interface PriereCollectee {
  id: string;
  titre: string;
  categorie: string;
  francais?: string[];
  latin?: string[];
  source: string;
  url?: string;
  droits: string;
}

/** Découpe l'appendice « Prières communes » du Compendium en prières (titre → paragraphes). */
export function prieresDuCompendium(elements: Element[]): { titre: string; textes: string[] }[] {
  // L'appendice est à la fin : on prend la DERNIÈRE mention « Prières communes » (la première est dans le sommaire).
  let debut = -1;
  elements.forEach((e, i) => {
    if (/^\s*(A\)\s*)?PRI[ÈE]RES COMMUNES\s*$/i.test(e.texte)) debut = i;
  });
  if (debut < 0) return [];
  const finRel = elements.slice(debut + 1).findIndex((e) => /FORMULES DE LA DOCTRINE|^\s*B\)/i.test(e.texte));
  const zone = elements.slice(debut + 1, finRel >= 0 ? debut + 1 + finRel : undefined);
  const prieres: { titre: string; textes: string[] }[] = [];
  for (const e of zone) {
    if (e.type === "paragraphe" && e.numero) continue; // jamais un paragraphe numéroté du Compendium
    const court = e.texte.length < 70 && !/[.;:,!?»]$/.test(e.texte) && !/\n/.test(e.texte);
    if (e.type === "titre" || court) prieres.push({ titre: e.texte.replace(/\s+/g, " "), textes: [] });
    else if (prieres.length) prieres.at(-1)!.textes.push(e.texte);
  }
  const res = prieres.filter((p) => p.textes.length > 0);
  // Garde-fou : l'appendice compte quelques dizaines de prières ; au-delà, le découpage est faux.
  return res.length > 120 ? [] : res;
}

export async function collecterPrieresVatican(http: Http, sortie: string): Promise<PriereCollectee[]> {
  const url = `${SITE}/archive/compendium_ccc/documents/archive_2005_compendium-ccc_fr.html`;
  const html = await http.texte(url);
  const prieres: PriereCollectee[] = [];
  if (html) {
    const extraites = prieresDuCompendium(pageVatican(html, url).elements);
    if (extraites.length === 0) console.warn("  ! Prières du Compendium : appendice introuvable ou mal découpé, ignoré.");
    for (const p of extraites) {
      const latin = /\b(Pater noster|Ave,? Maria|Gloria Patri|Credo in|Angelus Domini|Regina c|Salve,? Regina|Sub tuum|Veni,? Creator|Anima Christi|Memorare|Requiem|Te Deum|Benedic|Agimus)\b/i.test(p.textes.join(" "));
      prieres.push({
        id: `compendium-${slug(p.titre)}`,
        titre: p.titre,
        categorie: "Prières communes (Compendium)",
        ...(latin ? { latin: p.textes } : { francais: p.textes }),
        source: "Compendium du Catéchisme de l'Église catholique, appendice A",
        url,
        droits: DROITS_VATICAN,
      });
    }
  }
  // Prières des papes (rubrique « prayers » collectée avec les documents).
  for (const pape of PAPES) {
    const index = lireJsonSi<{ documents: FicheDocument[]; prieres?: FicheDocument[] }>(join(sortie, "magistere", "papes", pape.id, "index.json"));
    for (const f of [...(index?.prieres ?? []), ...(index?.documents ?? [])]) {
      if (f.genre !== "Prière") continue;
      const doc = lireJsonSi<DocumentLu>(join(sortie, "magistere", "papes", pape.id, `${f.id}.json`));
      if (!doc) continue;
      prieres.push({
        id: `${pape.id}-${f.id}`,
        titre: doc.titre,
        categorie: `Prières de ${pape.nom}`,
        francais: doc.elements.filter((e) => e.type === "paragraphe").map((e) => e.texte),
        source: "Saint-Siège — vatican.va",
        url: f.url,
        droits: DROITS_VATICAN,
      });
    }
  }
  journal(`Vatican — prières : ${prieres.length}`);
  return prieres;
}
