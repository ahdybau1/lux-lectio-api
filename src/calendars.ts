/**
 * Calendriers disponibles : options de dates mobiles + célébrations propres.
 *
 * Les calendriers propres ci-dessous ne contiennent pour l'instant que les patrons
 * de l'Europe et de l'Italie (élevés au rang de fête). Ils doivent être complétés
 * et vérifiés à partir des calendriers propres approuvés de chaque pays.
 */

import { PRESETS, UNIVERSAL, type CalendarOptions } from "./options.js";
import { override, type FixedEntry } from "./sanctoral.js";

export interface CalendarDefinition {
  id: string;
  options: CalendarOptions;
  proper: FixedEntry[];
}

/** Patrons de l'Europe : fêtes dans les calendriers des pays européens (à vérifier pays par pays). */
const PATRONS_OF_EUROPE: FixedEntry[] = [
  override("cyril_and_methodius", "F"),
  override("catherine_of_siena", "F"),
  override("benedict", "F"),
  override("bridget", "F"),
  override("teresa_benedicta", "F"),
];

export const CALENDARS: Record<string, CalendarDefinition> = {
  universal: { id: "universal", options: UNIVERSAL, proper: [] },
  fr: { id: "fr", options: PRESETS.fr as CalendarOptions, proper: [...PATRONS_OF_EUROPE] },
  "aelf-romain": { id: "aelf-romain", options: PRESETS["aelf-romain"] as CalendarOptions, proper: [] },
  "aelf-afrique": { id: "aelf-afrique", options: PRESETS["aelf-afrique"] as CalendarOptions, proper: [] },
  be: { id: "be", options: PRESETS.be as CalendarOptions, proper: [...PATRONS_OF_EUROPE] },
  ca: { id: "ca", options: PRESETS.ca as CalendarOptions, proper: [] },
  lu: { id: "lu", options: PRESETS.lu as CalendarOptions, proper: [...PATRONS_OF_EUROPE] },
  mc: { id: "mc", options: PRESETS.mc as CalendarOptions, proper: [...PATRONS_OF_EUROPE] },
  ch: { id: "ch", options: PRESETS.ch as CalendarOptions, proper: [...PATRONS_OF_EUROPE] },
  it: {
    id: "it",
    options: PRESETS.it as CalendarOptions,
    proper: [...PATRONS_OF_EUROPE, override("francis_of_assisi", "F")],
  },
};

/** Décisions ponctuelles du Saint-Siège pour une année donnée. */
export interface YearException {
  year: number;
  celebrationId: string;
  /** Nouvelle date ISO, ou null pour supprimer la célébration cette année-là. */
  date: string | null;
  source: string;
}

export const YEAR_EXCEPTIONS: YearException[] = [
  {
    year: 2022,
    celebrationId: "nativity_of_john_the_baptist",
    date: "2022-06-23",
    source: "Dicastère pour le Culte divin : Sacré-Cœur le 24 juin 2022, Nativité de saint Jean-Baptiste anticipée au 23 juin",
  },
];

export function resolveCalendar(input?: string | Partial<CalendarOptions> | CalendarDefinition): CalendarDefinition {
  if (input === undefined) return CALENDARS.universal as CalendarDefinition;
  if (typeof input === "string") {
    const cal = CALENDARS[input];
    if (!cal) throw new Error(`Calendrier inconnu : « ${input} »`);
    return cal;
  }
  if ("proper" in input && "options" in input) return input as CalendarDefinition;
  return { id: "custom", options: { ...UNIVERSAL, ...(input as Partial<CalendarOptions>) }, proper: [] };
}

/**
 * Zones de l'AELF et calendrier du moteur pour chacune.
 * Dates mobiles relevées dans l'archive AELF ; la zone « afrique » de l'AELF est l'Afrique du Nord.
 */
export const CALENDRIER_DE_ZONE: Record<string, string> = {
  romain: "aelf-romain",
  france: "fr",
  afrique: "aelf-afrique",
  belgique: "be",
  canada: "ca",
  luxembourg: "lu",
  monaco: "mc",
  suisse: "ch",
};

export const ZONES = Object.keys(CALENDRIER_DE_ZONE);
