// Le menu de la semaine, le budget et la liste d'épicerie.
import { ctx, esc, toast, openFeuille } from "./ctx.js";
import { iso, parseISO, addDays, weekStart, dow0, cap, MOIS_C, MOIS, JOURS } from "./data.js";
import { PAR_ID, SLOTS, planifier, autreRepas, bornes, echelle, horsBudget, totalBudget, frais, SEMAINES_PAR_MOIS, MARGE_MOIS } from "./plan.js";

const JL = ["L", "M", "M", "J", "V", "S", "D"];
const JF = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const NOMS = Object.fromEntries(SLOTS);

/* ---------- Réglages et données de la semaine ---------- */
export function config() {
  const { state } = ctx; const c = (state.repas && state.repas.config) || {};
  const adultes = c.adultes || Math.max(1, (state.family?.members || []).length || 1);
  let bpp = c.bpp;
  if (!bpp) { const b = bornesCache(adultes); bpp = Math.round((b[0] * 1.25) / 10) * 10; }
  const q = (state.profile && state.profile.q) || {};
  const sans = String(q.sans || "").split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
  return { adultes, bpp, graine: 0, cuisine: q.cuisine, soupers: q.soupers, lunchs: q.lunchs, sansProt: q.sansProt || [], sans };
}
let _b = {};
function bornesCache(a) { return (_b[a] = _b[a] || bornes(a)); }
export const semaineCourante = () => weekStart(iso());
const docSem = (wk) => ((ctx.state.repas || {})[wk]) || {};
const choixSem = (wk) => docSem(wk).slots || {};
export async function ecrireRepas(id, obj) {
  const { state, api } = ctx;
  state.repas = { ...(state.repas || {}), [id]: obj };
  await api.setRepas(state.profile.familyId, id, obj);
}
const majSem = (wk, patch) => ecrireRepas(wk, { ...docSem(wk), ...patch });
export function planDe(wk) { return planifier(wk, config(), choixSem(wk)); }

const retour = () => { ctx.state.view = "home"; ctx.state.scrollTop = null; ctx.render(); };
const prixTxt = (r, ech) => `${r.estime ? "≈ " : ""}${frais(r.cout * ech)} $`;

/* Ce que le repas a en commun avec d'autres repas de la semaine (étiquette « gaspillage »). */
function etiquette(plan, j, s) {
  const c = plan.cases[j][s]; if (!c || c.libre) return "";
  if (c.restes !== undefined) return "Utilise les restes du souper d'hier";
  const r = PAR_ID[c.id]; const mien = new Set(r.ings.filter((i) => !i.o && i.b && i.y === "frais").map((i) => i.b));
  const autres = new Set();
  plan.cases.forEach((cc, jj) => ["dej", "sou", "col", "din"].forEach((x) => { const o = cc[x]; if (!(jj === j && x === s) && o && o.id) PAR_ID[o.id].ings.forEach((i) => { if (!i.o && i.b && mien.has(i.b)) autres.add(i.d || i.b); }); }));
  const l = [...autres].slice(0, 2); return l.length ? `Partage ${l.join(" et ")} avec un autre repas` : "";
}

/* ---------- Le menu de la semaine ---------- */
export function renderMenu($app) {
  const { state } = ctx;
  state.menuWk = state.menuWk || semaineCourante();
  if (state.menuDay == null) state.menuDay = state.menuWk === semaineCourante() ? dow0(iso()) : 0;
  const wk = state.menuWk, plan = planDe(wk), cfg = config(), d = state.menuDay;
  const jour = plan.cases[d]; const choix = choixSem(wk);
  const budMois = cfg.adultes * cfg.bpp;
  const pct = Math.min(100, Math.round((plan.total / plan.budgetSem) * 100));
  const t0 = parseISO(wk), t6 = parseISO(addDays(wk, 6));
  const depasse = plan.total > plan.budgetSem + MARGE_MOIS / SEMAINES_PAR_MOIS;
  const fmtSem = `${t0.getDate()} ${MOIS_C[t0.getMonth()]} – ${t6.getDate()} ${MOIS_C[t6.getMonth()]}`;
  const slots = SLOTS.map(([s, nom]) => {
    const c = jour[s]; if (!c) return "";
    const fixe = !!(choix[d + "-" + s] && choix[d + "-" + s].fixe);
    if (c.libre) return `<div class="slot"><p class="lb">${nom.toUpperCase()}</p>
        <div class="sl-l"><span class="sl-n">Soir sans cuisiner</span><span class="sl-c">0 $</span></div>
        <span class="tag">Restes, commande ou souper simple</span>
        <div class="deux-b"><button class="bt" data-chg="${s}">Choisir un souper</button></div></div>`;
    if (c.restes !== undefined) {
      const o = c.restes ? PAR_ID[c.restes] : null;
      return `<div class="slot"><p class="lb">${nom.toUpperCase()}</p>
        <div class="sl-l"><span class="sl-n">Restes${o ? " : " + esc(o.nom) : ""}</span><span class="sl-c">0 $</span></div>
        <span class="tag">Utilise les restes${c.lunch ? " · lunch à emporter" : ""}</span>
        <div class="deux-b"><button class="bt" data-chg="${s}">Changer ce repas</button></div></div>`;
    }
    const r = PAR_ID[c.id], ech = echelle(r, plan.adultes), et = etiquette(plan, d, s);
    return `<div class="slot"><p class="lb">${nom.toUpperCase()}</p>
      <div class="sl-l"><span class="sl-n">${esc(r.nom)}</span><span class="sl-c">${prixTxt(r, ech)}</span></div>
      ${et || c.lunch ? `<span class="tag">${esc(et)}${c.lunch ? (et ? " · " : "") + "lunch à emporter" : ""}</span>` : ""}
      <div class="deux-b"><button class="bt ${fixe ? "pin" : ""}" data-fix="${s}" aria-pressed="${fixe}">${fixe ? "Fixé à cette place" : "Fixer ce repas"}</button><button class="bt" data-chg="${s}">Changer ce repas</button></div>
      ${r.steps.length ? `<button class="lien" data-rec="${r.id}">Voir la recette${s === "sou" && d === dow0(iso()) && wk === semaineCourante() ? " et commencer" : ""}</button>` : ""}</div>`;
  }).join("");
  $app.innerHTML = `
  <div class="page">
    <div class="entete"><div class="ent-g"><button class="retour" id="ret" aria-label="Retour">‹</button><h1 class="hand jour-h pt-t">Le menu de la semaine</h1></div></div>
    <div class="jour-nav"><button class="fl" id="sp" aria-label="Semaine précédente">‹</button>
      ${wk === semaineCourante() ? `<b class="cette">Cette semaine · ${fmtSem}</b>` : `<button class="chip petit" id="cs">${fmtSem} · revenir à cette semaine</button>`}
      <button class="fl" id="sn" aria-label="Semaine suivante">›</button></div>
    <div class="sec"><div class="sec-l"><p class="lb">BUDGET DE LA SEMAINE</p><button class="lien pt-b" id="bud">${cfg.adultes} adulte${cfg.adultes > 1 ? "s" : ""} · ${budMois} $ par mois ›</button></div>
      <div class="sec-l"><b class="gros">${frais(plan.total)} $ sur ${frais(plan.budgetSem)} $</b></div>
      <div class="pbar"><div style="width:${pct}%;background:${depasse ? "#C9766B" : "#7A9E6B"}"></div></div>
      <p class="rs">${depasse ? "Le menu dépasse un peu : c'est le moins cher que la banque de recettes permet pour cette semaine. " : ""}Le menu peut dépasser de ${MARGE_MOIS} $ par mois au plus ; au-delà, l'appli le refait. Les emballages sont comptés entiers, sauf le garde-manger (farine, huile, épices), compté à la part utilisée.</p></div>
    <div class="jm7">${JL.map((l, i) => `<button class="jmb ${i === d ? "on" : ""}" data-j="${i}" aria-pressed="${i === d}"><span>${l}</span><small>${parseISO(addDays(wk, i)).getDate()}</small></button>`).join("")}</div>
    <div class="slots">${slots}</div>
    <div class="deux-b gap"><button class="bt plein" id="epi">Voir la liste d'épicerie</button></div>
    <p class="rs pied">Les repas, les prix et les emballages viennent de ta banque de repas (prix Maxi du 9 décembre 2026). « Fixer » garde le repas à cette place ; l'appli refait le reste autour. Les prix avec ≈ sont des estimations (un tiers de plus par précaution).</p>
    <div style="height:30px"></div>
  </div>`;
  const q = (s) => $app.querySelector(s);
  q("#ret").onclick = retour;
  q("#sp").onclick = () => { state.menuWk = addDays(wk, -7); state.menuDay = 0; ctx.render(); };
  q("#sn").onclick = () => { state.menuWk = addDays(wk, 7); state.menuDay = 0; ctx.render(); };
  const cs = q("#cs"); if (cs) cs.onclick = () => { state.menuWk = semaineCourante(); state.menuDay = dow0(iso()); ctx.render(); };
  $app.querySelectorAll("[data-j]").forEach((b) => b.onclick = () => { state.menuDay = +b.dataset.j; ctx.render(); });
  q("#epi").onclick = () => { state.view = "epicerie"; state.scrollTop = null; ctx.render(); };
  q("#bud").onclick = () => ouvrirBudget();
  $app.querySelectorAll("[data-fix]").forEach((b) => b.onclick = async () => {
    const s = b.dataset.fix, k = d + "-" + s, c = jour[s], nouveau = { ...choix };
    if (nouveau[k] && nouveau[k].fixe) delete nouveau[k]; else nouveau[k] = { ...c, fixe: true };
    await majSem(wk, { slots: nouveau }); ctx.render();
  });
  $app.querySelectorAll("[data-chg]").forEach((b) => b.onclick = async () => {
    const s = b.dataset.chg;
    const r = autreRepas(wk, cfg, choix, d, s);
    if (!r) return toast("Je n'ai pas d'autre repas à proposer pour cette case.");
    const nouveau = { ...choix, [d + "-" + s]: { id: r.id } };
    if (s === "sou" && d < 6) delete nouveau[(d + 1) + "-din"];
    await majSem(wk, { slots: nouveau }); ctx.render();
  });
  $app.querySelectorAll("[data-rec]").forEach((b) => b.onclick = () => { state.recette = { id: b.dataset.rec, de: "menu" }; state.view = "recette"; ctx.render(); });
}

function ouvrirBudget() {
  const cfg = config(); let a = cfg.adultes, bpp = cfg.bpp;
  const dessin = (f) => {
    const [mi, ma] = bornesCache(a);
    f.querySelector(".carte").innerHTML = `<div class="poignee"></div>
      <h2 class="hand">Ton budget d'épicerie</h2>
      <p class="rs">Par adulte, par mois : tous les repas planifiés (déjeuner, dîner, souper, collation), produits de base inclus. Les enfants et les produits d'entretien n'y sont pas.</p>
      <div class="sec-l"><span>Adultes à table</span><div class="step"><button class="fl" id="am">−</button><b>${a}</b><button class="fl" id="ap">+</button></div></div>
      <div class="sec-l"><b class="gros">${bpp} $</b><span class="rs">par adulte, par mois</span></div>
      <input type="range" id="curs" min="${mi}" max="${ma}" step="10" value="${Math.min(ma, Math.max(mi, bpp))}" aria-label="Budget par adulte et par mois">
      <div class="sec-l"><span class="rs">Moins cher possible : ${mi} $</span><span class="rs">Plus cher : ${ma} $</span></div>
      <p class="rs">Total pour ta famille : ${a * bpp} $ par mois. Le curseur va du moins cher au plus cher que ta banque de recettes permet réellement.</p>
      <button class="bouton" id="ok">Enregistrer</button>`;
    const q = (s) => f.querySelector(s);
    q("#am").onclick = () => { a = Math.max(1, a - 1); dessin(f); };
    q("#ap").onclick = () => { a = Math.min(8, a + 1); dessin(f); };
    q("#curs").oninput = (e) => { bpp = +e.target.value; q(".gros").textContent = bpp + " $"; };
    q("#ok").onclick = async () => { await ecrireRepas("config", { adultes: a, bpp }); f.remove(); ctx.render(); };
  };
  const f = openFeuille("", (x) => dessin(x));
}

/* ---------- La liste d'épicerie ---------- */
const RAYONS = [
  ["Fruits et légumes", (r) => /^(légume|fruit)/i.test(r)],
  ["Viandes", (r) => /^viande/i.test(r)],
  ["Produits laitiers", (r) => /^produits laitiers/i.test(r)],
  ["Boulangerie", (r) => /^pain/i.test(r)],
  ["Surgelés", (r) => /^(congel|surgel)/i.test(r)],
  ["Épicerie sèche et conserves", (r) => /^garde/i.test(r) || !r],
  ["SAQ (hors budget)", (r) => /^SAQ/i.test(r)],
  ["Entretien (hors budget)", (r) => /^entretien/i.test(r)]
];
const COULEURS = { "Fruits et légumes": "#E4EFD9", "Viandes": "#F6DCD3", "Produits laitiers": "#DDE9F2", "Boulangerie": "#F1E1CF", "Surgelés": "#DDEBF0", "Épicerie sèche et conserves": "#F3E8C9", "SAQ (hors budget)": "#EBDDE9", "Entretien (hors budget)": "#E6E1EE", "Ajouts": "#EFE6D9" };
const rayonDe = (r) => (RAYONS.find(([, f]) => f(r || "")) || RAYONS[5])[0];

export function renderEpicerie($app) {
  const { state } = ctx; const wk = state.menuWk || semaineCourante();
  const plan = planDe(wk), doc = docSem(wk), coches = doc.coches || {}, extras = doc.extras || [];
  const dateSem = parseISO(wk);
  const groupes = {}; const ajouter = (nom, it) => (groupes[nom] = groupes[nom] || []).push(it);
  plan.lignes.forEach((l) => {
    const rn = rayonDe(l.rayon);
    ajouter(l.durable && rn === "Épicerie sèche et conserves" ? "Vous avez peut-être déjà" : rn, { k: l.b, nom: cap(l.nom), qte: l.fmt ? (/^1 unité/.test(l.fmt) ? `${l.n} unité${l.n > 1 ? "s" : ""}` : `${l.n} × ${l.fmt.replace(/ \(.*\)/, "")}`) : "à confirmer", sous: l.produit, prix: l.prix, estime: l.estime, hors: horsBudget(l) });
  });
  extras.forEach((x) => ajouter(x.rayon in COULEURS ? x.rayon : "Ajouts", { k: "x:" + x.id, nom: x.nom, qte: "", extra: x.id }));
  state.blocs.filter((b) => b.epicerie && !b.done).forEach((b) => ajouter("Ajouts", { k: "b:" + b.id, nom: b.title, qte: "de ton agenda" }));
  let total = 0, fait = 0;
  Object.values(groupes).forEach((L) => L.forEach((i) => { total++; if (coches[i.k]) fait++; }));
  const ordre = [...RAYONS.map((r) => r[0]), "Ajouts", "Vous avez peut-être déjà"];
  const fermes = state.epiFermes || (state.epiFermes = new Set(["Vous avez peut-être déjà"]));
  const sections = ordre.filter((n) => groupes[n]).map((n) => {
    const L = groupes[n].slice().sort((a, b) => (!!coches[a.k] - !!coches[b.k]) || a.nom.localeCompare(b.nom, "fr"));
    const ouvert = !fermes.has(n); const nb = L.filter((i) => coches[i.k]).length;
    const bg = COULEURS[n] || "#F3ECE2";
    return `<div class="ray"><button class="rh" style="background:${bg}" data-r="${esc(n)}"><span>${esc(n)}</span><span class="n">${nb}/${L.length}</span><span>${ouvert ? "▾" : "▸"}</span></button>
      ${ouvert ? L.map((i) => `<div class="ep-it ${coches[i.k] ? "done" : ""}"><button class="it-b" data-k="${esc(i.k)}" role="checkbox" aria-checked="${!!coches[i.k]}" aria-label="${esc(i.nom)}"><span class="bx ${coches[i.k] ? "on" : ""}">${coches[i.k] ? "✓" : ""}</span><b>${esc(i.nom)}</b><small>${esc(i.qte)}</small></button><a class="ch" target="_blank" rel="noopener" href="https://www.walmart.ca/search?q=${encodeURIComponent(i.nom)}" aria-label="Chercher ${esc(i.nom)} sur Walmart">Chercher</a>${i.extra ? `<button class="x" data-x="${i.extra}" aria-label="Retirer ${esc(i.nom)}">✕</button>` : ""}</div>${i.sous && !coches[i.k] ? `<p class="it-s">${esc(i.sous)} · ${i.estime ? "≈ " : ""}${frais(i.prix)} $</p>` : ""}`).join("") : ""}</div>`;
  }).join("");
  const budget = plan.budgetSem;
  $app.innerHTML = `
  <div class="page">
    <div class="entete"><div class="ent-g"><button class="retour" id="ret" aria-label="Retour">‹</button><div><h1 class="hand jour-h pt-t">Liste d'épicerie</h1><p class="rs pet">${fait} sur ${total} dans le panier · semaine du ${dateSem.getDate()} ${MOIS[dateSem.getMonth()]}</p></div></div></div>
    <div class="sec"><div class="sec-l"><span class="lb">BUDGET DE LA SEMAINE</span><b>${frais(plan.total)} $ sur ${frais(budget)} $</b></div>
      <div class="pbar"><div style="width:${Math.min(100, Math.round(100 * plan.total / budget))}%;background:#B5654A"></div></div>
      <p class="rs">Compte les aliments seulement. Les produits d'entretien et la SAQ n'y sont pas.</p></div>
    <form class="ajout-e" id="aj"><input name="n" placeholder="Ajouter quelque chose à la liste" maxlength="60" aria-label="Ajouter à la liste"><select name="r" aria-label="Rayon">${["Fruits et légumes", "Viandes", "Produits laitiers", "Boulangerie", "Surgelés", "Épicerie sèche et conserves", "Entretien (hors budget)", "SAQ (hors budget)"].map((n) => `<option>${n}</option>`).join("")}</select><button class="bt plein" type="submit">Ajouter</button></form>
    <div class="cp-l"><button class="bt" id="cp" type="button">Copier la liste</button><span class="rs" id="cp-m"></span></div>
    <div class="rays">${sections}</div>
    <p class="rs pied">Ce que tu as marqué « épicerie » dans l'agenda apparaît sous « Ajouts ». « Vous avez peut-être déjà » : le garde-manger des recettes, à vérifier avant d'acheter. Les formats sont les moins chers de Maxi pour la quantité.</p>
    <div style="height:30px"></div>
  </div>`;
  const q = (s) => $app.querySelector(s);
  q("#ret").onclick = () => { state.view = "menu"; ctx.render(); };
  q("#cp").onclick = async () => {
    const ordreC = ordre.filter((n) => groupes[n] && n !== "Vous avez peut-être déjà");
    const txt = ordreC.map((n) => { const L = groupes[n].filter((i) => !coches[i.k]); return L.length ? n.toUpperCase() + "\n" + L.map((i) => "- " + i.nom + (i.qte && i.qte !== "à confirmer" ? " (" + i.qte + ")" : "")).join("\n") : ""; }).filter(Boolean).join("\n\n");
    const m = q("#cp-m");
    try { await navigator.clipboard.writeText(txt); m.textContent = "Liste copiée. Colle-la où tu veux."; }
    catch (e) { const t = document.createElement("textarea"); t.value = txt; t.style.cssText = "width:100%;height:160px"; q(".cp-l").after(t); t.select(); m.textContent = "Copie ce texte à la main."; }
  };
  $app.querySelectorAll("[data-r]").forEach((b) => b.onclick = () => { const n = b.dataset.r; fermes.has(n) ? fermes.delete(n) : fermes.add(n); ctx.render(); });
  $app.querySelectorAll("[data-k]").forEach((b) => b.onclick = async () => {
    const k = b.dataset.k; const c = { ...coches }; if (c[k]) delete c[k]; else c[k] = 1;
    const p = document.querySelector(".page"); const st = p && p.scrollTop;
    await majSem(wk, { coches: c }); ctx.render(); const p2 = document.querySelector(".page"); if (p2 && st) p2.scrollTop = st;
  });
  $app.querySelectorAll("[data-x]").forEach((b) => b.onclick = async () => { await majSem(wk, { extras: extras.filter((x) => x.id !== b.dataset.x) }); ctx.render(); });
  q("#aj").onsubmit = async (e) => {
    e.preventDefault(); const f = new FormData(e.target); const n = String(f.get("n") || "").trim(); if (!n) return;
    await majSem(wk, { extras: extras.concat([{ id: "e" + Date.now().toString(36), nom: n, rayon: f.get("r") }]) }); ctx.render();
  };
}

/* Le souper de ce soir, pour l'accueil. */
export function souperDuJour() {
  const { state } = ctx; if (!state.profile) return null;
  const wk = semaineCourante(); const plan = planDe(wk); const c = plan.cases[dow0(iso())].sou;
  return c ? PAR_ID[c.id] : null;
}
export function carteSouper() {
  const r = souperDuJour(); if (!r) return "";
  return `<div class="carte-s"><div><span class="etiq">SOUPER DE CE SOIR</span><b>${esc(r.nom)}</b></div><button class="bt plein" id="go-souper">Commencer</button></div>`;
}
export function lierSouper(root) {
  const b = root.querySelector("#go-souper"); const r = souperDuJour(); if (!b || !r) return;
  b.onclick = () => { ctx.state.recette = { id: r.id, de: "home" }; ctx.state.view = "recette"; ctx.render(); };
}
