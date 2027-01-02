/* ============================================================================
   Expedition 11 — Service Worker
   ----------------------------------------------------------------------------
   Two jobs, merged into one file on purpose:

   1. Offline support for the app shell (what the in-app "Offline mode" banner
      already promises students — this is what actually makes that true).
   2. Firebase Cloud Messaging background push notifications.

   These are merged into ONE service worker instead of two (sw.js +
   firebase-messaging-sw.js) because two separate service workers registered
   at the same scope ('/') fight over control of that scope — only one can be
   the active controller at a time, so having both is a real (if subtle) bug
   waiting to happen, not just tidiness.

   ---- WHY YOU SAW A "STALE APP" BUG BEFORE ----
   This file replaces a previously-registered `/sw.js` that didn't exist (a
   dead registration, harmless). It did NOT replace stale HTTP caching from
   the browser/Cloudflare Pages — that was a separate issue, already fixed
   by clearing site data. Now that a real service worker exists, the
   versioning + update flow below is what prevents that class of bug from
   coming back on future deploys.

   ---- HOW TO DEPLOY AN UPDATE FROM NOW ON ----
   Bump CACHE_VERSION below on every deploy that changes cached files
   (basically every deploy). That's the ONLY thing that forces old caches to
   be dropped and the update banner (wired up in index.html) to appear for
   returning users. If you forget to bump it, returning visitors may keep
   seeing the previous deploy until they revisit after enough browser-level
   revalidation — bumping the version guarantees it instead of hoping.
   ============================================================================ */

const CACHE_VERSION = 'v66-activity-rewards-seo1';
const CACHE_NAME = `expedition11-shell-${CACHE_VERSION}`;

// The bare minimum needed to open the app with no network at all.
// Everything else (pyqbank.js, chapter data, images, etc.) is cached
// opportunistically at runtime by the fetch handler below, so it doesn't need
// to be listed here up front.
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-512-maskable.png',
  '/firebase-config.js',
  '/pyqbank.js',
  '/expedition-hub.css',
  '/expedition-hub.js','/study-sync.js','/festivals.js'
];

/* ================= INSTALL ================= */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // Use individual best-effort puts instead of cache.addAll() so one
      // missing file (e.g. no icon-512.png yet) can't fail the whole install.
      return Promise.all(
        APP_SHELL.map((url) =>
          fetch(url, { cache: 'no-cache' })
            .then((res) => { if (res.ok) return cache.put(url, res); })
            .catch(() => {})
        )
      ).then(async()=>{
        for(const path of ['/index.html','/expedition-hub.js','/expedition-hub.css','/study-sync.js','/festivals.js']){
          if(!await cache.match(path))throw new Error('Incomplete shell '+path);
        }
      });
    })
  );
  // Don't wait for old tabs to close — the update banner below handles
  // telling the user, then this activates immediately once they confirm.
  self.skipWaiting();
});

/* ================= ACTIVATE ================= */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) => name.startsWith('expedition11-shell-') && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      )
    ).then(() => self.clients.claim())
  );
});

/* ================= UPDATE FLOW (message channel with the page) =================
   index.html listens for a new worker installing and shows a small "Update
   available" banner. When the person taps it, it postMessage's SKIP_WAITING
   here, and we activate immediately + tell the page to reload. */
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

/* ================= FETCH ================= */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Only the student shell may become the offline entry point.
  if (req.mode === 'navigate') {
    if (url.pathname !== '/' && url.pathname !== '/index.html') return;
    event.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put('/index.html', res.clone()).catch(()=>{});
        }
        return res;
      } catch (_) {
        return (await caches.match('/index.html')) || new Response(
          '<h1>Offline</h1><p>Reconnect once to load Expedition.</p>',
          { headers: { 'Content-Type': 'text/html' }, status: 503 }
        );
      }
    })());
    return;
  }
  // Cache only known public assets. API responses and educator pages stay online.
  const publicAssets = new Set(['/manifest.json','/icon-192.png','/icon-512.png',
    '/icon-512-maskable.png','/firebase-config.js','/pyqbank.js',
    '/expedition-hub.css','/expedition-hub.js','/study-sync.js','/festivals.js','/jee-practice-bank.json']);
  if ((!publicAssets.has(url.pathname) && !/^\/pyq-archive\/(?:availability|(?:math|physics|chemistry)_\d{4})\.json$/.test(url.pathname) &&
      !/^\/advanced-2025\/(?:manifest\.json|(?:math|physics|chemistry)-\d+-\d+\.jpg)$/.test(url.pathname)) || url.search) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.ok) await cache.put(req, res.clone()).catch(()=>{});
      return res;
    } catch (_) {
      return (await cache.match(req)) || new Response('', { status: 503 });
    }
  })());
});

/* ============================================================================
   Firebase Cloud Messaging — background push notifications
   ----------------------------------------------------------------------------
   Guarded: if firebase-config.js is missing, or the VAPID key hasn't been
   set up yet (enableNotifications() in index.html no-ops until it is), this
   section simply never fires. It does not block install/activate/fetch above.
   ============================================================================ */
try {
  importScripts(
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js',
    '/firebase-config.js' // defines `firebaseConfig` — same file index.html uses
  );

  if (typeof firebaseConfig !== 'undefined' && firebaseConfig && firebaseConfig.apiKey) {
    firebase.initializeApp(firebaseConfig);
    const messaging = firebase.messaging();

    messaging.onBackgroundMessage((payload) => {
      const title = (payload.notification && payload.notification.title) || 'Expedition 11';
      const body = (payload.notification && payload.notification.body) || '';
      self.registration.showNotification(title, {
        body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        data: payload.data || {}
      });
    });
  }
} catch (e) {
  // firebase-config.js not present yet, or FCM not configured — fine, the
  // rest of the service worker (offline caching) still works normally.
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('/');
    })
  );
});
