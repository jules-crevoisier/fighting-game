const PREFIX='fangshift-game-'
const SLOT=PREFIX+'__FANGSHIFT_BUILD__'
const FILES=['./','./index.html','./game.js','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png','./licences.txt']
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(SLOT).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting()))
})
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(list=>Promise.all(list.filter(key=>key.startsWith(PREFIX)&&key!==SLOT).map(key=>caches.delete(key)))).then(()=>self.clients.claim()))
})
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  if(event.request.method!=='GET'||url.origin!==self.location.origin)return
  const root=self.registration.scope
  const key=url.origin+url.pathname
  if(!FILES.some(q=>new URL(q,root).href===key))return
  event.respondWith(caches.open(SLOT).then(async cache=>(await cache.match(key))||fetch(event.request)))
})
