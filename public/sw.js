/*
 * Offline shell. Screens hold no personal data (trips live in IndexedDB), so one saved
 * copy of each works for any trip and any account. Online, pages always come from the network.
 */
const CACHE = "maiway-shell-v1";
/** Every trip opens from this one saved page; TripView reads the real id from the address. */
const TRIP_SHELL = "/trips/offline";
const SCREENS = ["/", "/trips/new", TRIP_SHELL, "/settings", "/privacy", "/terms"];
/** On a connection this slow, open the saved screen instead of waiting. */
const SLOW_MS = 5000;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

const assetsIn = (text) => new Set(text.match(/\/_next\/static\/[^"'\\\s)<>?&]+\.(?:js|css|woff2?)/g) ?? []);

async function saveShell() {
  const cache = await caches.open(CACHE);
  // Fetch every screen first: a half-saved mix of two releases would not start.
  const pages = await Promise.all(
    SCREENS.map(async (path) => {
      const res = await fetch(path, { cache: "no-store" });
      if (!res.ok || res.redirected) throw new Error(`Cannot save ${path}`);
      return [path, res];
    }),
  );
  const assets = new Set();
  for (const [, res] of pages) for (const a of assetsIn(await res.clone().text())) assets.add(a);
  const fetchAsset = async (path) => {
    if (await cache.match(path)) return;
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Cannot save ${path}`);
    await cache.put(path, res);
  };
  await Promise.all([...assets].map(fetchAsset));
  // Fonts are named inside the stylesheets, relative to them.
  const fonts = new Set();
  for (const path of [...assets].filter((a) => a.endsWith(".css"))) {
    const css = await (await cache.match(path)).text();
    for (const m of css.matchAll(/url\(["']?([^"')]+\.woff2?)[^"')]*["']?\)/g))
      fonts.add(new URL(m[1], new URL(path, self.location.origin)).pathname);
  }
  await Promise.all([...fonts].map(fetchAsset));
  await Promise.all(pages.map(([path, res]) => cache.put(path, res)));
}

self.addEventListener("message", (event) => {
  if (event.data?.type === "save-shell")
    event.waitUntil(saveShell().catch((e) => console.warn("Offline shell not saved:", e.message)));
});

function savedScreen(url) {
  const path = url.pathname.startsWith("/trips/") && url.pathname !== "/trips/new" ? TRIP_SHELL : url.pathname;
  return SCREENS.includes(path) ? caches.match(path, { cacheName: CACHE }) : undefined;
}

const offlinePage = () =>
  new Response(
    '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
      '<title>Maiway</title><body style="font:16px system-ui;padding:3rem 1.5rem;text-align:center;color:#193d45;background:#f4faf9">' +
      '<p>Đang mất mạng. Kết nối lại rồi thử lại nhé.</p><a href="/" style="color:#0f6b7d">Về trang chính</a>',
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );

async function openScreen(request, url) {
  const network = fetch(request);
  network.catch(() => {}); // handled below, also when the saved screen wins
  const saved = await savedScreen(url);
  try {
    if (!saved) return await network;
    const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS));
    return (await Promise.race([network, slow])) ?? saved;
  } catch {
    return saved ?? offlinePage();
  }
}

/** Build files never change under the same name. */
async function openAsset(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request.url);
  if (saved) return saved;
  const res = await fetch(request);
  if (res.ok) await cache.put(request.url, res.clone());
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    if (!url.pathname.startsWith("/auth") && !url.pathname.startsWith("/login"))
      event.respondWith(openScreen(request, url));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(openAsset(request));
  }
});
