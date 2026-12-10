/**
 * Comput de Pâques — calendrier grégorien.
 *
 * Algorithme dit « anonyme grégorien » (Meeus / Jones / Butcher).
 * Valable pour toute année à partir de 1583 (première année complète
 * du calendrier grégorien).
 */

import { ymd } from "./date.js";

export const FIRST_GREGORIAN_YEAR = 1583;

/** Renvoie le numéro de jour du dimanche de Pâques pour l'année donnée. */
export function easterDay(year: number): number {
  assertYear(year);
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return ymd(year, month, day);
}

export function assertYear(year: number): void {
  if (!Number.isInteger(year) || year < FIRST_GREGORIAN_YEAR || year > 9999) {
    throw new RangeError(
      `Année hors limites : ${year} (attendu un entier entre ${FIRST_GREGORIAN_YEAR} et 9999)`,
    );
  }
}
