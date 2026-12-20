// German Practice service worker.
// The build stamps a new version below on every deploy. When it changes, the app shows
// "A new version is ready" and the person taps "Update now" (no reinstalling needed).
var VERSION = "__BUILD__";
var CACHE = "gp-" + VERSION;
var SHELL = ["./", "index.html", "styles.css?v=" + VERSION, "config.js?v=" + VERSION, "app.js?v=" + VERSION,
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png",
  "content/A2.json?v=" + VERSION, "content/idioms.json?v=" + VERSION, "content/placement.json?v=" + VERSION];

self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); }));
  }));
  // No skipWaiting here: the new version waits until the person taps "Update now".
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "skipWaiting") self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf("gp-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Same-site files: serve from this version's cache, fetch anything missing and keep it (works offline).
// Google requests (the lesson sheet, fonts) go straight to the network.
self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("/sw.js")) return;
  // Daily listening changes every day: always try the network first, use the saved copy offline.
  if (url.pathname.indexOf("/listening/") !== -1) {
    event.respondWith(caches.open(CACHE).then(function (c) {
      return fetch(req).then(function (res) { if (res.ok) c.put(req, res.clone()); return res; })
        .catch(function () { return c.match(req); });
    }));
    return;
  }
  event.respondWith(
    caches.open(CACHE).then(function (c) {
      var key = req.mode === "navigate" ? "index.html" : req;
      return c.match(key).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (res) {
          if (res.ok && req.mode !== "navigate") c.put(req, res.clone());
          return res;
        }).catch(function () { return c.match("index.html"); });
      });
    })
  );
});
