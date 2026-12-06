// Priminer Price Guide service worker — VERSION is injected by build.py
const VERSION = '2026-12-06-32f8be7ddc';
const SHELL = 'pp-shell-' + VERSION;
const DATA = 'pp-data';
const FILES = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await c.addAll(FILES);
    const d = await caches.open(DATA);
    try { await d.add(new Request('data.enc.json', {cache: 'reload'})); } catch (err) {}
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) {
      if (k.startsWith('pp-shell-') && k !== SHELL) await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

async function notify(msg) {
  for (const c of await self.clients.matchAll()) c.postMessage(msg);
}

async function dataFirstNetwork(req) {
  const cache = await caches.open(DATA);
  const old = await cache.match('data.enc.json');
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), old ? 5000 : 20000);
    const res = await fetch(new Request(req.url, {cache: 'no-store'}), {signal: ctl.signal});
    clearTimeout(t);
    if (!res.ok) throw new Error('bad status');
    const copy = res.clone();
    const [a, b] = await Promise.all([old ? old.clone().text() : Promise.resolve(''), copy.clone().text()]);
    await cache.put('data.enc.json', copy);
    if (old && a !== b) notify({type: 'data-updated'});
    return res;
  } catch (err) {
    if (old) return old;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith('/data.enc.json')) {
    e.respondWith(dataFirstNetwork(req));
    return;
  }
  e.respondWith((async () => {
    const hit = await caches.match(req, {ignoreSearch: true});
    if (hit) return hit;
    if (req.mode === 'navigate') {
      const idx = await caches.match('index.html');
      if (idx) return idx;
    }
    return fetch(req);
  })());
});
