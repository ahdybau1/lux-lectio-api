/**
 * Citations des saints et des papes, prises sur Wikiquote en français (CC BY-SA 4.0).
 *
 * Seules sont gardées les citations de l'auteur lui-même qui ont une référence
 * (œuvre, chapitre, édition). Les sections « Citations rapportées », « Citations sur… »,
 * « Attribuées » et « Apocryphes » sont écartées : leur attribution n'est pas vérifiable.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import * as cheerio from "cheerio";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { ecrireJson, enParallele, Http, journal, lireJsonSi } from "./http.js";
import { entites } from "./wikimedia.js";
import { nettoyer } from "../importer-contenus.js";
import { PAPES } from "../../donnees/papes.js";

export interface Citation {
  id: string;
  auteur: string;
  auteurNom: string;
  type: "saint" | "pape";
  texte: string;
  reference: string;
  oeuvre?: string;
  source: string;
  licence: string;
}

const SECTIONS_EXCLUES = /rapport|^citations sur|attribu|apocryph|voir aussi|liens? externes?|bibliographie|r[ée]f[ée]rences|notes|sur (saint|le pape|la sainte)/i;

const texteSans = ($: cheerio.CheerioAPI, n: Parameters<cheerio.CheerioAPI>[0], retirer: string) => {
  const c = $(n).clone();
  c.find(retirer).remove();
  c.find("sup, .reference, .mw-editsection").remove();
  c.find("br").replaceWith("\n");
  return nettoyer(c.text().replace(/ /g, " "));
};

/** Citations sourcées d'une page Wikiquote (HTML de action=parse). */
export function citationsDePage(html: string): { texte: string; reference: string; oeuvre?: string }[] {
  const $ = cheerio.load(html);
  $(".mw-editsection, .toc, #toc, .navbox, .bandeau, .homonymie, .noprint, table").remove();
  const res: { texte: string; reference: string; oeuvre?: string }[] = [];
  let exclu = false;
  let oeuvre: string | undefined;
  const racine = $(".mw-parser-output").length ? ".mw-parser-output" : "body";
  $(racine).first().find("h2, h3, h4, div.citation, ul").each((_, n) => {
    const tag = n.tagName.toLowerCase();
    if (tag === "h2") {
      const t = nettoyer($(n).text());
      exclu = SECTIONS_EXCLUES.test(t);
      oeuvre = undefined;
      return;
    }
    if (tag === "h3" || tag === "h4") {
      const t = nettoyer($(n).text());
      if (SECTIONS_EXCLUES.test(t)) exclu = true;
      else if (tag === "h3" || !oeuvre) oeuvre = t;
      else oeuvre = `${oeuvre.split(" — ")[0]} — ${t}`;
      return;
    }
    if (exclu) return;
    if (tag === "div") {
      // Modèle {{citation}} : boîte de citation, référence dans le bloc .ref qui suit.
      const texte = texteSans($, n, "");
      const ref = nettoyer($(n).nextAll(".ref, ul").first().text());
      if (texte && ref) res.push({ texte, reference: ref, oeuvre });
      return;
    }
    // Listes : citation dans un élément de premier niveau, référence dans la sous-liste.
    if ($(n).parents("li").length > 0) return;
    $(n)
      .children("li")
      .each((__, li) => {
        const texte = texteSans($, li, "ul, .ref, div.citation");
        const ref = nettoyer($(li).children("ul").first().children("li").first().text() || $(li).find(".ref").first().text());
        if (texte && ref) res.push({ texte, reference: ref, oeuvre });
      });
  });
  return res
    .map((c) => ({ ...c, texte: c.texte.replace(/^[«"“\s]+|[»"”\s]+$/g, "").trim() }))
    .filter((c) => c.texte.length >= 15 && c.texte.length <= 700 && c.reference.length >= 4);
}

async function pageWikiquote(http: Http, titre: string): Promise<string | null> {
  const url = `https://fr.wikiquote.org/w/api.php?action=parse&format=json&formatversion=2&redirects=1&prop=text&disableeditsection=1&page=${encodeURIComponent(titre)}`;
  const r = await http.json<{ parse?: { text: string } }>(url);
  return r?.parse?.text ?? null;
}

/** Citations de tous les saints et papes collectés qui ont une page Wikiquote. */
export async function collecterCitations(http: Http, sortie: string) {
  const auteurs: { id: string; nom: string; type: "saint" | "pape"; wikidata: string }[] = [];
  const saints = lireJsonSi<{ saints: { id: string; nom: string }[] }>(join(sortie, "saints", "saints.json"));
  for (const s of saints?.saints ?? []) if (/^Q\d+$/.test(s.id)) auteurs.push({ id: s.id, nom: s.nom, type: "saint", wikidata: s.id });
  let fichiersPapes: string[] = [];
  try {
    fichiersPapes = readdirSync(join(sortie, "papes")).filter((f) => f.endsWith(".json"));
  } catch {
    /* pas de fiches de papes */
  }
  for (const f of fichiersPapes) {
    const p = lireJsonSi<{ id: string; wikidata?: string }>(join(sortie, "papes", f));
    if (p?.wikidata) auteurs.push({ id: p.id, nom: PAPES.find((x) => x.id === p.id)?.nom ?? p.id, type: "pape", wikidata: p.wikidata });
  }
  if (auteurs.length === 0) {
    console.warn("  ! Citations : lancez d'abord les étapes saints et papes.");
    return null;
  }
  // Pages Wikiquote : lien de site « frwikiquote » de chaque fiche Wikidata.
  const fiches = await entitesWikiquote(http, [...new Set(auteurs.map((a) => a.wikidata))]);
  const avecPage = auteurs.filter((a) => fiches.get(a.wikidata));
  journal(`Citations — ${avecPage.length} auteurs ont une page Wikiquote`);
  const toutes: Citation[] = [];
  await enParallele(avecPage, 3, async (a) => {
    const titre = fiches.get(a.wikidata)!;
    const html = await pageWikiquote(http, titre);
    if (!html) return;
    const nom = a.nom;
    citationsDePage(html).forEach((c, i) =>
      toutes.push({
        id: `${a.type === "pape" ? "pape-" + a.id : a.id}-${i + 1}`,
        auteur: a.id,
        auteurNom: nom,
        type: a.type,
        ...c,
        source: `https://fr.wikiquote.org/wiki/${encodeURIComponent(titre.replace(/ /g, "_"))}`,
        licence: "CC BY-SA 4.0 — contributeurs de Wikiquote",
      }),
    );
  });
  toutes.sort((x, y) => x.auteurNom.localeCompare(y.auteurNom, "fr") || x.id.localeCompare(y.id, "fr", { numeric: true }));
  ecrireJson(join(sortie, "citations", "citations.json"), {
    source: "Wikiquote en français (CC BY-SA 4.0). Citations de l'auteur avec référence uniquement.",
    collecte: new Date().toISOString(),
    citations: toutes,
  });
  journal(`Citations — ${toutes.length} citations sourcées`);
  return { auteurs: avecPage.length, citations: toutes.length };
}

async function entitesWikiquote(http: Http, ids: string[]): Promise<Map<string, string>> {
  const res = new Map<string, string>();
  const e = await entites(http, ids, "frwikiquote");
  for (const [id, x] of e) {
    const t = x.sitelinks?.frwikiquote?.title;
    if (t) res.set(id, t);
  }
  return res;
}
