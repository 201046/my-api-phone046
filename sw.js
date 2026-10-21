/* 小手机 Service Worker：网络优先（始终先拿最新文件，不会出现"改了代码却还是旧版"），断网时才用缓存兜底。
   只处理同源的 GET 请求；API 请求（跨域 / POST）完全不经过这里。 */
const CACHE = 'xsj-v41b';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url; try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;
  if (req.headers.has('range')) return;
  e.respondWith((async () => {
    try {
      let res = await fetch(req);
      // Cloudflare Pages 会把 /index.html 重定向到 /；Safari 不允许 Service Worker 把「被重定向过的响应」交给页面导航，
      // 会报 “FetchEvent.respondWith received an error: Load failed”。这里重新包一层干净的响应再交出去
      if (res && res.redirected && res.status === 200) {
        res = new Response(await res.blob(), { status: 200, statusText: 'OK', headers: res.headers });
      }
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      }
      return res;
    } catch (err) {
      const hit = await caches.match(req, { ignoreSearch: false }) || await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') { const idx = await caches.match('./index.html', { ignoreSearch: true }); if (idx) return idx; }
      throw err;
    }
  })());
});

// 点通知：回到小手机
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { try { await c.focus(); return; } catch (_) { } }
    try { await self.clients.openWindow('./'); } catch (_) { }
  })());
});
