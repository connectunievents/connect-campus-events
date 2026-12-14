/* Connect service worker — app-shell caching + offline tickets. */
const VERSION = "connect-v2";
const SHELL = ["/", "/tickets", "/offline"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((c) => c.addAll(SHELL).catch(() => undefined)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  // Static build assets: cache-first.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/pwa-icon/")) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
        return res;
      })),
    );
    return;
  }

  // Pages: network-first, fall back to cache, then to the offline page.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && (url.pathname === "/" || url.pathname.startsWith("/tickets"))) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(req)) || (await caches.match("/tickets")) || caches.match("/offline")),
    );
  }
});

self.addEventListener("push",(event)=>{
  let data={};
  try{data=event.data?.json()??{};}catch{}
  event.waitUntil(self.registration.showNotification("Connect",{
    body:typeof data.body==="string"?data.body:"You have a new update. Open Connect to view it.",
    icon:"/pwa-icon/192",badge:"/pwa-icon/192",data:{url:"/notifications"},
    tag:"connect-update",renotify:true
  }));
});
self.addEventListener("notificationclick",(event)=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    for(const client of windows){
      if(new URL(client.url).origin===self.location.origin){await client.navigate("/notifications");return client.focus();}
    }
    return self.clients.openWindow("/notifications");
  })());
});
