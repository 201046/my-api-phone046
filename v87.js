/* v87.js —— 聊天详情整理（只改排版，不改任何功能）
 * 以前聊天详情是十几个补丁各自往页面里塞一块，越塞越长。这里统一整理成三个板块（页面顶部的标签切换）：
 *   资料：备注 / 头像、我的人设与性别、TA 的样子、微信号与小号
 *   聊天：线上线下切换、聊天设置、表情包、接口、通话记录、危险操作
 *   记忆：长期记忆 / 记忆册 / 线上线下记忆，三栏都可以点标题折叠
 * 线上 / 线下：以前是一行「点进去再弹窗」，现在直接在页面里点选「线上｜线下」「同步｜独立」「分开｜合并」。
 * 做法：不搬动、不改写任何补丁生成的节点，只给每一块打上板块标记 + CSS order，再用 CSS 显示 / 隐藏，
 *       所以其他补丁照旧按 id 找元素、照旧重绘，互不影响。整理失败时页面保持原样。 */
(function () {
    'use strict';
    var $ = function (i) { return document.getElementById(i); };
    var app, sa, bar;
    var TABS = [['info', '资料'], ['chat', '聊天'], ['mem', '记忆']];
    var tab = 'info', open = { long: true, book: false, sync: false };
    var FOLDS = [['long', '长期记忆', 10], ['book', '记忆册与钉住的记忆', 20], ['sync', '线上 / 线下的记忆', 30]];
    // 补丁生成的块：id → [板块, 顺序, 折叠栏]
    var MAP = {
        personaPick: ['info', 20], v85Gender: ['info', 30],
        xhBox: ['info', 50], v50Box: ['info', 51], cutBox: ['info', 52],
        v86Stk: ['chat', 30], cdApiBox: ['chat', 40], cdCallBox: ['chat', 50],
        xmBox: ['mem', 21, 'book'], msBox: ['mem', 31, 'sync'], mpEntry: ['mem', 40]
    };

    function mk(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
    function tag(el, t, o, f) { el.setAttribute('data-t', t); el.style.order = o; if (f) el.setAttribute('data-fold', f); }
    function top(el) { while (el && el.parentNode !== sa) el = el.parentNode; return el && el.parentNode === sa ? el : null; }
    function kids() { return Array.prototype.slice.call(sa.children); }
    function curChar() {
        try {
            if (typeof currentGroupId !== 'undefined' && currentGroupId) return null;
            return (typeof currentChatCharId !== 'undefined' && currentChatCharId) ? getChar(currentChatCharId) : null;
        } catch (e) { return null; }
    }
    function say(m) { try { uiAlert(m, 1600); } catch (e) { } }
    function setSyncRaw(id, sync) { try { var cs = getChars(), x = cs.find(function (y) { return y.id === id; }); if (x) { x.memSync = !!sync; saveChars(cs); } } catch (e) { } }

    var CSS = ''
        + '#chatDetailApp .scroll-area.x87{display:flex;flex-direction:column}'
        + '#chatDetailApp .scroll-area.x87>*{flex-shrink:0}'
        + '.x87[data-tab="info"]>:not([data-t="info"]):not(.x87-bar),.x87[data-tab="chat"]>:not([data-t="chat"]):not(.x87-bar),.x87[data-tab="mem"]>:not([data-t="mem"]):not(.x87-bar){display:none!important}'
        + '.x87>.x87-shut,.x87>.x87-empty,.x87>.x87-hidetitle{display:none!important}'
        + '#v50Box [data-d="mode"]{display:none!important}'
        + '#msBox>.section-title:first-child{display:none}'
        + '.x87-bar{position:sticky;top:0;z-index:5;order:-1;padding:2px 0 10px;background:linear-gradient(var(--bg-color,transparent) 75%,transparent)}'
        + '.x87-tabs{display:flex;gap:2px;padding:3px;border-radius:12px;background:rgba(120,120,128,.14)}'
        + '.x87-tabs button{flex:1;border:0;background:transparent;font:inherit;font-size:15px;padding:8px 0;border-radius:9px;color:var(--text-sub,#888);cursor:pointer}'
        + '.x87-tabs button.on{background:var(--card-bg,#fff);color:inherit;font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12)}'
        + '.x87-seg{display:inline-flex;padding:2px;border-radius:9px;background:rgba(120,120,128,.14);flex-shrink:0}'
        + '.x87-seg button{border:0;background:transparent;font:inherit;font-size:14px;padding:5px 14px;border-radius:7px;color:var(--text-sub,#888);cursor:pointer;white-space:nowrap}'
        + '.x87-seg button.on{background:var(--card-bg,#fff);color:inherit;font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12)}'
        + '.x87-fh{display:flex;align-items:center;gap:8px;background:var(--card-bg,#fff);border-radius:14px;padding:13px 16px;margin:0 0 10px;cursor:pointer;-webkit-user-select:none;user-select:none}'
        + '.x87-fh .x87-ft{flex:1;font-size:16px}'
        + '.x87-fh .x87-fs{font-size:13px;color:var(--text-sub,#999)}'
        + '.x87-fh .x87-ch{font-style:normal;color:var(--text-sub,#999);transition:transform .2s}'
        + '.x87-fh.open .x87-ch{transform:rotate(90deg)}'
        + '.x87-btnrow{margin:0 0 4px}';

    function buildBar() {
        bar = mk('div', 'x87-bar');
        var t = mk('div', 'x87-tabs');
        TABS.forEach(function (x) { var b = mk('button', '', x[1]); b.type = 'button'; b.setAttribute('data-tab', x[0]); t.appendChild(b); });
        bar.appendChild(t);
        t.addEventListener('click', function (e) { var b = e.target.closest('button[data-tab]'); if (b) setTab(b.getAttribute('data-tab')); });
        sa.insertBefore(bar, sa.firstChild);
    }
    function addTitle(id, t, o, text) { var p = mk('p', 'section-title'); p.id = id; p.textContent = text; tag(p, t, o); sa.appendChild(p); }
    function buildFolds() {
        FOLDS.forEach(function (f) {
            var h = mk('div', 'x87-fh', '<span class="x87-ft">' + f[1] + '</span><span class="x87-fs"></span><i class="x87-ch">›</i>');
            h.id = 'x87fh_' + f[0]; h.setAttribute('data-fh', f[0]); tag(h, 'mem', f[2]); sa.appendChild(h);
            h.addEventListener('click', function () { open[f[0]] = !open[f[0]]; arrange(); refresh(); });
        });
        var hint = mk('p', 'hint-line'); hint.id = 'x87hint_m'; hint.textContent = '点一下标题展开 / 收起。'; tag(hint, 'mem', 1); sa.appendChild(hint);
    }
    function seg(k, opts, cur) {
        return '<div class="x87-seg" data-k="' + k + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '"' + (o[0] === cur ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>';
    }
    function buildMode() {
        var box = mk('div'); box.id = 'x87Mode'; tag(box, 'chat', 10); sa.appendChild(box);
        box.addEventListener('click', function (e) {
            var b = e.target.closest('button[data-v]'); if (!b) return;
            var k = b.parentNode.getAttribute('data-k'), v = b.getAttribute('data-v'), c = curChar(); if (!c) return;
            if (k === 'scene') {
                var want = v === 'off'; if (!!c.offline === want) return;
                if (typeof currentAbort !== 'undefined' && currentAbort) { say('TA 正在回复，等回复完再切换'); return; }
                if (c.memSync === undefined) setSyncRaw(c.id, true);   // 没选过记忆方式时默认「同步」，不再弹窗追问（可以在下面直接改）
                var ob = $('offlineBtn');
                if (ob) ob.click(); else if (typeof toggleOffline === 'function') toggleOffline();
                setTimeout(renderMode, 150); setTimeout(renderMode, 700);
            } else if (k === 'sync') {
                var sel = $('msSync');
                if (sel) { sel.value = v; if (sel.onchange) sel.onchange({ target: sel }); } else setSyncRaw(c.id, v !== 'ind');
            } else if (k === 'view') {
                var cb = $('msView');
                if (cb) { cb.checked = (v === 'split'); if (cb.onchange) cb.onchange({ target: cb }); }
            }
            refresh();
        });
    }
    function renderMode() {
        var box = $('x87Mode'); if (!box) return;
        var c = curChar(); if (!c) { box.style.display = 'none'; return; } box.style.display = '';
        var off = !!c.offline, sync = c.memSync !== false, mv = $('msView'), split = mv ? mv.checked : true;
        var h = '<p class="section-title">线上 / 线下</p><div class="cell-group">'
            + '<div class="cell-item"><span>当前场景</span>' + seg('scene', [['on', '线上'], ['off', '线下']], off ? 'off' : 'on') + '</div>'
            + '<div class="cell-item"><span>记忆</span>' + seg('sync', [['sync', '同步'], ['ind', '独立']], sync ? 'sync' : 'ind') + '</div>'
            + '<div class="cell-item"><span>聊天界面</span>' + seg('view', [['split', '分开'], ['all', '合并']], split ? 'split' : 'all') + '</div></div>'
            + '<p class="hint-line">线上是手机短消息，线下是面对面叙述。记忆「同步」：TA 两边发生的事都记得；「独立」：线上线下各记各的。</p>';
        if (box._h !== h) { box.innerHTML = h; box._h = h; }
    }

    // 页面里原本就有的那些散装节点（没有 id 的标题、按钮等）：一次性打好标记
    function tagStatic() {
        var base = top($('cdRemark'));
        if (base) { tag(base, 'info', 10); var h = base.nextElementSibling; if (h && h.classList.contains('hint-line')) tag(h, 'info', 11); }
        var cg = top($('muteSingle')); if (cg) tag(cg, 'chat', 20);
        var ts = kids().filter(function (x) { return x.classList.contains('section-title') && !x.hasAttribute('data-t'); });
        var look = ts.filter(function (x) { return /^\s*TA 的样子/.test(x.textContent); })[0]; if (look) tag(look, 'info', 40);
        var lk = top($('cdLook')); if (lk) tag(lk, 'info', 41);
        var rg = top($('cdRefRow')); if (rg) { tag(rg, 'info', 42); var h2 = rg.nextElementSibling; if (h2 && h2.classList.contains('hint-line')) tag(h2, 'info', 43); }
        var mt = ts.filter(function (x) { return /^\s*长期记忆\s*$/.test(x.textContent); })[0];
        if (mt) { tag(mt, 'mem', 11, 'long'); mt.classList.add('x87-hidetitle'); }
        var mx = top($('memText')); if (mx) tag(mx, 'mem', 12, 'long');
        var sv = $('memSaveBtn'), cl = $('memClearBtn');
        if (sv && cl && sv.parentNode === sa) { var row = mk('div', 'x87-btnrow'); sa.insertBefore(row, sv); row.appendChild(sv); row.appendChild(cl); tag(row, 'mem', 13, 'long'); }
        var ms = top($('memStatus')); if (ms) tag(ms, 'mem', 14, 'long');
        var dg = top(sa.querySelector('.danger-cell')); if (dg) tag(dg, 'chat', 98);
    }

    function arrange() {
        kids().forEach(function (el) {
            if (el === bar) return;
            if (!el.hasAttribute('data-t')) { var m = MAP[el.id]; if (m) tag(el, m[0], m[1], m[2]); else tag(el, 'chat', 90); }
            var f = el.getAttribute('data-fold'); el.classList.toggle('x87-shut', !!f && !open[f]);
        });
        var v = $('v50Box'); if (v) v.classList.toggle('x87-empty', !v.querySelector('.cell-item:not([data-d="mode"])'));
        var t3 = $('x87t_c');
        if (t3) t3.classList.toggle('x87-empty', !['xhBox', 'v50Box', 'cutBox'].some(function (i) { var e = $(i); return e && !e.classList.contains('x87-empty') && e.querySelector('.cell-item'); }));
        var dt = $('x87t_d'); if (dt) dt.classList.toggle('x87-empty', !sa.querySelector('.danger-cell'));
    }
    function refresh() {
        renderMode();
        var mt = $('memText'), n = mt ? mt.value.length : 0;
        sum('long', n ? n + ' 字' : '空');
        var st = $('xmStat'), mm = st && /记忆册\s*(\d+)\s*条/.exec(st.textContent), pin = $('xmPin'), s = mm ? mm[1] + ' 条' : '';
        if (pin && pin.value.trim()) s += (s ? ' · ' : '') + '有钉住';
        sum('book', s);
        var sel = $('msSync'); sum('sync', sel ? (sel.value === 'ind' ? '独立' : '同步') : '');
    }
    function sum(k, text) {
        var h = $('x87fh_' + k); if (!h) return;
        var s = h.querySelector('.x87-fs'); if (s && s.textContent !== text) s.textContent = text;
        h.classList.toggle('open', !!open[k]);
    }
    function setTab(t) {
        tab = t; sa.setAttribute('data-tab', t);
        Array.prototype.forEach.call(bar.querySelectorAll('button[data-tab]'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === t); });
        try { sa.scrollTop = 0; } catch (e) { }
        arrange(); refresh();
    }

    function init() {
        app = $('chatDetailApp'); if (!app) return;
        sa = app.querySelector('.scroll-area'); if (!sa || sa.__x87) return;
        if (!$('x87css')) { var st = mk('style'); st.id = 'x87css'; st.textContent = CSS; document.head.appendChild(st); }
        buildBar();
        addTitle('x87t_a', 'info', 9, '备注与头像');
        addTitle('x87t_b', 'info', 19, '我的身份（TA 怎么看我）');
        addTitle('x87t_c', 'info', 49, '微信号与小号');
        addTitle('x87t_s', 'chat', 19, '聊天设置');
        addTitle('x87t_k', 'chat', 29, '表情包与头像同步');
        addTitle('x87t_d', 'chat', 97, '危险操作');
        buildFolds(); buildMode(); tagStatic();
        sa.__x87 = 1; sa.classList.add('x87');
        setTab('info');

        var late = function () { [0, 60, 400].forEach(function (ms) { setTimeout(function () { try { arrange(); refresh(); } catch (e) { } }, ms); }); };
        var was = app.classList.contains('hidden');
        new MutationObserver(function () {
            var h = app.classList.contains('hidden');
            if (was && !h) { try { setTab('info'); } catch (e) { } late(); }
            was = h;
        }).observe(app, { attributes: true, attributeFilter: ['class'] });
        var raf = 0;
        new MutationObserver(function () { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; try { arrange(); refresh(); } catch (e) { } }); }).observe(sa, { childList: true });
        sa.addEventListener('input', function () { try { refresh(); } catch (e) { } });
        sa.addEventListener('change', function () { try { arrange(); refresh(); } catch (e) { } });
        setInterval(function () { if (!app.classList.contains('hidden')) { try { arrange(); refresh(); } catch (e) { } } }, 1500);
        if (!app.classList.contains('hidden')) late();
    }
    try { init(); } catch (e) { try { console.warn('v87 init failed', e); } catch (x) { } }
})();
