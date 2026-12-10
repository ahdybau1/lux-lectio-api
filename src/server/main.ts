/**
 * Démarrage du serveur : PORT, LUXLECTIO_OWNER_KEYS (clés séparées par des virgules),
 * LUXLECTIO_DISABLE (sources coupées, ex. "aelf" ou "aelf,evangelizo"), AELF_ZONE,
 * LUXLECTIO_TEXTES (dossier produit par le convertisseur AELF : toutes les zones sont chargées),
 * LUXLECTIO_ZONE (zone servie quand la requête n'en précise pas ; défaut romain).
 */

import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { chargerZones } from "../textes/depot.js";

const disabled = new Set((process.env.LUXLECTIO_DISABLE ?? "").split(",").map((s) => s.trim()).filter(Boolean));

const dossierTextes = process.env.LUXLECTIO_TEXTES;
const zones = dossierTextes ? chargerZones(dossierTextes, process.env.LUXLECTIO_ZONE ?? "romain") : {};

const app = createApp({
  zones,
  zoneParDefaut: process.env.LUXLECTIO_ZONE,
  fetch: (url) => fetch(url, { headers: { "User-Agent": "LuxLectio/0.2" } }),
  ownerKeys: (process.env.LUXLECTIO_OWNER_KEYS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  sources: {
    enabled: { aelf: !disabled.has("aelf"), evangelizo: !disabled.has("evangelizo") },
    aelfZone: process.env.AELF_ZONE ?? "france",
  },
});

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port });
console.log(`Lux Lectio API — http://localhost:${port}/  (zones : ${Object.keys(zones).join(", ") || "aucune"})`);
