// Organisateur de maison : première partie (porte, connexion par code, famille, accueil, « + »).
const demo = new URLSearchParams(location.search).has("demo");
const { api, normalizeCode } = await (demo ? import("./fb-demo.js") : import("./fb.js"));

const $app = document.getElementById("app");
const state = { user: null, profile: null, family: null, tab: "auj", mode: "connexion", erreur: "", info: "", tasks: [], unsub: null, porteVue: false };

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const isoDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- Porte ---------- */
function showPorte() {
  const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = document.createElement("div");
  el.className = "porte";
  el.innerHTML = `<div class="maison"><img src="maison.jpg" alt=""><div class="interieur"></div><div class="battant"></div></div><div class="nom hand">Obercail</div>`;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add("fin"), reduit ? 600 : 3300);
  setTimeout(() => el.remove(), reduit ? 1300 : 4000);
}

/* ---------- Écrans ---------- */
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

function renderHome() {
  const d = new Date();
  const jour = JOURS[d.getDay()];
  const date = `${d.getDate()} ${MOIS[d.getMonth()]}`;
  let contenu;
  if (state.tab === "auj") {
    const t = [...state.tasks].sort((a, b) => (a.done - b.done) || String(a.title).localeCompare(b.title, "fr"));
    contenu = t.length
      ? `<div class="liste">${t.map((x) => `
        <div class="bloc ${x.done ? "fait" : ""}">
          <button class="case" data-done="${x.id}" aria-label="${x.done ? "Marquer non fait" : "Marquer fait"} : ${esc(x.title)}"></button>
          <div class="txt">${esc(x.title)}</div>
          <button class="suppr" data-del="${x.id}" aria-label="Retirer ${esc(x.title)}">×</button>
        </div>`).join("")}</div>`
      : `<div class="vide"><div class="hand">Rien de prévu pour l'instant</div><p>Touche le « + » pour ajouter ce que tu as à faire aujourd'hui.</p></div>`;
  } else {
    contenu = `<div class="bientot"><div class="hand">${state.tab === "sem" ? "La semaine" : "Le mois"}</div><p>Cet écran arrive bientôt.</p></div>`;
  }
  $app.innerHTML = `
  <header class="haut">
    <div><div class="jour hand">${jour}</div><div class="date">${date} · ${esc(state.family?.nom || "")}</div></div>
    <button class="points" id="pts" aria-label="Menu">⋯</button>
  </header>
  ${contenu}
  ${state.tab === "auj" ? `<button class="plus" id="plus" aria-label="Ajouter une tâche">+</button>` : ""}
  <nav class="barre"><div class="in">
    <button data-tab="auj" class="${state.tab === "auj" ? "on" : ""}">Aujourd'hui</button>
    <button data-tab="sem" class="${state.tab === "sem" ? "on" : ""}">Semaine</button>
    <button data-tab="mois" class="${state.tab === "mois" ? "on" : ""}">Mois</button>
  </div></nav>`;
  $app.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => { state.tab = b.dataset.tab; renderHome(); });
  $app.querySelectorAll("[data-done]").forEach((b) => b.onclick = () => {
    const t = state.tasks.find((x) => x.id === b.dataset.done);
    api.setDone(state.profile.familyId, t.id, !t.done);
  });
  $app.querySelectorAll("[data-del]").forEach((b) => b.onclick = () => api.removeTask(state.profile.familyId, b.dataset.del));
  const plus = document.getElementById("plus"); if (plus) plus.onclick = openAjout;
  document.getElementById("pts").onclick = openMenu;
}

function openFeuille(html, onReady) {
  const f = document.createElement("div");
  f.className = "feuille";
  f.innerHTML = `<div class="carte" role="dialog" aria-modal="true">${html}</div>`;
  f.addEventListener("click", (e) => { if (e.target === f) f.remove(); });
  document.body.appendChild(f);
  onReady && onReady(f);
  return f;
}

function openAjout() {
  openFeuille(`
    <h2 class="hand">Ajouter</h2>
    <form id="fa"><label class="champ"><span>Qu'est-ce que tu as à faire aujourd'hui ?</span>
      <input name="t" autocomplete="off" maxlength="120" placeholder="Ex. appeler la garderie" required></label>
      <button class="bouton" type="submit">Ajouter</button></form>`, (f) => {
    const input = f.querySelector("input"); input.focus();
    f.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      const title = input.value.trim(); if (!title) return;
      await api.addTask(state.profile.familyId, state.user.uid, title, isoDate());
      f.remove(); renderHome();
    };
  });
}

function openMenu() {
  openFeuille(`
    <h2 class="hand">Menu</h2>
    <div class="menu">
      <button id="nomfam">Nom de la famille</button>
      <button id="sortir">Me déconnecter</button>
    </div>
    <p class="mention">Bientôt ici : le menu de la semaine, l'épicerie, les enfants et le reste.${demo ? " (Mode démonstration)" : ""}</p>`, (f) => {
    f.querySelector("#sortir").onclick = async () => { f.remove(); await api.signOut(); };
    f.querySelector("#nomfam").onclick = () => {
      f.remove();
      openFeuille(`<h2 class="hand">Nom de la famille</h2>
        <form id="fn"><label class="champ"><span>Comment s'appelle votre famille ?</span>
        <input name="n" maxlength="40" value="${esc(state.family?.nom || "")}"></label>
        <button class="bouton" type="submit">Enregistrer</button></form>`, (g) => {
        g.querySelector("form").onsubmit = async (e) => {
          e.preventDefault();
          const n = g.querySelector("input").value.trim() || "Ma famille";
          await api.renameFamily(state.profile.familyId, n);
          state.family = { ...state.family, nom: n }; g.remove(); renderHome();
        };
      });
    };
  });
}

/* ---------- Démarrage ---------- */
async function entrer(user) {
  state.user = user;
  if (state.unsub) { state.unsub(); state.unsub = null; }
  if (!user) { state.profile = null; state.family = null; state.tasks = []; return renderAuth(); }
  $app.innerHTML = `<main class="ecran"><p class="sous">Un instant…</p></main>`;
  try {
    // Après l'inscription, le profil peut mettre un moment à arriver.
    let p = null;
    for (let i = 0; i < 6 && !p; i++) { p = await api.getProfile(user.uid); if (!p) await new Promise((r) => setTimeout(r, 500)); }
    if (!p) { state.erreur = "Ton profil est introuvable. Déconnecte-toi puis réessaie."; return renderAuth(); }
    state.profile = p;
    state.family = await api.getFamily(p.familyId);
    state.unsub = api.watchTasks(p.familyId, isoDate(), (t) => { state.tasks = t; if (state.user && !document.querySelector(".feuille")) renderHome(); });
    renderHome();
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
