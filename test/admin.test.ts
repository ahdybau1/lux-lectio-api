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
