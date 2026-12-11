const CACHE_NAME = 'billpilot-app-v17';
const CACHE_PREFIX = 'billpilot-app-';
const OFFLINE_URL = '/offline.html';
// Pages the installed app must open without internet (login + billing counter).
const OFFLINE_PAGES = ['/login', '/offline-pos', '/web-offline'];
const APP_ASSETS = [
  OFFLINE_URL,
  '/manifest.webmanifest',
  '/pdf.worker.min.mjs',
  '/ollaibooks-logo.png',
  '/splash/ring.png',
  '/splash/figure.png',
  '/splash/book.png',
  '/splash/invoice.png',
  '/splash/checks.png',
  '/splash/wordmark.png',
  '/ollaibooks-icon-192.png',
  '/ollaibooks-icon-512.png',
  '/ollaibooks-maskable-512.png',
  '/apple-touch-icon.png',
];

const OCR_WARM_ASSETS = [
  '/tesseract/worker.min.js',
  '/tesseract/lang/eng.traineddata.gz',
];
const MAX_STATIC_FILES = 200;

/** True when a request comes from one of the app's offline pages (login / billing). */
async function fromOfflinePage(clientId) {
  if (!clientId) return false;
  try {
    const client = await self.clients.get(clientId);
    return !!client && OFFLINE_PAGES.includes(new URL(client.url).pathname);
  } catch {
    return false;
  }
}

/**
 * Removes script/style files left over from older deploys. Files referenced by
 * the saved login and billing pages are always kept.
 */
async function pruneStaticFiles(cache) {
  const keep = new Set();
  for (const path of OFFLINE_PAGES) {
    const page = await cache.match(path);
    if (!page) continue;
    const html = await page.text();
    for (const m of html.match(/\/_next\/static\/[^"'\s)<>\\]+/g) || []) keep.add(m);
  }
  const statics = (await cache.keys()).filter((req) => new URL(req.url).pathname.startsWith('/_next/static/'));
  const removable = statics.filter((req) => !keep.has(new URL(req.url).pathname));
  const excess = statics.length - MAX_STATIC_FILES;
  // cache.keys() is oldest-first, so the oldest unreferenced files go first.
  await Promise.all(removable.slice(0, Math.max(0, excess)).map((req) => cache.delete(req)));
}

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
  await pruneStaticFiles(cache);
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
        await Promise.all(OCR_WARM_ASSETS.map((asset) => cache.add(asset).catch(() => undefined)));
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
  if (event.data?.type === 'REFRESH_OFFLINE_PAGES') {
    event.waitUntil(
      caches.open(CACHE_NAME).then(async (cache) => {
        await precacheOfflinePages(cache);
      }),
    );
    return;
  }
  if (event.data?.type !== 'CACHE_NEXT_STATIC' || !Array.isArray(event.data.urls)) return;
  // Only the app's offline pages need their files saved on the device.
  try {
    if (!OFFLINE_PAGES.includes(new URL(event.source?.url || '').pathname)) return;
  } catch {
    return;
  }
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
          }
          // Other website pages are online-only and are not saved on the device.
        }
        return response;
      }).catch(async () => (
        (offlinePage && await caches.match(offlinePage)) ||
        // Any other page while offline: go to sign-in, which supports offline login.
        await caches.match('/login') ||
        await caches.match(OFFLINE_URL)
      ))
    );
    return;
  }

  if (url.pathname.startsWith('/tesseract/')) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      }))
    );
    return;
  }

  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then(async (response) => {
        // Save files the login / billing pages load later (e.g. lazy chunks), not website-only ones.
        if (response.ok && await fromOfflinePage(event.clientId)) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      }))
    );
  }
});
