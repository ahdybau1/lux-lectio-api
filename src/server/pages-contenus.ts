/**
 * Pages de lecture des contenus : Bible, saints, magistère (et papes), prières.
 * Chaque page appelle l'API ; aucun texte n'est écrit en dur dans la page.
 *
 * Copyright (c) 2026 Ahoufack Dylanne Baudouin. Tous droits réservés.
 */

import { cadre } from "./pages.js";

/** Outils communs aux pages (texte échappé, paragraphes). */
const OUTILS = `
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const paragraphes = (t) => String(t ?? "").split(/\\n{2,}/).map((p) => "<p>" + esc(p).replace(/\\n/g, "<br>") + "</p>").join("");
async function api(chemin) {
  const r = await fetch(chemin);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || "Erreur " + r.status);
  return j;
}
function message(zone, texte) { zone.innerHTML = '<p class="vide">' + esc(texte) + "</p>"; }
const params = new URLSearchParams(location.search);
function adresse(obj) {
  const p = new URLSearchParams(location.search);
  for (const [k, v] of Object.entries(obj)) v === null ? p.delete(k) : p.set(k, v);
  history.replaceState(null, "", location.pathname + "?" + p.toString());
}
`;

// ---------------------------------------------------------------------------
// Bible

export function pageBible(): string {
  const corps = `
<main class="page">
  <h1>Bible</h1>
  <p class="sous-titre">Traduction liturgique officielle (AELF)</p>
  <div class="grille">
    <aside class="panneau liste" id="livres"><p class="vide">Chargement…</p></aside>
    <section>
      <div class="outils" id="chapitres"></div>
      <article class="lecture" id="texte"><p class="vide">Choisissez un livre.</p></article>
    </section>
  </div>
</main>`;
  const script = `${OUTILS}
let index = null;
let etat = { livre: params.get("livre") || "Jn", chapitre: params.get("chapitre") || "1" };

function afficherLivres() {
  const zone = $("livres");
  zone.innerHTML = "";
  for (const t of ["ancien", "nouveau"]) {
    zone.insertAdjacentHTML("beforeend", "<h2>" + (t === "ancien" ? "Ancien Testament" : "Nouveau Testament") + "</h2>");
    for (const l of index.livres.filter((x) => x.testament === t)) {
      const b = document.createElement("button");
      b.innerHTML = esc(l.nom) + "<small>" + l.chapitres.length + "</small>";
      if (l.id === etat.livre) b.setAttribute("aria-current", "true");
      b.addEventListener("click", () => { etat = { livre: l.id, chapitre: l.chapitres[0] }; charger(); });
      zone.appendChild(b);
    }
  }
}

async function charger() {
  adresse(etat);
  afficherLivres();
  const livre = index.livres.find((l) => l.id === etat.livre) || index.livres[0];
  const outils = $("chapitres");
  outils.innerHTML = '<button id="prec" aria-label="Chapitre précédent">‹</button><select id="choix" aria-label="Chapitre"></select><button id="suiv" aria-label="Chapitre suivant">›</button>';
  for (const c of livre.chapitres) $("choix").insertAdjacentHTML("beforeend", '<option value="' + esc(c) + '">Chapitre ' + esc(c) + "</option>");
  $("choix").value = etat.chapitre;
  const i = livre.chapitres.indexOf(etat.chapitre);
  $("prec").disabled = i <= 0; $("suiv").disabled = i >= livre.chapitres.length - 1;
  $("choix").addEventListener("change", (e) => { etat.chapitre = e.target.value; charger(); });
  $("prec").addEventListener("click", () => { etat.chapitre = livre.chapitres[i - 1]; charger(); });
  $("suiv").addEventListener("click", () => { etat.chapitre = livre.chapitres[i + 1]; charger(); });
  const zone = $("texte");
  try {
    const ch = await api("/v1/bible/" + encodeURIComponent(etat.livre) + "/" + encodeURIComponent(etat.chapitre));
    zone.innerHTML = "<h2>" + esc(ch.nomLivre) + " " + esc(ch.chapitre) + "</h2>" + '<p class="meta">' + esc(ch.mention) + "</p>" +
      ch.versets.map((v) => "<p><sup>" + esc(v.n) + "</sup>" + esc(v.texte) + "</p>").join("");
    window.scrollTo({ top: 0 });
  } catch (e) { message(zone, e.message); }
}

api("/v1/bible").then((j) => { index = j; charger(); }).catch((e) => message($("livres"), e.message));
`;
  return cadre("Bible", "bible", corps, "", script);
}

// ---------------------------------------------------------------------------
// Saints

export function pageSaints(): string {
  const corps = `
<main class="page">
  <h1>Saints</h1>
  <p class="sous-titre">Le calendrier liturgique du jour, puis les autres saints fêtés à cette date.</p>
  <div class="outils">
    <input type="date" id="date" aria-label="Date">
    <select id="zone" aria-label="Zone"><option value="romain">Romain</option><option value="france">France</option><option value="afrique">Afrique</option><option value="belgique">Belgique</option><option value="canada">Canada</option><option value="luxembourg">Luxembourg</option><option value="monaco">Monaco</option><option value="suisse">Suisse</option></select>
    <input type="search" id="recherche" placeholder="Rechercher un saint" aria-label="Rechercher un saint" style="flex:1;min-width:200px">
  </div>
  <article class="lecture" id="texte"><p class="vide">Chargement…</p></article>
</main>`;
  const script = `${OUTILS}
const RANGS = { solemnity: "Solennité", feast: "Fête", obligatory_memorial: "Mémoire obligatoire", optional_memorial: "Mémoire facultative", commemoration: "Commémoraison" };
$("date").value = params.get("date") || new Date().toISOString().slice(0, 10);
$("zone").value = params.get("zone") || "romain";

function fiche(s) {
  const dates = [s.naissance, s.mort].some(Boolean) ? " (" + (s.naissance || "?") + " – " + (s.mort || "?") + ")" : "";
  const lien = s.liens && (s.liens.wikipediaFr || s.liens.wikidata);
  return '<div class="carte-saint"><b>' + esc(s.nom) + "</b>" + esc(dates) +
    (s.description ? "<br>" + esc(s.description) : "") +
    (lien ? '<br><a href="' + esc(lien) + '" target="_blank" rel="noopener">En savoir plus</a>' : "") + "</div>";
}

async function jour() {
  adresse({ date: $("date").value, zone: $("zone").value });
  const zone = $("texte");
  try {
    const j = await api("/v1/saints/jour/" + $("date").value + "?zone=" + $("zone").value);
    const d = new Date($("date").value + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    let h = "<h2>" + esc(d) + "</h2>";
    h += "<h3>Au calendrier liturgique</h3>";
    h += j.liturgie.length ? j.liturgie.map((x) => '<div class="carte-saint"><b>' + esc(x.nom) + "</b><br>" + esc(RANGS[x.rang] || x.rang) + (x.empeche ? " · pas célébrée cette année (le jour liturgique l’emporte)" : "") + "</div>").join("") : '<p class="vide">Pas de saint au calendrier ce jour-là (férie).</p>';
    h += "<h3>Autres saints fêtés ce jour</h3>";
    h += j.autres.length ? j.autres.map(fiche).join("") : '<p class="vide">Aucun.</p>';
    if (j.sourceAutres) h += '<p class="meta">Autres saints : ' + esc(j.sourceAutres) + "</p>";
    zone.innerHTML = h;
  } catch (e) { message(zone, e.message); }
}

let attente;
$("recherche").addEventListener("input", (e) => {
  clearTimeout(attente);
  const q = e.target.value.trim();
  if (!q) return jour();
  attente = setTimeout(async () => {
    try {
      const j = await api("/v1/saints?q=" + encodeURIComponent(q));
      $("texte").innerHTML = "<h2>" + j.nombre + " résultat(s)</h2>" + j.saints.map(fiche).join("");
    } catch (err) { message($("texte"), err.message); }
  }, 250);
});
$("date").addEventListener("change", jour);
$("zone").addEventListener("change", jour);
jour();
`;
  return cadre("Saints", "saints", corps, "", script);
}

// ---------------------------------------------------------------------------
// Magistère : Catéchisme, Compendium, Code de droit canonique, Vatican II, papes

export function pageMagistere(): string {
  const corps = `
<main class="page">
  <h1>Magistère</h1>
  <p class="sous-titre">Catéchisme, Compendium, Code de droit canonique, Concile Vatican II et documents des papes.</p>
  <div class="onglets-page" id="onglets" role="tablist">
    <button data-o="catechisme">Catéchisme</button>
    <button data-o="compendium">Compendium</button>
    <button data-o="droit-canonique">Droit canonique</button>
    <button data-o="vatican-ii">Vatican II</button>
    <button data-o="papes">Les papes</button>
  </div>
  <div class="grille">
    <aside class="panneau liste" id="sommaire"><p class="vide">Chargement…</p></aside>
    <section>
      <div class="outils" id="outils"></div>
      <article class="lecture" id="texte"><p class="vide">Choisissez une partie dans le sommaire.</p></article>
    </section>
  </div>
</main>`;
  const script = `${OUTILS}
let onglet = params.get("o") || "catechisme";
const NUMEROTES = { catechisme: "§", compendium: "Question", "droit-canonique": "Canon" };

function rendreElements(elements, prefixe) {
  return elements.map((e) => e.type === "titre"
    ? "<h3>" + esc(e.texte) + "</h3>"
    : (e.numero ? '<p><span class="num">' + esc(prefixe) + " " + esc(e.numero) + "</span></p>" : "") + paragraphes(e.texte)).join("");
}

function selection(bouton) {
  document.querySelectorAll("#sommaire button").forEach((b) => b.removeAttribute("aria-current"));
  if (bouton) bouton.setAttribute("aria-current", "true");
}

async function lirePlage(de, a) {
  adresse({ o: onglet, de, a, doc: null, pape: null });
  const zone = $("texte");
  try {
    const j = await api("/v1/magistere/" + onglet + "?de=" + de + "&a=" + a);
    zone.innerHTML = "<h2>" + esc(j.titre) + "</h2>" + '<p class="meta">' + esc(NUMEROTES[onglet]) + " " + j.de + " à " + j.a + "</p>" + rendreElements(j.elements, NUMEROTES[onglet]);
    window.scrollTo({ top: 0 });
  } catch (e) { message(zone, e.message); }
}

async function numerote() {
  const j = await api("/v1/magistere/" + onglet);
  const zone = $("sommaire");
  zone.innerHTML = "";
  const titres = j.sommaire.filter((s) => s.premier);
  titres.forEach((s, i) => {
    const suivant = titres[i + 1];
    const fin = suivant ? Number(suivant.premier) - 1 : Number(s.premier) + 40;
    const b = document.createElement("button");
    b.style.paddingLeft = 10 + (s.niveau - 1) * 10 + "px";
    b.innerHTML = esc(s.titre) + "<small>" + esc(s.premier) + "</small>";
    b.addEventListener("click", () => { selection(b); lirePlage(Number(s.premier), Math.max(Number(s.premier), fin)); });
    zone.appendChild(b);
  });
  $("outils").innerHTML = '<input type="number" min="1" id="numero" placeholder="' + esc(NUMEROTES[onglet]) + ' n°" aria-label="Aller au numéro"><button id="aller">Lire</button>';
  $("aller").addEventListener("click", () => { const n = Number($("numero").value); if (n) lirePlage(n, n + 9); });
  const de = Number(params.get("de")); const a = Number(params.get("a"));
  if (de && params.get("o") === onglet) lirePlage(de, a || de);
  else if (titres[0]) zone.querySelector("button").click();
}

async function lireDoc(chemin) {
  const zone = $("texte");
  try {
    const d = await api(chemin);
    zone.innerHTML = "<h2>" + esc(d.titre) + "</h2>" + '<p class="meta">' + esc([d.genre, d.auteur, d.date].filter(Boolean).join(" · ")) + "</p>" +
      d.elements.map((e) => e.type === "titre" ? "<h3>" + esc(e.texte) + "</h3>" : '<p>' + (e.numero ? '<span class="num">' + esc(e.numero) + ".</span>" : "") + esc(e.texte).replace(/\\n/g, "<br>") + "</p>").join("") +
      '<p class="meta">' + esc(d.droits) + "</p>";
    window.scrollTo({ top: 0 });
  } catch (e) { message(zone, e.message); }
}

async function vatican() {
  const j = await api("/v1/magistere/vatican-ii");
  const zone = $("sommaire");
  zone.innerHTML = "";
  $("outils").innerHTML = "";
  j.documents.forEach((d) => {
    const b = document.createElement("button");
    b.innerHTML = esc(d.titre) + "<small>" + esc(d.genre) + "</small>";
    b.addEventListener("click", () => { selection(b); adresse({ o: onglet, doc: d.id, de: null, a: null }); lireDoc("/v1/magistere/vatican-ii/" + d.id); });
    zone.appendChild(b);
    if (params.get("doc") === d.id) b.click();
  });
  if (!params.get("doc")) zone.querySelector("button")?.click();
}


async function papes() {
  const j = await api("/v1/papes");
  const zone = $("sommaire");
  zone.innerHTML = '<h2>' + j.nombre + " papes</h2>";
  $("outils").innerHTML = '<input type="search" id="filtre" placeholder="Rechercher un pape" aria-label="Rechercher un pape" style="flex:1">';
  const liste = [...j.papes].reverse();
  const afficher = (q) => {
    zone.querySelectorAll("button").forEach((b) => b.remove());
    for (const p of liste.filter((p) => !q || p.nom.toLowerCase().includes(q.toLowerCase()))) {
      const b = document.createElement("button");
      b.innerHTML = esc(p.numero + ". " + p.nom) + "<small>" + (p.documents ? p.documents + " doc." : "") + "</small>";
      b.addEventListener("click", () => { selection(b); adresse({ o: "papes", pape: p.id, doc: null }); pape(p.id); });
      zone.appendChild(b);
    }
  };
  $("filtre").addEventListener("input", (e) => afficher(e.target.value));
  afficher("");
  pape(params.get("pape") || liste[0].id);
}

async function pape(id) {
  const zone = $("texte");
  try {
    const p = await api("/v1/papes/" + id);
    const periode = [p.debut, p.fin].map((x) => x || "…").join(" – ");
    let h = "<h2>" + esc(p.nom) + "</h2>" + '<p class="meta">' + esc(p.numero) + "e pape · " + esc(periode) + (p.enCours ? " · pontificat en cours" : "") + "</p>";
    if (p.documents.length) {
      h += "<h3>Documents</h3>";
      h += p.documents.map((d) => '<p><a href="#" data-doc="' + esc(d.id) + '">' + esc(d.titre) + "</a><br><small>" + esc([d.genre, d.date].filter(Boolean).join(" · ")) + "</small></p>").join("");
    } else h += '<p class="vide">Pas de document collecté pour ce pape.</p>';
    zone.innerHTML = h;
    zone.querySelectorAll("a[data-doc]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); adresse({ doc: a.dataset.doc }); lireDoc("/v1/papes/" + id + "/documents/" + a.dataset.doc); }));
    if (params.get("doc") && params.get("pape") === id) lireDoc("/v1/papes/" + id + "/documents/" + params.get("doc"));
  } catch (e) { message(zone, e.message); }
}

async function ouvrir(o) {
  onglet = o;
  document.querySelectorAll("#onglets button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.o === o)));
  $("texte").innerHTML = '<p class="vide">Chargement…</p>';
  try {
    if (NUMEROTES[o]) await numerote();
    else if (o === "vatican-ii") await vatican();
    else await papes();
  } catch (e) { message($("sommaire"), e.message); message($("texte"), e.message); }
}
document.querySelectorAll("#onglets button").forEach((b) => b.addEventListener("click", () => { history.replaceState(null, "", "/magistere?o=" + b.dataset.o); ouvrir(b.dataset.o); }));
ouvrir(onglet);
`;
  return cadre("Magistère", "magistere", corps, "", script);
}

// ---------------------------------------------------------------------------
// Prières

export function pagePrieres(): string {
  const corps = `
<main class="page">
  <h1>Prières</h1>
  <p class="sous-titre">Prières usuelles, en français et en latin.</p>
  <div class="grille">
    <aside class="panneau liste" id="liste"><p class="vide">Chargement…</p></aside>
    <article class="lecture" id="texte"><p class="vide">Choisissez une prière.</p></article>
  </div>
</main>`;
  const script = `${OUTILS}
async function priere(id) {
  adresse({ p: id });
  document.querySelectorAll("#liste button").forEach((b) => b.toggleAttribute("aria-current", b.dataset.id === id));
  const zone = $("texte");
  try {
    const p = await api("/v1/prieres/" + id);
    const bloc = (titre, lignes) => lignes ? "<div><h3>" + titre + "</h3>" + lignes.map((l) => "<p>" + esc(l).replace(/\\n/g, "<br>") + "</p>").join("") + "</div>" : "";
    zone.innerHTML = "<h2>" + esc(p.titre) + "</h2>" + (p.reference ? '<p class="meta">' + esc(p.reference) + "</p>" : "") +
      '<div class="deux-colonnes">' + bloc("Français", p.francais) + bloc("Latin", p.latin) + "</div>" +
      (p.aRelire ? '<p class="meta">Texte à relire avant publication.</p>' : "");
  } catch (e) { message(zone, e.message); }
}
api("/v1/prieres").then((j) => {
  const zone = $("liste");
  zone.innerHTML = "";
  for (const [cat, nom] of Object.entries(j.categories)) {
    const items = j.prieres.filter((p) => p.categorie === cat);
    if (!items.length) continue;
    zone.insertAdjacentHTML("beforeend", "<h2>" + esc(nom) + "</h2>");
    for (const p of items) {
      const b = document.createElement("button");
      b.textContent = p.titre; b.dataset.id = p.id;
      b.addEventListener("click", () => priere(p.id));
      zone.appendChild(b);
    }
  }
  priere(params.get("p") || j.prieres[0].id);
}).catch((e) => message($("liste"), e.message));
`;
  return cadre("Prières", "prieres", corps, "", script);
}
