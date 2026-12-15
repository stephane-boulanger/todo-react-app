// Service worker logic. The build prepends two constants (see vite.config.ts):
// VERSION, a hash of the built files, and FILES, their paths relative to this script.

const CACHE = `todo-react-app-${VERSION}`;

self.addEventListener("install", (event) => {
  // Every built file is stored before the worker counts as installed,
  // so the app can start without network from the next visit on.
  // cache: "reload" asks the server, not the browser's HTTP cache: a page kept there from the
  // previous version would otherwise be stored next to the new scripts and point at files that are gone.
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(FILES.map((file) => new Request(new URL(file, self.location).href, { cache: "reload" }))),
      ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("todo-react-app-") && name !== CACHE)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const isPage = request.mode === "navigate";
      // ignoreVary: the stored files are the build itself, whatever headers the request carries
      // (a server answering "Vary: Origin" would otherwise hide them from module scripts).
      const cached =
        (await cache.match(request, { ignoreSearch: isPage, ignoreVary: true })) ??
        // Any other page address inside the scope (index.html for example) is the same single page.
        (isPage ? await cache.match(new URL("./", self.location).href) : undefined);
      return cached ?? fetch(request);
    })(),
  );
});
