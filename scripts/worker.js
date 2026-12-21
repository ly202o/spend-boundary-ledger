// build and files are injected by build-pwa.mjs. Only cache this application's static shell.
const prefix = 'spend-boundary-ledger:'
const current = prefix + build
const root = new URL(self.registration.scope)
const absolute = path => new URL(path,root).href
const shell = new Set(files.map(([path])=>absolute(path)))

self.addEventListener('install', event => event.waitUntil((async()=>{
  const cache = await caches.open(current)
  // Atomic install: a missing chunk or a stale CDN response leaves the old worker active.
  await cache.addAll(files.map(([path,integrity])=>new Request(absolute(path),{cache:'reload',integrity})))
  await self.skipWaiting()
})()))

self.addEventListener('activate', event => event.waitUntil((async()=>{
  const older = (await caches.keys()).filter(key=>key.startsWith(prefix) && key!==current).sort().reverse()
  await Promise.all(older.slice(1).map(key=>caches.delete(key)))
  await self.clients.claim()
})()))

self.addEventListener('message', event=>{
  if(event.data==='build') event.ports[0]?.postMessage(build)
})

self.addEventListener('fetch', event=>{
  const request = event.request
  const url = new URL(request.url)
  if(request.method!=='GET' || url.origin!==root.origin) return
  const navigation = request.mode==='navigate' && [root.pathname,root.pathname+'index.html'].includes(url.pathname)
  const key = navigation ? absolute('index.html') : url.href
  if(shell.has(key)){
    event.respondWith(caches.match(key,{cacheName:current}).then(hit=>hit || fetch(request)))
  } else if(url.pathname.startsWith(root.pathname+'assets/')){
    // A still-open form may lazy-load a chunk from the preceding release.
    event.respondWith(caches.match(request).then(hit=>hit || fetch(request)))
  }
})
