/* Offline cache: static shell, stale-while-revalidate. Bump VERSION to invalidate. */
const VERSION = 'pc-portfolio-shell-20261211-reviewed';
const SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "assets/Pandari_Chundru_CV.pdf",
  "assets/evaluation.svg",
  "assets/favicon.svg",
  "assets/fonts/instrument-serif-400-italic.woff2",
  "assets/fonts/instrument-serif-400.woff2",
  "assets/fonts/instrument-serif-latin-400-italic.woff2",
  "assets/fonts/instrument-serif-latin-400-normal.woff2",
  "assets/fonts/inter-400.woff2",
  "assets/fonts/inter-500.woff2",
  "assets/fonts/inter-600.woff2",
  "assets/fonts/inter-700.woff2",
  "assets/fonts/inter-latin-400-normal.woff2",
  "assets/fonts/inter-latin-500-normal.woff2",
  "assets/fonts/inter-latin-600-normal.woff2",
  "assets/fonts/inter-latin-700-normal.woff2",
  "assets/fonts/jetbrains-mono-500.woff2",
  "assets/fonts/jetbrains-mono-latin-500-normal.woff2",
  "assets/icon-192.png",
  "assets/icon-512.png",
  "assets/logo.svg",
  "assets/mri.svg",
  "assets/network.svg",
  "assets/og.png",
  "assets/pump.svg",
  "assets/spark.svg",
  "assets/support.svg",
  "js/app.js",
  "js/cursor-lens.js",
  "js/cursor.js",
  "js/glass.js",
  "js/lens.js",
  "js/letterfall.js",
  "js/liquid-glass-ui.js",
  "js/motion.js",
  "js/navigation.js",
  "js/projects.js",
  "css/fonts.css",
  "css/liquid-glass.css",
  "css/poster.css",
  "css/styles.css",
  "css/tokens.css"
];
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
