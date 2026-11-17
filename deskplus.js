/* deskplus.js —— 桌面增强
 *  ① 小组件「自定义大小」：宽 / 高随便拉，内容跟着缩放（艺术卡片是整体缩放）
 *  ② 「错落排版」：不规则但整齐——所有东西都对齐同一套 4 列的格线，只靠大小、左右交替和错位产生节奏
 *  ③ 花体字：桌面上的英文 / 数字用艺术花体，汉字照旧
 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), desk = $('desktop'); if (!desk) return;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const NOSCALE = /^(custom|stack|photo|fx_\w+)$/;      // 自带尺寸 / 内容本来就跟着框走的，不做文字缩放
    const SZL = { s: '小', half: '中', tall: '高', wide: '大' };
    const COLS = 4, CG = 8, RG = 14;
    let busy = false;

    function contentW() {
        const g = $('desktopGrid'); if (!g) return 0; const cs = getComputedStyle(g);
        return Math.max(1, g.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0));
    }
    const isArt = (it) => /^art_/.test(it.kind);
    const artScalable = (it) => it.kind === 'art_post' || it.kind === 'art_glass';
    const kidsOf = () => Array.from(($('desktopGrid') || { children: [] }).children).filter(n => n.matches && n.matches('[data-app],[data-w],[data-fo]'));

    // ================= ① 自定义大小 =================
    function scaleK(it, w, h, nw, nh) { if (NOSCALE.test(it.kind) || isArt(it) || !(nw > 0) || !(nh > 0)) return 1; return clamp(Math.min(w / nw, h / nh), .55, 1.7); }
    function paintK(n, k) { if (Math.abs(k - 1) > .04) { n.dataset.hk = '1'; n.style.setProperty('--hk', k.toFixed(2)); } else { delete n.dataset.hk; n.style.removeProperty('--hk'); } }
    function zoomKids(n, k) { Array.from(n.children).forEach(c => { if (!c.classList.contains('hm-x') && !c.classList.contains('hm-sz')) c.style.zoom = k >= .999 ? '' : String(k); }); }

    // home.js 在量位置之前调用：把自定义的宽 / 高写到组件上，让后面量到的就是最终大小
    function applySizes(kids, by, cw) {
        kids.forEach(n => {
            if (!n.dataset.w) return; const it = by[n.dataset.w]; if (!it || it.kind === 'custom') return;
            if (isArt(it)) {
                if (artScalable(it) && it.sk > 0 && it.sk < .995) { const k = clamp(it.sk, .5, .995); n.style.width = Math.round(cw * k) + 'px'; n.style.justifySelf = 'start'; zoomKids(n, k); }
                return;
            }
            if (!(it.sw > 0) && !(it.sh > 0)) return;
            const r0 = n.getBoundingClientRect(), nw = r0.width, nh = r0.height; n.dataset.nw = Math.round(nw); n.dataset.nh = Math.round(nh);
            let w = nw, h = nh;
            if (it.sw > 0) { w = clamp(Math.round(it.sw * cw), 70, cw); n.style.width = w + 'px'; n.style.justifySelf = 'start'; n.style.gridColumn = '1 / -1'; }   // 横跨整行再设宽度：不然定宽的组件会把 fr 列撑宽，连带别的东西变形
            if (it.sh > 0) { h = clamp(Math.round(it.sh), 50, 520); n.style.height = h + 'px'; n.style.minHeight = '0'; }
            paintK(n, scaleK(it, w, h, nw, nh));
        });
    }

    function closePanel() { const m = document.querySelector('.dkp-mask'); if (m) m.remove(); }
    function openSheet(inner, onClose) {
        closePanel();
        const m = document.createElement('div'); m.className = 'dd-mask dkp-mask';
        m.innerHTML = '<div class="dd-sheet dkp-sheet">' + inner + '</div>';
        m.addEventListener('mousedown', (e) => { if (e.target === m) { m.remove(); onClose && onClose(); } });
        m.addEventListener('touchstart', (e) => { if (e.target === m) { m.remove(); onClose && onClose(); } }, { passive: true });
        (document.querySelector('.phone') || document.body).appendChild(m);
        return m;
    }

    function sizePanel(id) {
        const h0 = getHome(), it0 = h0.items.find(x => x.id === id); if (!it0) return;
        const cw = contentW(), art = isArt(it0);
        let el = desk.querySelector('[data-w="' + id + '"]');
        const r = el ? el.getBoundingClientRect() : { width: cw / 2, height: 96 };
        const nw = +(el && el.dataset.nw) || r.width, nh = +(el && el.dataset.nh) || r.height;
        let sw = it0.sw > 0 ? it0.sw : clamp(r.width / cw, .3, 1), sh = it0.sh > 0 ? it0.sh : Math.round(r.height), sk = it0.sk > 0 ? it0.sk : 1;
        const cur = () => { const h = getHome(); return { h, it: h.items.find(x => x.id === id) }; };
        const persist = (fn) => { const c = cur(); if (!c.it) return; fn(c.it); c.it.chk = 1; saveHome(c.h); window.renderHome(); el = desk.querySelector('[data-w="' + id + '"]'); };
        let body = '<div class="dkp-hd"><b>调整大小</b><button data-k="ok">完成</button></div>';
        if (art) {
            body += '<div class="dkp-row"><label>缩放</label><input type="range" id="dkSk" min="50" max="100" step="1" value="' + Math.round(sk * 100) + '"><em id="dkSkV"></em></div><div class="dkp-tip">卡片整体按比例缩小，缩小后旁边可以放图标（排版里「错落」会自动利用）。</div>';
        } else {
            body += '<div class="dkp-sec">常用大小</div><div class="dkp-chips">' + ['s', 'half', 'tall', 'wide'].map(k => '<button class="dkp-chip' + (!it0.sw && !it0.sh && (it0.size || 'half') === k ? ' on' : '') + '" data-sz="' + k + '">' + SZL[k] + '</button>').join('') + '</div>' +
                '<div class="dkp-sec">自己拉</div><div class="dkp-row"><label>宽度</label><input type="range" id="dkW" min="30" max="100" step="1" value="' + Math.round(sw * 100) + '"><em id="dkWV"></em></div>' +
                '<div class="dkp-row"><label>高度</label><input type="range" id="dkH" min="56" max="420" step="2" value="' + sh + '"><em id="dkHV"></em></div>' +
                '<button class="dkp-ghost" data-k="reset">恢复默认大小</button>';
        }
        const m = openSheet(body, () => { window.renderHome(); });
        const lab = () => { const a = m.querySelector('#dkWV'), b = m.querySelector('#dkHV'), c = m.querySelector('#dkSkV'); if (a) a.textContent = Math.round(sw * 100) + '%'; if (b) b.textContent = sh + 'px'; if (c) c.textContent = Math.round(sk * 100) + '%'; };
        lab();
        const live = () => {   // 拖动时直接改这个组件的样子（不重排），松手再正式保存
            if (!el) return;
            if (art) { const k = sk; el.style.width = Math.round(cw * k) + 'px'; zoomKids(el, k); return; }
            const w = clamp(Math.round(sw * cw), 70, cw), hh = clamp(sh, 50, 520);
            el.style.width = w + 'px'; el.style.height = hh + 'px'; el.style.minHeight = '0'; paintK(el, scaleK(it0, w, hh, nw, nh));
        };
        m.addEventListener('input', (e) => {
            const t = e.target; if (t.id === 'dkW') sw = +t.value / 100; else if (t.id === 'dkH') sh = +t.value; else if (t.id === 'dkSk') sk = +t.value / 100; else return; lab(); live();
        });
        m.addEventListener('change', (e) => {
            const t = e.target; if (!/^dk(W|H|Sk)$/.test(t.id)) return;
            persist(it => { if (art) { if (sk >= .995) delete it.sk; else it.sk = +sk.toFixed(3); } else { it.sw = +sw.toFixed(3); it.sh = sh; } });
        });
        m.addEventListener('click', (e) => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.k === 'ok') { m.remove(); window.renderHome(); return; }
            if (b.dataset.k === 'reset') { persist(it => { delete it.sw; delete it.sh; delete it.sk; }); m.remove(); return; }
            if (b.dataset.sz) { persist(it => { it.size = b.dataset.sz; delete it.sw; delete it.sh; }); m.remove(); }
        });
    }

    // ================= ② 错落排版 =================
    // 规则：横向永远落在 4 列格线（或砖块的半格）上；竖向用「行高」做节奏。
    //  - 宽组件（3~4 列）：独占一行居中
    //  - 窄组件：靠左 / 靠右交替，旁边空出的列由后面的图标填满，高度和组件对齐（图标少的话在组件旁垂直居中）
    //  - 一串图标：波浪（第 2、4 列整体下沉半个图标）或砖块（隔行错开半格）
    function plan(K, cw, mode) {
        const colW = (cw - (COLS - 1) * CG) / COLS, pitch = colW + CG;
        const ic = K.filter(k => !k.widget), hI = Math.max(78, ic.reduce((m, k) => Math.max(m, k.h), 0)), P = hI + RG, S = Math.round(hI * .36);
        const xOf = (col, k) => Math.round(col * pitch + (colW - k.w) / 2), pos = {}, q = K.slice(); let y = 0, side = 1;
        const run = (list) => {
            if (mode === 'brick') {
                let i = 0, r = 0; while (i < list.length) { const n = r % 2 ? COLS - 1 : COLS; for (let c = 0; c < n && i < list.length; c++, i++) pos[list[i].id] = { x: xOf(c + (r % 2 ? .5 : 0), list[i]), y: y + r * P }; r++; }
                y += r * P - RG + RG * 1.4;
            } else {
                const rows = Math.ceil(list.length / COLS); list.forEach((k, i) => { const r = Math.floor(i / COLS), c = i % COLS; pos[k.id] = { x: xOf(c, k), y: y + r * P + (c % 2 ? S : 0) }; });
                y += rows * P - RG + (list.length > 1 ? S : 0) + RG * 1.4;
            }
        };
        while (q.length) {
            const k = q.shift();
            if (!k.widget) { const list = [k]; while (q.length && !q[0].widget) list.push(q.shift()); run(list); continue; }
            const wc = clamp(Math.ceil((k.w + CG) / pitch - .08), 1, COLS);
            if (wc >= COLS - 0 || k.w > cw * .86) { pos[k.id] = { x: Math.round((cw - k.w) / 2), y: y }; y += k.h + RG * 1.4; continue; }
            const left = side === 0, freeC = COLS - wc, rows = Math.max(1, Math.round((k.h + RG) / P)), part = [];
            while (part.length < freeC * rows && q.length && !q[0].widget) part.push(q.shift());
            pos[k.id] = { x: left ? 0 : Math.round(cw - k.w), y: y };
            const prow = Math.ceil(part.length / freeC), ph = prow * P - RG, off = ph < k.h ? Math.round((k.h - ph) / 2) : 0;
            part.forEach((c, i) => { const r = Math.floor(i / freeC), cc = i % freeC; pos[c.id] = { x: xOf(left ? wc + cc : cc, c), y: y + off + r * P }; });
            y += Math.max(k.h, ph) + RG * 1.4; side ^= 1;
        }
        return pos;
    }
    function runPlan(mode, silent) {
        const cw = contentW(); if (!cw) return false;
        const h = getHome(), pg = window.homePage || 0, by = {}; h.items.forEach(i => { if ((i.page || 0) === pg) by[i.id] = i; });
        const K = kidsOf().filter(n => n.offsetWidth).map(n => ({ id: n.dataset.app || n.dataset.w || n.dataset.fo, it: by[n.dataset.app || n.dataset.w || n.dataset.fo], w: n.offsetWidth, h: n.offsetHeight, widget: !!n.dataset.w })).filter(k => k.it);
        if (!K.length) return false;
        const pos = plan(K, cw, mode);
        K.forEach(k => { const p = pos[k.id]; if (!p) return; k.it.fx = +(clamp(p.x, 0, Math.max(0, cw - k.w)) / cw).toFixed(4); k.it.fy = Math.max(0, Math.round(p.y)); delete k.it.gr; delete k.it.gc; delete k.it.chk; });
        saveHome(h); if (!silent) window.renderHome(); return true;
    }
    function applyLayout(mode) {
        if (mode === 'tidy') { closePanel(); if (window.__homeTidy) window.__homeTidy(); return; }
        uiConfirm('把这一页重新排成「' + (mode === 'brick' ? '砖块' : '波浪') + '」错落版式吗？（只改位置，图标和组件的大小不变）').then(ok => { if (!ok) return; closePanel(); runPlan(mode); });
    }

    // 刚装好的新桌面：每一页第一次显示时自动排一次（旧桌面没有 art 标记，不会被动）
    // 等字体 / 图片把组件撑到最终高度再量，不然会按「还没长好」的高度排，后面组件变高就压住图标
    let pend = false;
    function afterRender() {
        if (busy || pend) return; const g = $('desktopGrid'); if (!g || desk.classList.contains('hidden') || desk.classList.contains('editing')) return;
        const h = getHome(); if (!h.art) return; const pg = window.homePage || 0; if (h.art[pg]) return;
        if (h.items.some(i => (i.page || 0) === pg && i.fx != null && i.fy != null)) { h.art[pg] = 1; saveHome(h); return; }   // v158：这一页已经有排好的位置（自己拖的 / 合并过来的）：只做标记，不再自动重排盖掉
        if (!kidsOf().some(n => n.offsetWidth)) return;
        pend = true;
        const go = () => setTimeout(() => {
            pend = false; if (desk.classList.contains('hidden') || desk.classList.contains('editing') || (window.homePage || 0) !== pg) return;
            const hh = getHome(); if (!hh.art || hh.art[pg]) return;
            busy = true; try { window.renderHome(); hh.art[pg] = 1; saveHome(hh); runPlan('wave', false); } catch (e) { } busy = false;
        }, 350);
        (document.fonts && document.fonts.ready ? document.fonts.ready.then(go, go) : go());
    }

    // ================= ③ 花体字 =================
    const G = (f) => 'https://fonts.googleapis.com/css2?family=' + f + '&display=swap';
    const FONTS = [
        ['chorus', '内置花体', '"XSJ Chorus"', '', 'Hello, my love'],
        ['sys', '系统花体', '"Snell Roundhand","Zapfino","Savoye LET","Apple Chancery","XSJ Chorus"', '', 'Hello, my love'],
        ['pinyon', 'Pinyon', '"Pinyon Script","XSJ Chorus"', G('Pinyon+Script'), 'Hello, my love'],
        ['great', 'Great Vibes', '"Great Vibes","XSJ Chorus"', G('Great+Vibes'), 'Hello, my love'],
        ['allura', 'Allura', '"Allura","XSJ Chorus"', G('Allura'), 'Hello, my love'],
        ['dancing', 'Dancing', '"Dancing Script","XSJ Chorus"', G('Dancing+Script'), 'Hello, my love']
    ];
    const getFont = () => { try { return store.getItem('deskFont') || 'chorus'; } catch (e) { return 'chorus'; } };
    function applyFont() {
        const id = getFont(), f = FONTS.find(x => x[0] === id);
        desk.classList.toggle('dk-script', !!f && id !== 'off');
        if (!f) { desk.style.removeProperty('--dk-script'); return; }
        desk.style.setProperty('--dk-script', f[2]);
        desk.style.setProperty('--dk-style', (id === 'chorus' || id === 'sys') ? 'italic' : 'normal');
        if (f[3] && !document.getElementById('dkf-' + id)) { const l = document.createElement('link'); l.id = 'dkf-' + id; l.rel = 'stylesheet'; l.href = f[3]; l.onerror = () => { l.remove(); }; document.head.appendChild(l); }
    }
    function setFont(id) { try { store.setItem('deskFont', id); } catch (e) { } applyFont(); }

    function layoutPanel() {
        const cur = getFont();
        const th = (a) => '<svg viewBox="0 0 48 48">' + a + '</svg>';
        const ico = {
            wave: th('<rect x="6" y="5" width="8" height="8" rx="2.5"/><rect x="19" y="11" width="8" height="8" rx="2.5"/><rect x="32" y="5" width="8" height="8" rx="2.5"/><rect class="b" x="6" y="24" width="8" height="8" rx="2.5"/><rect class="b" x="19" y="30" width="8" height="8" rx="2.5"/><rect class="b" x="32" y="24" width="8" height="8" rx="2.5"/>'),
            brick: th('<rect x="4" y="6" width="8" height="8" rx="2.5"/><rect x="16" y="6" width="8" height="8" rx="2.5"/><rect x="28" y="6" width="8" height="8" rx="2.5"/><rect class="b" x="10" y="19" width="8" height="8" rx="2.5"/><rect class="b" x="22" y="19" width="8" height="8" rx="2.5"/><rect x="4" y="32" width="8" height="8" rx="2.5"/><rect x="16" y="32" width="8" height="8" rx="2.5"/>'),
            tidy: th('<rect x="6" y="6" width="8" height="8" rx="2.5"/><rect x="20" y="6" width="8" height="8" rx="2.5"/><rect x="34" y="6" width="8" height="8" rx="2.5"/><rect class="b" x="6" y="20" width="8" height="8" rx="2.5"/><rect class="b" x="20" y="20" width="8" height="8" rx="2.5"/><rect class="b" x="34" y="20" width="8" height="8" rx="2.5"/>')
        };
        const body = '<div class="dkp-hd"><b>排版 · 花体</b><button data-k="ok">完成</button></div>' +
            '<div class="dkp-sec">这一页的排版</div><div class="dkp-lay">' +
            '<button class="dkp-chip" data-lay="wave">' + ico.wave + '波浪错落</button><button class="dkp-chip" data-lay="brick">' + ico.brick + '砖块错落</button><button class="dkp-chip" data-lay="tidy">' + ico.tidy + '整齐网格</button></div>' +
            '<div class="dkp-tip">错落 = 不规则但对得很齐：窄组件左右交替，旁边的空位由图标补上。排完还能继续拖动微调。</div>' +
            '<div class="dkp-sec">花体字（英文 / 数字）</div>' +
            '<div class="dkp-sw"><span>用花体显示英文和数字</span><input type="checkbox" id="dkFt"' + (cur !== 'off' ? ' checked' : '') + '></div>' +
            '<div class="dkp-chips" id="dkFl">' + FONTS.map(f => '<button class="dkp-chip' + (cur === f[0] ? ' on' : '') + '" data-ft="' + f[0] + '">' + f[1] + '</button>').join('') + '</div>' +
            '<div class="dkp-fprev" id="dkFp">Hello, my love 09:41</div>' +
            '<div class="dkp-tip">内置花体不用联网。Pinyon / Great Vibes / Allura / Dancing 需要联网下载，加载不出来会自动用内置花体。汉字不受影响。</div>';
        const m = openSheet(body);
        const prev = () => { const f = FONTS.find(x => x[0] === getFont()), p = m.querySelector('#dkFp'); if (p) { p.style.fontFamily = f ? f[2] + ',serif' : ''; p.style.fontStyle = (f && (f[0] === 'chorus' || f[0] === 'sys')) ? 'italic' : 'normal'; } };
        prev();
        m.addEventListener('click', (e) => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.k === 'ok') { m.remove(); return; }
            if (b.dataset.lay) { applyLayout(b.dataset.lay); return; }
            if (b.dataset.ft) { setFont(b.dataset.ft); m.querySelectorAll('[data-ft]').forEach(x => x.classList.toggle('on', x === b)); m.querySelector('#dkFt').checked = true; setTimeout(prev, 60); window.renderHome(); }
        });
        m.addEventListener('change', (e) => { if (e.target.id !== 'dkFt') return; setFont(e.target.checked ? ((FONTS.find(x => x[0] === getFont()) ? getFont() : 'chorus')) : 'off'); if (e.target.checked) { m.querySelectorAll('[data-ft]').forEach(x => x.classList.toggle('on', x.dataset.ft === getFont())); } prev(); });
    }

    window.DKP = { applySizes: applySizes, sizePanel: sizePanel, openLayout: layoutPanel, afterRender: afterRender, plan: plan, runPlan: runPlan, applyFont: applyFont };
    const boot = () => { try { applyFont(); } catch (e) { } };
    if (window.storeReady && window.storeReady.then) window.storeReady.then(boot, boot); else boot();
    boot();
})();
