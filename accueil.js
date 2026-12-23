// Accueil : la journée (avec ou sans aide d'agenda), « + » rapide, menu.
import { ctx, esc, icone, openFeuille, barre, lierBarre, interrupteur, toast } from "./ctx.js";
import { JOURS, MOIS, catOf, suggestCat, iso, addDays, parseISO, fmtH, hmIn, hmOut, cap, dow0,
  dayItems, proposals, weekGoals, disposer, hauteur, PX, DEB, FIN, isDoneOn, itemDoneOn, isMulti } from "./data.js";

import { carteSouper, lierSouper } from "./menu.js";
import { pourMoi, invitationPour, refusPour, partenaire, nomDe, moi } from "./vie.js";
import { aideOn } from "./lancement.js";

const aujourdhui = () => iso();
const quandTxt = (d, t) => {
  const a = aujourdhui();
  const j = d === a ? "aujourd'hui" : d === addDays(a, 1) ? "demain" : JOURS[parseISO(d).getDay()];
  return `${j}, ${fmtH(t)}`;
};

/* ---------- Gestes sur les blocs ---------- */
export async function basculerFait(b, date) {
  const { api, state } = ctx; const fid = state.profile.familyId;
  if (b.rep && b.rep !== "non") {
    const l = new Set(b.doneDates || []); const etait = l.has(date); etait ? l.delete(date) : l.add(date);
    await api.updateBloc(fid, b.id, { doneDates: [...l], doneBy: { ...(b.doneBy || {}), [date]: etait ? null : state.user.uid } });
  } else await api.updateBloc(fid, b.id, { done: !b.done, doneBy: b.done ? null : state.user.uid });
}
export async function basculerItem(b, date, id) {
  const { api, state } = ctx; const fid = state.profile.familyId;
  if (b.rep && b.rep !== "non") {
    const m = { ...(b.itemsDone || {}) }; const l = new Set(m[date] || []); l.has(id) ? l.delete(id) : l.add(id); m[date] = [...l];
    await api.updateBloc(fid, b.id, { itemsDone: m });
  } else await api.updateBloc(fid, b.id, { items: (b.items || []).map((x) => x.id === id ? { ...x, done: !x.done } : x) });
}
export function ouvrirBloc(id, brouillon) { ctx.state.edit = brouillon || id; ctx.state.view = "bloc"; ctx.state.scrollTop = null; ctx.render(); }

async function accepter(p) {
  const { api, state } = ctx, fid = state.profile.familyId;
  const base = { cat: p.model.cat, date: p.date, ta: p.model.ta || 0, tr: p.model.tr || 0, inMonth: !!p.model.inMonth, rep: "non", who: "moi", rappel: !!p.model.rappel, note: p.model.note || "" };
  if (p.model.serie) { // une brassée = 3 blocs ; c'est le dernier (ranger) qui compte pour l'objectif de la semaine
    const L = p.model.serie;
    for (let i = 0; i < L.length; i++) {
      const s = L[i], dernier = i === L.length - 1;
      await api.addBloc(fid, state.user.uid, { ...base, title: `${s.t} : ${p.model.serieNom || ""}`.replace(/ : $/, ""), start: Math.min(1380 - s.d, p.start + s.off), dur: s.d, items: [], fromTemplate: dernier ? p.model.id : null, serieDe: p.model.id });
    }
  } else {
    await api.addBloc(fid, state.user.uid, { ...base, title: p.model.title, start: p.start, dur: p.dur, items: (p.model.items || []).map((x) => ({ ...x, done: false })), fromTemplate: p.model.id });
  }
  toast(`${p.model.title} : ${quandTxt(p.date, p.start)}.`);
}
async function plusTard(p) {
  await ctx.api.updateBloc(ctx.state.profile.familyId, p.model.id, { skips: [...(p.model.skips || []), p.date] });
}

/* ---------- En-tête ---------- */
function entete(titreDroite = "") {
  const { state } = ctx;
  const d = parseISO(state.date), estAuj = state.date === aujourdhui();
  return `
  <div class="entete">
    <div>
      <div class="date-h">${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}${estAuj ? " · aujourd'hui" : ""}</div>
      <h1 class="hand jour-h">${cap(JOURS[d.getDay()])}</h1>
    </div>
    <div class="boutons-h">
      <button class="rond-b" id="pts" aria-label="Menu">⋯</button>
      <button class="rond-b plein" id="plus" aria-label="Ajouter une chose à faire">+</button>
    </div>
  </div>
  <div class="jour-nav">
    <button class="fl" id="prec" aria-label="Jour précédent">‹</button>
    <span class="aide-nav">Glisse pour changer de jour</span>
    ${state.date !== aujourdhui() ? `<button class="chip petit" id="auj">Aujourd'hui</button>` : ""}
    <button class="fl" id="suiv" aria-label="Jour suivant">›</button>
  </div>`;
}
function lierEntete(root) {
  const { state } = ctx;
  const aller = (n) => { state.date = addDays(state.date, n); state.scrollTop = null; ctx.render(); };
  root.querySelector("#prec").onclick = () => aller(-1);
  root.querySelector("#suiv").onclick = () => aller(1);
  const a = root.querySelector("#auj"); if (a) a.onclick = () => { state.date = aujourdhui(); state.scrollTop = null; ctx.render(); };
  root.querySelector("#plus").onclick = () => openAjout();
  root.querySelector("#pts").onclick = () => openMenu();
  // Glisser horizontalement hors de la grille change de jour.
  let x0 = null, y0 = null;
  const zone = root.querySelector(".page");
  zone.addEventListener("touchstart", (e) => { if (e.target.closest(".defile,.plateau,.jrn")) { x0 = null; return; } x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  zone.addEventListener("touchend", (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.6) aller(dx < 0 ? 1 : -1);
  }, { passive: true });
}

/* ---------- Invitations du partenaire ---------- */
function carteInvitations() {
  const { state } = ctx; const inv = state.blocs.filter(invitationPour), ref = state.blocs.filter(refusPour);
  if (!inv.length && !ref.length) return "";
  const quand = (b) => (b.date ? `${b.date === aujourdhui() ? "aujourd'hui" : b.date}${Number.isInteger(b.start) ? ", " + fmtH(b.start) : ""}` : "à placer");
  return `<div class="propose-carte inv"><div class="etiq">${inv.length ? "INVITATION DE " + esc(nomDe(inv[0].owner).toUpperCase()) : "RÉPONSE"}</div>
    ${inv.map((b) => `<div class="pt">${esc(b.title)} <span>· ${quand(b)}</span></div><div class="deux-b"><button class="bt plein" data-ia="${b.id}">Accepter</button><button class="bt" data-ic="${b.id}">Changer l'heure</button><button class="bt" data-ir="${b.id}">Refuser</button></div>`).join("")}
    ${ref.map((b) => `<div class="pt">${esc(b.title)} <span>· refusé</span></div><div class="deux-b"><button class="bt" data-iv="${b.id}">OK</button></div>`).join("")}</div>`;
}
function lierInvitations(root) {
  const { state, api } = ctx, fid = state.profile.familyId, me = state.user.uid;
  const rep = (id, v) => { const b = state.blocs.find((x) => x.id === id); return api.updateBloc(fid, id, { inv: { ...(b.inv || {}), [me]: v } }); };
  root.querySelectorAll("[data-ia]").forEach((x) => x.onclick = async () => { await rep(x.dataset.ia, "ok"); toast("C'est accepté."); });
  root.querySelectorAll("[data-ir]").forEach((x) => x.onclick = async () => { await rep(x.dataset.ir, "non"); toast("C'est refusé."); });
  root.querySelectorAll("[data-ic]").forEach((x) => x.onclick = async () => { await rep(x.dataset.ic, "ok"); ouvrirBloc(x.dataset.ic); });
  root.querySelectorAll("[data-iv]").forEach((x) => x.onclick = () => api.updateBloc(fid, x.dataset.iv, { refusVu: true }));
}

/* ---------- Accueil ---------- */
export function renderAccueil($app) {
  const old = document.querySelector(".page"); if (old) ctx.state.scrollTop = old.scrollTop;
  (ctx.state.profile.aide === false ? sansAgenda : avecAgenda)($app);
}

function semaineBarres(blocs) {
  const g = weekGoals(blocs, aujourdhui(), pourMoi);
  if (!g.length) return `<p class="note-pet">Quand tu crées un bloc « plusieurs fois par semaine », tu vois ici ce qu'il reste à faire.</p>`;
  return `<div class="trois">${g.map((x) => `
    <div class="mini"><span class="t">${esc(x.titre)}</span><span class="c">${x.done} sur ${x.goal}</span>
    <div class="barre-p"><div style="width:${Math.min(100, Math.round(100 * x.done / x.goal))}%"></div></div></div>`).join("")}</div>`;
}

function avecAgenda($app) {
  const { state } = ctx; const d = state.date;
  const items = dayItems(state.blocs, d);
  const timed = items.filter((x) => x.start != null && !x.multi);
  const multi = items.filter((x) => x.multi);
  const libres = items.filter((x) => x.start == null && !x.multi);
  const backlog = state.blocs.filter((b) => b.aplacer && !b.date && pourMoi(b));
  const props = proposals(state.blocs, aujourdhui(), aujourdhui(), pourMoi);
  const p = props[0];

  let grille = "";
  for (let m = DEB; m <= FIN; m += 60) {
    const top = Math.round((m - DEB) * PX);
    grille += `<div class="ligne" style="top:${top}px"></div><span class="heure" style="top:${Math.max(0, top - 8)}px">${m / 60} h</span>`;
  }
  const pos = (m) => Math.round((Math.max(m, DEB) - DEB) * PX);
  let trajets = "";
  timed.forEach((x) => {
    if (x.ta) trajets += `<div class="trajet" style="top:${pos(x.start - x.ta)}px;height:${Math.max(14, Math.round(x.ta * PX))}px">Trajet aller · ${x.ta} min</div>`;
    if (x.tr) trajets += `<div class="trajet" style="top:${pos(x.start + x.dur)}px;height:${Math.max(14, Math.round(x.tr * PX))}px">Retour · ${x.tr} min</div>`;
  });
  const blocs = disposer(timed.filter((x) => x.start >= DEB - 60 && x.start < FIN)).map(({ it: x, c, n }) => {
    const k = catOf(x.b.cat), h = hauteur(x.dur), large = h >= 44;
    const sous = `${fmtH(x.start)} · ${x.dur} min`;
    const nb = (x.b.items || []).length, nf = (x.b.items || []).filter((i) => itemDoneOn(x.b, d, i.id)).length;
    return `<div class="tb ${x.done ? "fait" : ""}" data-bloc="${x.b.id}" data-drag="${x.b.id}" role="button" tabindex="0"
      aria-label="${esc(x.b.title)}, ${sous}" style="top:${pos(x.start)}px;height:${h}px;background:${k.bg};left:calc(44px + (100% - 48px) * ${c} / ${n});width:calc((100% - 48px) / ${n} - 4px)">
      <span class="rond" data-done="${x.b.id}" role="checkbox" aria-checked="${x.done}" aria-label="Fait : ${esc(x.b.title)}">${x.done ? "✓" : icone(x.b.cat)}</span>
      <span class="tx"><b>${esc(x.b.title)}</b>${large ? `<small>${sous}${nb ? ` · ${nf}/${nb}` : ""}</small>` : ""}</span>${x.b.rappel ? `<span class="cloche" aria-label="Rappel">🔔</span>` : ""}</div>`;
  }).join("");
  let prop = "";
  props.filter((q) => q.date === d).forEach((q) => {
    prop += `<div class="tb propose" style="top:${pos(q.start)}px;height:${hauteur(q.dur)}px;left:44px;width:calc(100% - 48px)" aria-label="Proposé : ${esc(q.model.title)}"><span class="tx"><b>${esc(q.model.title)}</b><small>Proposé · ${fmtH(q.start)}</small></span></div>`;
  });
  let maintenant = "";
  if (d === aujourdhui()) {
    const n = new Date(), mn = n.getHours() * 60 + n.getMinutes();
    if (mn >= DEB && mn <= FIN) maintenant = `<div class="now" style="top:${pos(mn)}px"></div>`;
  }
  const bandeau = multi.length ? `<div class="bandeaux">${multi.map((x) => `<button class="bande" data-bloc="${x.b.id}" style="background:${x.b.bandColor || catOf(x.b.cat).color}">${esc(x.b.title)}</button>`).join("")}</div>` : "";
  const aPlacer = [...libres.map((x) => ({ b: x.b, done: x.done })), ...backlog.map((b) => ({ b, done: false }))];
  const plateau = `
    <div class="plateau" data-plateau>
      <div class="etiq">À PLACER · glisse dans ta journée</div>
      <div class="puces">${aPlacer.length ? aPlacer.map((x) => {
        const k = catOf(x.b.cat);
        return `<button class="puce ${x.done ? "fait" : ""}" data-drag="${x.b.id}" data-bloc="${x.b.id}" style="background:${k.bg}" aria-label="${esc(x.b.title)}, à glisser dans la journée">${icone(x.b.cat, 16)}<span>${esc(x.b.title)}</span></button>`;
      }).join("") : `<span class="tout-place">Tout est placé.</span>`}</div>
      <p class="indice" id="indice" role="status"></p>
    </div>`;
  const carteProp = p ? `
    <div class="propose-carte">
      <div class="etiq">PROPOSÉ POUR TOI</div>
      <div class="pt">${esc(p.model.title)} · ${p.dur} min <span>· ${quandTxt(p.date, p.start)}</span></div>
      <div class="ps">Ton agenda est libre à ce moment-là.</div>
      <div class="deux-b"><button class="bt plein" id="acc">Accepter</button><button class="bt" id="tard">Plus tard</button></div>
    </div>` : "";

  $app.innerHTML = `
  <div class="page">
    ${entete()}
    ${state.date === iso() ? carteSouper() : ""}
    ${carteInvitations()}
    ${carteProp}
    ${bandeau}
    <div class="defile" id="defile"><div class="jrn" style="height:${Math.round((FIN - DEB) * PX) + 24}px">${grille}${trajets}${blocs}${prop}${maintenant}${items.length ? "" : `<div class="vide-j hand">Journée libre</div>`}</div></div>
    ${plateau}
    <div class="etiq sem">CE QU'IL RESTE CETTE SEMAINE</div>
    ${semaineBarres(state.blocs)}
    <div style="height:84px"></div>
  </div>
  ${barre("home")}`;
  const root = $app;
  lierEntete(root); lierBarre(root); lierSouper(root); lierInvitations(root);
  if (p) { root.querySelector("#acc").onclick = () => accepter(p); root.querySelector("#tard").onclick = () => plusTard(p); }
  const sc = root.querySelector("#defile");
  const page = root.querySelector(".page");
  if (state.scrollTop != null) page.scrollTop = state.scrollTop;
  const cible = d === aujourdhui() ? (() => { const n = new Date(); return n.getHours() * 60 + n.getMinutes() - 90; })() : 450;
  if (state.tlTop == null || state.tlDate !== d) { sc.scrollTop = Math.max(0, Math.round((cible - DEB) * PX)); state.tlTop = sc.scrollTop; state.tlDate = d; }
  else sc.scrollTop = state.tlTop;
  sc.addEventListener("scroll", () => { state.tlTop = sc.scrollTop; }, { passive: true });
  lierGestes(root, d);
}

/* ---------- Glisser-déposer + touche ---------- */
function lierGestes(root, d) {
  const { state, api } = ctx;
  const indice = (t) => { const e = root.querySelector("#indice"); if (e) e.textContent = t; };
  root.querySelectorAll("[data-done]").forEach((el) => el.addEventListener("click", (e) => {
    e.stopPropagation(); const b = state.blocs.find((x) => x.id === el.dataset.done); if (b) basculerFait(b, d);
  }));
  root.querySelectorAll("[data-bande],.bande").forEach((el) => el.addEventListener("click", () => ouvrirBloc(el.dataset.bloc)));
  let drag = null;
  const bloquerDefilement = (e) => { if (drag && drag.actif) e.preventDefault(); };
  document.addEventListener("touchmove", bloquerDefilement, { passive: false });
  root.querySelectorAll("[data-drag]").forEach((el) => {
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrirBloc(el.dataset.bloc); } });
    el.addEventListener("pointerdown", (e) => {
      if (e.target.closest("[data-done]") || (e.button != null && e.button > 0)) return;
      const r = el.getBoundingClientRect();
      const dansPlateau = !!el.closest("[data-plateau]");
      drag = { id: el.dataset.drag, el, x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height, actif: false, plateau: dansPlateau, pid: e.pointerId, t: Date.now() };
      // Au toucher, un bloc déjà placé se glisse après un appui d'une demi-seconde (sinon on fait défiler la journée).
      if (e.pointerType === "touch" && !dansPlateau) drag.timer = setTimeout(() => { if (drag && !drag.actif) debut(); }, 450);
    });
  });
  function debut() {
    if (!drag || drag.actif) return;
    drag.actif = true; clearTimeout(drag.timer);
    const b = state.blocs.find((x) => x.id === drag.id);
    const f = document.createElement("div");
    f.className = "fantome"; f.textContent = b ? b.title : "";
    f.style.cssText = `width:${Math.round(drag.w)}px;height:${Math.round(drag.h)}px;background:${b ? catOf(b.cat).bg : "#eee"}`;
    document.body.appendChild(f); drag.f = f; drag.el.style.opacity = ".35";
    try { drag.el.setPointerCapture(drag.pid); } catch {}
    place(drag.x0, drag.y0);
  }
  function place(x, y) { if (drag.f) { drag.f.style.left = Math.round(x - drag.dx) + "px"; drag.f.style.top = Math.round(y - drag.dy) + "px"; } }
  const move = (e) => {
    if (!drag) return;
    if (!drag.actif) {
      const dist = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0);
      if (e.pointerType === "touch" && !drag.plateau) { if (dist > 10) { clearTimeout(drag.timer); drag = null; } return; }
      if (dist > 8) debut(); else return;
    }
    place(e.clientX, e.clientY);
    const sc = root.querySelector("#defile"), r = sc.getBoundingClientRect();
    if (e.clientY > r.top && e.clientY < r.top + 34) sc.scrollTop -= 9; else if (e.clientY < r.bottom && e.clientY > r.bottom - 34) sc.scrollTop += 9;
  };
  const fin = async (e) => {
    if (!drag) return;
    const dg = drag; drag = null; clearTimeout(dg.timer);
    if (!dg.actif) { if (Date.now() - dg.t < 600) ouvrirBloc(dg.id); return; }
    dg.f.remove(); dg.el.style.opacity = "";
    const b = state.blocs.find((x) => x.id === dg.id); if (!b) return;
    const jrn = root.querySelector(".jrn"), sc = root.querySelector("#defile");
    const pl = root.querySelector("[data-plateau]").getBoundingClientRect();
    const sr = sc.getBoundingClientRect(), jr = jrn.getBoundingClientRect();
    const dansPlateau = e.clientY >= pl.top && e.clientY <= pl.bottom;
    const dansGrille = e.clientY >= sr.top && e.clientY <= sr.bottom && e.clientX >= sr.left && e.clientX <= sr.right;
    const fid = state.profile.familyId;
    if (dansPlateau) {
      if (Number.isInteger(b.start) && !(b.rep && b.rep !== "non")) { await api.updateBloc(fid, b.id, { start: null }); indice(`${b.title} est revenu dans la liste.`); }
      return;
    }
    if (!dansGrille) return;
    let start = DEB + Math.round(((e.clientY - dg.dy) - jr.top) / PX / 15) * 15;
    start = Math.max(DEB, Math.min(FIN - 15, start));
    const patch = { start };
    if (!b.date) { patch.date = d; patch.aplacer = false; }
    else if (!(b.rep && b.rep !== "non") && b.date !== d && !isMulti(b)) patch.date = d;
    await api.updateBloc(fid, b.id, patch);
    toast(`${b.title} : ${fmtH(start)}.`);
  };
  document.addEventListener("pointermove", move);
  document.addEventListener("pointerup", fin);
  document.addEventListener("pointercancel", fin);
  // On nettoie les écouteurs au prochain dessin.
  const nettoie = () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", fin); document.removeEventListener("pointercancel", fin); document.removeEventListener("touchmove", bloquerDefilement); };
  (window.__nettoie || []).forEach((f) => f()); window.__nettoie = [nettoie];
}

/* ---------- Accueil sans aide d'agenda ---------- */
function sansAgenda($app) {
  const { state } = ctx; const d = state.date;
  const items = dayItems(state.blocs, d);
  const calendrier = items.filter((x) => x.multi || (x.start != null && ["travail", "rdv"].includes(x.b.cat)));
  const taches = items.filter((x) => !calendrier.includes(x));
  const backlog = state.blocs.filter((b) => b.aplacer && !b.date && pourMoi(b)).map((b) => ({ b, date: d, start: null, dur: b.dur || 30, done: !!b.done }));
  const cartes = [...taches, ...backlog];
  state.ouvert = state.ouvert || {};
  const cal = calendrier.length ? `<div class="blanc-liste">${calendrier.sort((a, b) => (a.start ?? 0) - (b.start ?? 0)).map((x, i) => `
    <button class="ligne-cal" data-bloc="${x.b.id}" style="${i ? "border-top:1px solid #F1E9DE" : ""}"><span class="barre-c" style="background:${catOf(x.b.cat).color}"></span><span class="lib">${esc(x.b.title)}</span>
    <span class="hr">${x.multi ? "Période" : `${fmtH(x.start)} à ${fmtH(x.start + x.dur)}`}</span></button>`).join("")}</div>`
    : `<p class="note-pet">Rien dans ton calendrier aujourd'hui.</p>`;
  const lignes = cartes.map((x) => {
    const b = x.b, its = b.items || [], n = its.length, nf = its.filter((i) => itemDoneOn(b, d, i.id)).length;
    const entier = n === 0 ? x.done : nf === n, ouvert = state.ouvert[b.id];
    const k = catOf(b.cat);
    return `<div class="gr">
      <button class="carte-g" data-g="${b.id}" aria-expanded="${!!ouvert}" style="background:${entier ? "#DCE9D5" : k.bg};opacity:${entier ? .75 : 1}">
        <span class="gt"><b>${esc(b.title)}</b><small>${x.dur ? `${x.dur} min` : ""}${n ? ` · ${n} petites tâches` : ""}</small></span>
        <span class="gc">${n ? `${nf} sur ${n}` : entier ? "Fait" : ""}</span></button>
      ${ouvert ? its.map((i) => { const on = itemDoneOn(b, d, i.id); return `<button class="item-g" data-item="${b.id}|${i.id}"><span class="case-g ${on ? "on" : ""}">${on ? "✓" : ""}</span><span class="${on ? "barre-t" : ""}">${esc(i.label)}</span></button>`; }).join("") : ""}
    </div>`;
  }).join("");
  $app.innerHTML = `
  <div class="page">
    ${entete()}
    ${state.date === iso() ? carteSouper() : ""}
    ${carteInvitations()}
    <div class="etiq sem">DANS TON CALENDRIER</div>${cal}
    <div class="etiq sem">À FAIRE</div>
    ${lignes || `<p class="note-pet">Rien à faire ce jour-là. Touche le « + » pour ajouter quelque chose.</p>`}
    <div class="etiq sem">CE QU'IL RESTE CETTE SEMAINE</div>
    ${semaineBarres(state.blocs)}
    <button class="bouton-clair" id="agenda">Voir mon agenda ›</button>
    <p class="note-pet c">Les tâches n'ont pas d'heure imposée. Ton calendrier, lui, est toujours là.</p>
    <div style="height:84px"></div>
  </div>
  ${barre("home")}`;
  lierEntete($app); lierBarre($app); lierSouper($app); lierInvitations($app);
  const page = $app.querySelector(".page"); if (state.scrollTop != null) page.scrollTop = state.scrollTop;
  $app.querySelector("#agenda").onclick = () => { state.view = "semaine"; ctx.render(); };
  $app.querySelectorAll(".ligne-cal").forEach((b) => b.onclick = () => ouvrirBloc(b.dataset.bloc));
  $app.querySelectorAll("[data-g]").forEach((b) => b.onclick = () => {
    const bl = state.blocs.find((x) => x.id === b.dataset.g);
    if ((bl.items || []).length) { state.ouvert[bl.id] = !state.ouvert[bl.id]; ctx.render(); }
    else if (bl.date) basculerFait(bl, d); else ctx.api.updateBloc(state.profile.familyId, bl.id, { done: !bl.done });
  });
  $app.querySelectorAll("[data-item]").forEach((b) => b.onclick = () => {
    const [bid, iid] = b.dataset.item.split("|"); const bl = state.blocs.find((x) => x.id === bid); basculerItem(bl, d, Number(iid) || iid);
  });
}

/* ---------- « + » : ajout rapide ---------- */
export function openAjout() {
  const { state, api } = ctx;
  const plusieurs = (state.family?.members || []).length > 1;
  const S = { quand: 0, qui: 0, opt: false, dur: 15, epi: false };
  const DURS = [5, 15, 30, 60];
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  openFeuille(`
    <h2 class="hand">Ajouter une chose à faire</h2>
    <div class="ligne-i"><input id="qa" type="text" autocomplete="off" maxlength="120" placeholder="Ex. Appeler la garderie" aria-label="Quoi ?">
      ${SR ? `<button class="micro" id="mic" aria-label="Dicter avec la voix" type="button">🎤</button>` : ""}</div>
    <div class="lb">C'EST POUR QUAND ?</div>
    <div class="rang" id="quand"><button class="chip pick" data-q="0">Aujourd'hui</button><button class="chip" data-q="1">À placer plus tard</button></div>
    <p class="rs" id="qhint">Elle apparaît dans ta journée, sans heure précise.</p>
    ${plusieurs ? `<div class="lb">POUR QUI ?</div>
    <div class="rang" id="qui"><button class="chip pick" data-w="0">Moi</button><button class="chip" data-w="1">Mon partenaire</button><button class="chip" data-w="2">Nous deux</button></div>
    <p class="rs" id="whint" hidden>Ton partenaire recevra une invitation. Il pourra accepter, changer l'heure ou refuser.</p>` : ""}
    <button class="chip large" id="opt" aria-pressed="false" type="button"><span>Ajouter une heure ou une durée (facultatif)</span><span id="sig">+</span></button>
    <div id="optc" hidden>
      <div class="rang">${DURS.map((m) => `<button class="chip ${m === 15 ? "pick" : ""}" data-d="${m}">${m < 60 ? m + " min" : "1 h"}</button>`).join("")}</div>
      <label class="lb" for="ah" style="display:block;margin-top:8px">HEURE (FACULTATIF)</label><input class="in" type="time" id="ah">
    </div>
    <label class="coche"><input type="checkbox" id="epi"><span>Mettre aussi sur la liste d'épicerie</span></label>
    <button class="bouton" id="ok">Ajouter</button>
    <p class="rs c" id="msg" role="status"></p>
    <button class="lien" id="plus-det" type="button">Plus de détails : créer un bloc complet</button>`, (f) => {
    const q = (s) => f.querySelector(s);
    const input = q("#qa"); input.focus();
    f.querySelectorAll("[data-q]").forEach((b) => b.onclick = () => {
      S.quand = Number(b.dataset.q); f.querySelectorAll("[data-q]").forEach((x) => x.classList.toggle("pick", x === b));
      q("#qhint").textContent = S.quand === 0 ? "Elle apparaît dans ta journée, sans heure précise." : "Elle va dans « À placer ». Tu la glisses plus tard dans ta journée.";
    });
    f.querySelectorAll("[data-w]").forEach((b) => b.onclick = () => {
      S.qui = Number(b.dataset.w); f.querySelectorAll("[data-w]").forEach((x) => x.classList.toggle("pick", x === b)); q("#whint").hidden = S.qui === 0;
    });
    q("#opt").onclick = () => { S.opt = !S.opt; q("#optc").hidden = !S.opt; q("#sig").textContent = S.opt ? "–" : "+"; q("#opt").setAttribute("aria-pressed", S.opt); };
    f.querySelectorAll("[data-d]").forEach((b) => b.onclick = () => { S.dur = Number(b.dataset.d); f.querySelectorAll("[data-d]").forEach((x) => x.classList.toggle("pick", x === b)); });
    q("#epi").onchange = (e) => { S.epi = e.target.checked; };
    const mic = q("#mic");
    if (mic && SR) mic.onclick = () => {
      const r = new SR(); r.lang = "fr-CA"; r.interimResults = false;
      r.onresult = (ev) => { input.value = ev.results[0][0].transcript; };
      r.onerror = () => { q("#msg").textContent = "Je n'ai pas pu t'entendre. Tu peux écrire à la place."; };
      try { r.start(); q("#msg").textContent = "Je t'écoute…"; } catch {}
    };
    const base = () => {
      const title = input.value.trim(); if (!title) { q("#msg").textContent = "Écris d'abord ce que tu as à faire."; input.focus(); return null; }
      const heure = hmIn(q("#ah").value);
      return {
        title, cat: suggestCat(title) || "maison", dur: S.dur, rep: "non", inMonth: false, ta: 0, tr: 0, items: [], note: "", rappel: false,
        who: S.qui === 0 ? "moi" : S.qui === 1 ? "partenaire" : "deux", invite: S.qui > 0, epicerie: S.epi,
        ...(S.quand === 1 ? { aplacer: true, date: "", start: null } : { date: state.date, start: S.opt && heure != null ? heure : null })
      };
    };
    q("#ok").onclick = async () => {
      const b = base(); if (!b) return;
      await api.addBloc(state.profile.familyId, state.user.uid, b);
      q("#msg").textContent = "C'est ajouté."; input.value = ""; input.focus();
      setTimeout(() => { f.remove(); ctx.render(); }, 500);
    };
    input.onkeydown = (e) => { if (e.key === "Enter") q("#ok").click(); };
    q("#plus-det").onclick = () => {
      const b = base(); f.remove(); if (!b) return;
      ouvrirBloc(null, { ...b, _nouveau: true });
    };
  });
}

/* ---------- Menu (3 points) ---------- */
export function openMenu() {
  const { state, api } = ctx;
  const avec = state.profile.aide !== false, seul = (state.family?.members || []).length < 2;
  openFeuille(`
    <h2 class="hand">Menu</h2>
    ${interrupteur("aide", avec, "Aide d'agenda", avec ? "Ta journée en blocs, avec les blocs à glisser." : "Une simple liste de ce qu'il y a à faire.")}
    <div class="menu">
      ${aideOn("repas") ? `<button id="vmenu">Menu de la semaine</button>` : ""}
      ${aideOn("epicerie") ? `<button id="vepi">Liste d'épicerie</button>` : ""}
      <button id="vtemps">Le temps passé</button>
      <button id="vannee">Ton année en famille</button>
      ${seul ? `<button id="vinv">Inviter mon partenaire</button>` : ""}
      <button id="vreg">Réglages</button>
      <button id="vq">Questionnaire</button>
    </div>
    ${ctx.demo ? `<p class="mention">(Mode démonstration)</p>` : ""}`, (f) => {
    const va = (v) => () => { f.remove(); state.scrollTop = null; state.view = v; ctx.render(); };
    f.querySelector("#aide").onclick = async () => {
      state.profile = { ...state.profile, aide: !avec };
      await api.updateProfile(state.user.uid, { aide: !avec });
      f.remove(); ctx.render();
    };
    const lie = (id, fn) => { const e = f.querySelector(id); if (e) e.onclick = fn; };
    lie("#vmenu", () => { f.remove(); state.menuWk = null; state.menuDay = null; state.view = "menu"; ctx.render(); });
    lie("#vepi", va("epicerie")); lie("#vtemps", va("temps")); lie("#vannee", va("annee")); lie("#vreg", va("reglages"));
    lie("#vinv", () => { f.remove(); state.view = "reglages"; state.ouvrirInvitation = true; ctx.render(); });
    lie("#vq", () => { f.remove(); state.qMode = "index"; state.view = "quest"; ctx.render(); });
  });
}
