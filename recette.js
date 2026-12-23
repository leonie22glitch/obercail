// Le mode recette : une étape à la fois (texte copié tel quel), quantités en petit dessous, minuteurs à l'heure de l'horloge.
import { ctx, esc } from "./ctx.js";
import { PAR_ID, actif } from "./plan.js";
import { enfants, ageMois, blocCle, moi } from "./vie.js";
import { iso } from "./data.js";
// Le nom de l'enfant du foyer (le plus jeune de moins de 2 ans) remplace le nom écrit dans les notes de la recette.
const petitNom = () => { const L = enfants().filter((e) => ageMois(e.naiss) < 24).sort((a, b) => String(b.naiss).localeCompare(String(a.naiss))); return L[0] ? L[0].prenom : "bébé"; };
const perso = (t) => String(t).replace(/Léa/g, petitNom());

const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? h + ":" + String(m).padStart(2, "0") : String(m).padStart(2, "0")) + ":" + String(s % 60).padStart(2, "0"); };
const sans = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/[’']/g, "'");
const MOTS_VIDES = new Set(["frais", "fraiche", "frai", "moulu", "hache", "haches", "rape", "rapee", "choix", "sans", "avec", "pour", "dans", "tasse", "boite", "pot", "sac"]);

/* Les durées écrites dans une étape → des minuteurs à lancer (« 5 à 8 minutes » donne deux minuteurs). */
export function minuteurs(texte) {
  const res = [];
  const re = /(\d+(?:[.,]\d+)?)(?:\s*(?:à|ou|-)\s*(\d+(?:[.,]\d+)?))?\s*(minutes?|min\b|heures?|h\b)/gi;
  let m;
  while ((m = re.exec(texte))) {
    const f = /^min/i.test(m[3]) ? 1 : 60;
    [m[1], m[2]].filter(Boolean).forEach((x) => { const v = Math.round(parseFloat(x.replace(",", ".")) * f); if (v >= 1 && v <= 600 && !res.includes(v)) res.push(v); });
  }
  return res.slice(0, 3);
}
const libelle = (v) => (v >= 60 ? `${Math.floor(v / 60)} h${v % 60 ? " " + String(v % 60).padStart(2, "0") : ""}` : `${v} min`);

function ingredientsDe(r, etape) {
  const t = sans(etape);
  return r.ings.filter((i) => {
    const mots = sans(i.d || i.b || "").split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !MOTS_VIDES.has(w));
    return mots.some((w) => t.includes(w.slice(0, Math.max(4, w.length - 1))));
  });
}

let iv = null;
const cle = (id) => "recette-" + id;
const charger = (id) => { try { return JSON.parse(localStorage.getItem(cle(id)) || "{}"); } catch { return {}; } };
const garder = (id, o) => { try { localStorage.setItem(cle(id), JSON.stringify(o)); } catch {} };

function bip() {
  try { if (navigator.vibrate) navigator.vibrate([300, 150, 300]); } catch {}
  try { const C = window.AudioContext || window.webkitAudioContext; const c = new C(); [0, 0.3, 0.6].forEach((d) => { const o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.value = 0.2; o.start(c.currentTime + d); o.stop(c.currentTime + d + 0.2); }); } catch {}
}

export function quitterRecette() {
  if (iv) { clearInterval(iv); iv = null; }
  try { if (ctx.state._wl) { ctx.state._wl.release(); ctx.state._wl = null; } } catch {}
}

export function renderRecette($app) {
  const { state } = ctx; const R = state.recette; const r = R && PAR_ID[R.id];
  if (!r) { state.view = "home"; return ctx.render(); }
  let S = Object.assign({ step: 0, timers: [], rung: [] }, charger(r.id));
  const etapes = [{ ouverture: true }, ...r.steps.map((t) => ({ t }))];
  const total = etapes.length, derniere = total - 1;
  S.step = Math.max(0, Math.min(derniere, S.step));
  const sauver = () => garder(r.id, S);
  try { if (navigator.wakeLock && !state._wl) navigator.wakeLock.request("screen").then((l) => { state._wl = l; }).catch(() => {}); } catch {}

  const dessin = () => {
    const e = etapes[S.step]; const now = Date.now();
    const premiere = S.step === 0, dern = S.step === derniere;
    const txt = e.ouverture ? "" : e.t;
    const ings = e.ouverture ? [] : ingredientsDe(r, txt);
    const mins = e.ouverture ? [] : minuteurs(txt);
    const enCours = (v) => S.timers.some((x) => x.id === `${r.id}:${S.step}:${v}`);
    const petits = dern && (r.enf || r.lea || r.allerg);
    const cons = dern && (r.cong || r.frigo || r.garde);
    $app.innerHTML = `
    <div class="rec">
      <div class="rec-t"><button class="rond-b" id="x" aria-label="Quitter la recette">✕</button>
        <div><p class="rec-n">${esc(r.nom)}</p><p class="rs">${r.src ? "Source : " + esc(String(r.src).slice(0, 90)) + " · " : ""}${r.por} portion${r.por > 1 ? "s" : ""}</p></div></div>
      <div id="alertes">${S.rung.map((x) => `<div class="ring"><span>${esc(x.label)} : terminé !</span><button data-ok="${esc(x.id)}">OK</button></div>`).join("")}</div>
      <div id="chronos">${S.timers.map((x) => `<div class="chrono"><b data-fin="${x.end}">${mmss(x.end - now)}</b><span class="nm">${esc(x.label)}</span><button aria-label="Arrêter ce minuteur" data-stop="${esc(x.id)}">✕</button></div>`).join("")}</div>
      <div class="rec-pts"><div class="dots">${etapes.map((_, i) => `<span class="dot ${i === S.step ? "on" : i < S.step ? "past" : ""}"></span>`).join("")}</div><span class="lb">${premiere ? "Avant de commencer" : `Étape ${S.step} sur ${total - 1}`}</span></div>
      <div class="rec-c">
        ${e.ouverture ? `<div class="rec-carte"><p class="rec-p">Tous les ingrédients de la recette, tels qu'elle les écrit. Les quantités de chaque étape s'affichent en petit pendant la recette.</p></div>
          <div class="rec-ing"><p class="lb">INGRÉDIENTS · ${r.por} PORTION${r.por > 1 ? "S" : ""}</p>${r.ings.map((i) => `<div class="ing"><span>${esc(i.t)}${i.o ? " <em>(facultatif)</em>" : ""}</span></div>`).join("")}</div>`
        : `<div class="rec-carte">${String(txt).split("\n").map((p) => `<p class="rec-p">${esc(p)}</p>`).join("")}
          ${mins.map((v) => `<button class="lt" data-lt="${v}" ${enCours(v) ? "disabled" : ""}>${enCours(v) ? `Minuteur de ${libelle(v)} : en cours` : `Lancer ${libelle(v)}`}</button>`).join("")}</div>
          ${ings.length ? `<div class="rec-ing"><p class="lb">POUR CETTE ÉTAPE</p>${ings.map((i) => `<div class="ing"><span>${esc(i.t)}</span></div>`).join("")}</div>` : ""}`}
        ${petits ? `<div class="petits"><p class="lb">POUR LES PETITS ET LES ALLERGÈNES</p>${r.enf ? `<p class="rs">${esc(perso(r.enf))}</p>` : ""}${r.lea ? `<p class="rs"><b>Idée pour ${esc(petitNom())} (à valider) :</b> ${esc(perso(r.lea))}</p>` : ""}${r.allerg ? `<p class="rs"><b>Allergènes courants :</b> ${esc(r.allerg)}</p>` : ""}</div>` : ""}
        ${cons ? `<div class="petits cons"><p class="lb">CONSERVATION</p>${r.garde ? `<p class="rs">${esc(r.garde)}</p>` : ""}${r.frigo ? `<p class="rs"><b>Au frigo :</b> ${esc(r.frigo)}</p>` : ""}${r.cong ? `<p class="rs"><b>Congélation :</b> ${esc(r.cong)}</p>` : ""}</div>` : ""}
      </div>
      <p class="rs pet c">L'écran reste allumé pendant la recette. Le minuteur sonne tant que l'application est ouverte.</p>
      <div class="deux-b"><button class="bt gros-b ${premiere ? "off" : ""}" id="pr" style="flex:0 0 120px" ${premiere ? "disabled" : ""}>Précédent</button>
        ${dern ? `<button class="bt gros-b fin-ok" id="fin">Terminé</button>` : `<button class="bt gros-b plein" id="su">${premiere ? "Commencer" : "Suivant"}</button>`}</div>
    </div>`;
    const q = (s) => $app.querySelector(s);
    q("#x").onclick = () => { quitterRecette(); sortir(); };
    const pr = q("#pr"), su = q("#su"), fin = q("#fin");
    if (pr) pr.onclick = () => { S.step--; sauver(); dessin(); };
    if (su) su.onclick = () => { S.step++; sauver(); dessin(); };
    if (fin) fin.onclick = async () => {
      // le temps de cuisine compte dans « Le temps passé » : la durée de la recette (la mijoteuse compte pour 25 min de travail)
      try { const n = new Date(), d = actif(r); await blocCle("cuis-" + iso() + "-" + r.id, { title: "Cuisiné : " + r.nom, cat: "repas", date: iso(), start: Math.max(0, n.getHours() * 60 + n.getMinutes() - d), dur: d, rep: "non", done: true, doneBy: moi() }); } catch (e) { /* le reste continue */ }
      S.step = 0; sauver(); quitterRecette(); sortir();
    };
    $app.querySelectorAll("[data-lt]").forEach((b) => b.onclick = () => {
      const v = +b.dataset.lt;
      S.timers = S.timers.concat([{ id: `${r.id}:${S.step}:${v}`, label: `Étape ${S.step} (${libelle(v)})`, end: Date.now() + v * 60000 }]); sauver(); dessin();
    });
    $app.querySelectorAll("[data-stop]").forEach((b) => b.onclick = () => { S.timers = S.timers.filter((x) => x.id !== b.dataset.stop); sauver(); dessin(); });
    $app.querySelectorAll("[data-ok]").forEach((b) => b.onclick = () => { S.rung = S.rung.filter((x) => x.id !== b.dataset.ok); sauver(); dessin(); });
  };
  const sortir = () => { state.view = R.de === "menu" ? "menu" : "home"; ctx.render(); };

  // Les minuteurs suivent l'horloge : au retour dans l'appli, ils se mettent à jour d'un coup.
  quitterRecette();
  const tic = () => {
    if (state.view !== "recette") return quitterRecette();
    const now = Date.now(); const finis = S.timers.filter((x) => x.end <= now);
    if (finis.length) { S.timers = S.timers.filter((x) => x.end > now); S.rung = S.rung.concat(finis); sauver(); bip(); dessin(); return; }
    $app.querySelectorAll("[data-fin]").forEach((b) => { b.textContent = mmss(+b.dataset.fin - now); });
  };
  iv = setInterval(tic, 1000);
  document.onvisibilitychange = () => { if (document.visibilityState === "visible" && state.view === "recette") { try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then((l) => { state._wl = l; }).catch(() => {}); } catch {} tic(); } };
  tic(); dessin();
}
