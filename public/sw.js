const CACHE_NAME = "talk2me-offline-v5";
const PRECACHE_URLS = [
  "/",
  "/terms",
  "/privacy",
  "/manifest.json",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
  "/audio/accents/us.wav",
  "/audio/accents/uk.wav",
  "/audio/accents/au.wav",
  "/audio/accents/ca.wav",
  "/audio/accents/neutral.wav",
  "/audio/drills/p-vs-f/sentence.wav",
  "/audio/drills/b-vs-v/sentence.wav",
  "/audio/drills/th-sounds/sentence.wav",
  "/audio/drills/short-long-vowels/sentence.wav",
  "/audio/drills/word-endings/sentence.wav",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
      .catch(() => {})
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname.endsWith(".apk")) return;

  // Pre-generated offline audio: cache-first for instant playback (skip Range requests)
  if (url.pathname.startsWith("/audio/")) {
    if (request.headers.has("range")) return;
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, clone))
              .catch(() => {});
          }
          return response;
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, clone))
            .catch(() => {});
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((cached) => {
          if (cached) return cached;
          if (request.mode === "navigate") {
            return caches.match("/");
          }
          return new Response("Offline", { status: 503 });
        })
      )
  );
});
