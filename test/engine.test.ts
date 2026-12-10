import { describe, it, expect } from "vitest";
import {
  easterDay,
  fromDay,
  toDay,
  ymd,
  weekday,
  movableDates,
  firstSundayOfAdventDay,
  season,
  seasonOfDay,
  liturgicalDay,
  sundayCycle,
  weekdayCycle,
} from "../src/index.js";

/** Algorithme de Gauss (méthode indépendante) pour vérifier le comput. */
function gaussEaster(Y: number): string {
  const k = Math.floor(Y / 100);
  const p = Math.floor((13 + 8 * k) / 25);
  const q = Math.floor(k / 4);
  const M = (((15 - p + k - q) % 30) + 30) % 30;
  const N = (((4 + k - q) % 7) + 7) % 7;
  const a = Y % 19;
  const b = Y % 4;
  const c = Y % 7;
  const d = (19 * a + M) % 30;
  const e = (2 * b + 4 * c + 6 * d + N) % 7;
  let day = ymd(Y, 3, 22) + d + e;
  if (d === 29 && e === 6) day = ymd(Y, 4, 19);
  else if (d === 28 && e === 6 && (11 * M + 11) % 30 < 19) day = ymd(Y, 4, 18);
  return fromDay(day);
}

describe("Comput de Pâques", () => {
  const known: Record<number, string> = {
    1818: "1818-03-22",
    1943: "1943-04-25",
    2000: "2000-04-23",
    2008: "2008-03-23",
    2011: "2011-04-24",
    2019: "2019-04-21",
    2024: "2024-03-31",
    2025: "2025-04-20",
    2026: "2026-04-05",
    2027: "2027-03-28",
    2038: "2038-04-25",
    2285: "2285-03-22",
  };
  for (const [y, d] of Object.entries(known)) {
    it(`Pâques ${y} = ${d}`, () => expect(fromDay(easterDay(Number(y)))).toBe(d));
  }

  it("concorde avec l'algorithme de Gauss de 1583 à 9999", () => {
    for (let y = 1583; y <= 9999; y++) {
      expect(fromDay(easterDay(y)), `année ${y}`).toBe(gaussEaster(y));
    }
  });

  it("tombe toujours un dimanche entre le 22 mars et le 25 avril", () => {
    for (let y = 1583; y <= 9999; y++) {
      const e = easterDay(y);
      expect(weekday(e)).toBe(0);
      expect(e).toBeGreaterThanOrEqual(ymd(y, 3, 22));
      expect(e).toBeLessThanOrEqual(ymd(y, 4, 25));
    }
  });

  it("refuse les années hors calendrier grégorien", () => {
    expect(() => easterDay(1582)).toThrow();
  });
});

describe("Dates mobiles", () => {
  it("1er dimanche de l'Avent", () => {
    expect(fromDay(firstSundayOfAdventDay(2023))).toBe("2023-12-03");
    expect(fromDay(firstSundayOfAdventDay(2024))).toBe("2024-12-01");
    expect(fromDay(firstSundayOfAdventDay(2025))).toBe("2025-11-30");
    expect(fromDay(firstSundayOfAdventDay(2026))).toBe("2026-11-29");
    for (let y = 1583; y <= 4000; y++) {
      const d = firstSundayOfAdventDay(y);
      expect(weekday(d)).toBe(0);
      expect(d).toBeGreaterThanOrEqual(ymd(y, 11, 27));
      expect(d).toBeLessThanOrEqual(ymd(y, 12, 3));
    }
  });

  it("2026, calendrier universel", () => {
    const m = movableDates(2026);
    expect(m.ashWednesday).toBe("2026-02-18");
    expect(m.palmSunday).toBe("2026-03-29");
    expect(m.easter).toBe("2026-04-05");
    expect(m.ascension).toBe("2026-05-14");
    expect(m.pentecost).toBe("2026-05-24");
    expect(m.trinitySunday).toBe("2026-05-31");
    expect(m.corpusChristi).toBe("2026-06-04");
    expect(m.sacredHeart).toBe("2026-06-12");
    expect(m.christTheKing).toBe("2026-11-22");
    expect(m.epiphany).toBe("2026-01-06");
    expect(m.baptismOfTheLord).toBe("2026-01-11");
  });

  it("France : Épiphanie et Saint-Sacrement au dimanche", () => {
    const m = movableDates(2026, "fr");
    expect(m.epiphany).toBe("2026-01-04");
    expect(m.baptismOfTheLord).toBe("2026-01-11");
    expect(m.ascension).toBe("2026-05-14");
    expect(m.corpusChristi).toBe("2026-06-07");
  });

  it("France 2023 : Épiphanie le 8 janvier, Baptême le lundi 9", () => {
    const m = movableDates(2023, "fr");
    expect(m.epiphany).toBe("2023-01-08");
    expect(m.baptismOfTheLord).toBe("2023-01-09");
  });

  it("Italie : Ascension au dimanche", () => {
    expect(movableDates(2026, "it").ascension).toBe("2026-05-17");
  });

  it("Sainte Famille le 30 décembre quand Noël tombe un dimanche", () => {
    expect(movableDates(2022).holyFamily).toBe("2022-12-30");
    expect(movableDates(2026).holyFamily).toBe("2026-12-27");
  });
});

describe("Cycles", () => {
  it("année dominicale et férale", () => {
    expect(sundayCycle(2026)).toBe("A");
    expect(sundayCycle(2027)).toBe("B");
    expect(sundayCycle(2028)).toBe("C");
    expect(weekdayCycle(2026)).toBe("II");
    expect(weekdayCycle(2027)).toBe("I");
  });
});

describe("Temps et semaines", () => {
  it("21 novembre 2026 : 33e semaine du temps ordinaire, psautier I", () => {
    const s = season("2026-11-21");
    expect(s).toMatchObject({ season: "ordinary_time", week: 33, liturgicalYear: 2026, sundayCycle: "A", weekdayCycle: "II", psalterWeek: 1 });
  });

  it("22 novembre 2026 : Christ Roi, 34e semaine", () => {
    const d = liturgicalDay("2026-11-22");
    expect(d.week).toBe(34);
    expect(d.celebration.id).toBe("christ_the_king");
    expect(d.psalterWeek).toBe(2);
  });

  it("29 novembre 2026 : 1er dimanche de l'Avent, année B", () => {
    const s = season("2026-11-29");
    expect(s).toMatchObject({ season: "advent", week: 1, liturgicalYear: 2027, sundayCycle: "B", weekdayCycle: "I" });
  });

  it("Carême et Triduum 2026", () => {
    expect(season("2026-02-18")).toMatchObject({ season: "lent", week: 0, psalterWeek: 4 });
    expect(season("2026-02-22")).toMatchObject({ season: "lent", week: 1, psalterWeek: 1 });
    expect(season("2026-03-29")).toMatchObject({ season: "lent", week: 6 });
    expect(season("2026-04-03").season).toBe("paschal_triduum");
  });

  it("Temps pascal et reprise du temps ordinaire 2026", () => {
    expect(season("2026-04-12")).toMatchObject({ season: "easter", week: 2 });
    expect(liturgicalDay("2026-04-12").celebration.id).toBe("divine_mercy_sunday");
    expect(season("2026-05-24")).toMatchObject({ season: "easter", week: null });
    expect(season("2026-05-25")).toMatchObject({ season: "ordinary_time", week: 8 });
  });

  it("propriétés sur 400 ans (1900-2300)", () => {
    for (let N = 1900; N <= 2300; N++) {
      const start = firstSundayOfAdventDay(N - 1);
      const end = firstSundayOfAdventDay(N) - 1;
      let lastOt1: number | null = null;
      let firstOt2: number | null = null;
      let prevSeason = "";
      let maxOt = 0;
      for (let d = start; d <= end; d++) {
        const s = seasonOfDay(d);
        expect(s.liturgicalYear).toBe(N);
        if (s.season === "ordinary_time" && s.week !== null) {
          expect(s.week).toBeGreaterThanOrEqual(1);
          expect(s.week).toBeLessThanOrEqual(34);
          maxOt = Math.max(maxOt, s.week);
          if (d < easterDay(N)) lastOt1 = s.week;
          else if (firstOt2 === null) firstOt2 = s.week;
        }
        if (s.psalterWeek !== null) {
          expect([1, 2, 3, 4]).toContain(s.psalterWeek);
        }
        prevSeason = s.season;
      }
      expect(prevSeason).toBe("ordinary_time");
      expect(maxOt, `année ${N}`).toBe(34);
      expect(lastOt1).not.toBeNull();
      expect(firstOt2).not.toBeNull();
      const gap = (firstOt2 as number) - (lastOt1 as number);
      expect([1, 2], `année ${N} : reprise ${firstOt2} après ${lastOt1}`).toContain(gap);
    }
  });

  it("refuse une date mal formée", () => {
    expect(() => toDay("2026-02-30")).toThrow();
    expect(() => toDay("21/11/2026")).toThrow();
  });
});
