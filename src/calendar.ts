/**
 * Jour liturgique complet : temporal + sanctoral + préséance + reports.
 *
 * Règles appliquées (Normes universelles de l'année liturgique, n° 59-61, à vérifier) :
 * - la célébration de degré le plus élevé l'emporte ; à égalité, le temporal l'emporte ;
 * - une solennité empêchée est reportée au premier jour suivant dont la célébration
 *   est de degré 9 ou moins élevé (jour « libre ») ;
 * - saint Joseph empêché par la Semaine sainte est anticipé au samedi avant les Rameaux ;
 * - une fête empêchée est omise ;
 * - une mémoire tombant un jour privilégié (degré 9 : Carême, 17-24 décembre, octave de Noël)
 *   devient une commémoraison facultative ; sinon, empêchée, elle est omise ;
 * - les mémoires facultatives sont proposées en option, le jour reste férial ;
 * - le samedi du temps ordinaire sans mémoire obligatoire, la mémoire de la Vierge Marie est proposée.
 */

import { toDay, fromDay, ymd, type IsoDate } from "./date.js";
import { movableDays, type MovableDays } from "./movable.js";
import { seasonOfDay, type SeasonInfo } from "./season.js";
import { resolveCalendar, YEAR_EXCEPTIONS, type CalendarDefinition } from "./calendars.js";
import { GENERAL_ROMAN_CALENDAR, type FixedEntry } from "./sanctoral.js";
import type { Celebration, Color } from "./types.js";
import type { CalendarOptions } from "./options.js";

export type { Celebration, Color, Rank } from "./types.js";

export interface LiturgicalDay extends SeasonInfo {
  calendar: string;
  celebration: Celebration;
  /** Mémoires facultatives et commémoraisons possibles ce jour-là. */
  options: Celebration[];
  /** Date d'origine quand la célébration a été reportée. */
  transferredFrom?: IsoDate;
  engineVersion: string;
}

export const ENGINE_VERSION = "0.3.0";

type TemporalKey = keyof MovableDays;

function t(id: string, name: string, rank: Celebration["rank"], precedence: number, colors: Color[]): Celebration {
  return { id, name, rank, precedence, colors, source: "temporal" };
}

const TEMPORAL: Partial<Record<TemporalKey, Celebration>> = {
  epiphany: t("epiphany", "Épiphanie du Seigneur", "solemnity", 2, ["white"]),
  baptismOfTheLord: t("baptism_of_the_lord", "Baptême du Seigneur", "feast", 5, ["white"]),
  ashWednesday: t("ash_wednesday", "Mercredi des Cendres", "weekday", 2, ["violet"]),
  palmSunday: t("palm_sunday", "Dimanche des Rameaux et de la Passion", "sunday", 2, ["red"]),
  holyThursday: t("holy_thursday", "Jeudi saint", "triduum", 1, ["white"]),
  goodFriday: t("good_friday", "Vendredi saint", "triduum", 1, ["red"]),
  holySaturday: t("holy_saturday", "Samedi saint", "triduum", 1, ["white"]),
  easter: t("easter_sunday", "Dimanche de Pâques", "triduum", 1, ["white"]),
  divineMercySunday: t("divine_mercy_sunday", "2e dimanche de Pâques (de la Divine Miséricorde)", "sunday", 2, ["white"]),
  ascension: t("ascension", "Ascension du Seigneur", "solemnity", 2, ["white"]),
  pentecost: t("pentecost", "Dimanche de Pentecôte", "solemnity", 2, ["red"]),
  maryMotherOfTheChurch: t("mary_mother_of_the_church", "Bienheureuse Vierge Marie, Mère de l'Église", "obligatory_memorial", 10, ["white"]),
  trinitySunday: t("trinity_sunday", "La Sainte Trinité", "solemnity", 3, ["white"]),
  corpusChristi: t("corpus_christi", "Le Saint-Sacrement du Corps et du Sang du Christ", "solemnity", 3, ["white"]),
  sacredHeart: t("sacred_heart", "Le Sacré-Cœur de Jésus", "solemnity", 3, ["white"]),
  immaculateHeartOfMary: t("immaculate_heart_of_mary", "Le Cœur immaculé de Marie", "obligatory_memorial", 10, ["white"]),
  christTheKing: t("christ_the_king", "Notre Seigneur Jésus Christ, Roi de l'univers", "solemnity", 3, ["white"]),
  holyFamily: t("holy_family", "La Sainte Famille de Jésus, Marie et Joseph", "feast", 5, ["white"]),
};

const CHRISTMAS = t("christmas", "Nativité du Seigneur", "solemnity", 2, ["white"]);
const SATURDAY_OF_MARY: Celebration = {
  id: "saturday_of_mary",
  name: "Mémoire de la Vierge Marie le samedi",
  rank: "optional_memorial",
  precedence: 12,
  colors: ["white"],
  source: "general_roman",
};

const DAY_NAMES = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const SEASON_NAMES: Record<SeasonInfo["season"], string> = {
  advent: "de l'Avent",
  christmas: "du temps de Noël",
  ordinary_time: "du temps ordinaire",
  lent: "de Carême",
  paschal_triduum: "du Triduum pascal",
  easter: "du temps pascal",
};

function ordinal(n: number, feminine: boolean): string {
  if (n === 1) return feminine ? "1re" : "1er";
  return `${n}e`;
}

function seasonColor(info: SeasonInfo): Color[] {
  switch (info.season) {
    case "advent":
      return info.weekday === 0 && info.week === 3 ? ["rose", "violet"] : ["violet"];
    case "lent":
      return info.weekday === 0 && info.week === 4 ? ["rose", "violet"] : ["violet"];
    case "christmas":
    case "easter":
      return ["white"];
    case "paschal_triduum":
      return ["red"];
    case "ordinary_time":
      return ["green"];
  }
}

function weekdayCelebration(info: SeasonInfo): Celebration {
  const isSunday = info.weekday === 0;
  const md = info.date.slice(5);
  let precedence: number;
  if (isSunday) {
    precedence = info.season === "advent" || info.season === "lent" || info.season === "easter" ? 2 : 6;
  } else if (info.season === "lent" && info.week === 6) {
    precedence = 2; // Semaine sainte
  } else if (info.season === "easter" && info.week === 1) {
    precedence = 2; // Octave de Pâques
  } else if (info.season === "lent" || (info.season === "advent" && md >= "12-17")) {
    precedence = 9;
  } else if (info.season === "christmas" && md >= "12-26") {
    precedence = 9; // Octave de Noël
  } else {
    precedence = 13;
  }

  const day = DAY_NAMES[info.weekday] ?? "";
  let name: string;
  if (info.season === "lent" && info.week === 0) name = `${day} après les Cendres`;
  else if (info.season === "lent" && info.week === 6) name = `${day} saint`;
  else if (info.season === "easter" && info.week === 1) name = `${day} dans l'octave de Pâques`;
  else if (info.season === "christmas" && md >= "12-26") name = `${day} dans l'octave de la Nativité`;
  else if (info.week !== null) {
    name = isSunday
      ? `${ordinal(info.week, false)} dimanche ${SEASON_NAMES[info.season]}`
      : `${day} de la ${ordinal(info.week, true)} semaine ${SEASON_NAMES[info.season]}`;
  } else name = `${day} ${SEASON_NAMES[info.season]}`;

  const weekPart = info.week === null ? "" : `_${info.week}`;
  return {
    id: `${info.season}${weekPart}_${["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][info.weekday]}`,
    name,
    rank: isSunday ? "sunday" : "weekday",
    precedence,
    colors: seasonColor(info),
    source: "temporal",
  };
}

function isMemorial(c: Celebration): boolean {
  return c.rank === "obligatory_memorial" || c.rank === "optional_memorial";
}

function byPrecedence(a: Celebration, b: Celebration): number {
  if (a.precedence !== b.precedence) return a.precedence - b.precedence;
  if (a.source === "temporal" && b.source !== "temporal") return -1;
  if (b.source === "temporal" && a.source !== "temporal") return 1;
  return 0;
}

/** Fusionne le calendrier général et les célébrations propres (le propre remplace le général). */
function fixedEntries(cal: CalendarDefinition): FixedEntry[] {
  const properIds = new Set(cal.proper.map((e) => e.celebration.id));
  return [...GENERAL_ROMAN_CALENDAR.filter((e) => !properIds.has(e.celebration.id)), ...cal.proper];
}

const cache = new Map<string, Map<number, LiturgicalDay>>();

/** Calcule toute l'année civile d'un calendrier. */
export function yearCalendar(year: number, calendar?: string | Partial<CalendarOptions> | CalendarDefinition): Map<number, LiturgicalDay> {
  const cal = resolveCalendar(calendar);
  const key = `${year}|${cal.id}|${JSON.stringify(cal.options)}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const opts = cal.options;
  const mov = movableDays(year, opts);
  const movByDay = new Map<number, Celebration>();
  for (const k of Object.keys(TEMPORAL) as TemporalKey[]) {
    const c = TEMPORAL[k];
    if (c) movByDay.set(mov[k], c);
  }
  movByDay.set(ymd(year, 12, 25), CHRISTMAS);

  // Placement des célébrations fixes, avec règles spéciales et exceptions annuelles.
  const fixedByDay = new Map<number, Celebration[]>();
  const place = (day: number, c: Celebration) => {
    const list = fixedByDay.get(day) ?? [];
    list.push(c);
    fixedByDay.set(day, list);
  };
  const exceptions = YEAR_EXCEPTIONS.filter((e) => e.year === year);
  for (const entry of fixedEntries(cal)) {
    const c = entry.celebration;
    let day = ymd(year, entry.month, entry.day);
    const exc = exceptions.find((e) => e.celebrationId === c.id);
    if (exc) {
      if (exc.date === null) continue;
      place(toDay(exc.date), { ...c, source: "exception" });
      continue;
    }
    if (c.id === "joseph" && day >= mov.palmSunday && day <= mov.easter) {
      day = mov.palmSunday - 1;
    }
    place(day, c);
  }

  const result = new Map<number, LiturgicalDay>();
  const queue: { c: Celebration; from: number }[] = [];
  const start = ymd(year, 1, 1);
  const end = ymd(year, 12, 31);

  for (let d = start; d <= end; d++) {
    const info = seasonOfDay(d, opts);
    const temporal = movByDay.get(d) ?? weekdayCelebration(info);
    const base = weekdayCelebration(info);
    const candidates = [temporal, ...(fixedByDay.get(d) ?? [])].sort(byPrecedence);

    let winner = candidates[0] as Celebration;
    let transferredFrom: number | undefined;
    if (queue.length > 0 && winner.precedence > 8) {
      const next = queue.shift() as { c: Celebration; from: number };
      winner = next.c;
      transferredFrom = next.from;
    }
    // Une mémoire facultative ne s'impose pas : le jour reste férial.
    if (winner.rank === "optional_memorial") winner = temporal.rank === "optional_memorial" ? base : temporal;
    // Deux mémoires obligatoires le même jour : Marie Mère de l'Église l'emporte (décret de 2018) ;
    // dans les autres cas (ex. Cœur immaculé de Marie), les deux deviennent facultatives. À vérifier.
    if (
      winner.rank === "obligatory_memorial" &&
      winner.id !== "mary_mother_of_the_church" &&
      candidates.filter((c) => c.rank === "obligatory_memorial").length > 1
    ) {
      winner = base;
    }

    const options: Celebration[] = [];
    for (const c of candidates) {
      if (c === winner) continue;
      if (c.rank === "solemnity" && c.precedence <= 4) {
        queue.push({ c, from: d });
      } else if (isMemorial(c)) {
        if (winner.source === "temporal" && winner.precedence === 9) {
          options.push({ ...c, rank: "commemoration" });
        } else if (winner.source === "temporal" && winner.precedence === 13) {
          // Jour férial ordinaire : les mémoires (facultatives, ou obligatoires en concurrence) sont au choix.
          options.push({ ...c, rank: "optional_memorial", precedence: 12 });
        }
        // sinon : mémoire empêchée, omise
      }
      // fêtes empêchées : omises
    }
    if (
      info.season === "ordinary_time" &&
      info.weekday === 6 &&
      winner.precedence === 13 &&
      !candidates.some((c) => c.rank === "obligatory_memorial")
    ) {
      options.push(SATURDAY_OF_MARY);
    }

    result.set(d, {
      ...info,
      calendar: cal.id,
      celebration: winner,
      options,
      ...(transferredFrom !== undefined ? { transferredFrom: fromDay(transferredFrom) } : {}),
      engineVersion: ENGINE_VERSION,
    });
  }

  cache.set(key, result);
  return result;
}

export function liturgicalDay(date: IsoDate, calendar?: string | Partial<CalendarOptions> | CalendarDefinition): LiturgicalDay {
  const day = toDay(date);
  const year = Number(date.slice(0, 4));
  const result = yearCalendar(year, calendar).get(day);
  if (!result) throw new Error(`Jour introuvable : ${date}`);
  return result;
}

/** Jours liturgiques entre deux dates incluses (366 jours au plus). */
export function liturgicalRange(from: IsoDate, to: IsoDate, calendar?: string | Partial<CalendarOptions> | CalendarDefinition): LiturgicalDay[] {
  const a = toDay(from);
  const b = toDay(to);
  if (b < a) throw new Error("La date de fin précède la date de début");
  if (b - a > 365) throw new Error("Période limitée à 366 jours");
  const out: LiturgicalDay[] = [];
  for (let d = a; d <= b; d++) out.push(liturgicalDay(fromDay(d), calendar));
  return out;
}
