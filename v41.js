/* v41.js —— 悬浮窗：随时切换「接口预设」
 *  · 设置 → API 设置 → 「悬浮窗」里开关，默认关闭；开了以后是一个很小的按钮贴在屏幕边上，停几秒自动缩进去一半、变淡
 *  · 点一下展开小面板，点预设就切换；长按拖动可以挪位置，松手自动贴左 / 右边；打字（键盘弹出）时自动藏起来，不挡输入框
 *  · 样式可以自己调：圆点 / 名字 / 名字+模型，大小，实色 / 毛玻璃，颜色，透明度；可以选只在聊天页 / 只在桌面 / 所有页面显示
 *  · 在某个角色的聊天里，面板上多一个「全局 | 仅 TA」：这个角色在聊天详情里单独选过接口时，只改全局是不会生效的，
 *    所以面板会默认切到「仅 TA」，直接改这个角色用的预设（和聊天详情里的选择是同一个设置）
 *  · 预设本身还是 设置 → API 设置 里存的那一份（v3.0），这里只是多一个入口，不存 Key，也不改原来的切换逻辑
 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (x) => (typeof escapeHtml === 'function' ? escapeHtml(String(x == null ? '' : x)) : String(x == null ? '' : x).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'));
    const sget = (k, d) => { try { const v = store.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
    const sset = (k, v) => { try { store.setItem(k, v); } catch (e) { } };
    const pick = (v, list, d) => (list.indexOf(v) >= 0 ? v : d);

    // ---------------- 设置项 ----------------
    const cfg = () => ({
        on: sget('xnFloat', '0') === '1',
        style: pick(sget('xnFloatStyle', 'name'), ['dot', 'name', 'full'], 'name'),
        size: pick(sget('xnFloatSize', 's'), ['s', 'm'], 's'),
        look: pick(sget('xnFloatLook', 'solid'), ['solid', 'glass'], 'solid'),
        op: Math.max(25, Math.min(100, parseInt(sget('xnFloatOp', '55'), 10) || 55)),
        color: /^#[0-9a-f]{6}$/i.test(sget('xnFloatColor', '')) ? sget('xnFloatColor', '') : '',
        where: pick(sget('xnFloatWhere', 'chat'), ['chat', 'home', 'all'], 'chat')
    });
    function loadPos() {
        try { const p = JSON.parse(sget('xnFloatPos', 'null')); if (p && (p.side === 'l' || p.side === 'r') && isFinite(+p.y)) return { side: p.side, y: Math.max(0, Math.min(1, +p.y)) }; } catch (e) { }
        return { side: 'r', y: 0.12 };
    }
    let pos = loadPos();

    // ---------------- 预设 / 当前状态 ----------------
    const presets = () => { try { return typeof window.xsjPresets === 'function' ? window.xsjPresets().filter((p) => p && p.name) : []; } catch (e) { return []; } };
    function chatChar() {      // 当前正在和谁单聊（群聊 / 不在聊天页 = null）
        try {
            const c = $('chatRoomApp'); if (!c || c.classList.contains('hidden')) return null;
            if (typeof currentGroupId !== 'undefined' && currentGroupId) return null;
            if (typeof currentChatCharId === 'undefined' || !currentChatCharId) return null;
            return getChar(currentChatCharId) || null;
        } catch (e) { return null; }
    }
    function info() {
        const ps = presets(), c = chatChar();
        let p = null, mode = 'global';
        if (c && c.apiPreset) { p = ps.find((x) => x.name === c.apiPreset) || null; if (p) mode = 'char'; }
        if (!p) { try { p = ps.find((x) => window.xsjPresetSame(x)) || null; } catch (e) { } }
        return { ps: ps, c: c, p: p, mode: mode };
    }

    // ---------------- 元素 ----------------
    let el = null, layer = null, btn = null, pop = null, popMode = 'global', idleT = 0, drag = null;
    const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9h13l-3-3M19 15H6l3 3"/></svg>';
    const CHECK = '<svg class="xf-ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.500"/></svg>';

    // 兜底：手机框 / 页面一旦被横向推走（露出右边空隙、返回按钮跑出屏幕），立刻归位。不只悬浮窗，别的元素撑宽也一样被拉回来
    function guardScroll(ph) {
        const fix = () => { try { if (ph.scrollLeft || ph.scrollTop) { ph.scrollLeft = 0; ph.scrollTop = 0; } const se = document.scrollingElement; if (se && se.scrollLeft) se.scrollLeft = 0; } catch (e) { } };
        ph.addEventListener('scroll', fix, { passive: true });
        window.addEventListener('scroll', fix, { passive: true });
        document.addEventListener('focusout', () => setTimeout(fix, 60));
        window.addEventListener('resize', fix); window.addEventListener('orientationchange', () => setTimeout(fix, 200));
    }
    function build() {
        const ph = document.querySelector('.phone'); if (!ph || el) return !!el;
        el = document.createElement('div'); el.id = 'xnFloat'; el.setAttribute('data-side', pos.side);
        btn = document.createElement('button'); btn.type = 'button'; btn.className = 'xf-btn'; btn.setAttribute('aria-label', '切换接口预设');
        el.appendChild(btn);
        pop = document.createElement('div'); pop.id = 'xnFloatPop';
        // v4.2.7：悬浮窗放进只裁剪的图层里（缩进去的一半不会撑宽手机框，也就不会把页面横向推走）
        layer = document.createElement('div'); layer.id = 'xnFloatLayer'; layer.appendChild(el);
        ph.appendChild(layer); ph.appendChild(pop);
        guardScroll(ph);
        btn.addEventListener('pointerdown', onDown);
        btn.addEventListener('pointermove', onMove);
        btn.addEventListener('pointerup', onUp);
        btn.addEventListener('pointercancel', onUp);
        pop.addEventListener('click', onPopClick);
        // 点别处收起面板
        document.addEventListener('pointerdown', (e) => { if (pop.classList.contains('on') && !pop.contains(e.target) && !el.contains(e.target)) closePop(); }, true);
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
        // 键盘弹出（正在输入）时藏起来，不挡输入框
        let kbT = 0;
        document.addEventListener('focusin', (e) => { const t = e.target; if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) && !(t.type === 'checkbox' || t.type === 'range' || t.type === 'color')) { clearTimeout(kbT); el.classList.add('kb'); closePop(); } });
        document.addEventListener('focusout', () => { clearTimeout(kbT); kbT = setTimeout(() => el.classList.remove('kb'), 250); });
        window.addEventListener('resize', () => { layout(); placePop(); });
        return true;
    }

    // ---------------- 外观 ----------------
    function lum(hex) { const n = parseInt(hex.slice(1), 16), f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f((n >> 16) & 255) + .7152 * f((n >> 8) & 255) + .0722 * f(n & 255); }
    function paint() {
        if (!el) return;
        const c = cfg(), I = info();
        el.setAttribute('data-style', c.style); el.setAttribute('data-size', c.size); el.setAttribute('data-look', c.look);
        el.style.setProperty('--xf-op', String(c.op / 100));
        if (c.color) { el.style.setProperty('--xf-bg', c.color); el.style.setProperty('--xf-tx', lum(c.color) > .5 ? '#1c1c1e' : '#ffffff'); }
        else { el.style.removeProperty('--xf-bg'); el.style.removeProperty('--xf-tx'); }
        const name = I.p ? I.p.name : '自定义';
        const mdl = () => (I.p ? (I.p.model || '') : (typeof API_MODEL !== 'undefined' ? API_MODEL : ''));
        let h;
        if (c.style === 'dot') h = I.p ? '<span class="xf-t">' + esc(Array.from(name)[0] || '') + '</span>' : ICON;
        else if (c.style === 'full') h = ICON + '<span class="xf-t">' + esc(name) + '</span>' + (mdl() ? '<span class="xf-m">' + esc(mdl()) + '</span>' : '');
        else h = ICON + '<span class="xf-t">' + esc(name) + '</span>';
        if (btn._h !== h) { btn._h = h; btn.innerHTML = h; }
        btn.title = '当前接口：' + name + (I.mode === 'char' ? '（仅这个角色）' : '');
        layout();
    }
    function layout() {
        if (!el) return;
        const ph = el.parentNode, H = ph.clientHeight, top = 56, bot = 92, h = el.offsetHeight || 26;
        const t = top + pos.y * Math.max(0, H - top - bot - h);
        el.style.top = Math.round(t) + 'px'; el.setAttribute('data-side', pos.side);
        el.style.left = ''; el.style.right = '';     // 具体左 / 右交给 CSS 的 data-side
    }

    // ---------------- 显示规则 ----------------
    function shouldShow() {
        const c = cfg(); if (!c.on) return false;
        const ph = document.querySelector('.phone'); if (!ph) return false;
        const lock = $('lockScreen'); if (lock && !lock.classList.contains('hidden')) return false;
        const inChat = !!(($('chatRoomApp') && !$('chatRoomApp').classList.contains('hidden')));
        const inApp = !!ph.querySelector('.app-screen:not(.hidden)');
        if (c.where === 'chat') return inChat;
        if (c.where === 'home') return !inApp;
        return true;
    }
    function refresh() {
        if (!build()) return;
        const show = shouldShow(), was = el.classList.contains('on');
        if (show !== was) el.classList.toggle('on', show);
        if (!show) { closePop(); return; }
        paint(); if (!was) wake();
    }
    let rt = 0; function refreshSoon() { clearTimeout(rt); rt = setTimeout(refresh, 120); }

    // ---------------- 自动缩进去 ----------------
    function wake() { if (!el) return; el.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => { if (el && !drag && !pop.classList.contains('on')) el.classList.add('idle'); }, 3000); }

    // ---------------- 拖动 / 点击 ----------------
    function onDown(e) {
        if (e.button != null && e.button !== 0) return;
        wake();
        const ph = el.parentNode, r = ph.getBoundingClientRect(), k = r.width / (ph.offsetWidth || r.width) || 1;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, k: k, moved: false, t0: Date.now(), l0: el.offsetLeft, top0: el.offsetTop };
        try { btn.setPointerCapture(e.pointerId); } catch (err) { }
    }
    function onMove(e) {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = (e.clientX - drag.x) / drag.k, dy = (e.clientY - drag.y) / drag.k;
        if (!drag.moved && Math.hypot(dx, dy) < 7) return;
        if (!drag.moved) { drag.moved = true; closePop(); el.classList.add('dragging'); el.style.right = 'auto'; el.style.left = drag.l0 + 'px'; }
        const ph = el.parentNode, W = ph.clientWidth, H = ph.clientHeight, w = el.offsetWidth, h = el.offsetHeight;
        el.style.left = Math.max(0, Math.min(W - w, drag.l0 + dx)) + 'px';
        el.style.top = Math.max(40, Math.min(H - h - 70, drag.top0 + dy)) + 'px';
        e.preventDefault();
    }
    function onUp(e) {
        if (!drag || (e.pointerId != null && e.pointerId !== drag.id)) return;
        const d = drag; drag = null;
        try { btn.releasePointerCapture(e.pointerId); } catch (err) { }
        if (d.moved) {
            const ph = el.parentNode, W = ph.clientWidth, H = ph.clientHeight, h = el.offsetHeight, top = 56, bot = 92;
            const cx = el.offsetLeft + el.offsetWidth / 2, t = el.offsetTop;
            pos = { side: cx < W / 2 ? 'l' : 'r', y: Math.max(0, Math.min(1, (t - top) / Math.max(1, H - top - bot - h))) };
            sset('xnFloatPos', JSON.stringify(pos));
            el.classList.remove('dragging'); layout(); wake();
        } else if (e.type === 'pointerup') {
            togglePop();
        } else { wake(); }
    }

    // ---------------- 面板 ----------------
    function renderPop() {
        const I = info();
        if (!I.c) popMode = 'global';
        let h = '';
        if (I.c) {
            const nm = esc(String(I.c.name || 'TA').slice(0, 6));
            h += '<div class="xf-seg"><button type="button" data-m="global" class="' + (popMode === 'global' ? 'on' : '') + '">全局</button><button type="button" data-m="char" class="' + (popMode === 'char' ? 'on' : '') + '">仅 ' + nm + '</button></div>';
        } else h += '<div class="xf-hd">切换接口预设</div>';
        let cur;
        if (popMode === 'char') cur = I.c && I.c.apiPreset ? I.c.apiPreset : '';
        else { const g = I.ps.find((x) => { try { return window.xsjPresetSame(x); } catch (e) { return false; } }); cur = g ? g.name : null; }
        let items = '';
        if (popMode === 'char') items += '<button type="button" class="xf-item' + (cur === '' ? ' cur' : '') + '" data-clear="1"><span class="xf-n"><b>跟随全局</b><small>不单独指定</small></span>' + CHECK + '</button>';
        if (I.ps.length) items += I.ps.map((p, i) => '<button type="button" class="xf-item' + (cur === p.name ? ' cur' : '') + '" data-i="' + i + '"><span class="xf-n"><b>' + esc(p.name) + '</b><small>' + esc(p.model || '默认模型') + '</small></span>' + CHECK + '</button>').join('');
        if (!items) items = '<div class="xf-empty">还没有预设。先到 设置 → API 设置，填好接口后点「把当前接口存为预设」。</div>';
        h += '<div class="xf-list">' + items + '</div>';
        if (I.c && popMode === 'global' && I.c.apiPreset) h += '<div class="xf-foot">这个角色单独指定了接口，改全局对 TA 不生效；想换 TA 用的，切到上面「仅 ' + esc(String(I.c.name || 'TA').slice(0, 6)) + '」。</div>';
        else if (popMode === 'char') h += '<div class="xf-foot">只改这个角色，其他角色不变。</div>';
        else h += '<div class="xf-foot">从下一条回复开始生效。</div>';
        pop.innerHTML = h;
    }
    function placePop() {
        if (!pop || !pop.classList.contains('on')) return;
        const ph = pop.parentNode, W = ph.clientWidth, H = ph.clientHeight;
        const bt = el.offsetTop, bh = el.offsetHeight, ph2 = pop.offsetHeight;
        let top = bt + bh + 6; if (top + ph2 > H - 8) top = Math.max(8, bt - ph2 - 6);
        pop.style.top = Math.round(Math.max(8, Math.min(H - ph2 - 8, top))) + 'px';
        if (pos.side === 'r') { pop.style.right = '10px'; pop.style.left = 'auto'; } else { pop.style.left = '10px'; pop.style.right = 'auto'; }
        void W;
    }
    function openPop() {
        const I = info(); popMode = I.mode === 'char' ? 'char' : 'global';
        renderPop(); pop.classList.add('on'); placePop(); el.classList.remove('idle'); clearTimeout(idleT);
    }
    function closePop() { if (pop && pop.classList.contains('on')) { pop.classList.remove('on'); wake(); } }
    function togglePop() { if (pop.classList.contains('on')) closePop(); else openPop(); }
    function toast(m) { try { if (typeof uiAlert === 'function') uiAlert(m, 1800); } catch (e) { } }

    function onPopClick(e) {
        const seg = e.target.closest('[data-m]');
        if (seg) { popMode = seg.getAttribute('data-m'); renderPop(); placePop(); return; }
        const I = info();
        if (e.target.closest('[data-clear]')) {
            if (!I.c) return;
            const cs = getChars(), ch = cs.find((x) => x.id === I.c.id); if (!ch) return;
            delete ch.apiPreset; if (saveChars(cs)) { toast('已改回跟随全局接口'); closePop(); paint(); }
            return;
        }
        const it = e.target.closest('[data-i]'); if (!it) return;
        const p = I.ps[+it.getAttribute('data-i')]; if (!p) return;
        if (popMode === 'char' && I.c) {
            const cs = getChars(), ch = cs.find((x) => x.id === I.c.id); if (!ch) return;
            ch.apiPreset = p.name; if (saveChars(cs)) { toast('这个角色从下一条回复起用「' + p.name + '」'); closePop(); paint(); }
        } else if (typeof window.xsjApplyPreset === 'function') {
            window.xsjApplyPreset(p); toast('已切换到「' + p.name + '」'); closePop(); paint();
        }
    }

    // ---------------- 设置页 ----------------
    function bindSettings() {
        const sw = $('xfOn'); if (!sw || sw._xf) return; sw._xf = 1;
        const opts = $('xfOpts');
        function fill() {
            const c = cfg();
            sw.checked = c.on; if (opts) opts.style.display = c.on ? '' : 'none';
            [['xfStyle', c.style], ['xfSize', c.size], ['xfLook', c.look], ['xfWhere', c.where]].forEach((x) => { const s = $(x[0]); if (s) s.value = x[1]; });
            const op = $('xfOp'); if (op) { op.value = String(c.op); $('xfOpV').textContent = c.op; }
            const col = $('xfColor'); if (col) col.value = c.color || '#ff8fb1';
        }
        sw.addEventListener('change', () => { sset('xnFloat', sw.checked ? '1' : '0'); if (opts) opts.style.display = sw.checked ? '' : 'none'; refresh(); });
        [['xfStyle', 'xnFloatStyle'], ['xfSize', 'xnFloatSize'], ['xfLook', 'xnFloatLook'], ['xfWhere', 'xnFloatWhere']].forEach((x) => { const s = $(x[0]); if (s) s.addEventListener('change', () => { sset(x[1], s.value); refresh(); if (el) { wake(); } }); });
        const op = $('xfOp'); if (op) op.addEventListener('input', () => { $('xfOpV').textContent = op.value; sset('xnFloatOp', op.value); paint(); });
        const col = $('xfColor'); if (col) col.addEventListener('input', () => { sset('xnFloatColor', col.value); paint(); });
        const clr = $('xfColorClr'); if (clr) clr.addEventListener('click', () => { sset('xnFloatColor', ''); fill(); paint(); });
        const rp = $('xfPosReset'); if (rp) rp.addEventListener('click', () => { pos = { side: 'r', y: 0.12 }; sset('xnFloatPos', JSON.stringify(pos)); layout(); wake(); toast('位置已恢复'); });
        const sa = $('settingsApp'); if (sa) new MutationObserver(() => { if (!sa.classList.contains('hidden')) fill(); }).observe(sa, { attributes: true, attributeFilter: ['class'] });
        fill();
    }

    // ---------------- 启动 ----------------
    function init() {
        bindSettings(); build(); refresh();
        const ph = document.querySelector('.phone');
        if (ph) new MutationObserver((recs) => { if (recs.some((r) => !(el && el.contains(r.target)) && !(pop && pop.contains(r.target)))) refreshSoon(); }).observe(ph, { attributes: true, attributeFilter: ['class'], subtree: true });
        document.addEventListener('xsj-presets-changed', () => { if (el && el.classList.contains('on')) { paint(); if (pop.classList.contains('on')) { renderPop(); placePop(); } } });
    }
    init();
    window.xsjFloatRefresh = refresh;
})();
