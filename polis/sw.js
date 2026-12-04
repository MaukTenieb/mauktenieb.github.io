/* Polis hors ligne : coquille en cache (mise à jour en arrière-plan), données en réseau d'abord avec repli sur la dernière copie, tuiles de carte vues gardées. */
const V = 'polis-v18', DONNEES = 'polis-donnees', TUILES = 'polis-tuiles', MAX_TUILES = 600;
const COQUILLE = ["./", "index.html", "polis.css", "polis.js", "console.js", "inventaire.js", "sauvegarde.js", "reflexes.js", "etoiles.js", "duorhogo.js", "avoir.js", "vie.js", "duorhogo/phrases.json", "lib/ciel/ciel.json", "manifest.webmanifest", "icone-192.png", "lib/leaflet/leaflet.css", "lib/leaflet/leaflet.js", "lib/police/atkinson-hyperlegible-latin-400-normal.woff2", "lib/police/atkinson-hyperlegible-latin-700-normal.woff2", "fig/aube.webp", "fig/auvergne.webp", "fig/c7h5n3o6.webp", "fig/cadaversynod.webp", "fig/croisierenoire.webp", "fig/dogxim.webp", "fig/grandcolonel.webp", "fig/hatraloves.webp", "fig/honeybuzzard.webp", "fig/maidencall.webp", "fig/malika.webp", "fig/naphta.webp", "fig/plagueofjustinian.webp", "fig/poisonedwell.webp", "fig/silentpact.webp", "fig/truce.webp", "fig/tsuipen.webp", "fig/unklemaukie.webp"];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(COQUILLE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => ![V, DONNEES, TUILES].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()).then(() => rafraichir())); });
const delai = (p, ms) => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error('délai')), ms))]);
const cle = req => { const u = new URL(req.url); return u.hostname === 'raw.githubusercontent.com' ? u.origin + u.pathname : req; }; /* les données publiées portent un paramètre anti-cache : clé sans paramètre */
async function reseauDabord(req) {
  const c = await caches.open(DONNEES), k = cle(req);
  try { const r = await delai(fetch(req), 8000); if (r.ok) { c.put(k, r.clone()); c.keys().then(k => { if (k.length > 200) k.slice(0, k.length - 200).forEach(x => c.delete(x)); }); } return r; }
  catch (e) { const m = await c.match(k); if (m) return m; throw e; }
}
async function tuile(req) {
  const c = await caches.open(TUILES), m = await c.match(req); if (m) return m;
  const r = await fetch(req); if (r.ok || r.type === 'opaque') { c.put(req, r.clone()); c.keys().then(k => { if (k.length > MAX_TUILES) k.slice(0, k.length - MAX_TUILES).forEach(x => c.delete(x)); }); }
  return r;
}
async function coquille(req) { /* réseau d'abord (4 s) pour que chaque mise à jour arrive tout de suite ; copie locale sinon */
  const c = await caches.open(V);
  try { const r = await delai(fetch(req, { cache: 'no-cache' }), 4000); if (r.ok) c.put(req, r.clone()); return r; }
  catch (e) { return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await c.match('index.html') : Response.error()); }
}
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname === 'tile.openstreetmap.org') return e.respondWith(tuile(r));
  if (u.origin === location.origin && u.pathname.startsWith(new URL('./', location).pathname)) return e.respondWith(coquille(r));
  if (u.hostname === 'raw.githubusercontent.com') return e.respondWith(reseauDabord(r)); /* météo, calcul d'itinéraires, adresses : la page gère déjà ses délais et son cache */
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l[0] ? l[0].focus() : self.clients.openWindow('./#planning'))); });

/* Données à tenir prêtes hors ligne, rafraîchies à l'installation, au retour du réseau et par synchronisation périodique (appli installée) */
const D = 'https://raw.githubusercontent.com/MaukTenieb/mauktenieb.github.io/';
const CHAUDES = [D + 'polis-donnees/index.json', D + 'polis-donnees/alertes.json', D + 'polis-donnees/statut.json', D + 'polis-bons-plans/bons-plans.json'];
async function rafraichir() { const c = await caches.open(DONNEES); await Promise.all(CHAUDES.map(u => fetch(u, { cache: 'no-cache' }).then(r => r.ok && c.put(u, r)).catch(() => {}))); }
self.addEventListener('periodicsync', e => { if (e.tag === 'polis-maj') e.waitUntil(rafraichir()); });
self.addEventListener('sync', e => { if (e.tag === 'polis-maj') e.waitUntil(rafraichir()); });
self.addEventListener('message', e => { if (e.data === 'rafraichir') e.waitUntil(rafraichir()); });
