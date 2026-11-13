/* wbshelf.js —— 世界书「书架」
 * 封面：默认是配色 + 花体英文（和手机里的花体字一致），也可以换成自己的图片；整理信息（分组 / 置顶 / 封面）
 * 单独存在 wbShelfMeta 和 wbCover_<id>，不会混进世界书内容里，编辑页和数据结构完全没动。 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var KEY = 'wbShelfMeta', TRASH = 'wbTrash', CV = 'wbCover_';
  var ST = { q: '', org: false, sel: {} };
  var LP = { t: 0, x: 0, y: 0, fired: false };

  /* ---------- 线条图标 ---------- */
  function ic(d, w) { return '<svg class="ws-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 1.7) + '" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; }
  var I = {
    search: ic('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.2-4.2"/>'),
    more: '<svg class="ws-i" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg>',
    chev: ic('<path d="M7 10l5 5 5-5"/>', 2),
    check: ic('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2.6),
    plus: ic('<path d="M12 5v14M5 12h14"/>', 2),
    star: ic('<path d="M12 4l2.3 4.8 5.2.7-3.8 3.7.9 5.2L12 15.9 7.4 18.4l.9-5.2L4.5 9.5l5.2-.7z"/>'),
    book: ic('<path d="M12 6c-2-1.3-4.5-2-8-2v13c3.5 0 6 .7 8 2 2-1.3 4.5-2 8-2V4c-3.5 0-6 .7-8 2z"/><path d="M12 6v13"/>'),
    rename: ic('<path d="M5 20h14"/><path d="M7 16l9.5-9.5 3 3L10 19H7z"/>'),
    cover: ic('<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9.5" r="1.5"/><path d="M5 17l5-5 4 4 2-2 3 3"/>'),
    copy: ic('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0013.5 4h-7A2.5 2.5 0 004 6.5v7A2.5 2.5 0 006.5 16H8"/>'),
    exp: ic('<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v4a2 2 0 002 2h10a2 2 0 002-2v-4"/>'),
    trash: ic('<path d="M5 7h14M9 7V5h6v2M7 7l1 12h8l1-12"/>'),
    folder: ic('<path d="M4 8a2 2 0 012-2h4l2 2h6a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2z"/>'),
    folderPlus: ic('<path d="M4 8a2 2 0 012-2h4l2 2h6a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2z"/><path d="M12 11v5M9.5 13.5h5"/>'),
    left: ic('<path d="M15 6l-6 6 6 6"/>', 2),
    right: ic('<path d="M9 6l6 6-6 6"/>', 2),
    select: ic('<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>'),
    imp: ic('<path d="M12 4v10M8 10l4 4 4-4"/><path d="M5 16v2a2 2 0 002 2h10a2 2 0 002-2v-2"/>'),
    restore: ic('<path d="M4 12a8 8 0 108-8 8 8 0 00-6 2.7"/><path d="M4 5v4h4"/>'),
    sort: ic('<path d="M7 5v14M4 16l3 3 3-3"/><path d="M17 19V5M14 8l3-3 3 3"/>')
  };

  /* ---------- 封面配色 ---------- */
  var PAL = [
    { n: '雾粉', a: '#f8e4e8', b: '#efc7d2', f: '#6d3d4d' }, { n: '奶白', a: '#fdf8f1', b: '#f1e7d9', f: '#6b5b4a' },
    { n: '雾蓝', a: '#e6eff7', b: '#cbdcec', f: '#3f5b75' }, { n: '抹茶', a: '#e9f0e0', b: '#d1e1c6', f: '#4d6642' },
    { n: '香芋', a: '#eee6f6', b: '#dccdec', f: '#5d4979' }, { n: '墨黑', a: '#463e44', b: '#221e22', f: '#f6e8ee' },
    { n: '蜜桃', a: '#fee9dc', b: '#f9cdb3', f: '#8c4d2e' }, { n: '樱粉', a: '#f7b3c6', b: '#ec8aa6', f: '#ffffff' }
  ];
  var POOL = [0, 1, 2, 3, 4, 6];
  function hex2rgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function rgb2hex(r) { return '#' + r.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return ('0' + v.toString(16)).slice(-2); }).join(''); }
  function mix(h, t, k) { var a = hex2rgb(h), b = hex2rgb(t); return rgb2hex([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]); }
  function lum(h) { var c = hex2rgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; }
  function hashOf(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function palOf(b) {
    if (typeof b.c === 'string' && /^#[0-9a-f]{6}$/i.test(b.c)) { var d = lum(b.c) > .62; return { a: mix(b.c, '#ffffff', .25), b: b.c, f: d ? mix(b.c, '#000000', .6) : '#ffffff' }; }
    var i = (typeof b.c === 'number' && PAL[b.c]) ? b.c : POOL[hashOf(String(b.id)) % POOL.length]; return PAL[i];
  }
  function defText(b) { var m = String(b.name || '').match(/[A-Za-z][A-Za-z0-9 .'&-]{0,23}/); return m ? m[0].trim() : 'World'; }
  function sizeCls(t) { var n = String(t).length; return n <= 5 ? 'l' : n <= 9 ? 'm' : 's'; }
  function coverImg(id) { var u = store.getItem(CV + id); if (!u) return null; return typeof blobUrlOf === 'function' ? blobUrlOf(u) : u; }
  function coverHtml(b) {
    var glob = b.id === 'global', P = glob ? PAL[5] : palOf(b), img = glob ? null : coverImg(b.id);
    var t = glob ? 'General' : (b.t != null ? b.t : (img ? '' : defText(b)));
    var inner = img ? '<img src="' + esc(img) + '" alt="" draggable="false">' : '';
    if (t) inner += '<div class="ws-ct ' + sizeCls(t) + (img ? ' onimg' : '') + '">' + esc(t) + '</div>';
    if (!img && !glob) inner += '<div class="ws-no">No. ' + ('0' + ((b.i || 0) + 1)).slice(-2) + '</div>';
    return '<div class="ws-cover' + (img ? ' img' : '') + '" style="--c1:' + P.a + ';--c2:' + P.b + ';--fg:' + P.f + '">' + inner + '</div>';
  }
  function scaled(b, k) { return '<div class="ws-scale" style="width:' + (108 * k) + 'px;height:' + (144 * k) + 'px"><div style="width:108px;transform:scale(' + k + ');transform-origin:0 0">' + coverHtml(b) + '</div></div>'; }

  /* ---------- 整理信息 ---------- */
  function meta() {
    var m = null; try { m = JSON.parse(store.getItem(KEY) || 'null'); } catch (e) { }
    m = m && typeof m === 'object' ? m : {};
    if (!Array.isArray(m.groups)) m.groups = [];
    if (!m.books || typeof m.books !== 'object') m.books = {};
    m.sort = m.sort || 'custom'; m.filter = m.filter || 'all';
    return m;
  }
  function saveMeta(m) { try { store.setItem(KEY, JSON.stringify(m)); } catch (e) { } }
  function nid(p) { return p + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }
  function bm(M, id) { return (M.books[id] = M.books[id] || {}); }

  /* ---------- 数据模型 ---------- */
  function model() {
    var worlds = getWorlds(), M = meta(), use = {}, chars = mainChars(), gs = getGroups();
    chars.forEach(function (c) { worldIdsOfChar(c).forEach(function (id) { (use[id] = use[id] || []).push(c.name || '角色'); }); });
    gs.forEach(function (g) { (g.worldIds || []).forEach(function (id) { (use[id] = use[id] || []).push(g.name || '群聊'); }); });
    var books = worlds.map(function (w, i) {
      var es = (w.data && Array.isArray(w.data.entries)) ? w.data.entries : [], x = M.books[w.id] || {};
      return { id: w.id, name: w.name || '未命名', i: i, n: es.length, users: use[w.id] || [], g: x.g, c: x.c, t: x.t, p: !!x.p, es: es };
    });
    return { M: M, books: books, chars: chars, gs: gs, gn: (getGlobalWorld().entries || []).length };
  }
  function shelfOf(b, M) { return b.g && M.groups.some(function (g) { return g.id === b.g; }) ? b.g : '_'; }
  function shelfName(M, sid) { return sid === '_' ? (M.groups.length ? '待整理' : '我的书架') : ((M.groups.filter(function (g) { return g.id === sid; })[0] || {}).name || ''); }
  function match(b, q) {
    if (!q) return 0; q = q.toLowerCase();
    if (b.name.toLowerCase().indexOf(q) >= 0) return 1;
    for (var i = 0; i < b.es.length; i++) { var e = b.es[i]; if (((e.key || '') + ' ' + (e.keys || '') + ' ' + (e.text || '')).toLowerCase().indexOf(q) >= 0) return 2; }
    return -1;
  }
  function sorted(arr, mode) {
    var cmp = {
      custom: function (a, b) { return a.i - b.i; },
      name: function (a, b) { return a.name.localeCompare(b.name, 'zh') || a.i - b.i; },
      count: function (a, b) { return b.n - a.n || a.i - b.i; },
      use: function (a, b) { return b.users.length - a.users.length || a.i - b.i; }
    }[mode] || function (a, b) { return a.i - b.i; };
    return arr.slice().sort(function (a, b) { return ((b.p ? 1 : 0) - (a.p ? 1 : 0)) || cmp(a, b); });
  }
  var SORTS = [['custom', '自定义顺序', '自定义'], ['name', '按名称', '名称'], ['count', '词条多的在前', '词条'], ['use', '使用人数多的在前', '人数']];
  function selIds() { var w = {}, r = []; getWorlds().forEach(function (x) { w[x.id] = 1; }); Object.keys(ST.sel).forEach(function (k) { if (ST.sel[k] && w[k]) r.push(k); }); return r; }

  /* ---------- 页面框架（只建一次） ---------- */
  function buildFrame() {
    if ($('wbShelf')) return true;
    var pane = $('wbListPane'), list = $('wbList'); if (!pane || !list) return false;
    var host = document.createElement('div'); host.id = 'wbShelf'; host.className = 'ws';
    host.innerHTML =
      '<div class="ws-hero"><div class="ws-script">My Worlds</div><div class="ws-hstat" id="wsStats"></div></div>'
      + '<div class="ws-top"><label class="ws-search">' + I.search + '<input id="wsQ" type="search" placeholder="搜书名，或词条里的内容" autocomplete="off"></label>'
      + '<button class="ws-add" id="wsNew" aria-label="新建世界书">' + I.plus + '</button></div>'
      + '<div class="ws-tabs"><div class="ws-tablist" id="wsChips"></div><button class="ws-sortbtn" id="wsSort">' + I.sort + '<span id="wsSortT"></span></button></div>'
      + '<div class="ws-dock">'
      + '<button id="wsOrg">' + I.select + '<span id="wsOrgT">整理</span></button>'
      + '<button id="wsAddShelf">' + I.folderPlus + '<span>新书架</span></button>'
      + '<button id="wsImp">' + I.imp + '<span>导入</span></button>'
      + '<button id="wsTrash">' + I.restore + '<span>最近删除</span><i id="wsTrashN" class="hidden"></i></button></div>'
      + '<div id="wsBody"></div><div id="wsBar" class="ws-bar hidden"></div>';
    pane.insertBefore(host, list); list.style.display = 'none';
    var tray = document.createElement('details'); tray.id = 'wsTray'; tray.className = 'ws-tray';
    tray.innerHTML = '<summary>导入 / 更多方式</summary>';
    var after = []; for (var n = list.nextElementSibling; n; n = n.nextElementSibling) if (n !== host) after.push(n);
    after.forEach(function (n) { tray.appendChild(n); });
    pane.appendChild(tray);
    if ($('wbNewBtn')) $('wbNewBtn').style.display = 'none';
    wire(host); return true;
  }

  function wire(host) {
    $('wsQ').addEventListener('input', function () { ST.q = this.value.trim(); drawBody(); });
    host.addEventListener('click', function (e) {
      var t = e.target, el;
      if (t.closest('#wsNew')) { if ($('wbNewBtn')) $('wbNewBtn').click(); return; }
      if (t.closest('#wsOrg')) { ST.org = !ST.org; if (!ST.org) ST.sel = {}; draw(); return; }
      if (t.closest('#wsAddShelf')) { newShelf(); return; }
      if (t.closest('#wsImp')) { var tr = $('wsTray'); tr.open = true; tr.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
      if (t.closest('#wsTrash')) { trashSheet(); return; }
      if (t.closest('#wsSort')) { sortSheet(); return; }
      if ((el = t.closest('[data-f]'))) { var M = meta(); M.filter = el.getAttribute('data-f'); saveMeta(M); drawBody(); return; }
      if ((el = t.closest('[data-b]'))) { barAct(el.getAttribute('data-b')); return; }
      if ((el = t.closest('[data-more]'))) { e.stopPropagation(); bookSheet(el.getAttribute('data-more')); return; }
      if ((el = t.closest('[data-fold]'))) { toggleFold(el.getAttribute('data-fold')); return; }
      if ((el = t.closest('[data-shmore]'))) { shelfSheet(el.getAttribute('data-shmore')); return; }
      if ((el = t.closest('[data-selshelf]'))) { selShelf(el.getAttribute('data-selshelf')); return; }
      if (t.closest('[data-newbook]')) { if ($('wbNewBtn')) $('wbNewBtn').click(); return; }
      if ((el = t.closest('.ws-item'))) {
        if (LP.fired) { LP.fired = false; return; }
        var id = el.getAttribute('data-bk');
        if (ST.org && id !== 'global') { ST.sel[id] = !ST.sel[id]; if (!ST.sel[id]) delete ST.sel[id]; drawBody(); }
        else openWorldEdit(id);
      }
    });
    host.addEventListener('pointerdown', function (e) {
      var el = e.target.closest('.ws-item[data-bk]'); if (!el || e.target.closest('[data-more]') || ST.org) return;
      LP.x = e.clientX; LP.y = e.clientY; LP.fired = false; clearTimeout(LP.t);
      LP.t = setTimeout(function () { var id = el.getAttribute('data-bk'); if (id === 'global') return; LP.fired = true; try { navigator.vibrate && navigator.vibrate(8); } catch (er) { } bookSheet(id); }, 480);
    });
    host.addEventListener('pointermove', function (e) { if (LP.t && (Math.abs(e.clientX - LP.x) > 8 || Math.abs(e.clientY - LP.y) > 8)) { clearTimeout(LP.t); LP.t = 0; } });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { host.addEventListener(ev, function () { clearTimeout(LP.t); LP.t = 0; }); });
  }

  /* ---------- 绘制 ---------- */
  function itemHtml(b, hit) {
    var sel = !!ST.sel[b.id], glob = b.id === 'global';
    var sub = glob ? b.n + ' 条 · 全员共享' : b.n + ' 条 · ' + (b.users.length ? b.users.length + ' 人在用' : '未绑定');
    return '<div class="ws-item' + (sel ? ' sel' : '') + (glob || b.users.length ? '' : ' idle') + '" data-bk="' + esc(b.id) + '">'
      + '<div class="ws-cvwrap">' + coverHtml(b) + (b.p ? '<span class="ws-ribbon"></span>' : '')
      + (glob ? '' : (ST.org ? '<span class="ws-chk">' + (sel ? I.check : '') + '</span>' : '<button class="ws-more" data-more="' + esc(b.id) + '" aria-label="更多">' + I.more + '</button>')) + '</div>'
      + '<div class="ws-board"></div>'
      + '<div class="ws-cap"><div class="ws-cn">' + esc(b.name) + '</div><div class="ws-cs">' + sub + '</div>' + (hit === 2 ? '<div class="ws-hit">词条里有</div>' : '') + '</div></div>';
  }
  function draw() { drawFrameState(); drawBody(); }
  function drawFrameState() {
    var M = meta(), s = SORTS.filter(function (x) { return x[0] === M.sort; })[0] || SORTS[0];
    if ($('wsSortT')) $('wsSortT').textContent = s[2];
    var o = $('wsOrg'); if (o) { $('wsOrgT').textContent = ST.org ? '完成' : '整理'; o.classList.toggle('on', ST.org); }
  }
  function shelfHead(s, count, bs) {
    return '<div class="ws-sh"><button class="ws-sh-t' + (s.fold ? ' fold' : '') + (s.static ? ' static' : '') + '" ' + (s.static ? '' : 'data-fold="' + esc(s.id) + '"') + '>' + (s.static ? '' : I.chev) + '<span>' + esc(s.name) + '</span></button><i class="ws-sh-line"></i><small>' + count + '</small>'
      + (ST.org && bs && bs.length ? '<button class="ws-link" data-selshelf="' + esc(s.id) + '">选这一排</button>' : '')
      + (s.g ? '<button class="ws-sh-more" data-shmore="' + esc(s.id) + '" aria-label="书架设置">' + I.more + '</button>' : '') + '</div>';
  }
  function drawBody() {
    if (!buildFrame()) return;
    var D = model(), M = D.M, q = ST.q.toLowerCase(), f = M.filter;
    var ex = {}; D.books.forEach(function (b) { ex[b.id] = 1; });
    var dirty = false; Object.keys(M.books).forEach(function (k) { if (!ex[k]) { delete M.books[k]; try { store.removeItem(CV + k); } catch (e) { } dirty = true; } }); if (dirty) saveMeta(M);
    var unused = D.books.filter(function (b) { return !b.users.length; }).length, totalE = D.books.reduce(function (s, b) { return s + b.n; }, 0);
    $('wsStats').textContent = D.books.length ? D.books.length + ' 本 · ' + totalE + ' 条词条' : '';
    var tn = trashGet().length, tb = $('wsTrashN'); tb.classList.toggle('hidden', !tn); tb.textContent = tn;
    $('wsChips').innerHTML = [['all', '全部', D.books.length], ['unused', '没人用', unused], ['used', '有人用', D.books.length - unused]].map(function (c) {
      return '<button class="ws-tab' + (f === c[0] ? ' on' : '') + '" data-f="' + c[0] + '">' + c[1] + '<small>' + c[2] + '</small></button>';
    }).join('');

    var hits = {}, vis = D.books.filter(function (b) {
      if (f === 'unused' && b.users.length) return false; if (f === 'used' && !b.users.length) return false;
      var m = match(b, q); if (m < 0) return false; hits[b.id] = m; return true;
    });
    var html = '', searching = !!q || f !== 'all';
    if (!q && f === 'all') {
      html += '<div class="ws-shelf">' + shelfHead({ id: 'global', name: '通用', static: true }, '', null)
        + '<div class="ws-grid">' + itemHtml({ id: 'global', name: '通用设定', n: D.gn, users: [], p: false }) + '<div class="ws-note">所有角色共享，适合放关于你自己的设定。</div></div></div>';
    }
    var hasG = M.groups.length > 0, shelves = [{ id: '_', name: shelfName(M, '_'), books: [], virt: true }];
    M.groups.forEach(function (g) { shelves.push({ id: g.id, name: g.name, g: g, fold: !!g.fold && !searching, books: [] }); });
    var by = {}; shelves.forEach(function (s) { by[s.id] = s; });
    vis.forEach(function (b) { by[shelfOf(b, M)].books.push(b); });
    var shown = 0;
    shelves.forEach(function (s) {
      var bs = sorted(s.books, M.sort);
      if (!bs.length && (searching || s.virt) && !(s.virt && !searching && !D.books.length)) return;
      shown += bs.length;
      html += '<div class="ws-shelf">' + shelfHead(s, s.books.length, bs);
      if (!s.fold) html += '<div class="ws-grid">' + (bs.length ? bs.map(function (b) { return itemHtml(b, hits[b.id]); }).join('') : (s.virt ? '' : '<div class="ws-note wide">空书架，用「整理」把书移进来。</div>')) + '</div>';
      if (!s.fold && !bs.length && s.virt) html += '<div class="ws-empty"><div class="ws-kao">(´･ω･`)</div><p>书架还空着</p><button class="ws-pill pri" data-newbook="1">新建第一本世界书</button></div>';
      html += '</div>';
    });
    if (searching && !shown) html += '<div class="ws-empty"><div class="ws-kao">(・・?)</div><p>没有找到匹配的世界书</p></div>';
    $('wsBody').innerHTML = html;
    drawBar();
  }
  function drawBar() {
    var bar = $('wsBar'); if (!bar) return;
    bar.classList.toggle('hidden', !ST.org); if (!ST.org) return;
    var n = selIds().length;
    bar.innerHTML = '<div class="ws-bar-t"><span>已选 <b>' + n + '</b> 本</span><button class="ws-link" data-b="all">全选</button><button class="ws-link" data-b="none">取消选择</button></div>'
      + '<div class="ws-bar-b">' + [['move', I.folder, '移到书架'], ['pin', I.star, '置顶'], ['left', I.left, '前移'], ['right', I.right, '后移'], ['exp', I.exp, '导出'], ['del', I.trash, '删除']].map(function (x) {
        return '<button class="' + (x[0] === 'del' ? 'danger' : '') + (n ? '' : ' dis') + '" data-b="' + x[0] + '">' + x[1] + '<span>' + x[2] + '</span></button>';
      }).join('') + '</div>';
  }

  /* ---------- 书架（分组） ---------- */
  function toggleFold(id) { var M = meta(); var g = M.groups.filter(function (x) { return x.id === id; })[0]; if (!g) return; g.fold = !g.fold; saveMeta(M); drawBody(); }
  function selShelf(id) { var D = model(); D.books.forEach(function (b) { if (shelfOf(b, D.M) === id && match(b, ST.q.toLowerCase()) >= 0) ST.sel[b.id] = true; }); drawBody(); }
  async function newShelf(then) {
    var v = await uiPrompt('新书架的名字（比如：校园 / 奇幻 / 现代）', '', { placeholder: '最多 12 个字' });
    if (v == null) return null; v = String(v).trim().slice(0, 12); if (!v) return null;
    var M = meta(), g = { id: nid('sg_'), name: v }; M.groups.push(g); saveMeta(M); drawBody(); if (then) then(g.id); return g.id;
  }
  function shelfSheet(id) {
    var M = meta(), i = -1; M.groups.forEach(function (g, k) { if (g.id === id) i = k; }); if (i < 0) return;
    var g = M.groups[i], cnt = getWorlds().filter(function (w) { return (M.books[w.id] || {}).g === id; }).length;
    var m = sheet('<div class="ws-sh-hd"><b>' + esc(g.name) + '</b><small>' + cnt + ' 本世界书</small></div><div class="ws-tiles">'
      + tile('ren', I.rename, '重命名') + tile('up', I.left, '上移', i === 0) + tile('down', I.right, '下移', i === M.groups.length - 1) + tile('del', I.trash, '删除书架', false, true) + '</div>'
      + '<p class="ws-tip">删除书架不会删除世界书，里面的书会回到「待整理」。</p>');
    m.addEventListener('click', async function (e) {
      var a = e.target.closest('[data-a]'); if (!a || a.disabled) return; var k = a.getAttribute('data-a'), M2 = meta(), j = -1;
      M2.groups.forEach(function (x, n) { if (x.id === id) j = n; }); if (j < 0) return;
      if (k === 'ren') { var v = await uiPrompt('书架改名', M2.groups[j].name); if (v == null) return; v = String(v).trim().slice(0, 12); if (!v) return; M2.groups[j].name = v; saveMeta(M2); closeSheet(); drawBody(); }
      else if (k === 'up' || k === 'down') { var t = k === 'up' ? j - 1 : j + 1, x = M2.groups[j]; M2.groups[j] = M2.groups[t]; M2.groups[t] = x; saveMeta(M2); closeSheet(); drawBody(); }
      else if (k === 'del') {
        if (!(await uiConfirm('确定删除书架「' + M2.groups[j].name + '」吗？里面的世界书不会被删，会回到「待整理」。'))) return;
        M2.groups.splice(j, 1); Object.keys(M2.books).forEach(function (b) { if (M2.books[b].g === id) delete M2.books[b].g; }); saveMeta(M2); closeSheet(); drawBody();
      }
    });
  }
  function tile(a, icon, label, dis, danger) { return '<button class="ws-tile' + (danger ? ' danger' : '') + '" data-a="' + a + '"' + (dis ? ' disabled' : '') + '>' + icon + '<span>' + label + '</span></button>'; }

  /* ---------- 底部弹层 ---------- */
  function sheet(html) {
    closeSheet();
    var m = document.createElement('div'); m.id = 'wsMask'; m.className = 'ws-mask';
    m.innerHTML = '<div class="ws-sheet"><div class="ws-grab"></div>' + html + '</div>';
    ($('worldbookApp') || document.body).appendChild(m);
    var born = Date.now();
    m.addEventListener('click', function (e) { if (e.target === m && Date.now() - born > 500) closeSheet(); });
    return m;
  }
  function closeSheet() { var m = $('wsMask'); if (m) m.remove(); }
  function keepScroll(fn) { var s = document.querySelector('#wsMask .ws-sheet'), y = s ? s.scrollTop : 0; fn(); var s2 = document.querySelector('#wsMask .ws-sheet'); if (s2) s2.scrollTop = y; }
  function sortSheet() {
    var M = meta();
    var m = sheet('<div class="ws-sh-hd"><b>排序方式</b></div><div class="ws-list">' + SORTS.map(function (o) {
      return '<button class="ws-li' + (M.sort === o[0] ? ' on' : '') + '" data-s="' + o[0] + '"><span>' + o[1] + '</span>' + (M.sort === o[0] ? I.check : '') + '</button>';
    }).join('') + '</div>');
    m.addEventListener('click', function (e) { var el = e.target.closest('[data-s]'); if (!el) return; var M2 = meta(); M2.sort = el.getAttribute('data-s'); saveMeta(M2); closeSheet(); draw(); });
  }

  function bookSheet(id) {
    var D = model(), b = D.books.filter(function (x) { return x.id === id; })[0]; if (!b) { closeSheet(); return; }
    var M = D.M, sid = shelfOf(b, M);
    var shelves = '<button class="ws-chip' + (sid === '_' ? ' on' : '') + '" data-mv="_">' + shelfName(M, '_') + '</button>' + M.groups.map(function (g) {
      return '<button class="ws-chip' + (sid === g.id ? ' on' : '') + '" data-mv="' + esc(g.id) + '">' + esc(g.name) + '</button>';
    }).join('') + '<button class="ws-chip add" data-mv="__new">' + I.plus + '<span>新书架</span></button>';
    var users = D.chars.map(function (c) { var on = worldIdsOfChar(c).indexOf(id) >= 0; return '<button class="ws-chip' + (on ? ' on' : '') + '" data-u="c:' + esc(c.id) + '">' + esc(c.name || '角色') + '</button>'; }).join('')
      + D.gs.map(function (g) { var on = (g.worldIds || []).indexOf(id) >= 0; return '<button class="ws-chip grp' + (on ? ' on' : '') + '" data-u="g:' + esc(g.id) + '">群 · ' + esc(g.name || '群聊') + '</button>'; }).join('');
    var m = sheet('<div class="ws-bk-hd">' + scaled(b, .5) + '<div><b>' + esc(b.name) + '</b><small>' + b.n + ' 条词条 · ' + esc(shelfName(M, sid)) + '</small><small>' + (b.users.length ? b.users.length + ' 人在用' : '还没有人用') + '</small></div></div>'
      + '<div class="ws-tiles">' + tile('edit', I.book, '打开编辑') + tile('ren', I.rename, '重命名') + tile('cover', I.cover, '封面') + tile('copy', I.copy, '复制一本')
      + tile('pin', I.star, b.p ? '取消置顶' : '置顶') + tile('exp', I.exp, '导出') + tile('del', I.trash, '删除', false, true) + '</div>'
      + '<div class="ws-sec">放在哪个书架</div><div class="ws-chips2">' + shelves + '</div>'
      + '<div class="ws-sec">谁在用这本书 <small>点一下就绑定 / 解除</small></div><div class="ws-chips2">' + (users || '<span class="ws-tip">还没有角色</span>') + '</div>');
    m.addEventListener('click', async function (e) {
      var t = e.target, el;
      if ((el = t.closest('[data-a]'))) {
        if (el.disabled) return; var k = el.getAttribute('data-a');
        if (k === 'edit') { closeSheet(); openWorldEdit(id); }
        else if (k === 'ren') { var v = await uiPrompt('世界书改名', b.name); if (v == null) return; v = String(v).trim().slice(0, 20); if (!v) return; var ws = getWorlds(); ws.forEach(function (w) { if (w.id === id) w.name = v; }); saveWorlds(ws); bookSheet(id); drawBody(); }
        else if (k === 'cover') { coverSheet(id); }
        else if (k === 'copy') { copyBook(id); closeSheet(); uiAlert('已复制一本', 1200); }
        else if (k === 'pin') { var M2 = meta(), x = bm(M2, id); if (b.p) delete x.p; else x.p = true; saveMeta(M2); keepScroll(function () { bookSheet(id); }); drawBody(); }
        else if (k === 'exp') { exportBooks([id]); }
        else if (k === 'del') { if (await delBooks([id])) { closeSheet(); drawBody(); } }
        return;
      }
      if ((el = t.closest('[data-mv]'))) {
        var to = el.getAttribute('data-mv');
        var go = function (gid) { var M4 = meta(), y = bm(M4, id); if (gid === '_') delete y.g; else y.g = gid; saveMeta(M4); keepScroll(function () { bookSheet(id); }); drawBody(); };
        if (to === '__new') { await newShelf(go); } else go(to);
        return;
      }
      if ((el = t.closest('[data-u]'))) { toggleUse(id, el.getAttribute('data-u')); keepScroll(function () { bookSheet(id); }); drawBody(); }
    });
  }
  function toggleUse(bid, key) {
    var kind = key.slice(0, 1), uid = key.slice(2), flip = function (o) { var a = Array.isArray(o.worldIds) ? o.worldIds.slice() : [], i = a.indexOf(bid); if (i >= 0) a.splice(i, 1); else a.push(bid); o.worldIds = a; };
    if (kind === 'c') { var cs = getChars(); cs.forEach(function (c) { if (c.id === uid) flip(c); }); saveChars(cs); }
    else { var gs = getGroups(); gs.forEach(function (g) { if (g.id === uid) flip(g); }); saveGroups(gs); }
  }

  /* ---------- 封面编辑 ---------- */
  function pickCover(file, cb) {
    var go = function (u) {
      var im = new Image();
      im.onload = function () {
        try {
          var W = 420, H = 560, c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
          g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
          var r = Math.max(W / im.width, H / im.height), w = im.width * r, h = im.height * r; g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
          cb(c.toDataURL('image/jpeg', 0.86));
        } catch (e) { cb(null); }
      };
      im.onerror = function () { cb(null); }; im.src = u;
    };
    if (typeof readImageCompressed === 'function') readImageCompressed(file, go, 900);
    else { var r = new FileReader(); r.onload = function (e) { go(e.target.result); }; r.readAsDataURL(file); }
  }
  function coverSheet(id) {
    var cur = function () { return model().books.filter(function (x) { return x.id === id; })[0]; };
    var b = cur(); if (!b) { closeSheet(); return; }
    var hasImg = function () { return !!store.getItem(CV + id); };
    var swHtml = function (x) {
      var custom = typeof x.c === 'string';
      return PAL.map(function (p, i) { var on = !custom && (x.c === i || (x.c == null && POOL[hashOf(String(id)) % POOL.length] === i)); return '<button class="ws-swatch' + (on ? ' on' : '') + '" data-pal="' + i + '" style="--c1:' + p.a + ';--c2:' + p.b + '" aria-label="' + p.n + '"><span>' + p.n + '</span></button>'; }).join('')
        + '<label class="ws-swatch own' + (custom ? ' on' : '') + '"><input type="color" id="wsCol" value="' + (custom ? x.c : '#f4a6bd') + '"><span>自定义</span></label>';
    };
    var m = sheet('<div class="ws-sh-hd center"><b>封面</b><small>换配色、换文字，或者用自己的图片</small></div>'
      + '<div class="ws-prevwrap" id="wsPrev">' + scaled(b, 1.35) + '</div>'
      + '<div class="ws-sec">封面文字 <small>花体英文，留空就不显示</small></div>'
      + '<div class="ws-inrow"><input id="wsCt" class="ws-input" maxlength="24" autocomplete="off" placeholder="' + esc(defText(b)) + '" value="' + esc(b.t != null ? b.t : '') + '"><button class="ws-mini" data-cv="deftext">恢复默认</button></div>'
      + '<div class="ws-sec">配色</div><div class="ws-swatches" id="wsSw">' + swHtml(b) + '</div>'
      + '<div class="ws-sec">封面图片 <small>会自动裁成 3:4，只存在你的手机里</small></div>'
      + '<div class="ws-inrow"><button class="ws-mini wide" data-cv="pick">' + I.cover + '<span>选一张图片</span></button><button class="ws-mini wide" data-cv="rm" id="wsRm"' + (hasImg() ? '' : ' disabled') + '>移除图片</button></div>'
      + '<button class="ws-done" data-cv="done">完成</button>');
    var refresh = function () { var x = cur(); if (!x) return; $('wsPrev').innerHTML = scaled(x, 1.35); $('wsSw').innerHTML = swHtml(x); $('wsRm').disabled = !hasImg(); drawBody(); };
    var setM = function (fn) { var M = meta(), y = bm(M, id); fn(y); saveMeta(M); refresh(); };
    m.addEventListener('input', function (e) {
      if (e.target.id === 'wsCt') { var v = e.target.value; setM(function (y) { y.t = v; }); }
      else if (e.target.id === 'wsCol') { var c = e.target.value; setM(function (y) { y.c = c; }); }
    });
    m.addEventListener('click', function (e) {
      var el;
      if ((el = e.target.closest('[data-pal]'))) { var i = +el.getAttribute('data-pal'); setM(function (y) { y.c = i; }); return; }
      if (!(el = e.target.closest('[data-cv]'))) return; var k = el.getAttribute('data-cv');
      if (k === 'done') { bookSheet(id); }
      else if (k === 'deftext') { $('wsCt').value = ''; setM(function (y) { delete y.t; }); }
      else if (k === 'rm') { store.removeItem(CV + id); refresh(); }
      else if (k === 'pick') {
        var f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.style.display = 'none'; m.appendChild(f);
        f.onchange = function () {
          var file = f.files && f.files[0]; f.remove(); if (!file) return;
          pickCover(file, function (u) { if (!u) { uiAlert('这张图读不出来，换一张试试'); return; } try { store.setItem(CV + id, u); } catch (er) { uiAlert('保存失败：存储空间不足'); return; } refresh(); });
        };
        f.click();
      }
    });
  }

  /* ---------- 书本操作 ---------- */
  function copyBook(id) {
    var ws = getWorlds(), i = -1; ws.forEach(function (w, k) { if (w.id === id) i = k; }); if (i < 0) return;
    var w = ws[i], c = { id: 'world_' + Date.now() + Math.floor(Math.random() * 900 + 100), name: (w.name + ' 副本').slice(0, 20), data: JSON.parse(JSON.stringify(w.data || {})) };
    ws.splice(i + 1, 0, c); saveWorlds(ws);
    var M = meta(), x = M.books[id]; if (x) { M.books[c.id] = {}; ['g', 'c', 't'].forEach(function (k) { if (x[k] != null) M.books[c.id][k] = x[k]; }); saveMeta(M); }
    var im = store.getItem(CV + id); if (im) store.setItem(CV + c.id, im);
    drawBody();
  }
  function exportBooks(ids) {
    var ws = getWorlds().filter(function (w) { return ids.indexOf(w.id) >= 0; }); if (!ws.length) return;
    var arr = ws.map(function (w) { return { format: 'xsj-world', version: 1, name: w.name, data: w.data || {} }; });
    var blob = new Blob([JSON.stringify(arr.length === 1 ? arr[0] : arr, null, 2)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = arr.length === 1 ? '世界书_' + ws[0].name + '.json' : '世界书_' + arr.length + '本.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  async function delBooks(ids) {
    var ws = getWorlds(), del = ws.filter(function (w) { return ids.indexOf(w.id) >= 0; }); if (!del.length) return false;
    var msg = del.length === 1 ? '确定删除世界书「' + del[0].name + '」吗？使用它的角色会解除绑定。（可以在「最近删除」里找回）' : '确定删除选中的 ' + del.length + ' 本世界书吗？使用它们的角色会解除绑定。（可以在「最近删除」里找回）';
    if (!(await uiConfirm(msg))) return false;
    var M = meta(), chars = getChars(), gs = getGroups(), tr = trashGet();
    del.forEach(function (w) {
      tr.unshift({ t: Date.now(), w: w, m: M.books[w.id] || null, cv: store.getItem(CV + w.id) || null,
        cu: chars.filter(function (c) { return worldIdsOfChar(c).indexOf(w.id) >= 0; }).map(function (c) { return c.id; }),
        gu: gs.filter(function (g) { return (g.worldIds || []).indexOf(w.id) >= 0; }).map(function (g) { return g.id; }) });
    });
    trashSave(tr);
    saveWorlds(ws.filter(function (w) { return ids.indexOf(w.id) < 0; }));
    chars.forEach(function (c) { if (Array.isArray(c.worldIds)) c.worldIds = c.worldIds.filter(function (x) { return ids.indexOf(x) < 0; }); }); saveChars(chars);
    gs.forEach(function (g) { if (Array.isArray(g.worldIds)) g.worldIds = g.worldIds.filter(function (x) { return ids.indexOf(x) < 0; }); }); saveGroups(gs);
    ids.forEach(function (id) { delete M.books[id]; delete ST.sel[id]; try { store.removeItem(CV + id); } catch (e) { } }); saveMeta(M);
    return true;
  }

  /* ---------- 最近删除 ---------- */
  function trashGet() { try { var a = JSON.parse(store.getItem(TRASH) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function trashSave(a) { a = a.slice(0, 8); for (; ;) { try { store.setItem(TRASH, JSON.stringify(a)); return; } catch (e) { if (a.length <= 1) return; a.pop(); } } }
  function trashSheet() {
    var tr = trashGet();
    var rows = tr.length ? tr.map(function (x, i) {
      var d = new Date(x.t), ts = (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2), n = (x.w.data && x.w.data.entries || []).length;
      return '<div class="ws-trow"><div><b>' + esc(x.w.name || '未命名') + '</b><small>' + n + ' 条词条 · ' + ts + ' 删除</small></div><button class="ws-mini" data-r="' + i + '">恢复</button><button class="ws-mini danger" data-x="' + i + '">彻底删除</button></div>';
    }).join('') : '<div class="ws-empty small"><div class="ws-kao">(´-ω-`)</div><p>还没有删除过世界书</p></div>';
    var m = sheet('<div class="ws-sh-hd"><b>最近删除</b><small>最多保留 8 本，可以连角色绑定、封面一起恢复</small></div>' + rows);
    m.addEventListener('click', async function (e) {
      var r = e.target.closest('[data-r]'), x = e.target.closest('[data-x]'), t = trashGet();
      if (r) {
        var idx = +r.getAttribute('data-r'), it = t[idx]; if (!it) return;
        var ws = getWorlds(), w = it.w; if (ws.some(function (q) { return q.id === w.id; })) w = Object.assign({}, w, { id: 'world_' + Date.now() + Math.floor(Math.random() * 900 + 100) });
        ws.push(w); saveWorlds(ws);
        var M = meta(); if (it.m) { var y = Object.assign({}, it.m); if (y.g && !M.groups.some(function (g) { return g.id === y.g; })) delete y.g; M.books[w.id] = y; saveMeta(M); }
        if (it.cv) store.setItem(CV + w.id, it.cv);
        var cs = getChars(); cs.forEach(function (c) { if ((it.cu || []).indexOf(c.id) >= 0) c.worldIds = (Array.isArray(c.worldIds) ? c.worldIds : []).concat([w.id]); }); saveChars(cs);
        var gs = getGroups(); gs.forEach(function (g) { if ((it.gu || []).indexOf(g.id) >= 0) g.worldIds = (g.worldIds || []).concat([w.id]); }); saveGroups(gs);
        t.splice(idx, 1); trashSave(t); closeSheet(); drawBody(); uiAlert('已恢复「' + w.name + '」', 1400);
      } else if (x) {
        if (!(await uiConfirm('彻底删除后就找不回来了，确定吗？'))) return;
        t.splice(+x.getAttribute('data-x'), 1); trashSave(t); closeSheet(); drawBody(); if (t.length) trashSheet();
      }
    });
  }

  /* ---------- 整理模式 ---------- */
  async function barAct(k) {
    var ids = selIds(), D;
    if (k === 'all') { D = model(); D.books.forEach(function (b) { if (match(b, ST.q.toLowerCase()) >= 0) ST.sel[b.id] = true; }); drawBody(); return; }
    if (k === 'none') { ST.sel = {}; drawBody(); return; }
    if (!ids.length) { uiAlert('先点选几本书', 1200); return; }
    if (k === 'del') { if (await delBooks(ids)) { ST.sel = {}; drawBody(); } return; }
    if (k === 'exp') { exportBooks(ids); return; }
    if (k === 'pin') {
      D = model(); var allPinned = ids.every(function (id) { return (D.M.books[id] || {}).p; });
      ids.forEach(function (id) { var y = bm(D.M, id); if (allPinned) delete y.p; else y.p = true; }); saveMeta(D.M); drawBody(); return;
    }
    if (k === 'move') {
      D = model(); var M = D.M;
      var m = sheet('<div class="ws-sh-hd"><b>移到哪个书架</b><small>已选 ' + ids.length + ' 本</small></div><div class="ws-chips2">'
        + '<button class="ws-chip" data-mv="_">' + shelfName(M, '_') + '</button>' + M.groups.map(function (g) { return '<button class="ws-chip" data-mv="' + esc(g.id) + '">' + esc(g.name) + '</button>'; }).join('')
        + '<button class="ws-chip add" data-mv="__new">' + I.plus + '<span>新书架</span></button></div>');
      m.addEventListener('click', async function (e) {
        var el = e.target.closest('[data-mv]'); if (!el) return; var to = el.getAttribute('data-mv');
        var go = function (gid) { var M2 = meta(); ids.forEach(function (id) { var y = bm(M2, id); if (gid === '_') delete y.g; else y.g = gid; }); saveMeta(M2); closeSheet(); ST.sel = {}; drawBody(); };
        if (to === '__new') { closeSheet(); await newShelf(go); } else go(to);
      });
      return;
    }
    if (k === 'left' || k === 'right') moveSel(ids, k === 'left' ? -1 : 1);
  }
  function moveSel(ids, dir) {
    var M = meta();
    if (M.sort !== 'custom') { M.sort = 'custom'; saveMeta(M); drawFrameState(); uiAlert('已切到「自定义顺序」，才能手动排', 1500); }
    var ws = getWorlds(), by = {}, order = {}, D = model(), sel = {}, idxByShelf = {};
    D.books.forEach(function (b) { var s = shelfOf(b, M); (order[s] = order[s] || []).push(b); (idxByShelf[s] = idxByShelf[s] || []).push(b.i); });
    ws.forEach(function (w) { by[w.id] = w; }); ids.forEach(function (i) { sel[i] = 1; });
    Object.keys(order).forEach(function (s) {
      var L = sorted(order[s], 'custom').map(function (b) { return b.id; }), n = L.length, t;
      if (!L.some(function (id) { return sel[id]; })) return;
      if (dir < 0) { for (var a = 1; a < n; a++) if (sel[L[a]] && !sel[L[a - 1]]) { t = L[a]; L[a] = L[a - 1]; L[a - 1] = t; } }
      else { for (var z = n - 2; z >= 0; z--) if (sel[L[z]] && !sel[L[z + 1]]) { t = L[z]; L[z] = L[z + 1]; L[z + 1] = t; } }
      var idxs = idxByShelf[s].slice().sort(function (p, q) { return p - q; });
      L.forEach(function (id, j) { ws[idxs[j]] = by[id]; });
    });
    saveWorlds(ws); drawBody();
  }

  /* ---------- 接管原来的列表渲染 ---------- */
  function install() {
    if (typeof window.renderWBList !== 'function' || !$('wbList') || typeof window.getWorlds !== 'function') return false;
    window.renderWBList = function () { if (!buildFrame()) return; drawFrameState(); drawBody(); };
    if (!$('wbListPane').classList.contains('hidden') && !$('worldbookApp').classList.contains('hidden')) window.renderWBList();
    return true;
  }
  var tries = 0; (function wait() { if (install()) return; if (++tries < 60) setTimeout(wait, 400); })();
})();
