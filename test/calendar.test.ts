import { describe, it, expect } from "vitest";
import { liturgicalDay, yearCalendar, GENERAL_ROMAN_CALENDAR, liturgicalRange } from "../src/index.js";

const id = (date: string, cal?: string) => liturgicalDay(date, cal).celebration.id;

describe("Sanctoral et préséance", () => {
  it("21 novembre 2026 : Présentation de la Vierge Marie (mémoire)", () => {
    const d = liturgicalDay("2026-11-21");
    expect(d.celebration.id).toBe("presentation_of_mary");
    expect(d.celebration.rank).toBe("obligatory_memorial");
  });

  it("une solennité l'emporte sur un dimanche du temps ordinaire", () => {
    expect(id("2025-06-29")).toBe("peter_and_paul");
    expect(id("2025-11-02")).toBe("all_souls");
  });

  it("une fête du Seigneur l'emporte sur un dimanche du temps ordinaire", () => {
    expect(id("2025-02-02")).toBe("presentation_of_the_lord");
    expect(id("2023-08-06")).toBe("transfiguration");
  });

  it("une fête de saint ne l'emporte pas sur un dimanche", () => {
    expect(liturgicalDay("2026-10-18").celebration.rank).toBe("sunday");
  });

  it("Immaculée Conception un dimanche de l'Avent : reportée au lundi", () => {
    expect(liturgicalDay("2024-12-08").celebration.rank).toBe("sunday");
    const d = liturgicalDay("2024-12-09");
    expect(d.celebration.id).toBe("immaculate_conception");
    expect(d.transferredFrom).toBe("2024-12-08");
  });

  it("2008 : saint Joseph anticipé au 15 mars, Annonciation reportée au 31 mars", () => {
    expect(id("2008-03-15")).toBe("joseph");
    expect(id("2008-03-19")).not.toBe("joseph");
    expect(id("2008-03-31")).toBe("annunciation");
  });

  it("2016 : Annonciation (Vendredi saint) reportée au 4 avril", () => {
    expect(id("2016-03-25")).toBe("good_friday");
    expect(id("2016-04-04")).toBe("annunciation");
  });

  it("2022 : Sacré-Cœur le 24 juin, Nativité de Jean-Baptiste le 23 (exception)", () => {
    expect(id("2022-06-24")).toBe("sacred_heart");
    expect(id("2022-06-23")).toBe("nativity_of_john_the_baptist");
  });

  it("une mémoire en Carême devient une commémoraison", () => {
    const d = liturgicalDay("2026-03-07");
    expect(d.season).toBe("lent");
    expect(d.celebration.rank).toBe("weekday");
    expect(d.options.map((o) => [o.id, o.rank])).toContainEqual(["perpetua_and_felicity", "commemoration"]);
  });

  it("les mémoires facultatives restent des options", () => {
    const d = liturgicalDay("2026-11-16");
    expect(d.celebration.rank).toBe("weekday");
    expect(d.options.map((o) => o.id)).toEqual(expect.arrayContaining(["margaret_of_scotland", "gertrude"]));
  });

  it("samedi du temps ordinaire sans mémoire : Vierge Marie proposée", () => {
    const d = liturgicalDay("2026-07-04");
    // 4 juillet 2026 : Élisabeth de Portugal (facultative) + mémoire de la Vierge le samedi
    expect(d.options.map((o) => o.id)).toEqual(expect.arrayContaining(["elizabeth_of_portugal", "saturday_of_mary"]));
  });

  it("Noël et octave", () => {
    expect(id("2026-12-25")).toBe("christmas");
    expect(id("2026-12-26")).toBe("stephen");
    expect(id("2026-12-27")).toBe("holy_family");
    expect(liturgicalDay("2026-12-30").celebration.precedence).toBe(9);
    expect(id("2027-01-01")).toBe("mary_mother_of_god");
  });

  it("calendriers nationaux : patrons de l'Europe et de l'Italie", () => {
    expect(liturgicalDay("2026-07-11", "it").celebration.rank).toBe("feast");
    expect(liturgicalDay("2026-07-11", "universal").celebration.rank).toBe("obligatory_memorial");
    expect(liturgicalDay("2027-10-04", "it").celebration).toMatchObject({ id: "francis_of_assisi", rank: "feast" });
    expect(liturgicalDay("2027-10-04", "fr").celebration.rank).toBe("obligatory_memorial");
  });

  it("noms français accordés", () => {
    expect(liturgicalDay("2026-11-29").celebration.name).toBe("1er dimanche de l'Avent");
    expect(liturgicalDay("2026-12-01").celebration.name).toBe("Mardi de la 1re semaine de l'Avent");
  });

  it("Marie Mère de l'Église : pas de mémoire facultative en concurrence", () => {
    const d = liturgicalDay("2026-05-25");
    expect(d.celebration.id).toBe("mary_mother_of_the_church");
    expect(d.options).toHaveLength(0);
  });

  it("Cœur immaculé de Marie et saint Antoine de Padoue (13 juin 2026) : les deux au choix", () => {
    const d = liturgicalDay("2026-06-13");
    expect(d.celebration.rank).toBe("weekday");
    expect(d.options.map((o) => o.id)).toEqual(expect.arrayContaining(["immaculate_heart_of_mary", "anthony_of_padua"]));
  });

  it("une période renvoie un jour par date", () => {
    expect(liturgicalRange("2026-11-01", "2026-11-30")).toHaveLength(30);
  });
});

describe("Propriétés sur 300 ans (1900-2200)", () => {
  const solemnities = GENERAL_ROMAN_CALENDAR.filter((e) => e.celebration.rank === "solemnity").map((e) => e.celebration.id);

  for (const cal of ["universal", "fr", "it"]) {
    it(`chaque solennité du calendrier général est célébrée une fois par an (${cal})`, () => {
      for (let y = 1900; y <= 2200; y++) {
        const days = [...yearCalendar(y, cal).values()];
        expect(days.length).toBe(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 366 : 365);
        const ids = days.map((d) => d.celebration.id);
        for (const s of solemnities) {
          const n = ids.filter((x) => x === s).length;
          expect(n, `${s} en ${y} (${cal})`).toBe(1);
        }
        for (const required of ["christmas", "easter_sunday", "pentecost", "christ_the_king", "ash_wednesday"]) {
          expect(ids.filter((x) => x === required).length, `${required} en ${y}`).toBe(1);
        }
        // Aucun dimanche de l'Avent, du Carême ou de Pâques n'est remplacé par une célébration du sanctoral.
        for (const d of days) {
          if (d.weekday === 0 && ["advent", "lent", "easter"].includes(d.season)) {
            expect(d.celebration.source, `${d.date}`).toBe("temporal");
          }
        }
      }
    });
  }
});
