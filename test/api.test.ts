import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, it, expect, vi } from "vitest";
import { createApp } from "../src/server/app.js";
import type { FetchLike } from "../src/texts/types.js";

const aelfSample = {
  informations: { date: "2026-11-22" },
  messes: [
    {
      nom: "Messe du jour",
      lectures: [
        { type: "lecture_1", titre: "Lecture du livre du prophète Ézékiel", ref: "Ez 34, 11-12.15-17", contenu: "<p>Ainsi parle le Seigneur Dieu…</p>" },
        { type: "psaume", ref: "22", refrain_psalmique: "Le Seigneur est mon berger", contenu: "<p>…</p>" },
        { type: "lecture_2", ref: "1 Co 15, 20-26.28", contenu: "<p>…</p>" },
        { type: "evangile", ref: "Mt 25, 31-46", contenu: "<p>…</p>" },
      ],
    },
  ],
};

function mockFetch(handler: (url: string) => { status?: number; json?: unknown; text?: string }): FetchLike {
  return vi.fn(async (url: string) => {
    const r = handler(url);
    const status = r.status ?? 200;
    return { ok: status < 400, status, json: async () => r.json, text: async () => r.text ?? "" };
  });
}

describe("API v1", () => {
  const fetchImpl = mockFetch((url) => (url.includes("api.aelf.org") ? { json: aelfSample } : { text: "" }));
  const dossier = mkdtempSync(join(tmpdir(), "lux-lectio-test-"));
  const racine = join(dossier, "france", "messes");
  mkdirSync(racine, { recursive: true });
  writeFileSync(join(racine, "2026-11-22.json"), JSON.stringify(aelfSample));
  afterAll(() => rmSync(dossier, { recursive: true, force: true }));
  const app = createApp({ fetch: fetchImpl, ownerKeys: ["cle-proprietaire"], dossierArchiveAelf: dossier });

  it("santé", async () => {
    const res = await app.request("/v1/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "ok" });
  });

  it("jour liturgique", async () => {
    const res = await app.request("/v1/calendar/day/2026-11-22?calendar=fr");
    const body = await res.json();
    expect(body.celebration.id).toBe("christ_the_king");
    expect(body.sundayCycle).toBe("A");
    expect(res.headers.get("cache-control")).toContain("max-age");
  });

  it("dates mobiles et année complète", async () => {
    expect((await (await app.request("/v1/calendar/moveable/2027?calendar=it")).json()).easter).toBe("2027-03-28");
    expect(await (await app.request("/v1/calendar/year/2026")).json()).toHaveLength(365);
  });

  it("chemins en français", async () => {
    expect((await (await app.request("/v1/etat")).json()).status).toBe("ok");
    expect((await (await app.request("/v1/calendrier/jour/2026-11-22?calendrier=fr")).json()).celebration.id).toBe("christ_the_king");
    expect((await (await app.request("/v1/calendrier/dates-mobiles/2027?calendrier=it")).json()).easter).toBe("2027-03-28");
    expect(await (await app.request("/v1/calendrier/annee/2026")).json()).toHaveLength(365);
    expect(await (await app.request("/v1/calendrier/periode?du=2026-12-24&au=2026-12-26")).json()).toHaveLength(3);
    expect((await app.request("/v1/calendrier/periode?du=2026-12-24")).status).toBe(400);
    expect((await (await app.request("/v1/messe/2026-11-22")).json()).textStatus).toBe("license_required");
    expect((await app.request("/v1/calendriers")).status).toBe(200);
  });

  it("erreurs propres", async () => {
    expect((await app.request("/v1/calendar/day/22-11-2026")).status).toBe(400);
    expect((await app.request("/v1/calendar/day/2026-11-22?calendar=xx")).status).toBe(400);
  });

  it("messe sans clé : calendrier seul, pas de texte de tiers", async () => {
    const body = await (await app.request("/v1/mass/2026-11-22")).json();
    expect(body.texts).toBeNull();
    expect(body.textStatus).toBe("license_required");
    expect(body.liturgicalDay.celebration.id).toBe("christ_the_king");
  });

  it("messe avec clé propriétaire : archive locale et attribution, sans appel réseau", async () => {
    const res = await app.request("/v1/mass/2026-11-22?lang=fr&zone=france", { headers: { "x-api-key": "cle-proprietaire" } });
    const body = await res.json();
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(body.texts.source).toBe("aelf");
    expect(body.texts.license.attribution).toContain("AELF");
    expect(body.texts.masses[0].readings.map((r: { type: string }) => r.type)).toEqual(["first_reading", "psalm", "second_reading", "gospel"]);
    expect(body.texts.masses[0].readings[3].reference).toBe("Mt 25, 31-46");
  });

  it("autre langue : Evangelizo", async () => {
    const f = mockFetch((url) => ({ text: url.includes("type=reading_lt") ? "Titre" : url.includes("content=SR") ? "" : "<p>texte</p>" }));
    const a = createApp({ fetch: f, ownerKeys: ["k"] });
    const body = await (await a.request("/v1/mass/2026-11-23?lang=it", { headers: { "x-api-key": "k" } })).json();
    expect(body.texts.source).toBe("evangelizo");
    expect(body.texts.masses[0].readings.map((r: { type: string }) => r.type)).toEqual(["first_reading", "psalm", "gospel"]);
  });

  it("date absente des archives : aucun appel AELF", async () => {
    const fetch = mockFetch(() => ({ status: 503 }));
    const a = createApp({ fetch, ownerKeys: ["k"] });
    const res = await a.request("/v1/mass/2026-11-22?lang=fr&zone=monaco", { headers: { "x-api-key": "k" } });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ texts: null, textStatus: "not_archived" });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("Source injoignable", () => {
  it("renvoie 502 avec un message clair", async () => {
    const a = createApp({ fetch: async () => { throw new TypeError("fetch failed"); }, ownerKeys: ["k"] });
    const res = await a.request("/v1/mass/2026-11-22?lang=it", { headers: { "x-api-key": "k" } });
    expect(res.status).toBe(502);
    expect((await res.json()).message).toContain("injoignable");
  });
});

import { DepotMemoire } from "../src/textes/depot.js";

describe("API v1 — jour et textes par clé", () => {
  const depot = new DepotMemoire([
    { cle: "avent-semaine-2-jeudi", ressource: "messes", source: "AELF", contenu: { messes: [{ nom: "Messe du jour", lectures: [] }] } },
  ]);
  const app = createApp({ fetch: (async () => ({ ok: true, status: 200, json: async () => ({}), text: async () => "" })) as FetchLike, ownerKeys: ["k"], zones: { france: depot } });

  it("jour avec texte par défaut et autres textes", async () => {
    const body = await (await app.request("/v1/jour/2026-12-10?zone=france&ressources=messes")).json();
    expect(body.jour.couleurs).toEqual(["violet"]);
    expect(body.ressources.messes.cle).toBe("avent-semaine-2-jeudi");
    // Lorette n'a pas de lectures propres : la mémoire renvoie vers la férie.
    expect(body.ressources.messes.autres[0].cle).toBe("avent-semaine-2-jeudi");
    expect(body.ressources.messes.texte).toBeUndefined();
  });

  it("textes réservés aux clés d'API", async () => {
    const sans = await (await app.request("/v1/jour/2026-12-10?ressources=messes&textes=1&zone=france")).json();
    expect(sans.statutTextes).toBe("licence_requise");
    const avec = await (await app.request("/v1/jour/2026-12-10?ressources=messes&textes=1&zone=france", { headers: { "x-api-key": "k" } })).json();
    expect(avec.ressources.messes.texte.messes[0].nom).toBe("Messe du jour");
    expect((await app.request("/v1/textes/messes/avent-semaine-2-jeudi?zone=france")).status).toBe(401);
    expect((await app.request("/v1/textes/messes/inconnue?zone=france", { headers: { "x-api-key": "k" } })).status).toBe(404);
  });

  it("zones : calendrier choisi par la zone, zone inconnue refusée", async () => {
    const zones = await (await app.request("/v1/zones")).json();
    expect(zones.find((z: { zone: string }) => z.zone === "france")).toMatchObject({ calendrier: "fr", textes: true });
    const canada = await (await app.request("/v1/jour/2026-05-17?zone=canada")).json();
    expect(canada.jour.celebration).toBe("ascension"); // Ascension le dimanche au Canada
    const france = await (await app.request("/v1/jour/2026-05-17?zone=france")).json();
    expect(france.jour.celebration).not.toBe("ascension");
    expect((await app.request("/v1/jour/2026-05-17?zone=mars")).status).toBe(400);
  });

  it("mode local (aucune clé configurée) : textes servis sans clé", async () => {
    const local = createApp({ fetch: (async () => ({ ok: true, status: 200, json: async () => ({}), text: async () => "" })) as FetchLike, zones: { france: depot } });
    const j = await (await local.request("/v1/jour/2026-12-10?zone=france&ressources=messes")).json();
    expect(j.statutTextes).toBe("ok");
    expect(j.ressources.messes.texte.messes[0].nom).toBe("Messe du jour");
  });

  it("pages : lecteur et documentation séparée", async () => {
    expect(await (await app.request("/documentation/cles")).text()).toContain("Clés des textes");
    expect((await app.request("/documentation/inconnu")).status).toBe(302);
  });

  it("documentation à la racine", async () => {
    const html = await (await app.request("/")).text();
    expect(html).toContain("Lux Lectio");
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
  });
});

import { ContenusMemoire } from "../src/contenus/depot.js";

describe("contenus : Bible, magistère, papes, saints, prières", () => {
  const contenus = new ContenusMemoire({
    "bible/aelf/index.json": { livres: [{ id: "Jn", nom: "Évangile selon saint Jean", testament: "nouveau", chapitres: ["1"] }] },
    "bible/aelf/Jn/1.json": { livre: "Jn", nomLivre: "Jean", chapitre: "1", versets: [{ n: "1", texte: "Au commencement était le Verbe" }] },
    "magistere/catechisme.json": {
      id: "catechisme",
      titre: "Catéchisme",
      droits: "©",
      elements: [
        { type: "titre", niveau: 5, texte: "PROLOGUE" },
        { type: "paragraphe", numero: "1", texte: "Dieu, infiniment parfait" },
        { type: "paragraphe", numero: "2", texte: "Pour que cet appel" },
      ],
    },
    "saints/saints.json": { source: "Wikidata", saints: [{ id: "Q1", nom: "Nicaise", description: null, naissance: null, mort: null, fetes: ["12-14"], liens: {} }], parDate: { "12-14": ["Q1"] } },
  });
  const app = createApp({ fetch: (async () => ({ ok: true, status: 200, json: async () => ({}), text: async () => "" })) as FetchLike, contenus });

  it("Bible : livres et chapitre", async () => {
    expect((await (await app.request("/v1/bible")).json()).livres[0].id).toBe("Jn");
    expect((await (await app.request("/v1/bible/Jn/1")).json()).versets[0].texte).toContain("Verbe");
  });
  it("Catéchisme : sommaire puis plage de paragraphes", async () => {
    expect((await (await app.request("/v1/magistere/catechisme")).json()).sommaire[0]).toMatchObject({ titre: "PROLOGUE", premier: "1" });
    const p = await (await app.request("/v1/magistere/catechisme?de=2&a=2")).json();
    expect(p.elements.map((e: { numero?: string }) => e.numero)).toEqual(["2"]);
  });
  it("Papes : les 267, du premier au pape régnant", async () => {
    const j = await (await app.request("/v1/papes")).json();
    expect(j.nombre).toBe(267);
    expect(j.papes[0].nom).toBe("Pierre");
    expect(j.papes.at(-1)).toMatchObject({ nom: "Léon XIV", enCours: true });
  });
  it("Saints du jour : calendrier liturgique puis autres saints", async () => {
    const j = await (await app.request("/v1/saints/jour/2026-12-14?zone=france")).json();
    expect(j.liturgie[0].celebration).toBe("john_of_the_cross");
    expect(j.autres[0].nom).toBe("Nicaise");
    const dimanche = await (await app.request("/v1/saints/jour/2026-12-13?zone=france")).json();
    expect(dimanche.liturgie[0]).toMatchObject({ celebration: "lucy", empeche: true });
  });
  it("Prières : liste et texte", async () => {
    expect((await (await app.request("/v1/prieres")).json()).prieres.length).toBeGreaterThan(10);
    expect((await (await app.request("/v1/prieres/notre-pere")).json()).latin[0]).toContain("Pater noster");
  });
  it("Pages de lecture", async () => {
    for (const p of ["/bible", "/saints", "/magistere", "/prieres"]) expect((await app.request(p)).status).toBe(200);
  });
});
