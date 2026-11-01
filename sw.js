/* 小手机 Service Worker：网络优先（始终先拿最新文件，不会出现"改了代码却还是旧版"），断网时才用缓存兜底。
   只处理同源的 GET 请求；API 请求（跨域 / POST）完全不经过这里。 */
const CACHE = 'xsj-v51mg';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // 旧缓存先留着做离线兜底；新缓存里已经有首页了，才删旧的（避免「刚更新、缓存空了、又没网」就打不开）
    try {
      const mine = await caches.open(CACHE);
      if (await mine.match('./')) {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
      }
    } catch (_) { }
    await self.clients.claim();
  })());
});
// 断网 / 域名在当前网络打不开时的兜底：桌面图标的地址是 .../index.html，服务器会把它跳转到 .../，
// 缓存里存的是「.../」，所以这里要把几种写法都试一遍
async function offlineHit(req) {
  let hit = await caches.match(req, { ignoreSearch: false }) || await caches.match(req, { ignoreSearch: true });
  if (hit) return hit;
  if (req.mode === 'navigate') {
    for (const p of ['./', './index.html']) {
      hit = await caches.match(new Request(new URL(p, self.registration.scope).href), { ignoreSearch: true });
      if (hit) return hit;
    }
  }
  return null;
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url; try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;
  if (req.headers.has('range')) return;
  e.respondWith((async () => {
    try {
      // 网络优先；但有缓存时最多等 4 秒（网络不通时不会一直转圈），超时就先用缓存
      const net = fetch(req);
      const cached = await offlineHit(req);
      let res;
      if (cached) {
        res = await Promise.race([net, new Promise(r => setTimeout(() => r(null), 4000))]);
        if (!res) { net.catch(() => { }); return cached; }
      } else res = await net;
      if (res && res.type === 'opaqueredirect') {
        // 首页被服务器跳转了：顺手把跳转后的页面存起来，下次没网也能打开
        e.waitUntil(fetch(new URL('./', self.registration.scope).href).then(r => (r && r.status === 200) ? caches.open(CACHE).then(c => c.put(new Request(new URL('./', self.registration.scope).href), r)) : null).catch(() => { }));
        return res;
      }
      if (res && res.redirected && res.status === 200) {
        res = new Response(await res.blob(), { status: 200, statusText: 'OK', headers: res.headers });
      }
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      }
      return res;
    } catch (err) {
      const hit = await offlineHit(req);
      if (hit) return hit;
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
