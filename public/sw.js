// Keeps the Counter usable when the internet drops: the page and its scripts are saved the first time it opens online.
const CACHE = 'samyojak-counter-v1'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) return
  if (url.pathname.startsWith('/api/')) return // data is handled by the page itself

  // Scripts, styles and fonts are named by content, so a saved copy is always right.
  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)) }
        return res
      }))
    )
    return
  }

  // The Counter page: fresh when online, last saved copy when not.
  if (req.mode === 'navigate' && (url.pathname === '/counter' || url.pathname === '/login')) {
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)) }
        return res
      }).catch(() => caches.match(req).then(hit => hit || Response.error()))
    )
  }
})
