// Ανοίγει την εφαρμογή από το κινητό, και χωρίς ίντερνετ (όχι τον χάρτη). Αύξησε τον αριθμό σε κάθε έκδοση.
const C = 'stremma-25', F = ['./', 'app.css', 'app.js', 'geo.js', 'varieties.js', 'photos.js', 'kaek.js', 'import.js', 'backup.js', 'excel.js', 'lib/leaflet.js', 'lib/leaflet.css', 'lib/geodesic.js', 'dma.png', 'dma-192.png', 'manifest.webmanifest'];
addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('stremma-') && x !== C).map(x => caches.delete(x))))));
addEventListener('fetch', e => { if (new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
