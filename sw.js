/* 小手机 Service Worker：网络优先（始终先拿最新文件，不会出现"改了代码却还是旧版"），断网时才用缓存兜底。
   只处理同源的 GET 请求；API 请求（跨域 / POST）完全不经过这里。
   v123 修复（v124 起版本号随更新递增）：
   1. 激活时无条件删除所有旧版本缓存（以前永远删不掉，越积越多）
   2. 所有缓存读取只读「当前版本」这一个缓存（以前 caches.match 会按创建顺序先命中最老的缓存 → 退回旧版本 / 白屏）
   3. 打开页面（navigate）不再因为「网络慢」就退回缓存，只有真的断网 / 请求失败才用缓存
   4. 不缓存「把 HTML 当成 js / css 返回」的响应（文件被删后服务器可能回首页，缓存了就会一直白屏） */
const CACHE = 'xsj-v200i';
const HOME = () => new URL('./', self.registration.scope).href;

self.addEventListener('install', e => {
  // 安装时顺手把首页存进新缓存，这样刚更新完马上断网也能打开
  e.waitUntil((async () => {
    try {
      const r = await fetch(new Request(HOME(), { cache: 'reload' }));
      if (r && r.status === 200 && !r.redirected) await (await caches.open(CACHE)).put(new Request(HOME()), r);
    } catch (_) { }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // 无条件清掉所有旧版本缓存，只留当前版本
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    } catch (_) { }
    await self.clients.claim();
  })());
});

// 只在「当前版本」缓存里找
async function cacheMatch(req, opts) {
  try { const c = await caches.open(CACHE); return await c.match(req, opts); } catch (_) { return null; }
}

// 断网 / 域名在当前网络打不开时的兜底：桌面图标的地址可能是 .../index.html，服务器会把它跳转到 .../，
// 缓存里存的是「.../」，所以这里要把几种写法都试一遍（仍然只读当前版本的缓存）
async function offlineHit(req) {
  let hit = await cacheMatch(req, { ignoreSearch: false }) || await cacheMatch(req, { ignoreSearch: true });
  if (hit) return hit;
  if (req.mode === 'navigate') {
    for (const p of ['./', './index.html']) {
      hit = await cacheMatch(new Request(new URL(p, self.registration.scope).href), { ignoreSearch: true });
      if (hit) return hit;
    }
  }
  return null;
}

// 是不是「应该是 js / css，结果拿到了 HTML」
function isWrongType(url, res) {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (/\.(js|css)$/i.test(url.pathname)) return ct.indexOf('text/html') !== -1;
  return false;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url; try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;
  if (req.headers.has('range')) return;
  e.respondWith((async () => {
    try {
      const net = fetch(req);
      let res;
      if (req.mode === 'navigate') {
        // 打开页面：老老实实等网络，拿到的一定是最新的；只有请求失败（断网）才会走下面的 catch 用缓存
        res = await net;
      } else {
        // css / js 这类带 ?v= 的子资源：有「同一个版本」的缓存时，最多等 4 秒，超时就先用它（网络不通时不会一直转圈）
        const cached = await cacheMatch(req, { ignoreSearch: false });
        if (cached) {
          res = await Promise.race([net, new Promise(r => setTimeout(() => r(null), 4000))]);
          if (!res) { net.catch(() => { }); return cached; }
        } else res = await net;
      }
      if (res && res.type === 'opaqueredirect') {
        // 首页被服务器跳转了：顺手把跳转后的页面存起来，下次没网也能打开
        e.waitUntil(fetch(HOME()).then(r => (r && r.status === 200) ? caches.open(CACHE).then(c => c.put(new Request(HOME()), r)) : null).catch(() => { }));
        return res;
      }
      if (res && res.redirected && res.status === 200) {
        res = new Response(await res.blob(), { status: 200, statusText: 'OK', headers: res.headers });
      }
      if (res && res.status === 200 && res.type === 'basic' && !isWrongType(url, res)) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => { });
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
