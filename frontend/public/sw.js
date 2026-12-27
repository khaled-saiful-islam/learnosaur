/**
 * Shows a friendly page when there's no internet. It stores that page and nothing else: never the
 * app's code, so nobody sees an old version, and never a reply from /api/, which is about a family.
 * More about it: docs/how-we-work.md.
 */

/** Must change when any of the files below does. A test says what it should be. */
const VERSION = "eb105af2";
const PAGE = "/offline/page.html";
const FILES = [
  PAGE,
  "/offline/page.css",
  "/offline/page.js",
  "/offline/hills.svg",
  "/offline/dinosaur.svg",
  "/offline/heading.woff2",
  "/offline/reading.woff2",
  "/icons/favicon.png",
];
const STORE = `offline-${VERSION}`;

async function storeFiles() {
  const store = await caches.open(STORE);
  // "reload" skips the browser's own copies, which can be old.
  await store.addAll(FILES.map((file) => new Request(file, { cache: "reload" })));
  await self.skipWaiting();
}

async function deleteOldStores() {
  const old = (await caches.keys()).filter((name) => name !== STORE);
  await Promise.all(old.map((name) => caches.delete(name)));
}

self.addEventListener("install", (event) => event.waitUntil(storeFiles()));
self.addEventListener("activate", (event) => event.waitUntil(deleteOldStores()));

/** Anything not answered here goes to the network, as if this file didn't exist. */
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { pathname } = new URL(request.url);
  if (pathname.startsWith("/api/")) return;
  if (request.mode === "navigate")
    event.respondWith(fetch(request).catch(() => caches.match(PAGE)));
  else if (FILES.includes(pathname))
    event.respondWith(caches.match(pathname).then((stored) => stored ?? fetch(request)));
});
