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
function rendu(elements) {
  return (elements || []).map((e) => e.type === "titre"
    ? "<h3>" + esc(e.texte) + "</h3>"
    : "<p>" + (e.numero ? '<span class="num">' + esc(e.numero) + ".</span> " : "") + esc(e.texte).replace(/\\n/g, "<br>") + "</p>").join("");
}
function portrait(src, nom, classe) {
  return src ? '<img class="' + (classe || "portrait") + '" src="' + esc(src) + '" alt="' + esc(nom) + '" loading="lazy">' : "";
}
function credit(im) {
  if (!im) return "";
  return '<p class="credit">Image : ' + esc([im.auteur, im.licence].filter(Boolean).join(" · ") || "Wikimedia Commons") +
    (im.page ? ' — <a href="' + esc(im.page) + '" target="_blank" rel="noopener">source</a>' : "") + "</p>";
}
function biographie(b) {
  if (!b) return "";
  const deja = (b.elements || []).some((e) => e.type === "titre" && /^biographie$/i.test(e.texte));
  return (deja ? "" : "<h3>Biographie</h3>") + rendu(b.elements) +
    '<p class="credit">Texte : <a href="' + esc(b.url) + '" target="_blank" rel="noopener">Wikipédia</a> — ' + esc(b.licence) + "</p>";
}
function blocCitations(liste, max) {
  if (!liste || !liste.length) return "";
  return "<h3>Citations</h3>" + liste.slice(0, max || 30).map((c) =>
    '<figure class="citation"><blockquote>« ' + esc(c.texte).replace(/\\n/g, "<br>") + ' »</blockquote><figcaption>' + esc(c.reference) + "</figcaption></figure>").join("") +
    '<p class="credit">Citations : <a href="' + esc(liste[0].source) + '" target="_blank" rel="noopener">Wikiquote</a> — ' + esc(liste[0].licence) + "</p>";
}
function message(zone, texte) { zone.innerHTML = '<p class="vide">' + esc(texte) + "</p>"; }
const params = new URLSearchParams(location.search);
function adresse(obj) {
  const p = new URLSearchParams(location.search);
  for (const [k, v] of Object.entries(obj)) v === null ? p.delete(k) : p.set(k, v);
  history.replaceState(null, "", location.pathname + "?" + p.toString());
}
`;


const STYLES = `
.portrait { float: right; width: 220px; max-width: 40%; margin: 0 0 16px 24px; border-radius: 12px; border: 1px solid var(--bord, #E5DCCB); background: #fff; }
.vignette { width: 44px; height: 44px; object-fit: cover; border-radius: 50%; flex: none; border: 1px solid var(--bord, #E5DCCB); background: #fff; }
.carte-saint { display: flex; gap: 14px; align-items: flex-start; }
.carte-saint .corps { flex: 1; }
.credit { font-size: 12px; color: #6b655c; clear: both; }
.puces { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 16px; }
.puces button { border: 1px solid #E5DCCB; background: #FFFDF8; border-radius: 999px; padding: 4px 12px; font: inherit; font-size: 13px; cursor: pointer; }
.puces button[aria-pressed="true"] { background: #5A2D6B; color: #fff; border-color: #5A2D6B; }
.liste-docs p { margin: 0 0 12px; }
.pagination { display: flex; gap: 8px; align-items: center; margin: 16px 0; }
.ligne-pape { display: flex; gap: 10px; align-items: center; }
.ligne-pape .vignette { width: 32px; height: 32px; }
.citation { margin: 0 0 18px; padding: 14px 18px; border-left: 3px solid #9A7B2F; background: #FBF7EE; border-radius: 0 10px 10px 0; }
.citation blockquote { margin: 0; font-style: italic; font-size: 1.05em; }
.citation figcaption { margin-top: 6px; font-size: 12px; color: #6b655c; }
.citation-jour { margin-bottom: 18px; }
.aVerifier { display: inline-block; font-size: 12px; padding: 2px 8px; border-radius: 6px; background: #f3e9d2; color: #7a5b12; }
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
  <p class="sous-titre">Le calendrier liturgique du jour, puis les autres saints et bienheureux fêtés à cette date. Cliquez sur un nom pour sa biographie et ses écrits.</p>
  <div class="outils">
    <input type="date" id="date" aria-label="Date">
    <select id="zone" aria-label="Zone"><option value="romain">Romain</option><option value="france">France</option><option value="afrique">Afrique</option><option value="belgique">Belgique</option><option value="canada">Canada</option><option value="luxembourg">Luxembourg</option><option value="monaco">Monaco</option><option value="suisse">Suisse</option></select>
    <input type="search" id="recherche" placeholder="Rechercher un saint" aria-label="Rechercher un saint" style="flex:1;min-width:200px">
  </div>
  <div id="citation-jour" class="citation-jour"></div>
  <article class="lecture" id="texte"><p class="vide">Chargement…</p></article>
</main>`;
  const script = `${OUTILS}
async function citationDuJour() {
  try {
    const c = await api("/v1/citations/jour/" + $("date").value);
    $("citation-jour").innerHTML = '<figure class="citation"><blockquote>« ' + esc(c.texte) + ' »</blockquote><figcaption><b>' + esc(c.auteurNom) + "</b> — " + esc(c.reference) + "</figcaption></figure>";
  } catch { $("citation-jour").innerHTML = ""; }
}
const RANGS = { solemnity: "Solennité", feast: "Fête", obligatory_memorial: "Mémoire obligatoire", optional_memorial: "Mémoire facultative", commemoration: "Commémoraison" };
$("date").value = params.get("date") || new Date().toISOString().slice(0, 10);
$("zone").value = params.get("zone") || "romain";

function fiche(s) {
  const dates = [s.naissance, s.mort].some(Boolean) ? " (" + (s.naissance || "?") + " – " + (s.mort || "?") + ")" : "";
  return '<div class="carte-saint">' + portrait(s.portrait, s.nom, "vignette") + '<div class="corps"><a href="#" data-saint="' + esc(s.id) + '"><b>' + esc(s.nom) + "</b></a>" + esc(dates) +
    (s.statut === "bienheureux" ? " · bienheureux" : "") +
    (s.description ? "<br>" + esc(s.description) : "") + "</div></div>";
}
function brancher(zone) {
  zone.querySelectorAll("a[data-saint]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); saint(a.dataset.saint); }));
}
const JOURS_MOIS = (f) => { const [m, j] = f.split("-"); return new Date(2000, Number(m) - 1, Number(j)).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }); };

async function saint(id) {
  adresse({ saint: id, ecrit: null });
  const zone = $("texte");
  try {
    const s = await api("/v1/saints/" + encodeURIComponent(id));
    const dates = [s.naissance, s.mort].some(Boolean) ? (s.naissance || "?") + " – " + (s.mort || "?") : "";
    let h = '<p><a href="#" id="retour">‹ Retour</a></p>' + portrait(s.portrait, s.nom) + "<h2>" + esc(s.nom) + "</h2>" +
      '<p class="meta">' + esc([s.statut, dates, s.fetes.length ? "fêté le " + s.fetes.map(JOURS_MOIS).join(", ") : ""].filter(Boolean).join(" · ")) + "</p>" +
      (s.description ? "<p><i>" + esc(s.description) + "</i></p>" : "");
    h += s.biographie ? biographie(s.biographie) : '<p class="vide">Pas de biographie collectée pour ce saint.</p>';
    h += blocCitations(s.citations, 40);
    if (s.ecrits && s.ecrits.length) {
      h += "<h3>Écrits</h3>" + s.ecrits.map((o) => '<p><a href="#" data-ecrit="' + esc(o.id) + '">' + esc(o.titre) + "</a></p>").join("");
    }
    h += credit(s.image);
    zone.innerHTML = h;
    $("retour").addEventListener("click", (e) => { e.preventDefault(); adresse({ saint: null }); jour(); });
    zone.querySelectorAll("a[data-ecrit]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); ecrit(id, a.dataset.ecrit); }));
    window.scrollTo({ top: 0 });
  } catch (e) { message(zone, e.message); }
}

async function ecrit(id, oeuvre) {
  adresse({ saint: id, ecrit: oeuvre });
  const zone = $("texte");
  try {
    const d = await api("/v1/saints/" + encodeURIComponent(id) + "/ecrits/" + encodeURIComponent(oeuvre));
    zone.innerHTML = '<p><a href="#" id="retour">‹ ' + esc(d.auteur || "Retour") + "</a></p><h2>" + esc(d.titre) + "</h2>" + rendu(d.elements) +
      '<p class="credit">' + esc(d.droits) + ' — <a href="' + esc(d.url) + '" target="_blank" rel="noopener">' + esc(d.source) + "</a></p>";
    $("retour").addEventListener("click", (e) => { e.preventDefault(); saint(id); });
    window.scrollTo({ top: 0 });
  } catch (e) { message(zone, e.message); }
}

async function jour() {
  adresse({ date: $("date").value, zone: $("zone").value });
  citationDuJour();
  const zone = $("texte");
  try {
    const j = await api("/v1/saints/jour/" + $("date").value + "?zone=" + $("zone").value);
    const d = new Date($("date").value + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    let h = "<h2>" + esc(d) + "</h2>";
    h += "<h3>Au calendrier liturgique</h3>";
    h += j.liturgie.length ? j.liturgie.map((x) => '<div class="carte-saint"><div class="corps"><b>' + esc(x.nom) + "</b><br>" + esc(RANGS[x.rang] || x.rang) + (x.empeche ? " · pas célébrée cette année (le jour liturgique l’emporte)" : "") + "</div></div>").join("") : '<p class="vide">Pas de saint au calendrier ce jour-là (férie).</p>';
    h += "<h3>Autres saints fêtés ce jour</h3>";
    h += j.autres.length ? j.autres.map(fiche).join("") : '<p class="vide">Aucun.</p>';
    if (j.sourceAutres) h += '<p class="meta">Autres saints : ' + esc(j.sourceAutres) + "</p>";
    zone.innerHTML = h;
    brancher(zone);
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
      $("texte").innerHTML = "<h2>" + j.nombre + " résultat(s)</h2>" + j.saints.map(fiche).join("") + (j.nombre > j.saints.length ? '<p class="vide">Affinez la recherche pour voir les autres.</p>' : "");
      brancher($("texte"));
    } catch (err) { message($("texte"), err.message); }
  }, 250);
});
$("date").addEventListener("change", jour);
$("zone").addEventListener("change", jour);
if (params.get("ecrit") && params.get("saint")) ecrit(params.get("saint"), params.get("ecrit"));
else if (params.get("saint")) saint(params.get("saint"));
else jour();
`;
  return cadre("Saints", "saints", corps, STYLES, script);
}

// ---------------------------------------------------------------------------
// Magistère : Catéchisme, Compendium, Code de droit canonique, Vatican II, papes

export function pageMagistere(): string {
  const corps = `
<main class="page">
  <h1>Magistère</h1>
  <p class="sous-titre">Catéchisme, Compendium, Code de droit canonique, les 21 conciles, le Dicastère pour la Doctrine de la Foi et les papes.</p>
  <div class="onglets-page" id="onglets" role="tablist">
    <button data-o="catechisme">Catéchisme</button>
    <button data-o="compendium">Compendium</button>
    <button data-o="droit-canonique">Droit canonique</button>
    <button data-o="conciles">Les conciles</button>
    <button data-o="doctrine-foi">Doctrine de la Foi</button>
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
      '<p class="credit">' + esc(d.droits) + (d.url ? ' — <a href="' + esc(d.url) + '" target="_blank" rel="noopener">' + esc(d.source) + "</a>" : "") + "</p>";
    window.scrollTo({ top: 0 });
  } catch (e) { message(zone, e.message); }
}

async function conciles() {
  const j = await api("/v1/conciles");
  const zone = $("sommaire");
  zone.innerHTML = "<h2>" + j.nombre + " conciles œcuméniques</h2>";
  $("outils").innerHTML = "";
  for (const k of j.conciles) {
    const b = document.createElement("button");
    b.innerHTML = esc(k.numero + ". " + k.nom) + "<small>" + esc(k.dates) + "</small>";
    b.addEventListener("click", () => { selection(b); adresse({ o: "conciles", concile: k.id, doc: null }); concile(k.id); });
    zone.appendChild(b);
    if ((params.get("concile") || "vatican-ii") === k.id) { selection(b); }
  }
  concile(params.get("concile") || "vatican-ii");
}

async function concile(id) {
  const zone = $("texte");
  try {
    const k = await api("/v1/conciles/" + id);
    let h = "<h2>" + esc(k.nom) + "</h2>" + '<p class="meta">' + esc(k.numero) + "e concile œcuménique · " + esc(k.dates) + " · " + esc(k.lieu) + " · " + esc(k.papes) + "</p>";
    h += "<h3>Documents</h3>";
    h += k.documents.length
      ? '<div class="liste-docs">' + k.documents.map((d) => '<p><a href="#" data-doc="' + esc(d.id) + '">' + esc(d.titre) + "</a>" + (d.aVerifier ? ' <span class="aVerifier">à vérifier</span>' : "") + "<br><small>" + esc([d.genre, d.date, d.langue && d.langue !== "fr" ? "langue : " + d.langue : ""].filter(Boolean).join(" · ")) + "</small></p>").join("") + "</div>"
      : '<p class="vide">Aucun texte de ce concile n’a encore été collecté.</p>';
    if (k.histoire) h += "<h3>Histoire du concile</h3>" + rendu(k.histoire.elements) + '<p class="credit">Texte : <a href="' + esc(k.histoire.url) + '" target="_blank" rel="noopener">Wikipédia</a> — ' + esc(k.histoire.licence) + "</p>";
    zone.innerHTML = h;
    zone.querySelectorAll("a[data-doc]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); adresse({ doc: a.dataset.doc }); lireDoc("/v1/conciles/" + id + "/" + a.dataset.doc); }));
    if (params.get("doc") && params.get("concile") === id) lireDoc("/v1/conciles/" + id + "/" + params.get("doc"));
  } catch (e) { message(zone, e.message); }
}

async function doctrine() {
  const j = await api("/v1/magistere/doctrine-foi");
  const zone = $("sommaire");
  zone.innerHTML = "<h2>" + j.documents.length + " documents</h2>";
  $("outils").innerHTML = "";
  for (const d of j.documents) {
    const b = document.createElement("button");
    b.innerHTML = esc(d.titre) + "<small>" + esc(d.date || "") + "</small>";
    b.addEventListener("click", () => { selection(b); adresse({ o: "doctrine-foi", doc: d.id }); lireDoc("/v1/magistere/doctrine-foi/" + d.id); });
    zone.appendChild(b);
    if (params.get("doc") === d.id) b.click();
  }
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
      b.innerHTML = '<span class="ligne-pape">' + portrait(p.portrait, p.nom, "vignette") + esc(p.numero + ". " + p.nom) + "</span><small>" + (p.documents ? p.documents + " doc." : p.ecrits ? p.ecrits + " écrits" : "") + "</small>";
      b.addEventListener("click", () => { selection(b); adresse({ o: "papes", pape: p.id, doc: null }); pape(p.id); });
      zone.appendChild(b);
    }
  };
  $("filtre").addEventListener("input", (e) => afficher(e.target.value));
  afficher("");
  pape(params.get("pape") || liste[0].id);
}

let filtrePape = { genre: null, q: "", page: 1 };
async function pape(id, garder) {
  if (!garder) filtrePape = { genre: null, q: "", page: 1 };
  const zone = $("texte");
  try {
    const qs = new URLSearchParams({ page: filtrePape.page });
    if (filtrePape.genre) qs.set("genre", filtrePape.genre);
    if (filtrePape.q) qs.set("q", filtrePape.q);
    const p = await api("/v1/papes/" + id + "?" + qs);
    const periode = [p.debut, p.fin].map((x) => x || "…").join(" – ");
    let h = portrait(p.portrait, p.nom) + "<h2>" + esc(p.nom) + "</h2>" + '<p class="meta">' + esc(p.numero) + "e pape · " + esc(periode) + (p.enCours ? " · pontificat en cours" : "") + "</p>" +
      (p.description ? "<p><i>" + esc(p.description) + "</i></p>" : "");
    h += '<div class="puces" id="sections"><button data-v="bio" aria-pressed="' + (filtrePape.vue === "bio") + '">Biographie</button>' +
      (p.totalDocuments ? '<button data-v="docs" aria-pressed="' + (filtrePape.vue !== "bio" && filtrePape.vue !== "ecrits") + '">Documents (' + p.totalDocuments + ")</button>" : "") +
      (p.ecrits.length ? '<button data-v="ecrits" aria-pressed="' + (filtrePape.vue === "ecrits") + '">Écrits (' + p.ecrits.length + ")</button>" : "") +
      (p.citations && p.citations.length ? '<button data-v="citations" aria-pressed="' + (filtrePape.vue === "citations") + '">Citations (' + p.citations.length + ")</button>" : "") + "</div>";
    const vue = filtrePape.vue || (p.totalDocuments ? "docs" : p.ecrits.length ? "ecrits" : "bio");
    if (vue === "bio") {
      if (p.biographie) h += biographie(p.biographie);
      if (p.biographieVatican && p.biographieVatican.elements) h += "<h3>Biographie officielle (Saint-Siège)</h3>" + rendu(p.biographieVatican.elements);
      if (!p.biographie && !p.biographieVatican) h += '<p class="vide">Pas de biographie collectée.</p>';
      h += credit(p.image);
    } else if (vue === "citations") {
      h += blocCitations(p.citations, 200);
    } else if (vue === "ecrits") {
      h += '<div class="liste-docs">' + p.ecrits.map((o) => '<p><a href="#" data-ecrit="' + esc(o.id) + '">' + esc(o.titre) + "</a><br><small>Wikisource · " + esc(o.langue) + "</small></p>").join("") + "</div>";
    } else {
      h += '<div class="puces" id="genres"><button data-g="" aria-pressed="' + !filtrePape.genre + '">Tout</button>' +
        Object.entries(p.genres).sort((a, b) => b[1] - a[1]).map(([g, n]) => '<button data-g="' + esc(g) + '" aria-pressed="' + (filtrePape.genre === g) + '">' + esc(g) + " (" + n + ")</button>").join("") + "</div>";
      h += '<div class="outils"><input type="search" id="cherche-doc" placeholder="Chercher un titre" aria-label="Chercher un document" value="' + esc(filtrePape.q) + '" style="flex:1"></div>';
      h += '<div class="liste-docs">' + p.documents.map((d) => '<p><a href="#" data-doc="' + esc(d.id) + '">' + esc(d.titre) + "</a><br><small>" + esc([d.genre, d.date, d.langue && d.langue !== "fr" ? "langue : " + d.langue : ""].filter(Boolean).join(" · ")) + "</small></p>").join("") + "</div>";
      if (p.pages > 1) h += '<div class="pagination"><button id="pp" ' + (p.page <= 1 ? "disabled" : "") + '>‹</button> Page ' + p.page + " / " + p.pages + ' <button id="ps" ' + (p.page >= p.pages ? "disabled" : "") + ">›</button></div>";
    }
    zone.innerHTML = h;
    zone.querySelectorAll("#sections button").forEach((b) => b.addEventListener("click", () => { filtrePape.vue = b.dataset.v; pape(id, true); }));
    zone.querySelectorAll("#genres button").forEach((b) => b.addEventListener("click", () => { filtrePape.genre = b.dataset.g || null; filtrePape.page = 1; pape(id, true); }));
    const ch = $("cherche-doc");
    if (ch) { let t; ch.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { filtrePape.q = ch.value; filtrePape.page = 1; pape(id, true).then(() => { const c2 = $("cherche-doc"); c2.focus(); c2.setSelectionRange(c2.value.length, c2.value.length); }); }, 300); }); }
    if ($("pp")) $("pp").addEventListener("click", () => { filtrePape.page--; pape(id, true); });
    if ($("ps")) $("ps").addEventListener("click", () => { filtrePape.page++; pape(id, true); });
    zone.querySelectorAll("a[data-doc]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); adresse({ doc: a.dataset.doc }); lireDoc("/v1/papes/" + id + "/documents/" + a.dataset.doc); }));
    zone.querySelectorAll("a[data-ecrit]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); lireDoc("/v1/papes/" + id + "/ecrits/" + a.dataset.ecrit); }));
    if (!garder && params.get("doc") && params.get("pape") === id) lireDoc("/v1/papes/" + id + "/documents/" + params.get("doc"));
  } catch (e) { message(zone, e.message); }
}

async function ouvrir(o) {
  onglet = o;
  document.querySelectorAll("#onglets button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.o === o)));
  $("texte").innerHTML = '<p class="vide">Chargement…</p>';
  try {
    if (NUMEROTES[o]) await numerote();
    else if (o === "conciles" || o === "vatican-ii") await conciles();
    else if (o === "doctrine-foi") await doctrine();
    else await papes();
  } catch (e) { message($("sommaire"), e.message); message($("texte"), e.message); }
}
document.querySelectorAll("#onglets button").forEach((b) => b.addEventListener("click", () => { history.replaceState(null, "", "/magistere?o=" + b.dataset.o); ouvrir(b.dataset.o); }));
ouvrir(onglet);
`;
  return cadre("Magistère", "magistere", corps, STYLES, script);
}

// ---------------------------------------------------------------------------
// Prières

export function pagePrieres(): string {
  const corps = `
<main class="page">
  <h1>Prières</h1>
  <p class="sous-titre">Prières usuelles en français et en latin, prières du Compendium, des papes, litanies et hymnes.</p>
  <div class="outils"><input type="search" id="filtre" placeholder="Rechercher une prière" aria-label="Rechercher une prière" style="flex:1"></div>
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
    zone.innerHTML = "<h2>" + esc(p.titre) + "</h2>" + (p.reference && !p.url ? '<p class="meta">' + esc(p.reference) + "</p>" : "") +
      '<div class="deux-colonnes">' + bloc("Français", p.francais) + bloc("Latin", p.latin) + "</div>" +
      (p.aRelire ? '<p class="meta">Texte à relire avant publication.</p>' : "") +
      (p.url ? '<p class="credit">' + esc(p.reference || "") + ' — <a href="' + esc(p.url) + '" target="_blank" rel="noopener">source</a></p>' : "");
  } catch (e) { message(zone, e.message); }
}
let toutes = null;
function liste(q) {
  const zone = $("liste");
  zone.innerHTML = "";
  const n = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const items = toutes.prieres.filter((p) => !q || n(p.titre).includes(n(q)));
  for (const [cat, nom] of Object.entries(toutes.categories)) {
    const lot = items.filter((p) => p.categorie === cat);
    if (!lot.length) continue;
    const d = document.createElement("details");
    d.open = !!q || Object.keys(toutes.categories).indexOf(cat) < 6;
    d.innerHTML = "<summary><b>" + esc(nom) + "</b> <small>" + lot.length + "</small></summary>";
    for (const p of lot) {
      const b = document.createElement("button");
      b.textContent = p.titre; b.dataset.id = p.id;
      b.addEventListener("click", () => priere(p.id));
      d.appendChild(b);
    }
    zone.appendChild(d);
  }
  if (!items.length) message(zone, "Aucune prière trouvée.");
}
api("/v1/prieres").then((j) => {
  toutes = j;
  liste("");
  let t;
  $("filtre").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => liste(e.target.value.trim()), 200); });
  priere(params.get("p") || j.prieres[0].id);
}).catch((e) => message($("liste"), e.message));
`;
  return cadre("Prières", "prieres", corps, STYLES, script);
}
