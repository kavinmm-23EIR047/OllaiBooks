const CACHE_NAME = 'billpilot-app-v8';
const CACHE_PREFIX = 'billpilot-app-';
const OFFLINE_URL = '/offline.html';
// Pages the installed app must open without internet (login + billing counter).
const OFFLINE_PAGES = ['/login', '/offline-pos'];
const APP_ASSETS = [
  OFFLINE_URL,
  '/manifest.webmanifest',
  '/ollaibooks-logo.png',
  '/splash/ring.png',
  '/splash/figure.png',
  '/splash/book.png',
  '/splash/invoice.png',
  '/splash/checks.png',
  '/splash/wordmark.png',
  '/ollaibooks-icon-192.png',
  '/ollaibooks-icon-512.png',
  '/apple-touch-icon.png',
];

/** Caches every /_next/static file an HTML page references, so it works offline. */
async function cachePageAssets(cache, html) {
  const urls = new Set();
  const pattern = /\/_next\/static\/[^"'\s)<>\\]+/g;
  let match;
  while ((match = pattern.exec(html))) urls.add(match[0]);
  await Promise.all([...urls].map(async (url) => {
    if (await cache.match(url)) return;
    await cache.add(url).catch(() => undefined);
  }));
}

/** Stores a page's HTML (under its clean path) plus the scripts and styles it needs. */
async function cachePage(cache, path, response) {
  const html = await response.clone().text();
  await cache.put(path, response);
  await cachePageAssets(cache, html);
}

async function precacheOfflinePages(cache) {
  await Promise.all(OFFLINE_PAGES.map(async (path) => {
    try {
      const response = await fetch(path, { cache: 'no-store' });
      if (response.ok) await cachePage(cache, path, response);
    } catch {
      /* Offline during install: the page is cached the next time it opens online. */
    }
  }));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        await cache.addAll(APP_ASSETS);
        await precacheOfflinePages(cache);
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'CACHE_NEXT_STATIC' || !Array.isArray(event.data.urls)) return;
  const urls = event.data.urls.filter((value) => {
    if (typeof value !== 'string') return false;
    try {
      const url = new URL(value, self.location.origin);
      return url.origin === self.location.origin && url.pathname.startsWith('/_next/static/');
    } catch {
      return false;
    }
  });
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => Promise.all(
    [...new Set(urls)].map((url) => cache.add(url).catch(() => undefined))
  )));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Skip live development reload/HMR traffic
  if (url.pathname.startsWith('/_next/webpack-hmr') || url.pathname.includes('hot-update')) return;
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Never cache API responses or customer data.
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    const offlinePage = OFFLINE_PAGES.includes(url.pathname) ? url.pathname : null;
    event.respondWith(
      fetch(request).then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          if (offlinePage) {
            // Refresh the login / POS page and its files on every online visit.
            event.waitUntil(cachePage(cache, offlinePage, response.clone()).catch(() => undefined));
          } else {
            await cache.put(request, response.clone());
          }
        }
        return response;
      }).catch(async () => (
        (offlinePage && await caches.match(offlinePage)) ||
        await caches.match(request, { ignoreSearch: true }) ||
        // Any other page while offline: go to sign-in, which supports offline login.
        await caches.match('/login') ||
        await caches.match(OFFLINE_URL)
      ))
    );
    return;
  }

  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      }))
    );
  }
});
