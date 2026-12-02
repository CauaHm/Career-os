/* Career OS — service worker.
   - Página: rede primeiro, cache como reserva (funciona offline).
   - Código do app (sem hash no nome): rede primeiro, cache como reserva.
   - Imagens: cache primeiro.
   - three.js (versão fixa no CDN) e fontes: cache primeiro.
   - /api/* nunca passa pelo cache. Ao mudar a lista abaixo, suba VERSION. */
const VERSION = 'v4';
const CORE = `career-os-core-${VERSION}`;
const RUNTIME = `career-os-runtime-${VERSION}`;
const LESSONS = ['dsa', 'rust-traits', 'git', 'linux-dev', 'rust-hw', 'async', 'grpc', 'net', 'docker', 'arch', 'perf', 'front', 'wrap'];
const PRECACHE = [
  '/',
  '/manifest.webmanifest',
  '/assets/css/styles.css',
  '/assets/css/learn.css',
  '/assets/css/flash.css',
  '/assets/css/lab.css',
  '/assets/js/data.js',
  '/assets/js/fx.js',
  '/assets/js/scene.js',
  '/assets/js/widgets.js',
  '/assets/js/flash.js',
  '/assets/js/quiz.js',
  '/assets/js/lab-core.js',
  '/assets/js/lab.js',
  '/assets/vendor/purify.min.js',
  '/assets/flash/core.js',
  '/assets/flash/phrases.js',
  '/assets/js/app.js',
  '/assets/img/app/icon-192.png',
  ...LESSONS.map(id => `/assets/lessons/${id}.js`),
  ...LESSONS.map(id => `/assets/quiz/${id}.js`),
  ...LESSONS.map(id => `/assets/lab/${id}.js`)
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CORE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('career-os-') && k !== CORE && k !== RUNTIME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const isCdn = url => url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === location.origin && url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(CORE).then(c => c.put('/', copy)); return res; })
        .catch(() => caches.match('/'))
    );
    return;
  }

  if (isCdn(url)) {
    event.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(RUNTIME).then(c => c.put(req, copy)); }
        return res;
      }))
    );
    return;
  }

  if (url.origin === location.origin) {
    if (url.pathname.startsWith('/assets/img/')) {
      event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(RUNTIME).then(c => c.put(req, copy)); }
        return res;
      })));
      return;
    }
    event.respondWith(
      fetch(req)
        .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CORE).then(c => c.put(req, copy)); } return res; })
        .catch(() => caches.match(req, { ignoreSearch: true }))
    );
  }
});
