/* Cache gambar Sayur Online: cache-first + perbarui di belakang.
   Refresh berikutnya gambar tampil dari HP sendiri tanpa kelihatan load.
   Naikkan versi cache bila foto/ikon diganti dengan nama yang sama. */
const CACHE = "sayur-online-gambar-v1";
const IMAGE_PATHS = ["/images-opt/", "/icons-opt/", "/images/", "/icons/"];

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))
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
  if (!IMAGE_PATHS.some((path) => url.pathname.startsWith(path))) return;

  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached);
      // Ada cache: tampil seketika, jaringan memperbarui di belakang.
      return cached || network;
    })
  );
});
