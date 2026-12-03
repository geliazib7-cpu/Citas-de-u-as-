/* Service worker v0.01 — guarda la app para que abra rápido.
   Siempre intenta primero la red (para que las actualizaciones lleguen) y usa lo guardado si no hay internet. */
const VERSION = 'unas-v0.01';
const BASICOS = ['./', 'index.html', 'cliente.html', 'estilos.css', 'marca.js', 'firebase-config.js', 'util.js', 'db.js', 'app.js', 'cliente.js', 'qrcode.js', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(BASICOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(r).then(res => {
      if (res && res.status === 200) { const copia = res.clone(); caches.open(VERSION).then(c => c.put(r, copia)).catch(() => { }); }
      return res;
    }).catch(() => caches.match(r).then(m => m || caches.match('index.html')))
  );
});
