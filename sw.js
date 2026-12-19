// Namaz Vakti service worker: çevrimdışı önbellek ve günlük ayet bildirimi.
const CACHE = "namazvakti-v12";
const ASSETS = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./js/config.js",
  "./js/data/cities.js",
  "./js/data/verses.js",
  "./js/data/guide.js",
  "./js/prayer.js",
  "./js/notify.js",
  "./js/app.js",
  "./vendor/adhan.min.js",
  "./manifest.json",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Önce ağdan dene; bağlantı yoksa önbellekten ver.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then((cached) => {
          if (cached) return cached;
          if (req.mode === "navigate") return caches.match("./index.html");
          return new Response("Çevrimdışı", { status: 503 });
        })
      )
  );
});

// Günlük ayet için veri dosyasını yükle.
importScripts("./js/data/verses.js");

function verseForToday() {
  const now = new Date(Date.now() + 180 * 60000); // Türkiye UTC+3
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  const d = now.getUTCDate();
  const days = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  const list = self.VERSES || [];
  if (!list.length) return null;
  return list[((days % list.length) + list.length) % list.length];
}

function showVerseNotification(verse, force) {
  if (!verse) return;
  const body = verse.meal.length > 160 ? verse.meal.slice(0, 157) + "…" : verse.meal;
  const options = {
    body: body + " (" + verse.ref + ")",
    tag: "gunluk-ayet",
    renotify: !!force,
    icon: "./icons/icon-192.png",
    badge: "./icons/icon-192.png",
    lang: "tr",
    data: { url: "./?view=verse" }
  };
  return self.registration.showNotification("Günün Ayeti", options);
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SHOW_VERSE_NOTIFICATION") {
    event.waitUntil(showVerseNotification(data.verse, data.force));
  }
});

// Destekleyen tarayıcılarda periyodik arka plan senkronizasyonu.
self.addEventListener("periodicsync", (event) => {
  if (event.tag === "daily-verse") {
    event.waitUntil(showVerseNotification(verseForToday(), false));
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "./?view=verse";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.navigate(target).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
    })
  );
});
