const CACHE='busgps-web-19-cabina';const LAZY='italy-stop-index-20261226.json';const FILES=['web-limits19.js','bus-web.html','bus-web.css?v=19','bus-web-bridge.js?v=19','bus-web-app.js?v=19','bus-web-worker.js?v=19','bus-web.webmanifest?v=19','bus-web-icon-192.png?v=19','bus-web-icon-512.png?v=19','brand.svg?v=19','rete.svg','valhalla.js','valhalla.wasm'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 for(const file of FILES){
  for(let n=1;n<=3;n++){
   try{
    const response=await fetch(new Request(file,{cache:'reload'}));
    if(!response.ok)throw Error('HTTP '+response.status);
    const bytes=await response.arrayBuffer();if(!bytes.byteLength)throw Error('Risorsa vuota');await cache.put(file,new Response(bytes,{headers:{'Content-Type':response.headers.get('Content-Type')||'application/octet-stream'}}));break;
   }catch(e){if(n===3)throw Error('Cache '+file+': '+e.message)}
  }
 }
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(a=>Promise.all(a.filter(n=>n.startsWith('busgps-web-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url),scope=new URL(self.registration.scope);if(e.request.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;const name=u.pathname.slice(scope.pathname.length);if(name===LAZY){e.respondWith(fetch(e.request).then(async response=>{if(response.ok){const bytes=await response.clone().arrayBuffer();const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');if(bytes.byteLength===9264223&&hash==='667c10c865523f0040eac0f4f242997d8cca4848e8fbef9e656efd646bd4e7e6'){const cache=await caches.open(CACHE);await cache.put(e.request,response.clone());}}return response;}).catch(async()=>await caches.match(e.request)||new Response('Indice non disponibile',{status:503})));return;}if(!FILES.some(f=>f.split("?")[0]===name))return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('./bus-web.html')));return;}e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));});

