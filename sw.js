// sw.js ── 앱 셸을 통째로 저장해 두고 오프라인에서도 연다.
// VERSION 과 FILES 는 `node tools/build.mjs` 가 파일 내용으로 다시 만든다(직접 고치지 않는다).
const VERSION = '1.1.0-52a0919c3c';
const FILES = [
  './',
  './css/style.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
  './index.html',
  './js/ads.js',
  './js/art.js',
  './js/audio.js',
  './js/bot.js',
  './js/cast.js',
  './js/config.js',
  './js/enemies.js',
  './js/engine.js',
  './js/main.js',
  './js/mongle-art.js',
  './js/progress.js',
  './js/render.js',
  './js/rng.js',
  './js/save.js',
  './js/shop.js',
  './js/stages.js',
  './js/towers.js',
  './js/ui.js',
  './manifest.webmanifest',
  './privacy.html'
];
const CACHE = `sbs-${VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('sbs-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  // 캐시 우선. 새 버전은 VERSION 이 바뀐 서비스워커가 통째로 다시 받는다(파일끼리 버전이 섞이지 않게).
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? await c.match('./index.html') : null);
    return hit || fetch(e.request);
  }));
});
