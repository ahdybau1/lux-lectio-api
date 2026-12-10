/**
 * Choix de la source de textes selon la langue, avec coupure possible par source.
 */

import { fetchAelfMass } from "./aelf.js";
import { fetchEvangelizoMass, EVANGELIZO_LANG } from "./evangelizo.js";
import { SourceError, type FetchLike, type MassTexts } from "./types.js";

export interface SourceSettings {
  /** Coupure d'une source sans toucher au code (ex. demande de retrait d'un détenteur). */
  enabled: Record<"aelf" | "evangelizo", boolean>;
  /** Zone AELF par défaut. */
  aelfZone: string;
}

export const DEFAULT_SOURCES: SourceSettings = {
  enabled: { aelf: true, evangelizo: true },
  aelfZone: "france",
};

export function supportedLanguages(settings: SourceSettings = DEFAULT_SOURCES): string[] {
  const langs = new Set<string>();
  if (settings.enabled.aelf) langs.add("fr");
  if (settings.enabled.evangelizo) Object.keys(EVANGELIZO_LANG).forEach((l) => langs.add(l));
  return [...langs].sort();
}

export async function fetchMassTexts(
  date: string,
  lang: string,
  fetchImpl: FetchLike,
  settings: SourceSettings = DEFAULT_SOURCES,
  zone?: string,
): Promise<MassTexts> {
  if (lang === "fr" && settings.enabled.aelf) {
    return fetchAelfMass(date, zone ?? settings.aelfZone, fetchImpl);
  }
  if (settings.enabled.evangelizo && EVANGELIZO_LANG[lang]) {
    return fetchEvangelizoMass(date, lang, fetchImpl);
  }
  throw new SourceError("registry", `aucune source active pour la langue « ${lang} »`);
}
