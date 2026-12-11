/**
 * Interface web de l'API Lux Lectio.
 *  - « / »               : lecteur du jour (messe et offices, comme dans l'application) ;
 *  - « /documentation » : référence de l'API, une page par sujet.
 * Charte Lux Lectio : parchemin, encre, or ; couleur liturgique du jour en accent.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { MONOGRAMME_PNG } from "./logo.js";

/** Préfixe des pages web quand l'API est servie sous un chemin (ex. « /api » derrière le serveur web). */
const BASE = (process.env.LUXLECTIO_BASE ?? "").replace(/\/$/, "");

/** Icônes au trait (dessins Lucide, licence ISC). */
const I = {
  livre: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  code: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
  gauche: '<path d="m15 18-6-6 6-6"/>',
  droite: '<path d="m9 18 6-6-6-6"/>',
  calendrier: '<path d="M8 2v4M16 2v4"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
};
const icone = (d: string, taille = 18) =>
  `<svg width="${taille}" height="${taille}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

const POLICES =
  '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Literata:opsz,wght@7..72,400;7..72,500;7..72,600&family=Manrope:wght@400;500;600;700&family=GFS+Didot&display=swap" rel="stylesheet">';

const CSS_COMMUN = `
  :root{--papier:#F7F2E8;--carte:#FFFDF8;--encre:#1C1A17;--secondaire:#5E574C;--filet:#E3D9C6;--or:#9A7B2F;--nuit:#1B140E;--liturgie:#5A2D6B;--liturgie-pale:#EEE4F1}
  [data-liturgie="blanc"]{--liturgie:#9A7B2F;--liturgie-pale:#F4ECD8}
  [data-liturgie="vert"]{--liturgie:#2E5E3E;--liturgie-pale:#E5EEE4}
  [data-liturgie="rouge"]{--liturgie:#9E1B1B;--liturgie-pale:#F5E3E1}
  [data-liturgie="rose"]{--liturgie:#C46A86;--liturgie-pale:#F7E6EC}
  *{box-sizing:border-box}
  body{margin:0;background:var(--papier);color:var(--encre);font:15px/1.6 Manrope,system-ui,sans-serif}
  a{color:var(--liturgie)}
  .barre-haut{position:sticky;top:0;z-index:5;height:64px;background:var(--carte);border-bottom:1px solid var(--filet);display:flex;align-items:center;gap:28px;padding:0 28px}
  .marque{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--encre)}
  .marque img{width:36px;height:36px}
  .marque b{font:700 21px/1 "Cormorant Garamond",serif}
  .nav-haut{display:flex;gap:4px;height:100%}
  .nav-haut a{display:flex;align-items:center;gap:8px;padding:0 14px;color:var(--secondaire);text-decoration:none;font-weight:600;border-bottom:2px solid transparent}
  .nav-haut a[aria-current="page"]{color:var(--encre);border-bottom-color:var(--liturgie)}
  .nav-haut a:hover{color:var(--encre)}
  code{font:500 13px/1.5 ui-monospace,Consolas,monospace;background:var(--liturgie-pale);color:var(--liturgie);padding:2px 6px;border-radius:6px}
  .nav-haut{overflow-x:auto;scrollbar-width:none}
  @media (max-width:1000px){.nav-haut a span{display:none}.nav-haut a{padding:0 12px}}
  @media (max-width:760px){.barre-haut{gap:12px;padding:0 14px}.marque b{display:none}}
  /* Pages de contenu */
  .page{max-width:1160px;margin:0 auto;padding:28px 24px 80px}
  .page h1{font:600 38px/1.1 "Cormorant Garamond",serif;margin:0 0 6px}
  .sous-titre{color:var(--secondaire);margin:0 0 20px}
  .grille{display:grid;grid-template-columns:280px minmax(0,1fr);gap:24px;align-items:start}
  .panneau{background:var(--carte);border:1px solid var(--filet);border-radius:18px;padding:14px;position:sticky;top:84px;max-height:calc(100vh - 110px);overflow:auto}
  .panneau h2{font:700 11px Manrope;letter-spacing:.12em;text-transform:uppercase;color:var(--or);margin:12px 8px 6px}
  .liste button,.liste a{display:flex;justify-content:space-between;gap:8px;width:100%;text-align:left;min-height:40px;padding:8px 10px;border:0;border-radius:10px;background:none;color:var(--encre);font:500 14px Manrope;cursor:pointer;text-decoration:none}
  .liste button:hover,.liste a:hover{background:var(--papier)}
  .liste button[aria-current="true"]{background:var(--liturgie-pale);color:var(--liturgie);font-weight:700}
  .liste small{color:var(--secondaire)}
  .lecture{background:var(--carte);border:1px solid var(--filet);border-radius:22px;padding:26px 30px;font:400 17px/1.7 Literata,Georgia,serif;min-height:300px}
  .lecture h2{font:600 30px/1.15 "Cormorant Garamond",serif;margin:0 0 4px}
  .lecture h3{font:600 22px/1.2 "Cormorant Garamond",serif;margin:24px 0 6px;color:var(--liturgie)}
  .lecture .meta{font:500 13px Manrope;color:var(--secondaire);margin:0 0 16px}
  .lecture p{margin:0 0 12px}
  .lecture .num{font:700 12px Manrope;color:var(--or);margin-right:6px}
  .lecture sup{font:600 11px Manrope;color:var(--or);margin-right:3px}
  .vide{color:var(--secondaire);font:500 15px Manrope}
  .outils{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:16px}
  .outils input,.outils select{height:44px;border:1px solid var(--filet);border-radius:22px;background:var(--carte);padding:0 16px;font:600 14px Manrope;color:var(--encre)}
  .outils button,.bouton{height:44px;border:0;border-radius:22px;background:var(--encre);color:var(--papier);font:700 14px Manrope;padding:0 18px;cursor:pointer}
  .onglets-page{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:18px}
  .onglets-page button{height:40px;border-radius:20px;border:1px solid var(--filet);background:var(--carte);font:600 13.5px Manrope;padding:0 16px;cursor:pointer;color:var(--encre)}
  .onglets-page button[aria-selected="true"]{background:var(--liturgie);border-color:var(--liturgie);color:#fff}
  .carte-saint{border-top:1px solid var(--filet);padding:14px 0}
  .carte-saint b{font:600 20px "Cormorant Garamond",serif}
  .deux-colonnes{display:grid;grid-template-columns:1fr 1fr;gap:28px}
  .deux-colonnes h3{margin-top:0}
  @media (max-width:860px){.grille{grid-template-columns:1fr}.panneau{position:static;max-height:none}.deux-colonnes{grid-template-columns:1fr}.lecture{padding:20px 18px}}
`;

export type Section = "lire" | "bible" | "saints" | "magistere" | "prieres" | "doc";

const SECTIONS: { id: Section; lien: string; nom: string; icone: string }[] = [
  { id: "lire", lien: "/", nom: "Aujourd'hui", icone: '<path d="M8 2v4M16 2v4"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18"/>' },
  { id: "bible", lien: "/bible", nom: "Bible", icone: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>' },
  { id: "saints", lien: "/saints", nom: "Saints", icone: '<circle cx="12" cy="8" r="5"/><path d="M5 21a7 7 0 0 1 14 0"/>' },
  { id: "magistere", lien: "/magistere", nom: "Magistère", icone: '<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>' },
  { id: "prieres", lien: "/prieres", nom: "Prières", icone: '<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/>' },
  { id: "doc", lien: "/documentation", nom: "API", icone: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>' },
];

export function cadre(titre: string, actif: Section, corps: string, styles: string, script = ""): string {
  return `<!DOCTYPE html>
<html lang="fr" data-liturgie="violet">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titre} · Lux Lectio</title>
<link rel="icon" href="${MONOGRAMME_PNG}">
${POLICES}
<style>${CSS_COMMUN}${styles}</style>
</head>
<body>
<header class="barre-haut">
  <a class="marque" href="${BASE}/"><img src="${MONOGRAMME_PNG}" alt=""><b>Lux Lectio</b></a>
  <nav class="nav-haut" aria-label="Sections">
    ${SECTIONS.map((x) => `<a href="${BASE}${x.lien}" ${x.id === actif ? 'aria-current="page"' : ""}>${icone(x.icone)}<span>${x.nom}</span></a>`).join("")}
  </nav>
</header>
${corps}
${script ? `<script>${script}</script>` : ""}
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Lecteur du jour

const CSS_LECTEUR = `
  .lecteur{max-width:760px;margin:0 auto;padding:28px 20px 80px}
  .commandes{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  .rond{width:44px;height:44px;border-radius:22px;border:1px solid var(--filet);background:var(--carte);color:var(--encre);display:flex;align-items:center;justify-content:center;cursor:pointer}
  .rond:hover{border-color:var(--liturgie);color:var(--liturgie)}
  .champ{height:44px;border:1px solid var(--filet);border-radius:22px;background:var(--carte);padding:0 16px;font:600 14px Manrope;color:var(--encre)}
  .pilule{height:44px;border:0;border-radius:22px;background:var(--encre);color:var(--papier);font:700 14px Manrope;padding:0 18px;cursor:pointer}
  .espace{flex:1}
  .jour{margin-top:26px;background:var(--carte);border:1px solid var(--filet);border-radius:22px;overflow:hidden}
  .jour .bande{height:5px;background:var(--liturgie)}
  .jour .entete{padding:20px 24px 18px}
  .date{font:600 13px Manrope;letter-spacing:.08em;text-transform:uppercase;color:var(--secondaire)}
  h1{font:600 38px/1.08 "Cormorant Garamond",serif;margin:6px 0 8px}
  .meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:13px;color:var(--secondaire)}
  .pastille{width:12px;height:12px;border-radius:6px;border:1px solid rgba(0,0,0,.18);display:inline-block}
  .puce{background:var(--liturgie-pale);color:var(--encre);border-radius:14px;padding:3px 10px;font-weight:600}
  .onglets{display:flex;gap:6px;overflow-x:auto;padding:0 24px 16px;scrollbar-width:thin}
  .onglets button{flex:none;height:40px;border-radius:20px;border:1px solid var(--filet);background:var(--papier);color:var(--encre);font:600 13.5px Manrope;padding:0 16px;cursor:pointer}
  .onglets button[aria-selected="true"]{background:var(--liturgie);border-color:var(--liturgie);color:#fff}
  .texte-jour{padding:8px 24px 28px;font:400 17.5px/1.65 Literata,Georgia,serif}
  .bloc{border-top:1px solid var(--filet);padding:22px 0}
  .bloc:first-child{border-top:0;padding-top:8px}
  .etiquette{font:700 11px Manrope;letter-spacing:.14em;text-transform:uppercase;color:var(--or)}
  .intro{font-style:italic;color:var(--secondaire);margin:4px 0 0}
  h2{font:600 25px/1.2 "Cormorant Garamond",serif;margin:6px 0 2px}
  h3{font:600 21px/1.2 "Cormorant Garamond",serif;margin:18px 0 0;color:var(--liturgie)}
  .ref{font:600 13px Manrope;color:var(--liturgie);margin:2px 0 12px}
  .corps p{margin:0 0 12px}
  .lettrine>p:first-child::first-letter{float:left;font:600 64px/.8 "Cormorant Garamond",serif;color:var(--liturgie);border:1px solid var(--filet);border-radius:6px;padding:7px 9px 3px;margin:5px 12px 0 0}
  .antienne{background:var(--liturgie-pale);border-radius:14px;padding:12px 16px;margin:10px 0;font-size:16.5px}
  .antienne b{display:block;font:700 10.5px Manrope;letter-spacing:.12em;text-transform:uppercase;color:var(--liturgie);margin-bottom:2px}
  .antienne p{margin:0}
  .verse_number{font:600 11px Manrope;color:var(--or);vertical-align:super;margin-right:3px}
  .message{padding:28px 24px;color:var(--secondaire);font-size:15px}
  .mention{font:500 12px Manrope;color:var(--secondaire);border-top:1px solid var(--filet);padding:14px 24px;margin:0}
  .chargement{padding:40px 24px;color:var(--secondaire)}
  @media (max-width:600px){h1{font-size:30px}.texte-jour{padding:4px 16px 20px;font-size:17px}.jour .entete{padding:16px}.onglets{padding:0 16px 12px}}
`;

const SCRIPT_LECTEUR = `
const ZONES = { romain: "Romain", france: "France", afrique: "Afrique", belgique: "Belgique", canada: "Canada", luxembourg: "Luxembourg", monaco: "Monaco", suisse: "Suisse" };
const OFFICES = { messes: "Messe", lectures: "Office des lectures", laudes: "Laudes", tierce: "Tierce", sexte: "Sexte", none: "None", vepres: "Vêpres", complies: "Complies" };
const COULEURS = { violet: ["violet", "Violet", "#5A2D6B"], white: ["blanc", "Blanc", "#FFFDF8"], green: ["vert", "Vert", "#2E5E3E"], red: ["rouge", "Rouge", "#9E1B1B"], rose: ["rose", "Rose", "#C46A86"], black: ["violet", "Noir", "#1C1A17"] };
const LECTURES = { lecture_1: "Première lecture", lecture_2: "Deuxième lecture", lecture_3: "Troisième lecture", psaume: "Psaume", cantique: "Cantique", sequence: "Séquence", evangile: "Évangile" };
const PARTIES = { introduction: "Introduction", hymne: "Hymne", pericope: "Parole de Dieu", repons: "Répons", intercession: "Intercession", notre_pere: "Notre Père", oraison: "Oraison", benediction: "Bénédiction", hymne_mariale: "Antienne à la Vierge Marie", verset: "Verset", repons_lecture: "Répons", repons_patristique: "Répons", te_deum: "Te Deum" };

const params = new URLSearchParams(location.search);
let etat = { date: params.get("date") || new Date().toISOString().slice(0, 10), zone: params.get("zone") || "romain", office: params.get("office") || "messes" };
let donnees = null;

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

// Le texte vient de l'AELF : on ne garde que des balises de mise en forme.
function propre(html) {
  const t = document.createElement("template");
  t.innerHTML = String(html ?? "");
  t.content.querySelectorAll("script,style,iframe,object,embed,link,meta,form").forEach((n) => n.remove());
  t.content.querySelectorAll("*").forEach((n) => [...n.attributes].forEach((a) => { if (a.name !== "class") n.removeAttribute(a.name); }));
  return t.innerHTML;
}
const texteDe = (v) => (v && typeof v === "object" ? v.texte ?? "" : v ?? "");

function dateLongue(iso) {
  const [a, m, j] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j)).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
function decaler(iso, n) {
  const [a, m, j] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, j + n)).toISOString().slice(0, 10);
}

function blocAntienne(html) { return el("div", "antienne", "<b>Antienne</b>" + propre(html)); }

function rendreMesse(contenu, zone) {
  const messes = contenu.messes || [];
  for (const messe of messes) {
    if (messes.length > 1) zone.appendChild(el("h3", "", propre(messe.nom)));
    let lettrine = true;
    for (const l of messe.lectures || []) {
      const b = el("section", "bloc");
      b.appendChild(el("div", "etiquette", LECTURES[l.type] || "Lecture"));
      if (l.intro_lue) b.appendChild(el("p", "intro", propre(l.intro_lue)));
      if (l.titre) b.appendChild(el("h2", "", propre(l.titre)));
      if (l.ref) b.appendChild(el("p", "ref", propre(l.ref)));
      if (l.refrain_psalmique) b.appendChild(el("div", "antienne", "<b>Refrain</b>" + propre(l.refrain_psalmique)));
      if (l.verset_evangile) b.appendChild(el("div", "antienne", "<b>Acclamation</b>" + propre(l.verset_evangile)));
      const avecLettrine = lettrine && l.type !== "psaume";
      b.appendChild(el("div", "corps" + (avecLettrine ? " lettrine" : ""), propre(l.contenu)));
      if (avecLettrine) lettrine = false;
      zone.appendChild(b);
    }
  }
}

function rendreOffice(office, zone) {
  const fait = new Set();
  const bloc = (titre, ref, html, antienne) => {
    const b = el("section", "bloc");
    b.appendChild(el("div", "etiquette", titre));
    if (ref) b.appendChild(el("p", "ref", propre(ref)));
    if (antienne) b.appendChild(blocAntienne(antienne));
    b.appendChild(el("div", "corps", propre(html)));
    if (antienne) b.appendChild(blocAntienne(antienne)); // l'antienne est reprise après le psaume
    zone.appendChild(b);
  };
  for (const [cle, v] of Object.entries(office)) {
    if (fait.has(cle) || !v) continue;
    if (cle === "psaume_invitatoire") { bloc("Invitatoire", "Psaume " + (v.reference || ""), texteDe(v), office.antienne_invitatoire); continue; }
    let m = /^psaume_(\\d+)$/.exec(cle);
    if (m) {
      const ref = String(v.reference || "");
      const psaume = /^\\d/.test(ref);
      bloc(psaume || !ref ? "Psaume" : "Cantique", psaume ? "Psaume " + ref : ref, texteDe(v), office["antienne_" + m[1]]);
      continue;
    }
    m = /^cantique_(.+)$/.exec(cle);
    if (m) { bloc(v.titre || "Cantique", v.reference, texteDe(v), office["antienne_" + m[1]]); continue; }
    if (cle.startsWith("antienne_")) continue; // affichées avec leur psaume ou leur cantique
    if (cle === "hymne" && typeof v === "object") { bloc("Hymne", v.titre, v.texte); continue; }
    const titre = PARTIES[cle] || (typeof v === "object" && v.titre) || cle.replace(/_/g, " ");
    bloc(titre, typeof v === "object" ? v.reference : "", texteDe(v));
  }
}

function rendre() {
  const zone = $("texte");
  zone.innerHTML = "";
  document.querySelectorAll("#onglets button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.office === etat.office)));
  const r = donnees.ressources[etat.office];
  if (!r || !r.texte) {
    const raison = donnees.statutTextes === "licence_requise"
      ? "Ce serveur demande une clé d'API pour les textes."
      : donnees.statutTextes === "depot_absent"
        ? "Les textes de cette zone ne sont pas chargés sur ce serveur."
        : "Pas de texte pour ce jour dans cette zone.";
    zone.appendChild(el("p", "message", raison));
    return;
  }
  if (etat.office === "messes") rendreMesse(r.texte, zone);
  else rendreOffice(r.texte[etat.office] || {}, zone);
}

function majAdresse() {
  history.replaceState(null, "", "/?date=" + etat.date + "&zone=" + etat.zone + "&office=" + etat.office);
}

async function charger() {
  $("date").value = etat.date;
  $("zone").value = etat.zone;
  majAdresse();
  $("texte").innerHTML = '<p class="chargement">Chargement…</p>';
  const res = await fetch("/v1/jour/" + etat.date + "?zone=" + etat.zone);
  const j = await res.json();
  if (!res.ok) { $("nom").textContent = j.message || "Erreur"; $("texte").innerHTML = ""; return; }
  donnees = j;
  const c = COULEURS[j.jour.couleurs[0]] || COULEURS.violet;
  document.documentElement.dataset.liturgie = c[0];
  $("dateLongue").textContent = dateLongue(j.date) + " · " + ZONES[j.zone];
  $("nom").textContent = j.jour.nom;
  const meta = $("meta");
  meta.innerHTML = "";
  meta.appendChild(el("span", "pastille")).style.background = c[2];
  meta.appendChild(el("span", "", c[1]));
  meta.appendChild(el("span", "", "· Année " + j.jour.anneeDominicale));
  for (const o of j.jour.options) meta.appendChild(el("span", "puce", "Au choix : " + o.nom));
  const onglets = $("onglets");
  onglets.innerHTML = "";
  for (const o of Object.keys(OFFICES)) {
    if (!j.ressources[o]) continue;
    const b = el("button", "", OFFICES[o]);
    b.type = "button"; b.dataset.office = o; b.setAttribute("role", "tab");
    b.addEventListener("click", () => { etat.office = o; majAdresse(); rendre(); });
    onglets.appendChild(b);
  }
  $("mention").textContent = j.mention || "";
  rendre();
}

$("precedent").addEventListener("click", () => { etat.date = decaler(etat.date, -1); charger(); });
$("suivant").addEventListener("click", () => { etat.date = decaler(etat.date, 1); charger(); });
$("aujourdhui").addEventListener("click", () => { etat.date = new Date().toISOString().slice(0, 10); charger(); });
$("date").addEventListener("change", (e) => { if (e.target.value) { etat.date = e.target.value; charger(); } });
$("zone").addEventListener("change", (e) => { etat.zone = e.target.value; charger(); });
document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
  if (e.key === "ArrowLeft") $("precedent").click();
  if (e.key === "ArrowRight") $("suivant").click();
});
charger();
`;

export function pageLecteur(): string {
  const zones = ["romain", "france", "afrique", "belgique", "canada", "luxembourg", "monaco", "suisse"];
  const noms: Record<string, string> = { romain: "Romain", france: "France", afrique: "Afrique", belgique: "Belgique", canada: "Canada", luxembourg: "Luxembourg", monaco: "Monaco", suisse: "Suisse" };
  const corps = `
<main class="lecteur">
  <div class="commandes">
    <button class="rond" id="precedent" aria-label="Jour précédent">${icone(I.gauche, 20)}</button>
    <input class="champ" type="date" id="date" aria-label="Date">
    <button class="rond" id="suivant" aria-label="Jour suivant">${icone(I.droite, 20)}</button>
    <button class="pilule" id="aujourdhui">Aujourd'hui</button>
    <span class="espace"></span>
    <select class="champ" id="zone" aria-label="Zone">${zones.map((z) => `<option value="${z}">${noms[z]}</option>`).join("")}</select>
  </div>
  <article class="jour">
    <div class="bande"></div>
    <div class="entete">
      <div class="date" id="dateLongue"></div>
      <h1 id="nom"></h1>
      <div class="meta" id="meta"></div>
    </div>
    <div class="onglets" id="onglets" role="tablist" aria-label="Messe et offices"></div>
    <div class="texte-jour" id="texte"></div>
    <p class="mention" id="mention"></p>
  </article>
</main>`;
  return cadre("Lire le jour", "lire", corps, CSS_LECTEUR, SCRIPT_LECTEUR);
}

// ---------------------------------------------------------------------------
// Documentation : une page par sujet

const CSS_DOC = `
  .doc{display:grid;grid-template-columns:240px minmax(0,1fr);max-width:1160px;margin:0 auto}
  .doc nav{position:sticky;top:64px;align-self:start;padding:28px 16px;display:flex;flex-direction:column;gap:2px}
  .doc nav a{min-height:40px;display:flex;align-items:center;padding:0 12px;border-radius:10px;color:var(--secondaire);text-decoration:none;font-weight:600}
  .doc nav a[aria-current="page"]{background:var(--liturgie-pale);color:var(--liturgie)}
  .doc nav a:hover{color:var(--encre)}
  .doc main{padding:36px 40px 80px;max-width:780px}
  h1{font:600 40px/1.1 "Cormorant Garamond",serif;margin:0 0 10px}
  h2{font:600 26px/1.2 "Cormorant Garamond",serif;margin:34px 0 8px}
  .chapeau{font:400 18px/1.6 Literata,Georgia,serif;color:#3D372F;margin:0 0 8px}
  table{width:100%;border-collapse:collapse;margin:10px 0;font-size:14px}
  th{text-align:left;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--secondaire);border-bottom:1px solid var(--filet);padding:8px 6px}
  td{border-bottom:1px solid var(--filet);padding:9px 6px;vertical-align:top}
  pre{background:var(--nuit);color:#EDE6D8;padding:16px 18px;border-radius:14px;overflow:auto;font:13px/1.55 ui-monospace,Consolas,monospace}
  .route{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0 2px}
  .methode{font:700 11px Manrope;letter-spacing:.08em;background:var(--encre);color:var(--papier);padding:4px 8px;border-radius:6px}
  .note{background:var(--liturgie-pale);border-radius:14px;padding:12px 16px;margin:14px 0}
  .essai{display:inline-flex;align-items:center;gap:6px;font-weight:700;text-decoration:none}
  @media (max-width:860px){.doc{grid-template-columns:1fr}.doc nav{position:static;flex-direction:row;flex-wrap:wrap;padding:12px}.doc main{padding:20px 18px 60px}}
`;

const SUJETS: { chemin: string; titre: string; contenu: () => string }[] = [
  {
    chemin: "",
    titre: "Démarrer",
    contenu: () => `
<h1>Documentation de l'API</h1>
<p class="chapeau">L'API calcule le jour liturgique et sert, pour chaque jour de chaque année, la messe et la Liturgie des Heures. Les textes ne portent aucune date : le moteur retrouve chaque jour celui qui convient.</p>
<h2>Le premier appel</h2>
<pre>GET /v1/jour/2026-12-13?zone=france</pre>
<p>La réponse donne la célébration (nom, rang, couleur, temps, année A/B/C), puis pour la messe et chacun des huit offices le texte du jour et les autres textes possibles (mémoires au choix).</p>
<p><a class="essai" href="${BASE}/?date=2026-12-13&zone=france">Voir ce jour dans le lecteur ${icone(I.droite, 16)}</a></p>
<h2>Zones</h2>
<p>Chaque requête choisit sa zone avec <code>?zone=</code>. Le calendrier (Épiphanie, Ascension, Saint-Sacrement, fêtes propres) suit la zone.</p>
<table><thead><tr><th>Zone</th><th>Épiphanie</th><th>Ascension</th><th>Saint-Sacrement</th></tr></thead><tbody>
<tr><td><code>romain</code> (défaut)</td><td>dimanche</td><td>jeudi</td><td>dimanche</td></tr>
<tr><td><code>france</code>, <code>belgique</code>, <code>luxembourg</code></td><td>dimanche</td><td>jeudi</td><td>dimanche</td></tr>
<tr><td><code>afrique</code>, <code>canada</code></td><td>dimanche</td><td>dimanche</td><td>dimanche</td></tr>
<tr><td><code>monaco</code>, <code>suisse</code></td><td>dimanche</td><td>jeudi</td><td>jeudi</td></tr>
</tbody></table>`,
  },
  {
    chemin: "jour",
    titre: "Le jour complet",
    contenu: () => `
<h1>Le jour complet</h1>
<div class="route"><span class="methode">GET</span><code>/v1/jour/{date}</code></div>
<p>Célébration du jour et textes de la messe et des offices.</p>
<table><thead><tr><th>Paramètre</th><th>Valeur</th></tr></thead><tbody>
<tr><td><code>zone</code></td><td>romain (défaut), france, afrique, belgique, canada, luxembourg, monaco, suisse</td></tr>
<tr><td><code>ressources</code></td><td>messes, lectures, laudes, tierce, sexte, none, vepres, complies (défaut : toutes)</td></tr>
<tr><td><code>textes</code></td><td><code>0</code> pour ne recevoir que les clés, sans les textes</td></tr>
</tbody></table>
<h2>Réponse</h2>
<pre>{
  "date": "2026-12-10",
  "zone": "romain",
  "jour": {
    "nom": "Jeudi de la 2e semaine de l'Avent",
    "rang": "weekday",
    "couleurs": ["violet"],
    "anneeDominicale": "B",
    "options": [{ "celebration": "our_lady_of_loreto", "nom": "Notre-Dame de Lorette" }]
  },
  "ressources": {
    "messes": {
      "cle": "avent-semaine-2-jeudi",
      "autres": [{ "nom": "Notre-Dame de Lorette", "cle": "avent-semaine-2-jeudi" }],
      "texte": { "messes": [ … ] }
    },
    "laudes": { … }
  }
}</pre>
<p>Le samedi soir et la veille d'une solennité, <code>vepres</code> et <code>complies</code> sont celles du lendemain (premières vêpres).</p>`,
  },
  {
    chemin: "textes",
    titre: "Un texte par sa clé",
    contenu: () => `
<h1>Un texte par sa clé</h1>
<div class="route"><span class="methode">GET</span><code>/v1/textes/{ressource}/{clé}?zone=romain</code></div>
<p>Renvoie le texte rangé sous une clé, tel qu'il est stocké. Une mémoire peut n'avoir que ses parties propres (<code>superposition: true</code>) : elles se posent sur la férie du jour.</p>
<pre>GET /v1/textes/messes/saint-joseph?zone=france</pre>`,
  },
  {
    chemin: "cles",
    titre: "Clés des textes",
    contenu: () => `
<h1>Clés des textes</h1>
<p class="chapeau">Chaque texte est rangé sous une clé qui décrit sa place dans l'année liturgique, jamais sous une date.</p>
<table><thead><tr><th>Clé</th><th>Signification</th></tr></thead><tbody>
<tr><td><code>avent-semaine-2-jeudi</code></td><td>Jeudi de la 2e semaine de l'Avent</td></tr>
<tr><td><code>avent-17-decembre</code></td><td>Féries du 17 au 24 décembre, par date du mois</td></tr>
<tr><td><code>avent-dimanche-3-B</code></td><td>3e dimanche de l'Avent, année B</td></tr>
<tr><td><code>noel-30-decembre</code>, <code>apres-epiphanie-mardi</code></td><td>Temps de Noël</td></tr>
<tr><td><code>to-dimanche-07-B</code></td><td>7e dimanche du temps ordinaire, année B</td></tr>
<tr><td><code>to-semaine-07-mardi-I</code></td><td>Mardi de la 7e semaine, année impaire</td></tr>
<tr><td><code>careme-semaine-2-mardi</code></td><td>Mardi de la 2e semaine de Carême</td></tr>
<tr><td><code>paques-dimanche-3-C</code></td><td>3e dimanche de Pâques, année C</td></tr>
<tr><td><code>saint-joseph</code></td><td>Sanctoral : identifiant stable du saint</td></tr>
<tr><td><code>veille-avent-dimanche-3-B</code></td><td>Premières vêpres et complies du dimanche</td></tr>
</tbody></table>
<p>Règle : la célébration retenue par le calendrier donne la clé ; si elle n'a pas de texte propre, la férie est servie. Une solennité l'emporte sur la férie.</p>`,
  },
  {
    chemin: "calendrier",
    titre: "Calendrier seul",
    contenu: () => `
<h1>Calendrier seul</h1>
<p>Routes du moteur, sans texte.</p>
<table><thead><tr><th>Route</th><th>Renvoie</th></tr></thead><tbody>
<tr><td><code>/v1/zones</code></td><td>Zones, calendrier de chacune, textes chargés ou non</td></tr>
<tr><td><code>/v1/calendrier/jour/{date}?calendrier=fr</code></td><td>Jour liturgique calculé</td></tr>
<tr><td><code>/v1/calendrier/periode?du=&amp;au=</code></td><td>Jours d'une période (366 au plus)</td></tr>
<tr><td><code>/v1/calendrier/annee/{année}</code></td><td>Année civile complète</td></tr>
<tr><td><code>/v1/calendrier/dates-mobiles/{année}</code></td><td>Dates mobiles</td></tr>
<tr><td><code>/v1/etat</code></td><td>État du service</td></tr>
<tr><td><code>/v1/recherche?q=</code></td><td>Recherche globale : saints, papes, prières, citations, livres de la Bible, documents</td></tr>
</tbody></table>`,
  },
  {
    chemin: "acces",
    titre: "Accès et droits",
    contenu: () => `
<h1>Accès et droits</h1>
<p><b>Sur ton ordinateur</b>, sans variable <code>LUXLECTIO_OWNER_KEYS</code>, tout est ouvert : aucune clé à saisir.</p>
<p><b>En ligne</b>, on démarre le serveur avec <code>LUXLECTIO_OWNER_KEYS</code> : seules les applications Lux Lectio, qui envoient l'en-tête <code>x-api-key</code>, reçoivent les textes. Le calendrier reste public.</p>
<div class="note">Textes liturgiques © AELF, Paris. Reproduits avec autorisation.</div>
<h2>Erreurs</h2>
<table><thead><tr><th>Code</th><th>Cas</th></tr></thead><tbody>
<tr><td><code>400</code></td><td>Date mal écrite (AAAA-MM-JJ), zone ou ressource inconnue</td></tr>
<tr><td><code>401</code></td><td>Texte demandé sans clé valable (serveur en ligne)</td></tr>
<tr><td><code>404</code></td><td>Aucun texte sous cette clé</td></tr>
</tbody></table>`,
  },
];

export const CHEMINS_DOCUMENTATION = SUJETS.map((s) => s.chemin);

export function pageDocumentation(chemin = ""): string | null {
  const sujet = SUJETS.find((s) => s.chemin === chemin);
  if (!sujet) return null;
  const nav = SUJETS.map(
    (s) => `<a href="${BASE}/documentation${s.chemin ? "/" + s.chemin : ""}" ${s.chemin === chemin ? 'aria-current="page"' : ""}>${s.titre}</a>`,
  ).join("");
  return cadre(sujet.titre, "doc", `<div class="doc"><nav aria-label="Documentation">${nav}</nav><main>${sujet.contenu()}</main></div>`, CSS_DOC);
}
