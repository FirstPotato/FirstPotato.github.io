const CACHE = "timetable-enc-v17";
const ASSETS = [
  "./",
  "./index.html",
  "./timetable.enc.json",
  "./manifest.webmanifest",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png"
];

function isEncryptedData(url) {
  return url.pathname.endsWith("/timetable.enc.json");
}

function isLiveShell(url) {
  const path = url.pathname;
  return (
    path.endsWith("/") ||
    path.endsWith("/index.html") ||
    path.endsWith("/sw.js")
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("timetable-enc-") && key !== CACHE)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);

  if (isEncryptedData(url)) {
    const canonicalKey = new Request(url.origin + url.pathname);
    event.respondWith(
      fetch(event.request, { cache: "no-store" })
        .then((res) => {
          const ct = res.headers.get("content-type") || "";
          if (res && res.ok && !ct.includes("text/html")) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(canonicalKey, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(canonicalKey).then(
            (cached) =>
              cached ||
              new Response(JSON.stringify({ error: "offline" }), {
                status: 503,
                headers: { "Content-Type": "application/json" }
              })
          )
        )
    );
    return;
  }

  if (isLiveShell(url)) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(event.request).then((cached) => cached || caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
