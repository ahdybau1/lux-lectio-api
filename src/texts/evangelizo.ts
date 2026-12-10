/**
 * Connecteur Evangelizo (lectures du jour, 18 langues).
 *
 * Point d'accès : https://feed.evangelizo.org/v2/reader.php
 *   ?date=AAAAMMJJ&lang=XX&type=reading&content=FR|PS|SR|GSP   → texte
 *   ?date=AAAAMMJJ&lang=XX&type=reading_lt&content=...         → titre / référence
 * Paramètres et codes langue à revérifier sur le flux réel. Fenêtre de dates limitée
 * (environ 30 jours autour d'aujourd'hui) : prévoir un cache côté Lux Lectio.
 */

import { SourceError, type FetchLike, type MassTexts, type ReadingText, type ReadingType } from "./types.js";

export const EVANGELIZO_BASE = "https://feed.evangelizo.org/v2/reader.php";

/** Codes langue Lux Lectio (BCP 47) → codes Evangelizo. */
export const EVANGELIZO_LANG: Record<string, string> = {
  en: "AM",
  es: "SP",
  it: "IT",
  fr: "FR",
  pt: "PT",
  de: "DE",
  pl: "PL",
  nl: "NL",
  ar: "AR",
  el: "GR",
  ga: "GA",
  hy: "ARM",
  ko: "KR",
  mg: "MG",
  zh: "CN",
  ru: "RU",
  tr: "TR",
};

const PARTS: { code: string; type: ReadingType }[] = [
  { code: "FR", type: "first_reading" },
  { code: "PS", type: "psalm" },
  { code: "SR", type: "second_reading" },
  { code: "GSP", type: "gospel" },
];

async function getText(fetchImpl: FetchLike, url: string): Promise<string | null> {
  let res;
  try {
    res = await fetchImpl(url);
  } catch {
    throw new SourceError("evangelizo", "source injoignable pour le moment");
  }
  if (!res.ok) throw new SourceError("evangelizo", `HTTP ${res.status} pour ${url}`);
  const t = (await res.text()).trim();
  return t.length > 0 ? t : null;
}

export async function fetchEvangelizoMass(date: string, lang: string, fetchImpl: FetchLike): Promise<MassTexts> {
  const code = EVANGELIZO_LANG[lang];
  if (!code) throw new SourceError("evangelizo", `langue non prise en charge : ${lang}`);
  const d = date.replaceAll("-", "");
  const readings: ReadingText[] = [];
  for (const part of PARTS) {
    const q = `date=${d}&lang=${code}&content=${part.code}`;
    const html = await getText(fetchImpl, `${EVANGELIZO_BASE}?${q}&type=reading`);
    if (html === null) continue; // pas de 2e lecture en semaine, par exemple
    const title = await getText(fetchImpl, `${EVANGELIZO_BASE}?${q}&type=reading_lt`);
    readings.push({ type: part.type, reference: null, title, html });
  }
  return {
    date,
    lang,
    source: "evangelizo",
    license: { holder: "Evangelizo et éditeurs des traductions", attribution: "Textes fournis par Evangelizo — evangelizo.org", level: "B" },
    masses: [{ name: "Messe du jour", readings }],
  };
}
