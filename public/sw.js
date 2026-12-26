// PYSK — service worker simples: deixa o app instalável e abre a última versão mesmo sem internet.
// Sempre tenta a rede primeiro (dados e telas novas); só usa o cache se estiver offline.
const CACHE = 'pysk-v1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
))
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return   // Supabase e fontes: direto na rede
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(req, copia)) }
      return res
    }).catch(() => caches.match(req).then((r) => r || caches.match('./')))
  )
})
