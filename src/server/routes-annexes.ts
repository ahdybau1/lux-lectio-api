/**
 * Annexes de la messe du jour : commentaire des textes et prière universelle.
 * Rédigées et relues dans la console, puis publiées : l'API ne sert jamais un texte non validé.
 *
 *   GET    /v1/messe/:date/annexes            public : seulement ce qui est publié
 *   GET    /v1/admin/annexes?mois=AAAA-MM      console : état des jours du mois
 *   GET    /v1/admin/annexes/:date             console : brouillon ou texte publié
 *   PUT    /v1/admin/annexes/:date             console : enregistrer (brouillon ou publié)
 *   DELETE /v1/admin/annexes/:date             console : effacer
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */
import type { Hono } from "hono";
import type { Surcharges } from "../contenus/surcharges.js";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MOIS = /^\d{4}-\d{2}$/;

export interface Commentaire {
  titre?: string;
  /** Paragraphes séparés par une ligne vide. */
  texte: string;
  /** Signature : « P. Jean Dupont », « Équipe Lux Lectio »… */
  auteur?: string;
}

export interface PriereUniverselle {
  introduction?: string;
  refrain?: string;
  intentions: string[];
  conclusion?: string;
}

export interface Annexes {
  commentaire: Commentaire | null;
  priereUniverselle: PriereUniverselle | null;
  publie: boolean;
}

const court = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Nettoie ce que la console envoie ; renvoie null pour un bloc vide. */
export function nettoyerAnnexes(brut: unknown): Annexes {
  const b = (brut ?? {}) as Record<string, unknown>;
  const c = (b.commentaire ?? {}) as Record<string, unknown>;
  const p = (b.priereUniverselle ?? {}) as Record<string, unknown>;
  const texte = court(c.texte, 40000);
  const intentions = (Array.isArray(p.intentions) ? p.intentions : []).map((x) => court(x, 1500)).filter(Boolean).slice(0, 12);
  return {
    commentaire: texte ? { titre: court(c.titre, 200) || undefined, texte, auteur: court(c.auteur, 160) || undefined } : null,
    priereUniverselle: intentions.length
      ? {
          introduction: court(p.introduction, 1500) || undefined,
          refrain: court(p.refrain, 300) || undefined,
          intentions,
          conclusion: court(p.conclusion, 1500) || undefined,
        }
      : null,
    publie: b.publie === true,
  };
}

export function routesAnnexes(app: Hono, surcharges: Surcharges | undefined) {
  const lire = (date: string): (Annexes & { modifie?: string; auteurModif?: string }) | null => {
    const s = surcharges?.lire("annexes", date);
    if (!s || s.supprime) return null;
    return { ...nettoyerAnnexes(s.donnees), modifie: s.modifie, auteurModif: s.auteur };
  };

  app.get("/v1/messe/:date/annexes", (c) => {
    const date = c.req.param("date");
    if (!DATE.test(date)) return c.json({ error: "bad_request", message: "date attendue au format AAAA-MM-JJ" }, 400);
    const a = lire(date);
    c.header("cache-control", "public, max-age=300");
    return c.json({ date, commentaire: a?.publie ? a.commentaire : null, priereUniverselle: a?.publie ? a.priereUniverselle : null });
  });

  app.get("/v1/admin/annexes", (c) => {
    const mois = c.req.query("mois") ?? "";
    if (!MOIS.test(mois)) return c.json({ error: "bad_request", message: "mois attendu au format AAAA-MM" }, 400);
    const jours = [...(surcharges?.tout("annexes").values() ?? [])]
      .filter((s) => s.id.startsWith(`${mois}-`) && !s.supprime)
      .map((s) => {
        const a = nettoyerAnnexes(s.donnees);
        return { date: s.id, publie: a.publie, commentaire: !!a.commentaire, priereUniverselle: !!a.priereUniverselle, modifie: s.modifie, auteur: s.auteur };
      })
      .sort((x, y) => x.date.localeCompare(y.date));
    return c.json({ mois, jours });
  });

  app.get("/v1/admin/annexes/:date", (c) => {
    const date = c.req.param("date");
    if (!DATE.test(date)) return c.json({ error: "bad_request", message: "date invalide" }, 400);
    return c.json({ date, ...(lire(date) ?? { commentaire: null, priereUniverselle: null, publie: false }) });
  });

  app.put("/v1/admin/annexes/:date", async (c) => {
    const date = c.req.param("date");
    if (!surcharges) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    if (!DATE.test(date)) return c.json({ error: "bad_request", message: "date invalide" }, 400);
    const a = nettoyerAnnexes(await c.req.json().catch(() => ({})));
    if (a.publie && !a.commentaire && !a.priereUniverselle) return c.json({ error: "bad_request", message: "Rien à publier : le commentaire et la prière universelle sont vides." }, 400);
    surcharges.enregistrer("annexes", date, a as unknown as Record<string, unknown>, (c.req.header("x-admin-auteur") ?? "console").slice(0, 120));
    return c.json({ ok: true, ...a });
  });

  app.delete("/v1/admin/annexes/:date", (c) => {
    const date = c.req.param("date");
    if (!surcharges) return c.json({ error: "indisponible", message: "dossier des corrections non configuré" }, 503);
    if (!DATE.test(date)) return c.json({ error: "bad_request", message: "date invalide" }, 400);
    return surcharges.retablir("annexes", date, (c.req.header("x-admin-auteur") ?? "console").slice(0, 120)) ? c.json({ ok: true }) : c.json({ error: "introuvable", message: "rien à effacer" }, 404);
  });
}
