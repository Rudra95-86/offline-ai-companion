/**
 * Service Worker — AI Learning Companion
 *
 * Strategy:
 *  - App shell (JS, CSS, HTML, fonts, icons): Cache First
 *    → loads instantly offline, updates in background
 *  - API calls (/explain, /quiz, /upload-image, etc.): Network Only
 *    → always fresh data when online; shows clear offline error if not
 *  - Google Fonts: Stale While Revalidate
 *    → fonts load fast from cache, silently refresh in background
 *
 * This file is processed by vite-plugin-pwa which injects
 * self.__WB_MANIFEST (the precache list) at build time.
 */

import { clientsClaim } from 'workbox-core'
import {
  precacheAndRoute,
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
} from 'workbox-precaching'
import { registerRoute, NavigationRoute } from 'workbox-routing'
import {
  CacheFirst,
  NetworkOnly,
  StaleWhileRevalidate,
} from 'workbox-strategies'
import { ExpirationPlugin } from 'workbox-expiration'
import { CacheableResponsePlugin } from 'workbox-cacheable-response'

// ── Activate immediately, claim all clients ───────────────────────────────────
self.skipWaiting()
clientsClaim()

// ── Precache the app shell ────────────────────────────────────────────────────
// self.__WB_MANIFEST is injected by vite-plugin-pwa at build time.
// It contains all the hashed JS/CSS/HTML files.
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

// ── SPA navigation — serve index.html for all navigation requests ─────────────
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), {
    // Don't intercept API calls
    denylist: [
      /^\/upload-image/,
      /^\/upload-pdf/,
      /^\/explain/,
      /^\/quiz/,
      /^\/flashcards/,
      /^\/transcribe/,
      /^\/speak/,
      /^\/translate/,
      /^\/health/,
      /^\/progress/,
    ],
  })
)

// ── Google Fonts — stale while revalidate ─────────────────────────────────────
registerRoute(
  ({ url }) => url.origin === 'https://fonts.googleapis.com',
  new StaleWhileRevalidate({
    cacheName: 'google-fonts-stylesheets',
  })
)

registerRoute(
  ({ url }) => url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'google-fonts-webfonts',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxAgeSeconds: 60 * 60 * 24 * 365 }), // 1 year
    ],
  })
)

// ── Backend API — always network, never cache ─────────────────────────────────
// These calls MUST go to the live backend. We do NOT cache them.
// If offline, the fetch will fail and the React app shows the error.
const API_ROUTES = [
  /^\/upload-image/,
  /^\/upload-pdf/,
  /^\/explain/,
  /^\/quiz/,
  /^\/flashcards/,
  /^\/transcribe/,
  /^\/speak/,
  /^\/translate/,
  /^\/health/,
  /^\/progress/,
]

API_ROUTES.forEach(pattern => {
  registerRoute(
    ({ url }) => pattern.test(url.pathname),
    new NetworkOnly()
  )
})

// ── Background sync message ───────────────────────────────────────────────────
// Let the app know when it comes back online after being offline
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})
