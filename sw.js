/* 오늘은 뭐먹지 — 오프라인 캐시. 파일을 고쳐 배포할 때는 VERSION 숫자를 올리세요. */
const VERSION = 'wte-v3';
const CORE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'fonts/jua.css',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-192.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(CORE);
    await self.skipWaiting();
  })());
});

// 글꼴 조각 87개는 처음 열 때 한꺼번에 받지 않고, 앱이 열려 있는 동안 조용히 하나씩 저장해요.
// (앱이 'precache-fonts' 메시지를 보내면 시작. 화면에 쓰인 글자의 조각은 쓰는 즉시 저장됩니다.)
self.addEventListener('message', (e) => {
  if (e.data !== 'precache-fonts') return;
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    const css = await (await cache.match('fonts/jua.css')).text();
    const files = [...css.matchAll(/url\(\.\/([^)]+)\)/g)].map((m) => 'fonts/' + m[1]);
    for (const u of files) {
      if (!(await cache.match(u))) await cache.add(u).catch(() => {});
    }
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// 저장된 파일을 먼저 보여 주고, 뒤에서 새 버전을 받아 둡니다. 다른 사이트(카카오맵 링크 등)는 건드리지 않아요.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = (await cache.match(req, { ignoreSearch: true })) ||
      (req.mode === 'navigate' ? await cache.match('index.html') : null);
    const net = fetch(req).then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || new Response('오프라인 상태예요. 인터넷에 연결한 뒤 한 번 열어 주세요.', { status: 503 });
  })());
});
