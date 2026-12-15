const CACHE = "trip-v2";

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.add(new Request("./", { cache: "reload" }))));
});

self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys())
    if (k.startsWith("trip") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;

  const net = fetch(r, { cache: "no-cache" });

  // Save good responses only
  e.waitUntil(net.then(res => {
    if (!res.ok || res.redirected) return;
    const copy = res.clone();
    return caches.open(CACHE).then(c => c.put(r, copy));
  }).catch(() => {}));

  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const saved = (await c.match(r)) || (r.mode === "navigate" ? await c.match("./") : undefined);
    if (!saved) return net;
    const fresh = net.then(
      res => (res.ok || res.type === "opaqueredirect") ? res : saved,
      () => saved
    );
    const slow = new Promise(done => setTimeout(done, 3000, saved));
    return Promise.race([fresh, slow]);
  })());
});
