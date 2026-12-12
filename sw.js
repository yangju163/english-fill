/* 英语短词填空 · 离线缓存
   联网时总是取最新页面并更新缓存；断网时改用缓存里的页面。
   模型接口（火山方舟）不经过这里，仍然需要联网。 */
var CACHE = "ewf-app-v2";
var SHELL = ["./", "./index.html", "./manifest.webmanifest",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 只管本站文件，接口请求不碰

  if (req.mode === "navigate") {
    // 联网且正常时用最新页面；断网或服务器报错（如链接过期）时改用缓存里的页面
    var fromCache = function () {
      return caches.match("./index.html").then(function (hit) { return hit || caches.match("./"); });
    };
    e.respondWith(
      fetch(req).then(function (res) {
        if (res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put("./index.html", copy); });
          return res;
        }
        return fromCache().then(function (hit) { return hit || res; });
      }).catch(function () { return fromCache().then(function (hit) { return hit || Response.error(); }); })
    );
    return;
  }

  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).catch(function () { return new Response("", { status: 503 }); }).then(function (res) {
        if (res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
