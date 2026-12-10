/**
 * Clés des textes liturgiques, sans année.
 *
 * Un texte n'est jamais rangé sous une date : il est rangé sous une clé qui décrit sa place
 * dans l'année liturgique (« avent-semaine-2-jeudi », « to-dimanche-07-B », « saint-joseph »).
 * Chaque année, le moteur calcule la clé de chaque jour et retrouve le texte.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import type { LiturgicalDay } from "./calendar.js";
import type { Celebration } from "./types.js";
import type { SeasonInfo } from "./season.js";
import { movableDays } from "./movable.js";
import { resolveCalendar } from "./calendars.js";
import { toDay } from "./date.js";

/** Messe : lectures du jour. Office : Liturgie des Heures (laudes, vêpres, etc.). */
export type TypeTexte = "messe" | "office";

export const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"] as const;
const MOIS = ["", "janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];

const deux = (n: number) => String(n).padStart(2, "0");
const slug = (id: string) => id.replace(/_/g, "-");

/** Célébrations du temporal rangées sous un nom fixe (leurs lectures changent selon l'année A, B, C). */
const TEMPORAL_NOMME: Record<string, string> = {
  christmas: "noel",
  epiphany: "epiphanie",
  baptism_of_the_lord: "bapteme-du-seigneur",
  ash_wednesday: "mercredi-des-cendres",
  palm_sunday: "rameaux",
  holy_thursday: "jeudi-saint",
  good_friday: "vendredi-saint",
  holy_saturday: "veillee-pascale",
  easter_sunday: "paques",
  divine_mercy_sunday: "paques-dimanche-2",
  ascension: "ascension",
  pentecost: "pentecote",
  mary_mother_of_the_church: "marie-mere-de-l-eglise",
  trinity_sunday: "sainte-trinite",
  corpus_christi: "saint-sacrement",
  sacred_heart: "sacre-coeur",
  immaculate_heart_of_mary: "coeur-immacule-de-marie",
  christ_the_king: "christ-roi",
  holy_family: "sainte-famille",
};

/** Célébrations du temporal dont les textes ne dépendent pas de l'année A, B, C. */
const SANS_CYCLE = new Set([
  "christmas",
  "epiphany",
  "ash_wednesday",
  "holy_thursday",
  "good_friday",
  "mary_mother_of_the_church",
  "immaculate_heart_of_mary",
]);

/** Clé du temporal d'un jour : dimanche ou férie, sans tenir compte des saints. */
export function cleTemporal(info: SeasonInfo, type: TypeTexte, calendrier = "universal"): string {
  const jour = JOURS[info.weekday] ?? "dimanche";
  // À l'office, les jours rangés par date prennent aussi les psaumes du jour de la semaine.
  const office = type === "office" ? `-${jour}` : "";
  const dimanche = info.weekday === 0;
  const [, mm, jj] = info.date.split("-").map(Number) as [number, number, number];
  const w = info.week;

  switch (info.season) {
    case "advent":
      if (!dimanche && mm === 12 && jj >= 17) return `avent-${jj}-decembre${office}`;
      return dimanche ? `avent-dimanche-${w}-${info.sundayCycle}` : `avent-semaine-${w}-${jour}`;

    case "christmas": {
      if (dimanche) return `noel-dimanche-${deux(jj)}-${MOIS[mm]}-${info.sundayCycle}`;
      if (mm === 1) {
        // Après l'Épiphanie (fêtée un dimanche en France), les jours se nomment « lundi après l'Épiphanie »...
        const options = resolveCalendar(calendrier).options;
        const epiphanie = movableDays(Number(info.date.slice(0, 4)), options).epiphany;
        if (toDay(info.date) > epiphanie) return `apres-epiphanie-${jour}`;
      }
      return `noel-${jj}-${MOIS[mm]}${office}`;
    }

    case "ordinary_time":
      if (dimanche) return `to-dimanche-${deux(w ?? 0)}-${info.sundayCycle}`;
      // Messe et office de semaine changent selon l'année paire ou impaire
      // (lectures de la messe ; à l'office, l'AELF alterne aussi certains éléments).
      return `to-semaine-${deux(w ?? 0)}-${jour}-${info.weekdayCycle}`;

    case "lent":
      if (w === 0) return `careme-cendres-${jour}`;
      if (w === 6) return dimanche ? `rameaux-${info.sundayCycle}` : `semaine-sainte-${jour}`;
      return dimanche ? `careme-dimanche-${w}-${info.sundayCycle}` : `careme-semaine-${w}-${jour}`;

    case "paschal_triduum":
      return `triduum-${jour}`;

    case "easter":
      if (w === null) return `pentecote-${info.sundayCycle}`;
      if (w === 1) return dimanche ? `paques-${info.sundayCycle}` : `paques-octave-${jour}`;
      return dimanche ? `paques-dimanche-${w}-${info.sundayCycle}` : `paques-semaine-${w}-${jour}`;
  }
}

/** Clé d'une célébration donnée, un jour donné. */
export function cleCelebration(c: Celebration, info: SeasonInfo, type: TypeTexte, calendrier = "universal"): string {
  if (c.source === "temporal") {
    const nom = TEMPORAL_NOMME[c.id];
    if (!nom) return cleTemporal(info, type, calendrier);
    return SANS_CYCLE.has(c.id) ? nom : `${nom}-${info.sundayCycle}`;
  }
  if (c.id === "saturday_of_mary") return "samedi-vierge-marie";
  // Une fête du Seigneur ou une solennité qui tombe un dimanche peut avoir des lectures propres à l'année.
  if (info.weekday === 0 && (c.rank === "solemnity" || c.rank === "feast")) {
    return `saint-${slug(c.id)}-dimanche-${info.sundayCycle}`;
  }
  return `saint-${slug(c.id)}`;
}

export interface ClesDuJour {
  /** Clé de la célébration retenue par le calendrier (texte par défaut). */
  principale: string;
  /** Clé du dimanche ou de la férie : les mémoires reprennent souvent ses lectures. */
  temporal: string;
  /** Autres textes possibles ce jour-là (mémoires facultatives, commémoraisons). */
  autres: { celebration: string; nom: string; cle: string }[];
}

export function clesDuJour(jour: LiturgicalDay, type: TypeTexte): ClesDuJour {
  const temporal = cleTemporal(jour, type, jour.calendar);
  const principale = cleCelebration(jour.celebration, jour, type, jour.calendar);
  const autres = jour.options.map((c) => ({ celebration: c.id, nom: c.name, cle: cleCelebration(c, jour, type, jour.calendar) }));
  // Un jour de mémoire, la férie reste un choix possible (et inversement).
  if (principale !== temporal && jour.celebration.rank !== "solemnity" && jour.celebration.rank !== "triduum") {
    if (!autres.some((a) => a.cle === temporal)) autres.push({ celebration: "ferie", nom: "Férie", cle: temporal });
  }
  return { principale, temporal, autres };
}

/**
 * Choisit la clé à servir parmi les textes disponibles.
 * Une mémoire sans lectures propres reprend celles de la férie.
 */
export function choisirCle(cles: { principale: string; temporal: string }, disponible: (cle: string) => boolean): string | null {
  if (disponible(cles.principale)) return cles.principale;
  if (disponible(cles.temporal)) return cles.temporal;
  return null;
}

/** Office du soir qui appartient au lendemain (premières vêpres du dimanche et des solennités). */
const RESSOURCES_DU_SOIR = new Set(["vepres", "complies"]);
const RANGS_AVEC_VEILLE = new Set(["sunday", "solemnity"]);

/**
 * Clés pour une ressource donnée (messe, laudes, vêpres...).
 * Le samedi soir et la veille d'une solennité, vêpres et complies sont celles du lendemain.
 */
export function clesPourRessource(
  jour: LiturgicalDay,
  ressource: string,
  lendemain?: () => LiturgicalDay,
): ClesDuJour {
  const type: TypeTexte = ressource === "messes" ? "messe" : "office";
  const cles = clesDuJour(jour, type);
  if (!RESSOURCES_DU_SOIR.has(ressource) || !lendemain) return cles;
  const demain = lendemain();
  const rangAujourdhui = jour.celebration.rank;
  if (!RANGS_AVEC_VEILLE.has(demain.celebration.rank)) return cles;
  if (rangAujourdhui === "solemnity" || rangAujourdhui === "triduum") {
    // Deux solennités qui se suivent : la plus haute garde les vêpres (préséance).
    if (jour.celebration.precedence <= demain.celebration.precedence) return cles;
  }
  const veille = `veille-${clesDuJour(demain, type).principale}`;
  return { principale: veille, temporal: veille, autres: [] };
}
