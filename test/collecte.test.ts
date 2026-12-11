import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pageVatican, pageWikimedia } from "../src/outils/collecte/html.js";
import { Http } from "../src/outils/collecte/http.js";
import { anneeDe, collecterSaints } from "../src/outils/collecte/saints-papes.js";
import { collecterPapes, dateDepuisNom, documentRetenu, idDocument, prieresDuCompendium } from "../src/outils/collecte/vatican.js";
import { jourDepuisLibelle } from "../src/outils/collecte/wikimedia.js";

const V = "https://www.vatican.va/content/leo-xiv";
const DOC = `<html><head><title>Lettre encyclique Magnifica Humanitas | Léon XIV</title></head><body>
<div class="topnav"><a href="${V}/fr.html">Accueil</a></div>
<div class="documento"><div class="testo">
<h1>LETTRE ENCYCLIQUE MAGNIFICA HUMANITAS</h1>
<p><b>INTRODUCTION</b></p>
<p>1. La grandeur de l'homme<br>vient de Dieu qui l'a créé à son image et l'appelle à la communion.</p>
<p>Ce paragraphe sans numéro continue la pensée du premier et reste un paragraphe à part entière.</p>
<blockquote><p>2. « Dieu créa l'homme à son image » (Gn 1, 27).</p></blockquote>
<p>[Multimédia]</p>
<p>Copyright © Dicastero per la Comunicazione</p>
</div></div></body></html>`;

function fauxSite(pages: Record<string, string | object>) {
  return vi.fn(async (url: string | URL) => {
    const u = String(url);
    const p = pages[u];
    if (p === undefined) return new Response("absent", { status: 404 });
    return new Response(typeof p === "string" ? p : JSON.stringify(p), { status: 200 });
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("collecte : extraction", () => {
  it("page du Vatican : titre, intertitre, paragraphes numérotés, sans navigation ni copyright", () => {
    const p = pageVatican(DOC, `${V}/fr/encyclicals/documents/20260515-magnifica-humanitas.html`);
    expect(p.titre).toBe("LETTRE ENCYCLIQUE MAGNIFICA HUMANITAS");
    expect(p.elements[1]).toEqual({ type: "titre", niveau: 4, texte: "INTRODUCTION" });
    expect(p.elements[2]).toMatchObject({ type: "paragraphe", numero: "1" });
    expect((p.elements[2] as { texte: string }).texte).toContain("vient de Dieu");
    expect(p.elements.some((e) => e.type === "paragraphe" && e.numero === "2")).toBe(true);
    expect(JSON.stringify(p.elements)).not.toMatch(/Copyright|Accueil|Multimédia/);
  });

  it("écarte les actes de gouvernement en latin seulement, garde les encycliques", () => {
    const la = new Set(["la"]);
    expect(documentRetenu("apost_constitutions/documents/hf_p-vi_apc_19630706_kayensis.html", la, false)).toBe(false);
    expect(documentRetenu("apost_constitutions/documents/hf_p-vi_apc_19690403_missale.html", new Set(["la", "fr", "it"]), false)).toBe(true);
    expect(documentRetenu("encyclicals/documents/hf_l-xiii_enc_x.html", la, false)).toBe(true);
    expect(documentRetenu("apost_constitutions/documents/x.html", la, true)).toBe(true);
  });

  it("dates et identifiants des documents", () => {
    expect(dateDepuisNom("papa-francesco_20240101_omelia-madre-di-dio.html")).toBe("2024-01-01");
    expect(dateDepuisNom("hf_l-xiii_enc_15051891_rerum-novarum.html")).toBe("1891-05-15");
    expect(dateDepuisNom("20260515-magnifica-humanitas.html")).toBe("2026-05-15");
    expect(idDocument("hf_l-xiii_enc_15051891_rerum-novarum.html")).toBe("1891-05-15-rerum-novarum");
    expect(idDocument("vat-ii_const_19641121_lumen-gentium_fr.html")).toBe("1964-11-21-lumen-gentium");
  });

  it("Wikipédia : biographie sans infobox, références ni sections de fin", () => {
    const html = `<div class="mw-parser-output"><table class="infobox_v3"><tr><td>Naissance</td></tr></table>
      <p><b>Lucie de Syracuse</b> est une vierge et martyre chrétienne morte à Syracuse vers 304.<sup class="reference">[1]</sup></p>
      <h2>Biographie</h2><p>Née dans une famille noble de Syracuse, elle consacre sa vie à Dieu.</p>
      <h2>Notes et références</h2><p>Une note.</p></div>`;
    const e = pageWikimedia(html);
    expect(e[0]).toEqual({ type: "paragraphe", texte: "Lucie de Syracuse est une vierge et martyre chrétienne morte à Syracuse vers 304." });
    expect(e.map((x) => x.texte)).toContain("Biographie");
    expect(JSON.stringify(e)).not.toMatch(/Naissance|Une note|\[1\]/);
  });

  it("prières du Compendium : une prière par titre", () => {
    const p = prieresDuCompendium([
      { type: "titre", niveau: 2, texte: "Prières communes" },
      { type: "paragraphe", numero: "1", texte: "Quel est le dessein de Dieu pour l'homme ?" },
      { type: "titre", niveau: 2, texte: "A) PRIÈRES COMMUNES" },
      { type: "paragraphe", texte: "Signum Crucis" },
      { type: "paragraphe", texte: "In nómine Patris et Fílii et Spíritus Sancti. Amen." },
      { type: "paragraphe", texte: "Signe de croix" },
      { type: "paragraphe", texte: "Au nom du Père, et du Fils et du Saint-Esprit. Amen." },
      { type: "titre", niveau: 2, texte: "B) FORMULES DE LA DOCTRINE CATHOLIQUE" },
      { type: "paragraphe", texte: "Les deux commandements de la charité." },
    ]);
    expect(p).toEqual([
      { titre: "Signum Crucis", textes: ["In nómine Patris et Fílii et Spíritus Sancti. Amen."] },
      { titre: "Signe de croix", textes: ["Au nom du Père, et du Fils et du Saint-Esprit. Amen."] },
    ]);
  });

  it("dates de la liste des papes et jours de fête", () => {
    expect(anneeDe("2,12.III.1939")).toBe(1939);
    expect(anneeDe("64 ou 67")).toBe(64);
    expect(anneeDe("9.X.1958")).toBe(1958);
    expect(jourDepuisLibelle("13 décembre")).toBe("12-13");
    expect(jourDepuisLibelle("1er janvier")).toBe("01-01");
    expect(jourDepuisLibelle("Christ Roi")).toBeUndefined();
  });
});

describe("collecte : exploration", () => {
  it("vatican.va : suit les rubriques retenues, prend le français, écarte une bulle en latin seulement", async () => {
    const pages = {
      [`${V}/fr.html`]: `<a href="/content/leo-xiv/fr/encyclicals.index.html">Encycliques</a><a href="/content/leo-xiv/fr/homilies.index.html">Homélies</a><a href="/content/leo-xiv/fr/apost_exhortations.index.html">Exhortations</a><a href="/content/leo-xiv/fr/events/year.dir.html">Agenda</a>`,
      [`${V}/fr/encyclicals.index.html`]: `<a href="/content/leo-xiv/fr/encyclicals/documents/20260515-magnifica-humanitas.html">MH</a>`,
      [`${V}/fr/homilies.index.html`]: `<a href="/content/leo-xiv/fr/homilies/2026.index.html">2026</a>`,
      [`${V}/fr/homilies/2026.index.html`]: `<a href="/content/leo-xiv/fr/homilies/2026/documents/20260101-omelia-maria.html">Homélie</a>`,
      [`${V}/fr/encyclicals/documents/20260515-magnifica-humanitas.html`]: DOC,
      [`${V}/fr/homilies/2026/documents/20260101-omelia-maria.html`]: DOC.replace("MAGNIFICA HUMANITAS", "HOMÉLIE"),
      [`${V}/fr/apost_exhortations.index.html`]: `<a href="/content/leo-xiv/fr/apost_exhortations/documents/20261001-post-synodale.html">E</a>`,
      [`${V}/fr/apost_exhortations/documents/20261001-post-synodale.html`]: DOC.replace("LETTRE ENCYCLIQUE MAGNIFICA HUMANITAS", "EXHORTATION APOSTOLIQUE POST-SYNODALE CHRISTUS VIVIT"),
      [`${V}/la.html`]: `<a href="/content/leo-xiv/la/bulls.index.html">Bullae</a>`,
      [`${V}/la/bulls.index.html`]: `<a href="/content/leo-xiv/la/bulls/documents/20251224-bulla-iubilaei.html">Bulla</a>`,
      [`${V}/la/bulls/documents/20251224-bulla-iubilaei.html`]: DOC.replace("MAGNIFICA HUMANITAS", "BULLA"),
    };
    const fetch = fauxSite(pages);
    vi.stubGlobal("fetch", fetch);
    const dossier = mkdtempSync(join(tmpdir(), "collecte-"));
    const http = new Http({ cache: join(dossier, "cache"), pause: 0 });
    const bilan = await collecterPapes(http, join(dossier, "contenus"), ["fr", "la"], new Set(["leon-xiv"]));
    expect(bilan["leon-xiv"]).toBe(2);
    expect(fetch.mock.calls.some(([u]) => String(u).includes("homilies"))).toBe(false);
    const index = JSON.parse(readFileSync(join(dossier, "contenus/magistere/papes/leon-xiv/index.json"), "utf8"));
    expect(index.documents.map((d: { genre: string; langue: string }) => `${d.genre}/${d.langue}`).sort()).toEqual(["Encyclique/fr", "Exhortation apostolique post-synodale/fr"]);
    expect(fetch.mock.calls.some(([u]) => String(u).includes("events"))).toBe(false);
    // Deuxième passage : tout vient du cache.
    const avant = fetch.mock.calls.length;
    await collecterPapes(http, join(dossier, "contenus"), ["fr", "la"], new Set(["leon-xiv"]));
    expect(fetch.mock.calls.length).toBe(avant);
  });

  it("saints : Wikidata, filtre des autres Églises, fête, image, biographie", async () => {
    const WD = "https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&ids=";
    const suite = "&props=labels|descriptions|claims|sitelinks&languages=fr|it|es|en|la|de|nl|pt|pl&sitefilter=frwiki|frwikisource|lawikisource";
    const day = (q: string) => ({ mainsnak: { datavalue: { value: { id: q } } } });
    const pages: Record<string, object | string> = {
      "https://query.wikidata.org/sparql": {
        results: {
          bindings: [
            { s: { value: "http://www.wikidata.org/entity/Q1" }, statut: { value: "http://www.wikidata.org/entity/Q43115" } },
            { s: { value: "http://www.wikidata.org/entity/Q2" }, statut: { value: "http://www.wikidata.org/entity/Q43115" }, pars: { value: "http://www.wikidata.org/entity/Q35032" } },
          ],
        },
      },
      [`${WD}Q35032${suite}`]: { entities: { Q35032: { id: "Q35032", labels: { fr: { value: "Église orthodoxe" } } } } },
      [`${WD}Q1${suite}`]: {
        entities: {
          Q1: {
            id: "Q1",
            labels: { fr: { value: "Lucie de Syracuse" } },
            descriptions: { fr: { value: "vierge et martyre" } },
            claims: { P841: [day("Q10")], P18: [{ mainsnak: { datavalue: { value: "Lucia.jpg" } } }], P570: [{ mainsnak: { datavalue: { value: { time: "+0304-00-00T00:00:00Z", precision: 9 } } } }] },
            sitelinks: { frwiki: { title: "Lucie de Syracuse" } },
          },
        },
      },
      [`${WD}Q10${suite}`]: { entities: { Q10: { id: "Q10", labels: { fr: { value: "13 décembre" } } } } },
      "https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&titles=File%3ALucia.jpg": {
        query: { pages: [{ title: "File:Lucia.jpg", imageinfo: [{ url: "https://upload.wikimedia.org/a/Lucia.jpg", thumburl: "https://upload.wikimedia.org/t/640px-Lucia.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:Lucia.jpg", extmetadata: { LicenseShortName: { value: "Public domain" }, Artist: { value: "<a>Lorenzo Lotto</a>" } } }] }] },
      },
      "https://upload.wikimedia.org/t/640px-Lucia.jpg": "JPEG",
      "https://fr.wikipedia.org/w/api.php?action=parse&format=json&formatversion=2&redirects=1&prop=text&disableeditsection=1&page=Lucie%20de%20Syracuse": {
        parse: { title: "Lucie de Syracuse", text: "<p>Lucie de Syracuse est une vierge et martyre chrétienne de Sicile, morte vers 304.</p>" },
      },
    };
    vi.stubGlobal("fetch", fauxSite(pages));
    const dossier = mkdtempSync(join(tmpdir(), "collecte-"));
    const sortie = join(dossier, "contenus");
    const r = await collecterSaints(new Http({ cache: join(dossier, "cache"), pause: 0 }), sortie, { images: true, biographies: true, ecrits: false, maxOeuvres: 5, maxPagesParOeuvre: 5 });
    expect(r).toMatchObject({ saints: 1, images: 1, biographies: 1 });
    const s = JSON.parse(readFileSync(join(sortie, "saints/saints.json"), "utf8"));
    expect(s.saints[0]).toMatchObject({ id: "Q1", nom: "Lucie de Syracuse", fetes: ["12-13"], mort: "304", statut: "saint" });
    expect(s.saints[0].image).toMatchObject({ licence: "Public domain", auteur: "Lorenzo Lotto", local: "images/saints/q1.jpg" });
    expect(s.parDate["12-13"]).toEqual(["Q1"]);
    expect(existsSync(join(sortie, "saints/biographies/Q1.json"))).toBe(true);
  });
});

import { citationsDePage } from "../src/outils/collecte/citations.js";

describe("collecte : citations (Wikiquote)", () => {
  it("garde les citations de l'auteur avec référence, écarte les rapportées et celles sur lui", () => {
    const html = `<div class="mw-parser-output">
      <p>Augustin d'Hippone, évêque.</p>
      <h2>Citations de saint Augustin</h2>
      <h3>Les Confessions</h3>
      <ul><li>« J'ai commencé tard à vous aimer, beauté si ancienne, beauté si nouvelle »
        <ul><li>Les Confessions, livre X, chap. 27, éd. 1741, p. 82</li></ul></li>
      <li>Une phrase sans référence qui ne doit pas être gardée.</li></ul>
      <h3>Sermons</h3>
      <div class="citation">Soyez ce que vous voyez, et recevez ce que vous êtes.</div>
      <div class="ref">Sermon 272, Œuvres complètes, éd. Raulx, 1864, p. 379</div>
      <h2>Citations rapportées de saint Augustin</h2>
      <ul><li>Aime et fais ce que tu veux, dit-on qu'il a écrit.<ul><li>Source douteuse</li></ul></li></ul>
      <h2>Citations sur saint Augustin</h2>
      <ul><li>Un grand docteur de l'Église, selon un autre auteur.<ul><li>Un autre livre</li></ul></li></ul>
    </div>`;
    const c = citationsDePage(html);
    expect(c).toEqual([
      { texte: "J'ai commencé tard à vous aimer, beauté si ancienne, beauté si nouvelle", reference: "Les Confessions, livre X, chap. 27, éd. 1741, p. 82", oeuvre: "Les Confessions" },
      { texte: "Soyez ce que vous voyez, et recevez ce que vous êtes.", reference: "Sermon 272, Œuvres complètes, éd. Raulx, 1864, p. 379", oeuvre: "Sermons" },
    ]);
  });
});
