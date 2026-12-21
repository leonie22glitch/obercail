// Obercail : porte, connexion par code, famille, accueil (journée en blocs), « + ».
const demo = new URLSearchParams(location.search).has("demo");
const { api, normalizeCode } = await (demo ? import("./fb-demo.js") : import("./fb.js"));

const $app = document.getElementById("app");
const isoDate0 = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const state = { user: null, profile: null, family: null, tab: "auj", mode: "connexion", erreur: "", info: "", tasks: [], unsub: null, porteVue: false, date: isoDate0(), scrollTop: null };

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const isoDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- Porte ---------- */
function showPorte() {
  const el = document.createElement("div");
  el.className = "porte";
  el.innerHTML = `<div class="maison"><img src="maison.jpg" alt=""><div class="interieur"></div><div class="battant"></div></div><div class="nom hand">Obercail</div>`;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add("fin"), 3300);
  setTimeout(() => el.remove(), 4000);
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

const KINDS = {
  repas:   { nom: "Repas",       bg: "#F6E4DB", d: "M4 11h16a8 8 0 0 1-16 0zM8 5c0 1.5 1.5 1.5 1.5 3M13 5c0 1.5 1.5 1.5 1.5 3" },
  menage:  { nom: "Ménage",      bg: "#D9ECEA", d: "M12 3v7M9 10h6l2 11H7z" },
  lavage:  { nom: "Lavage",      bg: "#DDE9F2", d: "M5 3h14v18H5zM12 18a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" },
  rdv:     { nom: "Rendez-vous", bg: "#E9E2F3", d: "M4 8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM4 10h16M9 3v4M15 3v4" },
  enfants: { nom: "Enfants",     bg: "#F7EDC8", d: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" },
  sortie:  { nom: "Dehors",      bg: "#E1EBDD", d: "M12 20V10M12 12c-4 0-6-3-6-7 4 0 6 3 6 7zM12 14c3 0 5-2 5-5-3 0-5 2-5 5z" },
  autre:   { nom: "Autre",       bg: "#F1E9DE", d: "M5 12l4 4 10-10" }
};
const PX = 1.2, DEB = 360, FIN = 1320;
const fmtH = (m) => { const h = Math.floor(m / 60), n = m % 60; return h + " h" + (n ? " " + String(n).padStart(2, "0") : ""); };
const parseISO = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return isoDate(d); };
const haut = (t) => { const d = t.dur || 30; return d < 30 ? 34 : Math.max(44, Math.round(d * PX)); };
const kindOf = (t) => KINDS[t.kind] || KINDS.autre;
const icone = (k) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2E2A26" stroke-width="1.8" aria-hidden="true"><path d="${k.d}"/></svg>`;

function disposer(items) {
  const arr = items.map((t) => ({ t, s: t.start, e: t.start + Math.ceil(haut(t) / PX) })).sort((a, b) => a.s - b.s || b.e - a.e);
  const out = []; let cl = [], cEnd = 0;
  const flush = () => {
    const cols = [];
    cl.forEach((it) => { let c = cols.findIndex((end) => end <= it.s); if (c < 0) { c = cols.length; cols.push(0); } cols[c] = it.e; it.c = c; });
    cl.forEach((it) => { it.n = cols.length; out.push(it); }); cl = [];
  };
  arr.forEach((it) => { if (cl.length && it.s >= cEnd) { flush(); cEnd = 0; } cl.push(it); cEnd = Math.max(cEnd, it.e); });
  flush(); return out;
}

function renderHome() {
  const oldScroll = document.querySelector(".defile");
  if (oldScroll) state.scrollTop = oldScroll.scrollTop;
  const aujourdhui = isoDate();
  const d = parseISO(state.date);
  const jour = JOURS[d.getDay()];
  const dateTxt = `${d.getDate()} ${MOIS[d.getMonth()]}`;
  const estAuj = state.date === aujourdhui;
  let contenu = "";
  if (state.tab === "auj") {
    const avecHeure = state.tasks.filter((t) => Number.isInteger(t.start));
    const sansHeure = state.tasks.filter((t) => !Number.isInteger(t.start));
    let grille = "";
    for (let m = DEB; m <= FIN; m += 60) {
      const top = Math.round((m - DEB) * PX);
      grille += `<div class="ligne" style="top:${top}px"></div><span class="heure" style="top:${Math.max(0, top - 8)}px">${m / 60} h</span>`;
    }
    const blocs = disposer(avecHeure.filter((t) => t.start >= DEB - 60 && t.start < FIN)).map((it) => {
      const t = it.t, k = kindOf(t), h = haut(t);
      const top = Math.round((Math.max(t.start, DEB) - DEB) * PX);
      const large = h >= 44;
      const sous = `${fmtH(t.start)} · ${t.dur || 30} min`;
      return `<div class="tb ${t.done ? "fait" : ""}" data-open="${t.id}" role="button" tabindex="0" aria-label="${esc(t.title)}, ${sous}"
        style="top:${top}px;height:${h}px;background:${k.bg};left:calc(44px + (100% - 48px) * ${it.c} / ${it.n});width:calc((100% - 48px) / ${it.n} - 4px)">
        <span class="rond" data-done="${t.id}" role="checkbox" aria-checked="${!!t.done}" aria-label="Fait : ${esc(t.title)}">${t.done ? "✓" : icone(k)}</span>
        <span class="tx"><b>${esc(t.title)}</b>${large ? `<small>${sous}</small>` : ""}</span></div>`;
    }).join("");
    let maintenant = "";
    if (estAuj) {
      const n = new Date(), mn = n.getHours() * 60 + n.getMinutes();
      if (mn >= DEB && mn <= FIN) maintenant = `<div class="now" style="top:${Math.round((mn - DEB) * PX)}px"></div>`;
    }
    const tray = sansHeure.length
      ? `<div class="plateau"><div class="etiq">À PLACER · touche pour choisir l'heure</div><div class="puces">${sansHeure.map((t) => {
          const k = kindOf(t);
          return `<button class="puce ${t.done ? "fait" : ""}" data-open="${t.id}" style="background:${k.bg}">${icone(k)}<span>${esc(t.title)}</span></button>`;
        }).join("")}</div></div>`
      : "";
    const vide = state.tasks.length ? "" : `<div class="vide-j hand">Journée libre</div>`;
    contenu = `<div class="defile" id="defile"><div class="jrn" style="height:${Math.round((FIN - DEB) * PX) + 24}px">${grille}${blocs}${maintenant}${vide}</div></div>${tray}`;
  } else {
    contenu = `<div class="bientot"><div class="hand">${state.tab === "sem" ? "La semaine" : "Le mois"}</div><p>Cet écran arrive bientôt.</p></div>`;
  }
  $app.innerHTML = `
  <div class="page-j">
  <header class="haut">
    <div class="titre-j">
      ${state.tab === "auj" ? `<button class="fl" id="prec" aria-label="Jour précédent">‹</button>` : ""}
      <div><div class="jour hand">${jour}</div><div class="date">${dateTxt}${estAuj ? " · aujourd'hui" : ""}</div></div>
      ${state.tab === "auj" ? `<button class="fl" id="suiv" aria-label="Jour suivant">›</button>` : ""}
    </div>
    <button class="points" id="pts" aria-label="Menu">⋯</button>
  </header>
  ${contenu}
  </div>
  ${state.tab === "auj" ? `<button class="plus" id="plus" aria-label="Ajouter">+</button>` : ""}
  <nav class="barre"><div class="in">
    <button data-tab="auj" class="${state.tab === "auj" ? "on" : ""}">Aujourd'hui</button>
    <button data-tab="sem" class="${state.tab === "sem" ? "on" : ""}">Semaine</button>
    <button data-tab="mois" class="${state.tab === "mois" ? "on" : ""}">Mois</button>
  </div></nav>`;
  $app.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => { state.tab = b.dataset.tab; renderHome(); });
  $app.querySelectorAll("[data-done]").forEach((b) => b.onclick = (e) => {
    e.stopPropagation();
    const t = state.tasks.find((x) => x.id === b.dataset.done);
    api.setDone(state.profile.familyId, t.id, !t.done);
  });
  $app.querySelectorAll("[data-open]").forEach((b) => {
    b.onclick = () => openBloc(state.tasks.find((x) => x.id === b.dataset.open));
    b.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); b.click(); } };
  });
  const plus = document.getElementById("plus"); if (plus) plus.onclick = () => openForm(null);
  const prec = document.getElementById("prec"); if (prec) prec.onclick = () => changerJour(-1);
  const suiv = document.getElementById("suiv"); if (suiv) suiv.onclick = () => changerJour(1);
  document.getElementById("pts").onclick = openMenu;
  const sc = document.getElementById("defile");
  if (sc) {
    if (state.scrollTop != null) sc.scrollTop = state.scrollTop;
    else { const n = new Date(); const cible = estAuj ? n.getHours() * 60 + n.getMinutes() - 90 : 450; sc.scrollTop = Math.max(0, Math.round((cible - DEB) * PX)); }
  }
}

function changerJour(n) {
  state.date = addDays(state.date, n); state.scrollTop = null; state.tasks = [];
  watch(); renderHome();
}
function watch() {
  if (state.unsub) { state.unsub(); state.unsub = null; }
  state.unsub = api.watchTasks(state.profile.familyId, state.date, (t) => { state.tasks = t; if (state.user && !document.querySelector(".feuille")) renderHome(); });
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

function openBloc(t) {
  if (!t) return;
  const k = kindOf(t);
  const quand = Number.isInteger(t.start) ? `${fmtH(t.start)} · ${t.dur || 30} min` : "Pas d'heure choisie";
  openFeuille(`
    <h2 class="hand">${esc(t.title)}</h2>
    <p class="sous" style="margin-bottom:14px">${k.nom} · ${quand}</p>
    <div class="menu">
      <button id="bf">${t.done ? "Remettre à faire" : "Marquer comme fait"}</button>
      <button id="bm">Changer (nom, heure, durée)</button>
      <button id="bs">Retirer de ma journée</button>
    </div>`, (f) => {
    f.querySelector("#bf").onclick = async () => { f.remove(); await api.setDone(state.profile.familyId, t.id, !t.done); };
    f.querySelector("#bm").onclick = () => { f.remove(); openForm(t); };
    f.querySelector("#bs").onclick = async () => { f.remove(); await api.removeTask(state.profile.familyId, t.id); };
  });
}

function openForm(t) {
  const sel = t?.kind || "autre";
  const hVal = Number.isInteger(t?.start) ? `${String(Math.floor(t.start / 60)).padStart(2, "0")}:${String(t.start % 60).padStart(2, "0")}` : "";
  const dVal = t?.dur || 30;
  openFeuille(`
    <h2 class="hand">${t ? "Changer" : "Ajouter"}</h2>
    <form id="fa">
      <label class="champ"><span>Qu'est-ce que tu as à faire ?</span>
        <input name="t" autocomplete="off" maxlength="120" placeholder="Ex. appeler la garderie" value="${esc(t?.title || "")}" required></label>
      <div class="champ"><span>Type</span><div class="types">${Object.entries(KINDS).map(([id, k]) => `
        <label class="type" style="background:${k.bg}"><input type="radio" name="k" value="${id}" ${id === sel ? "checked" : ""}>${icone(k)}<em>${k.nom}</em></label>`).join("")}</div></div>
      <div class="deux">
        <label class="champ"><span>Heure (facultatif)</span><input type="time" name="h" value="${hVal}"></label>
        <label class="champ"><span>Durée</span><select name="d">${[15, 30, 45, 60, 90, 120, 180].map((m) => `<option value="${m}" ${m === dVal ? "selected" : ""}>${m < 60 ? m + " min" : fmtH(m)}</option>`).join("")}</select></label>
      </div>
      <button class="bouton" type="submit">${t ? "Enregistrer" : "Ajouter"}</button>
    </form>`, (f) => {
    const form = f.querySelector("form");
    if (!t) form.t.focus();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const title = form.t.value.trim(); if (!title) return;
      let start = null;
      if (form.h.value) { const [hh, mm] = form.h.value.split(":").map(Number); start = hh * 60 + mm; }
      const data = { title, kind: form.k.value, start, dur: Number(form.d.value) };
      if (t) await api.updateTask(state.profile.familyId, t.id, data);
      else await api.addTask(state.profile.familyId, state.user.uid, { ...data, date: state.date });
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
    watch();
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
