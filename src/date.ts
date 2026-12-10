/**
 * Dates civiles sans heure ni fuseau.
 *
 * Toutes les dates du moteur sont des chaînes ISO "AAAA-MM-JJ".
 * En interne, on travaille en « numéro de jour » (jours depuis 1970-01-01, UTC),
 * ce qui évite tout décalage lié aux fuseaux horaires et à l'heure d'été.
 */

export type IsoDate = string;

const MS_PER_DAY = 86_400_000;

/** Convertit une date ISO en numéro de jour. */
export function toDay(iso: IsoDate): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error(`Date invalide : « ${iso} » (format attendu AAAA-MM-JJ)`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const t = Date.UTC(y, mo - 1, d);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) {
    throw new Error(`Date inexistante : « ${iso} »`);
  }
  return Math.round(t / MS_PER_DAY);
}

/** Convertit un numéro de jour en date ISO. */
export function fromDay(day: number): IsoDate {
  const dt = new Date(day * MS_PER_DAY);
  const y = dt.getUTCFullYear();
  const m = dt.getUTCMonth() + 1;
  const d = dt.getUTCDate();
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Numéro de jour à partir d'une année, d'un mois (1-12) et d'un jour. */
export function ymd(year: number, month: number, day: number): number {
  return Math.round(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

/** Jour de la semaine : 0 = dimanche, 1 = lundi, ..., 6 = samedi. */
export function weekday(day: number): number {
  // 1970-01-01 était un jeudi (4).
  return (((day + 4) % 7) + 7) % 7;
}

/** Dimanche identique ou précédent. */
export function sundayOnOrBefore(day: number): number {
  return day - weekday(day);
}

/** Premier dimanche strictement après la date. */
export function sundayAfter(day: number): number {
  return day + (7 - weekday(day));
}

/** Année civile d'un numéro de jour. */
export function yearOf(day: number): number {
  return new Date(day * MS_PER_DAY).getUTCFullYear();
}
