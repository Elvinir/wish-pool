// sw.js — 离线缓存（网络优先，断网可用，保证手机上没网也能记账）
const CACHE = 'wishpool-v3';
const CORE = [
  './', './index.html', './manifest.webmanifest',
  './css/style.css', './js/main.js', './js/core.js', './js/points.js', './js/store.js', './js/ui.js', './js/ops.js', './js/guide.js',
  './js/views/auth.js', './js/views/home.js', './js/views/wish.js', './js/views/new.js',
  './js/views/ledger.js', './js/views/trash.js', './js/views/friends.js', './js/views/settings.js',
  './icons/icon-192.png', './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// 网络优先：在线永远拿最新，断网回退缓存
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then((hit) => hit || caches.match('./index.html'))),
  );
});
