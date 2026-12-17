/**
 * Épure la liste des saints déjà collectée : retire ceux que l'Église catholique ne reconnaît pas
 * (même règle que la collecte), sans retélécharger biographies ni images.
 *
 *   node dist/outils/collecte/epurer-saints.js --contenus <dossier contenus> [--essai]
 *
 * Une copie de l'ancienne liste est gardée dans saints/saints.avant-epuration.json.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { ecrireJson, Http, journal } from "./http.js";
import { EGLISES_CATHOLIQUES, NON_CATHOLIQUE } from "./saints-papes.js";
import { dateWikidata, entites, itemDe, libelle, qid, sparql, valeurs } from "./wikimedia.js";

const arg = (n: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};

interface Fiche { id: string; nom: string; mort?: string | null; fetes: string[] }

async function main() {
  const contenus = resolve(arg("contenus") ?? "");
  const fichier = join(contenus, "saints", "saints.json");
  if (!existsSync(fichier)) throw new Error(`Introuvable : ${fichier}`);
  const donnees = JSON.parse(readFileSync(fichier, "utf8")) as { saints: Fiche[]; parDate: Record<string, string[]>; note?: string };
  const http = new Http({ cache: resolve(contenus, "..", "cache-collecte"), parSite: 2, pause: 300 });

  journal(`${donnees.saints.length} saints dans la liste actuelle`);
  const lignes = await sparql(
    http,
    `SELECT ?s (GROUP_CONCAT(DISTINCT ?par; separator="|") AS ?pars) WHERE {
       ?s p:P411 ?st . ?st ps:P411 ?statut . VALUES ?statut { wd:Q43115 wd:Q51626 }
       OPTIONAL { ?st pq:P1027 ?par }
     } GROUP BY ?s ?statut`,
  );
  if (!lignes.length) throw new Error("Wikidata n'a rien renvoyé : réessayer plus tard.");
  const pars = new Map<string, string[][]>();
  for (const l of lignes) {
    const id = qid(l.s!);
    if (!pars.has(id)) pars.set(id, []);
    pars.get(id)!.push((l.pars ?? "").split("|").filter(Boolean).map(qid));
  }
  const autorites = await entites(http, [...new Set([...pars.values()].flat(2))]);
  const autoriteCatholique = (p: string) => !NON_CATHOLIQUE.test(libelle(autorites.get(p)));

  // Saints dont aucune déclaration ne précise l'autorité : il faut regarder la date et P1049.
  const sansPrecision = donnees.saints.filter((s) => (pars.get(s.id) ?? [[]]).every((d) => d.length === 0)).map((s) => s.id);
  const fiches = await entites(http, sansPrecision, "frwiki");

  const retires: { id: string; nom: string; raison: string }[] = [];
  const gardes = donnees.saints.filter((s) => {
    const ds = pars.get(s.id) ?? [[]];
    const precises = ds.filter((d) => d.length > 0);
    if (precises.length) {
      if (precises.some((d) => d.some(autoriteCatholique))) return true;
      retires.push({ id: s.id, nom: s.nom, raison: "reconnu par une autre Église" });
      return false;
    }
    const e = fiches.get(s.id);
    const mort = e ? dateWikidata(valeurs(e, "P570")[0]) : s.mort ?? undefined;
    const annee = Number((mort ?? "").replace(/^-/, "").slice(0, 4)) || null;
    const veneres = e ? valeurs(e, "P1049").map(itemDe) : [];
    const parLEglise = veneres.some((v) => v && EGLISES_CATHOLIQUES.has(v));
    if (parLEglise) return true;
    if (veneres.length) {
      retires.push({ id: s.id, nom: s.nom, raison: "vénéré par une autre Église" });
      return false;
    }
    if (annee !== null && annee < 1054) return true;
    retires.push({ id: s.id, nom: s.nom, raison: annee === null ? "date et autorité inconnues" : `après 1054 sans reconnaissance catholique (${annee})` });
    return false;
  });

  journal(`${gardes.length} gardés, ${retires.length} retirés`);
  for (const r of retires.slice(0, 40)) journal(`   - ${r.nom} (${r.id}) : ${r.raison}`);
  if (process.argv.includes("--essai")) return;

  copyFileSync(fichier, join(contenus, "saints", "saints.avant-epuration.json"));
  const parDate: Record<string, string[]> = {};
  for (const s of gardes) for (const f of s.fetes) (parDate[f] ??= []).push(s.id);
  ecrireJson(fichier, {
    ...donnees,
    note: "Saints et bienheureux reconnus par l'Église catholique d'après Wikidata (autorité catholique, vénération par l'Église catholique, ou Église indivise avant 1054).",
    epuration: new Date().toISOString(),
    saints: gardes,
    parDate,
  });
  ecrireJson(join(contenus, "saints", "saints-retires.json"), retires);
  journal("Liste épurée enregistrée.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
