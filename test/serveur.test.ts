import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../src/server/app.js";

const attendre = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

describe("serveur : import des données par morceaux", () => {
  it("reçoit l'archive en morceaux, remplace les dossiers et redémarre", async () => {
    const donnees = mkdtempSync(join(tmpdir(), "donnees-"));
    mkdirSync(join(donnees, "textes"), { recursive: true });
    writeFileSync(join(donnees, "textes", "ancien.json"), "{}");
    // Archive comme la crée l'explorateur Windows : un dossier englobant.
    const source = mkdtempSync(join(tmpdir(), "zip-"));
    mkdirSync(join(source, "lux-lectio-donnees", "textes", "france"), { recursive: true });
    writeFileSync(join(source, "lux-lectio-donnees", "textes", "france", "nouveau.json"), JSON.stringify({ ok: 1 }));
    mkdirSync(join(source, "lux-lectio-donnees", "contenus"), { recursive: true });
    writeFileSync(join(source, "lux-lectio-donnees", "contenus", "a.json"), "{}");
    execFileSync("zip", ["-qr", "archive.zip", "lux-lectio-donnees"], { cwd: source });
    const zip = readFileSync(join(source, "archive.zip"));

    let redemarre = false;
    const app = createApp({ fetch, cleAdmin: "k", serveur: { dossierDonnees: donnees, quitter: () => { redemarre = true; } } });
    const h = { "x-admin-key": "k" };
    const { id } = await (await app.request("/v1/admin/donnees/envoi", { method: "POST", headers: { ...h, "content-type": "application/json" }, body: JSON.stringify({ taille: zip.length }) })).json();
    const moitie = Math.floor(zip.length / 2);
    expect((await app.request(`/v1/admin/donnees/envoi/${id}?debut=0`, { method: "PUT", headers: h, body: zip.subarray(0, moitie) })).status).toBe(200);
    // Morceau hors d'ordre : refusé, avec la position attendue.
    const hors = await app.request(`/v1/admin/donnees/envoi/${id}?debut=0`, { method: "PUT", headers: h, body: zip.subarray(0, 10) });
    expect(hors.status).toBe(409);
    expect((await hors.json()).attendu).toBe(moitie);
    await app.request(`/v1/admin/donnees/envoi/${id}?debut=${moitie}`, { method: "PUT", headers: h, body: zip.subarray(moitie) });
    expect((await app.request(`/v1/admin/donnees/envoi/${id}/fin`, { method: "POST", headers: h })).status).toBe(200);
    for (let i = 0; i < 50 && !redemarre; i++) await attendre(100);
    expect(redemarre).toBe(true);
    expect(existsSync(join(donnees, "textes", "france", "nouveau.json"))).toBe(true);
    expect(existsSync(join(donnees, "textes", "ancien.json"))).toBe(false);
    expect(existsSync(join(donnees, "contenus", "a.json"))).toBe(true);
    const etat = await (await app.request("/v1/admin/serveur", { headers: h })).json();
    expect(etat.import.etat).toBe("termine");
    expect(etat.dossiers.textes.fichiers).toBe(1);
    // Sans clé d'administration : refusé.
    expect((await app.request("/v1/admin/serveur")).status).toBe(401);
  });
});
