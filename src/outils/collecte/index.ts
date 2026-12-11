/**
 * Collecte des contenus de Lux Lectio (à lancer sur une machine qui a accès à Internet).
 *
 *   node dist/outils/collecte/index.js --sortie "<dossier contenus>" [options]
 *
 * Options :
 *   --cache <dossier>        cache des pages téléchargées (défaut : <sortie>/../cache-collecte)
 *   --seulement <liste>      papes-vatican,conciles,doctrine,papes,saints,prieres,citations (défaut : tout)
 *   --langues fr,la,it,en    ordre de préférence des langues pour vatican.va
 *   --papes leon-xiv,…       ne traiter que ces papes (vatican.va)
 *   --toutes-rubriques       documents des papes : aussi homélies, audiences, discours, messages
 *                            (par défaut : encycliques, exhortations, constitutions, lettres apostoliques,
 *                            motu proprio, bulles)
 *   --limite <n>             nombre maximal de saints (essai)
 *   --sans-images            ne pas télécharger les miniatures
 *   --sans-biographies       ne pas télécharger les biographies
 *   --sans-ecrits            ne pas télécharger les écrits (Wikisource)
 *   --max-oeuvres <n>        œuvres par auteur (défaut 150)
 *   --max-pages <n>          sous-pages par œuvre (défaut 400)
 *   --bavard                 affiche chaque page téléchargée
 *
 * Une collecte interrompue se relance avec la même commande : les pages déjà
 * téléchargées sont lues dans le cache.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { join, resolve } from "node:path";
import { collecterCitations } from "./citations.js";
import { collecterConciles } from "./conciles.js";
import { ecrireJson, Http, journal, slug } from "./http.js";
import { collecterFichesPapes, collecterSaints } from "./saints-papes.js";
import { collecterConcilesVatican, collecterDicastere, collecterPapes, collecterPrieresVatican, type PriereCollectee } from "./vatican.js";
import { oeuvreWikisource, pagesDeCategorie } from "./wikimedia.js";

function argument(nom: string): string | undefined {
  const i = process.argv.indexOf(`--${nom}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const drapeau = (nom: string) => process.argv.includes(`--${nom}`);

const CATEGORIES_PRIERES = [
  "Catégorie:Prières",
  "Catégorie:Prières catholiques",
  "Catégorie:Prières chrétiennes",
  "Catégorie:Litanies",
  "Catégorie:Hymnes",
  "Catégorie:Cantiques",
  "Catégorie:Neuvaines",
];

async function prieresWikisource(http: Http): Promise<PriereCollectee[]> {
  const titres = new Set<string>();
  for (const c of CATEGORIES_PRIERES) for (const t of await pagesDeCategorie(http, "fr", c, 2)) titres.add(t);
  const res: PriereCollectee[] = [];
  for (const t of titres) {
    // Livres entiers rangés dans ces catégories (psautiers, catéchismes, recueils) : ce ne sont pas des prières.
    if (/psaumes|psautier|catéchisme|catechisme|recueil|livre d|bréviaire|missel|œuvres|oeuvres/i.test(t)) continue;
    const o = await oeuvreWikisource(http, "fr", t, "", 0);
    if (!o) continue;
    const textes = o.elements.filter((e) => e.type === "paragraphe").map((e) => e.texte);
    if (textes.length === 0 || textes.length > 80 || textes.join("").length > 40000) continue;
    res.push({ id: `ws-${slug(t)}`, titre: o.titre, categorie: "Prières, litanies et hymnes (Wikisource)", francais: textes, source: "Wikisource", url: o.url, droits: o.droits });
  }
  journal(`Wikisource — prières, litanies, hymnes : ${res.length}`);
  return res;
}

export async function collecter() {
  const sortieArg = argument("sortie");
  if (!sortieArg) {
    console.error('Usage : node dist/outils/collecte/index.js --sortie "<dossier contenus>" [--seulement saints,papes,…]');
    process.exit(1);
  }
  const sortie = resolve(sortieArg);
  const cache = resolve(argument("cache") ?? join(sortie, "..", "cache-collecte"));
  const http = new Http({ cache, parSite: 3, pause: 200, bavard: drapeau("bavard") });
  const etapes = new Set((argument("seulement") ?? "papes-vatican,conciles,doctrine,papes,saints,prieres,citations").split(","));
  const langues = (argument("langues") ?? "fr,la,it,en,es,pt,de").split(",");
  const papes = argument("papes") ? new Set(argument("papes")!.split(",")) : undefined;
  const o = {
    limite: argument("limite") ? Number(argument("limite")) : undefined,
    images: !drapeau("sans-images"),
    biographies: !drapeau("sans-biographies"),
    ecrits: !drapeau("sans-ecrits"),
    maxOeuvres: Number(argument("max-oeuvres") ?? 150),
    maxPagesParOeuvre: Number(argument("max-pages") ?? 400),
  };
  journal(`Collecte vers ${sortie}`);
  journal(`Cache : ${cache}`);
  const bilan: Record<string, unknown> = { debut: new Date().toISOString() };

  if (etapes.has("papes-vatican")) bilan.documentsPontificaux = await collecterPapes(http, sortie, langues, papes, drapeau("toutes-rubriques"));
  if (etapes.has("conciles")) {
    bilan.concilesVatican = await collecterConcilesVatican(http, sortie, langues);
    bilan.conciles = await collecterConciles(http, sortie, o);
  }
  if (etapes.has("doctrine")) bilan.doctrineFoi = await collecterDicastere(http, sortie, langues);
  if (etapes.has("papes")) bilan.papes = await collecterFichesPapes(http, sortie, o);
  if (etapes.has("saints")) bilan.saints = await collecterSaints(http, sortie, o);
  if (etapes.has("prieres")) {
    const prieres = [...(await collecterPrieresVatican(http, sortie)), ...(await prieresWikisource(http))];
    ecrireJson(join(sortie, "prieres", "collectees.json"), { collecte: new Date().toISOString(), prieres });
    bilan.prieres = prieres.length;
  }
  if (etapes.has("citations")) bilan.citations = await collecterCitations(http, sortie);
  bilan.fin = new Date().toISOString();
  bilan.http = http.stats;
  ecrireJson(join(sortie, "bilan-collecte.json"), bilan);
  journal("Terminé.", JSON.stringify(bilan, null, 2));
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("outils/collecte/index.js")) {
  collecter().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
