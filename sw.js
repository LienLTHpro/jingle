// Service worker Kipi — offline-first cho khung app.
// Đổi VERSION mỗi lần phát hành để máy người dùng tải bản mới và xóa cache cũ.
const VERSION = 'kipi-v2.5.0';
const SHELL_CACHE = `${VERSION}-shell`;
const RUNTIME_CACHE = `${VERSION}-runtime`;
const FONT_CACHE = 'kipi-fonts-v1';    // font ít đổi, giữ qua các phiên bản
const CDN_CACHE = 'kipi-cdn-v1';       // tesseract.js + dữ liệu ngôn ngữ (~10MB), giữ qua các phiên bản
const KEEP = new Set([SHELL_CACHE, RUNTIME_CACHE, FONT_CACHE, CDN_CACHE]);

// Đường dẫn tương đối theo vị trí sw.js (chạy dưới /kipi/ trên GitHub Pages).
// Toàn bộ file khung (kiểm bằng `ls icons css js js/data js/views data`). KHÔNG cache tests/ (NT-17).
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/icon.svg',
  './fonts/nunito-latin-800-normal.woff2',
  './fonts/nunito-latin-ext-800-normal.woff2',
  './fonts/nunito-vietnamese-800-normal.woff2',
  './fonts/nunito-latin-900-normal.woff2',
  './fonts/nunito-latin-ext-900-normal.woff2',
  './fonts/nunito-vietnamese-900-normal.woff2',
  './icons/logo-mark.svg',
  './icons/logo-wordmark.svg',
  './css/base.css',
  './css/home.css',
  './css/reports.css',
  './css/settings.css',
  './css/market.css',
  './css/tokens.css',
  './js/analysis.js',
  './js/brand.js',
  './js/app.js',
  './js/charts.js',
  './js/format.js',
  './js/goals.js',
  './js/io.js',
  './js/lock.js',
  './js/market-data.js',
  './js/money-input.js',
  './js/schedule.js',
  './js/ocr.js',
  './js/parser.js',
  './js/store.js',
  './js/ui.js',
  './js/voice.js',
  './js/data/presets.js',
  './js/views/accounts.js',
  './js/views/budgets.js',
  './js/views/capture.js',
  './js/views/category-editor.js',
  './js/views/data.js',
  './js/views/formulas.js',
  './js/views/goal-list.js',
  './js/views/history.js',
  './js/views/home.js',
  './js/views/market.js',
  './js/views/members.js',
  './js/views/onboarding.js',
  './js/views/pf-kit.js',
  './js/views/profile.js',
  './js/views/recurring.js',
  './js/views/reports.js',
  './js/views/settings.js',
  './data/demo.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // Từng file một: thiếu 1 file (team khác chưa xong) không làm hỏng cả lần cài.
    const results = await Promise.allSettled(SHELL.map(async (url) => {
      const res = await fetch(new Request(url, { cache: 'reload' }));
      if (!res.ok) throw new Error(`${url} → ${res.status}`);
      await cache.put(url, res);
    }));
    const failed = results.filter((r) => r.status === 'rejected');
    if (failed.length) console.warn('[sw] Không cache được', failed.length, 'file:', failed.map((f) => f.reason?.message));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => (n.startsWith('kipi') || n.startsWith('jingle')) && !KEEP.has(n)).map((n) => caches.delete(n)));
    if (self.registration.navigationPreload) { try { await self.registration.navigationPreload.enable(); } catch { /* bỏ qua */ } }
    await self.clients.claim();
  })());
});

// Cho phép trang yêu cầu kích hoạt bản mới ngay: navigator.serviceWorker.controller.postMessage('skipWaiting')
self.addEventListener('message', (event) => { if (event.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 1) Điều hướng (mở app, tải lại trang) → mạng trước, mất mạng thì dùng index.html đã cache.
  if (req.mode === 'navigate') { event.respondWith(networkFirstPage(event)); return; }

  // 2) Google Fonts → cache trước.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(req, FONT_CACHE)); return;
  }

  // 3) CDN tesseract (script, worker, core wasm, dữ liệu ngôn ngữ) → cache trước, lưu khi dùng lần đầu.
  if (url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'unpkg.com' || url.hostname === 'tessdata.projectnaptha.com') {
    event.respondWith(cacheFirst(req, CDN_CACHE)); return;
  }

  // 4) Dữ liệu thị trường (data/market/*.json, tác vụ hằng ngày ghi) → mạng trước; mất mạng thì trả bản đã lưu
  //    kèm header X-Kipi-Cache: offline để màn hình báo "Bản lưu ngày …".
  if (url.origin === self.location.origin && url.pathname.includes('/data/market/')) { event.respondWith(networkFirstData(req)); return; }

  // 5) Tài nguyên cùng nguồn → trả cache ngay, cập nhật ngầm (stale-while-revalidate).
  if (url.origin === self.location.origin) { event.respondWith(staleWhileRevalidate(event)); }
});

async function networkFirstPage(event) {
  try {
    const preload = await event.preloadResponse;
    if (preload) return preload;
    const res = await fetch(event.request);
    if (res.ok) { const c = await caches.open(SHELL_CACHE); c.put('./index.html', res.clone()); }
    return res;
  } catch {
    const c = await caches.open(SHELL_CACHE);
    return (await c.match('./index.html')) || (await c.match('./')) ||
      new Response('<meta charset="utf-8"><p style="font-family:sans-serif;padding:24px">Kipi đang ngoại tuyến. Bạn kết nối mạng rồi mở lại nhé.</p>',
        { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
}

async function networkFirstData(req) {
  const c = await caches.open(RUNTIME_CACHE);
  const key = new URL(req.url); key.search = '';   // một bản cho mọi ?d=YYYY-MM-DD
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.ok) await c.put(key.href, res.clone());
    return res;
  } catch {
    const hit = await c.match(key.href);
    if (!hit) return new Response('', { status: 504, statusText: 'Offline' });
    const headers = new Headers(hit.headers); headers.set('X-Kipi-Cache', 'offline');
    return new Response(await hit.blob(), { status: 200, headers });
  }
}

async function staleWhileRevalidate(event) {
  const req = event.request;
  const cached = await caches.match(req, { ignoreSearch: true });
  const network = fetch(req).then(async (res) => {
    if (res.ok && res.type === 'basic') {
      // Ghi đè vào cache khung nếu là file khung, ngược lại vào cache runtime.
      const inShell = !!(await (await caches.open(SHELL_CACHE)).match(req, { ignoreSearch: true }));
      const c = await caches.open(inShell ? SHELL_CACHE : RUNTIME_CACHE);
      await c.put(req, res.clone());
    }
    return res;
  }).catch(() => null);
  if (cached) { event.waitUntil(network); return cached; }
  return (await network) || new Response('', { status: 504, statusText: 'Offline' });
}

async function cacheFirst(req, cacheName) {
  const c = await caches.open(cacheName);
  const hit = await c.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    // res.type 'opaque' (no-cors) vẫn lưu được để dùng ngoại tuyến.
    if (res.ok || res.type === 'opaque') c.put(req, res.clone());
    return res;
  } catch {
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}
