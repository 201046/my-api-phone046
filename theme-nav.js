/* theme-nav.js —— 主题 app 整理（v47）
 * 1) 把原来散乱的块按「大标题 → 子选项」分成 6 个可折叠板块（手风琴：一次只开一个）
 * 2) 顶部预览改成「镜像真实聊天」：同样的 DOM、同样的风格 / 头像显示方式 / 背景 / 字体，
 *    并且把聊天页的 #chatRoomApp 样式规则实时复制给预览，所以预览和聊天里一定一样
 * 3) 把设置 app 里纯外观的三块（屏幕与桌面 / 卡片美化 / 加载动画）搬进来，设置里只留接口 / 聊天 / 照片 / 通用
 * 只做「搬家」：所有原有控件、id、事件都原样保留，其它脚本照常按 id 找到它们。 */
(function () {
  'use strict';
  var app = document.getElementById('themeApp');
  var sa = app && app.querySelector('.scroll-area');
  if (!sa || sa.__tn) return;
  sa.__tn = 1;

  var $ = function (id) { return document.getElementById(id); };
  var I = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; };
  var safe = function (f, d) { try { return f(); } catch (e) { return d; } };

  /* ---------------- 板块定义 ---------------- */
  var SECS = [
    { k: 'style', t: '整体风格与主题色', s: '一键换肤 · 单色主题色 · 我的主题', c: '#d58fa0',
      i: I('<path d="M12 4l1.9 4.9 5.1 1.6-5.1 1.7L12 17.5l-1.9-5.3L5 10.5l5.1-1.6z"/><path d="M18.500 16.500v3M17 18h3"/>') },
    { k: 'paper', t: '壁纸与锁屏', s: '桌面壁纸 · 锁屏文字 · 锁屏组件', c: '#7f9fc4',
      i: I('<rect x="5" y="3.500" width="14" height="17" rx="3"/><path d="M9 7.500h6M12 16.500h.01"/>') },
    { k: 'chat', t: '聊天外观', s: '风格 · 气泡 · 头像 · 背景 · 卡片', c: '#86b096',
      i: I('<path d="M5 7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-5l-4 3.500V16H8a3 3 0 0 1-3-3V7z"/>') },
    { k: 'font', t: '字体与字距', s: '全局字体 · 导入字体 · 字间距 / 行高', c: '#a493c9',
      i: I('<path d="M5 18l5-13 5 13M7 13.500h6M17 8h3M18.500 8v10"/>') },
    { k: 'home', t: '桌面与屏幕', s: '图标圆角 · 状态栏 · 屏幕适配 · 加载动画', c: '#c9a063',
      i: I('<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>') },
    { k: 'adv', t: '高级：自定义 CSS 与主题工坊', s: '粘贴 / 导入别人分享的整套美化', c: '#8c8f99',
      i: I('<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.500 5l-3 14"/>') }
  ];
  var SEC = {}; SECS.forEach(function (s) { SEC[s.k] = s; });

  /* ---------------- 工具：找节点 ---------------- */
  function sibTitle(el) {            // 往前找紧挨着的 .section-title
    var p = el && el.previousElementSibling;
    return p && p.classList && p.classList.contains('section-title') ? p : null;
  }
  function titleByText(re) {
    var ps = sa.querySelectorAll('p.section-title'), r = null;
    Array.prototype.forEach.call(ps, function (p) { if (!r && re.test(p.textContent)) r = p; });
    return r;
  }
  /* ---------------- 构建骨架 ---------------- */
  var list = document.createElement('div'); list.className = 'tn-list';
  var cards = {}, bodies = {};
  SECS.forEach(function (s) {
    var card = document.createElement('section'); card.className = 'tn-card'; card.style.setProperty('--c', s.c); card.dataset.k = s.k;
    var head = document.createElement('button'); head.type = 'button'; head.className = 'tn-head'; head.setAttribute('aria-expanded', 'false');
    head.innerHTML = '<span class="tn-ic">' + s.i + '</span><span class="tn-tx"><b class="tn-t">' + s.t + '</b><small class="tn-s">' + s.s + '</small></span><span class="tn-chev"></span>';
    var body = document.createElement('div'); body.className = 'tn-body';
    var inner = document.createElement('div'); inner.className = 'tn-in'; body.appendChild(inner);
    card.appendChild(head); card.appendChild(body); list.appendChild(card);
    cards[s.k] = card; bodies[s.k] = inner;
    head.onclick = function () { toggle(s.k); };
  });
  function toggle(k, force) {
    var on = force === undefined ? !cards[k].classList.contains('open') : force;
    SECS.forEach(function (s) { setOpen(s.k, s.k === k ? on : false); });
    if (on) { pv.classList.toggle('min', k !== 'chat'); }
    if (on) { setTimeout(function () { var y = cards[k].offsetTop - pvH() - 6; sa.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); }, 60); if (k === 'chat') refreshPreview(); }
  }
  function setOpen(k, on) {
    cards[k].classList.toggle('open', on);
    cards[k].querySelector('.tn-head').setAttribute('aria-expanded', on ? 'true' : 'false');
  }
  function pvH() { var p = $('tnPv'); return p ? p.offsetHeight : 0; }

  /* 子选项：一个小标题 + 一组节点 */
  function sub(secKey, title, nodes, note) {
    var wrap = document.createElement('div'); wrap.className = 'tn-sub';
    if (title) { var h = document.createElement('div'); h.className = 'tn-sub-t'; h.textContent = title; wrap.appendChild(h); }
    nodes.forEach(function (n) { if (n) wrap.appendChild(n); });
    if (note) { var p = document.createElement('p'); p.className = 'hint-line'; p.textContent = note; wrap.appendChild(p); }
    bodies[secKey].appendChild(wrap);
    return wrap;
  }
  function hideTitle(p) { if (p) p.classList.add('tn-src-title'); return p; }
  /* 有些按钮是别的脚本晚一点才塞进来的：先占个位（没东西时整块隐藏），东西一到就收进来 */
  var LATE = {};
  function late(secKey, title, ids, note, cls) {
    var w = sub(secKey, title, [], note); w.hidden = true; ids.forEach(function (id) { LATE[id] = { w: w, cls: cls }; }); return w;
  }
  function fillLate() {
    Object.keys(LATE).forEach(function (id) {
      var e = $(id), L = LATE[id]; if (!e) return;
      if (e.parentNode !== L.w) { var note = L.w.querySelector('.hint-line'); L.w.insertBefore(e, note || null); }
      if (L.cls) e.className = L.cls;
      L.w.hidden = false;
    });
  }
  function btnRow(nodes) { var d = document.createElement('div'); d.className = 'tn-btns'; nodes.forEach(function (n) { if (n) d.appendChild(n); }); return d; }
  function mkBtn(id, text, fn) { var b = document.createElement('button'); b.type = 'button'; b.className = 'btn-secondary'; if (id) b.id = id; b.textContent = text; b.onclick = fn; return b; }

  /* ---------------- 取出原有节点 ---------------- */
  var N = {};
  N.myThemesBtn = $('myThemesBtn');
  N.bgBtn = Array.prototype.filter.call(sa.children, function (e) { return e.tagName === 'BUTTON' && /openChatBgModal/.test(e.getAttribute('onclick') || ''); })[0];
  N.studioBtn = $('bubbleStudioBtn');
  var pvTitle = titleByText(/气泡预览/), pvBox = sa.querySelector('.preview-chat');
  var tStyle = titleByText(/整体风格/), tColor = titleByText(/单色主题色/), tWall = titleByText(/桌面壁纸/), tLock = titleByText(/锁屏/),
      tGwp = titleByText(/全局壁纸/), tCss = titleByText(/自定义 CSS/), tBub = titleByText(/聊天气泡/), tAv = titleByText(/头像与图标/);

  /* ---------------- 预览（镜像真实聊天） ---------------- */
  var pv = document.createElement('div'); pv.id = 'tnPv'; pv.className = 'tn-pv';
  pv.innerHTML = '<div class="tn-pv-bar"><span class="tn-pv-t">预览</span><small class="tn-pv-m" id="tnPvMode"></small><button type="button" class="tn-pv-x" id="tnPvX" aria-label="收起预览"><i></i></button></div>';
  if (pvBox) { pvBox.id = 'tnRoom'; pv.appendChild(pvBox); } else { pvBox = document.createElement('div'); pvBox.className = 'preview-chat'; pvBox.id = 'tnRoom'; pv.appendChild(pvBox); }
  pvBox.classList.add('tn-room');
  hideTitle(pvTitle);
  pv.querySelector('#tnPvX').onclick = function () { pv.classList.toggle('min'); };
  pv.classList.add('min');

  function avHTML(mine) {
    return safe(function () {
      var h = mine ? (typeof myChatAvatarInner === 'function' ? myChatAvatarInner() : '') : (typeof DEFAV === 'function' ? DEFAV() : '');
      return h || (window.LI ? LI('user') : '');
    }, '');
  }
  function msgHTML(cls, txt, grp, av, time) {
    return '<div class="message ' + cls + ' ' + grp + '"><div class="av-col"><div class="avatar-small">' + av + '</div><div class="av-time">' + time + '<i class="avs">:14</i></div></div>'
      + '<div class="bubble-wrapper"><div class="bubble">' + txt + '</div><div class="bubble-time"><span class="bt-time">' + time + '</span>' + (cls === 'user-message' ? '<span class="read-status" data-r="1">已读</span>' : '') + '</div></div></div>';
  }
  function drawPreview() {
    var a = avHTML(false), m = avHTML(true);
    pvBox.innerHTML = msgHTML('ai-message', '这是对方的气泡', 'grp-first', a, '12:30')
      + msgHTML('ai-message', '连发两条，看头像怎么显示', 'grp-last', a, '12:30')
      + msgHTML('user-message', '这是我的气泡~', 'grp-first grp-last', m, '12:31');
  }
  var STY = { imsg: 'iMessage 原生', ios: '液态玻璃', classic: '经典气泡' }, AVM = { all: '每句都显示头像', first: '每组第一句显示头像', last: '每组最后一句显示头像', none: '不显示头像' };
  function syncPreviewClasses() {
    var sm = safe(chatStyleMode, 'imsg'), am = safe(chatAvMode, 'last');
    pvBox.classList.toggle('chat-ios', sm !== 'classic'); pvBox.classList.toggle('chat-imsg', sm === 'imsg');
    ['all', 'first', 'last', 'none'].forEach(function (k) { pvBox.classList.toggle('av-' + k, am === k); });
    // 聊天背景：和 applyChatBg 同一套算法（用「所有聊天」的背景）
    var v = safe(function () { return effBg(null); }, ''), dim = parseInt(safe(function () { return store.getItem('chatBgDim'); }, '0') || '0', 10) || 0, layers = [];
    if (v && dim > 0) layers.push('linear-gradient(rgba(0,0,0,' + (dim / 100) + '),rgba(0,0,0,' + (dim / 100) + '))');
    if (v) layers.push(safe(function () { return bgLayer(v); }, ''));
    pvBox.style.background = layers.length ? layers.join(',') : '';
    pvBox.classList.toggle('has-bg', !!v);
    var mEl = $('tnPvMode'); if (mEl) mEl.textContent = (STY[sm] || '') + ' · ' + (AVM[am] || '');
  }

  /* 把 #chatRoomApp 的样式规则复制一份给预览（#tnRoom），保持同样的优先级和先后顺序 */
  var cloneStyle = null;
  var KEEP = /\.(message|bubble|avatar|av-|ai-message|user-message|read-status|sender-name|time-sep|msg-card|card-)/;
  function splitSel(s) {
    var out = [], d = 0, cur = '', q = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (q) { cur += ch; if (ch === q && s[i - 1] !== '\\') q = ''; continue; }
      if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
      if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--;
      if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }
  function descendantAfterRoot(rest) {   // #chatRoomApp 后面还有没有后代 / 子代选择器（只是根节点自己的规则不复制）
    var d = 0;
    for (var i = 0; i < rest.length; i++) {
      var ch = rest[i];
      if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--;
      else if (d === 0 && (ch === ' ' || ch === '>' || ch === '+' || ch === '~')) return true;
    }
    return false;
  }
  function cloneRules(rules, depth) {
    var out = '';
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (r.type === 1) {                       // 普通样式规则
        if (!r.selectorText || r.selectorText.indexOf('#chatRoomApp') < 0) continue;
        var sels = [];
        splitSel(r.selectorText).forEach(function (sel) {
          var idx = sel.indexOf('#chatRoomApp'); if (idx < 0) return;
          var rest = sel.slice(idx + 12);
          if (!descendantAfterRoot(rest) || !KEEP.test(rest)) return;
          sels.push(sel.replace(/#chatRoomApp/g, '#tnRoom'));
        });
        if (sels.length) out += sels.join(',') + '{' + r.style.cssText + '}\n';
      } else if ((r.type === 4 || r.type === 12) && depth < 3) {   // @media / @supports
        var inner = cloneRules(r.cssRules, depth + 1);
        if (inner) out += '@' + (r.type === 4 ? 'media ' + r.media.mediaText : 'supports ' + r.conditionText) + '{' + inner + '}\n';
      }
    }
    return out;
  }
  function rebuildClone() {
    var css = '';
    Array.prototype.forEach.call(document.styleSheets, function (sh) {
      if (sh.ownerNode && sh.ownerNode.id === 'tnRoomCss') return;
      var rules; try { rules = sh.cssRules; } catch (e) { return; }
      if (rules) css += cloneRules(rules, 0);
    });
    if (!cloneStyle) { cloneStyle = document.createElement('style'); cloneStyle.id = 'tnRoomCss'; }
    var custom = $('customCssStyle');
    if (custom && custom.parentNode) custom.parentNode.insertBefore(cloneStyle, custom); else document.head.appendChild(cloneStyle);
    if (cloneStyle.textContent !== css) cloneStyle.textContent = css;
  }
  var rtm = null;
  function refreshPreview(full) {
    clearTimeout(rtm);
    rtm = setTimeout(function () { try { if (full) rebuildClone(); syncPreviewClasses(); } catch (e) { } }, 30);
  }

  /* ---------------- ① 整体风格与主题色 ---------------- */
  (function () {
    hideTitle(tStyle); hideTitle(tColor);
    var styGrid = $('styGrid'), pal = sa.querySelector('.theme-palette'), custom = sa.querySelector('.custom-color-row');
    sub('style', '整体风格（桌面和所有页面一起换）', [styGrid]);
    sub('style', '单色主题色（浅色底 + 一种强调色）', [pal, custom]);
    var myW = late('style', '我的主题', ['myThemesBtn'], '把现在的整套装扮（风格 / 壁纸 / 气泡 / 字体 / CSS）存起来，以后一键切换。', 'btn-secondary');
    if (myW && bodies.style.firstChild !== myW) bodies.style.insertBefore(myW, bodies.style.firstChild);
  })();

  /* ---------------- ② 壁纸与锁屏 ---------------- */
  (function () {
    hideTitle(tWall); hideTitle(tLock); hideTitle(tGwp);
    sub('paper', '桌面壁纸', [$('wallpaperOptions'), $('uiWallpaperInput'), $('uiWallpaperUploadBtn')]);
    sub('paper', '全局壁纸（所有 App 页面）', [$('gwpBox')]);
    var lockGroup = $('uiLockColor') && $('uiLockColor').closest('.cell-group');
    var rows = {};
    ['uiLockColor', 'lockColorSwatches', 'uiLockFont', 'uiLockTimeSize', 'uiLockWeather', 'uiLockChar', 'uiLockHint', 'uiSbPct'].forEach(function (id) { var e = $(id); rows[id] = e && e.closest('.ui-row'); });
    var gText = document.createElement('div'); gText.className = 'cell-group';
    ['uiLockColor', 'lockColorSwatches', 'uiLockFont', 'uiLockTimeSize'].forEach(function (id) { if (rows[id]) gText.appendChild(rows[id]); });
    var gShow = document.createElement('div'); gShow.className = 'cell-group';
    ['uiLockWeather', 'uiLockChar', 'uiLockHint'].forEach(function (id) { if (rows[id]) gShow.appendChild(rows[id]); });
    sub('paper', '锁屏文字（颜色 / 字体 / 时间大小）', [gText, $('uiLockColorResetBtn')]);
    sub('paper', '锁屏上显示什么', [gShow]);
    sub('paper', '锁屏壁纸（可以和桌面不一样）', [$('lockWpPreview'), $('uiLockWpInput'), $('uiLockWpUploadBtn'), $('uiLockWpClearBtn')]);
    if (lockGroup && !lockGroup.children.length) lockGroup.remove();
    // 状态栏电量数字原来混在锁屏里，其实属于「桌面与屏幕」
    window.__tnSbRow = rows.uiSbPct;
  })();

  /* ---------------- ③ 聊天外观 ---------------- */
  var segs = {};
  function mkSeg(opts, get, set) {
    var d = document.createElement('div'); d.className = 'seg tn-seg';
    function paint() { var cur = String(get()); Array.prototype.forEach.call(d.children, function (b) { b.classList.toggle('on', b.dataset.v === cur); }); }
    opts.forEach(function (o) { var b = document.createElement('button'); b.type = 'button'; b.dataset.v = String(o[0]); b.textContent = o[1]; b.onclick = function () { set(o[0]); paint(); }; d.appendChild(b); });
    d.__paint = paint; paint(); return d;
  }
  (function () {
    hideTitle(tBub); hideTitle(tAv);
    // 3-1 风格 + 头像显示方式（和聊天页「背景 / 风格 / 头像显示」是同一份设置）
    segs.style = mkSeg([['imsg', 'iMessage'], ['ios', '液态玻璃'], ['classic', '经典']], function () { return safe(chatStyleMode, 'imsg'); },
      function (v) { safe(function () { store.setItem('chatStyle', v); applyChatBg(); }); refreshPreview(); });
    segs.av = mkSeg([['all', '每句'], ['first', '每组首句'], ['last', '每组末句'], ['none', '不显示']], function () { return safe(chatAvMode, 'last'); },
      function (v) { safe(function () { store.setItem('chatAvMode', v); applyChatAv(); }); refreshPreview(); });
    var lab = function (t) { var s = document.createElement('div'); s.className = 'tn-lab'; s.textContent = t; return s; };
    sub('chat', '气泡风格 · 聊天背景', [lab('气泡风格'), segs.style, lab('头像显示方式'), segs.av, N.bgBtn], '聊天背景图、压暗程度在「聊天背景 / 气泡样式」里设；这里改风格，上面的预览会立刻跟着变。');
    if (N.bgBtn) N.bgBtn.textContent = '设置聊天背景图（所有聊天 / 单个聊天）';

    // 3-2 气泡颜色与形状
    var gBub = $('uiMyBubble') && $('uiMyBubble').closest('.cell-group');
    sub('chat', '气泡颜色 · 圆角 · 字号', [gBub]);
    late('chat', '气泡工坊（形状 / 透明度 / 装饰 / 手绘）', ['bubbleStudioBtn']);

    // 3-3 头像：聊天里的头像（chatLook，和聊天页「头像 / 时间」面板是同一份）+ 其它页面头像（原来的两个滑块）
    var chatLook = document.createElement('div'); chatLook.id = 'tnLook'; chatLook.className = 'cell-group';
    sub('chat', '聊天里的头像', [chatLook], '聊天页里的头像大小、形状、头像下的时间，在这里调；预览会同步。');
    var gAv = $('uiAvatarSize') && $('uiAvatarSize').closest('.cell-group');
    var rowShape = $('uiAvatarShape') && $('uiAvatarShape').closest('.ui-row'), rowSize = $('uiAvatarSize') && $('uiAvatarSize').closest('.ui-row');
    var gList = document.createElement('div'); gList.className = 'cell-group';
    if (rowSize) { var sp = rowSize.querySelector('span'); if (sp) sp.textContent = '头像大小'; gList.appendChild(rowSize); }
    if (rowShape) gList.appendChild(rowShape);
    sub('chat', '其它页面的头像（通讯录 / 朋友圈等）', [gList], '只影响聊天以外的页面。');
    window.__tnIconRow = gAv && gAv.querySelector('#uiIconRadius') && gAv.querySelector('#uiIconRadius').closest('.ui-row');
    window.__tnAvGroup = gAv;
  })();

  function drawLook() {
    var box = $('tnLook'); if (!box || !window.XChatLook) return;
    var c = window.XChatLook.cfg();
    var seg = function (key, opts) { return '<div class="seg tn-seg">' + opts.map(function (o) { return '<button type="button" data-k="' + key + '" data-v="' + o[0] + '" class="' + (String(c[key]) === String(o[0]) ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>'; };
    box.innerHTML = '<div class="ui-row"><span>头像大小</span><input type="range" min="26" max="52" step="1" value="' + c.size + '" data-r="size"><span class="ui-val" id="tnLkSz">' + c.size + '</span></div>'
      + '<div class="ui-row"><span>头像形状</span>' + seg('shape', [['round', '圆形'], ['soft', '圆角'], ['square', '方形']]) + '</div>'
      + '<div class="ui-row"><span>头像下显示时间</span>' + seg('time', [[1, '显示'], [0, '隐藏']]) + '</div>'
      + '<div class="ui-row"><span>时间带秒数</span>' + seg('sec', [[1, '显示'], [0, '隐藏']]) + '</div>'
      + '<div class="ui-row"><span>时间字号</span><input type="range" min="8" max="12" step="0.5" value="' + c.tsize + '" data-r="tsize"><span class="ui-val" id="tnLkTs">' + c.tsize + '</span></div>';
    var save = function (n) { safe(function () { store.setItem('chatLook', JSON.stringify(n)); }); window.XChatLook.apply(); };
    Array.prototype.forEach.call(box.querySelectorAll('input[data-r]'), function (inp) {
      inp.addEventListener('input', function () { var n = window.XChatLook.cfg(); n[inp.dataset.r] = +inp.value; save(n); var t = $(inp.dataset.r === 'size' ? 'tnLkSz' : 'tnLkTs'); if (t) t.textContent = inp.value; });
    });
    Array.prototype.forEach.call(box.querySelectorAll('.seg button'), function (b) {
      b.addEventListener('click', function () { var n = window.XChatLook.cfg(), k = b.dataset.k; n[k] = k === 'shape' ? b.dataset.v : +b.dataset.v; save(n); drawLook(); });
    });
  }

  /* ---------------- ④ 字体与字距 ---------------- */
  function adoptFont() {
    var fp = $('fontPanel'); if (!fp) return;
    var host = bodies.font;
    if (fp.parentNode !== host) { var t = fp.querySelector('.section-title'); if (t) t.classList.add('tn-src-title'); host.appendChild(fp); }
  }

  /* ---------------- ⑤ 桌面与屏幕（含从设置搬来的外观块） ---------------- */
  var homeDone = { screen: false, card: false, splash: false, edit: false };
  function adoptHome() {
    var host = 'home';
    if (!homeDone.edit) {
      homeDone.edit = true;
      var w = sub(host, '图标与桌面布局', [window.__tnIconRow && (function () { var g = document.createElement('div'); g.className = 'cell-group'; g.appendChild(window.__tnIconRow); return g; })(),
        mkBtn('tnHomeEdit', '编辑主屏（图标风格 · 小组件 · 排序）', function () { safe(function () { openHomeEdit(); }); })]);
      LATE.cwOpenAdd = { w: w };
    }
    if (!homeDone.screen && $('sbToggle')) {
      var g = $('sbToggle').closest('.cell-group'), t = sibTitle(g);
      if (g) {
        homeDone.screen = true; hideTitle(t);
        if (window.__tnSbRow) { var r = window.__tnSbRow, row = document.createElement('div'); row.className = 'cell-item'; row.innerHTML = '<span>状态栏显示电量数字</span>'; var cb = r.querySelector('input'); if (cb) { cb.className = 'ios-switch'; row.appendChild(cb); } g.insertBefore(row, g.children[1] || null); r.remove(); }
        sub(host, '屏幕与状态栏', [g]);
      }
    }
    if (!homeDone.card && $('csBox')) {
      var cs = $('csBox'), ct = sibTitle(cs);
      homeDone.card = true; hideTitle(ct);
      var nodes = [cs, $('csReset')], nx = ($('csReset') || cs).nextElementSibling; if (nx && nx.classList.contains('hint-line')) nodes.push(nx);
      sub('chat', '卡片美化（转账 / 红包 / 位置 / 语音条）', nodes);
    }
    if (!homeDone.splash && $('lcSet')) {
      homeDone.splash = true; var bs = $('lcSet'), bt = bs.querySelector('.section-title'); if (bt) bt.classList.add('tn-src-title');
      sub(host, '加载动画（打开小手机时的第一眼）', [bs]);
    }
  }

  /* ---------------- ⑥ 高级 ---------------- */
  (function () {
    hideTitle(tCss);
    var gCss = $('uiCssOn') && $('uiCssOn').closest('.cell-group'), tip = sa.querySelector('.dd-tip');
    sub('adv', '自定义 CSS', [gCss, $('uiCssFile'), $('uiCssImportBtn'), $('uiCssTplBtn'), $('uiCssClearBtn')]);
    late('adv', '主题工坊（CSS 片段 · 变量 · 导入 / 导出主题包）', ['cwOpenWs']);
    late('adv', '微信专用美化 CSS', ['wxCssThemeBtn'], '只改微信里的样子（聊天列表 / 聊天页 / 通讯录 / 发现 / 我 / 群聊），可以单独导入、导出，和上面的全局 CSS、我的主题互不影响。', 'btn-secondary');
    if (tip) { tip.classList.add('hint-line'); tip.removeAttribute('style'); bodies.adv.appendChild(tip); }
  })();

  /* ---------------- 装配 ---------------- */
  sa.classList.add('tn-on');
  sa.insertBefore(pv, sa.firstChild);
  sa.insertBefore(list, pv.nextSibling);
  toggle('style', true);

  /* 从设置搬进来的块：脚本加载有先后，所以多试几次；全部到位后，设置里的「外观」分类自动消失 */
  function tidySettings() {
    var sx = $('settingsApp'); if (!sx) return;
    var chip = sx.querySelector('.sx-chip[data-cat="look"]'), removed = 0;
    /* v180：设置「外观」里留下的空壳卡片（控件已经搬到「主题」，只剩标题 / 分隔线）——
       以前要等 屏幕+卡片 都搬完、而且壳里只有标题才会清掉；现在夜间模式也在「外观」里，
       分类不会再整个消失，空壳就一直露在那里。改成：壳里没有任何可操作的控件，就直接删。 */
    Array.prototype.forEach.call(sx.querySelectorAll('.sx-card[data-cat="look"]'), function (c) {
      var inn = c.querySelector('.sx-in'); if (!inn) return;
      var real = Array.prototype.some.call(inn.querySelectorAll('input,select,textarea,button,.cell-item,.seg'), function (e) {
        return !(e.tagName === 'INPUT' && (e.type === 'file' || e.type === 'hidden'));
      });
      if (!real) { c.remove(); removed++; }
    });
    var left = sx.querySelector('.sx-card[data-cat="look"]');
    if ((removed || !left) && !sx.querySelector('#tnMoved')) {
      var n = document.createElement('button'); n.type = 'button'; n.id = 'tnMoved'; n.className = 'tn-moved';
      n.innerHTML = '<span>🎨 屏幕与桌面 · 卡片美化 · 加载动画 已经搬到「主题」里了</span><i>›</i>';
      n.onclick = function () { safe(function () { openApp('theme'); }); };
      var host = left && left.querySelector('.sx-in'), l = sx.querySelector('.sx-list');
      if (host) { n.style.marginTop = '10px'; host.appendChild(n); } else if (l) l.insertBefore(n, l.firstChild);
    }
    if (chip && !left) {
      chip.hidden = true;
      var cur = sx.querySelector('.sx-chip.on'); if (!cur && window.settingsNav) safe(function () { settingsNav.show('api'); });
    }
  }
  var tries = 0;
  function tidyLeft() {
    Array.prototype.slice.call(sa.children).forEach(function (n) {
      if (n === pv || n === list) return;
      if (n.classList.contains('section-title')) n.classList.add('tn-src-title');
      else if (n.classList.contains('cell-group') && !n.children.length) n.remove();
    });
  }
  function settle() {
    fillLate(); tidyLeft();
    adoptFont(); adoptHome();
    if (window.XChatLook && !$('tnLook').children.length) drawLook();
    tidySettings();
    if (++tries < 14 && !(homeDone.screen && homeDone.card && homeDone.splash && $('fontPanel') && window.XChatLook && $('cwOpenWs') && $('cwOpenAdd') && $('myThemesBtn') && $('bubbleStudioBtn'))) setTimeout(settle, 700);
  }
  setTimeout(settle, 300);
  (function () { var sa2 = $('settingsApp'); if (sa2) new MutationObserver(function () { if (!sa2.classList.contains('hidden')) { setTimeout(tidySettings, 80); setTimeout(tidySettings, 600); } }).observe(sa2, { attributes: true, attributeFilter: ['class'] }); })();

  /* 每次打开主题 app：刷新预览 / 头像面板 / 补收新来的块 */
  new MutationObserver(function () {
    if (app.classList.contains('hidden')) return;
    fillLate(); tidyLeft(); adoptFont(); adoptHome(); drawLook(); drawPreview(); refreshPreview(true);
    Object.keys(segs).forEach(function (k) { segs[k].__paint && segs[k].__paint(); });
  }).observe(app, { attributes: true, attributeFilter: ['class'] });

  /* 其它脚本之后再往页面里塞的东西（字体面板重建、新面板）：收进对应板块 */
  var pend = null;
  new MutationObserver(function () {
    clearTimeout(pend);
    pend = setTimeout(function () {
      adoptFont(); fillLate(); tidyLeft();
      Array.prototype.slice.call(sa.children).forEach(function (n) {
        if (n === pv || n === list || n.nodeType !== 1) return;
        if (n.classList.contains('tn-src-title') || n.classList.contains('section-title') && n.classList.contains('tn-src-title')) return;
        if (n.id === 'fontPanel') return;
        if (n.tagName === 'INPUT' && n.type === 'file') { bodies.adv.appendChild(n); return; }
        if (n.classList.contains('section-title')) { n.classList.add('tn-src-title'); return; }
        sub('adv', '', [n]);     // 不认识的新块：先放进「高级」，不会丢
      });
    }, 120);
  }).observe(sa, { childList: true });

  /* 字体面板被重建（导入 / 删除字体后）：不管它被插到哪里，立刻收回「字体与字距」板块 */
  window.addEventListener('xsj-fontpanel', function () { adoptFont(); });
  (function () { var q = 0; new MutationObserver(function () { if (q) return; q = requestAnimationFrame(function () { q = 0; var fp = $('fontPanel'); if (fp && fp.parentNode !== bodies.font) adoptFont(); }); }).observe(sa, { childList: true, subtree: true }); })();

  /* 别的地方改了风格 / 背景 / 头像 / 自定义 CSS，预览同步 */
  ['cbStyleSeg', 'cbAvSeg', 'cbSwatches', 'cbDim', 'cbClose'].forEach(function (id) { var e = $(id); if (e) e.addEventListener('click', function () { setTimeout(function () { refreshPreview(); Object.keys(segs).forEach(function (k) { segs[k].__paint && segs[k].__paint(); }); }, 60); }); });
  var cssBox = $('uiCssText'); if (cssBox) cssBox.addEventListener('input', function () { clearTimeout(cssBox.__tn); cssBox.__tn = setTimeout(function () { refreshPreview(true); }, 700); });
  ['uiCssClearBtn', 'uiCssFile', 'uiCssOn'].forEach(function (id) { var e = $(id); if (e) e.addEventListener(id === 'uiCssClearBtn' ? 'click' : 'change', function () { setTimeout(function () { refreshPreview(true); }, 500); }); });

  /* ---------------- 让「气泡圆角 / 聊天字号」在所有聊天风格里都真的生效 ----------------
   * 原来 iMessage / 液态玻璃风格把圆角（19 / 21px）和字号（16px）写死了，滑块只对「经典」有效，
   * 预览是经典样式所以看起来有效、进聊天却没变化。现在：只要滑块动过（不是默认值），就同步给这两种风格。 */
  function syncBubbleVars() {
    safe(function () {
      var ui = getUI(), r = document.documentElement.style;
      if (ui.bubbleRadius !== UI_DEFAULTS.bubbleRadius) r.setProperty('--bubble-radius-x', ui.bubbleRadius + 'px'); else r.removeProperty('--bubble-radius-x');
      if (ui.fontSize !== UI_DEFAULTS.fontSize) r.setProperty('--chat-font-x', ui.fontSize + 'px'); else r.removeProperty('--chat-font-x');
    });
  }
  if (typeof window.applyUI === 'function') {
    var _apply = window.applyUI;
    window.applyUI = function () { var r = _apply.apply(this, arguments); syncBubbleVars(); refreshPreview(); return r; };
  }
  syncBubbleVars();

  /* ---------------- 卡片副标题：显示当前设置 ---------------- */
  var SUB0 = {}; SECS.forEach(function (x) { SUB0[x.k] = x.s; });
  var MODE_NAME = { cream: '奶油日系', mpb: '白黑粉 · 简约', monodark: '液态玻璃 · 深色', mono: '黑白浅色', pinkblack: '粉黑', dark: '暗黑', light: '单色主题色' };
  function jget(k, d) { try { var v = JSON.parse(store.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function curSub(k) {
    try {
      if (k === 'style') {
        var m = MODE_NAME[safe(function () { return store.getItem('themeMode'); }, '') || 'cream'] || '';
        var n = 0; try { n = (JSON.parse(store.getItem('myThemes') || '[]') || []).length; } catch (e) { }
        return (m || '整体风格') + (n ? ' · 我的主题 ' + n + ' 套' : '');
      }
      if (k === 'paper') {
        var u = safe(function () { return getUI(); }, {}) || {};
        var cw = u.wallpaper === 'custom' && !!u.wallpaperData;
        return (cw ? '自己的壁纸' : '内置壁纸') + (u.lockColor ? ' · 锁屏字色已改' : '');
      }
      if (k === 'chat') { var t = $('tnPvMode'); var tx = t && t.textContent.trim(); return tx || SUB0.chat; }
      if (k === 'adv') {
        var css = (store.getItem('customCss') || '').trim(), off = store.getItem('customCssOff') === '1' || store.getItem('customCssOff') === 'true';
        return css ? ('自定义 CSS ' + (off ? '已关闭' : '已开启')) : SUB0.adv;
      }
    } catch (e) { }
    return SUB0[k];
  }
  function refreshSubs() {
    ['style', 'paper', 'chat', 'adv'].forEach(function (k) {
      var el = cards[k] && cards[k].querySelector('.tn-s'); if (!el) return;
      var v = curSub(k) || SUB0[k]; if (el.textContent !== v) el.textContent = v;
    });
  }
  var _rt; function soon() { clearTimeout(_rt); _rt = setTimeout(refreshSubs, 260); }
  document.addEventListener('click', soon, true); document.addEventListener('change', soon, true);
  window.addEventListener('themechange', soon);
  setTimeout(refreshSubs, 300); setTimeout(refreshSubs, 1500);
  window.themeNav = { open: toggle, refresh: function () { drawPreview(); refreshPreview(true); } };
  drawPreview(); refreshPreview(true);
})();
