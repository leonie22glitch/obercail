// Le bloc complet : titre, heure, durée, transport, plusieurs jours, note, à cocher, catégorie, mois, répétition, rappel, fois par semaine.
import { ctx, esc, icone, interrupteur, toast, openFeuille } from "./ctx.js";
import { ajouterPhoto, photosDe, retirerPhoto, deplacer, toutesDe } from "./photos.js";
import { CATS, BANDES, TRANSPORT_CATS, catOf, suggestCat, iso, parseISO, addDays, daysBetween, fmtH, hmIn, hmOut, cap, JOURS, MOIS, MOIS_C, dow0 } from "./data.js";

let F = null, cle = null;
const DJ = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
const TOPT = [0, 10, 20, 30, 45, 60];

function initF() {
  const { state } = ctx;
  const e = state.edit;
  const k = typeof e === "string" ? e : JSON.stringify(e);
  if (cle === k && F) return;
  cle = k;
  const b = typeof e === "string" ? state.blocs.find((x) => x.id === e) : e;
  const base = b || {};
  F = {
    id: typeof e === "string" ? e : null,
    nouveau: !b || !!base._nouveau || typeof e !== "string",
    title: base.title || "", date: base.date || (base.aplacer ? "" : state.date), start: Number.isInteger(base.start) ? base.start : null,
    dur: base.dur || 30, note: base.note || "", items: (base.items || []).map((x) => ({ ...x })), cat: base.cat || null, catManuelle: !!base.cat,
    inMonth: !!base.inMonth, bandColor: base.bandColor || BANDES[0],
    multi: !!(base.date2 && base.date2 > base.date), date2: base.date2 || addDays(base.date || state.date, 2), t2: Number.isInteger(base.t2) ? base.t2 : 1020,
    rep: base.rep || "non", days: base.days && base.days.length ? [...base.days] : [dow0(base.date || state.date)],
    rappel: !!base.rappel, ta: base.ta || 0, tr: base.tr || 0, freq: base.freq || 0, who: base.who || "any",
    aplacer: !!base.aplacer && !base.date, epicerie: !!base.epicerie, doneDates: base.doneDates, itemsDone: base.itemsDone, done: !!base.done,
    skips: base.skips, fromTemplate: base.fromTemplate,
    photoKey: typeof e === "string" ? e : "nv" + Date.now()
  };
}
export function renderBloc($app) {
  const { state } = ctx;
  initF();
  const keep = $app.querySelector(".bloc-page .corps");
  const sc = keep ? keep.scrollTop : 0;
  const cat = F.cat || suggestCat(F.title) || "maison";
  const k = catOf(cat);
  const showT = TRANSPORT_CATS.includes(cat);
  const plusieurs = (state.family?.members || []).length > 1;
  const nbj = F.multi ? daysBetween(F.date || state.date, F.date2) + 1 : 1;
  const dstr = F.date ? (() => { const d = parseISO(F.date); return `${cap(JOURS[d.getDay()])} ${d.getDate()} ${MOIS[d.getMonth()]}`; })() : "À placer plus tard";
  const chips = (arr, sel, attr) => arr.map((o) => `<button type="button" class="chip ${sel(o) ? "pick" : ""}" ${attr}="${o.v}" aria-pressed="${sel(o)}">${o.l}</button>`).join("");
  const nDone = F.items.filter((x) => x.done).length;
  const trText = (F.ta && F.start != null ? `Partir à ${fmtH(F.start - F.ta)} pour arriver à ${fmtH(F.start)}. ` : "") + (F.tr && F.start != null ? `De retour vers ${fmtH(F.start + F.dur + F.tr)}.` : "");
  const repText = F.rep === "non" ? "Ne se répète pas." : F.rep === "jour" ? "Se répète chaque jour." : F.rep === "mois" ? `Se répète chaque mois, le ${parseISO(F.date || state.date).getDate()}.` : (F.days.length ? "Se répète chaque semaine : " + [...F.days].sort().map((i) => DJ[i]).join(", ") + "." : "Choisis au moins un jour.");
  $app.innerHTML = `
  <div class="bloc-page">
    <div class="bloc-haut"><button class="rond-b" id="retour" aria-label="Retour">‹</button>
      <div><div class="date-h">${dstr}</div><h1 class="hand jour-h" style="font-size:42px">Bloc</h1></div></div>
    <div class="corps">
      <section class="sec">
        <label class="lb" for="titre">TITRE</label>
        <input id="titre" class="in" type="text" maxlength="120" value="${esc(F.title)}" placeholder="Ex. : Ménage">
        ${!F.multi ? `<label class="lb" for="jour">JOUR</label><input id="jour" class="in" type="date" value="${esc(F.date)}">` : ""}
        <label class="lb" for="heure">HEURE ${F.start == null ? "(AUCUNE : IRA DANS « À PLACER »)" : ""}</label>
        <input id="heure" class="in" type="time" value="${hmOut(F.start)}">
        <div class="lb">DURÉE</div>
        <div class="stepper"><button type="button" class="sb" id="dm" aria-label="Moins 15 minutes">−</button>
          <span><input class="nv" id="dur" type="text" inputmode="numeric" aria-label="Durée en minutes" value="${F.dur}"> <b>min</b></span>
          <button type="button" class="sb" id="dp" aria-label="Plus 15 minutes">+</button></div>
        ${showT ? `<div class="lb">TRANSPORT · ALLER</div><div class="rang">${chips(TOPT.map((m) => ({ v: m, l: m ? m + " min" : "Aucun" })), (o) => F.ta === o.v, "data-ta")}</div>
        <div class="lb">TRANSPORT · RETOUR</div><div class="rang">${chips(TOPT.map((m) => ({ v: m, l: m ? m + " min" : "Aucun" })), (o) => F.tr === o.v, "data-tr")}</div>
        ${trText ? `<p class="rs">${trText}</p>` : ""}<p class="rs pt">Le trajet s'affiche en gris-bleu rayé dans Aujourd'hui et Semaine.</p>`
        : `<p class="rs pt">Le transport s'ajoute aux sorties : travail, rendez-vous, courses, sortie, enfants (garderie, activité).</p>`}
      </section>
      <section class="sec">
        ${interrupteur("multi", F.multi, "Sur plusieurs jours", F.multi ? `Du ${parseISO(F.date || state.date).getDate()} ${MOIS_C[parseISO(F.date || state.date).getMonth()]} au ${parseISO(F.date2).getDate()} ${MOIS_C[parseISO(F.date2).getMonth()]} · ${nbj} jours` : "Un seul jour.")}
        ${F.multi ? `<label class="lb" for="d1">DU</label><input id="d1" class="in" type="date" value="${esc(F.date || state.date)}">
        <label class="lb" for="d2">AU</label><input id="d2" class="in" type="date" value="${esc(F.date2)}" min="${esc(F.date || state.date)}">
        <label class="lb" for="t2">HEURE DE FIN, LE DERNIER JOUR</label><input id="t2" class="in" type="time" value="${hmOut(F.t2)}">` : ""}
      </section>
      <section class="sec">
        <label class="lb" for="note">NOTE</label>
        <textarea id="note" class="nt" placeholder="Écris tout ce que tu veux, en grand.">${esc(F.note)}</textarea>
        <div class="lb">PHOTOS</div>
        <div class="phs" id="phs"></div>
        <label class="chip pick ph-add"><input type="file" id="phin" accept="image/*" multiple hidden>+ Ajouter une photo</label>
        <p class="rs pt">Les photos restent sur cet appareil : elles ne sont pas envoyées sur internet, donc personne d'autre ne les voit.</p>
      </section>
      <section class="sec">
        ${interrupteur("epi", F.epicerie, "Mettre sur la liste d'épicerie", "Apparaît dans « Ajouts » de la liste d'épicerie.")}
        ${cat === "courses" ? `<button type="button" class="chip large" id="ouvepi">Ouvrir la liste d'épicerie <span>›</span></button>` : ""}
      </section>
      <section class="sec">
        <div class="entre"><div class="lb">À COCHER</div><span class="rs">${nDone} sur ${F.items.length}</span></div>
        ${F.items.map((x) => `<div class="it"><label><input type="checkbox" data-it="${x.id}" ${x.done ? "checked" : ""}><span>${esc(x.label)}</span></label><button type="button" data-rm="${x.id}" aria-label="Retirer ${esc(x.label)}">×</button></div>`).join("")}
        <div class="ligne-i"><input id="nouv" class="in" type="text" maxlength="80" placeholder="Ajouter à cocher (ex. : Lavage)"><button type="button" class="chip pick" id="ajit">Ajouter</button></div>
      </section>
      <section class="sec">
        <div class="lb">CATÉGORIE</div>
        <div class="rang">${CATS.map((c) => `<button type="button" class="chip ${cat === c.id ? "pick" : ""}" data-cat="${c.id}" aria-pressed="${cat === c.id}"><i class="pt-c" style="background:${c.color}"></i>${c.nom}</button>`).join("")}</div>
        <p class="rs">${F.catManuelle ? "Choisie par toi." : suggestCat(F.title) ? `Suggérée d'après le titre : ${catOf(suggestCat(F.title)).nom}.` : "Choisis la catégorie qui convient."}</p>
      </section>
      <section class="sec">
        ${interrupteur("inmois", F.inMonth || F.multi, "Afficher dans le mois", F.inMonth || F.multi ? "Un petit point de couleur sur ce jour." : "Caché dans la vue Mois.")}
        ${F.multi ? `<div class="lb">COULEUR DE LA BANDE (VOYAGE, VACANCES…)</div><p class="rs">Une longue période s'affiche toujours en bande dans le mois.</p>
        <div class="rang">${BANDES.map((c) => `<button type="button" class="couleur ${F.bandColor === c ? "on" : ""}" data-band="${c}" style="background:${c}" aria-label="Couleur ${c}" aria-pressed="${F.bandColor === c}"></button>`).join("")}</div>` : ""}
      </section>
      ${!F.multi ? `<section class="sec">
        <div class="lb">RÉPÉTITION</div>
        <div class="rang">${chips([{ v: "non", l: "Jamais" }, { v: "jour", l: "Chaque jour" }, { v: "semaine", l: "Chaque semaine" }, { v: "mois", l: "Chaque mois" }], (o) => F.rep === o.v, "data-rep")}</div>
        ${F.rep === "semaine" ? `<div class="lb">LES JOURS</div><div class="rang jours7">${DJ.map((j, i) => `<button type="button" class="chip ${F.days.includes(i) ? "pick" : ""}" data-day="${i}" aria-pressed="${F.days.includes(i)}">${j}</button>`).join("")}</div>` : ""}
        <p class="rs fort">${repText}</p>
      </section>` : ""}
      <section class="sec">
        ${interrupteur("rappel", F.rappel, "Rappel", F.rappel ? "Un message s'affiche dans l'appli à l'heure du bloc." : "Aucun rappel.")}
        <p class="rs pt">Les rappels apparaissent quand l'appli est ouverte. Il n'y a pas de notification quand elle est fermée : ça garde l'appli gratuite.</p>
      </section>
      <section class="sec">
        <div class="lb">SEULEMENT SI…</div>
        <p class="rs">Choisir « seulement si ton partenaire est à la maison », « pendant la sieste de bébé » et les choix de ce genre arrivera avec le partage de la famille et la section des enfants. Pour l'instant, le bloc s'affiche toujours.</p>
        ${plusieurs ? `<div class="lb">QUI S'EN OCCUPE</div><div class="rang">${chips([{ v: "any", l: "Peu importe" }, { v: "moi", l: "Moi" }, { v: "partenaire", l: "Mon partenaire" }, { v: "deux", l: "Les deux" }], (o) => F.who === o.v, "data-who")}</div>` : ""}
      </section>
      <section class="sec">
        <div class="lb">COMBIEN DE FOIS PAR SEMAINE</div>
        <div class="rang">${chips([0, 1, 2, 3, 4, 5, 6, 7].map((n) => ({ v: n, l: n || "Aucun" })), (o) => F.freq === o.v, "data-freq")}</div>
        <p class="rs">${F.freq ? `Ce bloc ne s'affiche pas lui-même. L'appli te propose ${F.freq} moment${F.freq > 1 ? "s" : ""} libre${F.freq > 1 ? "s" : ""} par semaine (entre 8 h et 20 h, sans chevaucher tes blocs). Tu acceptes ou tu dis « Plus tard ». Rien n'est placé sans ton accord.` : "Mets un nombre si tu veux que l'appli te propose des moments libres (ex. : 2 fois par semaine pour la musculation). Sinon, laisse « Aucun »."}</p>
      </section>
      <div style="height:24px"></div>
    </div>
    <div class="bas-bloc">
      ${F.id ? `<button class="bt danger" id="supp">Supprimer</button>` : `<button class="bt" id="ann">Annuler</button>`}
      <button class="bt plein" id="enr">Enregistrer</button>
    </div>
  </div>`;
  const q = (s) => $app.querySelector(s);
  const corps = q(".corps"); corps.scrollTop = sc;
  const redessiner = () => renderBloc($app);
  const sortir = () => { cle = null; F = null; ctx.state.edit = null; ctx.state.view = "home"; ctx.render(); };
  q("#retour").onclick = sortir; (q("#ann") || {}).onclick = sortir;
  q("#titre").oninput = (e) => { F.title = e.target.value; };
  q("#titre").onchange = () => { if (!F.catManuelle) redessiner(); };
  const j = q("#jour"); if (j) j.onchange = (e) => { F.date = e.target.value; F.aplacer = !F.date; redessiner(); };
  q("#heure").onchange = (e) => { F.start = hmIn(e.target.value); redessiner(); };
  q("#dur").onchange = (e) => { F.dur = Math.max(5, Math.min(720, parseInt(e.target.value, 10) || 30)); redessiner(); };
  q("#dm").onclick = () => { F.dur = Math.max(5, F.dur - 15); redessiner(); };
  q("#dp").onclick = () => { F.dur = Math.min(720, F.dur + 15); redessiner(); };
  $app.querySelectorAll("[data-ta]").forEach((b) => b.onclick = () => { F.ta = Number(b.dataset.ta); redessiner(); });
  $app.querySelectorAll("[data-tr]").forEach((b) => b.onclick = () => { F.tr = Number(b.dataset.tr); redessiner(); });
  q("#multi").onclick = () => { F.multi = !F.multi; if (F.multi) { if (!F.date) F.date = ctx.state.date; F.rep = "non"; F.start = F.start; } redessiner(); };
  const d1 = q("#d1"); if (d1) { d1.onchange = (e) => { F.date = e.target.value; if (F.date2 < F.date) F.date2 = F.date; redessiner(); }; q("#d2").onchange = (e) => { F.date2 = e.target.value < F.date ? F.date : e.target.value; redessiner(); }; q("#t2").onchange = (e) => { F.t2 = hmIn(e.target.value); }; }
  q("#note").oninput = (e) => { F.note = e.target.value; };
  q("#epi").onclick = () => { F.epicerie = !F.epicerie; redessiner(); };
  const oe = q("#ouvepi"); if (oe) oe.onclick = () => { ctx.state.view = "epicerie"; ctx.render(); };
  const montrerPhotos = async () => {
    const box = q("#phs"); if (!box) return;
    try {
      const L = await photosDe(F.photoKey); if (!q("#phs")) return;
      box.innerHTML = L.map((p) => `<div class="ph"><img alt="Photo du bloc" src="${URL.createObjectURL(p.blob)}"><button type="button" data-ph="${p.id}" aria-label="Retirer la photo">✕</button></div>`).join("");
      box.querySelectorAll("[data-ph]").forEach((b) => b.onclick = async () => { await retirerPhoto(Number(b.dataset.ph)); montrerPhotos(); });
    } catch (e) { box.innerHTML = `<p class="rs">Les photos ne sont pas disponibles dans ce navigateur.</p>`; }
  };
  montrerPhotos();
  q("#phin").onchange = async (e) => {
    for (const f of e.target.files) { try { await ajouterPhoto(F.photoKey, f); } catch (er) { toast("Cette photo n'a pas pu être ajoutée."); } }
    e.target.value = ""; montrerPhotos();
  };
  $app.querySelectorAll("[data-it]").forEach((c) => c.onchange = () => { const x = F.items.find((i) => String(i.id) === c.dataset.it); x.done = c.checked; redessiner(); });
  $app.querySelectorAll("[data-rm]").forEach((b) => b.onclick = () => { F.items = F.items.filter((i) => String(i.id) !== b.dataset.rm); redessiner(); });
  const ajouter = () => { const v = q("#nouv").value.trim(); if (!v) return; F.items.push({ id: Date.now() + F.items.length, label: v, done: false }); redessiner(); setTimeout(() => $app.querySelector("#nouv")?.focus(), 0); };
  q("#ajit").onclick = ajouter; q("#nouv").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); ajouter(); } };
  $app.querySelectorAll("[data-cat]").forEach((b) => b.onclick = () => { F.cat = b.dataset.cat; F.catManuelle = true; redessiner(); });
  q("#inmois").onclick = () => { if (F.multi) return; F.inMonth = !F.inMonth; redessiner(); };
  $app.querySelectorAll("[data-band]").forEach((b) => b.onclick = () => { F.bandColor = b.dataset.band; redessiner(); });
  $app.querySelectorAll("[data-rep]").forEach((b) => b.onclick = () => { F.rep = b.dataset.rep; redessiner(); });
  $app.querySelectorAll("[data-day]").forEach((b) => b.onclick = () => { const i = Number(b.dataset.day); F.days = F.days.includes(i) ? F.days.filter((x) => x !== i) : [...F.days, i]; redessiner(); });
  q("#rappel").onclick = () => { F.rappel = !F.rappel; redessiner(); };
  $app.querySelectorAll("[data-who]").forEach((b) => b.onclick = () => { F.who = b.dataset.who; redessiner(); });
  $app.querySelectorAll("[data-freq]").forEach((b) => b.onclick = () => { F.freq = Number(b.dataset.freq); redessiner(); });
  q("#enr").onclick = async () => {
    const title = F.title.trim();
    if (!title) { toast("Écris d'abord un titre."); q("#titre").focus(); return; }
    if (F.rep === "semaine" && !F.days.length && !F.multi) { toast("Choisis au moins un jour pour la répétition."); return; }
    const date = F.date || (F.freq ? ctx.state.date : "");
    const data = {
      title, cat, date, date2: F.multi ? F.date2 : "", start: F.start, dur: F.dur, note: F.note, items: F.items,
      inMonth: F.inMonth || F.multi, bandColor: F.bandColor, t2: F.multi ? F.t2 : null,
      rep: F.multi ? "non" : F.rep, days: F.days, rappel: F.rappel, ta: showT ? F.ta : 0, tr: showT ? F.tr : 0,
      freq: F.freq, who: F.who, invite: F.who === "partenaire" || F.who === "deux", aplacer: !date && F.start == null, epicerie: F.epicerie
    };
    const fid = ctx.state.profile.familyId;
    try {
      if (F.id) await ctx.api.updateBloc(fid, F.id, data); else { const nid = await ctx.api.addBloc(fid, ctx.state.user.uid, data); try { await deplacer(F.photoKey, nid); } catch (e) {} }
    } catch (e) { toast("Impossible d'enregistrer pour le moment."); return; }
    if (date) ctx.state.date = F.multi || F.rep !== "non" ? ctx.state.date : date;
    toast("Bloc enregistré.");
    sortir();
  };
  const s = q("#supp");
  if (s) s.onclick = () => {
    openFeuille(`<h2 class="hand">Supprimer ce bloc ?</h2><p class="rs">« ${esc(F.title)} » sera retiré de l'agenda${F.rep !== "non" ? ", y compris toutes ses répétitions" : ""}.</p>
      <div class="deux-b"><button class="bt" id="non">Garder</button><button class="bt danger" id="oui">Supprimer</button></div>`, (f) => {
      f.querySelector("#non").onclick = () => f.remove();
      f.querySelector("#oui").onclick = async () => { f.remove(); await ctx.api.removeBloc(ctx.state.profile.familyId, F.id); try { await toutesDe(F.id); } catch (e) {} toast("Bloc supprimé."); sortir(); };
    });
  };
}
