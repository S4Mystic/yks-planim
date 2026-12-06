/* ==========================================================================
   LYRICA 4 · Service Worker
   - Uygulama kabuğu önbellekte; ilk açılış hızlı, çevrimdışı çalışır.
   - Gezinme istekleri ağ öncelikli; ağ yoksa kabuk açılır.
   - Statik dosyalar stale-while-revalidate.
   - Firebase, Gemini ve proxy API istekleri asla önbelleğe alınmaz.
   ========================================================================== */
'use strict';

const VERSION = '4.0.0';
const SHELL_CACHE = 'lyrica-shell-v' + VERSION;
const RUNTIME_CACHE = 'lyrica-runtime-v' + VERSION;
const SHELL = [
  './',
  './index.html',
  './styles.css',
  './core.js',
  './app.js',
  './study.js',
  './settings.js',
  './ai.js',
  './auth-sync.js',
  './firebase-init.js',
  './pwa.js',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png'
];
const CDN_HOSTS = [
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdn.jsdelivr.net',
  'www.gstatic.com',
  'gstatic.com'
];
const NAV_TIMEOUT = 6500;

self.addEventListener('install', function (event) {
  event.waitUntil((async function () {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.all(SHELL.map(function (url) {
      return cache.add(new Request(url, { cache: 'reload' })).catch(function () { /* eksik dosya kurulumu bozmasın */ });
    }));
  })());
});

self.addEventListener('activate', function (event) {
  event.waitUntil((async function () {
    const keys = await caches.keys();
    await Promise.all(keys.map(function (key) {
      if (key !== SHELL_CACHE && key !== RUNTIME_CACHE && /^lyrica-/.test(key)) {
        return caches.delete(key);
      }
    }));
    if (self.registration.navigationPreload) {
      try { await self.registration.navigationPreload.disable(); } catch (e) {}
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', function (event) {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (data.type === 'LYRICA_PING' && event.source) {
    event.source.postMessage({ type: 'LYRICA_PONG', version: VERSION });
  }
});

function isStaticCdn(url) {
  return CDN_HOSTS.some(function (host) {
    return url.hostname === host || url.hostname.endsWith('.' + host);
  });
}

function isSensitive(url) {
  const host = url.hostname;
  if (/googleapis\.com$/.test(host) && host !== 'fonts.googleapis.com') return true;
  if (/firebaseio\.com$/.test(host)) return true;
  if (/firebaseapp\.com$/.test(host)) return true;
  if (/generativelanguage\.googleapis\.com$/.test(host)) return true;
  if (/openai\.com$/.test(host) || /anthropic\.com$/.test(host)) return true;
  if (/\/v1\/chat\/completions/.test(url.pathname)) return true;
  return false;
}

function shouldHandle(request, url) {
  if (request.method !== 'GET') return false;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (request.headers.get('range')) return false;
  if (isSensitive(url)) return false;
  if (url.origin === self.location.origin) return true;
  return isStaticCdn(url);
}

async function putIfOk(cacheName, request, response) {
  try {
    if (!response || response.status !== 200 || response.type === 'error') return;
    const cache = await caches.open(cacheName);
    await cache.put(request, response.clone());
  } catch (e) { /* kota veya opak yanıt; sorun değil */ }
}

async function navigationResponse(request) {
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, NAV_TIMEOUT);
  try {
    const response = await fetch(request, { signal: controller.signal });
    clearTimeout(timer);
    if (response && response.ok) {
      putIfOk(SHELL_CACHE, new Request('./index.html', { method: 'GET' }), response.clone());
      return response;
    }
    if (response) return response;
  } catch (e) {
    clearTimeout(timer);
  }
  const cached = await caches.match('./index.html', { ignoreSearch: true });
  if (cached) return cached;
  const root = await caches.match('./', { ignoreSearch: true });
  if (root) return root;
  return new Response(
    '<!DOCTYPE html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Lyrica · Çevrimdışı</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#07090f;color:#f2f4fb;font-family:system-ui,sans-serif;text-align:center;padding:24px}' +
    '.m{max-width:380px}h1{font-size:26px;margin:0 0 8px}p{color:#a7adc2;line-height:1.6;font-size:14px}button{margin-top:22px;padding:12px 20px;border:0;border-radius:12px;background:#9fe8d6;color:#08110e;font-weight:700;font-size:14px}a{color:#9fe8d6}</style>' +
    '<div class="m"><h1>Bağlantı yok</h1><p>Lyrica henüz bu cihazda önbelleğe alınmamış. İnternete bağlanıp bir kez açtığında çevrimdışı da çalışır.</p><button onclick="location.reload()">Tekrar dene</button></div></html>',
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

async function staleWhileRevalidate(request, cacheName, ignoreSearch) {
  const cached = await caches.match(request, { ignoreVary: false, ignoreSearch: !!ignoreSearch });
  const network = fetch(request).then(function (response) {
    if (response && response.status === 200) putIfOk(cacheName, request, response.clone());
    return response;
  }).catch(function () { return null; });
  if (cached) return cached;
  const response = await network;
  if (response) return response;
  return new Response('', { status: 504, statusText: 'Offline' });
}

self.addEventListener('fetch', function (event) {
  const request = event.request;
  let url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (!shouldHandle(request, url)) return;

  if (request.mode === 'navigate') {
    event.respondWith(navigationResponse(request));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(request, RUNTIME_CACHE, true));
    return;
  }

  // CDN: fontlar, KaTeX ve Firebase SDK'ları.
  event.respondWith(staleWhileRevalidate(request, RUNTIME_CACHE, false));
});
