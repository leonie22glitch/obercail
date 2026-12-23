// Photos des blocs : elles restent dans cet appareil (gratuit, rien n'est envoyé sur internet).
const NOM = "obercail-photos";
const ouvrir = () => new Promise((ok, ko) => {
  if (!window.indexedDB) return ko(new Error("indisponible"));
  const r = indexedDB.open(NOM, 1);
  r.onupgradeneeded = () => { const s = r.result.createObjectStore("p", { keyPath: "id", autoIncrement: true }); s.createIndex("bloc", "bloc"); };
  r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
});
const tx = async (mode, f) => { const db = await ouvrir(); return new Promise((ok, ko) => { const t = db.transaction("p", mode); const s = t.objectStore("p"); const res = f(s); t.oncomplete = () => ok(res && res.result !== undefined ? res.result : undefined); t.onerror = () => ko(t.error); }); };

/* Réduit la photo (1200 px au plus) pour ménager la mémoire du téléphone. */
function reduire(fichier) {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(fichier); const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1200 / Math.max(img.width, img.height)); const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => { URL.revokeObjectURL(url); b ? ok(b) : ko(new Error("photo")); }, "image/jpeg", 0.82);
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("photo")); }; img.src = url;
  });
}
export async function ajouterPhoto(bloc, fichier) { const b = await reduire(fichier); await tx("readwrite", (s) => s.add({ bloc, blob: b, t: Date.now() })); }
export async function photosDe(bloc) {
  const db = await ouvrir();
  return new Promise((ok, ko) => { const r = db.transaction("p").objectStore("p").index("bloc").getAll(bloc); r.onsuccess = () => ok(r.result || []); r.onerror = () => ko(r.error); });
}
export const retirerPhoto = (id) => tx("readwrite", (s) => s.delete(id));
export async function deplacer(de, vers) { const L = await photosDe(de); await tx("readwrite", (s) => L.forEach((p) => s.put({ ...p, bloc: vers }))); }
export async function toutesDe(bloc) { const L = await photosDe(bloc); await tx("readwrite", (s) => L.forEach((p) => s.delete(p.id))); }
