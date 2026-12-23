// Section Enfants : le suivi s'adapte à l'âge (bébé, tout-petit, âge scolaire).
import { ctx, esc, openFeuille, toast, barre, lierBarre, interrupteur } from "./ctx.js";
import { iso, parseISO, addDays, weekStart, fmtH, hmIn, hmOut, JOURS, JOURS_C, MOIS } from "./data.js";
import { uid, vie, sauver, moi, nomDe, partenaire, enfants, enfantPar, majEnfant, ageMois, ageTexte, groupe, version, evJour, ajouterEv, retirerEv, tousEv, hm, enCours, durTxt, blocCle, cleSuivi } from "./vie.js";
import { ajouterPhoto, photosDe, retirerPhoto, toutesDe } from "./photos.js";

let tic = null;
const arret = () => { if (tic) { clearInterval(tic); tic = null; } };

/* ---------- Le petit bonhomme (dessin provisoire : tes vrais dessins le remplaceront) ---------- */
export function bonhomme(v = "petit", humeur = "content", t = 110) {
  const bouche = humeur === "bravo" ? `<path d="M40 49q10 12 20 0z" fill="#8F4A33"/>` : `<path d="M41 50q9 8 18 0" fill="none" stroke="#8F4A33" stroke-width="3" stroke-linecap="round"/>`;
  const chapeau = v === "bebe" ? `<path d="M30 30q20-26 40 0z" fill="#F3D3CF"/><circle cx="50" cy="12" r="4" fill="#F3D3CF"/>` : v === "grand" ? `<path d="M28 32q22-22 44 0q-22-6-44 0z" fill="#7FB06E"/>` : `<path d="M32 30q18-18 36 0z" fill="#E3C86A"/>`;
  const corps = v === "bebe" ? `<ellipse cx="50" cy="86" rx="19" ry="17" fill="#F6E4DB"/>` : `<rect x="32" y="66" width="36" height="${v === "grand" ? 44 : 36}" rx="16" fill="${v === "grand" ? "#D3E3EE" : "#F6E4DB"}"/>`;
  return `<svg class="bonhomme" width="${t}" height="${t * 1.2}" viewBox="0 0 100 120" role="img" aria-label="Petit bonhomme"><g stroke="#2E2A26" stroke-width="2.5">
    ${corps}<path d="M33 76l-14-10M67 76l14-10" stroke-linecap="round" fill="none"/>
    <circle cx="50" cy="40" r="23" fill="#FFF3E6"/>${chapeau}<circle cx="41" cy="38" r="2.6" fill="#2E2A26" stroke="none"/><circle cx="59" cy="38" r="2.6" fill="#2E2A26" stroke="none"/>${bouche}</g></svg>`;
}

/* ---------- Liste des enfants ---------- */
export function renderEnfants($app) {
  arret(); const { state } = ctx; const L = enfants();
  $app.innerHTML = `<div class="page">
    <div class="entete"><div><div class="date-h">${MOIS[new Date().getMonth()]}</div><h1 class="hand jour-h">Enfants</h1></div>
    <div class="boutons-h"><button class="rond-b plein" id="ajE" aria-label="Ajouter un enfant">+</button></div></div>
    ${L.length ? L.map((e) => `<button class="carte-enf" data-e="${e.id}">${bonhomme(version(ageMois(e.naiss)), "content", 56)}<span><b>${esc(e.prenom)}</b><small>${ageTexte(e.naiss)}</small></span><span class="fl">›</span></button>`).join("")
      : `<p class="note-pet">Aucun enfant pour l'instant. Touche le « + » pour ajouter le premier.</p>`}
    <p class="note-pet">Le suivi change tout seul avec l'âge : bébé, tout-petit, puis âge scolaire.</p>
    <div style="height:84px"></div></div>${barre("enfants")}`;
  lierBarre($app);
  $app.querySelector("#ajE").onclick = ajouterEnfant;
  $app.querySelectorAll("[data-e]").forEach((b) => b.onclick = () => { state.enfId = b.dataset.e; state.enfTab = null; state.view = "enfant"; state.scrollTop = null; ctx.render(); });
}
export function ajouterEnfant(apres) {
  openFeuille(`<h2 class="hand">Ajouter un enfant</h2>
    <label class="champ"><span>Prénom</span><input id="ep" maxlength="30" autocomplete="off"></label>
    <label class="champ"><span>Date de naissance</span><input id="en" type="date" max="${iso()}"></label>
    <button class="bouton" id="eok">Ajouter</button><p class="rs c" id="em" role="status"></p>`, (f) => {
    f.querySelector("#eok").onclick = async () => {
      const p = f.querySelector("#ep").value.trim(), n = f.querySelector("#en").value;
      if (!p || !n) { f.querySelector("#em").textContent = "Écris le prénom et la date de naissance."; return; }
      const d = vie("enfants", { liste: [] });
      const e = { id: uid(), prenom: p, naiss: n };
      await sauver("enfants", { ...d, liste: [...d.liste, e] });
      f.remove(); toast(`${p} est ajouté.`); if (typeof apres === "function") apres(e); else ctx.render();
    };
  });
}

/* ---------- Écran d'un enfant ---------- */
const ONGLETS = (m) => {
  const g = groupe(m), o = [["jour", "Aujourd'hui"]];
  if (g === "bebe") o.push(["sem", "Semaine"]);
  if (m < 12) o.push(["eveil", "Éveil"]);
  o.push(["sante", "Santé"], ["souv", "Souvenirs"]);
  if (m >= 9) o.push(["hor", g === "grand" ? "École" : "Garderie"]);
  if (m >= 3) o.push(["dodo", "Dodo"]);
  return o;
};
export function renderEnfant($app) {
  arret(); const { state } = ctx; const e = enfantPar(state.enfId);
  if (!e) { state.view = "enfants"; return ctx.render(); }
  const m = ageMois(e.naiss), ong = ONGLETS(m);
  if (!state.enfTab || !ong.some((o) => o[0] === state.enfTab)) state.enfTab = "jour";
  $app.innerHTML = `<div class="page">
    <div class="entete"><div><button class="lien g" id="ret">‹ Enfants</button><h1 class="hand jour-h">${esc(e.prenom)}</h1><div class="date-h">${ageTexte(e.naiss)}</div></div>
    <div>${bonhomme(version(m), "content", 64)}</div></div>
    <div class="onglets-e">${ong.map(([k, l]) => `<button class="chip petit ${state.enfTab === k ? "pick" : ""}" data-t="${k}">${l}</button>`).join("")}</div>
    <div id="corps-e"></div><div style="height:96px"></div></div>${barre("enfants")}`;
  lierBarre($app);
  $app.querySelector("#ret").onclick = () => { state.view = "enfants"; ctx.render(); };
  $app.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => { state.enfTab = b.dataset.t; ctx.render(); });
  const c = $app.querySelector("#corps-e");
  ({ jour: tabJour, sem: tabSemaine, eveil: tabEveil, sante: tabSante, souv: tabSouvenirs, hor: tabHoraires, dodo: tabDodo })[state.enfTab](c, e, m);
  const page = $app.querySelector(".page"); if (state.scrollTop != null) page.scrollTop = state.scrollTop;
}
const redessin = () => { const p = document.querySelector(".page"); ctx.state.scrollTop = p ? p.scrollTop : null; ctx.render(); };

/* ----- Aujourd'hui ----- */
const KIND = { sein: "Allaitement", tirage: "Tirage", biberon: "Biberon", couche: "Couche", sieste: "Sieste", eveil: "Éveil", pleurs: "Pleurs", chrono: "Chrono", dent: "Dent qui perce", humeur: "Humeur", pot: "Pot", quart: "Quart" };
const COUCHES = { pipi: "Pipi", caca: "Caca", dure: "Selles dures", molle: "Selles molles", diarrhee: "Diarrhée" };
export function evTexte(x) {
  const d = x.d || {};
  if (x.k === "sein") return `Allaitement, sein ${d.cote === "G" ? "gauche" : "droit"}${d.ms ? ` · ${durTxt(d.ms)}` : ""}`;
  if (x.k === "tirage") return `Tirage${d.ms ? ` · ${durTxt(d.ms)}` : ""}${d.ml ? ` · ${d.ml} ml` : ""}`;
  if (x.k === "biberon") return `Biberon · ${d.ml || "?"} ml${d.note ? ` · ${esc(d.note)}` : ""}`;
  if (x.k === "couche") return `Couche · ${COUCHES[d.type] || ""}`;
  if (x.k === "humeur") return `Humeur · ${{ heureux: "heureux", grincheux: "grincheux", colere: "en colère" }[d.v] || ""}`;
  if (x.k === "pot") return `Pot · ${d.type === "reussi" ? "réussi" : "essai"}`;
  if (x.k === "quart") return d.etat === "debut" ? "Début de quart" : "Fin de quart";
  return `${KIND[x.k] || x.k}${d.lib ? ` (${esc(d.lib)})` : ""}${d.ms ? ` · ${durTxt(d.ms)}` : ""}`;
}
function tabJour(c, e, m) {
  const { state } = ctx, d = iso(), g = groupe(m), id = e.id, evs = evJour(id, d), enc = enCours(id);
  const tot = (k, f) => evs.filter((x) => x.k === k).reduce((s, x) => s + (f(x.d || {}) || 0), 0);
  const totaux = (m < 4 || e.totaux) ? `<div class="trois" style="margin:8px 0">
    <div class="mini"><span class="t">Boires</span><span class="c">${evs.filter((x) => x.k === "sein" || x.k === "biberon").length}</span></div>
    <div class="mini"><span class="t">Couches</span><span class="c">${evs.filter((x) => x.k === "couche").length}</span></div>
    <div class="mini"><span class="t">Sommeil</span><span class="c">${Math.round(tot("sieste", (v) => v.ms) / 60000)} min</span></div></div>
    <p class="note-pet">${tot("biberon", (v) => Number(v.ml))} ml de biberon · ${tot("tirage", (v) => Number(v.ml))} ml tirés</p>` : (m >= 4 ? `<button class="lien" id="tot">Afficher les totaux du jour</button>` : "");
  const bt = (k, l) => `<button class="bt-e" data-k="${k}">${l}</button>`;
  let h = "";
  if (enc) h += `<div class="enc"><span class="etiq">EN COURS</span><b>${KIND[enc.k]}${enc.cote ? ` · sein ${enc.cote === "G" ? "gauche" : "droit"}` : ""}${enc.lib ? ` (${esc(enc.lib)})` : ""}</b><span class="chr-t" id="chr">0 min 00 s</span><button class="bouton" id="stop">Arrêter</button></div>`;
  if (g === "bebe") {
    h += `<div class="lb">NOTER</div><div class="grille-e">${bt("sein-G", "Sein gauche")}${bt("sein-D", "Sein droit")}${bt("biberon", "Biberon")}${bt("tirage", "Tirage")}${bt("couche", "Couche")}${bt("sieste", "Sieste")}${bt("eveil", "Éveil")}${bt("pleurs", "Pleurs")}${bt("chrono", "Autre chrono")}</div>`;
    if (m >= 3) h += `<div class="lb">DENT ET HUMEUR</div><div class="rang">${bt("dent", "Une dent perce")}${["heureux", "grincheux", "colere"].map((v) => `<button class="chip" data-h="${v}">${{ heureux: "😊 Heureux", grincheux: "😐 Grincheux", colere: "😠 En colère" }[v]}</button>`).join("")}</div>`;
    if (m < 2) h += `<div class="lb">QUARTS ENTRE LES PARENTS (facultatif)</div><div class="rang">${bt("q-debut", "Je prends le quart")}${bt("q-fin", "Je finis mon quart")}</div>${(() => { const q = [...tousEv(id)].filter((x) => x.k === "quart").sort((a, b) => b.t - a.t)[0]; return q && q.d.etat === "debut" ? `<p class="rs fort">Quart en cours : ${esc(nomDe(q.par))} depuis ${fmtH(hm(q.t))}.</p>` : ""; })()}`;
  } else {
    h += `<div class="lb">NOTER</div><div class="grille-e">${bt("sieste", "Sieste")}${bt("pleurs", "Pleurs")}${bt("chrono", "Autre chrono")}${bt("pot-essai", "Pot : essai")}${bt("pot-reussi", "Pot : réussi")}</div>`;
    if (m < 60) h += `<div class="lb">HUMEUR</div><div class="rang">${["heureux", "grincheux", "colere"].map((v) => `<button class="chip" data-h="${v}">${{ heureux: "😊 Heureux", grincheux: "😐 Grincheux", colere: "😠 En colère" }[v]}</button>`).join("")}</div>`;
  }
  h += `${totaux}<div class="lb">AUJOURD'HUI</div>${evs.length ? `<div class="blanc-liste">${evs.slice().reverse().map((x) => `<div class="ev"><span class="hr">${fmtH(hm(x.t))}</span><span class="lib">${evTexte(x)}</span><span class="rs pt">${esc(nomDe(x.par))}</span><button class="x" data-del="${x.id}" aria-label="Retirer">×</button></div>`).join("")}</div>` : `<p class="note-pet">Rien de noté aujourd'hui.</p>`}`;
  c.innerHTML = h;
  const demarrer = async (k, extra = {}) => { await sauver(`enc-${id}`, { c: { k, t0: Date.now(), par: moi(), ...extra } }); redessin(); };
  const finir = async () => {
    const x = enCours(id); if (!x) return;
    const ms = Date.now() - x.t0;
    await sauver(`enc-${id}`, {});
    await ajouterEv(id, { t: x.t0, k: x.k, d: { ms, cote: x.cote, lib: x.lib }, par: x.par });
    redessin();
  };
  c.querySelectorAll("[data-k]").forEach((b) => b.onclick = async () => {
    const k = b.dataset.k;
    if (enCours(id) && ["sein-G", "sein-D", "sieste", "eveil", "pleurs", "chrono", "tirage"].includes(k)) { toast("Un chronomètre est déjà en cours. Arrête-le d'abord."); return; }
    if (k === "sein-G" || k === "sein-D") return demarrer("sein", { cote: k.slice(-1) });
    if (["sieste", "eveil", "pleurs"].includes(k)) return demarrer(k);
    if (k === "chrono") return questionTexte("Nom du chrono", "Ex. repas, bain…", (t) => demarrer("chrono", { lib: t }));
    if (k === "tirage") return openFeuille(`<h2 class="hand">Tirage</h2><label class="champ"><span>Millilitres tirés (facultatif, tu peux noter après)</span><input id="ml" type="number" inputmode="numeric" min="0"></label><div class="rang"><button class="chip" id="tc">Lancer le chrono</button><button class="chip pick" id="ts">Noter sans chrono</button></div>`, (f) => {
      f.querySelector("#tc").onclick = () => { f.remove(); demarrer("tirage"); };
      f.querySelector("#ts").onclick = async () => { await ajouterEv(id, { k: "tirage", d: { ml: Number(f.querySelector("#ml").value) || 0 } }); f.remove(); redessin(); };
    });
    if (k === "biberon") return openFeuille(`<h2 class="hand">Biberon</h2><label class="champ"><span>Millilitres</span><input id="ml" type="number" inputmode="numeric" min="0" autofocus></label><label class="champ"><span>Note (lait maternel, préparation…)</span><input id="nt" maxlength="60"></label><button class="bouton" id="ok">Noter</button>`, (f) => {
      f.querySelector("#ok").onclick = async () => { await ajouterEv(id, { k: "biberon", d: { ml: Number(f.querySelector("#ml").value) || 0, note: f.querySelector("#nt").value.trim() } }); f.remove(); redessin(); };
    });
    if (k === "couche") return openFeuille(`<h2 class="hand">Couche</h2><div class="grille-e">${Object.entries(COUCHES).map(([v, l]) => `<button class="bt-e" data-c="${v}">${l}</button>`).join("")}</div>`, (f) => {
      f.querySelectorAll("[data-c]").forEach((x) => x.onclick = async () => { await ajouterEv(id, { k: "couche", d: { type: x.dataset.c } }); f.remove(); redessin(); });
    });
    if (k === "dent") { await ajouterEv(id, { k: "dent" }); toast("Dent notée."); return redessin(); }
    if (k === "pot-essai" || k === "pot-reussi") { await ajouterEv(id, { k: "pot", d: { type: k.slice(4) } }); return redessin(); }
    if (k === "q-debut" || k === "q-fin") { await ajouterEv(id, { k: "quart", d: { etat: k === "q-debut" ? "debut" : "fin" } }); return redessin(); }
  });
  c.querySelectorAll("[data-h]").forEach((b) => b.onclick = async () => { await ajouterEv(id, { k: "humeur", d: { v: b.dataset.h } }); redessin(); });
  c.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => { const x = evs.find((y) => y.id === b.dataset.del); if (x) { await retirerEv(id, x); redessin(); } });
  const st = c.querySelector("#stop"); if (st) st.onclick = finir;
  const tt = c.querySelector("#tot"); if (tt) tt.onclick = async () => { await majEnfant(id, { totaux: true }); redessin(); };
  if (enc) { const el = c.querySelector("#chr"); const maj = () => { el.textContent = durTxt(Date.now() - enc.t0); }; maj(); tic = setInterval(maj, 1000); }
}
function questionTexte(titre, ph, ok) {
  openFeuille(`<h2 class="hand">${esc(titre)}</h2><label class="champ"><input id="qt" maxlength="40" placeholder="${esc(ph)}" autocomplete="off"></label><button class="bouton" id="qok">OK</button>`, (f) => {
    const go = () => { const t = f.querySelector("#qt").value.trim(); f.remove(); ok(t); };
    f.querySelector("#qok").onclick = go; f.querySelector("#qt").onkeydown = (ev) => { if (ev.key === "Enter") go(); };
  });
}

/* ----- Semaine ----- */
function tabSemaine(c, e) {
  const { state } = ctx; state.enfSem = state.enfSem || 0;
  const ws = addDays(weekStart(iso()), state.enfSem * 7);
  const jours = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  const rang = jours.map((d) => {
    const ev = evJour(e.id, d), s = (f) => ev.filter(f).length;
    return `<tr class="${d === iso() ? "auj" : ""}"><th>${JOURS_C[parseISO(d).getDay()]} ${parseISO(d).getDate()}</th>
      <td>${s((x) => x.k === "sein" || x.k === "biberon")}</td><td>${s((x) => x.k === "couche")}</td>
      <td>${Math.round(ev.filter((x) => x.k === "sieste").reduce((a, x) => a + (x.d.ms || 0), 0) / 60000)}</td>
      <td>${ev.filter((x) => x.k === "biberon").reduce((a, x) => a + (Number(x.d.ml) || 0), 0)}</td></tr>`;
  }).join("");
  c.innerHTML = `<div class="jour-nav"><button class="fl" id="p">‹</button><span class="aide-nav">Semaine du ${parseISO(ws).getDate()} ${MOIS[parseISO(ws).getMonth()]}</span><button class="fl" id="n">›</button></div>
    <table class="tab-e"><thead><tr><th></th><th>Boires</th><th>Couches</th><th>Sommeil (min)</th><th>Biberons (ml)</th></tr></thead><tbody>${rang}</tbody></table>
    <p class="note-pet">Ce calendrier compte ce que vous avez noté, vous deux. Il ne remplace pas l'avis d'un professionnel de la santé.</p>`;
  c.querySelector("#p").onclick = () => { state.enfSem--; redessin(); };
  c.querySelector("#n").onclick = () => { state.enfSem++; redessin(); };
}

/* ----- Éveil ----- */
const EVEIL = {
  "0 à 3 mois": ["Te rapprocher pour qu'il voie ton visage (environ 20 à 30 cm).", "Lui parler et lui chanter doucement pendant les soins.", "Lui montrer un objet contrasté (noir et blanc) et le bouger lentement.", "Le coucher sur le ventre, éveillé et surveillé, quelques minutes.", "Le promener dans tes bras ou en porte-bébé près d'une fenêtre."],
  "3 à 6 mois": ["Lui tendre un hochet à attraper.", "Jouer à « coucou » avec un tissu léger.", "Le coucher sur le dos sous un mobile ou un arche d'éveil.", "Lui lire un livre cartonné aux grandes images.", "Le laisser se regarder dans un miroir incassable."],
  "6 à 12 mois": ["Les idées pour cet âge s'ajouteront plus tard."]
};
const POUSSEES = [["vers 3 semaines", "poussée de croissance possible"], ["vers 6 semaines", "poussée de croissance possible"], ["vers 3 mois", "poussée de croissance possible"], ["vers 4 mois", "le sommeil peut changer"], ["vers 6 mois", "poussée de croissance possible"], ["8 à 10 mois", "le sommeil peut changer"], ["vers 12 mois", "le sommeil peut changer"]];
function tabEveil(c, e, m) {
  const cle = m < 3 ? "0 à 3 mois" : m < 6 ? "3 à 6 mois" : "6 à 12 mois";
  c.innerHTML = `<div class="lb">ACTIVITÉS D'ÉVEIL · ${cle.toUpperCase()}</div>
    <div class="blanc-liste">${EVEIL[cle].map((t) => `<p class="idee">${esc(t)}</p>`).join("")}</div>
    <div class="lb">POUSSÉES DE CROISSANCE ET SOMMEIL</div>
    <div class="bande-p">${POUSSEES.map(([q, t]) => `<div class="pas"><b>${q}</b><small>${t}</small></div>`).join("")}</div>
    <p class="note-pet">Ce sont des repères approximatifs, à confirmer : chaque bébé suit son propre rythme.</p>`;
}

/* ----- Santé ----- */
const ALIMENTS = ["œuf", "arachide", "lait de vache (yogourt)", "blé", "poisson", "soya", "sésame", "noix", "viande", "légumineuses", "fruit", "légume"];
function tabSante(c, e, m) {
  const id = e.id, car = vie(`carnet-${id}`, { medecin: [], med: [], souv: [], diver: [] });
  let h = "";
  if (m < 6) h += `<div class="lb">À PARLER AU MÉDECIN</div>
    <div class="blanc-liste">${(car.medecin || []).map((x) => `<button class="item-g" data-md="${x.id}"><span class="case-g ${x.fait ? "on" : ""}">${x.fait ? "✓" : ""}</span><span class="${x.fait ? "barre-t" : ""}">${esc(x.txt)}</span></button>`).join("") || `<p class="note-pet">Rien pour l'instant.</p>`}</div>
    <div class="ligne-i"><input class="in" id="mdt" maxlength="120" placeholder="Une question à poser"><button class="chip" id="mda">Ajouter</button></div>`;
  h += `<div class="lb">SUIVI MÉDICAL</div>
    <div class="blanc-liste">${(car.med || []).slice().reverse().map((x) => `<div class="ev"><span class="hr">${esc(x.date || "")}</span><span class="lib">${esc(x.txt)}</span><span class="rs pt">${esc(nomDe(x.par))}</span><button class="x" data-dm="${x.id}">×</button></div>`).join("") || `<p class="note-pet">Aucune note.</p>`}</div>
    <button class="bouton-clair" id="mnew">Ajouter une note de suivi (vaccin, visite, poids…)</button>`;
  if (m >= 4) h += `<div class="lb">DIVERSIFICATION ALIMENTAIRE</div>
    <div class="blanc-liste">${(car.diver || []).slice().reverse().map((x) => `<div class="ev"><span class="hr">${esc(x.date)}</span><span class="lib">${esc(x.nom)}${x.allergene ? " · allergène courant" : ""}${x.texture ? " · " + esc(x.texture) : ""}${x.note ? " · " + esc(x.note) : ""}</span><button class="x" data-dd="${x.id}">×</button></div>`).join("") || `<p class="note-pet">Aucun aliment noté.</p>`}</div>
    <div class="rang">${ALIMENTS.map((a) => `<button class="chip petit" data-al="${esc(a)}">${esc(a)}</button>`).join("")}<button class="chip petit" id="aut">Autre…</button></div>
    <p class="note-pet">Tu notes ce que ${esc(e.prenom)} a goûté et quand. Pas de miel, pas de sel ni de sucre ajoutés, pas de noix entières. Pour le reste, parle à ton professionnel de la santé.</p>`;
  const dents = tousEv(id).filter((x) => x.k === "dent");
  if (m >= 3 && m < 12) h += `<div class="lb">DENTS</div><p class="note-pet">${dents.length ? dents.length + " note" + (dents.length > 1 ? "s" : "") + " : " + dents.sort((a, b) => a.t - b.t).map((x) => iso(new Date(x.t))).join(", ") : "Aucune dent notée."}</p>`;
  c.innerHTML = h;
  const maj = (patch) => sauver(`carnet-${id}`, { ...car, ...patch }).then(redessin);
  c.querySelectorAll("[data-md]").forEach((b) => b.onclick = () => maj({ medecin: car.medecin.map((x) => x.id === b.dataset.md ? { ...x, fait: !x.fait } : x) }));
  const a = c.querySelector("#mda"); if (a) a.onclick = () => { const t = c.querySelector("#mdt").value.trim(); if (t) maj({ medecin: [...(car.medecin || []), { id: uid(), txt: t, fait: false }] }); };
  c.querySelector("#mnew").onclick = () => questionTexte("Note de suivi", "Ex. vaccins à 2 mois faits, 5,8 kg", (t) => t && maj({ med: [...(car.med || []), { id: uid(), txt: t, date: iso(), par: moi() }] }));
  c.querySelectorAll("[data-dm]").forEach((b) => b.onclick = () => maj({ med: car.med.filter((x) => x.id !== b.dataset.dm) }));
  c.querySelectorAll("[data-dd]").forEach((b) => b.onclick = () => maj({ diver: car.diver.filter((x) => x.id !== b.dataset.dd) }));
  const ajoutAl = (nom) => openFeuille(`<h2 class="hand">${esc(nom)}</h2>
    <div class="lb">TEXTURE</div><div class="rang">${["purée lisse", "purée texturée", "petits morceaux mous", "à croquer (fondant)"].map((t, i) => `<button class="chip ${i ? "" : "pick"}" data-tx="${t}">${t}</button>`).join("")}</div>
    <label class="champ" style="margin-top:12px"><span>Note (réaction, appréciation)</span><input id="an" maxlength="80"></label>
    <button class="bouton" id="aok">Noter</button>`, (f) => {
    let tx = "purée lisse";
    f.querySelectorAll("[data-tx]").forEach((b) => b.onclick = () => { tx = b.dataset.tx; f.querySelectorAll("[data-tx]").forEach((x) => x.classList.toggle("pick", x === b)); });
    f.querySelector("#aok").onclick = () => { f.remove(); maj({ diver: [...(car.diver || []), { id: uid(), nom, date: iso(), texture: tx, note: f.querySelector("#an").value.trim(), allergene: ["œuf", "arachide", "lait de vache (yogourt)", "blé", "poisson", "soya", "sésame", "noix"].includes(nom) }] }); };
  });
  c.querySelectorAll("[data-al]").forEach((b) => b.onclick = () => ajoutAl(b.dataset.al));
  const au = c.querySelector("#aut"); if (au) au.onclick = () => questionTexte("Quel aliment ?", "Ex. avocat", (t) => t && ajoutAl(t));
}

/* ----- Souvenirs (les photos restent sur cet appareil) ----- */
function tabSouvenirs(c, e) {
  const id = e.id, car = vie(`carnet-${id}`, { medecin: [], med: [], souv: [], diver: [] });
  c.innerHTML = `<div class="lb">SOUVENIRS DE ${esc(e.prenom.toUpperCase())}</div>
    ${(car.souv || []).slice().reverse().map((x) => `<div class="souv"><div class="rs pt">${esc(x.date)} · ${esc(nomDe(x.par))}</div><p>${esc(x.txt)}</p><div class="phs" data-ph="${x.id}"></div><button class="x" data-ds="${x.id}" aria-label="Retirer">×</button></div>`).join("") || `<p class="note-pet">Premier sourire, premier mot, première dent… note ce que tu veux garder.</p>`}
    <label class="champ" style="margin-top:12px"><span>Nouveau souvenir</span><input id="st" maxlength="200" placeholder="Ce qu'il s'est passé"></label>
    <label class="bouton-clair" style="display:block;text-align:center;line-height:48px">Ajouter une photo (facultatif)<input type="file" id="sp" accept="image/*" hidden></label><p class="note-pet" id="sn"></p>
    <button class="bouton" id="sok">Garder ce souvenir</button>
    <p class="note-pet">Les photos restent sur ce téléphone seulement (gratuit). Elles ne sont pas partagées avec ton partenaire et sont perdues si tu vides les données du site ou si tu changes de téléphone.</p>`;
  let fichier = null;
  c.querySelector("#sp").onchange = (ev) => { fichier = ev.target.files[0] || null; c.querySelector("#sn").textContent = fichier ? "Photo prête : " + fichier.name : ""; };
  c.querySelector("#sok").onclick = async () => {
    const t = c.querySelector("#st").value.trim(); if (!t && !fichier) return;
    const sid = uid();
    if (fichier) { try { await ajouterPhoto("souv-" + sid, fichier); } catch { toast("La photo n'a pas pu être gardée."); } }
    await sauver(`carnet-${id}`, { ...car, souv: [...(car.souv || []), { id: sid, txt: t, date: iso(), par: moi() }] }); redessin();
  };
  c.querySelectorAll("[data-ds]").forEach((b) => b.onclick = async () => { await toutesDe("souv-" + b.dataset.ds).catch(() => {}); await sauver(`carnet-${id}`, { ...car, souv: car.souv.filter((x) => x.id !== b.dataset.ds) }); redessin(); });
  c.querySelectorAll("[data-ph]").forEach(async (z) => { try { (await photosDe("souv-" + z.dataset.ph)).forEach((p) => { const im = document.createElement("img"); im.src = URL.createObjectURL(p.blob); im.alt = "Souvenir"; z.appendChild(im); }); } catch {} });
}

/* ----- Horaires (garderie, sieste, école, activités) ----- */
const quiOpts = () => [["moi", "Moi"], ...(partenaire() ? [["partenaire", "Mon partenaire"], ["deux", "Les deux"]] : [])];
const DJ = ["L", "M", "M", "J", "V", "S", "D"];
function tabHoraires(c, e, m) {
  const g = groupe(m), id = e.id, ecole = g === "grand";
  const h0 = ecole ? (e.ecole || {}) : (e.garderie || {});
  const H = { jours: h0.jours || [0, 1, 2, 3, 4], debut: h0.debut || (ecole ? "08:00" : "07:30"), fin: h0.fin || (ecole ? "15:30" : "16:30"), transport: h0.transport ?? 10, qui: h0.qui || "moi" };
  c.innerHTML = `<div class="lb">${ecole ? "HORAIRE D'ÉCOLE" : "HORAIRE DE GARDERIE"}</div>
    <div class="rang jours7">${DJ.map((j, i) => `<button class="chip ${H.jours.includes(i) ? "pick" : ""}" data-j="${i}">${j}</button>`).join("")}</div>
    <div class="deux-col"><label class="champ"><span>Arrivée</span><input class="in" type="time" id="hd" value="${H.debut}"></label><label class="champ"><span>Départ</span><input class="in" type="time" id="hf" value="${H.fin}"></label></div>
    <label class="champ"><span>Temps de transport (minutes, un sens)</span><input class="in" type="number" id="ht" inputmode="numeric" min="0" max="120" value="${H.transport}"></label>
    ${quiOpts().length > 1 ? `<div class="lb">QUI RECONDUIT</div><div class="rang">${quiOpts().map(([v, l]) => `<button class="chip ${H.qui === v ? "pick" : ""}" data-q="${v}">${l}</button>`).join("")}</div>` : ""}
    <button class="bouton" id="hok">Mettre dans l'agenda</button>
    <p class="note-pet">Le bloc se répète chaque semaine, avec le trajet aller et le retour.</p>`;
  c.querySelectorAll("[data-j]").forEach((b) => b.onclick = () => { const i = Number(b.dataset.j); H.jours = H.jours.includes(i) ? H.jours.filter((x) => x !== i) : [...H.jours, i].sort(); b.classList.toggle("pick"); });
  c.querySelectorAll("[data-q]").forEach((b) => b.onclick = () => { H.qui = b.dataset.q; c.querySelectorAll("[data-q]").forEach((x) => x.classList.toggle("pick", x === b)); });
  c.querySelector("#hok").onclick = async () => {
    H.debut = c.querySelector("#hd").value; H.fin = c.querySelector("#hf").value; H.transport = Number(c.querySelector("#ht").value) || 0;
    const a = hmIn(H.debut), b = hmIn(H.fin); if (a == null || b == null || b <= a || !H.jours.length) { toast("Vérifie les jours et les heures."); return; }
    await majEnfant(id, ecole ? { ecole: H } : { garderie: H });
    await blocCle(`horaire-${id}`, { title: `${ecole ? "École" : "Garderie"} de ${e.prenom}`, cat: "enfants", date: iso(), start: a, dur: b - a, ta: H.transport, tr: H.transport, rep: "semaine", days: H.jours, who: H.qui, fixe: true });
    toast("C'est dans ton agenda."); redessin();
  };
  let extra = "";
  if (g !== "bebe") {
    const sieste = e.sieste || [], para = e.para || [];
    if (g === "petit") extra += `<div class="lb">HORAIRE DE SIESTE</div>${sieste.map((s, i) => `<div class="ev"><span class="lib">${esc(s.debut)} à ${esc(s.fin)}</span><button class="x" data-ds="${i}">×</button></div>`).join("")}<div class="deux-col"><input class="in" type="time" id="sd" value="13:00"><input class="in" type="time" id="sf" value="15:00"></div><button class="bouton-clair" id="sa">Ajouter une sieste</button>`;
    extra += `<div class="lb">${ecole ? "ACTIVITÉS PARASCOLAIRES" : "ACTIVITÉS"}</div>${para.map((p) => `<div class="ev"><span class="hr">${JOURS_C[(p.jour + 1) % 7]}</span><span class="lib">${esc(p.titre)} · ${esc(p.debut)}</span><button class="x" data-dp="${p.id}">×</button></div>`).join("") || `<p class="note-pet">Aucune activité.</p>`}<button class="bouton-clair" id="pa">Ajouter une activité</button>`;
    if (ecole) extra += `<div class="lb">JOURNÉES PÉDAGOGIQUES</div>${(e.peda || []).map((d) => `<div class="ev"><span class="lib">${esc(d)}</span><button class="x" data-dg="${d}">×</button></div>`).join("")}<div class="ligne-i"><input class="in" type="date" id="pd"><button class="chip" id="pg">Ajouter</button></div>`;
  }
  c.insertAdjacentHTML("beforeend", extra);
  const sa = c.querySelector("#sa"); if (sa) sa.onclick = async () => { const s = { debut: c.querySelector("#sd").value, fin: c.querySelector("#sf").value }; const L = [...(e.sieste || []), s]; await majEnfant(id, { sieste: L }); await blocCle(`sieste-${id}-${L.length - 1}`, { title: `Sieste de ${e.prenom}`, cat: "enfants", date: iso(), start: hmIn(s.debut), dur: Math.max(15, hmIn(s.fin) - hmIn(s.debut)), rep: "jour", who: "any" }); redessin(); };
  c.querySelectorAll("[data-ds]").forEach((b) => b.onclick = async () => { const i = Number(b.dataset.ds); await blocCle(`sieste-${id}-${i}`, null); await majEnfant(id, { sieste: e.sieste.filter((_, j) => j !== i) }); redessin(); });
  const pa = c.querySelector("#pa"); if (pa) pa.onclick = () => openFeuille(`<h2 class="hand">Activité</h2><label class="champ"><span>Nom</span><input id="pt" maxlength="40"></label>
    <div class="lb">JOUR</div><div class="rang jours7">${DJ.map((j, i) => `<button class="chip ${i ? "" : "pick"}" data-pj="${i}">${j}</button>`).join("")}</div>
    <div class="deux-col"><label class="champ"><span>Début</span><input class="in" type="time" id="pd1" value="17:00"></label><label class="champ"><span>Fin</span><input class="in" type="time" id="pd2" value="18:00"></label></div>
    <button class="bouton" id="pok">Ajouter</button>`, (f) => {
    let j = 0; f.querySelectorAll("[data-pj]").forEach((b) => b.onclick = () => { j = Number(b.dataset.pj); f.querySelectorAll("[data-pj]").forEach((x) => x.classList.toggle("pick", x === b)); });
    f.querySelector("#pok").onclick = async () => {
      const t = f.querySelector("#pt").value.trim(), a = hmIn(f.querySelector("#pd1").value), b = hmIn(f.querySelector("#pd2").value); if (!t || a == null || b == null || b <= a) return;
      const p = { id: uid(), titre: t, jour: j, debut: f.querySelector("#pd1").value }; await majEnfant(id, { para: [...(e.para || []), p] });
      await blocCle(`para-${id}-${p.id}`, { title: `${t} (${e.prenom})`, cat: "enfants", date: iso(), start: a, dur: b - a, rep: "semaine", days: [j], fixe: true }); f.remove(); redessin();
    };
  });
  c.querySelectorAll("[data-dp]").forEach((b) => b.onclick = async () => { await blocCle(`para-${id}-${b.dataset.dp}`, null); await majEnfant(id, { para: e.para.filter((p) => p.id !== b.dataset.dp) }); redessin(); });
  const pg = c.querySelector("#pg"); if (pg) pg.onclick = async () => { const d = c.querySelector("#pd").value; if (!d) return; await majEnfant(id, { peda: [...(e.peda || []), d].sort() }); await blocCle(`peda-${id}-${d}`, { title: `Journée pédagogique (${e.prenom})`, cat: "enfants", date: d, start: null, dur: 60, rep: "non" }); redessin(); };
  c.querySelectorAll("[data-dg]").forEach((b) => b.onclick = async () => { await blocCle(`peda-${id}-${b.dataset.dg}`, null); await majEnfant(id, { peda: e.peda.filter((d) => d !== b.dataset.dg) }); redessin(); });
}

/* ----- Dodo : routine du coucher ----- */
export const ETAPES_DODO = [["Mettre le pyjama", "👕"], ["Se brosser les dents", "🪥"], ["Aller faire pipi", "🚽"], ["Choisir une histoire", "📖"], ["Câlin et bonne nuit", "🤗"]];
const routine = (e) => e.routine || { etapes: ETAPES_DODO.map(([txt, em]) => ({ id: uid(), txt, em })), coucher: "19:30", duree: 30 };
function tabDodo(c, e, m) {
  const R = routine(e), grand = m >= 60;
  const sauve = async () => { await majEnfant(e.id, { routine: R }); redessin(); };
  c.innerHTML = `<div class="lb">ROUTINE DU COUCHER</div>
    <div class="blanc-liste">${R.etapes.map((x, i) => `<div class="ev"><span class="em">${x.em || "⭐"}</span><span class="lib">${esc(x.txt)}</span><button class="x" data-u="${i}" aria-label="Monter">↑</button><button class="x" data-r="${i}" aria-label="Retirer">×</button></div>`).join("")}</div>
    <button class="bouton-clair" id="ea">Ajouter une étape</button>
    <div class="deux-col"><label class="champ"><span>Heure du coucher</span><input class="in" type="time" id="hc" value="${R.coucher}"></label><label class="champ"><span>Durée (minutes)</span><input class="in" type="number" id="du" inputmode="numeric" min="5" max="120" value="${R.duree}"></label></div>
    ${grand ? `<p class="rs">À ${R.duree} min de la routine, un message « Commence la routine de dodo » s'affiche dans l'appli à ${fmtH(hmIn(R.coucher) - R.duree)} (seulement si l'appli est ouverte).</p><button class="bouton" id="go">▶ Lancer la routine de ${esc(e.prenom)}</button>`
      : `<p class="note-pet">Avant 5 ans, c'est la version parent : une liste à suivre. À 5 ans, elle devient la routine guidée, avec le petit bonhomme qui dit « Bravo ! ».</p>`}
    <button class="bouton-clair" id="sv">Enregistrer</button>`;
  c.querySelectorAll("[data-u]").forEach((b) => b.onclick = () => { const i = Number(b.dataset.u); if (i > 0) { [R.etapes[i - 1], R.etapes[i]] = [R.etapes[i], R.etapes[i - 1]]; sauve(); } });
  c.querySelectorAll("[data-r]").forEach((b) => b.onclick = () => { R.etapes.splice(Number(b.dataset.r), 1); sauve(); });
  c.querySelector("#ea").onclick = () => questionTexte("Nouvelle étape", "Ex. ranger les toutous", (t) => { if (t) { R.etapes.push({ id: uid(), txt: t, em: "⭐" }); sauve(); } });
  const lire = () => { R.coucher = c.querySelector("#hc").value || R.coucher; R.duree = Number(c.querySelector("#du").value) || R.duree; };
  c.querySelector("#sv").onclick = () => { lire(); sauve(); toast("Routine enregistrée."); };
  const go = c.querySelector("#go"); if (go) go.onclick = async () => { lire(); await majEnfant(e.id, { routine: R }); ctx.state.dodo = { id: e.id, i: 0, mot: "", fini: false }; ctx.state.view = "dodo"; ctx.render(); };
}

/* ---------- Routine guidée de l'enfant (grands boutons, dessins, « Bravo ! ») ---------- */
const BRAVOS = ["Bravo !", "Super !", "Tu es formidable !", "Excellent !", "Génial !", "Wow, bien joué !"];
export function renderDodo($app) {
  arret(); const { state } = ctx, S = state.dodo, e = enfantPar(S && S.id);
  if (!e) { state.view = "enfants"; return ctx.render(); }
  const R = routine(e), v = version(ageMois(e.naiss)), n = R.etapes.length;
  if (S.fini) {
    $app.innerHTML = `<div class="dodo nuit"><div class="etoiles">${"⭐".repeat(n)}</div>${bonhomme(v, "bravo", 150)}<h1 class="hand">Bonne nuit, ${esc(e.prenom)} !</h1><p>Tu as fait ${n} étapes. Dors bien. 🌙</p><button class="gros" id="fin">Terminer</button></div>`;
    $app.querySelector("#fin").onclick = () => { state.view = "enfant"; state.enfTab = "dodo"; state.dodo = null; ctx.render(); };
    return;
  }
  const x = R.etapes[S.i];
  $app.innerHTML = `<div class="dodo"><div class="etoiles" aria-label="Étoiles gagnées">${"⭐".repeat(S.i)}${"☆".repeat(n - S.i)}</div>
    ${S.mot ? `<div class="bravo hand">${esc(S.mot)}</div>` : ""}${bonhomme(v, S.mot ? "bravo" : "content", 130)}
    <div class="grand-em">${x.em || "⭐"}</div><h1 class="hand">${esc(x.txt)}</h1>
    <button class="gros" id="fait">C'est fait !</button><button class="lien" id="sortir">Arrêter</button></div>`;
  $app.querySelector("#sortir").onclick = () => { state.view = "enfant"; state.enfTab = "dodo"; state.dodo = null; ctx.render(); };
  $app.querySelector("#fait").onclick = () => {
    S.mot = BRAVOS[Math.floor(Math.random() * BRAVOS.length)];
    if (S.i + 1 >= n) { S.fini = true; ctx.render(); return; }
    S.i++; ctx.render(); setTimeout(() => { if (state.dodo === S) { S.mot = ""; if (state.view === "dodo") ctx.render(); } }, 1600);
    if (navigator.vibrate) try { navigator.vibrate(60); } catch {}
  };
}
// Rappel dans l'appli : « Commence la routine de dodo » (jamais de notification appli fermée).
export function rappelDodo(rappels) {
  const n = new Date(), mn = n.getHours() * 60 + n.getMinutes(), d = iso(n);
  enfants().forEach((e) => {
    if (ageMois(e.naiss) < 60 || !e.routine) return;
    const t = hmIn(e.routine.coucher) - (e.routine.duree || 30), clef = "dodo" + e.id + d;
    if (mn >= t && mn <= t + 2 && !rappels[clef]) { rappels[clef] = 1; toast(`Commence la routine de dodo de ${e.prenom}.`); }
  });
}
