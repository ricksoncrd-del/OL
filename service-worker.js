// =====================================================
// HARVESTER MISSION FELLOWSHIP CHURCH - BIBLE APP
// Service Worker for Offline Support & Caching
// =====================================================

const CACHE_VERSION = 'hmf-bible-v2';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

const DYNAMIC_ASSETS = [
  './all-bible-versions.json',
  './church-activities.json',
  './bible-versions.json'
];

// =====================================================
// INSTALL EVENT - Cache essential files
// =====================================================
self.addEventListener('install', (event) => {
  console.log('🔧 Service Worker installing...');
  
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => {
      console.log('📦 Caching static assets...');
      
      // Cache static files
      return cache.addAll(STATIC_ASSETS).then(() => {
        console.log('✓ Static assets cached');
        
        // Cache dynamic assets (Bible & events) if available
        return Promise.allSettled(
          DYNAMIC_ASSETS.map(asset => cache.add(asset))
        ).then((results) => {
          const cached = results.filter(r => r.status === 'fulfilled').length;
          const failed = results.filter(r => r.status === 'rejected').length;
          console.log(`✓ Dynamic assets: ${cached} cached, ${failed} skipped`);
        });
      });
    }).catch((error) => {
      console.error('✗ Install error:', error);
    })
  );
  
  // Skip waiting - activate immediately
  self.skipWaiting();
});

// =====================================================
// ACTIVATE EVENT - Clean up old caches
// =====================================================
self.addEventListener('activate', (event) => {
  console.log('🚀 Service Worker activating...');
  
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_VERSION) {
            console.log(`🗑️ Deleting old cache: ${cacheName}`);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      console.log('✓ Old caches cleaned up');
      return self.clients.claim();
    })
  );
});

// =====================================================
// FETCH EVENT - Network first, fallback to cache
// =====================================================
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }
  
  // Skip external URLs (API calls, etc)
  if (!url.origin.includes(self.location.origin)) {
    return;
  }
  
  // Strategy depends on asset type
  if (request.url.includes('.json')) {
    // JSON files: Network first, cache fallback
    event.respondWith(networkFirstStrategy(request));
  } else if (request.url.includes('.html') || request.url === self.location.origin + '/') {
    // HTML: Network first, cache fallback
    event.respondWith(networkFirstStrategy(request));
  } else {
    // Other assets: Cache first, network fallback
    event.respondWith(cacheFirstStrategy(request));
  }
});

// =====================================================
// CACHE FIRST STRATEGY
// =====================================================
async function cacheFirstStrategy(request) {
  try {
    // Check cache first
    const cached = await caches.match(request);
    if (cached) {
      console.log(`📦 Served from cache: ${request.url}`);
      return cached;
    }
    
    // If not in cache, try network
    const response = await fetch(request);
    
    // Cache successful responses
    if (response.ok) {
      const cache = await caches.open(CACHE_VERSION);
      cache.put(request, response.clone());
      console.log(`💾 Cached and served from network: ${request.url}`);
    }
    
    return response;
  } catch (error) {
    console.log(`⚠️ Offline - serving cached: ${request.url}`);
    return caches.match(request);
  }
}

// =====================================================
// NETWORK FIRST STRATEGY
// =====================================================
async function networkFirstStrategy(request) {
  try {
    // Try network first
    const response = await fetch(request);
    
    // Cache successful responses
    if (response.ok) {
      const cache = await caches.open(CACHE_VERSION);
      cache.put(request, response.clone());
      console.log(`🌐 Updated cache from network: ${request.url}`);
    }
    
    return response;
  } catch (error) {
    // Network failed, use cache
    const cached = await caches.match(request);
    if (cached) {
      console.log(`📦 Network failed, using cache: ${request.url}`);
      return cached;
    }
    
    // No cache available
    console.error(`⚠️ No cache available for: ${request.url}`);
    return new Response('Offline - Content not available', { status: 503 });
  }
}

// =====================================================
// MESSAGE EVENT - Handle client messages
// =====================================================
self.addEventListener('message', (event) => {
  const { type, data } = event.data;
  
  if (type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (type === 'CLEAR_CACHE') {
    clearCache();
  }
  
  if (type === 'CACHE_BIBLE_VERSION') {
    cacheBibleVersion(data);
  }
});

// =====================================================
// HELPERS
// =====================================================

// Clear all caches
async function clearCache() {
  const cacheNames = await caches.keys();
  await Promise.all(
    cacheNames.map(name => caches.delete(name))
  );
  console.log('🗑️ All caches cleared');
}

// Cache specific Bible version
async function cacheBibleVersion(filename) {
  try {
    const cache = await caches.open(CACHE_VERSION);
    await cache.add(filename);
    console.log(`✓ Cached Bible version: ${filename}`);
  } catch (error) {
    console.error(`✗ Error caching: ${filename}`, error);
  }
}

// =====================================================
// BACKGROUND SYNC (Optional - for future features)
// =====================================================
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-notes') {
    event.waitUntil(syncNotes());
  }
});

async function syncNotes() {
  // Placeholder for future sync functionality
  console.log('📤 Syncing notes...');
}

// =====================================================
// PUSH NOTIFICATION (Optional - for future features)
// =====================================================
self.addEventListener('push', (event) => {
  if (!event.data) return;
  
  const options = {
    body: event.data.text(),
    icon: './data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect fill="%23c9a84c" width="192" height="192" rx="45"/><text x="96" y="106" font-size="120" fill="%230e1117" text-anchor="middle" dominant-baseline="middle">📖</text></svg>',
    badge: './data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect fill="%23c9a84c" width="192" height="192"/><text x="96" y="106" font-size="120" fill="%230e1117" text-anchor="middle" dominant-baseline="middle">📖</text></svg>',
    tag: 'hmf-bible',
    requireInteraction: false
  };
  
  event.waitUntil(
    self.registration.showNotification('Harvester Bible App', options)
  );
});

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList) => {
      for (let i = 0; i < clientList.length; i++) {
        if (clientList[i].url === '/' && 'focus' in clientList[i]) {
          return clientList[i].focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});

// =====================================================
// LOGGING & MONITORING
// =====================================================

console.log('🔧 Service Worker loaded');
console.log('📦 Cache version:', CACHE_VERSION);
console.log('📱 Offline support: Enabled');
console.log('⚡ Caching strategy: Network-first for HTML/JSON, Cache-first for assets');
