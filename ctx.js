// Éléments partagés entre les écrans.
import { catOf } from "./data.js";
export const ctx = { api: null, state: null, demo: false, render: () => {} };
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const icone = (cat, taille = 18) => `<svg width="${taille}" height="${taille}" viewBox="0 0 24 24" fill="none" stroke="#2E2A26" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${catOf(cat).d}"/></svg>`;
export function openFeuille(html, onReady) {
  const f = document.createElement("div");
  f.className = "feuille";
  f.innerHTML = `<div class="carte" role="dialog" aria-modal="true"><div class="poignee"></div>${html}</div>`;
  f.addEventListener("click", (e) => { if (e.target === f) f.remove(); });
  document.body.appendChild(f);
  onReady && onReady(f);
  return f;
}
export function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add("sort"), 3200);
  setTimeout(() => t.remove(), 3700);
}
export const interrupteur = (id, on, titre, sous) => `
  <button type="button" class="inter" id="${id}" role="switch" aria-checked="${on}">
    <span><b>${titre}</b><small>${sous}</small></span><span class="piste ${on ? "on" : ""}"><i></i></span>
  </button>`;

export const barre = (actif) => `
  <nav class="barre"><div class="in">
    <button data-nav="home" class="${actif === "home" ? "on" : ""}">Aujourd'hui</button>
    <button data-nav="semaine" class="${actif === "semaine" ? "on" : ""}">Semaine</button>
    <button data-nav="mois" class="${actif === "mois" ? "on" : ""}">Mois</button>
    ${(ctx.state.vie?.enfants?.liste || []).length ? `<button data-nav="enfants" class="${actif === "enfants" ? "on" : ""}">Enfants</button>` : ""}
  </div></nav>`;
export function lierBarre(root) {
  root.querySelectorAll("[data-nav]").forEach((b) => b.onclick = () => { ctx.state.view = b.dataset.nav; ctx.state.scrollTop = null; ctx.render(); });
}
