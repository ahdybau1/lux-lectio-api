/**
 * Extraction du texte des pages HTML (vatican.va, Wikisource) en éléments
 * { titre | paragraphe }, le format des documents de Lux Lectio.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import * as cheerio from "cheerio";
import type { Element } from "../importer-contenus.js";
import { estBruit, nettoyer } from "../importer-contenus.js";

type Racine = ReturnType<typeof cheerio.load>;

const NUMERO = /^(\d{1,4})\.\s+(?=\S)/;

/** Texte d'un nœud : <br> devient un retour à la ligne, espaces normalisés. */
function texteDe($: Racine, n: Parameters<Racine>[0]): string {
  const c = $(n).clone();
  c.find("br").replaceWith("\n");
  c.find("sup, .reference, .mw-editsection, script, style").remove();
  return nettoyer(c.text().replace(/ /g, " "));
}

/**
 * Parcourt un conteneur dans l'ordre du document : titres h1-h5, paragraphes,
 * citations, poèmes et éléments de liste. Les paragraphes « 12. Texte » gardent leur numéro.
 */
export function elementsDe($: Racine, conteneur: Parameters<Racine>[0], options: { numeroter?: boolean } = {}): Element[] {
  const elements: Element[] = [];
  const vus = new Set<string>();
  $(conteneur)
    .find("h1, h2, h3, h4, h5, p, blockquote, li, div.poem, pre")
    .each((_, n) => {
      // Un bloc contenu dans un autre bloc retenu n'est pas compté deux fois.
      if ($(n).parents("p, div.poem, pre").length > 0) return;
      if (n.tagName !== "p" && $(n).parents("blockquote, li").length > 0) return;
      if (n.tagName === "blockquote" && $(n).find("p").length > 0) return;
      if (n.tagName === "li" && $(n).find("p").length > 0) return;
      const t = texteDe($, n);
      if (!t || estBruit(t)) return;
      const tag = n.tagName.toLowerCase();
      if (/^h[1-5]$/.test(tag)) {
        elements.push({ type: "titre", niveau: Math.max(1, Number(tag[1]) - 1), texte: t.replace(/\n+/g, " ") });
        return;
      }
      // Paragraphe en gras seul et court : intertitre.
      const gras = $(n).children("b, strong").text().trim();
      if (tag === "p" && gras && gras.length === t.length && t.length < 160) {
        elements.push({ type: "titre", niveau: 4, texte: t.replace(/\n+/g, " ") });
        return;
      }
      const poeme = tag === "div" || tag === "pre";
      const prose = poeme ? t : t.replace(/(?<!\n)\n(?!\n)/g, " ");
      const cle = prose.slice(0, 200);
      if (vus.has(cle) && prose.length < 200) return;
      vus.add(cle);
      const m = options.numeroter === false ? null : NUMERO.exec(prose);
      if (m) elements.push({ type: "paragraphe", numero: m[1], texte: prose.slice(m[0].length) });
      else elements.push({ type: "paragraphe", texte: prose });
    });
  return elements;
}

// ---------------------------------------------------------------------------
// vatican.va

export interface PageVatican {
  titre: string;
  elements: Element[];
  liens: string[];
}

const CONTENEURS_VATICAN = [".documento .testo", ".documento", ".testo", "#testo", "div.text.parbase.vaticanrichtext", ".vaticanrichtext", "body"];

/** Liens absolus d'une page. */
export function liensDe(html: string, base: string): string[] {
  const $ = cheerio.load(html);
  const liens = new Set<string>();
  $("a[href]").each((_, a) => {
    const h = $(a).attr("href");
    if (!h || h.startsWith("#") || h.startsWith("javascript:") || h.startsWith("mailto:")) return;
    try {
      const u = new URL(h, base);
      u.hash = "";
      liens.add(u.toString());
    } catch {
      /* lien invalide */
    }
  });
  return [...liens];
}

export function pageVatican(html: string, url: string): PageVatican {
  const $ = cheerio.load(html);
  $("script, style, noscript, nav, header, footer, .menu, .sidebar, .breadcrumb, .navigation, .topnav, .footer, .header").remove();
  let conteneur: ReturnType<typeof $> | null = null;
  for (const s of CONTENEURS_VATICAN) {
    const c = $(s);
    if (c.length && c.text().trim().length > 200) {
      // Plusieurs blocs .vaticanrichtext : on prend leur parent commun.
      conteneur = c.length > 1 ? c.first().parent() : c.first();
      break;
    }
  }
  const elements = conteneur ? elementsDe($, conteneur) : [];
  const titre =
    nettoyer($(".documento h1, .titolo, h1").first().text()) ||
    nettoyer($("title").text().replace(/\s*\|\s*.*$/, "")) ||
    url.split("/").pop()!;
  return { titre: titre.replace(/\s+/g, " "), elements, liens: liensDe(html, url) };
}

// ---------------------------------------------------------------------------
// Wikisource et Wikipédia (HTML de action=parse)

export function pageWikimedia(html: string): Element[] {
  const $ = cheerio.load(html);
  $(
    [
      "script, style, table, .ws-noexport, .noprint, #headertemplate, .headertemplate, .ws-header",
      ".mw-editsection, .reference, .references, .mw-references-wrap, .navbox, .metadata, .homonymie",
      ".bandeau-container, .bandeau-portail, .infobox, .infobox_v2, .infobox_v3, .thumb, figure, .gallery",
      ".hatnote, .bandeau, #toc, .toc, .mw-empty-elt, .catlinks, .printfooter, .ws-pagenum, .pagenum",
    ].join(", "),
  ).remove();
  const elements = elementsDe($, $.root(), { numeroter: false });
  // Sections de fin de Wikipédia sans intérêt pour une biographie.
  const fin = elements.findIndex(
    (e) => e.type === "titre" && /^(Notes et références|Références|Bibliographie|Liens externes|Voir aussi|Annexes|Articles connexes|Sources)$/i.test(e.texte),
  );
  return fin >= 0 ? elements.slice(0, fin) : elements;
}
