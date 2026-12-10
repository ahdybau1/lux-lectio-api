/**
 * Temps liturgique, semaine, cycles et semaine du psautier pour une date.
 */

import { easterDay, assertYear } from "./computus.js";
import { toDay, fromDay, ymd, weekday, sundayOnOrBefore, yearOf, type IsoDate } from "./date.js";
import { firstSundayOfAdventDay, baptismDay } from "./movable.js";
import { resolveOptions, type CalendarOptions } from "./options.js";

export type Season =
  | "advent"
  | "christmas"
  | "ordinary_time"
  | "lent"
  | "paschal_triduum"
  | "easter";

export type SundayCycle = "A" | "B" | "C";
export type WeekdayCycle = "I" | "II";

export interface SeasonInfo {
  date: IsoDate;
  /** Année liturgique désignée par l'année civile où elle se termine (2025-2026 = 2026). */
  liturgicalYear: number;
  season: Season;
  /** Numéro de semaine dans le temps (null quand il n'a pas de sens : temps de Noël, Triduum, Pentecôte). */
  week: number | null;
  /** 0 = dimanche ... 6 = samedi. */
  weekday: number;
  sundayCycle: SundayCycle;
  weekdayCycle: WeekdayCycle;
  /** Semaine du psautier (1 à 4), ou null quand l'office est propre ou la règle reste à confirmer. */
  psalterWeek: 1 | 2 | 3 | 4 | null;
}

/** Année liturgique d'une date : elle commence au 1er dimanche de l'Avent. */
export function liturgicalYearOfDay(day: number): number {
  const y = yearOf(day);
  return day >= firstSundayOfAdventDay(y) ? y + 1 : y;
}

/** Cycle dominical : N mod 3 = 1 → A, 2 → B, 0 → C (N = année où se termine l'année liturgique). */
export function sundayCycle(liturgicalYear: number): SundayCycle {
  const r = liturgicalYear % 3;
  return r === 1 ? "A" : r === 2 ? "B" : "C";
}

/** Cycle férial : N impair → I, N pair → II. */
export function weekdayCycle(liturgicalYear: number): WeekdayCycle {
  return liturgicalYear % 2 === 1 ? "I" : "II";
}

function psalter(week: number): 1 | 2 | 3 | 4 {
  return ((((week - 1) % 4) + 4) % 4 + 1) as 1 | 2 | 3 | 4;
}

export function seasonOfDay(day: number, options?: string | Partial<CalendarOptions>): SeasonInfo {
  const opts = resolveOptions(options);
  const N = liturgicalYearOfDay(day);
  assertYear(N - 1);
  assertYear(N);

  const advent1Prev = firstSundayOfAdventDay(N - 1);
  const christmas = ymd(N - 1, 12, 25);
  const baptism = baptismDay(N, opts);
  const easter = easterDay(N);
  const ashWednesday = easter - 46;
  const pentecost = easter + 49;
  const advent1 = firstSundayOfAdventDay(N);

  let season: Season;
  let week: number | null;
  let psalterWeek: SeasonInfo["psalterWeek"];

  if (day < christmas) {
    season = "advent";
    week = Math.floor((day - advent1Prev) / 7) + 1;
    psalterWeek = psalter(week);
  } else if (day <= baptism) {
    season = "christmas";
    week = null;
    // Règle du psautier pendant le temps de Noël : à confirmer (cahier des charges, 4.1).
    psalterWeek = null;
  } else if (day < ashWednesday) {
    season = "ordinary_time";
    // La semaine 1 est celle du Baptême du Seigneur. Si le Baptême tombe un lundi,
    // la semaine commence au dimanche de l'Épiphanie qui le précède.
    const base = sundayOnOrBefore(baptism);
    week = (sundayOnOrBefore(day) - base) / 7 + 1;
    psalterWeek = psalter(week);
  } else if (day < easter - 2) {
    season = "lent";
    const firstSundayOfLent = ashWednesday + 4;
    if (day < firstSundayOfLent) {
      week = 0; // Mercredi des Cendres et jours suivants
      psalterWeek = 4;
    } else {
      week = (sundayOnOrBefore(day) - firstSundayOfLent) / 7 + 1; // Semaine sainte = 6
      psalterWeek = psalter(week);
    }
  } else if (day < easter) {
    season = "paschal_triduum";
    week = null;
    psalterWeek = null;
  } else if (day < pentecost) {
    season = "easter";
    week = (sundayOnOrBefore(day) - easter) / 7 + 1;
    psalterWeek = psalter(week);
  } else if (day === pentecost) {
    season = "easter";
    week = null;
    psalterWeek = null;
  } else {
    season = "ordinary_time";
    // Après la Pentecôte, on compte à rebours : le Christ Roi est le 34e dimanche.
    week = 35 - (advent1 - sundayOnOrBefore(day)) / 7;
    psalterWeek = psalter(week);
  }

  return {
    date: fromDay(day),
    liturgicalYear: N,
    season,
    week,
    weekday: weekday(day),
    sundayCycle: sundayCycle(N),
    weekdayCycle: weekdayCycle(N),
    psalterWeek,
  };
}

export function season(date: IsoDate, options?: string | Partial<CalendarOptions>): SeasonInfo {
  return seasonOfDay(toDay(date), options);
}
