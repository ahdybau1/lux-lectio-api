import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/server/app.js";
import { Surcharges } from "../src/contenus/surcharges.js";
import type { FetchLike } from "../src/texts/types.js";

const fetch = (async () => ({ ok: true, status: 200, json: async () => ({}), text: async () => "" })) as FetchLike;

function monter() {
  const surcharges = new Surcharges(mkdtempSync(join(tmpdir(), "annexes-")));
  const app = createApp({ fetch, cleAdmin: "cle", surcharges });
  const h = { "x-admin-key": "cle", "x-admin-auteur": "dylanne", "content-type": "application/json" };
  return { app, h };
}

describe("annexes de la messe", () => {
  it("ne sert au public que ce qui est publié", async () => {
    const { app, h } = monter();
    const corps = { commentaire: { titre: "Veillez", texte: "Premier paragraphe.\n\nSecond.", auteur: "P. Jean" }, priereUniverselle: { refrain: "Seigneur, écoute-nous.", intentions: ["Pour l’Église.", "", "Pour les malades."] }, publie: false };
    expect((await app.request("/v1/admin/annexes/2026-12-20", { method: "PUT", headers: h, body: JSON.stringify(corps) })).status).toBe(200);
    let pub = await (await app.request("/v1/messe/2026-12-20/annexes")).json();
    expect(pub.commentaire).toBeNull();
    await app.request("/v1/admin/annexes/2026-12-20", { method: "PUT", headers: h, body: JSON.stringify({ ...corps, publie: true }) });
    pub = await (await app.request("/v1/messe/2026-12-20/annexes")).json();
    expect(pub.commentaire).toMatchObject({ titre: "Veillez", auteur: "P. Jean" });
    expect(pub.priereUniverselle.intentions).toEqual(["Pour l’Église.", "Pour les malades."]);
    const mois = await (await app.request("/v1/admin/annexes?mois=2026-12", { headers: h })).json();
    expect(mois.jours[0]).toMatchObject({ date: "2026-12-20", publie: true, commentaire: true, priereUniverselle: true, auteur: "dylanne" });
  });

  it("protège la console et refuse une publication vide", async () => {
    const { app, h } = monter();
    expect((await app.request("/v1/admin/annexes/2026-12-20")).status).toBe(401);
    expect((await app.request("/v1/admin/annexes/2026-12-20", { method: "PUT", headers: h, body: JSON.stringify({ publie: true }) })).status).toBe(400);
    expect((await app.request("/v1/messe/20-12-2026/annexes")).status).toBe(400);
  });
});
