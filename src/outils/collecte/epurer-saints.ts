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

/** Saints catholiques que Wikidata rattache aussi (ou seulement) à une Église orthodoxe. */
const TOUJOURS_GARDES = new Set(["Q267773" /* Hélène d'Anjou, reine de Serbie, catholique */]);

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

  // Églises et religions citées (P1049 « vénéré par », P140 « religion ») : libellés pour les reconnaître.
  const citees = [...new Set([...fiches.values()].flatMap((e) => [...valeurs(e, "P1049"), ...valeurs(e, "P140")].map(itemDe)).filter((x): x is string => !!x))];
  const eglises = await entites(http, citees, "frwiki");
  const estCatholique = (q: string) => EGLISES_CATHOLIQUES.has(q) || /catholique|catholic/i.test(libelle(eglises.get(q)));
  const autreEglise = (q: string) => !estCatholique(q) && NON_CATHOLIQUE.test(libelle(eglises.get(q)));

  const retires: { id: string; nom: string; raison: string }[] = [];
  const gardes = donnees.saints.filter((s) => {
    const ds = pars.get(s.id) ?? [[]];
    const precises = ds.filter((d) => d.length > 0);
    if (precises.length) {
      if (precises.some((d) => d.some(autoriteCatholique)) || ds.some((d) => d.length === 0)) return true;
      retires.push({ id: s.id, nom: s.nom, raison: "titre conféré par une autre Église" });
      return false;
    }
    if (TOUJOURS_GARDES.has(s.id)) return true;
    // Sans autorité précisée : on garde, sauf si Wikidata le rattache à une autre Église et jamais à l'Église catholique.
    const e = fiches.get(s.id);
    const rattachements = e ? [...valeurs(e, "P1049"), ...valeurs(e, "P140")].map(itemDe).filter((x): x is string => !!x) : [];
    // Les saints d’avant la séparation de 1054 (ou de date inconnue, souvent des martyrs anciens) sont gardés.
    const mort = (e ? dateWikidata(valeurs(e, "P570")[0]) : undefined) ?? s.mort ?? "";
    const annee = /^-/.test(mort) ? 0 : Number(mort.slice(0, 4)) || null;
    if (annee === null || annee < 1054) return true;
    if (rattachements.length && !rattachements.some(estCatholique) && rattachements.some(autreEglise)) {
      retires.push({ id: s.id, nom: s.nom, raison: `rattaché à : ${rattachements.map((q) => libelle(eglises.get(q))).join(", ")}` });
      return false;
    }
    return true;
  });

  journal(`BILAN : ${gardes.length} gardés, ${retires.length} retirés`);
  for (const r of retires.slice(0, 400)) journal(`   - ${r.nom} (${r.id}) : ${r.raison}`);
  if (process.argv.includes("--essai")) return;

  copyFileSync(fichier, join(contenus, "saints", "saints.avant-epuration.json"));
  const parDate: Record<string, string[]> = {};
  for (const s of gardes) for (const f of s.fetes) (parDate[f] ??= []).push(s.id);
  ecrireJson(fichier, {
    ...donnees,
    note: "Saints et bienheureux de l'Église catholique d'après Wikidata ; après 1054, ceux que Wikidata rattache seulement à une autre Église sont écartés.",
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
