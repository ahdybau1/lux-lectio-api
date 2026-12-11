import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/server/app.js";
import { DepotMemoire } from "../src/textes/depot.js";
import { Corrections } from "../src/textes/corrections.js";
import type { FetchLike } from "../src/texts/types.js";

const fetch = (async () => ({ ok: true, status: 200, json: async () => ({}), text: async () => "" })) as FetchLike;
const texte = (contenu: unknown) => ({ cle: "to-semaine-02-lundi-I", ressource: "messes" as const, source: "AELF", zone: "france", contenu });

function monter() {
  const racine = mkdtempSync(join(tmpdir(), "admin-"));
  const dossierTextes = join(racine, "textes");
  mkdirSync(join(dossierTextes, "france"), { recursive: true });
  writeFileSync(
    join(dossierTextes, "france", "rapport-messes.json"),
    JSON.stringify({
      conflits: [
        {
          cle: "to-semaine-02-lundi-I",
          retenue: "aaa",
          versions: [
            { empreinte: "aaa", dates: ["2025-01-20"], contenu: [{ type: "evangile", contenu: "Version récente" }] },
            { empreinte: "bbb", dates: ["2019-01-14"], contenu: [{ type: "evangile", contenu: "Version ancienne" }] },
          ],
        },
      ],
    }),
  );
  const depot = new DepotMemoire([texte([{ type: "evangile", contenu: "Version récente" }])]);
  const app = createApp({ fetch, zones: { france: depot }, cleAdmin: "secret-admin", dossierTextes, corrections: new Corrections(join(racine, "corrections")) });
  const h = { "x-admin-key": "secret-admin", "x-admin-auteur": "dylanne", "content-type": "application/json" };
  return { app, h };
}

describe("console d'administration", () => {
  it("refuse sans la bonne clé ; désactivée sans clé configurée", async () => {
    const { app } = monter();
    expect((await app.request("/v1/admin/etat")).status).toBe(401);
    expect((await app.request("/v1/admin/etat", { headers: { "x-admin-key": "faux" } })).status).toBe(401);
    const sans = createApp({ fetch });
    expect((await sans.request("/v1/admin/etat", { headers: { "x-admin-key": "x" } })).status).toBe(503);
  });

  it("liste les conflits, garde la version choisie, et l'API sert ce choix", async () => {
    const { app, h } = monter();
    const liste = await (await app.request("/v1/admin/conflits", { headers: h })).json();
    expect(liste.conflits[0]).toMatchObject({ zone: "france", ressource: "messes", cle: "to-semaine-02-lundi-I", resolu: false });
    const detail = await (await app.request("/v1/admin/conflits/france/messes/to-semaine-02-lundi-I", { headers: h })).json();
    expect(detail.versions[1].contenu[0].contenu).toBe("Version ancienne");
    const r = await app.request("/v1/admin/conflits/france/messes/to-semaine-02-lundi-I", { method: "POST", headers: h, body: JSON.stringify({ empreinte: "bbb" }) });
    expect(r.status).toBe(200);
    const servi = await (await app.request("/v1/textes/messes/to-semaine-02-lundi-I?zone=france")).json();
    expect(servi.contenu[0].contenu).toBe("Version ancienne");
    expect(servi.source).toMatch(/corrigé le/);
    const etat = await (await app.request("/v1/admin/etat", { headers: h })).json();
    expect(etat.conflits).toEqual({ total: 1, aResoudre: 0 });
    expect(etat.historique[0]).toMatchObject({ action: "valider", auteur: "dylanne" });
  });

  it("un brouillon ne change pas le texte servi ; la validation oui ; l'annulation rétablit l'original", async () => {
    const { app, h } = monter();
    const url = "/v1/admin/textes/france/messes/to-semaine-02-lundi-I";
    await app.request(url, { method: "PUT", headers: h, body: JSON.stringify({ contenu: [{ type: "evangile", contenu: "Corrigé" }], statut: "brouillon" }) });
    let servi = await (await app.request("/v1/textes/messes/to-semaine-02-lundi-I?zone=france")).json();
    expect(servi.contenu[0].contenu).toBe("Version récente");
    await app.request(url, { method: "PUT", headers: h, body: JSON.stringify({ contenu: [{ type: "evangile", contenu: "Corrigé" }], statut: "valide" }) });
    servi = await (await app.request("/v1/textes/messes/to-semaine-02-lundi-I?zone=france")).json();
    expect(servi.contenu[0].contenu).toBe("Corrigé");
    const liste = await (await app.request("/v1/admin/textes?zone=france&ressource=messes&filtre=corriges", { headers: h })).json();
    expect(liste.textes).toEqual([{ cle: "to-semaine-02-lundi-I", correction: "valide", superposition: false }]);
    expect((await app.request(url, { method: "DELETE", headers: h })).status).toBe(200);
    servi = await (await app.request("/v1/textes/messes/to-semaine-02-lundi-I?zone=france")).json();
    expect(servi.contenu[0].contenu).toBe("Version récente");
  });

  it("refuse les identifiants dangereux", async () => {
    const { app, h } = monter();
    const r = await app.request("/v1/admin/textes/france/messes/..%2F..%2Fetc", { method: "PUT", headers: h, body: JSON.stringify({ contenu: [] }) });
    expect(r.status).toBe(400);
  });
});

import { ContenusMemoire } from "../src/contenus/depot.js";
import { Surcharges } from "../src/contenus/surcharges.js";

describe("console : contenus (créer, lire, modifier, supprimer, rétablir)", () => {
  function monterContenus() {
    const racine = mkdtempSync(join(tmpdir(), "contenus-"));
    const contenus = new ContenusMemoire({
      "saints/saints.json": { source: "Wikidata", saints: [{ id: "Q1", nom: "Lucie de Syracuse", description: null, naissance: null, mort: "304", fetes: ["12-13"], liens: {} }], parDate: { "12-13": ["Q1"] } },
      "citations/citations.json": { source: "Wikiquote", citations: [] },
    });
    const app = createApp({ fetch, contenus, cleAdmin: "k", surcharges: new Surcharges(racine), corrections: new Corrections(racine) });
    return { app, h: { "x-admin-key": "k", "x-admin-auteur": "dylanne", "content-type": "application/json" } };
  }

  it("modifie un saint : nom, fête, biographie propre ; l'API publique suit", async () => {
    const { app, h } = monterContenus();
    const r = await app.request("/v1/admin/contenus/saints/Q1", { method: "PUT", headers: h, body: JSON.stringify({ donnees: { nom: "Sainte Lucie", fetes: "12-13, 12-14", biographieTexte: "Vierge de Syracuse.\n\nMartyre vers 304." } }) });
    expect(r.status).toBe(200);
    const fiche = await (await app.request("/v1/saints/Q1")).json();
    expect(fiche.nom).toBe("Sainte Lucie");
    expect(fiche.biographie.elements).toHaveLength(2);
    expect(fiche.biographie.licence).toMatch(/Lux Lectio/);
    const jour = await (await app.request("/v1/saints/jour/2026-12-14?zone=france")).json();
    expect(jour.autres.map((s: { nom: string }) => s.nom)).toContain("Sainte Lucie");
  });

  it("ajoute un saint, refuse une fête mal écrite, supprime puis rétablit", async () => {
    const { app, h } = monterContenus();
    expect((await app.request("/v1/admin/contenus/saints", { method: "POST", headers: h, body: JSON.stringify({ donnees: { nom: "X", fetes: "13 décembre" } }) })).status).toBe(400);
    const cree = await (await app.request("/v1/admin/contenus/saints", { method: "POST", headers: h, body: JSON.stringify({ donnees: { nom: "Bienheureux Jean de Yaoundé", fetes: "05-04" } }) })).json();
    expect(cree.id).toBe("ll-bienheureux-jean-de-yaounde");
    expect((await (await app.request("/v1/saints?q=yaounde")).json()).nombre).toBe(1);
    await app.request("/v1/admin/contenus/saints/Q1", { method: "DELETE", headers: h });
    expect((await app.request("/v1/saints/Q1")).status).toBe(404);
    const liste = await (await app.request("/v1/admin/contenus/saints?filtre=supprimes", { headers: h })).json();
    expect(liste.elements[0]).toMatchObject({ id: "Q1", supprime: true });
    await app.request("/v1/admin/contenus/saints/Q1/retablir", { method: "POST", headers: h });
    expect((await (await app.request("/v1/saints/Q1")).json()).nom).toBe("Lucie de Syracuse");
  });

  it("prières et citations : création et lecture publique", async () => {
    const { app, h } = monterContenus();
    const p = await (await app.request("/v1/admin/contenus/prieres", { method: "POST", headers: h, body: JSON.stringify({ donnees: { titre: "Prière du matin", categorie: "usuelles", francais: "Seigneur, au début de ce jour…\n\nAmen." } }) })).json();
    const lue = await (await app.request(`/v1/prieres/${p.id}`)).json();
    expect(lue.francais).toEqual(["Seigneur, au début de ce jour…", "Amen."]);
    const c = await (await app.request("/v1/admin/contenus/citations", { method: "POST", headers: h, body: JSON.stringify({ donnees: { auteurNom: "Thérèse de Lisieux", texte: "Aimer, c'est tout donner.", reference: "Poésies" } }) })).json();
    expect(c.id).toMatch(/^ll-therese/);
    expect((await (await app.request("/v1/citations?q=donner")).json()).nombre).toBe(1);
  });

  it("modifie la fiche d'un pape (biographie propre)", async () => {
    const { app, h } = monterContenus();
    await app.request("/v1/admin/contenus/papes/leon-xiv", { method: "PUT", headers: h, body: JSON.stringify({ donnees: { biographieTexte: "Robert Francis Prevost, né à Chicago." } }) });
    const p = await (await app.request("/v1/papes/leon-xiv")).json();
    expect(p.biographie.elements[0].texte).toContain("Chicago");
  });

  it("masque un texte liturgique", async () => {
    const { app, h } = monter();
    await app.request("/v1/admin/textes/france/messes/to-semaine-02-lundi-I/masquer", { method: "POST", headers: h });
    expect((await app.request("/v1/textes/messes/to-semaine-02-lundi-I?zone=france")).status).toBe(404);
  });
});

import { ClesApi } from "../src/server/cles-api.js";

describe("console : documents du magistère et clés d'API", () => {
  function monterDocs() {
    const racine = mkdtempSync(join(tmpdir(), "docs-"));
    const contenus = new ContenusMemoire({
      "magistere/papes/francois/index.json": { pape: "francois", documents: [{ id: "2015-05-24-laudato-si", titre: "Laudato si'", genre: "Encyclique", date: "2015-05-24", langue: "fr" }] },
      "magistere/papes/francois/2015-05-24-laudato-si.json": { id: "2015-05-24-laudato-si", titre: "Laudato si'", source: "Saint-Siège — vatican.va", droits: "©", elements: [{ type: "paragraphe", numero: "1", texte: "Loué sois-tu" }] },
    });
    const app = createApp({ fetch, contenus, cleAdmin: "k", ownerKeys: ["proprietaire"], surcharges: new Surcharges(racine), corrections: new Corrections(racine), clesApi: new ClesApi(racine) });
    return { app, h: { "x-admin-key": "k", "x-admin-auteur": "dylanne", "content-type": "application/json" } };
  }

  it("corrige le titre, masque, ajoute un document", async () => {
    const { app, h } = monterDocs();
    await app.request("/v1/admin/documents/papes_francois/2015-05-24-laudato-si", { method: "PUT", headers: h, body: JSON.stringify({ donnees: { titre: "Laudato si' (sur la sauvegarde de la maison commune)" } }) });
    let p = await (await app.request("/v1/papes/francois")).json();
    expect(p.documents[0].titre).toMatch(/maison commune/);
    const n = await (await app.request("/v1/admin/documents/papes_francois", { method: "POST", headers: h, body: JSON.stringify({ donnees: { titre: "Lettre aux prêtres", genre: "Lettre", date: "2024-02-01", texte: "1. Chers frères.\n\n2. Merci." } }) })).json();
    expect(n.id).toBe("2024-02-01-lettre-aux-pretres");
    const doc = await (await app.request(`/v1/papes/francois/documents/${n.id}`, { headers: { "x-api-key": "proprietaire" } })).json();
    expect(doc.elements).toEqual([{ type: "paragraphe", numero: "1", texte: "Chers frères." }, { type: "paragraphe", numero: "2", texte: "Merci." }]);
    await app.request("/v1/admin/documents/papes_francois/2015-05-24-laudato-si", { method: "DELETE", headers: h });
    p = await (await app.request("/v1/papes/francois")).json();
    expect(p.documents.map((d: { id: string }) => d.id)).toEqual([n.id]);
  });

  it("clé d'application : créée, acceptée, puis révoquée", async () => {
    const { app, h } = monterDocs();
    expect((await app.request("/v1/papes/francois/documents/2015-05-24-laudato-si")).status).toBe(401);
    const cree = await (await app.request("/v1/admin/cles", { method: "POST", headers: h, body: JSON.stringify({ nom: "Application mobile" }) })).json();
    expect(cree.cle).toMatch(/^ll_/);
    expect((await app.request("/v1/papes/francois/documents/2015-05-24-laudato-si", { headers: { "x-api-key": cree.cle } })).status).toBe(200);
    const liste = await (await app.request("/v1/admin/cles", { headers: h })).json();
    expect(liste.cles[0]).toMatchObject({ nom: "Application mobile", utilisations: 1 });
    expect(JSON.stringify(liste)).not.toContain(cree.cle);
    await app.request(`/v1/admin/cles/${cree.fiche.id}`, { method: "DELETE", headers: h });
    expect((await app.request("/v1/papes/francois/documents/2015-05-24-laudato-si", { headers: { "x-api-key": cree.cle } })).status).toBe(401);
  });
});

describe("console : Bible, écrits des saints, histoire des conciles", () => {
  function monterBible() {
    const racine = mkdtempSync(join(tmpdir(), "bible-"));
    const contenus = new ContenusMemoire({
      "bible/aelf/index.json": { traduction: "AELF", droits: "© AELF, Paris", livres: [{ id: "Jn", nom: "Jean", testament: "nouveau", chapitres: ["1", "2"] }] },
      "bible/aelf/Jn/1.json": { livre: "Jn", nomLivre: "Jean", chapitre: "1", versets: [{ n: "1", texte: "Au commencement était le Verbe," }, { n: "2", texte: "Il était au commencement auprès de Dieu." }] },
      "saints/saints.json": { source: "Wikidata", saints: [{ id: "Q9", nom: "Thérèse d'Avila", description: null, naissance: null, mort: "1582", fetes: ["10-15"], liens: {}, ecrits: 1 }], parDate: {} },
      "ecrits/Q9/index.json": { auteur: "Q9", nom: "Thérèse d'Avila", oeuvres: [{ id: "le-chateau", titre: "Le Château intérieur", langue: "fr", url: "https://fr.wikisource.org/wiki/x" }] },
      "ecrits/Q9/le-chateau.json": { id: "le-chateau", titre: "Le Château intérieur", source: "Wikisource", droits: "Domaine public (texte) — transcription Wikisource, CC BY-SA 4.0", elements: [{ type: "paragraphe", texte: "Considérons notre âme." }] },
      "conciles/trente/index.json": { id: "trente", histoire: { titre: "Concile de Trente", url: "https://fr.wikipedia.org/wiki/x", licence: "CC BY-SA", elements: [{ type: "paragraphe", texte: "Texte Wikipédia." }] } },
    });
    const app = createApp({ fetch, contenus, cleAdmin: "k", ownerKeys: ["proprietaire"], surcharges: new Surcharges(racine), corrections: new Corrections(racine) });
    return { app, h: { "x-admin-key": "k", "x-admin-auteur": "dylanne", "content-type": "application/json" } };
  }

  it("corrige un chapitre de la Bible, puis rétablit le texte AELF", async () => {
    const { app, h } = monterBible();
    const url = "/v1/admin/bible/Jn/1";
    const avant = await (await app.request(url, { headers: h })).json();
    expect(avant).toMatchObject({ nomLivre: "Jean", versets: 2, modifie: false, suivant: "2", precedent: null });
    expect(avant.texte).toBe("1 Au commencement était le Verbe,\n2 Il était au commencement auprès de Dieu.");
    const r = await app.request(url, { method: "PUT", headers: h, body: JSON.stringify({ texte: "1 Au commencement était le Verbe,\net le Verbe était auprès de Dieu.\n2 Il était au commencement auprès de Dieu." }) });
    expect(await r.json()).toEqual({ ok: true, versets: 2 });
    let ch = await (await app.request("/v1/bible/Jn/1", { headers: { "x-api-key": "proprietaire" } })).json();
    expect(ch.versets[0].texte).toBe("Au commencement était le Verbe, et le Verbe était auprès de Dieu.");
    expect((await (await app.request("/v1/admin/bible", { headers: h })).json()).modifies).toEqual(["Jn--1"]);
    expect((await app.request(url, { method: "PUT", headers: h, body: JSON.stringify({ texte: "" }) })).status).toBe(400);
    expect((await app.request("/v1/admin/bible/Jn/99", { method: "PUT", headers: h, body: JSON.stringify({ texte: "1 x" }) })).status).toBe(404);
    await app.request(url, { method: "DELETE", headers: h });
    ch = await (await app.request("/v1/bible/Jn/1", { headers: { "x-api-key": "proprietaire" } })).json();
    expect(ch.versets[0].texte).toBe("Au commencement était le Verbe,");
  });

  it("écrits d'un saint : liste, correction, ajout d'une œuvre", async () => {
    const { app, h } = monterBible();
    const cols = await (await app.request("/v1/admin/collections", { headers: h })).json();
    expect(cols.collections.find((c: { id: string }) => c.id === "ecrits_Q9")).toMatchObject({ groupe: "Écrits des saints", nombre: 1 });
    await app.request("/v1/admin/documents/ecrits_Q9/le-chateau", { method: "PUT", headers: h, body: JSON.stringify({ donnees: { texte: "# Première demeure\n\nConsidérons notre âme comme un château." } }) });
    const d = await (await app.request("/v1/saints/Q9/ecrits/le-chateau")).json();
    expect(d.elements).toEqual([{ type: "titre", niveau: 2, texte: "Première demeure" }, { type: "paragraphe", texte: "Considérons notre âme comme un château." }]);
    const n = await (await app.request("/v1/admin/documents/ecrits_Q9", { method: "POST", headers: h, body: JSON.stringify({ donnees: { titre: "Le Chemin de perfection", langue: "fr", texte: "Mes filles." } }) })).json();
    const s = await (await app.request("/v1/saints/Q9")).json();
    expect(s.ecrits.map((e: { id: string }) => e.id)).toEqual(["le-chateau", n.id]);
  });

  it("histoire d'un concile : texte propre, puis rétablissement de Wikipédia", async () => {
    const { app, h } = monterBible();
    const avant = await (await app.request("/v1/admin/conciles/trente/histoire", { headers: h })).json();
    expect(avant).toMatchObject({ texte: "Texte Wikipédia.", modifie: false });
    await app.request("/v1/admin/conciles/trente/histoire", { method: "PUT", headers: h, body: JSON.stringify({ histoireTexte: "# Contexte\n\nLe concile répond à la Réforme." }) });
    let k = await (await app.request("/v1/conciles/trente")).json();
    expect(k.histoire.elements[1].texte).toBe("Le concile répond à la Réforme.");
    expect(k.histoire.licence).toMatch(/Ahoufack/);
    await app.request("/v1/admin/conciles/trente/histoire", { method: "DELETE", headers: h });
    k = await (await app.request("/v1/conciles/trente")).json();
    expect(k.histoire.elements[0].texte).toBe("Texte Wikipédia.");
  });
});

describe("API publique : recherche, CORS, limite de débit", () => {
  const contenus = new ContenusMemoire({
    "saints/saints.json": { source: "Wikidata", saints: [{ id: "Q9", nom: "Thérèse d'Avila", description: "carmélite", naissance: null, mort: "1582", fetes: ["10-15"], liens: {} }], parDate: {} },
    "citations/citations.json": { source: "Wikiquote", citations: [{ id: "c1", auteur: "Q9", auteurNom: "Thérèse d'Avila", type: "saint", texte: "Que rien ne te trouble.", reference: "Poésies", source: "Wikiquote", licence: "CC BY-SA" }] },
    "bible/aelf/index.json": { traduction: "AELF", droits: "©", livres: [{ id: "Jn", nom: "Jean", testament: "nouveau", chapitres: ["1"] }] },
  });

  it("cherche partout, sans tenir compte des accents", async () => {
    const app = createApp({ fetch, contenus });
    const r = await (await app.request("/v1/recherche?q=therese")).json();
    expect(r.saints.resultats[0]).toMatchObject({ id: "Q9", route: "/v1/saints/Q9" });
    expect(r.citations.nombre).toBe(1);
    expect((await (await app.request("/v1/recherche?q=jean")).json()).bible.resultats[0].nom).toBe("Jean");
    expect((await (await app.request("/v1/recherche?q=pie")).json()).papes.nombre).toBeGreaterThan(5);
    expect((await app.request("/v1/recherche?q=a")).status).toBe(400);
  });

  it("CORS sur les routes publiques, jamais sur l'administration", async () => {
    const app = createApp({ fetch, contenus, cleAdmin: "k", origines: ["https://app.luxlectio.org"] });
    const pub = await app.request("/v1/saints", { headers: { origin: "https://app.luxlectio.org" } });
    expect(pub.headers.get("access-control-allow-origin")).toBe("https://app.luxlectio.org");
    const adm = await app.request("/v1/admin/etat", { headers: { origin: "https://app.luxlectio.org", "x-admin-key": "k" } });
    expect(adm.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("limite de débit et 404 en français", async () => {
    const app = createApp({ fetch, contenus, limiteParMinute: 2, ownerKeys: ["cle"] });
    const h = { "x-forwarded-for": "203.0.113.7" };
    expect((await app.request("/v1/saints", { headers: h })).status).toBe(200);
    expect((await app.request("/v1/saints", { headers: h })).status).toBe(200);
    const trop = await app.request("/v1/saints", { headers: h });
    expect(trop.status).toBe(429);
    expect((await trop.json()).message).toMatch(/Trop de requêtes/);
    // Une clé valide a un plafond dix fois plus haut.
    expect((await app.request("/v1/saints", { headers: { ...h, "x-api-key": "cle" } })).status).toBe(200);
    const absent = await app.request("/v1/nulle-part");
    expect(absent.status).toBe(404);
    expect((await absent.json()).error).toBe("introuvable");
  });
});

describe("textes publics", () => {
  it("ouvre la Bible à tous quand la diffusion est autorisée", async () => {
    const contenus = new ContenusMemoire({ "bible/aelf/Jn/1.json": { livre: "Jn", chapitre: "1", versets: [{ n: "1", texte: "Au commencement était le Verbe" }] } });
    const ferme = createApp({ fetch, contenus, ownerKeys: ["cle"] });
    expect((await ferme.request("/v1/bible/Jn/1")).status).toBe(401);
    const ouvert = createApp({ fetch, contenus, ownerKeys: ["cle"], textesPublics: true });
    expect((await ouvert.request("/v1/bible/Jn/1")).status).toBe(200);
  });
});
