/* Offline cache: static shell, stale-while-revalidate. Bump VERSION to invalidate. */
const VERSION = 'pc-portfolio-shell-20261210';
const SHELL = ['./','index.html','css/tokens.css','css/styles.css','js/motion.js','js/glass.js','js/navigation.js','js/cursor.js','js/letterfall.js','js/projects.js','js/app.js','assets/favicon.svg','assets/logo.svg','manifest.webmanifest','css/fonts.css','js/lens.js','assets/fonts/inter-latin-400-normal.woff2','assets/fonts/inter-latin-500-normal.woff2','assets/fonts/inter-latin-600-normal.woff2','assets/fonts/inter-latin-700-normal.woff2','assets/fonts/instrument-serif-latin-400-normal.woff2','assets/fonts/instrument-serif-latin-400-italic.woff2','assets/fonts/jetbrains-mono-latin-500-normal.woff2'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(req);
    const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  }));
});
