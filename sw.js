/* Service worker SI-PREG: cache cangkang aplikasi saja. Data API TIDAK PERNAH di-cache (privasi data pegawai). */
const VERSI = 'sipreg-v1.1.1';
const CANGKANG = ['./', 'index.html', 'js/qr.js', 'css/style.css?v=1.1.1', 'js/config.js', 'js/ikon.js', 'js/xlsx.js', 'js/core.js?v=1.1.1', 'js/halaman.js?v=1.1.1', 'js/app.js?v=1.1.1', 'manifest.json', 'icons/icon.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSI).then(c => c.addAll(CANGKANG)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSI).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;                 // panggilan GAS (lintas-origin/POST) selalu langsung ke jaringan
  e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(VERSI).then(ch => ch.put(r, c)); } return res; }).catch(() => caches.match(r).then(m => m || caches.match('index.html'))));
});
