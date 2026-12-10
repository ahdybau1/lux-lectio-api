export type ReadingType =
  | "first_reading"
  | "psalm"
  | "second_reading"
  | "canticle"
  | "sequence"
  | "acclamation"
  | "gospel"
  | "other";

export interface TextLicense {
  holder: string;
  /** Mention à afficher avec le texte. */
  attribution: string;
  /** A = libre, B = tiers, C = Lux Lectio. */
  level: "A" | "B" | "C";
}

export interface ReadingText {
  type: ReadingType;
  reference: string | null;
  title: string | null;
  /** Texte au format HTML simple, tel que fourni par la source. */
  html: string | null;
}

export interface MassTexts {
  date: string;
  lang: string;
  source: string;
  license: TextLicense;
  /** Une messe du jour peut avoir plusieurs formulaires (veille, nuit, jour...). */
  masses: { name: string; readings: ReadingText[] }[];
}

export type FetchLike = (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown>; text(): Promise<string> }>;

export class SourceError extends Error {
  constructor(public source: string, message: string) {
    super(`[${source}] ${message}`);
  }
}
