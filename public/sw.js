/* SpecShot 资源缓存：模型与 wasm 采用 cache-first，避免重复下载几十 MB */
const CACHE_NAME = 'specshot-assets-v1'

const CACHE_HOSTS = {
  'staticimgly.com': () => true,
  'cdn.jsdelivr.net': (path) => path.includes('onnxruntime'),
  'unpkg.com': (path) => path.includes('onnxruntime'),
  'storage.googleapis.com': (path) => path.includes('mediapipe-models'),
}

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((key) => key.startsWith('specshot-assets-') && key !== CACHE_NAME).map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  let url
  try {
    url = new URL(request.url)
  } catch {
    return
  }

  const hostRule = CACHE_HOSTS[url.hostname]
  const sameOriginModel = url.origin === self.location.origin && url.pathname.includes('/mediapipe/')
  if (!sameOriginModel && !(hostRule && hostRule(url.pathname))) return

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      const cached = await cache.match(request, { ignoreVary: true })
      if (cached) return cached
      try {
        const response = await fetch(request)
        if (response.ok || response.type === 'opaque') {
          await cache.put(request, response.clone())
        }
        return response
      } catch (error) {
        if (cached) return cached
        throw error
      }
    })(),
  )
})
