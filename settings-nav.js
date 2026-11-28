/* 设置页整理：把几十个零散的设置块，按「接口 / 聊天 / 照片 / 外观 / 通用」分板块，做成可折叠卡片，并加上搜索。
   只做"搬家"：所有原有控件、id、事件都原样保留，其它脚本照常按 id 找到它们。 */
(function () {
  'use strict';
  var app = document.getElementById('settingsApp');
  var sa = app && app.querySelector('.scroll-area');
  if (!sa || sa.__sx) return;
  sa.__sx = 1;

  var I = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; };
  var CATS = [
    { id: 'api', name: '接口', c: '#7f9fc4', icon: I('<path d="M9 4v4M15 4v4M7 8h10v3a5 5 0 0 1-10 0V8zM12 16v4"/>') },
    { id: 'chat', name: '聊天', c: '#d58fa0', icon: I('<path d="M5 7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-5l-4 3.5V16H8a3 3 0 0 1-3-3V7z"/>') },
    { id: 'photo', name: '照片', c: '#86b096', icon: I('<rect x="4" y="5" width="16" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M5 17l4.500-4.500 3 3 2-2L19 17"/>') },
    { id: 'look', name: '外观', c: '#a493c9', icon: I('<path d="M12 4a8 8 0 1 0 0 16c1.200 0 1.800-.8 1.800-1.700 0-1.200-1-1.500-1-2.500 0-.9.7-1.600 1.700-1.600H16a4 4 0 0 0 4-4C20 6.700 16.400 4 12 4z"/><circle cx="8" cy="11" r="1"/><circle cx="12" cy="8" r="1"/><circle cx="16" cy="10" r="1"/>') },
    { id: 'general', name: '通用', c: '#c9a063', icon: I('<path d="M5 8h9M18 8h1M5 16h1M10 16h9"/><circle cx="16" cy="8" r="2"/><circle cx="8" cy="16" r="2"/>') }
  ];
  var CAT = {}; CATS.forEach(function (c, i) { c.i = i; CAT[c.id] = c; });

  // 先按「里面有哪个控件」认（换成英文界面也不会认错），认不出再按标题文字认
  var RULES = [
    { has: '#inputApiUrl', cat: 'api', o: 1, t: 'API 连接', s: '地址 · Key · 模型' },
    { has: '#apiPresetList,#apiPresetSave', cat: 'api', o: 2, t: '接口预设', s: '存起来，一键切换' },
    { has: '#xfOn', cat: 'api', o: 3, t: '快捷切换悬浮窗', s: '随时切换接口预设' },
    { has: '#chatPresetSel', cat: 'chat', o: 1, t: '聊天行为', s: '回复方式 · 速度 · 随机度' },
    { has: '#trPanel', cat: 'chat', o: 2, t: '聊天翻译', s: '把对话译成你想要的语言' },
    { has: '#proactiveToggle', cat: 'chat', o: 3, t: '主动消息', s: '让 TA 主动来找你' },
    { has: '#ttsPanel', cat: 'chat', o: 4, t: '语音', s: '让 TA 开口说话' },
    { has: '#imgGenMode', cat: 'photo', o: 1, t: 'TA 发照片', s: '呈现方式 · 主动发送' },
    { has: '#imgGenSuf', cat: 'photo', o: 2, t: '照片提示词', s: '固定画风 · 排除内容' },
    { has: '#xl42Box', cat: 'photo', o: 3, t: '动态配图 · 链接解读', s: '朋友圈 / 广场帖配图' },
    { has: '#sbToggle', cat: 'look', o: 1, t: '屏幕与桌面', s: '状态栏 · 顶栏 · 屏幕适配' },
    { has: '#nightModeSel', cat: 'look', o: 1.5, t: '夜间模式', s: '自动变暗 · 定时 · 跟随系统' },
    { has: '#csBox', cat: 'look', o: 2, t: '卡片美化', s: '转账 / 红包 / 位置 / 语音条' },
    { has: '#lcSet', cat: 'look', o: 3, t: '加载动画', s: '打开小手机时的第一眼' },
    { has: '#stoSet', cat: 'general', o: 1.5, t: '储存空间', s: '已用 / 剩余 · 哪些数据最占地方' },
    { has: '#fbSet', cat: 'general', o: 4, t: '反馈 · 提 Bug', s: '遇到问题 / 想要的功能，告诉作者' },
    { has: '#bkSet', cat: 'general', o: 1, t: '语言 · 数据备份', s: '界面语言 · 导出与还原' },
    { has: '[onclick*="openWorldbook"],[onclick*="openHomeEdit"]', cat: 'general', o: 2, t: '主屏幕 · 世界书', s: '小组件 · 图标 · 世界设定' },
    { re: /API/i, cat: 'api', o: 1 }, { re: /预设/, cat: 'api', o: 2 }, { re: /悬浮/, cat: 'api', o: 3 },
    { re: /聊天|消息|翻译|语音/, cat: 'chat', o: 5 }, { re: /照片|配图|图片/, cat: 'photo', o: 4 },
    { re: /屏幕|桌面|卡片|开屏|加载动画|主题|字体|外观/, cat: 'look', o: 5 }, { re: /语言|备份|世界书/, cat: 'general', o: 3 }
  ];

  var root = document.createElement('div'); root.className = 'sx-root sx-skip';
  var top = document.createElement('div'); top.className = 'sx-top';
  top.innerHTML = '<label class="sx-search">' + I('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/>') + '<input type="search" placeholder="搜索设置，比如：Key、翻译、备份" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div class="sx-chips"></div>';
  var list = document.createElement('div'); list.className = 'sx-list';
  var empty = document.createElement('div'); empty.className = 'sx-empty'; empty.textContent = '没有找到相关设置，换个词试试～';
  var foot = document.createElement('div'); foot.className = 'sx-foot sx-skip';
  root.appendChild(top); root.appendChild(list); root.appendChild(empty);
  var chips = top.querySelector('.sx-chips'), input = top.querySelector('input');

  CATS.forEach(function (c) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'sx-chip'; b.dataset.cat = c.id;
    b.style.setProperty('--c', c.c); b.innerHTML = c.icon + '<span>' + c.name + '</span>';
    b.onclick = function () { input.value = ''; search(''); showCat(c.id, true); };
    chips.appendChild(b);
  });

  var cards = [], current = 'api', seq = 0, nested = {}, owner = {};   // nested：嵌在独立面板里的小面板（如语言面板）→ 它所属面板的 id   // owner：独立面板的 id → 它自己的卡片（有的脚本每次打开设置都会删掉面板再重建，所以按 id 认）

  function isWrapper(el) { return el.tagName === 'DIV' && !el.className && el.querySelector && !!el.querySelector('.section-title'); }
  function has(unit, sel) {
    return unit.nodes.some(function (n) { return n.matches && (n.matches(sel) || n.querySelector(sel)); });
  }
  function classify(unit) {
    var title = unit.titleEl ? unit.titleEl.textContent.trim() : '';
    for (var i = 0; i < RULES.length; i++) {
      var r = RULES[i];
      if ((r.has && has(unit, r.has)) || (r.re && r.re.test(title))) return r;
    }
    return null;
  }
  function toUnits(nodes) {
    var units = [], cur = null;
    nodes.forEach(function (el) {
      if (el.nodeType !== 1 || el.classList.contains('sx-skip')) return;
      if (isWrapper(el)) { cur = null; units.push({ nodes: [el], titleEl: el.querySelector('.section-title') }); return; }
      if (el.classList.contains('section-title')) { cur = { nodes: [el], titleEl: el }; units.push(cur); return; }
      if (!cur) { cur = { nodes: [el], titleEl: null, orphan: true }; units.push(cur); } else cur.nodes.push(el);
    });
    return units;
  }

  function makeCard(unit, rule, fallbackCat) {
    var cat = CAT[(rule && rule.cat) || fallbackCat] || CAT.general;
    var card = document.createElement('section'); card.className = 'sx-card'; card.style.setProperty('--c', cat.c);
    card.dataset.cat = cat.id; card.dataset.o = String((rule && rule.o) || 9) + '.' + String(100 + (++seq)).slice(1);
    var head = document.createElement('button'); head.type = 'button'; head.className = 'sx-head'; head.setAttribute('aria-expanded', 'false');
    head.innerHTML = '<span class="sx-ic">' + cat.icon + '</span><span class="sx-tx"><b class="sx-t"></b><small class="sx-s"></small></span><span class="sx-chev"></span>';
    var body = document.createElement('div'); body.className = 'sx-body';
    var inner = document.createElement('div'); inner.className = 'sx-in'; body.appendChild(inner);
    card.appendChild(head); card.appendChild(body);
    unit.nodes.forEach(function (n) {
      if (n.id === 'appVersion') { foot.appendChild(n); return; }   // 版本号挪到最底下
      inner.appendChild(n);
    });
    // 标题：优先用我们起的短标题；界面语言改了（原标题被翻译）就跟着原标题走
    var tEl = head.querySelector('.sx-t'), sEl = head.querySelector('.sx-s'), src = unit.titleEl, src0 = src ? src.textContent.trim() : '';
    if (src) src.classList.add('sx-src-title');
    function sync() {
      var t = src ? src.textContent.trim() : '';
      var mapped = rule && rule.t && (!t || t === src0);
      tEl.textContent = mapped ? rule.t : (t || (rule && rule.t) || '更多设置');
      sEl.textContent = mapped ? (rule.s || '') : '';
    }
    sync();
    if (src && window.MutationObserver) new MutationObserver(sync).observe(src, { childList: true, characterData: true, subtree: true });
    head.onclick = function () { setOpen(card, !card.classList.contains('open')); };
    return card;
  }
  function setOpen(card, on) {
    card.classList.toggle('open', on);
    card.querySelector('.sx-head').setAttribute('aria-expanded', on ? 'true' : 'false');
  }

  function absorb(nodes) {
    var units = toUnits(nodes), last = null, lastLoose = null, lastCat = (cards.length && cards[cards.length - 1].dataset.cat) || 'general', added = [];
    units.forEach(function (u) {
      if (u.orphan && cards.length) {   // 没有标题的零散节点：并进它前面那张普通卡片（不并进翻译/语音这类独立面板）
        var host = lastLoose || last || cards[cards.length - 1];
        u.nodes.forEach(function (n) { if (n.id === 'appVersion') foot.appendChild(n); else host.querySelector('.sx-in').appendChild(n); });
        return;
      }
      var w = u.nodes.length === 1 && isWrapper(u.nodes[0]) ? u.nodes[0] : null;
      if (w && w.id && owner[w.id]) { hideSrc(w); owner[w.id].querySelector('.sx-in').appendChild(w); return; }
      var rule = classify(u), card = makeCard(u, rule, lastCat);
      if (w && w.id) { owner[w.id] = card; Array.prototype.forEach.call(w.querySelectorAll('div[id]'), function (n) { if (!n.className && isWrapper(n)) nested[n.id] = w.id; }); }
      lastCat = card.dataset.cat; last = card; if (!u.nodes[0].id || u.nodes[0].classList.contains('section-title')) lastLoose = card; cards.push(card); added.push(card);
    });
    if (!added.length) return;
    cards.sort(function (a, b) {
      var ca = CAT[a.dataset.cat].i, cb = CAT[b.dataset.cat].i; if (ca !== cb) return ca - cb;
      return parseFloat(a.dataset.o) - parseFloat(b.dataset.o);
    });
    cards.forEach(function (c) { list.appendChild(c); });
    showCat(current, false);
  }

  function showCat(id, scrollTop) {
    current = id;
    Array.prototype.forEach.call(chips.children, function (b) { b.classList.toggle('on', b.dataset.cat === id); });
    var mine = cards.filter(function (c) { return c.dataset.cat === id; });
    cards.forEach(function (c) { c.hidden = c.dataset.cat !== id; });
    if (mine.length && !mine.some(function (c) { return c.classList.contains('open'); })) setOpen(mine[0], true);
    if (scrollTop) sa.scrollTo({ top: 0, behavior: 'smooth' });
    var on = chips.querySelector('.on'); if (on && chips.scrollTo) chips.scrollTo({ left: on.offsetLeft - (chips.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  }

  function search(q) {
    q = (q || '').trim().toLowerCase();
    root.classList.toggle('sx-searching', !!q); chips.classList.toggle('dim', !!q);
    if (!q) { cards.forEach(function (c) { c.classList.remove('sx-q'); }); showCat(current, false); root.classList.remove('sx-none'); return; }
    var n = 0;
    cards.forEach(function (c) {
      var hay = (c.textContent + ' ' + Array.prototype.map.call(c.querySelectorAll('[placeholder]'), function (e) { return e.getAttribute('placeholder'); }).join(' ')).toLowerCase();
      var ok = hay.indexOf(q) >= 0; c.hidden = !ok; c.classList.toggle('sx-q', ok); if (ok) n++;
    });
    root.classList.toggle('sx-none', n === 0);
  }
  var st = null; input.addEventListener('input', function () { clearTimeout(st); st = setTimeout(function () { search(input.value); }, 120); });

  // 开始整理：把现有的所有节点一次性收进卡片
  var existing = Array.prototype.slice.call(sa.children);
  sa.classList.add('sx-on');
  sa.insertBefore(root, sa.firstChild);
  absorb(existing.filter(function (n) { return n !== root; }));
  sa.appendChild(foot);

  // 其它脚本之后再往设置页里加的新块自动收进来；被它们搬走的独立面板搬回自己的卡片；空卡片清掉
  function hideSrc(w) { var t = w.querySelector('.section-title'); if (t) t.classList.add('sx-src-title'); }
  function reconcile() {
    Array.prototype.forEach.call(sa.querySelectorAll('div[id]'), function (w) {
      if (nested[w.id] && !w.className) {   // 被别的脚本插到了别处的小面板：放回它所属面板的最前面
        var host = document.getElementById(nested[w.id]);
        if (host && w.parentNode !== host && !w.contains(host)) { hideSrc(w); host.insertBefore(w, host.firstChild); }
        return;
      }
      var card = owner[w.id]; if (!card || w.className || !isWrapper(w)) return;
      var inner = card.querySelector('.sx-in'); hideSrc(w);
      if (w.parentNode !== inner) inner.appendChild(w);
    });
    var fresh = Array.prototype.filter.call(sa.children, function (n) { return n !== root && n !== foot; });
    if (fresh.length) { absorb(fresh); sa.appendChild(foot); }
    cards = cards.filter(function (c) {
      if (c.querySelector('.sx-in').children.length) return true;
      if (c.parentNode) c.parentNode.removeChild(c);
      return false;
    });
    showCat(current, false);
  }
  if (window.MutationObserver) {
    var pend = null;
    new MutationObserver(function () { clearTimeout(pend); pend = setTimeout(reconcile, 80); }).observe(sa, { childList: true, subtree: true });
  }
  window.settingsNav = { show: showCat, search: search };
})();
