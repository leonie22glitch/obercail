// Le calcul du menu de la semaine : une règle fixe (pas d'IA). Budget, puis gaspillage, puis variété, avec un peu de hasard.
import { RECETTES, PRIX, BASES, DURABLES } from "./repas.js";
const DUR = new Set(DURABLES);

export const PAR_ID = Object.fromEntries(RECETTES.map((r) => [r.id, r]));
const SOUPERS = RECETTES.filter((r) => r.cat === "souper");
const DEJEUNERS = RECETTES.filter((r) => r.cat === "dejeuner" && (r.min || 0) <= 25);
const TOUT_COL = RECETTES.filter((r) => r.cat === "collation");
const COLLATIONS = TOUT_COL.filter((r) => ["Simple", "Crudités et trempette", "Prêt à manger"].includes(r.typ));
const SOUPES_SALADES = TOUT_COL.filter((r) => ["Soupe", "Salade de pâtes", "Salade de légumes"].includes(r.typ) && r.nom !== "Salade de concombres");
const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// Temps actif (en min) : « min » compte aussi la mijoteuse ; au-delà de 150 min on compte 25 min de travail. Sans durée : 30 min (10 pour une collation).
export const actif = (r) => (r.min == null ? (r.cat === "collation" ? 10 : 30) : r.min >= 150 ? 25 : r.min);
// Goûts : on retire les recettes avec une protéine ou un aliment que la personne évite.
const evite = (r, cfg) => {
  const P = (cfg.sansProt || []).map(norm), A = (cfg.sans || []).map(norm).filter(Boolean);
  if (P.length && r.prot && P.some((p) => norm(r.prot).includes(p))) return true;
  if (!A.length) return false;
  const T = norm(r.nom) + " " + r.ings.filter((i) => !i.o).map((i) => norm(i.d || i.b)).join(" ");
  return A.some((a) => T.includes(a));
};
const permis = (P, cfg) => { const L = P.filter((r) => !evite(r, cfg)); return L.length >= 5 ? L : P; };
export const SLOTS = [["dej", "Déjeuner"], ["din", "Dîner"], ["sou", "Souper"], ["col", "Collation"]];
export const SEMAINES_PAR_MOIS = 30.4 / 7;
export const MARGE_MOIS = 20; // le menu peut dépasser le budget du mois de 20 $ au plus
const ESTIME_SANS_PRIX = 4; // prix moyen par défaut d'un ingrédient sans prix (marqué « estimation »)

function graine(s) { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return h >>> 0; }
function hasard(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const nomBase = (b) => (BASES[b] ? BASES[b][0] : b);
export const rayonBase = (b) => (BASES[b] && BASES[b][1]) || "garde-manger";

/* Le panier : besoins en grammes par ingrédient, puis emballages entiers (le moins cher pour la quantité). */
export function panier(entrees) {
  const besoin = {}; const de = {};
  entrees.forEach(({ r, echelle }) => r.ings.forEach((i) => {
    if (i.o || !i.b || !(i.g > 0) || i.b === "eau") return;
    besoin[i.b] = (besoin[i.b] || 0) + i.g * echelle;
    (de[i.b] = de[i.b] || new Set()).add(r.nom);
    if (i.y === "garde-manger") (de[i.b].pantry = true);
  }));
  const lignes = [];
  Object.keys(besoin).forEach((b) => {
    const need = besoin[b]; const rayon = rayonBase(b);
    const opts = PRIX[b];
    let cout, prix = 0, n = 1, fmt = "", produit = "", estime = false;
    const durable = DUR.has(b); // se garde longtemps (garde-manger, congélateur : durées de Santé Canada) : le reste de l'emballage sert aux semaines suivantes
    if (opts && opts.length) {
      let best = null;
      opts.forEach(([p, sz, nm, f]) => { const k = Math.max(1, Math.ceil(need / sz - 1e-9)); const c = k * p; if (!best || c < best.c) best = { c, k, nm, f, part: need / sz * p }; });
      prix = best.c; cout = durable ? Math.min(best.c, best.part) : best.c; n = best.k; fmt = best.f; produit = best.nm;
    } else { cout = prix = rayon.startsWith("SAQ") ? 0 : ESTIME_SANS_PRIX; estime = true; fmt = ""; produit = ""; }
    lignes.push({ b, nom: nomBase(b), rayon, need, n, fmt, produit, cout, prix, durable, estime, recettes: [...de[b]] });
  });
  return lignes;
}
export const horsBudget = (l) => /^SAQ/i.test(l.rayon) || /^Aucun/i.test(l.rayon);
export const totalBudget = (lignes) => lignes.filter((l) => !horsBudget(l)).reduce((s, l) => s + l.cout, 0);

/* Combien de fois la recette : un souper nourrit les adultes ce soir-là + le dîner en restes du lendemain ; on arrondit au demi-recette. */
export const echelle = (r, adultes) => {
  const portions = adultes * (r.cat === "souper" ? 2 : 1);
  return Math.max(0.5, Math.ceil((portions / (r.por || 2)) * 2 - 1e-9) / 2);
};

/* Génère la semaine : renvoie { jours: [ {dej, din, sou, col} ] } où chaque case = { id, fixe, restes? } */
export function planifier(sem, cfg, choix) {
  const adultes = cfg.adultes, budgetSem = (adultes * cfg.bpp) / SEMAINES_PAR_MOIS;
  const rnd = hasard(graine(sem + ":" + (cfg.graine || 0)));
  const SOUP = permis(SOUPERS, cfg), DEJ = permis(DEJEUNERS, cfg), COL = permis(COLLATIONS, cfg), SS = permis(SOUPES_SALADES, cfg);
  const limite = cfg.cuisine ? cfg.cuisine * 60 : 0;
  const cases = Array.from({ length: 7 }, () => ({}));
  const entrees = () => {
    const E = [];
    cases.forEach((j) => ["dej", "sou", "col"].forEach((s) => { if (j[s] && j[s].id) E.push({ r: PAR_ID[j[s].id], echelle: echelle(PAR_ID[j[s].id], adultes) }); }));
    cases.forEach((j) => { if (j.din && j.din.id && j.din.restes === undefined) E.push({ r: PAR_ID[j.din.id], echelle: echelle(PAR_ID[j.din.id], adultes) }); });
    return E;
  };
  // 1) les repas choisis par la personne
  Object.entries(choix || {}).forEach(([k, v]) => {
    const [d, s] = k.split("-"); if (!PAR_ID[v.id] && !v.restes && !v.libre) return; cases[+d][s] = { ...v };
  });
  // 1b) soupers cuisinés par semaine : les autres soirs sont « libres » (restes, commande, souper simple), sans recette ni coût
  const nSoupers = Math.min(7, Math.max(1, Math.round(cfg.soupers || 7)));
  [4, 6, 2, 5, 1, 3, 0].filter((j) => !cases[j].sou).slice(0, Math.max(0, 7 - nSoupers - cases.filter((c) => c.sou && c.sou.libre).length)).forEach((j) => { cases[j].sou = { libre: true }; });
  const utilises = () => new Set(cases.flatMap((j) => ["dej", "sou", "col", "din"].map((s) => j[s] && j[s].id)).filter(Boolean));
  const eleve = () => cases.filter((j) => j.sou && j.sou.id && (PAR_ID[j.sou.id].sod || 0) >= 1000).length;
  const fraisCommuns = (r, E) => {
    const dejaBases = new Set(E.flatMap((e) => e.r.ings.filter((i) => !i.o && i.b).map((i) => i.b)));
    let pts = 0; r.ings.forEach((i) => { if (!i.o && i.b && dejaBases.has(i.b)) pts += i.y === "frais" ? 1.2 : 0.4; });
    return pts;
  };
  const choisir = (pool, j, s, interdits) => {
    const E = entrees(); const base = totalBudget(panier(E));
    let meilleur = null;
    pool.forEach((r) => {
      if (interdits.has(r.id)) return;
      if (s === "sou" && (r.sod || 0) >= 1000 && eleve() >= 1) return;
      const apres = totalBudget(panier(E.concat([{ r, echelle: echelle(r, adultes) }])));
      let score = -(apres - base) * (cfg.luxe ? -0.6 : 1.0); // 2) budget : points en moins si ça fait monter le total
      score += fraisCommuns(r, E) * 1.5; // 3) gaspillage
      if (s === "sou") { // 4) variété : même viande dans les jours voisins
        [j - 1, j - 2].forEach((x) => { const o = cases[x] && cases[x].sou; if (o && o.id && PAR_ID[o.id].prot === r.prot && r.prot !== "Végétarien") score -= 6; });
      }
      score += rnd() * 3; // 5) un peu de hasard
      if (!meilleur || score > meilleur.score) meilleur = { r, score };
    });
    return meilleur && meilleur.r;
  };
  for (let j = 0; j < 7; j++) {
    if (!cases[j].sou) { const r = choisir(SOUP, j, "sou", utilises()); if (r) cases[j].sou = { id: r.id }; }
  }
  for (let j = 0; j < 7; j++) {
    if (!cases[j].dej) { const r = choisir(DEJ, j, "dej", new Set(cases.slice(Math.max(0, j - 2), j).map((c) => c.dej && c.dej.id))); if (r) cases[j].dej = { id: r.id }; }
    if (!cases[j].col) { const r = choisir(COL, j, "col", utilises()); if (r) cases[j].col = { id: r.id }; }
    if (!cases[j].din) {
      if (j === 0) { const r = choisir(SS, j, "din", utilises()); if (r) cases[j].din = { id: r.id }; }
      else if (cases[j - 1].sou && cases[j - 1].sou.libre) { const r = choisir(SS, j, "din", utilises()); if (r) cases[j].din = { id: r.id }; else cases[j].din = { restes: null }; }
      else cases[j].din = { restes: (cases[j - 1].sou && cases[j - 1].sou.id) || null };
    }
  }
  // 5b) temps de cuisine : si le total dépasse les heures choisies, on remplace le souper non fixé le plus long par un plus court
  const minutes = () => cases.reduce((t, c) => t + ["sou", "dej", "col"].reduce((u, k) => u + (c[k] && c[k].id ? actif(PAR_ID[c[k].id]) : 0), 0), 0);
  for (let essai = 0; limite && essai < 20 && minutes() > limite; essai++) {
    const cand = []; cases.forEach((c, j) => { if (c.sou && c.sou.id && !(choix || {})[j + "-sou"]) cand.push([j, actif(PAR_ID[c.sou.id])]); });
    cand.sort((a, b) => b[1] - a[1]);
    if (!cand.length) break;
    const j = cand[0][0]; const ancien = cases[j].sou; delete cases[j].sou;
    const r = choisir(SOUP.filter((x) => actif(x) < cand[0][1]), j, "sou", utilises());
    if (!r) { cases[j].sou = ancien; break; }
    cases[j].sou = { id: r.id };
    if (cases[j + 1] && cases[j + 1].din && cases[j + 1].din.restes != null && !(choix || {})[(j + 1) + "-din"]) cases[j + 1].din = { restes: r.id };
  }
  // 6) vérification : au-delà du budget + 20 $ par mois, on remplace le souper non fixé le plus cher
  const marge20 = MARGE_MOIS / SEMAINES_PAR_MOIS;
  for (let essai = 0; essai < 25; essai++) {
    const total = totalBudget(panier(entrees()));
    if (total <= budgetSem + marge20) break;
    const cand = []; cases.forEach((c, j) => { if (c.sou && c.sou.id && !(choix || {})[j + "-sou"]) cand.push([j, PAR_ID[c.sou.id].cout]); });
    if (!cand.length) break;
    cand.sort((a, b) => b[1] - a[1]);
    const j = cand[0][0]; const ancien = cases[j].sou; delete cases[j].sou;
    const r = choisir(SOUP.filter((x) => x.cout < PAR_ID[ancien.id].cout && (!limite || actif(x) <= actif(PAR_ID[ancien.id]) || minutes() <= limite)), j, "sou", utilises());
    if (!r) { cases[j].sou = ancien; break; }
    cases[j].sou = { id: r.id };
    if (cases[j + 1] && cases[j + 1].din && cases[j + 1].din.restes != null && !(choix || {})[(j + 1) + "-din"]) cases[j + 1].din = { restes: r.id };
  }
  // les restes suivent le souper de la veille (même après un changement)
  for (let j = 1; j < 7; j++) if (cases[j].din && cases[j].din.restes !== undefined && !(choix || {})[j + "-din"] && cases[j - 1].sou && cases[j - 1].sou.id) cases[j].din = { restes: cases[j - 1].sou.id };
  // lunchs à emporter : le dîner des premiers jours de semaine est étiqueté (les restes se transportent bien)
  const nLunchs = Math.min(5, Math.max(0, Math.round(cfg.lunchs || 0)));
  for (let j = 0; j < nLunchs; j++) if (cases[j].din) cases[j].din = { ...cases[j].din, lunch: true };
  const E = entrees(); const lignes = panier(E);
  return { cases, lignes, total: totalBudget(lignes), budgetSem, adultes, minutes: minutes(), limite };
}

/* Un autre repas pour une case : le meilleur candidat différent de l'actuel. */
export function autreRepas(sem, cfg, choix, j, s) {
  const pool = permis(s === "sou" ? SOUPERS : s === "dej" ? DEJEUNERS : s === "col" ? COLLATIONS : SOUPES_SALADES, cfg);
  const plan = planifier(sem, cfg, choix);
  const actuel = plan.cases[j][s];
  const pris = new Set(plan.cases.flatMap((c) => ["dej", "sou", "col", "din"].map((x) => c[x] && c[x].id)).filter(Boolean));
  const base = plan.cases.map((c) => ({ ...c }));
  const sansCe = plan.cases.flatMap((c, jj) => ["dej", "sou", "col"].map((x) => (jj === j && x === s) ? null : (c[x] && c[x].id ? { r: PAR_ID[c[x].id], echelle: echelle(PAR_ID[c[x].id], cfg.adultes) } : null))).filter(Boolean);
  const b0 = totalBudget(panier(sansCe));
  const rnd = hasard(graine(sem + j + s + Date.now()));
  let meilleur = null;
  pool.forEach((r) => {
    if (pris.has(r.id) || (actuel && r.id === actuel.id)) return;
    const c = totalBudget(panier(sansCe.concat([{ r, echelle: echelle(r, cfg.adultes) }]))) - b0;
    const score = -c + rnd() * 4;
    if (!meilleur || score > meilleur.score) meilleur = { r, score };
  });
  return meilleur && meilleur.r;
}

/* Les bornes du curseur de budget (par adulte, par mois) : le moins cher et le plus cher que la banque de recettes permet. */
export function bornes(adultes) {
  const sem = "2026-01-05"; const arr = (x) => Math.round(x / 10) * 10;
  const bas = planifier(sem, { adultes, bpp: 1, graine: 0 }, {}).total;
  const haut = planifier(sem, { adultes, bpp: 9999, graine: 0, luxe: true }, {}).total;
  const mi = arr((bas * SEMAINES_PAR_MOIS) / adultes);
  return [mi, Math.min(arr((haut * SEMAINES_PAR_MOIS) / adultes), arr(mi * 1.8))];
}

/* Congélation : un seul coup d'œil, pas de calcul de stock pour l'instant. */
export const frais = (n) => (n || 0).toFixed(2).replace(".", ",");
