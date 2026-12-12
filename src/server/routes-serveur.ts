/**
 * Gestion du serveur depuis la console : état, import des données (archive ZIP envoyée par morceaux),
 * mise à jour du code et redémarrage.
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import type { Hono } from "hono";
import { execFile, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, statfsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

const executer = promisify(execFile);

export interface OptionsServeur {
  /** Dossier des données (textes, contenus, corrections). */
  dossierDonnees: string;
  /** Commande lancée pour mettre à jour le code (ex. « sudo systemctl start --no-block luxlectio-maj »). Absente : bouton désactivé. */
  commandeMaj?: string;
  /** Arrête le processus (le gestionnaire de services le relance) ; remplaçable dans les tests. */
  quitter?: () => void;
}

const DOSSIERS = ["textes", "contenus", "corrections", "archive-aelf", "bibles"] as const;
const MORCEAU_MAX = 8 * 1024 * 1024;
const ARCHIVE_MAX = 6 * 1024 * 1024 * 1024;
const ID = /^[0-9a-f-]{36}$/;

/** Taille d'un dossier (somme des fichiers), arrêtée à 200 000 fichiers. */
function taille(dossier: string): { octets: number; fichiers: number } {
  let octets = 0;
  let fichiers = 0;
  const pile = [dossier];
  while (pile.length && fichiers < 200_000) {
    const d = pile.pop()!;
    let entrees: import("node:fs").Dirent[];
    try { entrees = readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of entrees) {
      const p = join(d, e.name);
      if (e.isDirectory()) pile.push(p);
      else if (e.isFile()) { fichiers++; try { octets += statSync(p).size; } catch { /* fichier disparu */ } }
    }
  }
  return { octets, fichiers };
}

/** Cherche, dans l'archive extraite, le dossier qui contient textes/ contenus/ ou corrections/ (à la racine ou un niveau plus bas). */
function racineDonnees(extrait: string): string | null {
  const a = (d: string) => DOSSIERS.some((x) => existsSync(join(d, x)));
  if (a(extrait)) return extrait;
  for (const e of readdirSync(extrait, { withFileTypes: true })) if (e.isDirectory() && a(join(extrait, e.name))) return join(extrait, e.name);
  return null;
}

export function routesServeur(app: Hono, o: OptionsServeur) {
  const tmp = join(o.dossierDonnees, ".envois");
  const quitter = o.quitter ?? (() => setTimeout(() => process.exit(0), 300));
  let travail: { etat: "inactif" | "extraction" | "termine" | "erreur"; message: string } = { etat: "inactif", message: "" };

  app.get("/v1/admin/serveur", (c) => {
    let disque: { libre: number; total: number } | null = null;
    try { const s = statfsSync(o.dossierDonnees); disque = { libre: s.bavail * s.bsize, total: s.blocks * s.bsize }; } catch { /* non disponible */ }
    const dossiers = Object.fromEntries(DOSSIERS.map((d) => [d, existsSync(join(o.dossierDonnees, d)) ? taille(join(o.dossierDonnees, d)) : null]));
    return c.json({
      node: process.version,
      demarre: new Date(Date.now() - process.uptime() * 1000).toISOString(),
      memoire: process.memoryUsage().rss,
      disque,
      dossiers,
      miseAJour: !!o.commandeMaj,
      import: travail,
    });
  });

  // --- Import d'une archive ZIP de données, envoyée par morceaux -----------------
  app.post("/v1/admin/donnees/envoi", async (c) => {
    if (travail.etat === "extraction") return c.json({ error: "occupe", message: "Un import est déjà en cours." }, 409);
    const { taille: t } = (await c.req.json().catch(() => ({}))) as { taille?: number };
    if (!Number.isFinite(t) || !t || t <= 0 || t > ARCHIVE_MAX) return c.json({ error: "bad_request", message: "Taille d'archive invalide (6 Go au plus)." }, 400);
    rmSync(tmp, { recursive: true, force: true });
    mkdirSync(tmp, { recursive: true });
    const id = randomUUID();
    return c.json({ id, morceau: MORCEAU_MAX });
  });

  app.put("/v1/admin/donnees/envoi/:id", async (c) => {
    const id = c.req.param("id");
    if (!ID.test(id) || !existsSync(tmp)) return c.json({ error: "introuvable", message: "Envoi inconnu : recommencez." }, 404);
    const debut = Number(c.req.query("debut"));
    const fichier = join(tmp, `${id}.zip`);
    const deja = existsSync(fichier) ? statSync(fichier).size : 0;
    if (debut !== deja) return c.json({ error: "decalage", message: "Morceau hors d'ordre.", attendu: deja }, 409);
    const corps = new Uint8Array(await c.req.arrayBuffer());
    if (corps.length === 0 || corps.length > MORCEAU_MAX) return c.json({ error: "bad_request", message: "Morceau vide ou trop gros." }, 400);
    appendFileSync(fichier, corps);
    return c.json({ recu: deja + corps.length });
  });

  app.post("/v1/admin/donnees/envoi/:id/fin", async (c) => {
    const id = c.req.param("id");
    const fichier = join(tmp, `${id}.zip`);
    if (!ID.test(id) || !existsSync(fichier)) return c.json({ error: "introuvable", message: "Envoi inconnu : recommencez." }, 404);
    const extrait = join(tmp, "extrait");
    travail = { etat: "extraction", message: "Extraction de l'archive…" };
    // Extraction en arrière-plan : l'archive peut peser plusieurs centaines de Mo.
    (async () => {
      try {
        rmSync(extrait, { recursive: true, force: true });
        mkdirSync(extrait, { recursive: true });
        // Liste d'abord : aucun chemin absolu ni « .. » n'est accepté.
        const { stdout } = await executer("unzip", ["-Z1", fichier], { maxBuffer: 512 * 1024 * 1024 });
        const chemins = stdout.split("\n").filter(Boolean);
        if (chemins.some((p) => p.startsWith("/") || p.split(/[\\/]/).includes(".."))) throw new Error("Archive refusée : chemin interdit.");
        await new Promise<void>((ok, ko) => {
          const p = spawn("unzip", ["-q", "-o", fichier, "-d", extrait], { stdio: "ignore" });
          p.on("error", ko);
          p.on("close", (code) => (code === 0 || code === 1 ? ok() : ko(new Error(`unzip a échoué (code ${code})`))));
        });
        const racine = racineDonnees(extrait);
        if (!racine) throw new Error("L’archive ne contient aucun dossier de données pris en charge.");
        const remplaces: string[] = [];
        for (const d of DOSSIERS) {
          const source = join(racine, d);
          if (!existsSync(source)) continue;
          const cible = join(o.dossierDonnees, d);
          const ancien = join(tmp, `ancien-${d}`);
          if (existsSync(cible)) renameSync(cible, ancien);
          renameSync(source, cible);
          rmSync(ancien, { recursive: true, force: true });
          remplaces.push(d);
        }
        rmSync(tmp, { recursive: true, force: true });
        travail = { etat: "termine", message: `Données remplacées : ${remplaces.join(", ")}. L'API redémarre.` };
        quitter();
      } catch (e) {
        travail = { etat: "erreur", message: (e as Error).message };
        rmSync(extrait, { recursive: true, force: true });
      }
    })();
    return c.json({ ok: true });
  });

  // --- Mise à jour du code et redémarrage ----------------------------------------
  app.post("/v1/admin/serveur/mise-a-jour", async (c) => {
    if (!o.commandeMaj) return c.json({ error: "indisponible", message: "Mise à jour non configurée sur ce serveur." }, 503);
    const [cmd, ...args] = o.commandeMaj.split(/\s+/);
    try {
      await executer(cmd!, args, { timeout: 15_000 });
    } catch (e) {
      return c.json({ error: "echec", message: (e as Error).message }, 500);
    }
    return c.json({ ok: true, message: "Mise à jour lancée : le serveur récupère la dernière version sur GitHub, compile et redémarre (quelques minutes)." });
  });

  app.post("/v1/admin/serveur/redemarrer", (c) => {
    quitter();
    return c.json({ ok: true, message: "L'API redémarre." });
  });
}
