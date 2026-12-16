/**
 * API HTTP Lux Lectio (v1).
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { Hono } from "hono";
import { lireArchive, zoneArchivee } from "./archive-aelf.js";
import { fetchAelfMass } from "../texts/aelf.js";
import { cors } from "hono/cors";
import { liturgicalDay, liturgicalRange, yearCalendar, ENGINE_VERSION } from "../calendar.js";
import { movableDates } from "../movable.js";
import { CALENDARS, CALENDRIER_DE_ZONE, resolveCalendar } from "../calendars.js";
import { fetchMassTexts, supportedLanguages, DEFAULT_SOURCES, type SourceSettings } from "../texts/registry.js";
import { SourceError, type FetchLike, type MassTexts } from "../texts/types.js";
import { clesPourRessource } from "../cles.js";
import { fromDay, toDay } from "../date.js";
import { composerTexte } from "../textes/composer.js";
import { RESSOURCES, typeDeRessource, type Ressource } from "../outils/convertir-aelf.js";
import type { DepotTextes } from "../textes/depot.js";
import { pageDocumentation, pageLecteur } from "./pages.js";
import { pageBible, pageMagistere, pagePrieres, pageSaints } from "./pages-contenus.js";
import { routesContenus } from "./routes-contenus.js";
import { routesAssistant, type OptionsAssistant } from "./routes-assistant.js";
import { routesAnnexes } from "./routes-annexes.js";
import type { LecteurContenus } from "../contenus/depot.js";
import { Corrections, DepotCorrige } from "../textes/corrections.js";
import { Surcharges } from "../contenus/surcharges.js";
import { ClesApi } from "./cles-api.js";
import { ContenusEdites } from "../contenus/edites.js";
import { routesAdmin } from "./routes-admin.js";
import { routesServeur, type OptionsServeur } from "./routes-serveur.js";

export interface AppConfig {
  fetch: FetchLike;
  dossierArchiveAelf?: string;
  sources?: SourceSettings;
  /** Clés d'API autorisées à recevoir les textes de tiers (niveau B) : tes propres applis. */
  ownerKeys?: string[];
  /** Textes rangés par clé, une entrée par zone AELF (romain, france, afrique...). */
  zones?: Record<string, DepotTextes>;
  /** Zone servie quand la requête n'en précise pas. */
  zoneParDefaut?: string;
  /** Bible, magistère, papes, saints (sortie de l'importeur de contenus). */
  contenus?: LecteurContenus;
  bibles?: LecteurContenus;
  /** Console d'administration : clé (en-tête x-admin-key), dossier des textes convertis (rapports), corrections. */
  cleAdmin?: string;
  dossierTextes?: string;
  corrections?: Corrections;
  /** Modifications des contenus (saints, prières, citations, papes) faites dans la console. */
  surcharges?: Surcharges;
  /** Clés d'API des applications, créées dans la console. */
  clesApi?: ClesApi;
  /** Origines web autorisées à appeler l'API depuis un navigateur (CORS). Défaut : toutes. */
  origines?: string[];
  /** Requêtes publiques par minute et par client (adresse IP ou clé). 0 ou absent : pas de limite. */
  limiteParMinute?: number;
  /** Textes sous droits ouverts à tous (autorisation de diffusion obtenue), clé ou non. */
  textesPublics?: boolean;
  /** Assistant Lumen (clé du modèle côté serveur). */
  assistant?: OptionsAssistant;
  /** Gestion du serveur depuis la console (import des données, mise à jour). */
  serveur?: OptionsServeur;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function createApp(config: AppConfig) {
  const app = new Hono();
  const sources = config.sources ?? DEFAULT_SOURCES;
  const ownerKeys = new Set(config.ownerKeys ?? []);
  const textCache = new Map<string, MassTexts>();

  // Navigateurs (application web, Flutter web) : routes publiques seulement, jamais l'administration.
  const corsPublic = cors({
    origin: config.origines && config.origines.length && !config.origines.includes("*") ? config.origines : "*",
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["x-api-key", "content-type"],
    exposeHeaders: ["x-limite-restante"],
    maxAge: 86400,
  });
  app.use("/v1/*", async (c, next) => (c.req.path.startsWith("/v1/admin") ? next() : corsPublic(c, next)));
  app.use("/media/*", corsPublic);

  // Limite de débit (fenêtre d'une minute), pour un serveur en ligne.
  const limite = config.limiteParMinute ?? 0;
  const compteurs = new Map<string, { debut: number; n: number }>();
  if (limite > 0) {
    app.use("/v1/*", async (c, next) => {
      if (c.req.path.startsWith("/v1/admin") || c.req.method === "OPTIONS") return next();
      // Appels internes (console sur la même machine, sans passer par le proxy) : jamais limités.
      const distante = (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming?.socket?.remoteAddress ?? "";
      if (!c.req.header("x-forwarded-for") && /^(127\.|::1$|::ffff:127\.)/.test(distante)) return next();
      const cle = c.req.header("x-api-key");
      const valide = cle !== undefined && (ownerKeys.has(cle) || (config.clesApi?.valide(cle) ?? false));
      const client = valide ? `cle:${cle}` : `ip:${(c.req.header("x-forwarded-for") ?? "").split(",")[0]?.trim() || (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming?.socket?.remoteAddress || "?"}`;
      const plafond = valide ? limite * 10 : limite;
      const maintenant = Date.now();
      let e = compteurs.get(client);
      if (!e || maintenant - e.debut >= 60_000) {
        e = { debut: maintenant, n: 0 };
        compteurs.set(client, e);
        if (compteurs.size > 50_000) for (const [k, v] of compteurs) if (maintenant - v.debut >= 60_000) compteurs.delete(k);
      }
      e.n++;
      c.header("x-limite-restante", String(Math.max(0, plafond - e.n)));
      if (e.n > plafond) {
        c.header("Retry-After", String(Math.ceil((e.debut + 60_000 - maintenant) / 1000)));
        return c.json({ error: "trop_de_requetes", message: "Trop de requêtes : réessayez dans une minute." }, 429);
      }
      return next();
    });
  }

  app.notFound((c) => (c.req.path.startsWith("/v1/") ? c.json({ error: "introuvable", message: `Aucune route ${c.req.method} ${c.req.path}` }, 404) : c.text("Page introuvable", 404)));

  app.onError((err, c) => {
    if (err instanceof SourceError) return c.json({ error: "source_unavailable", message: err.message }, 502);
    return c.json({ error: "bad_request", message: err.message }, 400);
  });

  const calendarParam = (q: string | undefined) => {
    const id = q ?? "universal";
    resolveCalendar(id); // lève une erreur si inconnu
    return id;
  };

  app.on("GET", ["/v1/etat", "/v1/health"], (c) => c.json({ status: "ok", engine: ENGINE_VERSION }));

  app.on("GET", ["/v1/calendriers", "/v1/calendars"], (c) =>
    c.json(Object.values(CALENDARS).map((cal) => ({ id: cal.id, options: cal.options, properCount: cal.proper.length }))),
  );

  // Routes en français ; les anciens chemins anglais restent acceptés.
  const calQ = (c: { req: { query: (k: string) => string | undefined } }) => calendarParam(c.req.query("calendrier") ?? c.req.query("calendar"));

  const choixCalendrier = (zone: string | undefined, calendrier: string | undefined) => {
    if (zone !== undefined && !Object.hasOwn(CALENDRIER_DE_ZONE, zone)) throw new Error("Zone inconnue");
    return calendarParam(calendrier ?? (zone ? CALENDRIER_DE_ZONE[zone] : undefined));
  };
  const calendrierArchive = (jour: ReturnType<typeof liturgicalDay>, zone: string | undefined) => {
    if (!zone) return jour;
    const info = lireArchive(config.dossierArchiveAelf, zone, "informations", jour.date)?.informations;
    if (!info) return jour;
    const rangs = { Solennité: "solemnity", Fête: "feast", Mémoire: "memorial", "Mémoire facultative": "optional_memorial" };
    const rank = rangs[info.degre as keyof typeof rangs] ?? jour.celebration.rank;
    return {
      ...jour,
      celebration: {
        ...jour.celebration,
        name: info.ligne1 || info.jour_liturgique_nom || jour.celebration.name,
        rank,
        colors: info.couleur ? [info.couleur] : jour.celebration.colors,
      },
      informationsArchive: info,
    };
  };

  app.on("GET", ["/v1/calendrier/jour/:date", "/v1/calendar/day/:date"], (c) => {
    const date = c.req.param("date");
    if (!DATE_RE.test(date)) return c.json({ error: "bad_request", message: "date attendue au format AAAA-MM-JJ" }, 400);
    const zone = c.req.query("zone");
    const calendrierExplicite = c.req.query("calendrier") ?? c.req.query("calendar");
    const calendrier = choixCalendrier(zone, calendrierExplicite);
    c.header("Cache-Control", "public, max-age=86400");
    return c.json(calendrierArchive(liturgicalDay(date, calendrier), calendrierExplicite ? undefined : zone));
  });

  app.on("GET", ["/v1/calendrier/periode", "/v1/calendar/range"], (c) => {
    const from = c.req.query("du") ?? c.req.query("from");
    const to = c.req.query("au") ?? c.req.query("to");
    if (!from || !to) return c.json({ error: "bad_request", message: "paramètres du et au obligatoires (AAAA-MM-JJ)" }, 400);
    const zone = c.req.query("zone");
    const calendrierExplicite = c.req.query("calendrier") ?? c.req.query("calendar");
    const calendrier = choixCalendrier(zone, calendrierExplicite);
    c.header("Cache-Control", "public, max-age=86400");
    return c.json(liturgicalRange(from, to, calendrier).map((jour) => calendrierArchive(jour, calendrierExplicite ? undefined : zone)));
  });

  app.on("GET", ["/v1/calendrier/annee/:year", "/v1/calendar/year/:year"], (c) => {
    const year = Number(c.req.param("year"));
    const zone = c.req.query("zone");
    const calendrierExplicite = c.req.query("calendrier") ?? c.req.query("calendar");
    const calendrier = choixCalendrier(zone, calendrierExplicite);
    c.header("Cache-Control", "public, max-age=86400");
    return c.json([...yearCalendar(year, calendrier).values()].map((jour) => calendrierArchive(jour, calendrierExplicite ? undefined : zone)));
  });

  app.on("GET", ["/v1/calendrier/dates-mobiles/:year", "/v1/calendar/moveable/:year"], (c) => {
    const year = Number(c.req.param("year"));
    const cal = resolveCalendar(calQ(c));
    c.header("Cache-Control", "public, max-age=86400");
    return c.json(movableDates(year, cal.options));
  });

  app.on("GET", ["/v1/langues", "/v1/languages"], (c) => c.json(supportedLanguages(sources)));

  app.on("GET", ["/v1/messe/:date", "/v1/mass/:date"], async (c) => {
    const date = c.req.param("date");
    if (!DATE_RE.test(date)) return c.json({ error: "bad_request", message: "date attendue au format AAAA-MM-JJ" }, 400);
    const lang = c.req.query("langue") ?? c.req.query("lang") ?? "fr";
    const zone = zoneParam(c.req.query("zone"));
    const calendrierExplicite = c.req.query("calendrier") ?? c.req.query("calendar");
    const calendar = choixCalendrier(zone, calendrierExplicite);
    const jour = liturgicalDay(date, calendar);
    const day = calendrierArchive(jour, calendrierExplicite ? undefined : zone);

    const key = c.req.header("x-api-key");
    const mayReadThirdParty = !!config.textesPublics || (key !== undefined && (ownerKeys.has(key) || (config.clesApi?.valide(key) ?? false)));
    if (!mayReadThirdParty) {
      return c.json({ date, liturgicalDay: day, texts: null, textStatus: "license_required" });
    }

    if (lang.toLowerCase().split("-")[0] === "fr") {
      const archive = lireArchive(config.dossierArchiveAelf, zone, "messes", date);
      if (!archive) return c.json({ date, liturgicalDay: day, texts: null, textStatus: "not_archived" });
      const texts = await fetchAelfMass(date, zone, async () => ({
        ok: true, status: 200, json: async () => archive, text: async () => JSON.stringify(archive),
      }));
      return c.json({ date, liturgicalDay: day, texts, textStatus: "ok", informations: archive.informations });
    }
    const cacheKey = `${date}|${lang}|${zone ?? ""}`;
    let texts = textCache.get(cacheKey);
    if (!texts) {
      texts = await fetchMassTexts(date, lang, config.fetch, { ...sources, enabled: { ...sources.enabled, aelf: false } }, zone);
      textCache.set(cacheKey, texts);
    }
    return c.json({ date, liturgicalDay: day, texts, textStatus: "ok" });
  });

  // ---------------------------------------------------------------------------
  // Jour complet : célébration, texte par défaut et autres textes possibles, messe et offices.

  // Sans clé configurée (usage local), tout est ouvert ; en ligne, les textes demandent une clé.
  const ouvert = !!config.textesPublics || ownerKeys.size === 0;
  // Clés des applications (console) : acceptées en plus des clés du propriétaire.
  const proprietaire = (cle: string | undefined) => ouvert || (cle !== undefined && (ownerKeys.has(cle) || (config.clesApi?.valide(cle) ?? false)));
  const zonesBrutes = config.zones ?? {};
  // Les corrections validées dans la console passent avant les textes convertis.
  const zones: Record<string, DepotTextes> = config.corrections
    ? Object.fromEntries(Object.entries(zonesBrutes).map(([z, d]) => [z, new DepotCorrige(d, config.corrections!, z)]))
    : zonesBrutes;
  const zoneParDefaut = config.zoneParDefaut ?? (zones.romain ? "romain" : Object.keys(zones)[0] ?? "romain");
  const zoneParam = (q: string | undefined) => {
    const zone = q ?? zoneParDefaut;
    if (!Object.hasOwn(CALENDRIER_DE_ZONE, zone)) throw new Error(`Zone inconnue : « ${zone} » (zones : ${Object.keys(CALENDRIER_DE_ZONE).join(", ")})`);
    return zone;
  };

  app.get("/v1/zones", (c) =>
    c.json(
      Object.entries(CALENDRIER_DE_ZONE).map(([zone, calendrier]) => ({
        zone,
        calendrier,
        textes: zones[zone] !== undefined || zoneArchivee(config.dossierArchiveAelf, zone),
        parDefaut: zone === zoneParDefaut,
      })),
    ),
  );

  app.get("/v1/jour/:date", (c) => {
    const date = c.req.param("date");
    if (!DATE_RE.test(date)) return c.json({ error: "bad_request", message: "date attendue au format AAAA-MM-JJ" }, 400);
    const zone = zoneParam(c.req.query("zone"));
    // Le calendrier suit la zone ; on peut le forcer avec ?calendrier=
    const calendrier = calendarParam(c.req.query("calendrier") ?? c.req.query("calendar") ?? CALENDRIER_DE_ZONE[zone]);
    const jour = liturgicalDay(date, calendrier);
    const depot = zones[zone];
    const info = lireArchive(config.dossierArchiveAelf, zone, "informations", date)?.informations;
    const utiliserArchive = !c.req.query("calendrier") && !c.req.query("calendar") && info != null;
    const affiche = utiliserArchive ? calendrierArchive(jour, zone).celebration : jour.celebration;
    const avecTextes = c.req.query("textes") !== "0";
    const autorise = proprietaire(c.req.header("x-api-key"));
    const demandees = (c.req.query("ressources")?.split(",") ?? [...RESSOURCES]).filter((r): r is Ressource =>
      (RESSOURCES as readonly string[]).includes(r),
    );

    const normaliser = (nom: string) => nom.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/^s(?:t|te)?\.?\s+/, "saint ").split(/[,(]/, 1)[0]?.trim();
    const memeCalendrier = !utiliserArchive || normaliser(affiche.name) === normaliser(jour.celebration.name);
    const ressources: Record<string, unknown> = {};
    for (const r of demandees) {
      const cles = clesPourRessource(jour, r, () => liturgicalDay(fromDay(toDay(date) + 1), calendrier));
      const lire = (k: string) => depot?.lire(r, k) ?? null;
      const archive = utiliserArchive ? lireArchive(config.dossierArchiveAelf, zone, r, date) : null;
      const correction = config.corrections?.lire(zone, r, cles.principale);
      const corrige = correction?.statut === "valide" && memeCalendrier;
      const texte = correction?.statut === "masque" && memeCalendrier
        ? null
        : archive && !corrige
          ? { cle: date, contenu: archive, base: undefined }
          : utiliserArchive && !archive && !corrige
            ? null
            : composerTexte(lire, cles);
      const autres = cles.autres.map((a) => ({
        celebration: a.celebration,
        nom: a.nom,
        cle: composerTexte(lire, { principale: a.cle, temporal: cles.temporal })?.cle ?? null,
      }));
      const entree: Record<string, unknown> = {
        cle: texte?.cle ?? null,
        cleCalculee: cles.principale,
        surLaFerie: texte?.base ?? null,
        disponible: texte !== null,
        autres: memeCalendrier ? autres : [],
      };
      if (avecTextes && autorise && texte) entree.texte = texte.contenu;
      ressources[r] = entree;
    }

    let statutTextes: string;
    if (!depot && !utiliserArchive) statutTextes = "depot_absent";
    else if (!avecTextes) statutTextes = "cles_seulement";
    else statutTextes = autorise ? "ok" : "licence_requise";

    c.header("Cache-Control", autorise ? "private, max-age=3600" : "public, max-age=3600");
    return c.json({
      date,
      zone,
      calendrier,
      jour: {
        nom: affiche.name,
        celebration: jour.celebration.id,
        rang: affiche.rank,
        couleurs: affiche.colors,
        temps: jour.season,
        semaine: jour.week,
        anneeDominicale: jour.sundayCycle,
        anneeFeriale: jour.weekdayCycle,
        semainePsautier: jour.psalterWeek,
        reporteDu: jour.transferredFrom ?? null,
        informationsArchive: utiliserArchive ? info : undefined,
        options: (memeCalendrier ? jour.options : []).map((o) => ({ celebration: o.id, nom: o.name, rang: o.rank, couleurs: o.colors })),
      },
      ressources,
      statutTextes,
      mention: statutTextes === "ok" ? "Textes liturgiques © AELF, Paris." : undefined,
      moteur: ENGINE_VERSION,
    });
  });

  app.get("/v1/textes/:ressource/:cle", (c) => {
    const ressource = c.req.param("ressource") as Ressource;
    if (!(RESSOURCES as readonly string[]).includes(ressource)) return c.json({ error: "bad_request", message: "ressource inconnue" }, 400);
    if (!proprietaire(c.req.header("x-api-key"))) return c.json({ error: "licence_requise", message: "clé d'API requise" }, 401);
    const zone = zoneParam(c.req.query("zone"));
    const cle = c.req.param("cle");
    const archive = lireArchive(config.dossierArchiveAelf, zone, ressource, cle);
    const texte = archive ? { cle, zone, ressource, source: "aelf-archive", contenu: archive }
      : zones[zone]?.lire(ressource, cle) ?? null;
    if (!texte) return c.json({ error: "introuvable", message: "aucun texte sous cette clé" }, 404);
    return c.json(texte);
  });

  const edites = new ContenusEdites(config.contenus, config.surcharges);
  routesContenus(app, { contenus: config.contenus, bibles: config.bibles, edites, autorise: proprietaire });
  routesAssistant(app, config.assistant ?? {});
  routesAdmin(app, {
    edites,
    surcharges: config.surcharges,
    clesApi: config.clesApi,
    cleAdmin: config.cleAdmin,
    dossierTextes: config.dossierTextes,
    corrections: config.corrections,
    zonesBrutes,
    zones: () => Object.keys(zonesBrutes),
    contenus: config.contenus,
  });
  routesAnnexes(app, config.surcharges);
  if (config.cleAdmin && config.serveur) routesServeur(app, config.serveur);

  app.get("/", (c) => c.html(pageLecteur()));
  app.get("/bible", (c) => c.html(pageBible()));
  app.get("/saints", (c) => c.html(pageSaints()));
  app.get("/magistere", (c) => c.html(pageMagistere()));
  app.get("/prieres", (c) => c.html(pagePrieres()));
  app.get("/documentation", (c) => c.html(pageDocumentation("")!));
  app.get("/documentation/:sujet", (c) => {
    const page = pageDocumentation(c.req.param("sujet"));
    return page ? c.html(page) : c.redirect("/documentation");
  });

  return app;
}
