// Temps passé (par personne) et récap « Ton année en famille ».
import { ctx, esc, barre } from "./ctx.js";
import { iso, addDays, weekStart, parseISO, dayItems, catOf, MOIS, CATS } from "./data.js";
import { vie, moi, nomDe, partenaire, enfants, tousEv, nbAdultes } from "./vie.js";
import { bonhomme } from "./enfants.js";

const heures = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`);
// Qui a fait ce bloc ? La personne qui l'a coché ; à défaut, celle qui l'a créé.
const faitPar = (b, d) => ((b.rep && b.rep !== "non") ? (b.doneBy || {})[d] : b.doneBy) || b.owner || moi();
export function tempsPasse(pers, debut, fin) {
  const { state } = ctx, par = {}, nb = {}; let total = 0, n = 0;
  for (let d = debut; d <= fin; d = addDays(d, 1)) {
    dayItems(state.blocs, d).forEach((x) => {
      if (!x.done || x.multi || faitPar(x.b, d) !== pers) return;
      const m = x.b.dur || x.dur || 0; par[x.b.cat] = (par[x.b.cat] || 0) + m; nb[x.b.cat] = (nb[x.b.cat] || 0) + 1; total += m; n++;
    });
  }
  return { par, nb, total, n };
}
export function renderTemps($app) {
  const { state } = ctx; const part = partenaire();
  state.tpPers = state.tpPers || moi(); state.tpPer = state.tpPer || "sem"; if (!part) state.tpPers = moi();
  const aujourdhui = iso(); const d0 = state.tpPer === "sem" ? weekStart(aujourdhui) : aujourdhui.slice(0, 8) + "01";
  const d1 = state.tpPer === "sem" ? addDays(d0, 6) : iso(new Date(parseISO(d0).getFullYear(), parseISO(d0).getMonth() + 1, 0));
  const T = tempsPasse(state.tpPers, d0, d1), max = Math.max(1, ...Object.values(T.par));
  $app.innerHTML = `<div class="page"><div class="entete"><div><button class="lien g" id="ret">‹ Retour</button><h1 class="hand jour-h">Le temps passé</h1></div></div>
    ${part ? `<div class="onglets-e"><button class="chip ${state.tpPers === moi() ? "pick" : ""}" data-p="${moi()}">Moi</button><button class="chip ${state.tpPers === part ? "pick" : ""}" data-p="${part}">${esc(nomDe(part))}</button></div>` : ""}
    <div class="onglets-e"><button class="chip petit ${state.tpPer === "sem" ? "pick" : ""}" data-r="sem">Cette semaine</button><button class="chip petit ${state.tpPer === "mois" ? "pick" : ""}" data-r="mois">Ce mois-ci</button></div>
    <div class="gros-n">${heures(T.total)}</div><p class="rs c">${T.n} chose${T.n > 1 ? "s" : ""} faite${T.n > 1 ? "s" : ""} (seulement les blocs cochés)</p>
    ${Object.entries(T.par).sort((a, b) => b[1] - a[1]).map(([c, m]) => `<div class="tp"><span>${esc(catOf(c).nom)}</span><div class="barre-p"><div style="width:${Math.round(100 * m / max)}%;background:${catOf(c).color}"></div></div><b>${heures(m)}</b></div>`).join("") || `<p class="note-pet">Rien de coché pour l'instant. Quand tu coches un bloc fait, le temps s'ajoute ici.</p>`}
    <p class="note-pet">Le temps compté est la durée prévue du bloc, et pour un souper, le temps de la recette (la mijoteuse compte pour 25 minutes de travail). Pour les blocs cochés avant cette version, c'est la personne qui a créé le bloc.</p><div style="height:84px"></div></div>`;
  $app.querySelector("#ret").onclick = () => { state.view = "home"; ctx.render(); };
  $app.querySelectorAll("[data-p]").forEach((b) => b.onclick = () => { state.tpPers = b.dataset.p; ctx.render(); });
  $app.querySelectorAll("[data-r]").forEach((b) => b.onclick = () => { state.tpPer = b.dataset.r; ctx.render(); });
}

export function renderAnnee($app) {
  const { state } = ctx; const an = state.anneeVue || new Date().getFullYear();
  const d0 = `${an}-01-01`, d1 = `${an}-12-31`;
  let n = 0, min = 0; const parCat = {}, jours = new Set();
  const fin = d1 < iso() ? d1 : iso();
  for (let d = d0; d <= fin; d = addDays(d, 1)) dayItems(state.blocs, d).forEach((x) => { if (x.done && !x.multi) { n++; const m = x.b.dur || 0; min += m; parCat[x.b.cat] = (parCat[x.b.cat] || 0) + m; jours.add(d); } });
  const top = Object.entries(parCat).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const semaines = Object.keys(state.repas || {}).filter((k) => k.startsWith(String(an)) && /^\d{4}-\d\d-\d\d$/.test(k)).length;
  const kids = enfants().map((e) => {
    const ev = tousEv(e.id).filter((x) => new Date(x.t).getFullYear() === an), car = vie(`carnet-${e.id}`, { souv: [], med: [], diver: [] });
    return { e, couches: ev.filter((x) => x.k === "couche").length, boires: ev.filter((x) => x.k === "sein" || x.k === "biberon").length, sieste: Math.round(ev.filter((x) => x.k === "sieste").reduce((a, x) => a + ((x.d || {}).ms || 0), 0) / 3600000), souv: (car.souv || []).filter((s) => String(s.date).startsWith(String(an))), diver: (car.diver || []).filter((s) => String(s.date).startsWith(String(an))) };
  });
  const tuile = (g, t) => `<div class="tuile"><div class="gros-n">${g}</div><span>${t}</span></div>`;
  $app.innerHTML = `<div class="page"><div class="entete"><div><button class="lien g" id="ret">‹ Retour</button><h1 class="hand jour-h">Ton année en famille</h1><div class="date-h">${an}</div></div>${bonhomme("petit", "bravo", 70)}</div>
    <div class="grille-t">${tuile(n, "choses faites")}${tuile(heures(min), "de temps sur ce que vous avez coché")}${tuile(jours.size, "jours actifs")}${tuile(semaines, "semaines de menu")}</div>
    ${top.length ? `<div class="lb">CE QUI A PRIS LE PLUS DE TEMPS</div>${top.map(([c, m]) => `<div class="tp"><span>${esc(catOf(c).nom)}</span><div></div><b>${heures(m)}</b></div>`).join("")}` : ""}
    ${kids.map((k) => `<div class="lb">${esc(k.e.prenom.toUpperCase())}</div><div class="blanc-liste texte-l"><p>${k.boires ? `${k.boires} boires, ` : ""}${k.couches ? `${k.couches} couches, ` : ""}${k.sieste ? `${k.sieste} h de sieste notées. ` : ""}${k.souv.length} souvenir${k.souv.length > 1 ? "s" : ""} gardé${k.souv.length > 1 ? "s" : ""}, ${k.diver.length} aliment${k.diver.length > 1 ? "s" : ""} goûté${k.diver.length > 1 ? "s" : ""}.</p>${k.souv.slice(-3).map((s) => `<p class="idee">${esc(s.date)} · ${esc(s.txt)}</p>`).join("")}</div>`).join("")}
    ${n || kids.length ? "" : `<p class="note-pet">Ton récap se remplit au fil de l'année : coche tes blocs, note les souvenirs.</p>`}
    <p class="note-pet">Ce récap compte seulement ce que vous avez noté dans l'appli.</p><div style="height:84px"></div></div>`;
  $app.querySelector("#ret").onclick = () => { state.view = "home"; ctx.render(); };
}
