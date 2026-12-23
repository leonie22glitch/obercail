// Obercail : porte, connexion par code, famille, agenda (accueil, semaine, mois, blocs).
import { ctx, esc, toast } from "./ctx.js";
import { iso, dayItems } from "./data.js";
import { renderAccueil } from "./accueil.js";
import { renderBloc } from "./bloc.js";
import { renderSemaine, renderMois } from "./agenda.js";
import { renderMenu, renderEpicerie } from "./menu.js";
import { renderRecette, quitterRecette } from "./recette.js";
import { renderEnfants, renderEnfant, renderDodo, rappelDodo } from "./enfants.js";
import { renderLancement, renderQuestionnaire, renderQqf } from "./lancement.js";
import { renderReglages } from "./reglages.js";
import { renderTemps, renderAnnee } from "./bilan.js";

const demo = new URLSearchParams(location.search).has("demo");
const { api, normalizeCode } = await (demo ? import("./fb-demo.js") : import("./fb.js"));
const $app = document.getElementById("app");
const state = {
  user: null, profile: null, family: null, mode: "connexion", erreur: "", info: "",
  blocs: [], unsub: null, unsubR: null, unsubV: null, repas: {}, vie: {}, recette: null, menuWk: null, menuDay: null, porteVue: false,
  date: iso(), view: "home", scrollTop: null, edit: null,
  semOff: 0, semSel: null, moisY: null, moisM: null, moisSel: null, rappels: {}
};
ctx.api = api; ctx.state = state; ctx.demo = demo;

/* ---------- Porte ---------- */
function showPorte() {
  const el = document.createElement("div");
  el.className = "porte";
  el.innerHTML = `<div class="maison"><img src="maison.jpg" alt=""><div class="interieur"></div><div class="battant"></div></div><div class="nom hand">Obercail</div>`;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add("fin"), 3300);
  setTimeout(() => el.remove(), 4000);
}

/* ---------- Connexion ---------- */
function renderAuth() {
  const insc = state.mode === "inscription";
  $app.innerHTML = `
  <main class="ecran">
    <h1 class="titre hand">Obercail</h1>
    <p class="sous">${insc ? "Crée ton compte avec ton code d'invitation." : "Content de te revoir."}</p>
    <div class="onglets">
      <button data-mode="connexion" class="${insc ? "" : "on"}">Me connecter</button>
      <button data-mode="inscription" class="${insc ? "on" : ""}">J'ai un code</button>
    </div>
    ${state.erreur ? `<div class="erreur" role="alert">${esc(state.erreur)}</div>` : ""}
    ${state.info ? `<div class="ok">${esc(state.info)}</div>` : ""}
    <form id="f" autocomplete="on" novalidate>
      ${insc ? `
      <label class="champ"><span>Code d'invitation</span>
        <input name="code" inputmode="text" autocapitalize="characters" autocomplete="off" placeholder="XXXX-XXXX-XXXX" required></label>
      <label class="champ"><span>Ton prénom</span>
        <input name="prenom" autocomplete="given-name" required></label>` : ""}
      <label class="champ"><span>Courriel</span>
        <input name="email" type="email" autocomplete="email" inputmode="email" required></label>
      <label class="champ"><span>Mot de passe</span>
        <input name="password" type="password" autocomplete="${insc ? "new-password" : "current-password"}" required></label>
      ${insc ? `<p class="aide">Au moins 6 caractères. Le code ne sert qu'une fois.</p>` : ""}
      <button class="bouton" type="submit">${insc ? "Créer mon compte" : "Me connecter"}</button>
    </form>
    ${insc ? "" : `<button class="lien" id="oubli" type="button">Mot de passe oublié ?</button>`}
    <p class="mention">Cette appli est privée et gratuite, réservée aux familles invitées. Elle garde le strict minimum : ton prénom, ton courriel et ce que tu y écris.</p>
  </main>`;
  $app.querySelectorAll("[data-mode]").forEach((b) => b.onclick = () => { state.mode = b.dataset.mode; state.erreur = ""; state.info = ""; renderAuth(); });
  const form = document.getElementById("f");
  form.onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(form));
    const btn = form.querySelector("button[type=submit]");
    state.erreur = ""; state.info = "";
    if (!v.email || !v.password) { state.erreur = "Remplis le courriel et le mot de passe."; return renderAuth(); }
    if (insc && (!v.code || !v.prenom?.trim())) { state.erreur = "Le code et le prénom sont nécessaires."; return renderAuth(); }
    btn.disabled = true; btn.textContent = "Un instant…";
    try {
      if (insc) await api.signUpWithCode(v); else await api.signIn(v);
    } catch (err) { state.erreur = err.message; renderAuth(); }
  };
  const codeInput = form.querySelector("[name=code]");
  if (codeInput) codeInput.addEventListener("input", () => { const p = codeInput.selectionStart; codeInput.value = normalizeCode(codeInput.value); });
  const oubli = document.getElementById("oubli");
  if (oubli) oubli.onclick = async () => {
    const email = form.querySelector("[name=email]").value;
    if (!email) { state.erreur = "Écris d'abord ton courriel, puis touche « Mot de passe oublié »."; return renderAuth(); }
    try { await api.resetPassword(email); state.erreur = ""; state.info = "Si ce courriel a un compte, un message vient d'être envoyé."; }
    catch (err) { state.erreur = err.message; }
    renderAuth();
  };
}

/* ---------- Affichage ---------- */
function render() {
  if (!state.user || !state.profile) return;
  if (state.view !== "recette") quitterRecette();
  if (state.view === "bloc") renderBloc($app);
  else if (state.view === "menu") renderMenu($app);
  else if (state.view === "epicerie") renderEpicerie($app);
  else if (state.view === "recette") renderRecette($app);
  else if (state.view === "lancement") renderLancement($app);
  else if (state.view === "quest") renderQuestionnaire($app);
  else if (state.view === "qqf") renderQqf($app);
  else if (state.view === "reglages") renderReglages($app);
  else if (state.view === "enfants") renderEnfants($app);
  else if (state.view === "enfant") renderEnfant($app);
  else if (state.view === "dodo") renderDodo($app);
  else if (state.view === "temps") renderTemps($app);
  else if (state.view === "annee") renderAnnee($app);
  else if (state.view === "semaine") renderSemaine($app);
  else if (state.view === "mois") renderMois($app);
  else renderAccueil($app);
}
ctx.render = render;

function watch() {
  if (state.unsub) { state.unsub(); state.unsub = null; }
  if (state.unsubR) { state.unsubR(); state.unsubR = null; }
  if (state.unsubV) { state.unsubV(); state.unsubV = null; }
  state.unsubV = api.watchVie(state.profile.familyId, (v) => {
    state.vie = v;
    // On ne redessine pas pendant une saisie ou un chronomètre en cours d'écriture.
    const ecrit = document.querySelector(".feuille") || /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || "");
    if (state.user && !ecrit && ["enfants", "enfant", "temps", "annee"].includes(state.view)) render();
  });
  state.unsubR = api.watchRepas(state.profile.familyId, (r) => {
    state.repas = r;
    if (state.user && !document.querySelector(".feuille") && ["menu", "epicerie"].includes(state.view)) render();
  });
  state.unsub = api.watchBlocs(state.profile.familyId, (b) => {
    state.blocs = b;
    // On ne redessine pas pendant qu'une feuille est ouverte ou qu'on glisse un bloc.
    if (state.user && !document.querySelector(".feuille") && !document.querySelector(".fantome") && state.view !== "bloc") render();
  });
}

// Rappels dans l'appli seulement (aucune notification quand l'appli est fermée : ça reste gratuit).
setInterval(() => {
  if (!state.user || !state.profile) return;
  const n = new Date(), d = iso(n), mn = n.getHours() * 60 + n.getMinutes();
  dayItems(state.blocs, d).forEach((x) => {
    const clef = x.b.id + d;
    if (state.profile.q?.rappels !== false && x.b.rappel && x.start != null && !x.done && mn >= x.start && mn <= x.start + 2 && !state.rappels[clef]) {
      state.rappels[clef] = 1; toast(`C'est l'heure : ${x.b.title}`);
    }
  });
  if (state.profile.q?.rappels !== false) rappelDodo(state.rappels);
}, 20000);

/* ---------- Démarrage ---------- */
async function entrer(user) {
  state.user = user;
  if (state.unsub) { state.unsub(); state.unsub = null; }
  if (state.unsubR) { state.unsubR(); state.unsubR = null; }
  if (state.unsubV) { state.unsubV(); state.unsubV = null; }
  if (!user) { state.profile = null; state.family = null; state.blocs = []; state.vie = {}; return renderAuth(); }
  $app.innerHTML = `<main class="ecran"><p class="sous">Un instant…</p></main>`;
  try {
    // Après l'inscription, le profil peut mettre un moment à arriver.
    let p = null;
    for (let i = 0; i < 6 && !p; i++) { p = await api.getProfile(user.uid); if (!p) await new Promise((r) => setTimeout(r, 500)); }
    if (!p) { state.erreur = "Ton profil est introuvable. Déconnecte-toi puis réessaie."; return renderAuth(); }
    state.profile = p;
    state.family = await api.getFamily(p.familyId);
    state.view = "home"; state.date = iso();
    state.vie = {};
    watch();
    // Premier lancement : bienvenue, avis santé, questionnaire.
    if (!(p.q && p.q.consent)) { state.view = "lancement"; state.lancePage = 0; }
    // Le prénom est gardé dans la famille pour que le partenaire puisse voir « qui a fait quoi ».
    if (!(state.family?.noms || {})[user.uid] && p.prenom) { api.setNom(p.familyId, user.uid, p.prenom).then(() => { state.family = { ...state.family, noms: { ...(state.family.noms || {}), [user.uid]: p.prenom } }; }).catch(() => {}); }
    render();
  } catch (e) {
    // On reste connecté : on propose seulement de réessayer.
    $app.innerHTML = `<main class="ecran"><h1 class="titre hand">Obercail</h1>
      <p class="sous">Impossible de charger tes données pour le moment. Tu es toujours connecté.</p>
      <button class="bouton" id="retry">Réessayer</button></main>`;
    document.getElementById("retry").onclick = () => entrer(user);
  }
}

if (!state.porteVue) { state.porteVue = true; showPorte(); }
api.onAuth(entrer);

if ("serviceWorker" in navigator && !demo && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
