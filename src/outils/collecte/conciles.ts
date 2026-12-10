/**
 * Les 21 conciles œcuméniques reconnus par l'Église catholique.
 * Pour chacun : fiche, histoire (Wikipédia, CC BY-SA), documents.
 *  - Vatican I et Vatican II : textes du Saint-Siège (vatican.va) ;
 *  - les autres : textes trouvés sur Wikisource (français, puis latin), marqués « à vérifier »,
 *    car il n'existe pas en ligne de traduction française complète libre de droits.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { join } from "node:path";
import { ecrireJson, Http, journal, lireJsonSi } from "./http.js";
import { biographieWikipedia, oeuvreWikisource, rechercheWikisource } from "./wikimedia.js";

export interface Concile {
  numero: number;
  id: string;
  nom: string;
  dates: string;
  lieu: string;
  papes: string;
  wikipedia: string;
  /** Mots qui doivent figurer dans le titre d'une page Wikisource pour la retenir. */
  motsCles: string[];
  latin: string;
}

export const CONCILES: Concile[] = [
  { numero: 1, id: "nicee-i", nom: "Premier concile de Nicée", dates: "325", lieu: "Nicée", papes: "Sylvestre Ier", wikipedia: "Premier concile de Nicée", motsCles: ["Nicée"], latin: "Concilium Nicaenum I" },
  { numero: 2, id: "constantinople-i", nom: "Premier concile de Constantinople", dates: "381", lieu: "Constantinople", papes: "Damase Ier", wikipedia: "Premier concile de Constantinople", motsCles: ["Constantinople"], latin: "Concilium Constantinopolitanum I" },
  { numero: 3, id: "ephese", nom: "Concile d'Éphèse", dates: "431", lieu: "Éphèse", papes: "Célestin Ier", wikipedia: "Concile d'Éphèse", motsCles: ["Éphèse"], latin: "Concilium Ephesinum" },
  { numero: 4, id: "chalcedoine", nom: "Concile de Chalcédoine", dates: "451", lieu: "Chalcédoine", papes: "Léon Ier", wikipedia: "Concile de Chalcédoine", motsCles: ["Chalcédoine"], latin: "Concilium Chalcedonense" },
  { numero: 5, id: "constantinople-ii", nom: "Deuxième concile de Constantinople", dates: "553", lieu: "Constantinople", papes: "Vigile", wikipedia: "Deuxième concile de Constantinople", motsCles: ["Constantinople"], latin: "Concilium Constantinopolitanum II" },
  { numero: 6, id: "constantinople-iii", nom: "Troisième concile de Constantinople", dates: "680-681", lieu: "Constantinople", papes: "Agathon, Léon II", wikipedia: "Troisième concile de Constantinople", motsCles: ["Constantinople"], latin: "Concilium Constantinopolitanum III" },
  { numero: 7, id: "nicee-ii", nom: "Deuxième concile de Nicée", dates: "787", lieu: "Nicée", papes: "Adrien Ier", wikipedia: "Deuxième concile de Nicée", motsCles: ["Nicée"], latin: "Concilium Nicaenum II" },
  { numero: 8, id: "constantinople-iv", nom: "Quatrième concile de Constantinople", dates: "869-870", lieu: "Constantinople", papes: "Adrien II", wikipedia: "Quatrième concile de Constantinople (catholique)", motsCles: ["Constantinople"], latin: "Concilium Constantinopolitanum IV" },
  { numero: 9, id: "latran-i", nom: "Premier concile du Latran", dates: "1123", lieu: "Rome", papes: "Calixte II", wikipedia: "Premier concile du Latran", motsCles: ["Latran"], latin: "Concilium Lateranense I" },
  { numero: 10, id: "latran-ii", nom: "Deuxième concile du Latran", dates: "1139", lieu: "Rome", papes: "Innocent II", wikipedia: "Deuxième concile du Latran", motsCles: ["Latran"], latin: "Concilium Lateranense II" },
  { numero: 11, id: "latran-iii", nom: "Troisième concile du Latran", dates: "1179", lieu: "Rome", papes: "Alexandre III", wikipedia: "Troisième concile du Latran", motsCles: ["Latran"], latin: "Concilium Lateranense III" },
  { numero: 12, id: "latran-iv", nom: "Quatrième concile du Latran", dates: "1215", lieu: "Rome", papes: "Innocent III", wikipedia: "Quatrième concile du Latran", motsCles: ["Latran"], latin: "Concilium Lateranense IV" },
  { numero: 13, id: "lyon-i", nom: "Premier concile de Lyon", dates: "1245", lieu: "Lyon", papes: "Innocent IV", wikipedia: "Premier concile de Lyon", motsCles: ["Lyon"], latin: "Concilium Lugdunense I" },
  { numero: 14, id: "lyon-ii", nom: "Deuxième concile de Lyon", dates: "1274", lieu: "Lyon", papes: "Grégoire X", wikipedia: "Deuxième concile de Lyon", motsCles: ["Lyon"], latin: "Concilium Lugdunense II" },
  { numero: 15, id: "vienne", nom: "Concile de Vienne", dates: "1311-1312", lieu: "Vienne (Dauphiné)", papes: "Clément V", wikipedia: "Concile de Vienne", motsCles: ["Vienne"], latin: "Concilium Viennense" },
  { numero: 16, id: "constance", nom: "Concile de Constance", dates: "1414-1418", lieu: "Constance", papes: "Grégoire XII, Martin V", wikipedia: "Concile de Constance", motsCles: ["Constance"], latin: "Concilium Constantiense" },
  { numero: 17, id: "bale-ferrare-florence", nom: "Concile de Bâle-Ferrare-Florence", dates: "1431-1445", lieu: "Bâle, Ferrare, Florence, Rome", papes: "Martin V, Eugène IV", wikipedia: "Concile de Florence", motsCles: ["Florence", "Bâle", "Ferrare"], latin: "Concilium Florentinum" },
  { numero: 18, id: "latran-v", nom: "Cinquième concile du Latran", dates: "1512-1517", lieu: "Rome", papes: "Jules II, Léon X", wikipedia: "Cinquième concile du Latran", motsCles: ["Latran"], latin: "Concilium Lateranense V" },
  { numero: 19, id: "trente", nom: "Concile de Trente", dates: "1545-1563", lieu: "Trente", papes: "Paul III, Jules III, Pie IV", wikipedia: "Concile de Trente", motsCles: ["Trente"], latin: "Concilium Tridentinum" },
  { numero: 20, id: "vatican-i", nom: "Premier concile du Vatican", dates: "1869-1870", lieu: "Rome", papes: "Pie IX", wikipedia: "Premier concile œcuménique du Vatican", motsCles: ["Vatican"], latin: "Concilium Vaticanum I" },
  { numero: 21, id: "vatican-ii", nom: "Deuxième concile du Vatican", dates: "1962-1965", lieu: "Rome", papes: "Jean XXIII, Paul VI", wikipedia: "Deuxième concile œcuménique du Vatican", motsCles: ["Vatican"], latin: "Concilium Vaticanum II" },
];

const pertinent = (titre: string, c: Concile) =>
  /concile|concilium|canon|décret|symbole|définition|session|sessio|decret/i.test(titre) && c.motsCles.some((m) => titre.toLowerCase().includes(m.toLowerCase()));

export async function collecterConciles(http: Http, sortie: string, options: { maxPagesParOeuvre: number }) {
  const resume = [];
  for (const c of CONCILES) {
    const histoire = await biographieWikipedia(http, c.wikipedia);
    const documents: Record<string, unknown>[] = lireJsonSi<Record<string, unknown>[]>(join(sortie, "conciles", c.id, "documents.json")) ?? [];
    if (c.id !== "vatican-i" && c.id !== "vatican-ii") {
      const titres = new Set<string>();
      for (const [langue, requete] of [
        ["fr", `${c.nom} canons`],
        ["fr", `${c.nom}`],
        ["la", `${c.latin}`],
      ] as const) {
        for (const t of await rechercheWikisource(http, langue, requete)) {
          if (titres.has(t) || !pertinent(t, c)) continue;
          titres.add(t);
          const o = await oeuvreWikisource(http, langue, t, c.nom, options.maxPagesParOeuvre);
          if (!o) continue;
          o.genre = "Texte conciliaire (à vérifier)";
          ecrireJson(join(sortie, "conciles", c.id, `${o.id}.json`), { ...o, aVerifier: true });
          documents.push({ id: o.id, titre: o.titre, genre: o.genre, langue, url: o.url, aVerifier: true });
        }
      }
      ecrireJson(join(sortie, "conciles", c.id, "documents.json"), documents);
    }
    ecrireJson(join(sortie, "conciles", c.id, "index.json"), { ...c, histoire, documents });
    resume.push({ id: c.id, numero: c.numero, nom: c.nom, dates: c.dates, lieu: c.lieu, papes: c.papes, documents: documents.length, histoire: !!histoire });
    journal(`Conciles — ${c.nom} : ${documents.length} documents${histoire ? ", histoire" : ""}`);
  }
  ecrireJson(join(sortie, "conciles", "index.json"), { conciles: resume });
  return resume.length;
}
