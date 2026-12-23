// Garde l'appli disponible sans connexion. Change VERSION à chaque mise à jour des fichiers.
const VERSION = "v11";
const FICHIERS = ["./", "index.html", "style.css", "app.js", "ctx.js", "data.js", "accueil.js", "bloc.js", "agenda.js", "menu.js", "plan.js", "recette.js", "photos.js", "repas.js", "vie.js", "dessins.js", "enfants.js", "lancement.js", "reglages.js", "bilan.js", "fb.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "maison.jpg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(FICHIERS.map((f) => c.add(f).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return; // Firebase passe directement
  e.respondWith(
    fetch(e.request).then((r) => {
      const copie = r.clone();
      caches.open(VERSION).then((c) => c.put(e.request, copie));
      return r;
    }).catch(() => caches.match(e.request).then((m) => m || caches.match("index.html")))
  );
});
