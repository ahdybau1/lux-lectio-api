/**
 * Options nationales qui modifient le calcul des dates mobiles.
 *
 * Normes universelles : Épiphanie le 6 janvier, Ascension le jeudi (Pâques + 39),
 * Saint-Sacrement le jeudi (Pâques + 60). Une conférence épiscopale peut
 * transférer ces trois célébrations au dimanche.
 */

export interface CalendarOptions {
  /** Épiphanie célébrée le dimanche entre le 2 et le 8 janvier. */
  epiphanyOnSunday: boolean;
  /** Ascension transférée au 7e dimanche de Pâques (Pâques + 42). */
  ascensionOnSunday: boolean;
  /** Saint-Sacrement transféré au dimanche après la Trinité (Pâques + 63). */
  corpusChristiOnSunday: boolean;
}

export const UNIVERSAL: CalendarOptions = {
  epiphanyOnSunday: false,
  ascensionOnSunday: false,
  corpusChristiOnSunday: false,
};

/**
 * Préréglages nationaux.
 * Chaque préréglage doit être confirmé par le calendrier propre approuvé
 * du pays avant mise en production (voir cahier des charges, section 11).
 */
export const PRESETS: Record<string, CalendarOptions> = {
  universal: UNIVERSAL,
  // France : Épiphanie et Saint-Sacrement le dimanche, Ascension le jeudi.
  fr: { epiphanyOnSunday: true, ascensionOnSunday: false, corpusChristiOnSunday: true },
  // Italie : Épiphanie le 6 janvier, Ascension et Saint-Sacrement le dimanche.
  it: { epiphanyOnSunday: false, ascensionOnSunday: true, corpusChristiOnSunday: true },
  // Zones de l'AELF : options relevées dans l'archive AELF (décembre 2026), à confirmer par les ordos.
  // « romain » de l'AELF : Épiphanie et Saint-Sacrement le dimanche (choix des pays francophones).
  "aelf-romain": { epiphanyOnSunday: true, ascensionOnSunday: false, corpusChristiOnSunday: true },
  // Afrique du Nord (CERNA) : les trois transférées au dimanche.
  "aelf-afrique": { epiphanyOnSunday: true, ascensionOnSunday: true, corpusChristiOnSunday: true },
  be: { epiphanyOnSunday: true, ascensionOnSunday: false, corpusChristiOnSunday: true },
  ca: { epiphanyOnSunday: true, ascensionOnSunday: true, corpusChristiOnSunday: true },
  lu: { epiphanyOnSunday: true, ascensionOnSunday: false, corpusChristiOnSunday: true },
  // Monaco et Suisse : Saint-Sacrement le jeudi.
  mc: { epiphanyOnSunday: true, ascensionOnSunday: false, corpusChristiOnSunday: false },
  ch: { epiphanyOnSunday: true, ascensionOnSunday: false, corpusChristiOnSunday: false },
  // Cameroun : à compléter à partir du calendrier propre de la CENC (l'AELF ne le publie pas).
};

export function resolveOptions(input?: string | Partial<CalendarOptions>): CalendarOptions {
  if (input === undefined) return UNIVERSAL;
  if (typeof input === "string") {
    const preset = PRESETS[input];
    if (!preset) throw new Error(`Préréglage inconnu : « ${input} »`);
    return preset;
  }
  return { ...UNIVERSAL, ...input };
}
