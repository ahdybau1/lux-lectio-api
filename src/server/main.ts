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

const cles = (process.env.LUXLECTIO_OWNER_KEYS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const app = createApp({
  zones,
  zoneParDefaut: process.env.LUXLECTIO_ZONE,
  fetch: (url) => fetch(url, { headers: { "User-Agent": "LuxLectio/0.2" } }),
  ownerKeys: cles,
  sources: {
    enabled: { aelf: !disabled.has("aelf"), evangelizo: !disabled.has("evangelizo") },
    aelfZone: process.env.AELF_ZONE ?? "france",
  },
});

const port = Number(process.env.PORT ?? 8787);
const serveur = serve({ fetch: app.fetch, port });
serveur.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Le port ${port} est déjà utilisé : une ancienne API tourne encore.`);
    console.error(`Arrêtez-la (Ctrl+C dans son terminal, ou : taskkill //F //IM node.exe), ou lancez sur un autre port : PORT=8788 node dist/server/main.js`);
    process.exit(1);
  }
  throw err;
});
serveur.on("listening", () => {
  console.log(`Lux Lectio — http://localhost:${port}/`);
  console.log(`Zones chargées : ${Object.keys(zones).join(", ") || "aucune (LUXLECTIO_TEXTES non défini)"}`);
  console.log(cles.length ? "Mode en ligne : les textes demandent une clé d'API." : "Mode local : textes ouverts, aucune clé à saisir.");
});
