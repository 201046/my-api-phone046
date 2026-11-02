/* home.js —— 桌面：编辑模式（拖动排列 / 调整组件大小）+ 奶油风手写点缀 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), desk = $('desktop'); if (!desk) return;
    const Z = ['s', 'half', 'wide'], ZL = { s: '小', half: '中', wide: '大' };
    const D = { cloud: 'M6 17h11a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 8 9.4 4 4 0 0 0 6 17z', heart: 'M12 19s-6.5-3.9-6.5-8.6A3.4 3.4 0 0 1 12 8.5a3.4 3.4 0 0 1 6.5 1.9C18.5 15.1 12 19 12 19z', star: 'M12 4l2.1 5 5.4.4-4.1 3.5 1.3 5.3L12 15.4 7.3 18.2l1.3-5.3L4.5 9.4 9.9 9z' };
    let editing = false, dr = null, last = null;
    const origOpenEdit = window.openHomeEdit, origRender = window.renderHome;

    // ---------- 渲染包装 ----------
    window.renderHome = function () {
        if (dr && dr.on) return;
        origRender();
        if (desk.classList.contains('cream')) cream();
        dots();
        if (editing) decorate();
    };
    function hello() {
        const h = new Date().getHours();
        return h < 5 ? '夜深啦，早点睡觉' : h < 11 ? '早安，今天也要元气满满' : h < 14 ? '午安～记得好好吃饭' : h < 18 ? '下午好，来杯热茶吧' : h < 23 ? '晚上好，今天辛苦啦' : '该睡觉啦，晚安';
    }
    function doodle(kind, style) { return '<svg class="cr-doodle" viewBox="0 0 24 24" style="' + style + '"><path d="' + D[kind] + '"/></svg>'; }
    function cream() { desk.querySelectorAll('.cr-hello,.cr-doodle').forEach(n => n.remove()); }
    function hide(on) { const h = desk.querySelector('.cr-hello'); if (h) h.style.display = on ? 'none' : ''; }


    // ---------- 多页：页点 / 切页 / 增删页 ----------
    function go(n) {
        const h = getHome(), t = Math.max(0, Math.min(h.pages - 1, n)); if (t === (window.homePage || 0)) return;
        const dir = t > (window.homePage || 0) ? 1 : -1; window.homePage = t; const g = $('desktopGrid');
        g.style.transition = 'none'; g.style.transform = 'translateX(' + (dir * 40) + 'px)'; g.style.opacity = '0';
        window.renderHome(); void g.offsetWidth; g.style.transition = 'transform .25s ease,opacity .25s ease'; g.style.transform = ''; g.style.opacity = '';
    }
    function dots() {
        const h = getHome(); let d = $('hmDots');
        if (!d) { d = document.createElement('div'); d.id = 'hmDots'; d.className = 'hm-dots'; desk.insertBefore(d, $('desktopDock')); d.addEventListener('click', (e) => { const b = e.target.closest('[data-pg]'); if (b) go(+b.dataset.pg); else if (e.target.closest('.hm-addpg')) addPage(); }); }
        let o = ''; for (let i = 0; i < h.pages; i++) o += '<i class="hm-dot' + (i === (window.homePage || 0) ? ' on' : '') + '" data-pg="' + i + '"></i>';
        if (editing) o += '<b class="hm-addpg">＋</b>';
        d.innerHTML = o; d.style.visibility = (h.pages > 1 || editing) ? 'visible' : 'hidden';
        const del = $('hmDelPg'); if (del) del.style.display = h.pages > 1 ? '' : 'none';
    }
    function addPage() { const h = getHome(); if (h.pages >= 6) { uiAlert('最多 6 页'); return; } h.pages++; saveHome(h); window.homePage = h.pages - 1; window.renderHome(); }
    function delPage() {
        const h = getHome(); if (h.pages <= 1) return; const p = window.homePage || 0;
        uiConfirm('删除这一页吗？页面上的内容会移到前一页。').then(ok => { if (!ok) return; const hh = getHome(); hh.items.forEach(i => { if (i.page === p) i.page = Math.max(0, p - 1); else if (i.page > p) i.page--; }); hh.pages--; saveHome(hh); window.homePage = Math.max(0, p - 1); window.renderHome(); });
    }
    // 左右滑动切页（非编辑模式）：手指跟着走，松手后超过一定距离就翻页
    (function () {
        // 编辑模式下也能左右滑动翻页：手指快速滑 = 翻页；按住约 0.25 秒再动 = 拖动图标（拖动时不翻页）
        let sx = 0, sy = 0, on = false, lock = 0, blocked = false; const g = () => $('desktopGrid');
        const begin = (x, y, tgt) => { if (tgt && tgt.closest && tgt.closest('#hmFolder,#hmBar,.dock,.hm-x,.hm-sz')) return; sx = x; sy = y; on = true; lock = 0; blocked = false; };
        const move = (x, y) => {
            if (!on) return; if (dr && dr.held) { blocked = true; on = false; g().style.transition = 'transform .2s ease'; g().style.transform = ''; return; }
            const dx = x - sx, dy = y - sy;
            if (!lock && Math.hypot(dx, dy) > 10) lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? 1 : 2;
            if (lock === 1) { const h = getHome(), p = window.homePage || 0, edge = (dx > 0 && p === 0) || (dx < 0 && p >= h.pages - 1); g().style.transition = 'none'; g().style.transform = 'translateX(' + (dx * (edge ? .18 : .55)) + 'px)'; }
        };
        const end = (x, y) => {
            if (!on) return; on = false; const dx = x - sx, dy = y - sy; g().style.transition = 'transform .2s ease'; g().style.transform = '';
            if (blocked || (dr && dr.on)) return;
            if (lock === 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) go((window.homePage || 0) + (dx < 0 ? 1 : -1));
        };
        desk.addEventListener('touchstart', (e) => { const p = e.touches[0]; begin(p.clientX, p.clientY, e.target); }, { passive: true });
        desk.addEventListener('touchmove', (e) => { const p = e.touches[0]; move(p.clientX, p.clientY); if (lock === 1 && e.cancelable) e.preventDefault(); }, { passive: false });
        desk.addEventListener('touchend', (e) => { const p = e.changedTouches[0]; end(p.clientX, p.clientY); }, { passive: true });
        desk.addEventListener('touchcancel', () => { on = false; g().style.transform = ''; }, { passive: true });
        desk.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') begin(e.clientX, e.clientY, e.target); });
        desk.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && on) move(e.clientX, e.clientY); });
        desk.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') end(e.clientX, e.clientY); });
        desk.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) < 30) return; go((window.homePage || 0) + (e.deltaX > 0 ? 1 : -1)); }, { passive: true });
    })();
    // ---------- 状态栏：信号 / Wi-Fi / 电量 ----------
    (function () {
        const el = document.querySelector('.status-bar .status-icons'); if (!el) return;
        let lvl = 0.86, chg = false;
        const draw = () => { el.innerHTML = '<svg class="sb-ic" width="18" height="12" viewBox="0 0 18 12" fill="currentColor"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>'
            + '<svg class="sb-ic" width="17" height="12" viewBox="0 0 17 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M1 4.2a11 11 0 0 1 15 0M3.6 7a7 7 0 0 1 9.8 0"/><circle cx="8.5" cy="10" r="1.2" fill="currentColor" stroke="none"/></svg>'
            + '<span class="sb-bat"><i style="width:' + Math.max(8, Math.round(lvl * 100)) + '%"></i></span>' + '<span class="sb-pct">' + Math.round(lvl * 100) + '</span>'; };
        draw();
        const sync = () => { try { const b = window.batteryNow && window.batteryNow(); if (b) { lvl = b.level / 100; chg = b.charging; draw(); } } catch (e) {} }; sync(); document.addEventListener('batterychange', sync); setTimeout(sync, 1500);
    })();

    // ---------- 编辑模式 ----------
    function bar() {
        let b = $('hmBar');
        if (!b) {
            b = document.createElement('div'); b.id = 'hmBar'; b.className = 'hm-bar hidden';
            b.innerHTML = '<span>长按图标后拖动排列（空白处也能放）· 叠到图标上合并成文件夹 · 拖到边缘换页</span><button id="hmAdd">＋组件</button><button id="hmDelPg">删本页</button><button id="hmMore">更多</button><button id="hmDone">完成</button>';
            desk.appendChild(b); $('hmDone').onclick = exit; $('hmDelPg').onclick = delPage; $('hmMore').onclick = () => { exit(); origOpenEdit(); }; $('hmAdd').onclick = () => { if (window.CW) window.CW.openAdd(); };
        }
        return b;
    }
    function enter() { if (desk.classList.contains('hidden')) { origOpenEdit(); return; } editing = true; desk.classList.add('editing'); bar().classList.remove('hidden'); window.renderHome(); }
    function exit() { editing = false; dr = null; desk.classList.remove('editing'); bar().classList.add('hidden'); window.renderHome(); }
    window.openHomeEdit = enter;
    new MutationObserver(() => { if (editing && desk.classList.contains('hidden')) { editing = false; desk.classList.remove('editing'); bar().classList.add('hidden'); } }).observe(desk, { attributes: true, attributeFilter: ['class'] });

    function decorate() {
        desk.querySelectorAll('.hw[data-w]').forEach(el => { const it = (getHome().items.find(x => x.id === el.dataset.w)) || {}; el.insertAdjacentHTML('beforeend', '<button class="hm-x" data-act="del">✕</button>' + (it.kind === 'photo' ? '' : it.kind === 'custom' ? '<button class="hm-sz" data-act="design">✎ 设计</button>' : '<button class="hm-sz" data-act="size">' + ZL[it.size || 'half'] + ' ⤢</button>')); });
        $('desktopGrid').querySelectorAll('.app-icon').forEach(el => el.insertAdjacentHTML('beforeend', '<button class="hm-x" data-act="hide">−</button>'));
        $('desktopDock').querySelectorAll('.dock-icon').forEach(el => el.insertAdjacentHTML('beforeend', '<button class="hm-x" data-act="undock">−</button>'));
    }
    let dragEndAt = 0;   // 刚拖完松手的时间：这一下松手会被浏览器当成「点击」，文件夹会因此弹出整理面板
    desk.addEventListener('click', (e) => {
        if (!editing || e.target.closest('#hmBar,#hmDots,#hmFolder')) return;
        e.stopPropagation(); e.preventDefault();
        if (Date.now() - dragEndAt < 450) return;
        const fo0 = e.target.closest('[data-fo]');
        if (fo0 && !e.target.closest('.hm-x')) { if (window.HOMEFOLDER) HOMEFOLDER.open(fo0.dataset.fo, true); return; }
        const cw0 = e.target.closest('.hw-custom[data-w]');   // 自定义组件：编辑状态下点一下 = 打开设计面板
        if (cw0 && !e.target.closest('.hm-x')) { if (window.CW) window.CW.edit(cw0.dataset.w); return; }
        const b = e.target.closest('.hm-x,.hm-sz'); if (!b) return;
        if (fo0) { if (window.HOMEFOLDER) HOMEFOLDER.dissolve(fo0.dataset.fo); return; }
        const item = b.closest('[data-app],[data-w]'); if (!item) return;
        const id = item.dataset.app || item.dataset.w, h = getHome(), act = b.dataset.act, it = h.items.find(x => x.id === id);
        if (act === 'size' && it) { const i = Z.indexOf(it.size || 'half'); it.size = Z[(i + 1) % 3]; }
        else if (act === 'del') { uiConfirm('删除这个小组件吗？').then(ok => { if (!ok) return; const hh = getHome(); hh.items = hh.items.filter(x => x.id !== id); saveHome(hh); window.renderHome(); }); return; }
        else if (act === 'hide') { if (!h.hidden.includes(id)) h.hidden.push(id); }
        else if (act === 'undock') { h.dock = h.dock.filter(x => x !== id); }
        saveHome(h); window.renderHome();
    }, true);

    // ---------- 拖动排列 ----------
    desk.addEventListener('pointerdown', (e) => {
        if (!editing || e.target.closest('.hm-x,.hm-sz,#hmBar,#hmFolder')) return;
        const el = e.target.closest('[data-app],[data-w],[data-fo]'); if (!el) return;
        dr = { el, id: el.dataset.app || el.dataset.w || el.dataset.fo, app: !!el.dataset.app, fo: !!el.dataset.fo, dock: !!el.closest('#desktopDock'), sx: e.clientX, sy: e.clientY, on: false, pid: e.pointerId, held: e.pointerType === 'mouse', st0: $('desktopGrid').scrollTop };
        // 手指：按住约 0.25 秒才开始拖动；一按下就滑动 = 正常滚动页面（所以编辑时也能上下滑）
        if (!dr.held) { const d0 = dr; d0.t = setTimeout(() => { if (dr === d0) { d0.held = true; el.classList.add('hm-hold'); try { navigator.vibrate && navigator.vibrate(8); } catch (_) {} } }, 250); }
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
    });
    function aim(e) {
        dr.el.style.pointerEvents = 'none'; const x = document.elementFromPoint(e.clientX, e.clientY); dr.el.style.pointerEvents = '';
        if (!x) return null; const dt = x.closest('.hm-dot'); if (dt) return { dot: +dt.dataset.pg }; const it = x.closest('[data-app],[data-w],[data-fo]');
        if (it && it !== dr.el) {
            if (dr.app && (it.dataset.app || it.dataset.fo) && !it.closest('#desktopDock')) { const r = (it.querySelector('.icon-bg') || it).getBoundingClientRect(); if (e.clientX > r.left + r.width * .2 && e.clientX < r.right - r.width * .2 && e.clientY > r.top + r.height * .2 && e.clientY < r.bottom - r.height * .2) return { el: it, merge: true }; }
            return { el: it };
        }
        if (x.closest('#desktopDock')) return slotDock(e);
        if (x.closest('#desktopGrid')) return slotGrid(e);
        // 落在桌面左右的留白 / 格子与页点之间的空隙：只要在网格的高度范围内，一样当作放在桌面空白处
        const g = $('desktopGrid').getBoundingClientRect();
        if (e.clientY >= g.top && e.clientY <= g.bottom && !x.closest('#hmBar,#hmDots,.hm-dots,#hmFolder')) return slotGrid(e);
        return null;
    }
    /*PURE-START*/
    // 桌面格子是「按顺序排」的：空位其实是组件宽度放不下留出来的洞。所以落在空白处时，按阅读顺序（先上后下、同一行先左后右）
    // 找出「排在落点前面的最后一个」，把图标插到它后面——这样落在洞里就正好填进洞里
    function pickAfter(list, x, y) {
        const rows = [];
        list.forEach(o => { let row = rows.find(q => Math.abs(q.top - o.r.top) < 14); if (!row) rows.push(row = { top: o.r.top, bottom: o.r.bottom }); row.bottom = Math.max(row.bottom, o.r.bottom); o.row = row; });
        let after = null;
        list.forEach(o => { if (o.row.bottom <= y || (y >= o.row.top - 4 && o.r.left + o.r.width / 2 < x)) after = o; });
        return after;
    }
    function dockIndex(list, x) { let i = 0; list.forEach(o => { if (o.r.left + o.r.width / 2 < x) i++; }); return i; }
    /*PURE-END*/
    function itemsOf(root) { return Array.from(root.children).filter(n => n !== dr.el && n.matches && n.matches('[data-app],[data-w],[data-fo]')).map(n => ({ n, id: n.dataset.app || n.dataset.w || n.dataset.fo, r: n.getBoundingClientRect() })).filter(o => o.r.width); }
    function slotGrid(e) { const list = itemsOf($('desktopGrid')), a = pickAfter(list, e.clientX, e.clientY); return { grid: true, after: a ? a.id : null, anchor: a ? a.n : null, first: list[0] ? list[0].n : null }; }
    function slotDock(e) { const list = itemsOf($('desktopDock')), i = dockIndex(list, e.clientX); return { dock: true, idx: i, prev: list[i - 1] ? list[i - 1].n : null, next: list[i] ? list[i].n : null }; }
    // 落点提示：一根小竖条，告诉你松手后会插在哪里
    function insBar(t) {
        let b = desk.querySelector('.hm-ins');
        if (!t || (!t.grid && !t.dock)) { if (b) b.style.display = 'none'; return; }
        const box = (n) => { const r = (n.querySelector('.icon-bg') || n).getBoundingClientRect(); return r; };
        let ref = null, left = 0; const dk = desk.getBoundingClientRect();
        if (t.grid) { if (t.anchor) { ref = box(t.anchor); left = ref.right + 4; } else if (t.first) { ref = box(t.first); left = ref.left - 6; } }
        else { if (t.prev) { ref = box(t.prev); left = ref.right + 4; } else if (t.next) { ref = box(t.next); left = ref.left - 6; } }
        if (!ref) { if (b) b.style.display = 'none'; return; }
        if (!b) { b = document.createElement('i'); b.className = 'hm-ins'; desk.appendChild(b); }
        b.style.cssText = 'display:block;left:' + (left - dk.left) + 'px;top:' + (ref.top - dk.top) + 'px;height:' + ref.height + 'px';
    }
    function mark(t) { desk.querySelectorAll('.hm-over,.hm-merge').forEach(x => x.classList.remove('hm-over', 'hm-merge')); insBar(t); if (!t) return; if (t.el) t.el.classList.add(t.merge ? 'hm-merge' : 'hm-over'); else if (t.dot != null) { const d = desk.querySelector('.hm-dot[data-pg="' + t.dot + '"]'); if (d) d.classList.add('hm-over'); } }
    desk.addEventListener('pointermove', (e) => {
        if (!dr) return; const dx = e.clientX - dr.sx, dy = e.clientY - dr.sy;
        if (!dr.held) { if (Math.hypot(dx, dy) > 8) { clearTimeout(dr.t); dr = null; } return; }
        if (!dr.on) { if (Math.hypot(dx, dy) < 8) return; dr.on = true; dr.el.classList.remove('hm-hold'); dr.el.classList.add('hm-drag'); }
        place(e); edge(e); autoscroll(e);
    });
    // 图标跟手（网格被滚动过的话，要把滚动量补回去，不然图标会漂离手指）
    function place(e) {
        const g = $('desktopGrid'), sc = dr.dock ? 0 : g.scrollTop - (dr.st0 || 0);
        dr.el.style.transform = 'translate(' + (e.clientX - dr.sx) + 'px,' + (e.clientY - dr.sy + sc) + 'px) scale(1.07)'; last = aim(e); mark(last);
    }
    // 拖到网格上 / 下边缘，桌面自动往上 / 往下滚，够得到被挡住的那几行
    let asT = 0, asV = 0, asE = null;
    function autoscroll(e) {
        asE = e; const g = $('desktopGrid');
        if (!dr || dr.dock || g.scrollHeight <= g.clientHeight + 2) { asV = 0; return; }
        const r = g.getBoundingClientRect(), tz = r.top + 84, bz = r.bottom - 56;
        asV = e.clientY < tz ? -Math.min(14, (tz - e.clientY) / 5 + 2) : e.clientY > bz ? Math.min(14, (e.clientY - bz) / 4 + 2) : 0;
        if (asV && !asT) asT = requestAnimationFrame(tick);
    }
    function tick() {
        asT = 0; if (!dr || !dr.on || !asV) return; const g = $('desktopGrid'), b = g.scrollTop; g.scrollTop = b + asV;
        if (g.scrollTop !== b && asE) place(asE); asT = requestAnimationFrame(tick);
    }
    function stopScroll() { asV = 0; if (asT) { cancelAnimationFrame(asT); asT = 0; } }
    // 拖到屏幕左右边缘停一下，就翻到上一页 / 下一页，手里的图标跟着过去
    let edgeT = null, edgeDir = 0;
    function edge(e) {
        const r = desk.getBoundingClientRect(), dir = e.clientX < r.left + 34 ? -1 : e.clientX > r.right - 34 ? 1 : 0;
        if (dir === edgeDir) return; edgeDir = dir; clearTimeout(edgeT); if (!dir) return;
        edgeT = setTimeout(() => { edgeT = null; if (dr && dr.on && edgeDir === dir) flip(dir, e); }, 650);
    }
    function flip(dir, e) {
        const h = getHome(), cp = window.homePage || 0; let np = cp + dir; if (np >= h.pages && h.pages < 6 && dir > 0) { h.pages++; } np = Math.max(0, Math.min(h.pages - 1, np)); if (np === cp) return;
        const it = h.items.find(x => x.id === dr.id); if (!it) return; it.page = np; if (dr.dock) h.dock = h.dock.filter(x => x !== dr.id); saveHome(h); window.homePage = np;
        const keep = dr; dr = null; window.renderHome();
        const el = desk.querySelector('[data-app="' + keep.id + '"],[data-w="' + keep.id + '"],[data-fo="' + keep.id + '"]'); if (!el) return;
        const rc = el.getBoundingClientRect(); dr = { el, id: keep.id, app: keep.app, fo: keep.fo, dock: false, sx: rc.left + rc.width / 2, sy: rc.top + rc.height / 2, on: true, held: true, pid: keep.pid, st0: $('desktopGrid').scrollTop };
        el.classList.add('hm-drag'); el.style.transform = 'translate(' + (e.clientX - dr.sx) + 'px,' + (e.clientY - dr.sy) + 'px) scale(1.07)'; try { el.setPointerCapture(keep.pid); } catch (_) {}
        edgeDir = 0; uiAlert('第 ' + (np + 1) + ' 页', 700);
    }
    function finish(e) {
        clearTimeout(edgeT); edgeDir = 0; stopScroll();
        if (!dr) return; const d = dr, t = d.on ? aim(e) : null; mark(null); clearTimeout(d.t); d.el.classList.remove('hm-hold');
        if (!d.on) { dr = null; return; }
        d.el.classList.remove('hm-drag'); d.el.style.transform = ''; dr = null; dragEndAt = Date.now(); commit(d, t);
    }
    desk.addEventListener('pointerup', finish); desk.addEventListener('touchmove', (e) => { if (dr && dr.held && e.cancelable) e.preventDefault(); }, { passive: false });
    desk.addEventListener('pointercancel', () => { stopScroll(); if (dr) { clearTimeout(dr.t); dr.el.classList.remove('hm-hold'); dr.el.classList.remove('hm-drag'); dr.el.style.transform = ''; dr = null; mark(null); } });
    function mergeInto(h, d, t) {
        const tid = t.el.dataset.app || t.el.dataset.fo, isFo = !!t.el.dataset.fo, pg = window.homePage || 0;
        h.items = h.items.filter(x => !(x.t === 'a' && x.id === d.id)); h.dock = h.dock.filter(x => x !== d.id); h.hidden = h.hidden.filter(x => x !== d.id);
        if (isFo) { const f = h.items.find(x => x.id === tid && x.t === 'f'); if (f && f.apps.indexOf(d.id) < 0) { if (f.apps.length >= 12) { uiAlert('文件夹最多放 12 个应用'); return; } f.apps.push(d.id); } saveHome(h); window.renderHome(); uiAlert('已放进「' + ((f && f.name) || '文件夹') + '」', 1200); return; }
        const i = h.items.findIndex(x => x.t === 'a' && x.id === tid); if (i < 0) { saveHome(h); window.renderHome(); return; }
        const f = { t: 'f', id: 'fo' + Date.now().toString(36), name: '文件夹', apps: [tid, d.id], page: h.items[i].page || pg };
        h.items[i] = f; saveHome(h); window.renderHome();
        uiPrompt('给文件夹起个名字', '文件夹', { placeholder: '例如：我们的小日子' }).then(v => { const hh = getHome(), ff = hh.items.find(x => x.id === f.id); if (ff && v && v.trim()) { ff.name = v.trim().slice(0, 8); saveHome(hh); window.renderHome(); } });
    }
    // 把 d 放到「本页」里 afterId 这个图标的后面；afterId 为空 = 放到本页最前面
    function moveAfter(h, d, afterId) {
        const from = h.items.findIndex(x => x.id === d.id); if (from < 0) return; const item = h.items.splice(from, 1)[0], pg = window.homePage || 0;
        let to; if (afterId) { const i = h.items.findIndex(x => x.id === afterId); to = i < 0 ? h.items.length : i + 1; } else { const i = h.items.findIndex(x => (x.page || 0) === pg); to = i < 0 ? h.items.length : i; }
        item.page = pg; h.items.splice(to, 0, item);
    }
    function commit(d, t) {
        const h = getHome(); const inDock = (id) => h.dock.includes(id);
        const moveItem = (beforeId) => {
            const from = h.items.findIndex(x => x.id === d.id); if (from < 0) return; const item = h.items.splice(from, 1)[0];
            let to = h.items.findIndex(x => x.id === beforeId); if (to < 0) { h.items.push(item); return; }
            const origTo = to >= from ? to + 1 : to; h.items.splice(from < origTo ? to + 1 : to, 0, item);
        };
        if (t && t.merge && t.el && d.app) { mergeInto(h, d, t); return; }
        if (t && t.dot != null) { const it = h.items.find(x => x.id === d.id); if (it) { it.page = t.dot; if (d.dock) h.dock = h.dock.filter(x => x !== d.id); } window.homePage = t.dot; }
        else if (t && t.el) {
            const tid = t.el.dataset.app || t.el.dataset.w || t.el.dataset.fo, tDock = !!t.el.closest('#desktopDock');
            if (d.dock && tDock) { const f = h.dock.indexOf(d.id); h.dock.splice(f, 1); h.dock.splice(h.dock.indexOf(tid), 0, d.id); }
            else if (!d.dock && tDock) { if (!d.app) uiAlert(d.fo ? '文件夹不能放进 Dock' : '组件不能放进 Dock'); else if (!inDock(d.id)) { if (h.dock.length >= 4) uiAlert('Dock 最多放 4 个'); else h.dock.splice(h.dock.indexOf(tid), 0, d.id); } }
            else if (d.dock && !tDock) { h.dock = h.dock.filter(x => x !== d.id); moveItem(tid); }
            else moveItem(tid);
            const cur = h.items.find(x => x.id === d.id); if (cur) cur.page = window.homePage || 0;
        } else if (t && t.dock) {   // 落在 Dock 的空白处：按落点位置插进去（Dock 里本来就有的，就是调顺序）
            if (!d.app) uiAlert(d.fo ? '文件夹不能放进 Dock' : '组件不能放进 Dock');
            else if (d.dock) { h.dock = h.dock.filter(x => x !== d.id); h.dock.splice(Math.min(t.idx, h.dock.length), 0, d.id); }
            else if (h.dock.length >= 4) uiAlert('Dock 最多放 4 个'); else h.dock.splice(Math.min(t.idx, h.dock.length), 0, d.id);
        } else if (t && t.grid) {   // 落在桌面的空白处：以前这里什么都不做，图标就弹回去了
            if (d.dock) h.dock = h.dock.filter(x => x !== d.id);
            moveAfter(h, d, t.after);
        }
        saveHome(h); window.renderHome();
    }
    window.renderHome();
})();
