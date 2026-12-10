/**
 * Connecteur AELF (textes liturgiques en français).
 *
 * Point d'accès : https://api.aelf.org/v1/messes/{AAAA-MM-JJ}/{zone}
 * Zones connues : france, belgique, canada, luxembourg, monaco, suisse, afrique, romain.
 * Format de réponse à revérifier sur l'API réelle avant mise en production.
 * Textes © AELF : la mention est renvoyée avec chaque réponse.
 */

import { SourceError, type FetchLike, type MassTexts, type ReadingText, type ReadingType } from "./types.js";

export const AELF_BASE = "https://api.aelf.org/v1";

const TYPE_MAP: Record<string, ReadingType> = {
  lecture_1: "first_reading",
  lecture_2: "second_reading",
  lecture_3: "other",
  psaume: "psalm",
  cantique: "canticle",
  sequence: "sequence",
  epitre: "second_reading",
  evangile: "gospel",
};

interface AelfReading {
  type?: string;
  titre?: string;
  ref?: string;
  contenu?: string;
  refrain_psalmique?: string;
}

interface AelfResponse {
  messes?: { nom?: string; lectures?: AelfReading[] }[];
}

export async function fetchAelfMass(date: string, zone: string, fetchImpl: FetchLike): Promise<MassTexts> {
  const url = `${AELF_BASE}/messes/${date}/${encodeURIComponent(zone)}`;
  let res;
  try {
    res = await fetchImpl(url);
  } catch {
    throw new SourceError("aelf", "source injoignable pour le moment");
  }
  if (!res.ok) throw new SourceError("aelf", `HTTP ${res.status} pour ${url}`);
  const body = (await res.json()) as AelfResponse;
  if (!body || !Array.isArray(body.messes)) throw new SourceError("aelf", "format de réponse inattendu (champ « messes » absent)");

  return {
    date,
    lang: "fr",
    source: "aelf",
    license: { holder: "AELF", attribution: "Textes liturgiques © AELF, Paris — www.aelf.org", level: "B" },
    masses: body.messes.map((m, i) => ({
      name: m.nom ?? `Messe ${i + 1}`,
      readings: (m.lectures ?? []).map(
        (l): ReadingText => ({
          type: TYPE_MAP[l.type ?? ""] ?? "other",
          reference: l.ref ?? null,
          title: l.titre ?? null,
          html: l.refrain_psalmique ? `<p class="refrain">${l.refrain_psalmique}</p>${l.contenu ?? ""}` : (l.contenu ?? null),
        }),
      ),
    })),
  };
}
