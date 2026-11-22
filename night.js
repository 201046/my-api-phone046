/* night.js —— 夜间模式（v172）
   放在「设置 → 外观 → 夜间模式」。四档：关闭 / 自动（按时间）/ 跟随系统 / 一直开启。
   做法：不改你选的主题（themeMode / themeColor 原样保留），只在「该是夜晚」的时候，
   把浅色主题临时显示成暗黑；天亮了自动换回你原来的主题。本来就是深色的主题（暗黑、液态玻璃·深色）不动。
   存的设置：store 里的 nightCfg = { mode: 'off'|'auto'|'system'|'on', from: '22:00', to: '07:00' } */
(function () {
  'use strict';
  if (window.__xsjNight) return;
  window.__xsjNight = true;

  var KEY = 'nightCfg';
  var DEF = { mode: 'off', from: '22:00', to: '07:00' };
  var ALREADY_DARK = { dark: 1, monodark: 1 };
  var $ = function (i) { return document.getElementById(i); };
  var active = !!window.__xsjNightOn;   // 页面 <head> 里已经同步判断过一次，这里接着用，避免先变白再变黑

  var LS = 'xsj_night';   // 同步镜像（localStorage）：存储层 IndexedDB 是异步读出来的，开屏时还读不到，靠这份先判断
  function load() {
    var raw = null;
    try { raw = store.getItem(KEY); } catch (e) { }
    if (raw == null) { try { raw = localStorage.getItem(LS); } catch (e) { } }
    try { return Object.assign({}, DEF, JSON.parse(raw || 'null') || {}); }
    catch (e) { return Object.assign({}, DEF); }
  }
  function save(c) { try { store.setItem(KEY, JSON.stringify(c)); } catch (e) { } try { localStorage.setItem(LS, JSON.stringify(c)); } catch (e) { } }
  function mins(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  // 支持跨午夜（22:00 → 07:00）；开始 = 结束 视为「不启用」
  function inRange(a, b, now) {
    if (a == null || b == null || a === b) return false;
    return a < b ? (now >= a && now < b) : (now >= a || now < b);
  }
  function sysDark() { try { return matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; } }
  function want(c) {
    if (c.mode === 'on') return true;
    if (c.mode === 'system') return sysDark();
    if (c.mode === 'auto') { var d = new Date(); return inRange(mins(c.from), mins(c.to), d.getHours() * 60 + d.getMinutes()); }
    return false;
  }

  // 拦住 applyMode：夜间时，所有「浅色类」主题（包括其它脚本里的 applyMode 调用）一律显示成暗黑
  var origApply = window.applyMode;
  if (typeof origApply !== 'function') return;
  window.applyMode = function (mode) {
    return origApply.call(this, (active && !ALREADY_DARK[mode]) ? 'dark' : mode);
  };

  // 夜间时：只把壁纸换成纯黑底（图标 / 小组件的样式不换，颜色在 all.css 末尾的「夜间」那段里调暗）
  var origUI = window.applyUI;
  if (typeof origUI === 'function') window.applyUI = function () {
    var r = origUI.apply(this, arguments);
    if (active) {
      try {
        var ui = getUI(), root = document.documentElement;
        if (ui && ui.wallpaper === 'wp0') root.style.setProperty('--wallpaper', 'linear-gradient(180deg,#0d0d0f 0%,#050506 55%,#000 100%)');   // 和 iOS 深色一样的纯黑底
      } catch (e) { }
    }
    return r;
  };
  // 夜间时主题选择页仍然高亮「你自己选的」那个主题，不会看起来像被换掉了
  var origMark = window.markStyle;
  if (typeof origMark === 'function') window.markStyle = function () {
    var r = origMark.apply(this, arguments);
    if (active) {
      try {
        var real = store.getItem('themeMode') || 'cream';
        document.querySelectorAll('.sty-card').forEach(function (c) { c.classList.toggle('on', c.dataset.sty === real); });
      } catch (e) { }
    }
    return r;
  };

  var meta = document.querySelector('meta[name="theme-color"]');
  var metaDay = meta ? meta.getAttribute('content') : null;

  function paint() {
    try { window.applyMode(store.getItem('themeMode') || 'cream'); } catch (e) { }
    try { if (typeof applyUI === 'function') applyUI(); } catch (e) { }
    try { if (typeof renderHome === 'function') renderHome(); } catch (e) { }
    try { if (typeof markStyle === 'function') markStyle(); } catch (e) { }
    document.documentElement.classList.toggle('xsj-night', active);
    if (meta) meta.setAttribute('content', active ? '#111114' : (metaDay || '#f7f2f4'));
  }

  function hint() {
    var el = $('nightState'); if (!el) return;
    var c = load(), t;
    if (c.mode === 'off') t = '已关闭。想要时选「自动」，晚上会自己变暗。';
    else if (c.mode === 'on') t = '一直是夜间模式。';
    else if (c.mode === 'system') t = '跟着手机 / 电脑的深色模式走。现在：' + (active ? '夜间' : '白天') + '。';
    else if (mins(c.from) === mins(c.to)) t = '开始和结束时间一样，不会自动开启，请改一下时间。';
    else t = '每天 ' + c.from + ' ~ ' + c.to + ' 自动变暗。现在：' + (active ? '夜间' : '白天') + '。';
    if (c.mode !== 'off') t += '夜间只是临时把画面显示成暗黑，你选的主题没有被换掉，天亮或关闭后自动换回。';
    el.textContent = t;
  }

  function refresh(force) {
    var w = want(load());
    if (w !== active || force) { active = w; window.__xsjNightOn = w; paint(); }
    hint();
  }

  function init() {
    var s = document.createElement('style');
    s.textContent = '.night-time{display:flex;align-items:center;gap:6px}'
      + '.night-time input{font:inherit;font-size:14px;color:var(--theme-dark);background:transparent;border:1px solid var(--border-color);border-radius:8px;padding:4px 6px;width:92px;min-width:0;color-scheme:light}'
      + '.xsj-night .night-time input,[data-theme~="dark"] .night-time input,[data-theme~="monodark"] .night-time input{color-scheme:dark}';
    document.head.appendChild(s);

    var c = load(), sel = $('nightModeSel'), f = $('nightFrom'), t = $('nightTo'), row = $('nightTimeRow');
    function showRow() { if (row) row.style.display = load().mode === 'auto' ? '' : 'none'; }
    if (sel) { sel.value = c.mode; sel.addEventListener('change', function () { var x = load(); x.mode = sel.value; save(x); showRow(); refresh(); }); }
    if (f) { f.value = c.from; f.addEventListener('change', function () { if (!f.value) { f.value = load().from; return; } var x = load(); x.from = f.value; save(x); refresh(); }); }
    if (t) { t.value = c.to; t.addEventListener('change', function () { if (!t.value) { t.value = load().to; return; } var x = load(); x.to = t.value; save(x); refresh(); }); }
    showRow();

    try { var cc = load(); localStorage.setItem(LS, JSON.stringify(cc)); } catch (e) { }
    try { if (window.storeReady && window.storeReady.then) window.storeReady.then(function () { try { localStorage.setItem(LS, JSON.stringify(load())); } catch (e) { } refresh(); }); } catch (e) { }
    refresh(true);
    setInterval(refresh, 30000);                                   // 每 30 秒看一眼时间
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refresh(); });
    window.addEventListener('focus', function () { refresh(); });
    try { var mq = matchMedia('(prefers-color-scheme: dark)'); (mq.addEventListener ? mq.addEventListener('change', function () { refresh(); }) : mq.addListener(function () { refresh(); })); } catch (e) { }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
