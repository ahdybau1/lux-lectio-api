/**
 * Dates mobiles d'une année civile.
 */

import { easterDay, assertYear } from "./computus.js";
import { fromDay, ymd, weekday, sundayAfter, type IsoDate } from "./date.js";
import { resolveOptions, type CalendarOptions } from "./options.js";

export interface MovableDays {
  epiphany: number;
  baptismOfTheLord: number;
  ashWednesday: number;
  palmSunday: number;
  holyThursday: number;
  goodFriday: number;
  holySaturday: number;
  easter: number;
  divineMercySunday: number;
  ascension: number;
  pentecost: number;
  maryMotherOfTheChurch: number;
  trinitySunday: number;
  corpusChristi: number;
  sacredHeart: number;
  immaculateHeartOfMary: number;
  christTheKing: number;
  firstSundayOfAdvent: number;
  holyFamily: number;
}

export type MovableDates = { [K in keyof MovableDays]: IsoDate };

/** 1er dimanche de l'Avent commençant pendant l'année civile donnée (27 nov. – 3 déc.). */
export function firstSundayOfAdventDay(year: number): number {
  const nov27 = ymd(year, 11, 27);
  const offset = (7 - weekday(nov27)) % 7;
  return nov27 + offset;
}

/** Épiphanie : 6 janvier, ou dimanche entre le 2 et le 8 janvier. */
export function epiphanyDay(year: number, opts: CalendarOptions): number {
  if (!opts.epiphanyOnSunday) return ymd(year, 1, 6);
  const jan2 = ymd(year, 1, 2);
  return jan2 + ((7 - weekday(jan2)) % 7);
}

/**
 * Baptême du Seigneur :
 * - Épiphanie le 6 janvier : dimanche suivant le 6 janvier ;
 * - Épiphanie au dimanche : dimanche suivant, sauf si l'Épiphanie tombe
 *   le 7 ou le 8 janvier, auquel cas le Baptême est célébré le lundi suivant.
 */
export function baptismDay(year: number, opts: CalendarOptions): number {
  const epiphany = epiphanyDay(year, opts);
  if (!opts.epiphanyOnSunday) return sundayAfter(ymd(year, 1, 6));
  const jan7 = ymd(year, 1, 7);
  if (epiphany >= jan7) return epiphany + 1;
  return epiphany + 7;
}

/** Sainte Famille : dimanche dans l'octave de Noël, sinon 30 décembre. */
export function holyFamilyDay(year: number): number {
  const dec26 = ymd(year, 12, 26);
  for (let d = dec26; d <= ymd(year, 12, 31); d++) {
    if (weekday(d) === 0) return d;
  }
  return ymd(year, 12, 30);
}

export function movableDays(year: number, options?: string | Partial<CalendarOptions>): MovableDays {
  assertYear(year);
  const opts = resolveOptions(options);
  const e = easterDay(year);
  const advent1 = firstSundayOfAdventDay(year);
  return {
    epiphany: epiphanyDay(year, opts),
    baptismOfTheLord: baptismDay(year, opts),
    ashWednesday: e - 46,
    palmSunday: e - 7,
    holyThursday: e - 3,
    goodFriday: e - 2,
    holySaturday: e - 1,
    easter: e,
    divineMercySunday: e + 7,
    ascension: opts.ascensionOnSunday ? e + 42 : e + 39,
    pentecost: e + 49,
    maryMotherOfTheChurch: e + 50,
    trinitySunday: e + 56,
    corpusChristi: opts.corpusChristiOnSunday ? e + 63 : e + 60,
    sacredHeart: e + 68,
    immaculateHeartOfMary: e + 69,
    christTheKing: advent1 - 7,
    firstSundayOfAdvent: advent1,
    holyFamily: holyFamilyDay(year),
  };
}

export function movableDates(year: number, options?: string | Partial<CalendarOptions>): MovableDates {
  const days = movableDays(year, options);
  const out = {} as MovableDates;
  for (const key of Object.keys(days) as (keyof MovableDays)[]) {
    out[key] = fromDay(days[key]);
  }
  return out;
}
