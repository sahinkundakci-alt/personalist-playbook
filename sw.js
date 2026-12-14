// Çevrimdışı çalışma: önbellekten aç, arka planda güncelle
const CACHE = 'playbook-v19-2';
const FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/court.js', 'js/timeline.js', 'js/view3d.js', 'js/clips.js', 'js/manken.js', 'data/manken.json', 'data/manken.bin', 'data/manken.jpg',
  'vendor/three.module.min.js', 'vendor/html2canvas.min.js', 'vendor/jspdf.umd.min.js',
  'fonts/bc-500.woff2', 'fonts/bc-700.woff2', 'fonts/bc-800.woff2', 'fonts/bc-ext-500.woff2', 'fonts/bc-ext-700.woff2', 'fonts/bc-ext-800.woff2',
  'manifest.webmanifest', 'data/pool.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
