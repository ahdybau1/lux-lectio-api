/**
 * Page de documentation de l'API, servie à la racine « / ».
 * Charte Lux Lectio : parchemin, encre, or ; couleur liturgique du jour en accent.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { MONOGRAMME_PNG } from "./logo.js";

/** Icônes au trait (dessin Lucide, licence ISC). */
const I = {
  calendrier: '<path d="M8 2v4M16 2v4"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18"/>',
  livre: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  cle: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
  bouclier: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  alerte: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  jouer: '<polygon points="6 3 20 12 6 21 6 3"/>',
  boussole: '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36z"/>',
};
const icone = (d: string) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

const ROUTES: { methode: string; chemin: string; resume: string; params?: [string, string][] }[] = [
  {
    methode: "GET",
    chemin: "/v1/jour/{date}",
    resume: "Le jour complet : célébration, couleur, temps, et pour la messe et chaque office la clé du texte par défaut et les autres textes possibles.",
    params: [
      ["zone", "romain (défaut), france, afrique, belgique, canada, luxembourg, monaco, suisse : le calendrier suit la zone"],
      ["ressources", "messes,laudes,vepres… (défaut : toutes)"],
      ["textes", "1 pour joindre les textes (clé d'API requise)"],
    ],
  },
  {
    methode: "GET",
    chemin: "/v1/textes/{ressource}/{clé}",
    resume: "Un texte rangé sous sa clé, sans année. Exemple : /v1/textes/messes/avent-semaine-2-jeudi?zone=romain. Clé d'API requise.",
  },
  { methode: "GET", chemin: "/v1/calendar/day/{date}", resume: "Jour liturgique calculé par le moteur (préséance, reports, mémoires au choix)." },
  { methode: "GET", chemin: "/v1/calendar/range?from=&to=", resume: "Jours d'une période (366 au plus)." },
  { methode: "GET", chemin: "/v1/calendar/year/{année}", resume: "Année civile complète." },
  { methode: "GET", chemin: "/v1/calendar/moveable/{année}", resume: "Dates mobiles : Cendres, Pâques, Ascension, Pentecôte, Avent…" },
  { methode: "GET", chemin: "/v1/zones", resume: "Zones AELF, calendrier de chacune et présence des textes." },
  { methode: "GET", chemin: "/v1/calendars", resume: "Calendriers disponibles et leurs options." },
  { methode: "GET", chemin: "/v1/health", resume: "État du service et version du moteur." },
];

const CLES: [string, string][] = [
  ["avent-semaine-2-jeudi", "Jeudi de la 2e semaine de l'Avent"],
  ["avent-17-decembre", "Féries du 17 au 24 décembre : rangées par date du mois"],
  ["to-dimanche-07-B", "7e dimanche du temps ordinaire, année B"],
  ["to-semaine-07-mardi-I", "Mardi de la 7e semaine, année impaire (messe)"],
  ["careme-semaine-2-mardi", "Mardi de la 2e semaine de Carême"],
  ["paques-dimanche-3-C", "3e dimanche de Pâques, année C"],
  ["saint-joseph", "Solennité de saint Joseph"],
  ["noel", "Nativité : les quatre messes réunies"],
];

export function pageDocumentation(): string {
  const routes = ROUTES.map(
    (r) => `
      <article class="route">
        <div class="ligne"><span class="methode">${r.methode}</span><code>${r.chemin}</code></div>
        <p>${r.resume}</p>
        ${
          r.params
            ? `<table><thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead><tbody>${r.params
                .map(([p, v]) => `<tr><td><code>${p}</code></td><td>${v}</td></tr>`)
                .join("")}</tbody></table>`
            : ""
        }
      </article>`,
  ).join("");

  const cles = CLES.map(([k, v]) => `<tr><td><code>${k}</code></td><td>${v}</td></tr>`).join("");

  return `<!DOCTYPE html>
<html lang="fr" data-liturgie="violet">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Lux Lectio — API</title>
<link rel="icon" href="${MONOGRAMME_PNG}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Literata:opsz,wght@7..72,400;7..72,500&family=Manrope:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  :root{
    --papier:#F7F2E8; --carte:#FFFDF8; --encre:#1C1A17; --secondaire:#5E574C; --filet:#E3D9C6;
    --or:#9A7B2F; --or-clair:#E8C77A; --nuit:#1B140E;
    --liturgie:#5A2D6B; --liturgie-pale:#EEE4F1;
  }
  [data-liturgie="blanc"]{--liturgie:#9A7B2F;--liturgie-pale:#F4ECD8}
  [data-liturgie="vert"]{--liturgie:#2E5E3E;--liturgie-pale:#E5EEE4}
  [data-liturgie="rouge"]{--liturgie:#9E1B1B;--liturgie-pale:#F5E3E1}
  [data-liturgie="rose"]{--liturgie:#C46A86;--liturgie-pale:#F7E6EC}
  *{box-sizing:border-box}
  body{margin:0;background:var(--papier);color:var(--encre);font:15px/1.6 Manrope,system-ui,sans-serif}
  a{color:var(--liturgie)}
  .cadre{display:grid;grid-template-columns:240px 1fr;min-height:100vh}
  nav{position:sticky;top:0;height:100vh;background:var(--carte);border-right:1px solid var(--filet);padding:28px 20px;display:flex;flex-direction:column;gap:4px}
  .marque{display:flex;align-items:center;gap:12px;margin-bottom:28px}
  .marque img{width:44px;height:44px}
  .marque b{font:700 22px/1 "Cormorant Garamond",serif;display:block}
  .marque span{font-size:12px;color:var(--secondaire)}
  nav a{display:flex;align-items:center;gap:10px;min-height:44px;padding:0 12px;border-radius:12px;color:var(--secondaire);text-decoration:none;font-weight:600}
  nav a:hover{background:var(--liturgie-pale);color:var(--liturgie)}
  nav .pied{margin-top:auto;font-size:12px;color:var(--secondaire)}
  main{padding:48px 56px 80px;max-width:calc(680px + 112px)}
  h1{font:600 44px/1.05 "Cormorant Garamond",serif;margin:0 0 12px}
  h2{font:600 28px/1.15 "Cormorant Garamond",serif;margin:56px 0 12px;display:flex;align-items:center;gap:10px}
  h2 svg{color:var(--or)}
  .chapeau{font:400 18px/1.6 Literata,Georgia,serif;color:#3D372F;margin:0}
  .barre{height:3px;width:64px;background:var(--liturgie);border-radius:2px;margin:20px 0 0}
  code{font:500 13px/1.5 ui-monospace,SFMono-Regular,Consolas,monospace;background:var(--liturgie-pale);color:var(--liturgie);padding:2px 6px;border-radius:6px}
  .route{background:var(--carte);border:1px solid var(--filet);border-radius:16px;padding:16px 18px;margin:12px 0}
  .route p{margin:8px 0 0;color:#3D372F}
  .ligne{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  .methode{font:700 11px Manrope;letter-spacing:.08em;background:var(--encre);color:var(--papier);padding:4px 8px;border-radius:6px}
  table{width:100%;border-collapse:collapse;margin-top:12px;font-size:14px}
  th{text-align:left;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--secondaire);border-bottom:1px solid var(--filet);padding:8px 6px}
  td{border-bottom:1px solid var(--filet);padding:9px 6px;vertical-align:top}
  .essai{background:var(--carte);border:1px solid var(--filet);border-radius:20px;overflow:hidden;margin-top:16px}
  .essai .haut{height:4px;background:var(--liturgie)}
  .essai form{display:flex;gap:10px;flex-wrap:wrap;padding:18px}
  .essai input,.essai select{height:44px;border:1px solid var(--filet);border-radius:12px;background:var(--papier);padding:0 12px;font:500 14px Manrope;color:var(--encre)}
  .essai button{height:44px;border:0;border-radius:14px;background:var(--liturgie);color:#fff;font:700 14px Manrope;padding:0 18px;display:flex;align-items:center;gap:8px;cursor:pointer}
  .jour{padding:0 18px 18px;display:none}
  .jour .nom{font:600 30px/1.1 "Cormorant Garamond",serif;margin:0}
  .jour .meta{color:var(--secondaire);font-size:13px;margin:6px 0 12px}
  .pastille{display:inline-block;width:12px;height:12px;border-radius:6px;border:1px solid rgba(0,0,0,.15);vertical-align:-1px;margin-right:6px}
  pre{margin:0;background:var(--nuit);color:#EDE6D8;padding:16px 18px;border-radius:14px;overflow:auto;max-height:360px;font:12.5px/1.55 ui-monospace,Consolas,monospace}
  .note{background:var(--liturgie-pale);border-radius:14px;padding:12px 16px;color:var(--encre);font-size:14px;margin-top:12px}
  @media (max-width:860px){.cadre{grid-template-columns:1fr}nav{position:static;height:auto;flex-direction:row;flex-wrap:wrap}main{padding:28px 20px}}
  @media (prefers-reduced-motion:no-preference){.essai .haut{transition:background .4s}}
</style>
</head>
<body>
<div class="cadre">
  <nav aria-label="Sommaire">
    <div class="marque"><img src="${MONOGRAMME_PNG}" alt=""><div><b>Lux Lectio</b><span>API · version française</span></div></div>
    <a href="#essayer">${icone(I.jouer)}Essayer</a>
    <a href="#jour">${icone(I.calendrier)}Routes</a>
    <a href="#cles">${icone(I.cle)}Clés des textes</a>
    <a href="#acces">${icone(I.bouclier)}Accès et droits</a>
    <a href="#erreurs">${icone(I.alerte)}Erreurs</a>
    <div class="pied">© 2026 Ahoufack Dylanne Baudouin</div>
  </nav>
  <main>
    <h1>Lux Lectio</h1>
    <p class="chapeau">Le calendrier liturgique, les lectures de la messe et la Liturgie des Heures, calculés pour chaque jour de chaque année. Les textes ne portent aucune date : le moteur trouve chaque jour la célébration et le texte qui lui correspondent.</p>
    <div class="barre"></div>

    <h2 id="essayer">${icone(I.jouer)}Essayer</h2>
    <div class="essai">
      <div class="haut" id="haut"></div>
      <form id="formulaire">
        <input type="date" id="date" aria-label="Date">
        <select id="zone" aria-label="Zone"><option value="romain">Romain</option><option value="france">France</option><option value="afrique">Afrique</option><option value="belgique">Belgique</option><option value="canada">Canada</option><option value="luxembourg">Luxembourg</option><option value="monaco">Monaco</option><option value="suisse">Suisse</option></select>
        <button type="submit">${icone(I.boussole)}Calculer le jour</button>
      </form>
      <div class="jour" id="resultat">
        <p class="nom" id="nom"></p>
        <p class="meta" id="meta"></p>
        <pre id="json"></pre>
      </div>
    </div>

    <h2 id="jour">${icone(I.calendrier)}Routes</h2>
    ${routes}

    <h2 id="cles">${icone(I.cle)}Clés des textes</h2>
    <p>Chaque texte est rangé sous une clé qui décrit sa place dans l'année liturgique. Une mémoire sans lectures propres reprend la clé de la férie. Une solennité l'emporte sur la férie ; les autres textes du jour restent proposés dans <code>autres</code>.</p>
    <table><thead><tr><th>Clé</th><th>Signification</th></tr></thead><tbody>${cles}</tbody></table>

    <h2 id="acces">${icone(I.bouclier)}Accès et droits</h2>
    <p>Le calendrier est public. Les textes liturgiques ne sont servis qu'aux applications Lux Lectio, avec l'en-tête <code>x-api-key</code>. Chaque réponse qui contient un texte porte la mention de son détenteur.</p>
    <div class="note">Textes liturgiques © AELF, Paris. Reproduits avec autorisation.</div>

    <h2 id="erreurs">${icone(I.alerte)}Erreurs</h2>
    <table><thead><tr><th>Code</th><th>Cas</th></tr></thead><tbody>
      <tr><td><code>400</code></td><td>Date mal écrite (format attendu AAAA-MM-JJ), calendrier ou ressource inconnus</td></tr>
      <tr><td><code>401</code></td><td>Texte demandé sans clé d'API valable</td></tr>
      <tr><td><code>404</code></td><td>Aucun texte sous cette clé</td></tr>
      <tr><td><code>502</code></td><td>Source externe indisponible</td></tr>
    </tbody></table>
  </main>
</div>
<script>
  const COULEURS = { violet: "violet", white: "blanc", green: "vert", red: "rouge", rose: "rose", black: "violet" };
  const NOMS = { violet: "Violet", white: "Blanc", green: "Vert", red: "Rouge", rose: "Rose", black: "Noir" };
  const TEINTES = { violet: "#5A2D6B", white: "#FFFDF8", green: "#2E5E3E", red: "#9E1B1B", rose: "#C46A86", black: "#1C1A17" };
  const champ = document.getElementById("date");
  champ.value = new Date().toISOString().slice(0, 10);
  async function calculer(e) {
    if (e) e.preventDefault();
    const zone = document.getElementById("zone").value;
    const res = await fetch("/v1/jour/" + champ.value + "?zone=" + zone + "&ressources=messes,laudes,vepres");
    const j = await res.json();
    document.getElementById("resultat").style.display = "block";
    if (!res.ok) { document.getElementById("nom").textContent = j.message || "Erreur"; return; }
    const c = j.jour.couleurs[0];
    document.documentElement.dataset.liturgie = COULEURS[c] || "violet";
    document.getElementById("nom").textContent = j.jour.nom;
    document.getElementById("meta").innerHTML =
      '<span class="pastille" style="background:' + TEINTES[c] + '"></span>' + NOMS[c] +
      " · année " + j.jour.anneeDominicale + " · " + (j.jour.options.length ? j.jour.options.length + " autre(s) célébration(s) possible(s)" : "aucune option");
    document.getElementById("json").textContent = JSON.stringify(j, null, 2);
  }
  document.getElementById("formulaire").addEventListener("submit", calculer);
  calculer();
</script>
</body>
</html>`;
}
