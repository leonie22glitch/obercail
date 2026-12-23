// Réglages : famille, partenaire, questionnaire, rappels, confidentialité, suppression du compte.
import { ctx, esc, toast, openFeuille, interrupteur } from "./ctx.js";
import { moi, nomDe, partenaire, nbAdultes } from "./vie.js";
import { Q, saveQ } from "./lancement.js";

export const TEXTE_SANTE = `<p><b>Santé et alimentation.</b> Obercail est un outil d'organisation. Il ne donne aucun avis médical et ne remplace ni ton médecin, ni une nutritionniste, ni les conseils de ton professionnel de la santé. Pour les enfants et les bébés, vérifie toujours avec lui. Les recettes montrent leurs allergènes courants, mais tu dois lire l'étiquette des produits.</p>
<p><b>Tes renseignements.</b> L'appli garde le strict minimum : ton prénom, ton courriel et ce que tu y écris (agenda, menus, enfants). Rien n'est vendu ni partagé, sauf avec les personnes de ta famille que tu invites. Les photos restent sur ton téléphone. Tu peux supprimer ton compte quand tu veux : tes renseignements personnels et tes réponses au questionnaire sont alors supprimés, et ce qui est commun à la famille reste pour l'autre parent. Si tu es le dernier parent, tout est supprimé.</p>
<p><b>Contact.</b> Pour un problème, une question ou une demande de suppression de tes données : massotherapie.leonie@gmail.com.</p>`;

export function renderReglages($app) {
  const { state, api } = ctx; const p = state.profile, part = partenaire();
  const rap = Q().rappels !== false;
  $app.innerHTML = `<div class="page"><div class="entete"><div><button class="lien g" id="ret">‹ Retour</button><h1 class="hand jour-h">Réglages</h1></div></div>
    <div class="lb">TOI</div><div class="menu">
      <button id="prenom">Mon prénom : <b>${esc(p.prenom || "")}</b></button>
      <button id="nomfam">Nom de la famille : <b>${esc(state.family?.nom || "")}</b></button>
      <button id="qq">Questionnaire (tes réponses)</button>
      ${nbAdultes() > 1 ? `<button id="qqf">Qui fait quoi ?</button>` : ""}
    </div>
    <div class="lb">AVEC TON PARTENAIRE</div>
    <p class="rs">${part ? `Dans la famille : ${esc(nomDe(moi()))} et ${esc(nomDe(part))}.` : "Pour l'instant, tu es seul·e dans la famille."}</p>
    ${nbAdultes() < 2 ? `<button class="bouton-clair" id="inv">Inviter mon partenaire</button><p class="rs pt">Un code à usage unique est créé. Ton partenaire le tape à l'écran « J'ai un code » pour rejoindre ta famille.</p>` : ""}
    <div class="lb">RAPPELS</div>${interrupteur("rp", rap, "Rappels dans l'appli", rap ? "Un message s'affiche à l'heure des blocs." : "Aucun rappel.")}
    <p class="rs pt">Aucune notification quand l'appli est fermée : ça garde l'appli gratuite.</p>
    <div class="lb">À PROPOS</div><div class="menu"><button id="avis">Avis santé et confidentialité</button></div>
    <div class="lb">COMPTE</div><div class="menu"><button id="sortir">Me déconnecter</button><button id="suppr" class="danger-t">Supprimer mon compte</button></div>
    ${ctx.demo ? `<p class="mention">(Mode démonstration)</p>` : ""}<div style="height:90px"></div></div>`;
  $app.querySelector("#ret").onclick = () => { state.view = "home"; state.scrollTop = null; ctx.render(); };
  $app.querySelector("#qq").onclick = () => { state.qMode = "index"; state.view = "quest"; ctx.render(); };
  const qq = $app.querySelector("#qqf"); if (qq) qq.onclick = () => { state.view = "qqf"; ctx.render(); };
  $app.querySelector("#rp").onclick = async () => { await saveQ({ rappels: !rap }); ctx.render(); };
  $app.querySelector("#avis").onclick = () => openFeuille(`<h2 class="hand">Avis santé et confidentialité</h2><div class="texte-l">${TEXTE_SANTE}</div>`);
  $app.querySelector("#sortir").onclick = async () => { await api.signOut(); };
  $app.querySelector("#prenom").onclick = () => openFeuille(`<h2 class="hand">Mon prénom</h2><form id="f"><label class="champ"><input name="n" maxlength="30" value="${esc(p.prenom || "")}"></label><button class="bouton">Enregistrer</button></form>`, (g) => {
    g.querySelector("form").onsubmit = async (e) => { e.preventDefault(); const n = g.querySelector("input").value.trim(); if (!n) return; state.profile = { ...p, prenom: n }; await api.updateProfile(state.user.uid, { prenom: n }); try { await api.setNom(p.familyId, state.user.uid, n); state.family = { ...state.family, noms: { ...(state.family.noms || {}), [state.user.uid]: n } }; } catch {} g.remove(); ctx.render(); };
  });
  $app.querySelector("#nomfam").onclick = () => openFeuille(`<h2 class="hand">Nom de la famille</h2><form id="fn"><label class="champ"><span>Comment s'appelle votre famille ?</span><input name="n" maxlength="40" value="${esc(state.family?.nom || "")}"></label><button class="bouton">Enregistrer</button></form>`, (g) => {
    g.querySelector("form").onsubmit = async (e) => { e.preventDefault(); const n = g.querySelector("input").value.trim() || "Ma famille"; await api.renameFamily(p.familyId, n); state.family = { ...state.family, nom: n }; g.remove(); ctx.render(); };
  });
  const inv = $app.querySelector("#inv"); if (inv) inv.onclick = async () => {
    inv.disabled = true;
    try {
      const code = await api.creerCodePartenaire(p.familyId, state.user.uid);
      openFeuille(`<h2 class="hand">Code pour ton partenaire</h2><div class="code-g">${esc(code)}</div>
        <p class="rs">Donne-lui ce code. Il ne sert qu'une fois. Ton partenaire ouvre l'appli, touche « J'ai un code », entre le code, son prénom, son courriel et un mot de passe.</p>
        <button class="bouton" id="cp">Copier le code</button>`, (g) => { g.querySelector("#cp").onclick = async () => { try { await navigator.clipboard.writeText(code); toast("Code copié."); } catch { toast("Note-le bien : " + code); } }; });
    } catch (e) { toast("Le code n'a pas pu être créé. Réessaie."); }
    inv.disabled = false;
  };
  if (state.ouvrirInvitation) { state.ouvrirInvitation = false; setTimeout(() => { const i = $app.querySelector("#inv"); if (i) i.click(); }, 50); }
  $app.querySelector("#suppr").onclick = () => openFeuille(`<h2 class="hand">Supprimer mon compte</h2>
    <p class="rs">Tes renseignements personnels et tes réponses sont supprimés. Ce qui est commun à la famille (agenda, menus, enfants, recettes) reste pour l'autre parent. Si tu es le dernier parent, tout est supprimé. Cette action ne se défait pas.</p>
    <label class="champ"><span>Écris ton mot de passe pour confirmer</span><input id="mdp" type="password" autocomplete="current-password"></label>
    <p class="rs c erreur-t" id="em" role="alert"></p><button class="bouton danger" id="oui">Supprimer définitivement</button>`, (g) => {
    g.querySelector("#oui").onclick = async () => {
      const b = g.querySelector("#oui"); b.disabled = true; b.textContent = "Un instant…";
      try { await api.deleteAccount(p.familyId, state.user.uid, g.querySelector("#mdp").value); g.remove(); }
      catch (e) { g.querySelector("#em").textContent = e.message || "La suppression n'a pas fonctionné. Réessaie."; b.disabled = false; b.textContent = "Supprimer définitivement"; }
    };
  });
}
