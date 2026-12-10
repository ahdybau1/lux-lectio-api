import { describe, it, expect } from "vitest";
import { liturgicalDay } from "../src/calendar.js";
import { clesDuJour, clesPourRessource } from "../src/cles.js";
import { convertir, empreinte } from "../src/outils/convertir-aelf.js";

const cles = (date: string, type: "messe" | "office" = "messe") => clesDuJour(liturgicalDay(date, "fr"), type);

describe("clés des textes", () => {
  it("férie de l'Avent avec mémoire facultative", () => {
    const k = cles("2026-12-10");
    expect(k.principale).toBe("avent-semaine-2-jeudi");
    expect(k.autres.map((a) => a.cle)).toContain("saint-our-lady-of-loreto");
  });
  it("la même férie a la même clé d'une année à l'autre", () => {
    expect(cles("2025-12-11").principale).toBe(cles("2026-12-10").principale);
  });
  it("féries du 17 au 24 décembre rangées par date", () => {
    expect(cles("2026-12-18").principale).toBe("avent-18-decembre");
  });
  it("dimanche avec l'année A, B, C", () => {
    expect(cles("2026-11-22").principale).toBe("christ-roi-A");
    expect(cles("2026-12-13").principale).toBe("avent-dimanche-3-B");
  });
  it("temps ordinaire : année paire ou impaire, à la messe comme à l'office", () => {
    expect(cles("2026-07-07").principale).toMatch(/^to-semaine-\d{2}-mardi-II$/);
    expect(cles("2026-07-07", "office").principale).toMatch(/^to-semaine-\d{2}-mardi-II$/);
  });
  it("office du 17 au 24 décembre : date et jour de la semaine", () => {
    expect(cles("2026-12-18", "office").principale).toBe("avent-18-decembre-vendredi");
  });
  it("jours de janvier : avant l'Épiphanie par date, après par jour de la semaine", () => {
    // Épiphanie 2026 en France : dimanche 4 janvier.
    expect(cles("2026-01-03").principale).toBe("noel-3-janvier");
    expect(cles("2026-01-06").principale).toBe("apres-epiphanie-mardi");
  });
  it("solennité : la férie n'est pas proposée", () => {
    const k = cles("2026-12-08");
    expect(k.principale).toBe("saint-immaculate-conception");
    expect(k.autres.some((a) => a.celebration === "ferie")).toBe(false);
  });
});

describe("offices du soir", () => {
  const soir = (date: string, demain: string, r = "vepres") =>
    clesPourRessource(liturgicalDay(date, "fr"), r, () => liturgicalDay(demain, "fr")).principale;
  it("samedi soir : premières vêpres du dimanche", () => {
    expect(soir("2026-12-12", "2026-12-13")).toBe("veille-avent-dimanche-3-B");
    expect(soir("2026-12-12", "2026-12-13", "complies")).toBe("veille-avent-dimanche-3-B");
  });
  it("veille de solennité, et laudes inchangées", () => {
    expect(soir("2026-12-07", "2026-12-08")).toBe("veille-saint-immaculate-conception");
    expect(soir("2026-12-07", "2026-12-08", "laudes")).toBe("saint-ambrose");
  });
});

describe("convertisseur AELF", () => {
  const texte = (t: string) => ({ messes: [{ nom: "Messe du jour", lectures: [{ type: "evangile", ref: "Mt 1, 1", contenu: `<p>${t}</p>` }] }] });

  it("la mise en forme ne crée pas de version différente", () => {
    expect(empreinte(texte("Au commencement&nbsp;était le Verbe"))).toBe(empreinte(texte("Au  commencement était le Verbe")));
    expect(empreinte(texte("J&eacute;sus"))).toBe(empreinte(texte("Jésus")));
  });

  it("regroupe par clé ; un jour de mémoire facultative garde la férie ; non-régression à 100 %", () => {
    const { textes, rapport } = convertir(
      [
        { date: "2025-12-11", contenu: texte("férie jeudi 2") },
        { date: "2026-12-10", contenu: texte("férie jeudi 2") }, // Lorette facultative
        { date: "2025-12-10", contenu: texte("férie mercredi 2") }, // Lorette facultative
        { date: "2026-12-09", contenu: texte("férie mercredi 2") },
      ],
      "messes",
      "fr",
    );
    expect(textes.map((t) => t.cle).sort()).toEqual(["avent-semaine-2-jeudi", "avent-semaine-2-mercredi"]);
    expect(rapport.conflits).toHaveLength(0);
    expect(rapport.nonRegression.taux).toBe(100);
  });

  it("signale un vrai conflit et garde la version la plus récente", () => {
    const { textes, rapport } = convertir(
      [
        { date: "2025-12-30", contenu: texte("ancienne traduction") },
        { date: "2026-12-30", contenu: texte("nouvelle traduction") },
      ],
      "messes",
      "fr",
    );
    expect(rapport.conflits).toHaveLength(1);
    expect(JSON.stringify(textes[0]!.contenu)).toContain("nouvelle");
    expect(rapport.nonRegression.identiques).toBe(1);
  });

  it("mémoire à parties propres : oraison posée sur la férie, non-régression à 100 %", () => {
    const office = (psaume: string, oraison: string) => ({ laudes: { psaume_1: psaume, oraison } });
    const { textes, rapport } = convertir(
      [
        { date: "2024-01-13", contenu: office("ps samedi s1", "oraison samedi") },
        { date: "2026-01-17", contenu: office("ps samedi s1", "Dieu qui as donné à saint Antoine") }, // mémoire
        { date: "2023-01-13", contenu: office("ps vendredi s1", "oraison vendredi") },
        { date: "2025-01-17", contenu: office("ps vendredi s1", "Dieu qui as donné à saint Antoine") }, // mémoire
      ],
      "laudes",
      "fr",
    );
    const antoine = textes.find((t) => t.cle === "saint-anthony-abbot");
    expect(antoine?.superposition).toBe(true);
    expect(Object.keys(antoine?.champs ?? {})).toEqual(["oraison"]);
    expect(rapport.memoiresEnSuperposition).toEqual(["saint-anthony-abbot"]);
    expect(rapport.nonRegression.taux).toBe(100);
  });

  it("célébration dont la férie n'est jamais observée : texte gardé en entier, même si la traduction change", () => {
    const messe = (t: string) => ({ messes: [{ nom: "Messe du jour", lectures: [{ type: "evangile", ref: "Mt 28", contenu: `<p>${t}</p>` }] }] });
    // Canada : Ascension toujours au 7e dimanche de Pâques, année A en 2023 et 2026.
    const { textes, rapport } = convertir(
      [
        { date: "2023-05-21", contenu: messe("ancienne traduction") },
        { date: "2026-05-17", contenu: messe("nouvelle traduction") },
      ],
      "messes",
      "ca",
      "canada",
    );
    expect(textes.map((t) => t.cle)).toContain("ascension-A");
    expect(rapport.nonRegression.identiques).toBe(1);
  });
});
