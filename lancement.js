// Premier lancement (bienvenue, avis santé, confidentialité, questionnaire) et questionnaire toujours accessible.
import { ctx, esc, toast, openFeuille, interrupteur } from "./ctx.js";
import { iso } from "./data.js";
import { vie, sauver, moi, nomDe, partenaire, nbAdultes, enfants, blocCle, uid } from "./vie.js";
import { bornes } from "./plan.js";
import { config, ecrireRepas } from "./menu.js";
import { bonhomme, ajouterEnfant } from "./enfants.js";

/* ---------- Tâches de la maison (feuille « Tâches ménage » du classeur) ---------- */
export const TACHES = [
  { k: "ramasser", t: "Ramasser et ranger (lit, salon, jouets)", g: "Général", d: 20, f: 7, p: 1 },
  { k: "poubelle", t: "Poubelle et recyclage", g: "Général", d: 5, f: 2, p: 1 },
  { k: "balayer", t: "Balayer ou passer l'aspirateur", g: "Général", d: 20, f: 2, p: 2 },
  { k: "planchers", t: "Laver les planchers", g: "Général", d: 60, f: 0.5, p: 3 },
  { k: "plantes", t: "Arroser les plantes", g: "Général", d: 5, f: 1, p: 2 },
  { k: "litiere", t: "Litière du chat", g: "Général", d: 5, f: 3.5, p: 1, cond: "chat" },
  { k: "chien", t: "Promener le chien", g: "Général", d: 20, f: 7, p: 1, cond: "chien" },
  { k: "toilette", t: "Nettoyer la toilette", g: "Salle de bain", d: 5, f: 1, p: 2 },
  { k: "douche", t: "Nettoyer la douche ou le bain", g: "Salle de bain", d: 30, f: 1, p: 2 },
  { k: "lavabo", t: "Lavabo et comptoir", g: "Salle de bain", d: 5, f: 2, p: 2 },
  { k: "vaisselle", t: "Vaisselle ou lave-vaisselle", g: "Cuisine", d: 15, f: 7, p: 1 },
  { k: "comptoirs", t: "Comptoirs et cuisinière", g: "Cuisine", d: 10, f: 5, p: 2 },
  { k: "frigo", t: "Frigo", g: "Cuisine", d: 20, f: 0.25, p: 4 },
  { k: "four", t: "Four", g: "Cuisine", d: 30, f: 0.1, p: 4 },
  { k: "gardemanger", t: "Garde-manger", g: "Cuisine", d: 20, f: 0.1, p: 4 }
];
// Répartition seulement (pas de bloc) : repas, enfants, lavage.
export const AUTRES = [["souper", "Cuisiner le souper"], ["lunchs", "Préparer les lunchs"], ["epicerie", "Faire l'épicerie"], ["lavage", "Lavage (brassées)"], ["dodo", "Routine du dodo des enfants"], ["garderie", "Reconduire les enfants (garderie, école)"], ["rdvenf", "Rendez-vous médicaux des enfants"]];
const LAVAGES = [["linge", "Linge"], ["draps", "Draps"], ["serviettes", "Serviettes"], ["autres", "Autres"]];
const AIDES = [["repas", "Les repas (déjeuner, dîner, souper)"], ["epicerie", "La liste d'épicerie"], ["budget", "Le budget d'épicerie"], ["menage", "Le ménage et les tâches"], ["lavage", "Le lavage et les routines"], ["agenda", "L'organisation de l'agenda"]];

export const Q = () => ctx.state.profile.q || {};
export async function saveQ(patch) {
  const { state, api } = ctx; const q = { ...Q(), ...patch };
  state.profile = { ...state.profile, q }; await api.updateProfile(state.user.uid, { q });
}
export const aideOn = (k) => { const a = Q().aide; return !a || a[k] !== false; };
const maison = () => vie("maison", { taches: {}, heures: 6, lavage: { linge: 2, draps: 1, serviettes: 1, autres: 0 }, animaux: {} });
const qqf = () => vie("qqf", {});

/* ---------- Règle d'ajustement : d'abord la durée, ensuite la fréquence ---------- */
export function ajuster(taches, heures) {
  const L = taches.map((t) => ({ ...t, d0: t.d })); const max = heures * 60, tot = () => L.reduce((s, t) => s + t.d * t.f, 0);
  for (let n = 0; n < 500 && tot() > max; n++) {
    const a = L.filter((t) => t.d > 10 && t.d - 5 >= 10).sort((x, y) => y.p - x.p || y.d - x.d)[0];
    if (a) { a.d -= 5; continue; }
    const b = L.filter((t) => t.f > 1).sort((x, y) => y.p - x.p || y.f - x.f)[0];
    if (b) { b.f = b.f > 1.5 ? Math.floor(b.f) - (Number.isInteger(b.f) ? 1 : 0) : 1; if (b.f < 1) b.f = 1; continue; }
    break;
  }
  return L;
}
export function minutesMaison() {
  const M = maison(), on = TACHES.filter((t) => M.taches[t.k]);
  return ajuster(on, M.heures || 6).reduce((s, t) => s + t.d * t.f, 0);
}
// Transforme les réponses en blocs « X fois par semaine » : ils arrivent dans « Proposé pour toi » / « À placer ».
export async function appliquerMaison() {
  const M = maison(), Q2 = qqf(), L = ajuster(TACHES.filter((t) => M.taches[t.k]), M.heures || 6);
  for (const t of TACHES) {
    const x = L.find((y) => y.k === t.k);
    if (!x || !(x.f > 0)) { await blocCle("tache-" + t.k, null); continue; }
    // moins d'une fois par semaine (ex. 0,5 = aux 2 semaines) : un seul bloc, proposé quand la dernière fois est assez loin
    const cad = x.f < 1 ? Math.round(1 / x.f) : 0;
    await blocCle("tache-" + t.k, { title: t.t.replace(/ \(.*\)/, ""), cat: "maison", dur: x.d, freq: cad ? 1 : Math.round(x.f), cad, rep: "non", date: iso(), start: null, _assign: Q2[t.k] || "any" });
  }
  for (const [k, nom] of LAVAGES) {
    const n = (M.lavage || {})[k] || 0;
    await blocCle("lav-" + k, n && aideOn("lavage") ? { title: `Brassée : ${nom.toLowerCase()}`, cat: "maison", dur: 25, freq: n, cad: 0, rep: "non", date: iso(), start: null, items: [], serie: [{ t: "Laveuse", d: 5, off: 0 }, { t: "Sécheuse", d: 5, off: 60 }, { t: "Ranger", d: 15, off: 120 }], serieNom: nom.toLowerCase(), _assign: Q2.lavage || "any" } : null);
  }
}

/* ---------- Écran de bienvenue ---------- */
export function renderLancement($app) {
  const { state } = ctx; const p = state.lancePage || 0;
  const pages = [
    () => `<div class="accueil-l">${bonhomme("petit", "bravo", 210)}<h1 class="hand titre">Bienvenue, ${esc(state.profile.prenom || "")} !</h1>
      <p class="sous">Obercail t'aide à organiser la journée, les repas, la maison et les enfants, au même endroit. C'est gratuit et c'est privé.</p><button class="bouton" id="sv">Commencer</button></div>`,
    () => `<div class="ecran-l"><h1 class="hand titre">Avant de commencer</h1>
      <div class="blanc-liste texte-l"><p><b>Santé et alimentation.</b> Obercail est un outil d'organisation. Il ne donne aucun avis médical et ne remplace ni ton médecin, ni une nutritionniste, ni les conseils de ton professionnel de la santé. Pour les enfants et les bébés, vérifie toujours avec lui. Les recettes montrent leurs allergènes courants, mais tu dois lire l'étiquette des produits.</p>
      <p><b>Tes renseignements.</b> L'appli garde le strict minimum : ton prénom, ton courriel et ce que tu y écris (agenda, menus, enfants). Rien n'est vendu ni partagé, sauf avec les personnes de ta famille que tu invites. Tu peux supprimer ton compte quand tu veux, dans les réglages. Il n'y a pas de champ pour les allergies.</p>
      <p><b>Photos.</b> Les photos restent sur ton téléphone seulement.</p></div>
      <label class="coche"><input type="checkbox" id="ok"><span>J'ai lu et je suis d'accord.</span></label>
      <button class="bouton" id="sv" disabled>Continuer</button></div>`
  ];
  $app.innerHTML = `<main class="ecran">${pages[p]()}</main>`;
  const b = $app.querySelector("#sv"), ck = $app.querySelector("#ok");
  if (ck) ck.onchange = () => { b.disabled = !ck.checked; };
  b.onclick = async () => {
    if (p === 0) { state.lancePage = 1; return renderLancement($app); }
    await saveQ({ consent: true, consentDate: iso() });
    state.lancePage = 0; state.qs = 0; state.qMode = "lancement"; state.view = "quest"; ctx.render();
  };
}

/* ---------- Questionnaire ---------- */
const SECTIONS = [
  ["famille", "Toi et ta famille"], ["aide", "Ton aide"], ["repas", "Repas et budget"], ["maison", "Maison et lavage"], ["qqf", "Qui fait quoi"], ["rappels", "Rappels"]
];
const visible = (k) => k === "repas" ? (aideOn("repas") || aideOn("epicerie") || aideOn("budget")) : k === "maison" ? (aideOn("menage") || aideOn("lavage")) : k === "qqf" ? nbAdultes() > 1 : true;
export function renderQuestionnaire($app) {
  const { state } = ctx;
  if (state.qMode === "index" || state.qs == null) return indexQ($app);
  const liste = SECTIONS.filter(([k]) => visible(k)); let i = Math.min(state.qs || 0, liste.length - 1);
  const [k, titre] = liste[i];
  $app.innerHTML = `<div class="page"><div class="entete"><div><div class="date-h">Étape ${i + 1} sur ${liste.length}</div><h1 class="hand jour-h">${titre}</h1></div></div>
    <div class="progr"><div style="width:${Math.round(100 * (i + 1) / liste.length)}%"></div></div>
    <div id="sec"></div>
    <div class="bas-q"><button class="bt" id="prec" ${i ? "" : "disabled"}>Retour</button><button class="bt plein" id="suiv">${i === liste.length - 1 ? "Terminer" : "Suivant"}</button></div>
    <button class="lien" id="passe">Je le ferai plus tard</button><div style="height:90px"></div></div>`;
  const sec = $app.querySelector("#sec"); const redessin = () => { const p = $app.querySelector(".page"); const t = p.scrollTop; renderQuestionnaire($app); $app.querySelector(".page").scrollTop = t; };
  SEC[k](sec, redessin);
  const fin = async (marquer) => {
    if (marquer) await saveQ({ faits: { ...(Q().faits || {}), [k]: true } });
    if (i + 1 >= liste.length) { await terminerQ(); return; }
    state.qs = i + 1; renderQuestionnaire($app);
  };
  $app.querySelector("#suiv").onclick = () => fin(true);
  $app.querySelector("#passe").onclick = () => terminerQ();
  $app.querySelector("#prec").onclick = () => { state.qs = Math.max(0, i - 1); renderQuestionnaire($app); };
}
async function terminerQ() {
  const { state } = ctx;
  await saveQ({ fini: true });
  if (aideOn("menage") || aideOn("lavage")) await appliquerMaison().catch(() => {});
  state.qMode = null; state.qs = null; state.view = "home"; state.scrollTop = null; toast("C'est enregistré. Tu peux tout changer plus tard dans le menu."); ctx.render();
}
function indexQ($app) {
  const { state } = ctx; const f = Q().faits || {};
  $app.innerHTML = `<div class="page"><div class="entete"><div><button class="lien g" id="ret">‹ Retour</button><h1 class="hand jour-h">Questionnaire</h1></div></div>
    <p class="note-pet">Tu peux changer tes réponses quand tu veux : l'appli s'adapte. Ce qui est répondu est en vert.</p>
    ${SECTIONS.filter(([k]) => visible(k)).map(([k, t], i) => `<button class="q-lig ${f[k] ? "fait" : ""}" data-i="${i}"><span class="pastille">${f[k] ? "✓" : i + 1}</span><b>${t}</b><span class="fl">›</span></button>`).join("")}
    <div style="height:84px"></div></div>`;
  $app.querySelector("#ret").onclick = () => { state.view = "reglages"; ctx.render(); };
  $app.querySelectorAll("[data-i]").forEach((b) => b.onclick = () => { state.qMode = "page"; state.qs = Number(b.dataset.i); renderQuestionnaire($app); });
}

const chipsH = (opts, on, attr) => opts.map(([v, l]) => `<button class="chip ${on(v) ? "pick" : ""}" ${attr}="${v}" aria-pressed="${!!on(v)}">${l}</button>`).join("");
const SEC = {
  famille(c, redessin) {
    const M = maison(), cfg = config(), kids = enfants();
    c.innerHTML = `<div class="lb">COMBIEN D'ADULTES MANGENT À LA MAISON ?</div><div class="rang">${chipsH([[1, "1 adulte"], [2, "2 adultes"], [3, "3 adultes"], [4, "4 adultes"]], (v) => cfg.adultes === v, "data-a")}</div>
      <p class="rs">Le budget d'épicerie compte les adultes seulement.</p>
      <div class="lb">ENFANTS</div>${kids.map((e) => `<div class="ev"><span class="lib">${esc(e.prenom)}</span></div>`).join("") || `<p class="note-pet">Aucun enfant. Si tu en ajoutes, la section « Enfants » apparaît en bas de l'écran.</p>`}
      <button class="bouton-clair" id="ke">Ajouter un enfant</button>
      <div class="lb">ANIMAUX</div><div class="rang">${chipsH([["chien", "Chien"], ["chat", "Chat"]], (v) => (M.animaux || {})[v], "data-an")}</div>
      <p class="rs">Les tâches des animaux (litière, promener le chien) ne sont proposées que si tu en as.</p>
      <p class="rs">Tes horaires de travail, d'école et de garderie s'ajoutent dans l'agenda (bloc « Travail ») et dans la fiche de chaque enfant.</p>`;
    c.querySelectorAll("[data-a]").forEach((b) => b.onclick = async () => { await ecrireRepas("config", { ...((ctx.state.repas || {}).config || {}), adultes: Number(b.dataset.a) }); redessin(); });
    c.querySelectorAll("[data-an]").forEach((b) => b.onclick = async () => { const k = b.dataset.an; await sauver("maison", { ...M, animaux: { ...(M.animaux || {}), [k]: !(M.animaux || {})[k] } }); redessin(); });
    c.querySelector("#ke").onclick = () => ajouterEnfant(() => redessin());
  },
  aide(c, redessin) {
    const a = Q().aide || {};
    c.innerHTML = `<p class="rs">Coche ce que tu veux. Rien n'est obligatoire : seules les parties cochées sont activées.</p>` +
      AIDES.map(([k, l]) => `<label class="coche"><input type="checkbox" data-k="${k}" ${a[k] !== false ? "checked" : ""}><span>${l}</span></label>`).join("");
    c.querySelectorAll("[data-k]").forEach((b) => b.onchange = async () => { await saveQ({ aide: { ...Q().aide, [b.dataset.k]: b.checked } }); });
  },
  repas(c, redessin) {
    const cfg = config(), [mn, mx] = bornes(cfg.adultes), q = Q();
    c.innerHTML = `<div class="lb">BUDGET D'ÉPICERIE (PAR ADULTE, PAR MOIS)</div>
      <div class="gros-n"><span id="bv">${cfg.bpp}</span> $</div>
      <input type="range" id="br" min="${mn}" max="${mx}" step="10" value="${Math.min(mx, Math.max(mn, cfg.bpp))}" aria-label="Budget par adulte par mois">
      <div class="rs"><span>${mn} $ : le minimum que l'appli peut atteindre</span><br><span>${mx} $ : le maximum</span></div>
      <div class="lb">TEMPS POUR CUISINER (HEURES PAR SEMAINE)</div>
      <div class="gros-n"><span id="tv">${q.cuisine ?? 5}</span> h</div>
      <input type="range" id="tr" min="1" max="12" step="1" value="${q.cuisine ?? 5}" aria-label="Heures de cuisine par semaine">
      <p class="rs">Le menu garde le total de cuisine sous ce nombre d'heures (les soupers trop longs sont remplacés). La mijoteuse compte pour environ 25 minutes de travail.</p>
      <div class="lb">COMBIEN DE SOUPERS CUISINES-TU PAR SEMAINE ?</div>
      <div class="rang">${chipsH([3, 4, 5, 6, 7].map((n) => [n, String(n)]), (v) => (q.soupers || 7) === v, "data-ns")}</div>
      <p class="rs">Les autres soirs sont « libres » : restes, commande ou souper simple, sans recette ni coût. Tu peux toujours en choisir un toi-même dans le menu.</p>
      <div class="lb">LUNCHS À EMPORTER (JOURS PAR SEMAINE)</div>
      <div class="rang">${chipsH([0, 1, 2, 3, 4, 5].map((n) => [n, String(n)]), (v) => (q.lunchs || 0) === v, "data-nl")}</div>
      <p class="rs">Le dîner de ces jours-là (lundi en premier) est marqué « lunch à emporter ». Les restes du souper se transportent bien.</p>
      <div class="lb">CE QUE TU NE MANGES PAS OU N'AIMES PAS</div>
      <div class="rang">${["Bœuf", "Porc", "Poulet", "Poisson", "Fruits de mer", "Dinde", "Veau", "Canard"].map((p) => `<button class="chip ${(q.sansProt || []).includes(p) ? "on" : ""}" data-sp="${p}">${p}</button>`).join("")}</div>
      <input type="text" id="sans" maxlength="120" placeholder="Autres aliments à éviter, séparés par des virgules" value="${esc(q.sans || "")}" aria-label="Autres aliments à éviter">
      <p class="rs">Les recettes avec ces aliments ne sont pas proposées. Ce que tu choisis toi-même dans le menu reste.</p>`;
    const r = c.querySelector("#br"); r.oninput = () => { c.querySelector("#bv").textContent = r.value; };
    r.onchange = async () => { await ecrireRepas("config", { ...((ctx.state.repas || {}).config || {}), adultes: cfg.adultes, bpp: Number(r.value) }); };
    c.querySelectorAll("[data-ns]").forEach((b) => b.onclick = async () => { await saveQ({ soupers: Number(b.dataset.ns) }); redessin(); });
    c.querySelectorAll("[data-nl]").forEach((b) => b.onclick = async () => { await saveQ({ lunchs: Number(b.dataset.nl) }); redessin(); });
    c.querySelectorAll("[data-sp]").forEach((b) => b.onclick = async () => { const p = b.dataset.sp, A = Q().sansProt || []; await saveQ({ sansProt: A.includes(p) ? A.filter((x) => x !== p) : A.concat([p]) }); redessin(); });
    c.querySelector("#sans").onchange = (e) => saveQ({ sans: e.target.value.trim() });
    const t = c.querySelector("#tr"); t.oninput = () => { c.querySelector("#tv").textContent = t.value; }; t.onchange = () => saveQ({ cuisine: Number(t.value) });
  },
  maison(c, redessin) {
    const M = maison(), animaux = M.animaux || {};
    const L = TACHES.filter((t) => !t.cond || animaux[t.cond]);
    const groupes = [...new Set(L.map((t) => t.g))];
    c.innerHTML = (aideOn("menage") ? `<div class="lb">QUELLES TÂCHES VEUX-TU QUE L'APPLI TE PROPOSE ?</div>
      ${groupes.map((g) => `<div class="etiq sem">${g.toUpperCase()}</div>${L.filter((t) => t.g === g).map((t) => `<label class="coche"><input type="checkbox" data-t="${t.k}" ${M.taches[t.k] ? "checked" : ""}><span>${t.t} <small>· ${t.d} min</small></span></label>`).join("")}`).join("")}
      <div class="lb">COMBIEN D'HEURES DE MÉNAGE PAR SEMAINE ?</div><div class="gros-n"><span id="hv">${M.heures || 6}</span> h</div>
      <input type="range" id="hr" min="1" max="15" step="1" value="${M.heures || 6}" aria-label="Heures de ménage par semaine">
      <p class="rs" id="hres"></p>` : "") +
      (aideOn("lavage") ? `<div class="lb">LAVAGE : COMBIEN DE BRASSÉES PAR SEMAINE ?</div>${LAVAGES.map(([k, l]) => `<div class="ligne-n"><span>${l}</span><span class="pas-n"><button data-m="${k}" aria-label="Moins">–</button><b>${(M.lavage || {})[k] || 0}</b><button data-p="${k}" aria-label="Plus">+</button></span></div>`).join("")}
      <p class="rs">Chaque brassée devient 3 blocs dans l'agenda : laveuse (5 min), sécheuse (1 h plus tard, 5 min) et ranger (1 h après, 15 min). Tu peux les déplacer.</p>` : "");
    const maj = (patch) => sauver("maison", { ...M, ...patch });
    const res = () => { const e = c.querySelector("#hres"); if (e) { const m = minutesMaison(); e.textContent = `Avec tes choix, ça fait environ ${(m / 60).toFixed(1).replace(".", ",")} h par semaine. Si c'est trop, l'appli raccourcit d'abord les tâches, puis les fait moins souvent.`; } };
    c.querySelectorAll("[data-t]").forEach((b) => b.onchange = async () => { await maj({ taches: { ...M.taches, [b.dataset.t]: b.checked } }); redessin(); });
    const hr = c.querySelector("#hr"); if (hr) { hr.oninput = () => { c.querySelector("#hv").textContent = hr.value; }; hr.onchange = async () => { await maj({ heures: Number(hr.value) }); redessin(); }; res(); }
    c.querySelectorAll("[data-m],[data-p]").forEach((b) => b.onclick = async () => { const k = b.dataset.m || b.dataset.p, v = Math.max(0, Math.min(7, ((M.lavage || {})[k] || 0) + (b.dataset.p ? 1 : -1))); await maj({ lavage: { ...(M.lavage || {}), [k]: v } }); redessin(); });
  },
  qqf(c, redessin) { qqfHtml(c, redessin); },
  rappels(c) {
    const on = Q().rappels !== false;
    c.innerHTML = `${interrupteur("rp", on, "Rappels dans l'appli", on ? "Un message s'affiche à l'heure des blocs avec un rappel." : "Aucun rappel.")}
      <p class="rs">Il n'y a aucune notification quand l'appli est fermée : c'est ce qui la garde gratuite. Les minuteurs et chronomètres, eux, gardent toujours le bon temps.</p>`;
    c.querySelector("#rp").onclick = async () => { await saveQ({ rappels: !on }); SEC.rappels(c); };
  }
};

/* ---------- Qui fait quoi ---------- */
function qqfHtml(c, redessin) {
  const M = maison(), Q2 = qqf(), animaux = M.animaux || {};
  const L = [...TACHES.filter((t) => !t.cond || animaux[t.cond]).map((t) => [t.k, t.t]), ...AUTRES];
  const part = partenaire(), opts = [[moi(), nomDe(moi())], ...(part ? [[part, nomDe(part)]] : []), ["deux", "Les deux"], ["any", "Peu importe"]];
  c.innerHTML = `<p class="rs">Qui s'occupe de quoi ? Les tâches s'affichent seulement dans la journée de la personne choisie.</p>` +
    L.map(([k, t]) => `<div class="qq"><b>${esc(t)}</b><div class="rang">${opts.map(([v, l]) => `<button class="chip petit ${(Q2[k] || "any") === v ? "pick" : ""}" data-qk="${k}" data-v="${v}">${esc(l)}</button>`).join("")}</div></div>`).join("");
  c.querySelectorAll("[data-qk]").forEach((b) => b.onclick = async () => { await sauver("qqf", { ...Q2, [b.dataset.qk]: b.dataset.v }); redessin(); });
}
export function renderQqf($app) {
  const { state } = ctx;
  $app.innerHTML = `<div class="page"><div class="entete"><div><button class="lien g" id="ret">‹ Réglages</button><h1 class="hand jour-h">Qui fait quoi ?</h1></div></div><div id="sec"></div>
    <button class="bouton" id="ok">Appliquer à l'agenda</button><div style="height:90px"></div></div>`;
  const redessin = () => { const t = $app.querySelector(".page").scrollTop; renderQqf($app); $app.querySelector(".page").scrollTop = t; };
  qqfHtml($app.querySelector("#sec"), redessin);
  $app.querySelector("#ret").onclick = () => { state.view = "reglages"; ctx.render(); };
  $app.querySelector("#ok").onclick = async () => { await appliquerMaison().catch(() => {}); toast("C'est à jour dans l'agenda."); state.view = "reglages"; ctx.render(); };
}
