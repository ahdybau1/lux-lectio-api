/**
 * Démarrage du serveur : PORT, LUXLECTIO_OWNER_KEYS (clés séparées par des virgules),
 * LUXLECTIO_DISABLE (sources coupées, ex. "aelf" ou "aelf,evangelizo"), AELF_ZONE,
 * LUXLECTIO_TEXTES (dossier produit par le convertisseur AELF), LUXLECTIO_ZONE (zone servie, défaut france).
 */

import { existsSync } from "node:fs";
import { join } from "node:path";
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { DepotDossier } from "../textes/depot.js";

const disabled = new Set((process.env.LUXLECTIO_DISABLE ?? "").split(",").map((s) => s.trim()).filter(Boolean));

const dossierTextes = process.env.LUXLECTIO_TEXTES;
const zoneTextes = process.env.LUXLECTIO_ZONE ?? "france";
// Le convertisseur range chaque zone dans son dossier ; on accepte aussi un dossier de zone donné directement.
const dossierZone = dossierTextes && existsSync(join(dossierTextes, zoneTextes)) ? join(dossierTextes, zoneTextes) : dossierTextes;
const depot = dossierZone ? new DepotDossier(dossierZone) : undefined;

const app = createApp({
  depot,
  fetch: (url) => fetch(url, { headers: { "User-Agent": "LuxLectio/0.2" } }),
  ownerKeys: (process.env.LUXLECTIO_OWNER_KEYS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  sources: {
    enabled: { aelf: !disabled.has("aelf"), evangelizo: !disabled.has("evangelizo") },
    aelfZone: process.env.AELF_ZONE ?? "france",
  },
});

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port });
console.log(`Lux Lectio API — http://localhost:${port}/  (textes : ${dossierZone ?? "aucun dossier"})`);
