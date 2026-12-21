// Semaine et mois.
import { ctx, esc, barre, lierBarre, toast } from "./ctx.js";
import { CATS, catOf, iso, parseISO, addDays, weekStart, dow0, fmtH, cap, JOURS, MOIS, MOIS_C, dayItems, proposals, monthEligible, isMulti } from "./data.js";
import { ouvrirBloc } from "./accueil.js";
import { basculerFait } from "./accueil.js";

const PXS = 40, H0 = 6, H1 = 22;
const JC = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
const JF = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const RAYE = "repeating-linear-gradient(45deg,#CBD7E0,#CBD7E0 3px,#EEF2F5 3px,#EEF2F5 6px)";
const TR = "#6F8799";
const nouveauBloc = (date) => ouvrirBloc(null, { title: "", date, start: null, dur: 30, _nouveau: true });

/* ---------- Semaine ---------- */
export function renderSemaine($app) {
  const { state } = ctx; const today = iso();
  const ws = addDays(weekStart(today), state.semOff * 7);
  const jours = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(ws, i));
  if (state.semSel == null || state.semSel < 0) state.semSel = state.semOff === 0 ? dow0(today) : 0;
  const sel = jours[state.semSel];
  const gridH = (H1 - H0) * PXS;
  const props = proposals(state.blocs, today, ws);
  const top = (m) => Math.max(0, (m / 60 - H0) * PXS);
  let blocs = "", trajets = "";
  jours.forEach((d, i) => {
    dayItems(state.blocs, d).filter((x) => x.start != null && !x.multi).forEach((x) => {
      const c = catOf(x.b.cat), t = top(x.start), h = Math.min(gridH - t, Math.max(8, x.dur / 60 * PXS));
      const pos = `left:calc(${i * 100 / 7}% + 1px);width:calc(${100 / 7}% - 2px)`;
      if (x.ta) trajets += `<div class="wtr" style="${pos};top:${top(x.start - x.ta)}px;height:${Math.max(6, x.ta / 60 * PXS - 1)}px" aria-hidden="true"></div>`;
      if (x.tr) trajets += `<div class="wtr" style="${pos};top:${top(x.start + x.dur)}px;height:${Math.max(6, x.tr / 60 * PXS - 1)}px" aria-hidden="true"></div>`;
      blocs += `<div class="wb ${x.done ? "fait" : ""}" role="img" aria-label="${JF[i]} ${parseISO(d).getDate()} · ${esc(x.b.title)} ${fmtH(x.start)}" style="${pos};top:${t}px;height:${h - 1}px;box-shadow:inset 3px 0 0 ${c.color};background:${c.bg}">${esc(x.b.title.split(" ")[0])}</div>`;
    });
    props.filter((p) => p.date === d).forEach((p) => {
      const c = catOf(p.model.cat), t = top(p.start), h = Math.max(8, p.dur / 60 * PXS);
      blocs += `<div class="wb prop" role="img" aria-label="${JF[i]} · proposé : ${esc(p.model.title)} ${fmtH(p.start)}" style="left:calc(${i * 100 / 7}% + 1px);width:calc(${100 / 7}% - 2px);top:${t}px;height:${h - 1}px;border-color:${c.color}">${esc(p.model.title.split(" ")[0])}</div>`;
    });
  });
  let lignes = "";
  for (let h = H0; h < H1; h++) lignes += `<div class="wl" style="top:${(h - H0) * PXS}px"><span>${h}</span></div>`;
  const cols = jours.map((d, i) => `<div class="wc" style="left:${i * 100 / 7}%;width:${100 / 7}%;background:${d === today ? "#FBF3EC" : "none"}"></div>`).join("");
  const utilises = new Set();
  jours.forEach((d) => dayItems(state.blocs, d).forEach((x) => utilises.add(x.b.cat)));
  const legende = CATS.filter((c) => utilises.has(c.id)).map((c) => `<span class="lg"><i class="pip" style="background:${c.color}"></i>${c.nom}</span>`).join("") + `<span class="lg"><i class="pip" style="background:${TR}"></i>Transport</span>`;
  const items = dayItems(state.blocs, sel);
  const rows = [];
  items.forEach((x) => {
    const c = catOf(x.b.cat);
    rows.push({ st: x.start ?? -1, id: x.b.id, color: c.color, label: x.b.title, time: x.multi ? "Période" : x.start == null ? "Sans heure" : `${fmtH(x.start)} – ${fmtH(x.start + x.dur)}` });
    [["aller", x.ta, x.start - x.ta, x.start], ["retour", x.tr, x.start + x.dur, x.start + x.dur + x.tr]].forEach((t) => {
      if (x.start == null || !t[1]) return;
      rows.push({ st: t[2], color: TR, label: `Trajet ${t[0]} · ${t[1]} min`, time: `${fmtH(t[2])} – ${fmtH(t[3])}` });
    });
  });
  rows.sort((a, b) => a.st - b.st);
  const pr = props.filter((p) => p.date === sel);
  const t0 = parseISO(ws), t6 = parseISO(addDays(ws, 6));
  $app.innerHTML = `
  <div class="page sem-p">
    <div class="entete"><div><div class="date-h">${t0.getDate()} ${MOIS_C[t0.getMonth()]} – ${t6.getDate()} ${MOIS_C[t6.getMonth()]} ${t6.getFullYear()}</div><h1 class="hand jour-h">Semaine</h1></div>
      <div class="boutons-h"><button class="rond-b plein" id="plus" aria-label="Ajouter un bloc">+</button></div></div>
    <div class="jour-nav"><button class="fl" id="sp" aria-label="Semaine précédente">‹</button>
      ${state.semOff === 0 ? `<b class="cette">Cette semaine</b>` : `<button class="chip petit" id="cs">Cette semaine</button>`}
      <button class="fl" id="sn" aria-label="Semaine suivante">›</button></div>
    <div class="s-heads"><span></span>${jours.map((d, i) => `<button class="hd ${i === state.semSel ? "sel" : ""} ${d === today ? "today" : ""}" data-i="${i}" aria-pressed="${i === state.semSel}" aria-label="${JF[i]} ${parseISO(d).getDate()} ${MOIS[parseISO(d).getMonth()]}"><span>${JC[i]}</span><b>${parseISO(d).getDate()}</b></button>`).join("")}</div>
    <div class="s-boite" id="sb"><div class="s-grille" style="height:${gridH}px">${lignes}<div class="s-cols">${cols}${trajets}${blocs}</div></div></div>
    <div class="legende">${legende}</div>
    <div class="panneau">
      <b class="pn-t">${cap(JF[state.semSel])} ${parseISO(sel).getDate()} ${MOIS[parseISO(sel).getMonth()]}</b>
      ${!rows.length && !pr.length ? `<p class="rs">Rien de prévu ce jour-là.</p>` : ""}
      ${pr.length ? `<div class="etiq">PROPOSÉ POUR TOI</div>` : ""}
      ${pr.map((p, i) => `<div class="prop-l"><span><b>${esc(p.model.title)}</b> · ${fmtH(p.start)} – ${fmtH(p.start + p.dur)}</span><div class="deux-b"><button class="bt plein" data-acc="${i}">Accepter</button><button class="bt" data-tard="${i}">Plus tard</button></div></div>`).join("")}
      ${rows.map((r) => `<${r.id ? "button" : "div"} class="ligne-r" ${r.id ? `data-bloc="${r.id}"` : ""}><i class="pip" style="background:${r.color}"></i><span class="tm">${r.time}</span><span class="lb2">${esc(r.label)}</span></${r.id ? "button" : "div"}>`).join("")}
      <button class="lien" id="ajj">Ajouter un bloc ce jour-là</button>
    </div>
    <div style="height:84px"></div>
  </div>
  ${barre("semaine")}`;
  lierBarre($app);
  const q = (s) => $app.querySelector(s);
  q("#plus").onclick = () => nouveauBloc(sel); q("#ajj").onclick = () => nouveauBloc(sel);
  q("#sp").onclick = () => { state.semOff = Math.max(-26, state.semOff - 1); state.semSel = 0; ctx.render(); };
  q("#sn").onclick = () => { state.semOff = Math.min(26, state.semOff + 1); state.semSel = 0; ctx.render(); };
  const cs = q("#cs"); if (cs) cs.onclick = () => { state.semOff = 0; state.semSel = null; ctx.render(); };
  $app.querySelectorAll("[data-i]").forEach((b) => b.onclick = () => { state.semSel = Number(b.dataset.i); ctx.render(); });
  $app.querySelectorAll("[data-bloc]").forEach((b) => b.onclick = () => ouvrirBloc(b.dataset.bloc));
  $app.querySelectorAll("[data-acc]").forEach((b) => b.onclick = async () => {
    const p = pr[Number(b.dataset.acc)];
    await ctx.api.addBloc(state.profile.familyId, state.user.uid, { title: p.model.title, cat: p.model.cat, date: p.date, start: p.start, dur: p.dur, ta: p.model.ta || 0, tr: p.model.tr || 0, inMonth: !!p.model.inMonth, rep: "non", fromTemplate: p.model.id, rappel: !!p.model.rappel, items: (p.model.items || []).map((x) => ({ ...x, done: false })), note: p.model.note || "" });
    toast(`${p.model.title} : ${fmtH(p.start)}.`);
  });
  $app.querySelectorAll("[data-tard]").forEach((b) => b.onclick = async () => {
    const p = pr[Number(b.dataset.tard)];
    await ctx.api.updateBloc(state.profile.familyId, p.model.id, { skips: [...(p.model.skips || []), p.date] });
  });
  const sb = q("#sb"); if (state.semScroll == null) state.semScroll = (7.5 - H0) * PXS; sb.scrollTop = state.semScroll;
  sb.addEventListener("scroll", () => { state.semScroll = sb.scrollTop; }, { passive: true });
}

/* ---------- Mois ---------- */
export function renderMois($app) {
  const { state } = ctx; const today = iso(), t = parseISO(today);
  if (state.moisY == null) { state.moisY = t.getFullYear(); state.moisM = t.getMonth(); }
  if (!state.moisSel) state.moisSel = today;
  const y = state.moisY, m = state.moisM;
  const first = new Date(y, m, 1), lead = (first.getDay() + 6) % 7, nd = new Date(y, m + 1, 0).getDate();
  const total = Math.ceil((lead + nd) / 7) * 7;
  const key = (n) => iso(new Date(y, m, n));
  const multis = state.blocs.filter((b) => isMulti(b));
  let semaines = "";
  for (let i = 0; i < total; i += 7) {
    let cells = "", dates = [];
    for (let j = 0; j < 7; j++) {
      const n = i + j - lead + 1;
      if (n < 1 || n > nd) { cells += `<button class="cell vide" disabled aria-hidden="true"></button>`; dates.push(null); continue; }
      const k = key(n); dates.push(k);
      const pts = dayItems(state.blocs, k).filter((x) => !x.multi && monthEligible(x.b)).slice(0, 3).map((x) => `<i style="background:${catOf(x.b.cat).color}"></i>`).join("");
      cells += `<button class="cell ${state.moisSel === k ? "sel" : ""}" data-j="${k}" aria-pressed="${state.moisSel === k}" aria-label="${n} ${MOIS[m]}"><span class="num ${k === today ? "today" : ""}">${n}</span><span class="pts">${pts}</span></button>`;
    }
    let bandes = ""; let rang = 0;
    multis.forEach((b) => {
      let a = -1, z = -1;
      dates.forEach((d, j) => { if (d && d >= b.date && d <= b.date2) { if (a < 0) a = j; z = j; } });
      if (a >= 0) { bandes += `<div class="bande-m" aria-hidden="true" style="left:calc(${a * 100 / 7}% + 3px);width:calc(${(z - a + 1) * 100 / 7}% - 6px);top:${50 + (rang % 2) * 8}px;background:${b.bandColor || "#5FA9A3"}"></div>`; rang++; }
    });
    semaines += `<div class="sem-m">${cells}${bandes}</div>`;
  }
  const debM = key(1), finM = key(nd);
  const periodes = multis.filter((b) => b.date2 >= debM && b.date <= finM);
  const sel = state.moisSel, sd = parseISO(sel);
  const items = dayItems(state.blocs, sel).filter((x) => x.multi || monthEligible(x.b));
  $app.innerHTML = `
  <div class="page">
    <div class="entete"><div><div class="date-h">${y}</div><h1 class="hand jour-h">${MOIS[m].charAt(0).toUpperCase() + MOIS[m].slice(1)}</h1></div>
      <div class="boutons-h"><button class="rond-b" id="mp" aria-label="Mois précédent">‹</button><button class="rond-b" id="mn" aria-label="Mois suivant">›</button></div></div>
    <div class="m-grille"><div class="m-tete">${JC.map((j) => `<span>${cap(j.replace(".", ""))}</span>`).join("")}</div>${semaines}</div>
    ${periodes.length ? `<div class="panneau"><div class="etiq">LONGUES PÉRIODES</div>${periodes.map((b) => `<button class="ligne-r" data-bloc="${b.id}"><i class="band" style="background:${b.bandColor || "#5FA9A3"}"></i><b class="lb2">${esc(b.title)}</b><span class="tm">${parseISO(b.date).getDate()} ${MOIS_C[parseISO(b.date).getMonth()]} – ${parseISO(b.date2).getDate()} ${MOIS_C[parseISO(b.date2).getMonth()]}</span></button>`).join("")}</div>` : ""}
    <div class="panneau">
      <div class="etiq">${JC[(sd.getDay() + 6) % 7].replace(".", "").toUpperCase()} ${sd.getDate()} ${MOIS_C[sd.getMonth()].toUpperCase()}</div>
      ${items.length ? items.map((x) => `<button class="ligne-r" data-bloc="${x.b.id}"><i class="pip g" style="background:${x.multi ? (x.b.bandColor || "#5FA9A3") : catOf(x.b.cat).color}"></i><b class="lb2">${esc(x.b.title)}</b><span class="tm">${x.multi ? "Période" : x.start != null ? fmtH(x.start) : ""}</span></button>`).join("")
        : `<p class="rs">Rien d'affiché ce jour-là. Un bloc apparaît ici seulement si « Afficher dans le mois » est activé.</p>`}
      <button class="lien" id="ajj">Ajouter un bloc ce jour-là</button>
    </div>
    <div style="height:84px"></div>
  </div>
  ${barre("mois")}`;
  lierBarre($app);
  const go = (dm) => { let mm = m + dm, yy = y; if (mm < 0) { mm = 11; yy--; } if (mm > 11) { mm = 0; yy++; } state.moisY = yy; state.moisM = mm; state.moisSel = iso(new Date(yy, mm, 1)); ctx.render(); };
  $app.querySelector("#mp").onclick = () => go(-1); $app.querySelector("#mn").onclick = () => go(1);
  $app.querySelectorAll("[data-j]").forEach((b) => b.onclick = () => { state.moisSel = b.dataset.j; ctx.render(); });
  $app.querySelectorAll("[data-bloc]").forEach((b) => b.onclick = () => ouvrirBloc(b.dataset.bloc));
  $app.querySelector("#ajj").onclick = () => nouveauBloc(sel);
}
