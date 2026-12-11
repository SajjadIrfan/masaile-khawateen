const CACHE_NAME = "hanafi-calc-v2";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./fiqh.js",
  "./ask-ai.js",
  "./lang/roman-urdu.js",
  "./manifest.json",
  "./App%20icon/icon-192.png",
  "./App%20icon/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
