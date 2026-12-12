import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { CALENDRIER_DE_ZONE } from "../calendars.js";

type Archive = {
  informations: { date: string; ligne1?: string; jour_liturgique_nom?: string; couleur?: string; degre?: string };
} & Record<string, unknown>;

export function zoneArchivee(dossier: string | undefined, zone: string): boolean {
  return dossier !== undefined && Object.hasOwn(CALENDRIER_DE_ZONE, zone) &&
    (statSync(join(dossier, zone, "informations"), { throwIfNoEntry: false })?.isDirectory() ?? false);
}

/** Consulter exclusivement la zone et le jour demandés, sans requête réseau. */
export function lireArchive(dossier: string | undefined, zone: string, ressource: string, date: string): Archive | null {
  if (!dossier || !Object.hasOwn(CALENDRIER_DE_ZONE, zone) ||
      !/^(informations|messes|lectures|laudes|tierce|sexte|none|vepres|complies)$/.test(ressource) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  try {
    const data = JSON.parse(readFileSync(join(dossier, zone, ressource, date + ".json"), "utf8")) as Archive;
    return data?.informations?.date === date && data[ressource] ? data : null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
