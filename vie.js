// Données de la vie de famille (enfants, suivi, qui fait quoi…) : un document par sujet, partagé par les parents.
import { ctx } from "./ctx.js";
import { iso, parseISO } from "./data.js";

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
export const vie = (id, def) => (ctx.state.vie && ctx.state.vie[id]) ?? def;
export async function sauver(id, obj) {
  ctx.state.vie = ctx.state.vie || {}; ctx.state.vie[id] = obj;
  await ctx.api.setVie(ctx.state.profile.familyId, id, obj);
}
export const moi = () => ctx.state.user.uid;
export const nomDe = (u) => {
  const { state } = ctx; if (u === moi()) return state.profile.prenom || "Moi";
  return (state.family?.noms || {})[u] || "Mon partenaire";
};
export const partenaire = () => (ctx.state.family?.members || []).find((m) => m !== moi()) || null;
export const nbAdultes = () => Math.max(1, (ctx.state.family?.members || []).length);

/* ---------- Enfants ---------- */
export const enfants = () => vie("enfants", { liste: [] }).liste || [];
export const enfantPar = (id) => enfants().find((e) => e.id === id);
export async function majEnfant(id, patch) {
  const d = vie("enfants", { liste: [] });
  await sauver("enfants", { ...d, liste: d.liste.map((e) => (e.id === id ? { ...e, ...(typeof patch === "function" ? patch(e) : patch) } : e)) });
}
export function ageMois(naiss, ref = iso()) {
  if (!naiss) return 0;
  const a = parseISO(naiss), b = parseISO(ref);
  let m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth();
  if (b.getDate() < a.getDate()) m--;
  return Math.max(0, m);
}
export const groupe = (m) => (m < 12 ? "bebe" : m < 60 ? "petit" : "grand");
export function ageTexte(naiss) {
  const m = ageMois(naiss);
  if (m < 1) { const j = Math.max(0, Math.round((parseISO(iso()) - parseISO(naiss)) / 86400000)); return `${j} jour${j > 1 ? "s" : ""}`; }
  if (m < 24) return `${m} mois`;
  const a = Math.floor(m / 12), r = m % 12;
  return `${a} an${a > 1 ? "s" : ""}${r ? ` et ${r} mois` : ""}`;
}
export const version = (m) => (m < 24 ? "bebe" : m < 84 ? "petit" : "grand");

/* ---------- Suivi (événements datés, un document par enfant et par mois) ---------- */
const ym = (d) => d.slice(0, 7);
export const cleSuivi = (id, d) => `suivi-${id}-${ym(d)}`;
export const evJour = (id, d) => (vie(cleSuivi(id, d), { ev: [] }).ev || []).filter((e) => iso(new Date(e.t)) === d).sort((a, b) => a.t - b.t);
export async function ajouterEv(id, ev) {
  const d = iso(new Date(ev.t || Date.now())), cle = cleSuivi(id, d), doc = vie(cle, { ev: [] });
  const e = { id: uid(), t: Date.now(), par: moi(), ...ev };
  await sauver(cle, { ev: [...(doc.ev || []), e] }); return e;
}
export async function retirerEv(id, e) {
  const cle = cleSuivi(id, iso(new Date(e.t))), doc = vie(cle, { ev: [] });
  await sauver(cle, { ev: (doc.ev || []).filter((x) => x.id !== e.id) });
}
export const tousEv = (id) => Object.entries(ctx.state.vie || {}).filter(([k]) => k.startsWith(`suivi-${id}-`)).flatMap(([, v]) => v.ev || []);
export const hm = (t) => { const d = new Date(t); return d.getHours() * 60 + d.getMinutes(); };
// Un chronomètre en cours garde son heure de départ : le temps reste juste même écran éteint.
export const enCours = (id) => vie(`enc-${id}`, {}).c || null;
export const durTxt = (ms) => { const s = Math.max(0, Math.round(ms / 1000)), m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min ${String(s % 60).padStart(2, "0")} s`; };

/* ---------- Blocs fixes créés par l'appli (garderie, école, tâches choisies au questionnaire) ---------- */
// qkey : identifiant stable, pour mettre à jour le même bloc au lieu d'en créer un deuxième.
export async function blocCle(qkey, data) {
  const { state, api } = ctx, fid = state.profile.familyId;
  const ex = state.blocs.find((b) => b.qkey === qkey);
  if (!data) { if (ex) await api.removeBloc(fid, ex.id); return; }
  if (data._assign !== undefined) { // qui : un identifiant de parent, « deux » ou « any », traduit selon le propriétaire du bloc
    const a = data._assign, prop = ex ? ex.owner : state.user.uid; data = { ...data }; delete data._assign;
    data.who = a === "deux" ? "deux" : a === "any" || !a ? "any" : a === prop ? "moi" : "partenaire";
  }
  const base = { title: "", cat: "maison", date: iso(), start: null, dur: 30, ta: 0, tr: 0, rep: "non", days: [], items: [], note: "", rappel: false, inMonth: false, freq: 0, who: "any", aplacer: false, epicerie: false };
  if (ex) await api.updateBloc(fid, ex.id, data); else await api.addBloc(fid, state.user.uid, { ...base, ...data, qkey });
}

/* ---------- À qui est ce bloc ? (agenda commun, mais « À placer » et « Proposé pour toi » = les siens) ---------- */
export function pourMoi(b) {
  const me = ctx.state.user.uid;
  if (!b.owner || (ctx.state.family?.members || []).length < 2) return true;
  if (b.who === "partenaire") return b.owner !== me;
  if (b.who === "moi") return b.owner === me;
  return true;
}
export const invitationPour = (b) => !!b.invite && b.owner && b.owner !== ctx.state.user.uid && (b.who === "partenaire" || b.who === "deux") && !(b.inv || {})[ctx.state.user.uid];
export const refusPour = (b) => !!b.invite && b.owner === ctx.state.user.uid && Object.values(b.inv || {}).includes("non") && !b.refusVu;
