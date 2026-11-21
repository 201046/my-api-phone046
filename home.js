/* home.js —— 桌面：编辑模式（拖动排列 / 调整组件大小）+ 奶油风手写点缀 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), desk = $('desktop'); if (!desk) return;
    const Z = ['s', 'half', 'tall', 'wide'], ZL = { s: '小', half: '中', tall: '高', wide: '大' };
    const D = { cloud: 'M6 17h11a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 8 9.4 4 4 0 0 0 6 17z', heart: 'M12 19s-6.5-3.9-6.5-8.6A3.4 3.4 0 0 1 12 8.5a3.4 3.4 0 0 1 6.5 1.9C18.5 15.1 12 19 12 19z', star: 'M12 4l2.1 5 5.4.4-4.1 3.5 1.3 5.3L12 15.4 7.3 18.2l1.3-5.3L4.5 9.4 9.9 9z' };
    let editing = false, dr = null, last = null;
    const origOpenEdit = window.openHomeEdit, origRender = window.renderHome;

    // ---------- 渲染包装 ----------
    window.renderHome = function () {
        if (dr && dr.on) return;
        const g0 = $('desktopGrid'), st0 = g0 ? g0.scrollTop : 0;   // 重排时会先回到网格状态，滚动位置要记着，排完再放回去
        origRender();
        if (g0) g0.classList.remove('free');   // 先回到网格状态，量出每个图标自然的位置
        try { applyPos(); } catch (e) { }
        try { freeLayout(); } catch (e) { try { g0.classList.remove('free'); } catch (_) { } }
        if (g0 && st0) g0.scrollTop = st0;
        if (desk.classList.contains('cream')) cream();
        dots();
        if (editing) decorate();
        try { selfCheck(); } catch (e) { }
        try { if (window.DKP) DKP.afterRender(); } catch (e) { }
    };
    // 自检：桌面可见、本页有图标，却一个都看不见（量错位置被存了下来 / 图层没画出来）→ 清掉本页记的位置重排一次，并强制重绘
    let scTry = 0;
    function selfCheck() {
        const g = $('desktopGrid'); if (!g || desk.classList.contains('hidden') || (dr && dr.on) || editing) return;
        const icons = Array.from(g.querySelectorAll('[data-app],[data-fo]')); if (!icons.length) { scTry = 0; return; }
        const gr = g.getBoundingClientRect(); if (!gr.width) return;
        // v158：「看得见」= 在桌面内容范围内（窗口矮、图标在下面要滑才看得到，也算在内容里）。以前只认当前屏幕里的：
        // 窗口刚好矮一截（App 内置浏览器工具栏没收起来 / 刚从主屏幕打开）时，图标都在屏幕下面，就被当成「全丢了」，
        // 把这一页记的位置整页清掉重排并存盘——所以更新后第一页只剩一个测一测、要手动重新排版才回得来。
        const seen = icons.some(n => { const r = n.getBoundingClientRect(), t = r.top - gr.top + g.scrollTop; return r.width > 0 && r.height > 0 && t + r.height > 2 && t < Math.max(g.scrollHeight, g.clientHeight) - 2 && r.right > gr.left && r.left < gr.right; });
        if (seen) { scTry = 0; return; }
        if (scTry >= 1) return; scTry++;
        const h = getHome(), pg = window.homePage || 0; h.items.forEach(i => { if ((i.page || 0) === pg && i.t !== 'w') { delete i.fx; delete i.fy; delete i.chk; delete i.gr; delete i.gc; } }); saveHome(h);
        setTimeout(() => { if (!(dr && dr.on)) window.renderHome(); }, 30);
    }
    function repaint() { const g = $('desktopGrid'); if (!g || desk.classList.contains('hidden')) return; g.style.transform = 'translateZ(0)'; void g.offsetHeight; g.style.transform = ''; }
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
    function tidy() {   // 整理：清掉这一页手动摆的位置，图标按顺序自动靠前排好
        uiConfirm('把这一页的图标自动排整齐吗？（会清掉你手动摆的位置）').then(ok => { if (!ok) return; const h = getHome(), p = window.homePage || 0; h.items.forEach(i => { if ((i.page || 0) === p) { delete i.gr; delete i.gc; delete i.fx; delete i.fy; delete i.chk; } }); saveHome(h); window.renderHome(); });
    }
    window.__homeTidy = tidy;
    function delPage() {
        const h = getHome(); if (h.pages <= 1) return; const p = window.homePage || 0;
        uiConfirm('删除这一页吗？页面上的内容会移到前一页。').then(ok => { if (!ok) return; const hh = getHome(); hh.items.forEach(i => { if (i.page === p) { i.page = Math.max(0, p - 1); delete i.gr; delete i.gc; delete i.fx; delete i.fy; } else if (i.page > p) i.page--; }); hh.pages--; saveHome(hh); window.homePage = Math.max(0, p - 1); window.renderHome(); });
    }
    // 左右滑动切页（非编辑模式）：手指跟着走，松手后超过一定距离就翻页
    // v169：翻页只看「整个手势的位移」，不再依赖开头几个像素定下来的方向锁。
    //   旧写法：手指刚动 6px 时就把方向锁死，拇指斜着起手（很常见）就被锁成「竖滑」，之后再怎么横着滑都不翻页；
    //   而且浏览器（小米浏览器等）中途把手势抢走发 touchcancel 时，没锁成横滑的也会被直接丢掉。
    (function () {
        let sx = 0, sy = 0, lx = 0, ly = 0, t0 = 0, sc0 = 0, on = false, lock = 0, blocked = false, lastGo = 0; const g = () => $('desktopGrid');
        const dbg = (() => { try { if (/[?&]swdbg=1/.test(location.search)) localStorage.setItem('xsj_swdbg', '1'); if (/[?&]swdbg=0/.test(location.search)) localStorage.removeItem('xsj_swdbg'); return localStorage.getItem('xsj_swdbg') === '1'; } catch (e) { return false; } })();
        const cnt = { ts: 0, tm: 0, te: 0, tc: 0, pd: 0, pm: 0, pu: 0, pc: 0 }; let box = null, last = '';
        const show = (tag) => { if (!dbg) return; if (!box) { box = document.createElement('div'); box.style.cssText = 'position:absolute;left:6px;top:46px;z-index:99999;background:rgba(0,0,0,.72);color:#9f9;font:10px/1.4 monospace;padding:4px 6px;border-radius:6px;pointer-events:none;white-space:pre'; desk.appendChild(box); } if (tag) last = tag; box.textContent = 'touch s/m/e/c ' + cnt.ts + '/' + cnt.tm + '/' + cnt.te + '/' + cnt.tc + '\npointer d/m/u/c ' + cnt.pd + '/' + cnt.pm + '/' + cnt.pu + '/' + cnt.pc + '\ndx ' + Math.round(lx - sx) + ' dy ' + Math.round(ly - sy) + ' lock ' + lock + '\n' + last; };
        const horiz = (dx, dy, min) => Math.abs(dx) > min && Math.abs(dx) > Math.abs(dy) * 1.2;
        const scrolled = () => { const el = g(); return !!el && Math.abs(el.scrollTop - sc0) > 3; };
        const flip = (dx, why) => { const n = Date.now(); if (n - lastGo < 350) return; lastGo = n; show(why + ' -> go ' + (dx < 0 ? 'next' : 'prev')); go((window.homePage || 0) + (dx < 0 ? 1 : -1)); };
        const begin = (x, y, tgt) => { if (tgt && tgt.closest && tgt.closest('#hmFolder,#hmBar,.dock,.hm-x,.hm-sz')) return; sx = x; sy = y; lx = x; ly = y; t0 = Date.now(); sc0 = g() ? g().scrollTop : 0; on = true; lock = 0; blocked = false; show('begin'); };
        const move = (x, y) => {
            if (!on) return; if (dr && dr.held) { blocked = true; on = false; g().style.transition = 'transform .2s ease'; g().style.transform = ''; return; }
            lx = x; ly = y; const dx = x - sx, dy = y - sy;
            if (lock !== 1 && !scrolled() && horiz(dx, dy, 10)) lock = 1;           // 只要横向明显占优就算横滑（随时可以从「竖」改判成「横」）
            else if (!lock && Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx) * 1.6) lock = 2;
            if (lock === 1) { const h = getHome(), p = window.homePage || 0, edge = (dx > 0 && p === 0) || (dx < 0 && p >= h.pages - 1); g().style.transition = 'none'; g().style.transform = 'translateX(' + (dx * (edge ? .18 : .55)) + 'px)'; }
            show();
        };
        const finish = (x, y, why, minX) => {
            if (!on) return; on = false; const dx = x - sx, dy = y - sy; const el = g(); el.style.transition = 'transform .2s ease'; el.style.transform = '';
            if (blocked || (dr && dr.on) || scrolled()) { show(why + ' ignored'); return; }
            const fast = Date.now() - t0 < 320 && horiz(dx, dy, 28);                 // 快速轻扫：距离短一点也算
            if (horiz(dx, dy, minX) || fast) flip(dx, why); else show(why + ' short dx' + Math.round(dx));
        };
        const pt = (e) => (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]) || null;
        desk.addEventListener('touchstart', (e) => { cnt.ts++; const p = e.touches[0]; begin(p.clientX, p.clientY, e.target); }, { passive: true });
        desk.addEventListener('touchmove', (e) => { cnt.tm++; const p = e.touches[0]; move(p.clientX, p.clientY); if (lock === 1 && e.cancelable) e.preventDefault(); }, { passive: false });
        desk.addEventListener('touchend', (e) => { cnt.te++; const p = pt(e); finish(p ? p.clientX : lx, p ? p.clientY : ly, 'touchend', 40); }, { passive: true });
        // 部分浏览器（小米浏览器等）横滑到一半会发 touchcancel：用最后一次的位置照常判断
        desk.addEventListener('touchcancel', () => { cnt.tc++; finish(lx, ly, 'touchcancel', 34); }, { passive: true });
        // 指针事件当备份（触摸事件没送到时也能翻页）；on 标记保证同一次手势只翻一次
        desk.addEventListener('pointerdown', (e) => { cnt.pd++; if (!on) begin(e.clientX, e.clientY, e.target); });
        desk.addEventListener('pointermove', (e) => { cnt.pm++; if (on) move(e.clientX, e.clientY); });
        desk.addEventListener('pointerup', (e) => { cnt.pu++; finish(e.clientX, e.clientY, 'pointerup', 40); });
        desk.addEventListener('pointercancel', () => { cnt.pc++; finish(lx, ly, 'pointercancel', 34); }, { passive: true });
        desk.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) < 30) return; go((window.homePage || 0) + (e.deltaX > 0 ? 1 : -1)); }, { passive: true });
    })();
    // ---------- 防误退：via 等浏览器会把「从屏幕左边缘右滑」当成「后退」，在桌面右滑回第一页时一不小心就整个退出去了 ----------
    // 做法：桌面上多垫一格历史记录，后退手势只会用掉这一格（页面纹丝不动）。第 2 页起，后退 = 回上一页；
    // 第 1 页：第一次只轻轻弹一下，1.5 秒内再来一次才真的放行退出。打开别的应用时不拦，行为和以前一样。
    (function () {
        if (!window.history || !history.pushState) return;
        let armed = false, lastBack = 0, passing = false;
        const hidden = () => desk.classList.contains('hidden');
        function arm() { if (armed || passing) return; try { history.pushState({ xsjGuard: 1 }, '', location.href); armed = true; } catch (e) { } }
        function bounce() { const g = $('desktopGrid'); if (!g) return; g.style.transition = 'transform .16s ease'; g.style.transform = 'translateX(14px)'; setTimeout(() => { g.style.transform = ''; }, 160); }
        window.addEventListener('popstate', () => {
            if (!armed) return; armed = false;
            if (hidden()) { passing = true; try { history.back(); } catch (e) { } return; }   // 在别的应用里：照旧，继续往后退
            const now = Date.now(), p = window.homePage || 0;
            if (p > 0) { go(p - 1); lastBack = 0; arm(); return; }
            if (now - lastBack < 1500) { passing = true; try { history.back(); } catch (e) { } return; }
            lastBack = now; bounce(); arm();
        });
        new MutationObserver(() => { if (!hidden()) arm(); }).observe(desk, { attributes: true, attributeFilter: ['class'] });
        arm();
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

    // ---------- 长按桌面不选中文字 / 不弹系统「拷贝 查询 翻译」菜单 ----------
    // 长按进编辑模式时图标会被重新画一遍，手指按着的那个元素没了，iOS 就改成「选中附近的文字」。这里直接不让桌面出现选区。
    (function () {
        const shown = () => !desk.classList.contains('hidden');
        const okTarget = (t) => { const el = t && (t.nodeType === 1 ? t : t.parentElement); return !!(el && el.closest && el.closest('input,textarea,[contenteditable="true"]')); };
        document.addEventListener('selectstart', (e) => { if (shown() && !okTarget(e.target)) e.preventDefault(); }, true);
        document.addEventListener('selectionchange', () => { if (!shown()) return; try { const s = window.getSelection(); if (s && !s.isCollapsed && !okTarget(document.activeElement)) s.removeAllRanges(); } catch (e) { } });
        desk.addEventListener('contextmenu', (e) => { if (!okTarget(e.target)) e.preventDefault(); });
    })();

    // ---------- 编辑模式 ----------
    function bar() {
        let b = $('hmBar');
        if (!b) {
            b = document.createElement('div'); b.id = 'hmBar'; b.className = 'hm-bar hidden';
            b.innerHTML = '<span>长按图标后可以拖到任意位置 · 叠到图标上合并成文件夹 · 拖到边缘换页</span><button id="hmAdd">＋组件</button><button id="hmDelPg">删本页</button><button id="hmTidy">排版</button><button id="hmMore">更多</button><button id="hmDone">完成</button>';
            (desk.parentElement || desk).appendChild(b); $('hmDone').onclick = exit; $('hmDelPg').onclick = delPage; $('hmTidy').onclick = () => { if (window.DKP) DKP.openLayout(); else tidy(); }; $('hmMore').onclick = () => { exit(); origOpenEdit(); }; $('hmAdd').onclick = () => { if (window.CW) window.CW.openAdd(); };
        }
        return b;
    }
    function enter() { if (desk.classList.contains('hidden')) { origOpenEdit(); return; } editing = true; desk.classList.add('editing'); bar().classList.remove('hidden'); window.renderHome(); try { const s = window.getSelection(); if (s) s.removeAllRanges(); } catch (e) { } }
    function exit() { editing = false; dr = null; desk.classList.remove('editing'); bar().classList.add('hidden'); window.renderHome(); }
    window.openHomeEdit = enter;
    new MutationObserver(() => { if (editing && desk.classList.contains('hidden')) { editing = false; desk.classList.remove('editing'); bar().classList.add('hidden'); } }).observe(desk, { attributes: true, attributeFilter: ['class'] });

    function decorate() {
        desk.querySelectorAll('.hw[data-w]').forEach(el => { const it = (getHome().items.find(x => x.id === el.dataset.w)) || {}; el.insertAdjacentHTML('beforeend', '<button class="hm-x" data-act="del">✕</button>' + (it.kind === 'custom' ? '<button class="hm-sz" data-act="design">✎ 设计</button>' : /^art_/.test(it.kind) ? ((it.kind === 'art_post' || it.kind === 'art_glass') ? '<button class="hm-sz" data-act="size" style="display:block!important">' + (it.sk ? Math.round(it.sk * 100) + '%' : '缩放') + ' ⤢</button>' : '') : '<button class="hm-sz" data-act="size">' + ((it.sw || it.sh) ? '自定义' : ZL[it.size || 'half']) + ' ⤢</button>')); });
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
        if (act === 'size' && it && window.DKP) { DKP.sizePanel(id); return; }
        if (act === 'size' && it) { const i = Z.indexOf(it.size || 'half'); it.size = Z[(i + 1) % Z.length]; delete it.sw; delete it.sh; it.chk = 1; }   // chk：大小变了，下次排版时如果压到别的图标就自动挪开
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
        if (!dr.held) { const d0 = dr; d0.t = setTimeout(() => { if (dr === d0) { d0.held = true; el.classList.add('hm-hold'); try { navigator.vibrate && navigator.vibrate(8); } catch (_) {} } }, 200); }
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
    });
    function aim(e) {
        dr.el.style.pointerEvents = 'none'; const x = document.elementFromPoint(e.clientX, e.clientY); dr.el.style.pointerEvents = '';
        if (!x) return null; const dt = x.closest('.hm-dot'); if (dt) return { dot: +dt.dataset.pg }; const it = x.closest('[data-app],[data-w],[data-fo]');
        if (it && it !== dr.el) {
            if (dr.app && (it.dataset.app || it.dataset.fo) && !it.closest('#desktopDock')) { const r = (it.querySelector('.icon-bg') || it).getBoundingClientRect(); if (e.clientX > r.left + r.width * .2 && e.clientX < r.right - r.width * .2 && e.clientY > r.top + r.height * .2 && e.clientY < r.bottom - r.height * .2) return { el: it, merge: true }; }
            if (!it.closest('#desktopDock')) { if (isFree()) return { free: true }; const gi = slotGrid(e); if (gi.cell) return gi; }
            return { el: it };
        }
        if (x.closest('#desktopDock')) return slotDock(e);
        if (x.closest('#desktopGrid')) return isFree() ? { free: true } : slotGrid(e);
        // 落在桌面左右的留白 / 格子与页点之间的空隙：只要在网格的高度范围内，一样当作放在桌面空白处
        const g = $('desktopGrid').getBoundingClientRect();
        if (e.clientY >= g.top && e.clientY <= g.bottom && !x.closest('#hmBar,#hmDots,.hm-dots,#hmFolder')) return isFree() ? { free: true } : slotGrid(e);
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
    /*PURE2-START*/
    // ===== 格子定位：每个图标可以记住自己在第几行第几列（gr / gc），没记的照旧按顺序自动排 =====
    const COLS = 4;
    const hit = (o, r, c, w) => o.r === r && c < o.c + o.w && o.c < c + w;
    function findFree(occ, w, r, c) {   // 从 (r,c) 往后找第一个放得下的空格；找不到再从头找
        for (let rr = r; rr < r + 14; rr++) for (let cc = (rr === r ? c : 0); cc <= COLS - w; cc++) if (!occ.some(o => hit(o, rr, cc, w))) return { r: rr, c: cc };
        for (let rr = 0; rr < r; rr++) for (let cc = 0; cc <= COLS - w; cc++) if (!occ.some(o => hit(o, rr, cc, w))) return { r: rr, c: cc };
        return { r: r + 14, c: 0 };
    }
    // occ：本页其他图标 [{id,r,c,w}]；d：拖着的 {id,w,origin}。返回所有需要写回的位置（含被挤开的）
    function placeCell(occ, d, r, c) {
        const w = d.w; c = Math.max(0, Math.min(COLS - w, c)); r = Math.max(0, Math.min(40, r));
        const list = occ.map(o => Object.assign({}, o)), blockers = list.filter(o => hit(o, r, c, w)); let me = { id: d.id, r: r, c: c };
        if (!blockers.length) { /* 空格：直接放 */ }
        else if (blockers.length === 1 && blockers[0].w === w && d.origin) { blockers[0].r = d.origin.r; blockers[0].c = d.origin.c; }   // 一对一：互换位置
        else if (blockers.some(b => b.w > 1)) { const f = findFree(list, w, r, c); me = { id: d.id, r: f.r, c: f.c }; }              // 压在大组件上：组件不动，图标去最近的空格
        else { const rest = list.filter(o => blockers.indexOf(o) < 0).concat([{ id: d.id, r: r, c: c, w: w }]); blockers.forEach(b => { const f = findFree(rest, b.w, r, c); b.r = f.r; b.c = f.c; rest.push(b); }); }   // 其余：被压住的往后挤开
        return [me].concat(list.map(o => ({ id: o.id, r: o.r, c: o.c })));
    }
    // 几何：由网格的列宽 / 行高 / 间距，把坐标换成第几列、第几行（行不够时按一行的高度往下延伸）
    function colAtP(cols, cg, left, x) { let edge = left; for (let i = 0; i < cols.length; i++) { edge += cols[i] + (i < cols.length - 1 ? cg / 2 : 1e9); if (x < edge) return i; edge += cg / 2; } return cols.length - 1; }
    function rowTopP(rows, rg, rowH, top, r) { let y = top; for (let i = 0; i < r; i++) y += (i < rows.length ? rows[i] : rowH) + rg; return y; }
    function rowAtP(rows, rg, rowH, top, y, rMax) { for (let r = 0; r < rMax; r++) { const b = rowTopP(rows, rg, rowH, top, r) + (r < rows.length ? rows[r] : rowH) + rg / 2; if (y < b) return r; } return rMax; }
    /*PURE2-END*/
    function geo() {
        const g = $('desktopGrid'); if (!g) return null; const cs = getComputedStyle(g), b = g.getBoundingClientRect();
        const cols = (cs.gridTemplateColumns || '').split(/\s+/).map(parseFloat).filter(n => n > 0);
        if (cols.length !== COLS) return null;
        const rows = (cs.gridTemplateRows || '').split(/\s+/).map(parseFloat).filter(n => n > 0), cg = parseFloat(cs.columnGap) || 0, rg = parseFloat(cs.rowGap) || 0;
        const left = b.left + g.clientLeft + (parseFloat(cs.paddingLeft) || 0), top = b.top + g.clientTop + (parseFloat(cs.paddingTop) || 0) - g.scrollTop;
        const rowH = parseFloat(g.style.getPropertyValue('--hm-row')) || 80, vis = Math.floor(g.clientHeight / (rowH + rg)) - 1;
        return { g, cols, rows, cg, rg, left, top, rowH, rMax: Math.min(11, Math.max(rows.length, vis)) };
    }
    const colAt = (G, x) => colAtP(G.cols, G.cg, G.left, x), rowAt = (G, y) => rowAtP(G.rows, G.rg, G.rowH, G.top, y, G.rMax);
    const spanOfEl = (G, n) => Math.max(1, Math.min(COLS, Math.round((n.offsetWidth + G.cg) / (G.cols[0] + G.cg))));
    function posOf(G, n) {   // 一个图标 / 组件现在占的格子（用它第一格的中心点来判断）
        const r = n.getBoundingClientRect(), w = spanOfEl(G, n), pitch = G.cols[0] + G.cg;
        return { r: rowAt(G, r.top + r.height / 2), c: Math.min(COLS - w, colAt(G, r.left + r.width / 2 - (w - 1) * pitch / 2)), w: w };
    }
    function readOcc(excl) {
        const G = geo(); if (!G) return null; const out = [];
        Array.from(G.g.children).forEach(n => { if (n === excl || !n.matches || !n.matches('[data-app],[data-w],[data-fo]') || !n.getBoundingClientRect().width) return; const p = posOf(G, n); p.id = n.dataset.app || n.dataset.w || n.dataset.fo; out.push(p); });
        return out;
    }
    function originOf(el) { try { const G = geo(); return G ? posOf(G, el) : null; } catch (_) { return null; } }
    function cellTarget() {   // 手里的图标现在「压」在哪一格
        try {
            const G = geo(); if (!G) return null; const el = dr.el, R = el.getBoundingClientRect(), w = spanOfEl(G, el), pitch = G.cols[0] + G.cg;
            const x0 = R.left + R.width / 2 - (w - 1) * pitch / 2, y0 = R.top + Math.min(R.height, G.rowH * 1.07) / 2;
            return { r: rowAt(G, y0), c: Math.max(0, Math.min(COLS - w, colAt(G, x0))), w: w };
        } catch (_) { return null; }
    }
    // 渲染后：把记下位置的图标放到自己的格子；撞格子 / 超出的当作没记位置，照旧自动排（不会叠在一起）
    function applyPos() {
        const g = $('desktopGrid'); if (!g) return;
        const a = g.querySelector('.app-icon'), ib = a && a.querySelector('.icon-bg'), sp = a && a.querySelector('span');
        if (ib && sp) { const hh = Math.ceil(sp.offsetTop + sp.offsetHeight - ib.offsetTop); if (hh > 40 && hh < 160 && g.style.getPropertyValue('--hm-row') !== hh + 'px') g.style.setProperty('--hm-row', hh + 'px'); }
        const pg = window.homePage || 0, by = {}; getHome().items.forEach(i => { if ((i.page || 0) === pg) by[i.id] = i; });
        const taken = [];
        Array.from(g.children).forEach(el => {
            const it = by[el.dataset.app || el.dataset.w || el.dataset.fo]; if (!it || it.gr == null || it.gc == null) return;
            const m = /span\s+(\d+)/.exec(getComputedStyle(el).gridColumnStart || ''), w = m ? Math.min(COLS, +m[1]) : 1;
            const r = Math.max(0, Math.min(40, it.gr | 0)); let c = Math.max(0, it.gc | 0); if (c + w > COLS) c = COLS - w;
            if (taken.some(o => hit(o, r, c, w))) return;
            taken.push({ r: r, c: c, w: w }); el.style.gridRow = String(r + 1); el.style.gridColumn = (c + 1) + ' / span ' + w;
        });
    }
    function itemsOf(root) { return Array.from(root.children).filter(n => n !== dr.el && n.matches && n.matches('[data-app],[data-w],[data-fo]')).map(n => ({ n, id: n.dataset.app || n.dataset.w || n.dataset.fo, r: n.getBoundingClientRect() })).filter(o => o.r.width); }
    function slotGrid(e) { const list = itemsOf($('desktopGrid')), a = pickAfter(list, e.clientX, e.clientY), t = { grid: true, after: a ? a.id : null, anchor: a ? a.n : null, first: list[0] ? list[0].n : null }; const cell = dr && dr.on ? cellTarget() : null; if (cell) t.cell = cell; return t; }
    function slotDock(e) { const list = itemsOf($('desktopDock')), i = dockIndex(list, e.clientX); return { dock: true, idx: i, prev: list[i - 1] ? list[i - 1].n : null, next: list[i] ? list[i].n : null }; }
    // 落点提示：一根小竖条，告诉你松手后会插在哪里
    function insBar(t) {
        let b = desk.querySelector('.hm-ins');
        if (!t || (!t.grid && !t.dock)) { if (b) b.style.display = 'none'; return; }
        const box = (n) => { const r = (n.querySelector('.icon-bg') || n).getBoundingClientRect(); return r; };
        let ref = null, left = 0; const dk = desk.getBoundingClientRect();
        if (t.grid && t.cell) {   // 格子定位：画一个虚线框，框住松手后会落的那一格
            const G = geo(); if (G) {
                const c = t.cell, x = G.left + G.cols.slice(0, c.c).reduce((a, q) => a + q + G.cg, 0), wd = G.cols.slice(c.c, c.c + c.w).reduce((a, q) => a + q, 0) + (c.w - 1) * G.cg, y = rowTopP(G.rows, G.rg, G.rowH, G.top, c.r), hh = (dr && dr.app || dr && dr.fo) ? G.rowH : Math.min(dr ? dr.el.offsetHeight : G.rowH, G.rowH * 2);
                if (!b) { b = document.createElement('i'); desk.appendChild(b); } b.className = 'hm-ins box';
                b.style.cssText = 'display:block;left:' + (x - dk.left) + 'px;top:' + (y - dk.top) + 'px;width:' + wd + 'px;height:' + hh + 'px'; return;
            }
        }
        if (t.grid) { if (t.anchor) { ref = box(t.anchor); left = ref.right + 4; } else if (t.first) { ref = box(t.first); left = ref.left - 6; } }
        else { if (t.prev) { ref = box(t.prev); left = ref.right + 4; } else if (t.next) { ref = box(t.next); left = ref.left - 6; } }
        if (!ref) { if (b) b.style.display = 'none'; return; }
        if (!b) { b = document.createElement('i'); desk.appendChild(b); } b.className = 'hm-ins';
        b.style.cssText = 'display:block;left:' + (left - dk.left) + 'px;top:' + (ref.top - dk.top) + 'px;height:' + ref.height + 'px';
    }
    function mark(t) { desk.querySelectorAll('.hm-over,.hm-merge').forEach(x => x.classList.remove('hm-over', 'hm-merge')); insBar(t); if (!t) return; if (t.el) t.el.classList.add(t.merge ? 'hm-merge' : 'hm-over'); else if (t.dot != null) { const d = desk.querySelector('.hm-dot[data-pg="' + t.dot + '"]'); if (d) d.classList.add('hm-over'); } }
    desk.addEventListener('pointermove', (e) => {
        if (!dr) return; const dx = e.clientX - dr.sx, dy = e.clientY - dr.sy;
        if (!dr.held) {   // 还没按够时间就动了 = 想滚动页面。图标上 touch-action 是 none（浏览器不会再抢手势把拖动取消掉），所以上下滚动由这里自己来
            if (dr.pan || Math.hypot(dx, dy) > 12) { clearTimeout(dr.t); dr.pan = true; const g = $('desktopGrid'); if (!dr.dock && g && g.scrollHeight > g.clientHeight + 2 && Math.abs(dy) >= Math.abs(dx) * .6) g.scrollTop = (dr.st0 || 0) - dy; }
            return;
        }
        if (!dr.on) { if (Math.hypot(dx, dy) < 8) return; dr.on = true; { const gg = $('desktopGrid'); dr.maxSc = dr.dock || !gg ? 0 : Math.max(0, gg.scrollHeight - gg.clientHeight); } if (!dr.dock) dr.origin = originOf(dr.el); dr.el.classList.remove('hm-hold'); dr.el.classList.add('hm-drag'); }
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
        if (!dr || dr.dock || !(dr.maxSc > 2)) { asV = 0; return; }
        const r = g.getBoundingClientRect(), tz = r.top + 84, bz = r.bottom - 56;
        asV = e.clientY < tz ? -Math.min(14, (tz - e.clientY) / 5 + 2) : (e.clientY > bz && e.clientY <= r.bottom + 4) ? Math.min(14, (e.clientY - bz) / 4 + 2) : 0;
        if ((asV > 0 && g.scrollTop >= dr.maxSc - 1) || (asV < 0 && g.scrollTop <= 0)) asV = 0;
        if (asV && !asT) asT = requestAnimationFrame(tick);
    }
    function tick() {
        asT = 0; if (!dr || !dr.on || !asV) return; const g = $('desktopGrid'), b = g.scrollTop; g.scrollTop = Math.max(0, Math.min(b + asV, dr.maxSc || 0));
        if (g.scrollTop === b) { asV = 0; return; }
        if (asE) place(asE); asT = requestAnimationFrame(tick);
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
        const it = h.items.find(x => x.id === dr.id); if (!it) return; it.page = np; delete it.gr; delete it.gc; delete it.fx; delete it.fy; if (dr.dock) h.dock = h.dock.filter(x => x !== dr.id); saveHome(h); window.homePage = np;
        const keep = dr; dr = null; window.renderHome();
        const el = desk.querySelector('[data-app="' + keep.id + '"],[data-w="' + keep.id + '"],[data-fo="' + keep.id + '"]'); if (!el) return;
        const rc = el.getBoundingClientRect(); dr = { el, id: keep.id, app: keep.app, fo: keep.fo, dock: false, sx: rc.left + rc.width / 2, sy: rc.top + rc.height / 2, on: true, held: true, pid: keep.pid, st0: $('desktopGrid').scrollTop, maxSc: Math.max(0, $('desktopGrid').scrollHeight - $('desktopGrid').clientHeight) };
        el.classList.add('hm-drag'); el.style.transform = 'translate(' + (e.clientX - dr.sx) + 'px,' + (e.clientY - dr.sy) + 'px) scale(1.07)'; try { el.setPointerCapture(keep.pid); } catch (_) {}
        edgeDir = 0; uiAlert('第 ' + (np + 1) + ' 页', 700);
    }
    function finish(e) {
        clearTimeout(edgeT); edgeDir = 0; stopScroll();
        if (!dr) return; const d = dr, t = d.on ? aim(e) : null; mark(null); clearTimeout(d.t); d.el.classList.remove('hm-hold');
        if (!d.on) { dr = null; return; }
        d.rect = d.el.getBoundingClientRect(); d.el.classList.remove('hm-drag'); d.el.style.transform = ''; dr = null; dragEndAt = Date.now(); commit(d, t);
    }
    desk.addEventListener('pointerup', finish); desk.addEventListener('touchmove', (e) => { if (dr && dr.held && e.cancelable) e.preventDefault(); }, { passive: false });
    desk.addEventListener('pointercancel', () => { stopScroll(); if (dr) { clearTimeout(dr.t); dr.el.classList.remove('hm-hold'); dr.el.classList.remove('hm-drag'); dr.el.style.transform = ''; dr = null; mark(null); } });
    function mergeInto(h, d, t) {
        const tid = t.el.dataset.app || t.el.dataset.fo, isFo = !!t.el.dataset.fo, pg = window.homePage || 0;
        h.items = h.items.filter(x => !(x.t === 'a' && x.id === d.id)); h.dock = h.dock.filter(x => x !== d.id); h.hidden = h.hidden.filter(x => x !== d.id);
        if (isFo) { const f = h.items.find(x => x.id === tid && x.t === 'f'); if (f && f.apps.indexOf(d.id) < 0) { if (f.apps.length >= 12) { uiAlert('文件夹最多放 12 个应用'); return; } f.apps.push(d.id); } saveHome(h); window.renderHome(); uiAlert('已放进「' + ((f && f.name) || '文件夹') + '」', 1200); return; }
        const i = h.items.findIndex(x => x.t === 'a' && x.id === tid); if (i < 0) { saveHome(h); window.renderHome(); return; }
        const f = { t: 'f', id: 'fo' + Date.now().toString(36), name: '文件夹', apps: [tid, d.id], page: h.items[i].page || pg, gr: h.items[i].gr, gc: h.items[i].gc, fx: h.items[i].fx, fy: h.items[i].fy };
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
        const h = getHome(); const inDock = (id) => h.dock.includes(id), pg = window.homePage || 0;
        // 先把本页所有图标现在的格子记下来（别的图标不会因为你放了一个东西就乱跑）；没成功放下就回到原来的格子
        let occ = null; try { occ = readOcc(d.el); } catch (_) { }
        const setPos = (id, r, c) => { const it = h.items.find(x => x.id === id && (id === d.id || (x.page || 0) === pg)); if (it) { it.gr = r; it.gc = c; } };
        if (occ) { occ.forEach(o => setPos(o.id, o.r, o.c)); if (d.origin) setPos(d.id, d.origin.r, d.origin.c); }
        const moveItem = (beforeId) => {
            const from = h.items.findIndex(x => x.id === d.id); if (from < 0) return; const item = h.items.splice(from, 1)[0];
            let to = h.items.findIndex(x => x.id === beforeId); if (to < 0) { h.items.push(item); return; }
            const origTo = to >= from ? to + 1 : to; h.items.splice(from < origTo ? to + 1 : to, 0, item);
        };
        if (t && t.merge && t.el && d.app) { mergeInto(h, d, t); return; }
        if (t && t.dot != null) { const it = h.items.find(x => x.id === d.id); if (it) { it.page = t.dot; delete it.gr; delete it.gc; delete it.fx; delete it.fy; if (d.dock) h.dock = h.dock.filter(x => x !== d.id); } window.homePage = t.dot; }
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
        } else if (t && t.free) {   // 自由摆放：松手的地方就是它的位置（不吸附格子）
            if (d.dock) h.dock = h.dock.filter(x => x !== d.id);
            const cur = h.items.find(x => x.id === d.id), P = freeDrop(d);
            if (cur && P) { cur.page = pg; cur.fx = P.fx; cur.fy = P.fy; delete cur.gr; delete cur.gc; delete cur.chk; }
        } else if (t && t.grid) {   // 落在桌面上：有格子信息就按格子放，没有（读不到布局）就退回「按顺序插」
            if (d.dock) h.dock = h.dock.filter(x => x !== d.id);
            if (t.cell && occ) { placeCell(occ, { id: d.id, w: t.cell.w, origin: d.origin }, t.cell.r, t.cell.c).forEach(o => setPos(o.id, o.r, o.c)); const cur = h.items.find(x => x.id === d.id); if (cur) cur.page = pg; }
            else { const cur = h.items.find(x => x.id === d.id); if (cur) { delete cur.gr; delete cur.gc; } moveAfter(h, d, t.after); }
        }
        saveHome(h); window.renderHome();
    }
    // ===== 自由摆放：图标 / 组件不再吸附格子，想放哪就放哪 =====
    // 每个图标记 fx（左边缘占桌面内容宽度的比例）和 fy（离内容顶部的像素），所以换屏幕宽度也不会跑偏。
    // 没记位置的（新装的应用 / 新加的组件 / 刚整理过）：先看自然排的位置有没有被占，没被占就放那里，被占了就找最靠前的空位。
    const isFree = () => { const g = $('desktopGrid'); return !!(g && g.classList.contains('free')); };
    const FPAD = 4;   // 判断「压住」时每边让出的缓冲（图标框比图标本身宽一点）
    const fHit = (a, b) => a.x + FPAD < b.x + b.w - FPAD && b.x + FPAD < a.x + a.w - FPAD && a.y + FPAD < b.y + b.h - FPAD && b.y + FPAD < a.y + a.h - FPAD;
    const fFree = (rs, q) => !rs.some(o => fHit(q, o));
    /*PURE3-START*/
    // 在 rs（已占的矩形）之外，找离 (x,y) 最近的、放得下 w×h 的位置；cw 是内容宽度
    function nearSpot(rs, x, y, w, h, cw) {
        const cx = (v) => Math.max(0, Math.min(cw - w, v)), cy = (v) => Math.max(0, v);
        const q0 = { x: cx(x), y: cy(y), w: w, h: h }; if (fFree(rs, q0)) return q0;
        for (let R = 8; R <= 640; R += 8) {
            let best = null, bd = 1e9;
            const tryAt = (dx, dy) => { const q = { x: cx(x + dx), y: cy(y + dy), w: w, h: h }, d = Math.hypot(q.x - x, q.y - y); if (d < bd && fFree(rs, q)) { best = q; bd = d; } };
            for (let k = -R; k <= R; k += 8) { tryAt(k, -R); tryAt(k, R); if (k > -R && k < R) { tryAt(-R, k); tryAt(R, k); } }
            if (best) return best;
        }
        return { x: cx(x), y: Math.max.apply(null, [0].concat(rs.map(o => o.y + o.h))) + 8, w: w, h: h };
    }
    // 从最上面一行开始，从左到右找第一个放得下的空位
    function firstSpot(rs, w, h, cw) {
        const bottom = Math.max.apply(null, [0].concat(rs.map(o => o.y + o.h)));
        for (let y = 0; y <= bottom + 8; y += 8) for (let x = 0; x <= cw - w; x += 8) { const q = { x: x, y: y, w: w, h: h }; if (fFree(rs, q)) return q; }
        return { x: 0, y: bottom + 8, w: w, h: h };
    }
    /*PURE3-END*/
    // 没记过位置、自然位置又被占了的图标：对齐到图标的格子里找最靠前的空位（以前按 8px 一档乱找，会停在两格中间）
    function gridSpot(rs, w, h, cw, cg, rg) {
        if (!(cw > 0) || !(w > 0)) return null;
        const n = COLS, colW = (cw - (n - 1) * cg) / n; if (!(colW > 0)) return null;
        const xs = []; for (let i = 0; i < n; i++) { const x = Math.round(i * (colW + cg)); if (x + w <= cw + 2) xs.push(Math.max(0, Math.min(cw - w, x))); }
        if (!xs.length) return null;
        const pitch = Math.max(h, parseFloat($('desktopGrid').style.getPropertyValue('--hm-row')) || 0) + rg, same = rs.filter(o => Math.abs(o.h - h) <= 3), ys = {};
        same.forEach(o => { ys[Math.round(o.y)] = 1; });
        const bottom = Math.max.apply(null, [0].concat(rs.map(o => o.y + o.h)));
        let y0 = same.length ? Math.min.apply(null, same.map(o => o.y)) : 0; for (let y = y0; y <= bottom + pitch; y += pitch) ys[Math.round(y)] = 1;
        const rows = Object.keys(ys).map(Number).sort((a, b) => a - b);
        for (let i = 0; i < rows.length; i++) for (let j = 0; j < xs.length; j++) { const q = { x: xs[j], y: rows[i], w: w, h: h }; if (fFree(rs, q)) return q; }
        return null;
    }
    function freeGeo() {   // 桌面内容区的原点（已减掉滚动量）和宽度
        const g = $('desktopGrid'); if (!g) return null; const r = g.getBoundingClientRect(); if (!r.width) return null;
        const cs = getComputedStyle(g), pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, pt = parseFloat(cs.paddingTop) || 0;
        return { g, pl, pt, cw: Math.max(1, g.clientWidth - pl - pr), ox: r.left + g.clientLeft + pl, oy: r.top + g.clientTop + pt - g.scrollTop };
    }
    const FKIDS = '[data-app],[data-w],[data-fo]';
    function freeLayout() {
        const g = $('desktopGrid'); if (!g || desk.classList.contains('hidden')) return;
        g.classList.remove('free'); Array.from(g.querySelectorAll('.hm-fsp')).forEach(n => n.remove());
        const kids = Array.from(g.children).filter(n => n.matches && n.matches(FKIDS)); if (!kids.length) return;
        kids.forEach(n => { n.style.position = ''; n.style.left = n.style.top = n.style.width = ''; if (n.dataset.fh) { n.style.height = ''; delete n.dataset.fh; }   /* 只清掉排版自己写上去的高度；组件自己的高度（自定义组件的「高度」）要留着 */ if (!n.dataset.w) n.style.alignSelf = 'start'; });
        const G = freeGeo(); if (!G) return; const cw = G.cw;
        const gcs = getComputedStyle(g), CG = parseFloat(gcs.columnGap) || 8, RG = parseFloat(gcs.rowGap) || 14;
        const pg = window.homePage || 0, h = getHome(), by = {}; h.items.forEach(i => { if ((i.page || 0) === pg) by[i.id] = i; });
        // 一次性：旧版本把 MCP 图标记在了两格中间的位置，清掉这个旧位置，让它重新对齐进格子
        let mig = false; if (!h.mcpFix) { h.mcpFix = 1; mig = true; const m = h.items.find(x => x.t === 'a' && x.id === 'mcphub'); if (m) { delete m.fx; delete m.fy; delete m.chk; } }
        try { if (window.DKP) DKP.applySizes(kids, by, cw); } catch (e) { }   // 自定义大小：量位置之前先把宽 / 高写上去
        const L = kids.map(n => { const r = n.getBoundingClientRect(), it = by[n.dataset.app || n.dataset.w || n.dataset.fo]; return { n, it, w: Math.round(r.width), h: Math.round(r.height), nx: r.left - G.ox, ny: r.top - G.oy, widget: !!n.dataset.w }; }).filter(o => o.w > 0 && o.it);
        if (!L.length) return;
        const placed = [], fMaxY = Math.max(900, g.clientHeight * 2.5); let dirty = mig;
        const put = (o, q, save) => { o.x = Math.round(q.x); o.y = Math.round(q.y); placed.push({ x: o.x, y: o.y, w: o.w, h: o.h, wd: !!o.widget }); if (save) { o.it.fx = +(o.x / cw).toFixed(4); o.it.fy = o.y; delete o.it.chk; dirty = true; } };
        // 1) 已经记过位置的，原地不动（超出右边的拉回来）
        // （组件先占位；两个东西记着同一个位置 / 重叠时——比如从 Dock 拿下来、取消隐藏的图标还记着旧位置——先到先得，
        //   后到的那个挪去最近的空位并记下来，不再叠在别人身上，也不会把别人挤走）
        const clash = [];
        L.filter(o => o.it.fx != null && o.it.fy != null && !o.it.chk).sort((a, b) => (b.widget ? 1 : 0) - (a.widget ? 1 : 0)).forEach(o => { const q = { x: Math.max(0, Math.min(cw - o.w, o.it.fx * cw)), y: Math.min(fMaxY, Math.max(0, o.it.fy)), w: o.w, h: o.h }; if (fFree(placed, q)) put(o, q, false); else if (!o.widget && !placed.some(p => !p.wd && fHit(q, p))) put(o, q, false); else clash.push(o); });
        // v158：图标只是压在组件上（组件刚好量高了几个像素 / 窗口矮了一截）：信任记下的位置，原地不动。以前这里会把图标挪走并且存盘，
        // 下次回到正常窗口也回不来——就是「更新后第一页只剩一个测一测、要重新排版才能回来」「页面总是乱跑」的原因。
        // 真的两个图标记着同一个位置：只在这一次显示时挪开，不再改写记下来的位置。
        // 2) 刚改过大小的 / 上面发现重叠的：挪到最近的空位
        const nearOf = (o) => nearSpot(placed, Math.max(0, Math.min(cw - o.w, o.it.fx * cw)), Math.min(fMaxY, Math.max(0, o.it.fy)), o.w, o.h, cw);
        clash.forEach(o => put(o, nearOf(o), false));
        L.filter(o => o.it.fx != null && o.it.fy != null && o.it.chk).forEach(o => put(o, nearOf(o), true));   // 刚改过大小：这是你主动改的，才存盘
        // 3) 没记过的：自然位置没被占就用自然位置，否则找最靠前的空位；然后记下来，以后别的图标动了也不会连带乱跑
        L.filter(o => o.it.fx == null || o.it.fy == null).forEach(o => {
            const q = { x: Math.max(0, Math.min(cw - o.w, o.nx)), y: Math.max(0, o.ny), w: o.w, h: o.h };
            let use = fFree(placed, q);
            // v125 修图标错位：新图标的「自然位置」是在字体 / 样式还没完全稳定时量的，量偏几个像素就会被永久记下来，
            // 看上去就是这个图标比同一行的别人低 / 高一截。所以量出来的 y 如果对不上同一页已有图标的任何一行，就不信它，改成对齐到格子里
            if (use && !o.widget) { const sm = placed.filter(p => Math.abs(p.h - o.h) <= 3); if (sm.length && !sm.some(p => Math.abs(p.y - q.y) <= 3)) use = false; }
            put(o, use ? q : ((!o.widget && gridSpot(placed, o.w, o.h, cw, CG, RG)) || firstSpot(placed, o.w, o.h, cw)), true);
        });
        if (dirty) saveHome(h);
        g.classList.add('free'); let bottom = 0;
        L.forEach(o => { const s = o.n.style; s.position = 'absolute'; s.left = (G.pl + o.x) + 'px'; s.top = (G.pt + o.y) + 'px'; s.width = o.w + 'px'; s.margin = '0'; if (o.widget && !s.height) { s.height = o.h + 'px'; o.n.dataset.fh = '1'; } bottom = Math.max(bottom, o.y + o.h); });
        const sp = document.createElement('i'); sp.className = 'hm-fsp'; sp.style.height = Math.ceil(bottom + 8) + 'px'; g.appendChild(sp);
    }
    function freeRects(excl) {   // 本页其他图标现在的矩形（桌面内容坐标）
        const G = freeGeo(); if (!G) return []; const out = [];
        Array.from(G.g.children).forEach(n => { if (n === excl || !n.matches || !n.matches(FKIDS)) return; const r = n.getBoundingClientRect(); if (r.width) out.push({ x: r.left - G.ox, y: r.top - G.oy, w: r.width, h: r.height }); });
        return out;
    }
    function freeDrop(d) {   // 松手：按图标现在的中心点算出新位置，压到别人就挪到最近的空位
        const G = freeGeo(), R = d.rect; if (!G || !R) return null; const cw = G.cw;
        let w = Math.round(d.el.offsetWidth || R.width), h = Math.round(d.el.offsetHeight || R.height);
        if (d.dock) { const a = G.g.querySelector('.app-icon'); w = a ? Math.round(a.offsetWidth) : Math.round((cw - 36) / 4); h = a ? Math.round(a.offsetHeight) : 84; }
        const cx = R.left + R.width / 2, cy = R.top + Math.min(R.height, h * 1.07) / 2;
        const others = freeRects(d.dock ? null : d.el), pb = parseFloat(getComputedStyle(G.g).paddingBottom) || 0;
        const lim = Math.max(0, G.g.clientHeight - G.pt - pb - h - 6, others.reduce((m, o) => Math.max(m, o.y + o.h), 0) + 8);   // 最低能放到哪
        const q = nearSpot(others, cx - G.ox - w / 2, Math.min(cy - G.oy - h / 2, lim), w, h, cw);
        return { fx: +(q.x / cw).toFixed(4), fy: Math.round(q.y) };
    }
    // 从别的应用回到桌面 / 旋转屏幕：桌面刚显示出来时才能量得到尺寸，所以这时候再排一次
    let wasHid = desk.classList.contains('hidden');
    new MutationObserver(() => { const hid = desk.classList.contains('hidden'); if (wasHid && !hid && !isFree() && !(dr && dr.on)) window.renderHome(); wasHid = hid; }).observe(desk, { attributes: true, attributeFilter: ['class'] });
    // 手指按着时定时重建会把正在点的图标换掉（点了没反应）；从后台切回来 iOS 可能丢图层，回来时重排 + 重绘
    desk.addEventListener('touchstart', () => { window.__homeTouching = true; }, { passive: true });
    ['touchend', 'touchcancel'].forEach(ev => desk.addEventListener(ev, () => { setTimeout(() => { window.__homeTouching = false; }, 300); }, { passive: true }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { if (!(dr && dr.on) && !desk.classList.contains('hidden')) { window.renderHome(); repaint(); } }, 150); });
    window.addEventListener('pageshow', () => { setTimeout(() => { if (!(dr && dr.on) && !desk.classList.contains('hidden')) { window.renderHome(); repaint(); } }, 150); });
    let rzT = 0; window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { if (!(dr && dr.on)) window.renderHome(); }, 200); });
    window.renderHome();
})();
