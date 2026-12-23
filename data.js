// Données et règles de calcul de l'agenda (aucune IA : tout est calculé par des règles fixes).
export const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
export const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const MOIS_C = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
export const JOURS_C = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

export const CATS = [
  { id: "enfants", nom: "Enfants",     color: "#C26A80", bg: "#F6E4DB", d: "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" },
  { id: "maison",  nom: "Maison",      color: "#5FA9A3", bg: "#D9ECEA", d: "M12 3v7M9 10h6l2 11H7z" },
  { id: "courses", nom: "Courses",     color: "#E08C62", bg: "#FBE3D3", d: "M4 9h16l-2 10H6zM9 9l3-5 3 5" },
  { id: "travail", nom: "Travail",     color: "#8F4A33", bg: "#F6E4DB", d: "M4 8h16v11H4zM9 8V5h6v3" },
  { id: "repas",   nom: "Repas",       color: "#E3C86A", bg: "#F7EDC8", d: "M4 11h16a8 8 0 0 1-16 0zM8 5c0 1.5 1.5 1.5 1.5 3M13 5c0 1.5 1.5 1.5 1.5 3" },
  { id: "sortie",  nom: "Sortie",      color: "#7FB06E", bg: "#E1EBDD", d: "M12 20V10M12 12c-4 0-6-3-6-7 4 0 6 3 6 7zM12 14c3 0 5-2 5-5-3 0-5 2-5 5z" },
  { id: "rdv",     nom: "Rendez-vous", color: "#8B78B5", bg: "#E9E2F3", d: "M4 8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM4 10h16M9 3v4M15 3v4" },
  { id: "soir",    nom: "Soir",        color: "#6C9BC4", bg: "#DDE9F2", d: "M19 14A7 7 0 1 1 10 5a6 6 0 0 0 9 9z" },
  { id: "sport",   nom: "Sport",       color: "#4F9D8C", bg: "#DCEFEA", d: "M3 12h3M18 12h3M6 8v8M18 8v8M9 10v4M15 10v4M9 12h6" }
];
export const catOf = (id) => CATS.find((c) => c.id === id) || CATS[1];
export const BANDES = ["#5FA9A3", "#E08C62", "#8B78B5", "#C26A80", "#7FB06E", "#6C9BC4"];
export const TRANSPORT_CATS = ["enfants", "courses", "travail", "sortie", "rdv"];
const KEYS = [
  ["enfants", ["bébé", "bebe", "enfant", "éveil", "eveil", "sieste", "biberon", "garderie"]],
  ["maison", ["ménage", "menage", "lavage", "vaisselle", "lessive", "ranger", "cuisine", "salle de bain"]],
  ["courses", ["épicerie", "epicerie", "courses", "magasin", "pharmacie"]],
  ["travail", ["massage", "client", "travail", "comptabilité"]],
  ["rdv", ["dentiste", "médecin", "docteur", "rendez", "clinique", "pédiatre"]],
  ["repas", ["déjeuner", "dejeuner", "dîner", "diner", "souper", "repas", "lunch"]],
  ["sport", ["musculation", "yoga", "course à pied", "entraînement", "gym"]],
  ["sortie", ["marche", "parc", "sortie", "visite"]],
  ["soir", ["lecture", "film", "soirée", "bain"]]
];
export const suggestCat = (t) => {
  const x = String(t || "").toLowerCase();
  const hit = KEYS.find((k) => k[1].some((w) => x.includes(w)));
  return hit ? hit[0] : null;
};

/* ---------- Dates ---------- */
const p2 = (n) => String(n).padStart(2, "0");
export const iso = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const parseISO = (s) => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
export const dow0 = (s) => (parseISO(s).getDay() + 6) % 7; // 0 = lundi
export const weekStart = (s) => addDays(s, -dow0(s));
export const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
export const fmtH = (m) => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60), n = m % 60; return h + " h" + (n ? " " + p2(n) : ""); };
export const hmIn = (v) => { if (!v) return null; const [h, m] = String(v).split(":").map(Number); return h * 60 + (m || 0); };
export const hmOut = (m) => (m == null ? "" : `${p2(Math.floor(m / 60))}:${p2(m % 60)}`);
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- Occurrences ---------- */
// Un bloc peut durer plusieurs jours (date → date2) et se répéter (jour, semaine, mois).
export function occursOn(b, d) {
  if (b.freq > 0 && !b.fromTemplate) return false; // modèle « X fois par semaine » : il propose, il ne s'affiche pas
  const d1 = b.date, d2 = b.date2 || b.date;
  if (!d1) return false;
  const rep = b.rep || "non";
  if (rep === "non") return d >= d1 && d <= d2;
  if (d < d1) return false;
  if (b.until && d > b.until) return false;
  if (rep === "jour") return true;
  if (rep === "semaine") return (b.days && b.days.length ? b.days : [dow0(d1)]).includes(dow0(d));
  if (rep === "mois") return parseISO(d).getDate() === parseISO(d1).getDate();
  return false;
}
export const isMulti = (b) => (b.rep || "non") === "non" && b.date2 && b.date2 > b.date;
export const isDoneOn = (b, d) => (b.rep && b.rep !== "non") ? (b.doneDates || []).includes(d) : !!b.done;
export const itemDoneOn = (b, d, id) => (b.rep && b.rep !== "non") ? ((b.itemsDone || {})[d] || []).includes(id) : !!(b.items || []).find((x) => x.id === id)?.done;

// Les blocs d'un jour, prêts à afficher : { b, date, start, dur, ta, tr, multi, done }
export function dayItems(blocs, d) {
  const out = [];
  blocs.forEach((b) => {
    if (!occursOn(b, d)) return;
    const multi = isMulti(b);
    let start = Number.isInteger(b.start) ? b.start : null, dur = b.dur || 30;
    if (multi) {
      if (d !== b.date) start = 0;
      if (d === b.date2 && Number.isInteger(b.t2)) dur = Math.max(15, b.t2 - (start || 0)); else if (d !== b.date) dur = 1440;
    }
    out.push({ b, date: d, start, dur, ta: d === b.date ? (b.ta || 0) : 0, tr: (d === (b.date2 || b.date)) ? (b.tr || 0) : 0, multi, done: isDoneOn(b, d) });
  });
  return out;
}
export const monthEligible = (b) => !!b.inMonth || isMulti(b);

/* ---------- Propositions (« X fois par semaine ») ---------- */
// Un modèle (freq > 0) propose des moments libres. Rien n'est placé sans ton accord.
export function proposals(blocs, today, ref = today, ok = () => true) {
  const ws = weekStart(ref), out = [];
  const models = blocs.filter((b) => b.freq > 0 && !b.fromTemplate && ok(b));
  models.forEach((m) => {
    const accepted = blocs.filter((x) => x.fromTemplate === m.id && x.date >= ws && x.date <= addDays(ws, 6)).length;
    let need = m.freq - accepted;
    if (need <= 0) return;
    // moins d'une fois par semaine : pas de proposition si une occurrence est déjà arrivée dans les « cad » dernières semaines
    if (m.cad > 1 && blocs.some((x) => x.fromTemplate === m.id && x.date >= addDays(ws, -7 * (m.cad - 1)))) return;
    const dur = m.dur || 30, skips = m.skips || [];
    const ocal = []; // jours déjà utilisés par une acceptation de la semaine
    blocs.filter((x) => x.fromTemplate === m.id && x.date >= ws && x.date <= addDays(ws, 6)).forEach((x) => ocal.push(x.date));
    for (let i = 0; i < 7 && need > 0; i++) {
      const d = addDays(ws, i);
      if (d < today || ocal.includes(d) || skips.includes(d)) continue;
      const items = dayItems(blocs, d).filter((x) => x.start != null && !x.multi);
      const maintenant = d === today ? (() => { const n = new Date(); return Math.ceil((n.getHours() * 60 + n.getMinutes()) / 15) * 15; })() : 0;
      for (let t = Math.max(480, maintenant); t + dur <= 1200; t += 15) {
        const t1 = t + dur;
        if (!items.some((x) => t < x.start + x.dur + x.tr && x.start - x.ta < t1)) { out.push({ model: m, date: d, start: t, dur }); need--; break; }
      }
    }
  });
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
}
export function weekGoals(blocs, today, ok = () => true) {
  const ws = weekStart(today), we = addDays(ws, 6);
  return blocs.filter((b) => b.freq > 0 && !b.fromTemplate && ok(b) && !(b.cad > 1 && !blocs.some((x) => x.fromTemplate === b.id && x.date >= ws && x.date <= we))).map((m) => {
    const done = blocs.filter((x) => x.fromTemplate === m.id && x.date >= ws && x.date <= we && isDoneOn(x, x.date)).length;
    return { titre: m.title, done, goal: m.freq };
  });
}

/* ---------- Disposition des blocs qui se chevauchent ---------- */
export const PX = 1.2, DEB = 360, FIN = 1320;
export const hauteur = (dur) => (dur < 30 ? 34 : Math.max(44, Math.round(dur * PX)));
export function disposer(items) {
  const arr = items.map((it) => ({ it, s: it.start, e: it.start + Math.ceil(hauteur(it.dur) / PX) })).sort((a, b) => a.s - b.s || b.e - a.e);
  const out = []; let cl = [], cEnd = 0;
  const flush = () => {
    const cols = [];
    cl.forEach((x) => { let c = cols.findIndex((end) => end <= x.s); if (c < 0) { c = cols.length; cols.push(0); } cols[c] = x.e; x.c = c; });
    cl.forEach((x) => { x.n = cols.length; out.push(x); }); cl = [];
  };
  arr.forEach((x) => { if (cl.length && x.s >= cEnd) { flush(); cEnd = 0; } cl.push(x); cEnd = Math.max(cEnd, x.e); });
  flush(); return out;
}
