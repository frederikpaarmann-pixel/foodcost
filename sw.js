const ROOT=self.registration.scope, PREFIX="foodcost-pro-v2-"+new URL(ROOT).pathname+"-", CACHE=PREFIX+"20261214-02";
const ASSETS=["./","index.html","style.css","import.js","app.js","manifest.webmanifest","icon-192.png","icon-512.png"].map(x=>new URL(x,ROOT).href);
self.addEventListener("install",e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(ASSETS.map(url=>new Request(url,{cache:"reload"})));
 await self.skipWaiting()
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 const keys=await caches.keys();
 for(const k of keys)if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);
 const old="foodcost-pro-v1-20260906";
 if(keys.includes(old)&&(await (await caches.open(old)).match(ROOT)))await caches.delete(old);
 await self.clients.claim()
})()));
self.addEventListener("fetch",e=>{
 const r=e.request;
 if(r.method!=="GET"||!r.url.startsWith(ROOT))return;
 const u=new URL(r.url);u.search="";u.hash="";
 if(!ASSETS.includes(u.href))return;
 e.respondWith(caches.open(CACHE).then(async c=>(await c.match(u.href))||fetch(r)));
});