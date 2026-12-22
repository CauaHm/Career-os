/* Career OS — service worker.
   - Página: rede primeiro, cache como reserva (funciona offline).
   - Código do app (sem hash no nome): rede primeiro, cache como reserva.
   - Imagens: cache primeiro.
   - three.js (versão fixa no CDN) e fontes: cache primeiro.
   - /api/* nunca passa pelo cache. Ao mudar a lista abaixo, suba VERSION. */
const VERSION = 'v3';
const CORE = `career-os-core-${VERSION}`;
const RUNTIME = `career-os-runtime-${VERSION}`;
const LESSONS = ['dsa', 'rust-traits', 'git', 'linux-dev', 'rust-hw', 'async', 'grpc', 'net', 'docker', 'arch', 'perf', 'front', 'wrap'];
const PRECACHE = [
  '/',
  '/manifest.webmanifest',
  '/assets/css/styles.css',
  '/assets/css/learn.css',
  '/assets/css/flash.css',
  '/assets/css/study.css',
  '/assets/js/data.js',
  '/assets/js/fx.js',
  '/assets/js/scene.js',
  '/assets/js/widgets.js',
  '/assets/js/flash.js',
  '/assets/vendor/purify.min.js',
  '/assets/flash/core.js',
  '/assets/flash/phrases.js',
  '/assets/js/world.js',
  '/assets/js/quest.js',
  '/assets/js/notes.js',
  '/assets/js/notes-editor.js',
  '/assets/vendor/editor/editor.js',
  '/assets/vendor/editor/katex.css',
  '/assets/js/app.js',
  '/assets/img/app/icon-192.png',
  ...LESSONS.map(id => `/assets/lessons/${id}.js`)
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

/* Lembrete diário (api/push.js) */
self.addEventListener('push', event => {
  let d = {};
  try { d = event.data.json(); } catch (e) { /* sem corpo */ }
  event.waitUntil(self.registration.showNotification(d.title || 'Career OS', {
    body: d.body || '', icon: '/assets/img/app/icon-192.png', badge: '/assets/img/app/icon-192.png', tag: 'career-os-dia', data: { url: d.url || '/' }
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL(event.notification.data.url, location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async list => {
    if (!list.length) return self.clients.openWindow(url);
    await list[0].focus();
    return list[0].navigate(url).catch(() => {});
  }));
});
