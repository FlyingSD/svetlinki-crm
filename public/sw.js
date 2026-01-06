/**
 * Service Worker for Svetlinki CRM
 * Provides offline support, caching strategies, and FCM push notifications
 */

// Import Firebase scripts for FCM (use compat version for service workers)
importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/10.7.0/firebase-messaging-compat.js')

// Initialize Firebase
firebase.initializeApp({
  apiKey: 'YOUR_FIREBASE_API_KEY',
  authDomain: 'your-firebase-project.firebaseapp.com',
  projectId: 'your-firebase-project',
  storageBucket: 'your-firebase-project.firebasestorage.app',
  messagingSenderId: 'YOUR_SENDER_ID',
  appId: '1:YOUR_SENDER_ID:web:f87e811f9349414f69b4da',
})

// Get Firebase Messaging instance
const messaging = firebase.messaging()

const CACHE_VERSION = 'v4'
const CACHE_NAME = `svetlinki-crm-${CACHE_VERSION}`
const STATIC_CACHE = `static-${CACHE_VERSION}`
const DYNAMIC_CACHE = `dynamic-${CACHE_VERSION}`
const IMAGE_CACHE = `images-${CACHE_VERSION}`

// Static resources to cache immediately
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
]

// Maximum cache sizes
const MAX_DYNAMIC_CACHE_SIZE = 50
const MAX_IMAGE_CACHE_SIZE = 30

/**
 * Limit cache size
 */
const limitCacheSize = (cacheName, maxItems) => {
  caches.open(cacheName).then(cache => {
    cache.keys().then(keys => {
      if (keys.length > maxItems) {
        cache.delete(keys[0]).then(() => limitCacheSize(cacheName, maxItems))
      }
    })
  })
}

/**
 * Install event - cache static resources
 */
self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker...')

  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => {
        console.log('[SW] Caching static assets')
        return cache.addAll(STATIC_ASSETS)
      })
      // Note: We do NOT call self.skipWaiting() here!
      // The new SW will wait until the user clicks "Update Now" in the modal,
      // which sends a SKIP_WAITING message (handled in the message event listener)
  )
})

/**
 * Activate event - clean old caches
 */
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker...')

  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter(cacheName => {
            // Delete old version caches
            return cacheName !== STATIC_CACHE &&
                   cacheName !== DYNAMIC_CACHE &&
                   cacheName !== IMAGE_CACHE
          })
          .map(cacheName => {
            console.log('[SW] Deleting old cache:', cacheName)
            return caches.delete(cacheName)
          })
      )
    }).then(() => {
      console.log('[SW] Service worker activated')
      return self.clients.claim()
    })
  )
})

/**
 * Fetch event - different strategies for different resources
 */
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return
  }

  // Skip Chrome extension requests
  if (url.protocol === 'chrome-extension:') {
    return
  }

  // Skip Firebase API calls (always fresh)
  if (url.hostname.includes('firebaseio.com') ||
      url.hostname.includes('firestore.googleapis.com') ||
      url.hostname.includes('googleapis.com') ||
      url.hostname.includes('fcm.googleapis.com')) {
    return
  }

  // Images: Cache first, then network
  if (request.destination === 'image') {
    event.respondWith(
      caches.match(request).then(cachedResponse => {
        if (cachedResponse) {
          return cachedResponse
        }

        return fetch(request).then(networkResponse => {
          return caches.open(IMAGE_CACHE).then(cache => {
            cache.put(request, networkResponse.clone())
            limitCacheSize(IMAGE_CACHE, MAX_IMAGE_CACHE_SIZE)
            return networkResponse
          })
        }).catch(() => {
          // Return placeholder if offline
          return new Response('Image not available offline', {
            headers: { 'Content-Type': 'text/plain' }
          })
        })
      })
    )
    return
  }

  // Static assets: Cache first
  if (url.pathname.match(/\.(js|css|woff2?|ttf|eot)$/)) {
    event.respondWith(
      caches.match(request).then(cachedResponse => {
        return cachedResponse || fetch(request).then(networkResponse => {
          return caches.open(STATIC_CACHE).then(cache => {
            cache.put(request, networkResponse.clone())
            return networkResponse
          })
        })
      })
    )
    return
  }

  // HTML pages & API: Network first, fallback to cache
  event.respondWith(
    fetch(request)
      .then(networkResponse => {
        // Cache successful responses
        if (networkResponse.ok) {
          return caches.open(DYNAMIC_CACHE).then(cache => {
            cache.put(request, networkResponse.clone())
            limitCacheSize(DYNAMIC_CACHE, MAX_DYNAMIC_CACHE_SIZE)
            return networkResponse
          })
        }
        return networkResponse
      })
      .catch(() => {
        // Network failed, try cache
        return caches.match(request).then(cachedResponse => {
          if (cachedResponse) {
            return cachedResponse
          }

          // If HTML page, return offline page
          if (request.headers.get('accept').includes('text/html')) {
            return caches.match('/').then(response => {
              return response || new Response('Offline - Please check your connection', {
                status: 503,
                statusText: 'Service Unavailable',
                headers: { 'Content-Type': 'text/html' }
              })
            })
          }

          // For other resources, return error
          return new Response('Network error', {
            status: 408,
            statusText: 'Request Timeout'
          })
        })
      })
  )
})

/**
 * Message event - allow clients to skip waiting
 */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting()
  }
})

// ============================================
// FCM Push Notification Handlers
// ============================================

/**
 * FCM Background message handler
 */
messaging.onBackgroundMessage((payload) => {
  console.log('[SW] FCM Background message received:', payload)

  const { title, body, icon } = payload.notification || {}
  const { type, referenceType, referenceId, notificationId, priority } = payload.data || {}

  const options = {
    body: body || 'Ново известие',
    icon: icon || '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: priority === 'critical' ? [300, 100, 300, 100, 300] : [200, 100, 200],
    tag: `svetlinki-${type || 'notification'}-${referenceId || Date.now()}`,
    requireInteraction: priority === 'critical' || priority === 'high',
    renotify: true,
    data: {
      type,
      referenceType,
      referenceId,
      notificationId,
      url: getNotificationUrl(referenceType, referenceId),
    },
    actions: getNotificationActions(type),
  }

  return self.registration.showNotification(title || 'Светлинки', options)
})

/**
 * Get URL based on notification reference
 */
function getNotificationUrl(referenceType, referenceId) {
  if (!referenceType || !referenceId) {
    return '/dashboard'
  }

  const routes = {
    event: `/events?highlight=${referenceId}`,
    group: `/groups?highlight=${referenceId}`,
    student: `/students?highlight=${referenceId}`,
    homework: `/homework?highlight=${referenceId}`,
    inventory: `/inventory?highlight=${referenceId}`,
    payment: `/payments?highlight=${referenceId}`,
  }

  return routes[referenceType] || '/dashboard'
}

/**
 * Get notification actions based on type
 */
function getNotificationActions(type) {
  const baseActions = [
    { action: 'open', title: 'Отвори' },
    { action: 'dismiss', title: 'Отхвърли' },
  ]

  const typeActions = {
    payment_reminder: [
      { action: 'open', title: 'Виж плащане' },
      { action: 'dismiss', title: 'Отхвърли' },
    ],
    payment_overdue: [
      { action: 'open', title: 'Виж детайли' },
      { action: 'dismiss', title: 'Отхвърли' },
    ],
    lesson: [
      { action: 'open', title: 'Виж урока' },
      { action: 'dismiss', title: 'ОК' },
    ],
    event: [
      { action: 'open', title: 'Виж събитие' },
      { action: 'dismiss', title: 'ОК' },
    ],
    inventory_low: [
      { action: 'open', title: 'Виж склада' },
      { action: 'dismiss', title: 'Отхвърли' },
    ],
  }

  return typeActions[type] || baseActions
}

/**
 * Notification click event
 */
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification clicked:', event.action)

  event.notification.close()

  if (event.action === 'dismiss') {
    return
  }

  // Get URL from notification data or default
  const url = event.notification.data?.url || '/dashboard'

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Check if app is already open
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(url)
          return client.focus()
        }
      }

      // Open new window if not open
      if (clients.openWindow) {
        return clients.openWindow(url)
      }
    })
  )
})

/**
 * Push subscription change handler
 */
self.addEventListener('pushsubscriptionchange', (event) => {
  console.log('[SW] Push subscription changed')
})

console.log('[SW] Service Worker with FCM loaded')
