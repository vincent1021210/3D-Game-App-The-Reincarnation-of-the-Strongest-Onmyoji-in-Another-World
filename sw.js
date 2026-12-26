/* 最強陰陽師的異世界轉生記 PWA service worker（cache v10）
   策略：
   - 頁面導覽（navigation）一律 network-first：永遠先抓最新版遊戲，
     LINE 的 openExternalBrowser 跳轉不受快取影響；
     只有離線時才退回快取的 index.html，讓已安裝的遊戲能離線開啟（單人可玩）。
   - 同源靜態檔案（圖示、manifest）stale-while-revalidate。
   - 跨源請求完全不攔截、不快取。 */
var CACHE_NAME = "onmyoji-v10";
var PRECACHE = ["index.html", "manifest.webmanifest", "icons/icon.svg"];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(PRECACHE.map(function (url) {
        return cache.add(url).catch(function () { /* 單一檔案失敗不拖垮安裝 */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE_NAME ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;
  var url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.slice(-6) === "/sw.js") return;
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put("index.html", copy);
          }).catch(function () {});
        }
        return response;
      }).catch(function () {
        return caches.match("index.html", { ignoreSearch: true });
      })
    );
    return;
  }
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(request).then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, copy);
          }).catch(function () {});
        }
        return response;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});
