// Κρατά τα αρχεία της εφαρμογής για χρήση χωρίς ίντερνετ (όχι τον χάρτη).
const C = 'stremma-1', F = ['./', 'app.css', 'app.js', 'geo.js', 'lib/leaflet.js', 'lib/leaflet.css', 'lib/geodesic.js', 'icon.png', 'manifest.webmanifest'];
addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x))))));
addEventListener('fetch', e => { if (new URL(e.request.url).origin === location.origin) e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true }))); });
