const CACHE = 'tontinepro-v6';
const ASSETS = [
  '/', '/tarifs', '/a-propos', '/faq', '/contact', '/conditions', '/confidentialite',
  '/connexion', '/inscription', '/compte', '/app',
  '/assets/style.css', '/assets/script.js', '/assets/config.js', '/assets/client.js', '/assets/nav.js', '/assets/auth.js', '/assets/account.js', '/assets/app.js', '/assets/apple-touch-icon.png', '/assets/logo.png',
  '/assets/icon-192.png', '/assets/icon-512.png', '/manifest.webmanifest'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  e.respondWith(
    caches.match(req).then(cached => {
      const network = fetch(req).then(resp => {
        if (resp && resp.status === 200) {
          const copy = resp.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return resp;
      }).catch(() => cached || caches.match('/'));
      return cached || network;
    })
  );
});
