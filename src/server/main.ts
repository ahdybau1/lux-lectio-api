/**
 * Démarrage du serveur : PORT, LUXLECTIO_OWNER_KEYS (clés séparées par des virgules),
 * LUXLECTIO_DISABLE (sources coupées, ex. "aelf" ou "aelf,evangelizo"), AELF_ZONE,
 * LUXLECTIO_TEXTES (dossier produit par le convertisseur AELF : toutes les zones sont chargées),
 * LUXLECTIO_ZONE (zone servie quand la requête n'en précise pas ; défaut romain),
 * LUXLECTIO_HOTE (défaut 127.0.0.1), LUXLECTIO_ORIGINES (CORS, défaut *), LUXLECTIO_LIMITE (requêtes par minute, défaut 0 = sans limite).
 */

import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { chargerZones } from "../textes/depot.js";
import { ContenusDossier } from "../contenus/depot.js";
import { Corrections } from "../textes/corrections.js";
import { Surcharges } from "../contenus/surcharges.js";
import { ClesApi } from "./cles-api.js";

const disabled = new Set((process.env.LUXLECTIO_DISABLE ?? "").split(",").map((s) => s.trim()).filter(Boolean));

// Par défaut, les données sont dans ../lux-lectio-donnees (à côté du dossier du code) :
// il suffit alors de lancer « npm start ».
const donnees = process.env.LUXLECTIO_DONNEES ?? resolve("..", "lux-lectio-donnees");
const dossierTextes = process.env.LUXLECTIO_TEXTES ?? join(donnees, "textes");
const dossierContenus = process.env.LUXLECTIO_CONTENUS ?? join(donnees, "contenus");
const zones = existsSync(dossierTextes) ? chargerZones(dossierTextes, process.env.LUXLECTIO_ZONE ?? "romain") : {};
const contenus = existsSync(dossierContenus) ? new ContenusDossier(dossierContenus) : undefined;

const dossierCorrections = process.env.LUXLECTIO_CORRECTIONS ?? join(donnees, "corrections");
const cleAdmin = process.env.LUXLECTIO_ADMIN_KEY?.trim() || undefined;
const cleGemini = process.env.LUXLECTIO_GEMINI_CLE?.trim();
const cles = (process.env.LUXLECTIO_OWNER_KEYS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const app = createApp({
  zones,
  dossierArchiveAelf: process.env.LUXLECTIO_ARCHIVE_AELF ?? join(donnees, "archive-aelf"),
  contenus,
  bibles: new ContenusDossier(join(donnees, "bibles")),
  zoneParDefaut: process.env.LUXLECTIO_ZONE,
  fetch: (url) => fetch(url, { headers: { "User-Agent": "LuxLectio/0.2" } }),
  ownerKeys: cles,
  cleAdmin,
  dossierTextes,
  corrections: new Corrections(dossierCorrections),
  surcharges: new Surcharges(dossierCorrections),
  clesApi: new ClesApi(dossierCorrections),
  origines: (process.env.LUXLECTIO_ORIGINES ?? "*").split(",").map((o) => o.trim()).filter(Boolean),
  limiteParMinute: Number(process.env.LUXLECTIO_LIMITE ?? 0),
  textesPublics: process.env.LUXLECTIO_TEXTES_PUBLICS === "1",
  assistant: {
    gemini: cleGemini ? { cle: cleGemini, modele: process.env.LUXLECTIO_GEMINI_MODELE || undefined } : undefined,
    cle: process.env.LUXLECTIO_ASSISTANT_CLE || undefined,
    modele: process.env.LUXLECTIO_ASSISTANT_MODELE || undefined,
    limiteParHeure: Number(process.env.LUXLECTIO_ASSISTANT_LIMITE) || undefined,
  },
  serveur: { dossierDonnees: donnees, commandeMaj: process.env.LUXLECTIO_COMMANDE_MAJ || undefined },
  sources: {
    enabled: { aelf: !disabled.has("aelf"), evangelizo: !disabled.has("evangelizo") },
    aelfZone: process.env.AELF_ZONE ?? "france",
  },
});

const port = Number(process.env.PORT ?? 8787);
// Par défaut, seul ce PC peut joindre l'API (en mode local, les textes sont ouverts).
// Pour un serveur en ligne : LUXLECTIO_HOTE=0.0.0.0, avec des clés (LUXLECTIO_OWNER_KEYS).
const hote = process.env.LUXLECTIO_HOTE ?? "127.0.0.1";
const serveur = serve({ fetch: app.fetch, port, hostname: hote });
serveur.on("error", (err: NodeJS.ErrnoException) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Le port ${port} est déjà utilisé : une ancienne API tourne encore.`);
    console.error(`Arrêtez-la (Ctrl+C dans son terminal, ou : taskkill //F //IM node.exe), ou lancez sur un autre port : PORT=8788 node dist/server/main.js`);
    process.exit(1);
  }
  throw err;
});
serveur.on("listening", () => {
  console.log(`Lux Lectio — http://${hote === "0.0.0.0" ? "localhost" : hote}:${port}/${hote === "127.0.0.1" ? " (visible de ce PC seulement)" : ""}`);
  console.log(`Textes liturgiques : ${Object.keys(zones).join(", ") || `aucun (dossier ${dossierTextes} introuvable)`}`);
  console.log(`Bible, magistère, saints : ${contenus ? dossierContenus : `aucun (dossier ${dossierContenus} introuvable)`}`);
  console.log(cleAdmin ? `Console d'administration : activée (corrections dans ${dossierCorrections})` : "Console d'administration : désactivée (LUXLECTIO_ADMIN_KEY non définie)");
  console.log(process.env.LUXLECTIO_TEXTES_PUBLICS === "1" ? "Textes ouverts à tous (diffusion autorisée)." : cles.length ? "Mode en ligne : les textes demandent une clé d'API." : "Mode local : textes ouverts, aucune clé à saisir.");
});
