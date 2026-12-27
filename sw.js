// Keeps a copy of the app on the phone so it opens even without internet.
// It always asks the network first, so changes you publish show up as soon as there's a connection.
const CACHE = 'work-reports-v3';
const FILES = [
  './', './index.html', './style.css', './config.js', './i18n.js', './common.js', './app.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png',
  './manager/', './manager/index.html', './manager/manager.js', './manager/manifest.webmanifest',
  './icons/manager-192.png', './icons/manager-512.png', './manager/xlsx.js',
  './icons/company-logo.png', './icons/company-tree.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  // Only this site's own files. Sending reports (Google) and photos (Drive) are left alone.
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const network = fetch(req).then(res => {
    if (res.ok) cache.put(req, res.clone());
    return res;
  });
  network.catch(() => {});
  try {
    // A weak signal shouldn't make the app hang: after 5 seconds use the saved copy.
    return await Promise.race([network, new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), 5000))]);
  } catch (err) {
    const page = new URL(req.url).pathname.includes('/manager/') ? './manager/index.html' : './index.html';
    const saved = await cache.match(req, { ignoreSearch: true }) ||
      (req.mode === 'navigate' ? await cache.match(page) : undefined);
    return saved || network; // nothing saved yet: keep waiting for the network
  }
}
