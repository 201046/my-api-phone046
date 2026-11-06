/* v46.js —— 这一版的新东西
 *  1) 聊天：头像下面显示发送时间（可显示秒），头像大小 / 形状可调（聊天页 ••• → 头像大小 / 形状、消息时间）
 *  2) 外卖：「更多」改成「历史记录」，所有人点的 / 送的都在这里，可单条删除、按人筛选
 *  3) MCP 应用：查岗 / 工具 / 一起听 从「TA的生活」里拿出来，收进独立的 MCP 应用
 *  4) 日常：原来的「TA的生活」+「生活」合并成一个页面，排成分区图标格，再加「今日羁绊」和「心动卡」小玩法
 * 这个文件最后加载，只用到前面脚本已经暴露出来的全局函数；任何一处找不到都会安静地跳过，不影响别的功能。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    const sget = (k) => { try { return store.getItem(k); } catch (e) { return null; } };
    const sset = (k, v) => { try { store.setItem(k, v); } catch (e) { } };
    const svg = (p, s) => '<svg viewBox="0 0 24 24" aria-hidden="true"' + (s ? ' width="' + s + '" height="' + s + '"' : '') + '>' + p + '</svg>';

    /* ---------- 线条图标（原创，viewBox 24） ---------- */
    const IC = {
        sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
        moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
        bowl: '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M9 4c-1 1 1 2 0 3.2M13 4c-1 1 1 2 0 3.2"/>',
        cloud: '<path d="M7 18.5h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.3A3.4 3.4 0 0 0 7 18.5z"/>',
        camera: '<path d="M4 8h3.5l1.5-2h6l1.5 2H20v11H4z"/><circle cx="12" cy="13" r="3.3"/>',
        timer: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2.5 1.5M9.5 3.5h5"/>',
        clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
        pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
        heart: '<path d="M12 19.5s-7-4.3-7-9.6A3.8 3.8 0 0 1 12 7.8a3.8 3.8 0 0 1 7 2.1c0 5.3-7 9.6-7 9.6z"/>',
        book: '<path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H19v13.5H6.5A1.5 1.5 0 0 0 5 19z"/><path d="M5 19a1.5 1.5 0 0 0 1.5 1.5H19v-3M9 8.5h6"/>',
        mail: '<rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="M4 7.5l8 6 8-6"/>',
        note: '<path d="M6 4h9l3 3v13H6z"/><path d="M9 11h6M9 15h6"/>',
        link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
        cake: '<path d="M5 20h14v-7H5zM5 15.5c2 1.5 3.500-1.500 5.500 0s3.500-1.500 5.500 0 2 .5 3 0"/><path d="M12 13V8M12 8c-1-1-1-2 0-3 1 1 1 2 0 3z"/>',
        bag: '<path d="M6 8.5h12l-1 10.5H7z"/><path d="M9 8.5V7.5a3 3 0 0 1 6 0v1"/>',
        gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18V6.5H3zM12 6.5V20M12 6.5c-1-3-4.500-3.500-4.500-1.300 0 1.500 2 1.300 4.500 1.300zM12 6.5c1-3 4.500-3.500 4.500-1.300 0 1.500-2 1.300-4.500 1.300z"/>',
        eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
        tools: '<path d="M14.500 6.500a4 4 0 0 0-5 5L4 17l3 3 5.500-5.500a4 4 0 0 0 5-5l-2.500 2.500-2.500-.5-.5-2.500z"/>',
        music: '<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2.200"/><circle cx="17" cy="16" r="2.200"/>',
        star: '<path d="M12 4l2.300 5 5.200.6-3.900 3.600 1.100 5.300L12 15.800 7.300 18.500l1.100-5.300L4.500 9.600 9.700 9z"/>',
        cup: '<path d="M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path d="M16 10.500h1.500a2.200 2.200 0 0 1 0 4.500H16M8 4v2M12 4v2"/>',
        umbrella: '<path d="M3.500 12a8.500 8.500 0 0 1 17 0z"/><path d="M12 12v6a2 2 0 0 0 4 0"/>',
        flower: '<circle cx="12" cy="12" r="2.200"/><path d="M12 9.800c-1.800-2-1.800-4.500 0-5.800 1.800 1.300 1.800 3.800 0 5.800zM14.200 12c2-1.800 4.500-1.800 5.800 0-1.300 1.800-3.800 1.800-5.800 0zM12 14.200c1.800 2 1.800 4.500 0 5.800-1.800-1.300-1.800-3.800 0-5.800zM9.800 12c-2 1.800-4.500 1.800-5.800 0 1.300-1.800 3.800-1.800 5.800 0z"/>',
        key: '<circle cx="8" cy="12" r="3.500"/><path d="M11.500 12H20M17 12v3M20 12v2.500"/>',
        ticket: '<path d="M4 8.500a2 2 0 0 0 0 7V18h16v-2.500a2 2 0 0 0 0-7V6H4z"/><path d="M10 7v10"/>',
        bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15z"/><path d="M10 20h4"/>',
        history: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>',
        lock: '<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/>',
        plug: '<path d="M9 4v4M15 4v4M7 8h10v3a5 5 0 0 1-10 0z"/><path d="M12 16v4"/>',
        chat: '<path d="M5 6.500A2.500 2.500 0 0 1 7.500 4h9A2.500 2.500 0 0 1 19 6.500v6a2.500 2.500 0 0 1-2.500 2.500H11l-3.500 3v-3A2.500 2.500 0 0 1 5 12.500z"/>',
        album: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.600"/><path d="M4.500 17l4.500-4.500 3.500 3.500 2.500-2.500 4.500 4"/>'
    };

    /* =====================================================================
     * 1) 聊天：头像大小 / 形状、头像下的时间
     * ===================================================================== */
    const LK = 'chatLook', LDEF = { size: 34, shape: 'round', time: 1, sec: 1, tsize: 9.5 };
    const lkCfg = () => { try { return Object.assign({}, LDEF, JSON.parse(sget(LK) || '{}')); } catch (e) { return Object.assign({}, LDEF); } };
    const lkSave = (c) => sset(LK, JSON.stringify(c));
    const RAD = { round: '50%', soft: '32%', square: '10%' };
    function applyLook() {
        const c = lkCfg(), r = document.documentElement;
        r.style.setProperty('--chat-av', c.size + 'px');
        r.style.setProperty('--chat-av-r', RAD[c.shape] || '50%');
        r.style.setProperty('--av-time-fs', c.tsize + 'px');
        r.classList.toggle('xcl-notime', !c.time);
        r.classList.toggle('xcl-nosec', !c.sec);
    }
    function lkAvatar() {
        try { const c = getChar(currentChatCharId); if (c && typeof charChatAvatarInner === 'function') return charChatAvatarInner(c); if (c && typeof charAvatarInner === 'function') return charAvatarInner(c); } catch (e) { }
        try { return typeof DEFAV === 'function' ? DEFAV() : ''; } catch (e) { return ''; }
    }
    function lkDraw() {
        const sh = $('lkSheet'); if (!sh) return; const c = lkCfg();
        const seg = (key, opts) => '<div class="lk-seg">' + opts.map((o) => '<button data-k="' + key + '" data-v="' + o[0] + '" class="' + (String(c[key]) === String(o[0]) ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div>';
        sh.innerHTML = '<div class="cm-grab"></div><div class="cm-sec-t">预览</div>'
            + '<div class="lk-pv"><div class="av-col"><div class="avatar-small">' + lkAvatar() + '</div><div class="av-time">12:30<i class="avs">:14</i></div></div><div class="lk-b">时间在头像下面，和气泡不挤在一起</div></div>'
            + '<div class="lk-row"><span>头像大小</span><input type="range" min="26" max="52" step="1" value="' + c.size + '" data-r="size"><span id="lkSz">' + c.size + '</span></div>'
            + '<div class="lk-row"><span>头像形状</span>' + seg('shape', [['round', '圆形'], ['soft', '圆角'], ['square', '方形']]) + '</div>'
            + '<div class="lk-row"><span>头像下显示时间</span>' + seg('time', [[1, '显示'], [0, '隐藏']]) + '</div>'
            + '<div class="lk-row"><span>时间带秒数</span>' + seg('sec', [[1, '显示'], [0, '隐藏']]) + '</div>'
            + '<div class="lk-row"><span>时间字号</span><input type="range" min="8" max="12" step="0.5" value="' + c.tsize + '" data-r="tsize"><span id="lkTs">' + c.tsize + '</span></div>'
            + '<p class="hub-note">头像显示方式（每句 / 每组第一句 / 不显示）仍在「聊天背景、风格与头像显示」里设置。</p>'
            + '<div class="lk-foot"><button class="ghost" id="lkReset">恢复默认</button><button id="lkDone">完成</button></div>';
        sh.querySelectorAll('input[data-r]').forEach((inp) => inp.addEventListener('input', () => {
            const n = lkCfg(); n[inp.dataset.r] = +inp.value; lkSave(n); applyLook();
            const t = $(inp.dataset.r === 'size' ? 'lkSz' : 'lkTs'); if (t) t.textContent = inp.value;
        }));
        sh.querySelectorAll('.lk-seg button').forEach((b) => b.addEventListener('click', () => {
            const n = lkCfg(), k = b.dataset.k, v = b.dataset.v; n[k] = (k === 'shape') ? v : +v; lkSave(n); applyLook(); lkDraw();
        }));
        $('lkReset').onclick = () => { lkSave(LDEF); applyLook(); lkDraw(); };
        $('lkDone').onclick = () => { $('lkMask').classList.add('hidden'); };
    }
    function lkOpen() {
        const app = $('chatRoomApp'); if (!app) return;
        let m = $('lkMask');
        if (!m) {
            m = document.createElement('div'); m.id = 'lkMask'; m.className = 'cm-mask hidden'; m.innerHTML = '<div class="cm-sheet" id="lkSheet"></div>';
            app.appendChild(m); m.addEventListener('click', (e) => { if (e.target === m) m.classList.add('hidden'); });
        }
        lkDraw(); m.classList.remove('hidden');
    }
    window.XChatLook = { open: lkOpen, cfg: lkCfg, apply: applyLook };
    applyLook();

    /* =====================================================================
     * 2) 外卖：历史记录
     * ===================================================================== */
    const tk = { f: 'all', c: 'all', open: false };
    function tkRecords() {
        const out = []; let chars = []; try { chars = mainChars() || []; } catch (e) { }
        chars.forEach((c) => {
            const L = lifeOf(c);
            (L.orders || []).forEach((o) => out.push({ k: 'o:' + o.id, kind: 'order', cid: c.id, cname: c.name, id: o.id, ts: o.ts || 0, item: o.item, merchant: o.merchant || '', price: o.price, dir: o.mine ? (o.dir || 'mine') : 'ta4me' }));
            (L.buys || []).filter((b) => b.kind === 'takeout').forEach((b) => out.push({ k: 'b:' + c.id + ':' + b.ts, kind: 'buy', cid: c.id, cname: c.name, ts: b.ts || 0, item: b.name, merchant: b.shop || '', price: b.price, dir: 'ta2me' }));
        });
        return out.sort((a, b) => b.ts - a.ts);
    }
    const tkDirLabel = (r) => ({ me2me: '我 → 自己', me2ta: '我 → ' + r.cname, mine: '我点的', ta4me: r.cname + ' 替我点', ta2me: r.cname + ' → 我' })[r.dir] || '外卖';
    const tkMine = (r) => r.dir === 'me2me' || r.dir === 'me2ta' || r.dir === 'mine';
    const money = (n) => { n = Number(n) || 0; return '¥' + (Math.round(n * 100) % 100 ? n.toFixed(2) : String(Math.round(n))); };
    function dayLabel(ts) {
        const d = new Date(ts), t = new Date(), y = new Date(Date.now() - 864e5);
        const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
        return same(d, t) ? '今天' : same(d, y) ? '昨天' : (d.getMonth() + 1) + '月' + d.getDate() + '日';
    }
    const hm = (ts) => { const d = new Date(ts), p = (n) => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()); };
    function tkFiltered() {
        return tkRecords().filter((r) => (tk.f === 'all' || (tk.f === 'mine' ? tkMine(r) : !tkMine(r))) && (tk.c === 'all' || r.cid === tk.c));
    }
    function tkRender() {
        const box = $('tkHist'); if (!box) return;
        const all = tkRecords(), rows = tkFiltered(), total = rows.reduce((s, r) => s + (Number(r.price) || 0), 0);
        let chars = []; try { chars = mainChars() || []; } catch (e) { }
        let h = '<div class="tkh-top"><b>外卖历史记录</b><small>' + rows.length + ' 单 · 共 ' + money(total) + '</small></div>'
            + '<div class="tkh-chips">' + [['all', '全部'], ['mine', '我点的'], ['ta', 'TA 点的']].map((x) => '<button data-f="' + x[0] + '" class="' + (tk.f === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('')
            + (chars.length > 1 ? '<select id="tkhChar"><option value="all">全部角色</option>' + chars.map((c) => '<option value="' + esc(c.id) + '"' + (tk.c === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select>' : '')
            + (rows.length ? '<button class="tkh-clear" data-clear="1">清空当前</button>' : '') + '</div>';
        if (!rows.length) h += '<div class="tkh-empty">' + (all.length ? '这个筛选下没有记录' : '还没有外卖记录<br>自己点、给 TA 点、TA 给你点的，都会记在这里') + '</div>';
        else {
            let last = '';
            rows.forEach((r) => {
                const dl = dayLabel(r.ts); if (dl !== last) { h += '<div class="tkh-day">' + dl + '</div>'; last = dl; }
                h += '<div class="tkh-item"><div class="tkh-ic">' + svg(IC.bowl) + '</div><div class="tkh-mid"><b>' + esc(r.item) + '</b><small>' + esc(r.merchant || '外卖') + '</small><em class="tkh-dir">' + esc(tkDirLabel(r)) + '</em></div>'
                    + '<div class="tkh-r"><span class="tkh-pr">' + money(r.price) + '</span><span>' + hm(r.ts) + '</span><button class="tkh-del" data-del="' + esc(r.k) + '">删除</button></div></div>';
            });
        }
        box.innerHTML = h;
    }
    function tkDelete(recs) {
        const by = {};
        recs.forEach((r) => { (by[r.cid] = by[r.cid] || []).push(r); });
        Object.keys(by).forEach((cid) => {
            const ids = new Set(by[cid].filter((r) => r.kind === 'order').map((r) => r.id)), bts = new Set(by[cid].filter((r) => r.kind === 'buy').map((r) => r.ts));
            lifeUpdate(cid, (L) => { if (ids.size) L.orders = (L.orders || []).filter((o) => !ids.has(o.id)); if (bts.size) L.buys = (L.buys || []).filter((b) => !(b.kind === 'takeout' && bts.has(b.ts))); });
        });
    }
    function tkEnsure() {
        const sa = document.querySelector('#takeoutApp .scroll-area'); if (!sa) return null;
        let box = $('tkHist');
        if (!box) {
            box = document.createElement('div'); box.id = 'tkHist'; box.className = 'tkh hidden'; sa.appendChild(box);
            box.addEventListener('click', async (e) => {
                const f = e.target.closest('[data-f]'); if (f) { tk.f = f.dataset.f; tkRender(); return; }
                const d = e.target.closest('[data-del]');
                if (d) { const r = tkRecords().find((x) => x.k === d.dataset.del); if (!r) return; if (await uiConfirm('删除这条外卖记录？', { ok: '删除' })) { tkDelete([r]); tkRender(); } return; }
                if (e.target.closest('[data-clear]')) { const rows = tkFiltered(); if (rows.length && await uiConfirm('清空当前列表里的 ' + rows.length + ' 条记录？删除后不能恢复。', { ok: '清空' })) { tkDelete(rows); tkRender(); } }
            });
            box.addEventListener('change', (e) => { if (e.target.id === 'tkhChar') { tk.c = e.target.value; tkRender(); } });
        }
        return box;
    }
    window.XTkHist = {
        open() {
            const box = tkEnsure(); if (!box) return; tk.open = true;
            ['merchantList', 'menuList', 'orderStatus'].forEach((id) => { const el = $(id); if (el) el.classList.add('hidden'); });
            document.querySelectorAll('.takeout-cat').forEach((el) => el.classList.toggle('active', el.dataset.cat === '历史记录'));
            box.classList.remove('hidden'); tkRender();
            const sa = box.closest('.scroll-area'); if (sa) sa.scrollTop = 0;
        },
        close() { tk.open = false; const box = $('tkHist'); if (box) box.classList.add('hidden'); document.querySelectorAll('.takeout-cat[data-cat="历史记录"]').forEach((el) => el.classList.remove('active')); },
        isOpen() { return tk.open && !!$('tkHist') && !$('tkHist').classList.contains('hidden'); }
    };
    function tkIcon() {
        const el = document.querySelector('.takeout-cat[data-cat="历史记录"]'); if (!el) return;
        let ic = el.querySelector('.tc-ic'); if (ic) ic.innerHTML = svg(IC.history);
    }
    tkEnsure(); tkIcon(); setTimeout(tkIcon, 700);
    { const ta = $('takeoutApp'); if (ta && window.MutationObserver) new MutationObserver(() => { if (ta.classList.contains('hidden')) window.XTkHist.close(); else { tkIcon(); tkEnsure(); } }).observe(ta, { attributes: true, attributeFilter: ['class'] }); }

    /* =====================================================================
     * 3) MCP 应用 + 4) 日常 —— 都住在原来的 #mcpApp 里：它的各个功能页（查岗 / 工具 / 一起听 / 日记 …）
     *    本来就和各自的脚本绑在一起，所以不搬走，只换「入口」：
     *      MCP 应用 = 查岗 / 工具 / 一起听      日常 = 其余的全部 + 原来「生活」里的早安晚安等
     * ===================================================================== */
    const LIFE = ['state', 'plan', 'care', 'days', 'vow', 'mail', 'diary', 'cart', 'notes', 'miss'];
    const HUB = ['peek', 'tools', 'together'];
    const NAME = { state: '状态', plan: '日程', care: '陪伴 · 专注', days: '纪念日', vow: '约定', mail: '信箱', diary: '日记', cart: '购物车', notes: '小本本', miss: '想念', peek: '查岗', tools: '工具', together: '一起听' };
    let opening = false, pendingMode = null;
    const appEl = () => $('mcpApp');
    function setTitle(t) { const e = $('mcpTitle'); if (e) e.textContent = t; }
    function setMode(m) { const a = appEl(); if (!a) return; a.dataset.mode = m; setTitle(m === 'hub' ? 'MCP' : '日常'); }
    function showGrid() {
        const a = appEl(); if (!a) return;
        a.classList.remove('mcp-sub'); a.removeAttribute('data-sub');
        try { mcpTab = '-'; } catch (e) { }
        setTitle(a.dataset.mode === 'hub' ? 'MCP' : '日常');
        renderLife(); renderHub();
    }
    function enterSub(tab) {
        const a = appEl(); if (!a) return;
        setMode(HUB.indexOf(tab) >= 0 ? 'hub' : 'life'); a.classList.add('mcp-sub'); a.dataset.sub = tab; setTitle(NAME[tab] || '');
        const sa = a.querySelector('.scroll-area'); if (sa) sa.scrollTop = 0;
    }
    window.smartBackMcp = function () {
        const a = appEl(); if (a && a.classList.contains('mcp-sub')) { showGrid(); return; }
        goHome();
    };
    window.openMcpMode = function (mode, tab) { pendingMode = mode || 'life'; openApp('mcp'); if (tab) setMcpTab(tab); };

    const wrapped = {};
    function installWrappers() {
        const oa = window.openApp;
        if (typeof oa === 'function' && !wrapped.open) {
            wrapped.open = 1;
            window.openApp = function (name) {
                if (name !== 'mcp') return oa.apply(this, arguments);
                opening = true; let r; try { r = oa.apply(this, arguments); } finally { opening = false; }
                const a = appEl(); if (a) { setMode(pendingMode || a.dataset.mode || 'life'); pendingMode = null; showGrid(); }
                return r;
            };
        }
        const st = window.setMcpTab;
        if (typeof st === 'function' && !wrapped.tab) {
            wrapped.tab = 1;
            window.setMcpTab = function (tab) {
                const r = st.apply(this, arguments);
                if (!opening && (LIFE.indexOf(tab) >= 0 || HUB.indexOf(tab) >= 0)) enterSub(tab);
                return r;
            };
        }
        const sc = window.stageClose;
        if (typeof sc === 'function' && !wrapped.stage) {
            wrapped.stage = 1;
            window.stageClose = function () { const r = sc.apply(this, arguments); setTimeout(() => { const a = appEl(); if (a && !a.classList.contains('hidden') && !a.classList.contains('mcp-sub')) renderLife(); }, 80); return r; };
        }
    }

    /* ---------- MCP 应用首页 ---------- */
    function hubChips() {
        let on = false, n = 0, host = '';
        try { on = !!(window.XTools && XTools.enabled()); } catch (e) { }
        try { n = (JSON.parse(sget('xt_mcp') || '[]') || []).length; } catch (e) { }
        try { host = new URL(API_URL).host; } catch (e) { }
        let song = ''; try { const s = window.tgNow && tgNow(); if (s && s.title) song = s.title; } catch (e) { }
        return '<div class="hub-stat"><i class="' + (on ? 'on' : '') + '">工具 ' + (on ? '已开启' : '未开启') + '</i><i class="' + (n ? 'on' : '') + '">外部服务 ' + n + ' 个</i>' + (host ? '<i>接口 ' + esc(host) + '</i>' : '<i>还没填接口</i>') + (song ? '<i class="on">正在听《' + esc(song) + '》</i>' : '') + '</div>';
    }
    function renderHub() {
        const box = $('mcpHub'); if (!box) return;
        const cards = [
            ['peek', 'eye', '查岗', '看 TA 在干嘛、看 TA 的手机、登录 TA 的账号，也可以让 TA 翻你的手机。会用到电量、网络、天气这些设备接口。'],
            ['tools', 'tools', '工具', '让 TA 在聊天里自己查天气、记日程、写小本本；还可以接入外部 MCP 服务。'],
            ['together', 'music', '一起听', '和 TA 一起听歌 / 看视频，TA 能感知歌词和进度；可接网易云。']
        ];
        box.innerHTML = '<p class="hub-lead">所有需要「接口」或外部服务的功能都收在这里：设备状态、外部 MCP 服务、音乐。</p>' + hubChips()
            + cards.map((c) => '<div class="hub-card" data-tab="' + c[0] + '"><div class="hub-ic">' + svg(IC[c[1]]) + '</div><div class="hub-mid"><b>' + c[2] + '</b><p>' + c[3] + '</p></div><span class="hub-chev">›</span></div>').join('')
            + '<p class="hub-note">TA 的日常、日记、信箱、纪念日这些不需要接口的，在桌面的「日常」里。</p>';
    }

    /* ---------- 日常：今日羁绊 + 心动卡 ---------- */
    const CARDS = [
        ['N', 'bowl', '一碗热汤面', '今天也要好好吃饭。{ta} 把最大的那一块留给了你。'],
        ['N', 'cup', '半杯热可可', '不用说话，坐在一起喝完它就很好。'],
        ['N', 'cloud', '一朵路过的云', '{ta} 抬头的时候，刚好那朵云长得像你。'],
        ['N', 'bell', '迟到的晚安', '说晚安的时候，{ta} 其实还想再多聊一会儿。'],
        ['N', 'note', '便利贴', '记得带伞。——{ta}'],
        ['N', 'sun', '晴天的早晨', '今天的光很软，像刚好落在你肩膀上。'],
        ['N', 'music', '半首歌', '耳机的另一边，{ta} 也在听同一首。'],
        ['N', 'camera', '糊掉的合照', '对焦失败了，但笑得很真。'],
        ['R', 'umbrella', '共伞', '雨不大，伞也不小，但 {ta} 还是往你这边偏了偏。'],
        ['R', 'mail', '没寄出的信', '写了很多遍又划掉，最后只剩一句：想你了。'],
        ['R', 'flower', '一小束花', '路过花店，{ta} 想起你说过喜欢这个颜色。'],
        ['R', 'key', '备用钥匙', '给你留了一把，什么时候来都可以。'],
        ['R', 'ticket', '电影票根', '两张并排的座位，{ta} 一直在偷看你的侧脸。'],
        ['R', 'clock', '多等了五分钟', '{ta} 说没关系，其实早到了半小时。'],
        ['R', 'book', '夹着书签的一页', '读到这里，{ta} 想把这句念给你听。'],
        ['R', 'timer', '专注的二十五分钟', '你认真做事的样子，{ta} 看了很久。'],
        ['SR', 'star', '流星许愿', '愿望很短：明年今天，也要一起看。'],
        ['SR', 'heart', '心跳的回音', '靠得近的时候，{ta} 能听见你的，也能听见自己的。'],
        ['SR', 'moon', '整夜的月亮', '睡不着也没关系，{ta} 陪你把月亮看完。'],
        ['SR', 'gift', '拆不完的礼物', '每一天都像一份没拆的礼物，而你是其中最好的那份。'],
        ['SR', 'link', '红线', '绕了很远的路，还是系在了你这里。'],
        ['SSR', 'heart', '专属心动', '整个世界都很吵，但 {ta} 的耳朵只给你留着。'],
        ['SSR', 'star', '银河摆渡', '{ta} 愿意把所有的星星都挪一挪，给你让出一条回家的路。'],
        ['SSR', 'flower', '永不凋谢的春天', '只要你在，{ta} 的每一天都是春天。']
    ].map((c, i) => ({ key: 'c' + (i + 1), r: c[0], ic: c[1], name: c[2], text: c[3] }));
    const BYKEY = {}; CARDS.forEach((c) => { BYKEY[c.key] = c; });
    const RPTS = { N: 1, R: 2, SR: 4, SSR: 8 };
    const cid = () => { try { return getActiveCharId(); } catch (e) { return null; } };
    const curChar = () => { try { const id = cid(); return id ? getChar(id) : null; } catch (e) { return null; } };
    function sameDay(ts) { const a = new Date(ts), b = new Date(); return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
    function quests(c) {
        const L = lifeOf(c), t = todayStr(), ck = L.checkin || {}, log = L.log || [];
        const chats = (c.chatHistory || []).filter((m) => m.role === 'user' && m.ts && sameDay(m.ts)).length;
        const meal = log.some((x) => x.type === 'meal' && x.date === t) || (L.orders || []).some((o) => o.ts && sameDay(o.ts));
        const note = log.some((x) => x.type === 'diary' && x.date === t) || (L.mail || []).some((m) => (m.ts || m.t) && sameDay(m.ts || m.t));
        return [
            { id: 'morning', t: '早安打卡', done: (ck.morning || []).indexOf(t) >= 0 },
            { id: 'chat', t: '和 ' + c.name + ' 聊几句', done: chats >= 3, sub: Math.min(chats, 3) + '/3' },
            { id: 'meal', t: '一起吃一顿', done: meal },
            { id: 'note', t: '写点今天的心情', done: note },
            { id: 'night', t: '晚安打卡', done: (ck.night || []).indexOf(t) >= 0 }
        ];
    }
    function cardStreak(L) {
        const set = new Set((L.cards || []).map((x) => x.date)); let n = 0, d = todayStr(); if (!set.has(d)) d = addDays(d, -1);
        while (set.has(d)) { n++; d = addDays(d, -1); } return n;
    }
    function questGo(id) {
        const click = (b) => { const el = $(b); if (el) el.click(); };
        if (id === 'morning') click('morningBtn');
        else if (id === 'night') click('nightBtn');
        else if (id === 'meal') click('mealBtn');
        else if (id === 'note') setMcpTab('diary');
        else if (id === 'chat') { const c = curChar(); if (c) { try { openChatWith(c.id); } catch (e) { openApp('chat'); } } }
    }
    function lifeTiles(c) {
        const q = c ? quests(c) : [], done = (id) => (q.find((x) => x.id === id) || {}).done;
        const missDot = $('missTabDot') && !$('missTabDot').classList.contains('hidden');
        return [
            ['此刻', [['tab', 'state', '状态', 'pulse'], ['tab', 'miss', '想念', 'heart', '', missDot], ['act', 'morning', '早安', 'sun', done('morning') ? '已打卡' : '', false, done('morning')], ['act', 'night', '晚安', 'moon', done('night') ? '已打卡' : '', false, done('night')]]],
            ['一起', [['act', 'meal', '一起吃饭', 'bowl', '', false, done('meal')], ['act', 'weather', '看天气', 'cloud'], ['act', 'photo', '拍照片', 'camera'], ['tab', 'care', '陪伴 · 专注', 'timer'], ['tab', 'plan', '日程', 'clock']]],
            ['留下', [['tab', 'diary', '日记', 'book', '', false, done('note')], ['tab', 'mail', '信箱', 'mail'], ['tab', 'notes', '小本本', 'note'], ['tab', 'vow', '约定', 'link'], ['tab', 'days', '纪念日', 'cake'], ['tab', 'cart', '购物车', 'bag'], ['act', 'gift', '礼物与日历', 'gift']]]
        ];
    }
    function renderLife() {
        const box = $('mcpHome'); if (!box) return;
        const c = curChar(); let h = '';
        if (c) {
            const L = lifeOf(c), q = quests(c), done = q.filter((x) => x.done).length, drawn = (L.cards || []).some((x) => x.date === todayStr());
            const C = 2 * Math.PI * 26, off = C * (1 - done / q.length), lv = 1 + Math.floor((L.bondPts || 0) / 20), st = cardStreak(L);
            const msg = drawn ? '今天的心动卡已经翻开啦' : done >= 3 ? '完成 ' + done + ' 项，可以翻今天的心动卡了' : '再完成 ' + (3 - done) + ' 项，就能翻今天的心动卡';
            h += '<div class="lq"><div class="lq-top"><div class="lq-ring"><svg viewBox="0 0 62 62"><circle class="bg" cx="31" cy="31" r="26"/><circle class="fg" cx="31" cy="31" r="26" stroke-dasharray="' + C.toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '"/></svg><em>' + done + '/' + q.length + '</em></div>'
                + '<div class="lq-tt"><b>今日羁绊 · Lv.' + lv + '</b><small>' + esc(msg) + (st ? '<br>连续翻卡 ' + st + ' 天' : '') + '</small></div></div>'
                + '<div class="lq-list">' + q.map((x) => '<div class="lq-item ' + (x.done ? 'done' : '') + '" data-q="' + x.id + '"><i class="dot"></i><span>' + esc(x.t) + '</span>' + (x.sub && !x.done ? '<small>' + x.sub + '</small>' : '') + '</div>').join('') + '</div>'
                + '<div class="lq-btns"><button id="lqDraw"' + (!drawn && done < 3 ? ' disabled' : '') + '>' + (drawn ? '看看今天的卡' : '翻开今日心动卡') + '</button><button class="ghost" id="lqAlbum">卡册 ' + new Set((L.cards || []).map((x) => x.key)).size + '/' + CARDS.length + '</button></div></div>';
        }
        lifeTiles(c).forEach((sec) => {
            h += '<div class="lf-sec">' + sec[0] + '</div><div class="lf-grid">' + sec[1].map((t) => '<div class="lf-tile ' + (t[6] ? 'done' : '') + '" data-kind="' + t[0] + '" data-id="' + t[1] + '"><div class="lf-ic">' + svg(IC[t[3]]) + '</div><span>' + t[2] + '</span>' + (t[4] ? '<small>' + t[4] + '</small>' : '') + (t[5] ? '<i class="lf-dot"></i>' : '') + '</div>').join('') + '</div>';
        });
        box.innerHTML = h;
    }
    function lifeAction(id) {
        const click = (b) => { const el = $(b); if (el) el.click(); };
        if (id === 'morning') click('morningBtn'); else if (id === 'night') click('nightBtn'); else if (id === 'meal') click('mealBtn');
        else if (id === 'weather') click('weatherBtn'); else if (id === 'photo') click('generatePhotoBtn');
        else if (id === 'gift') { openApp('toolkit'); setTimeout(() => { try { switchToolkitTab('calendar'); } catch (e) { } }, 0); }
    }
    function cardHtml(rec, c) {
        const k = BYKEY[rec.key]; if (!k) return '';
        return '<div class="hc-card hc-' + k.r + '"><div class="hc-r">' + k.r + '</div><div class="hc-i">' + svg(IC[k.ic]) + '</div><h3>' + esc(k.name) + '</h3><p>' + esc(k.text.replace(/\{ta\}/g, c ? c.name : 'TA')) + '</p></div>';
    }
    function showCard(rec, fresh) {
        const c = curChar(); if (!c || typeof stageOpen !== 'function') return;
        stageOpen(fresh ? '今日心动卡' : '心动卡', (b) => {
            b.innerHTML = '<div class="hc-wrap">' + cardHtml(rec, c) + '<div class="hc-say" id="hcSay" style="' + (rec.say ? '' : 'display:none') + '"><small>' + esc(c.name) + ' 说</small><span>' + esc(rec.say || '') + '</span></div></div>';
            if (fresh && !rec.say && typeof API_KEY !== 'undefined' && API_KEY && typeof callPersona === 'function') {
                const say = $('hcSay'); if (say) { say.style.display = ''; say.querySelector('span').textContent = '正在写小纸条…'; }
                const k = BYKEY[rec.key];
                callPersona(c.id, '我刚翻到一张「心动卡」：《' + k.name + '》（' + k.text.replace(/\{ta\}/g, c.name) + '）。请你用你自己的口吻，对我说一句和这张卡有关的话，口语、温柔，不超过40字。只输出这句话。', 1.0).then((t) => {
                    t = String(t || '').trim().replace(/^["“「]|["”」]$/g, '').slice(0, 80);
                    if (!t) { if (say) say.style.display = 'none'; return; }
                    lifeUpdate(c.id, (L) => { const x = (L.cards || []).find((y) => y.id === rec.id); if (x) x.say = t; });
                    const s2 = $('hcSay'); if (s2) { s2.style.display = ''; s2.querySelector('span').textContent = t; }
                }).catch(() => { const s2 = $('hcSay'); if (s2) s2.style.display = 'none'; });
            }
        }, () => renderLife());
    }
    function draw() {
        const c = curChar(); if (!c) { uiAlert('请先创建并选择一个角色'); return; }
        const L = lifeOf(c), today = todayStr(), had = (L.cards || []).find((x) => x.date === today);
        if (had) { showCard(had, false); return; }
        const q = quests(c), done = q.filter((x) => x.done).length;
        if (done < 3) { uiAlert('今天再完成 ' + (3 - done) + ' 项，就能翻心动卡啦'); return; }
        const w = done >= q.length ? { N: 35, R: 33, SR: 21, SSR: 11 } : { N: 58, R: 28, SR: 11, SSR: 3 };
        let roll = Math.random() * 100, rar = 'N'; for (const k of ['N', 'R', 'SR', 'SSR']) { if (roll < w[k]) { rar = k; break; } roll -= w[k]; }
        const owned = new Set((L.cards || []).map((x) => x.key)), pool = CARDS.filter((k) => k.r === rar), fresh = pool.filter((k) => !owned.has(k.key)), from = fresh.length ? fresh : pool;
        const pick = from[Math.floor(Math.random() * from.length)];
        const rec = { id: lifeId(), date: today, ts: Date.now(), key: pick.key, r: pick.r, say: '' };
        lifeUpdate(c.id, (X) => { X.cards = X.cards || []; X.cards.push(rec); X.bondPts = (X.bondPts || 0) + done * 2 + RPTS[pick.r]; });
        renderLife(); showCard(rec, true);
    }
    function album() {
        const c = curChar(); if (!c || typeof stageOpen !== 'function') return;
        const L = lifeOf(c), mine = {}; (L.cards || []).forEach((x) => { mine[x.key] = x; });
        stageOpen('心动卡册', (b) => {
            b.innerHTML = '<div class="hc-count">已收集 ' + Object.keys(mine).length + ' / ' + CARDS.length + '</div><div class="hc-grid">'
                + CARDS.map((k) => mine[k.key] ? '<div class="hc-mini hc-' + k.r + '" data-key="' + k.key + '">' + svg(IC[k.ic]) + '<span>' + esc(k.name) + '</span></div>' : '<div class="hc-mini lock">' + svg(IC.lock) + '<span>未获得</span></div>').join('') + '</div>';
            b.querySelectorAll('[data-key]').forEach((el) => el.addEventListener('click', () => showCard(mine[el.dataset.key], false)));
        }, () => renderLife());
    }

    /* ---------- 在 #mcpApp 里搭出两个首页容器并接事件 ---------- */
    function buildMcp() {
        const a = appEl(); if (!a || $('mcpHome')) return;
        const host = a.querySelector('.scroll-area'), card = a.querySelector('.mcp-card'); if (!host) return;
        const home = document.createElement('div'); home.id = 'mcpHome'; const hub = document.createElement('div'); hub.id = 'mcpHub';
        if (card) { card.after(hub); card.after(home); } else { host.appendChild(home); host.appendChild(hub); }
        a.dataset.mode = a.dataset.mode || 'life';
        home.addEventListener('click', (e) => {
            const q = e.target.closest('[data-q]'); if (q) { questGo(q.dataset.q); return; }
            if (e.target.closest('#lqDraw')) { draw(); return; }
            if (e.target.closest('#lqAlbum')) { album(); return; }
            const t = e.target.closest('.lf-tile'); if (!t) return;
            if (t.dataset.kind === 'tab') setMcpTab(t.dataset.id); else lifeAction(t.dataset.id);
        });
        hub.addEventListener('click', (e) => { const c = e.target.closest('.hub-card'); if (c) setMcpTab(c.dataset.tab); });
        const sel = $('mcpCharSelect'); if (sel) sel.addEventListener('change', () => setTimeout(() => { if (!a.classList.contains('mcp-sub')) renderLife(); }, 60));
        if (window.MutationObserver) new MutationObserver(() => { if (!a.classList.contains('hidden') && !a.classList.contains('mcp-sub') && !opening) { renderLife(); renderHub(); } }).observe(a, { attributes: true, attributeFilter: ['class'] });
        setInterval(() => { if (!a.classList.contains('hidden') && !a.classList.contains('mcp-sub') && !document.hidden) { renderLife(); renderHub(); } }, 30000);
    }

    /* ---------- 桌面图标：TA的生活 → 日常；新增 MCP；「生活」并入日常，不再单独放桌面 ---------- */
    function registerApps() {
        try {
            const m = HOME_APPS.find((a) => a.id === 'mcp'); if (m) { m.name = '日常'; m.go = () => openMcpMode('life'); }
            if (!HOME_APPS.some((a) => a.id === 'mcphub')) { const i = HOME_APPS.findIndex((a) => a.id === 'mcp'); HOME_APPS.splice(i >= 0 ? i + 1 : HOME_APPS.length, 0, { id: 'mcphub', name: 'MCP', cls: 'mcphub-icon', face: '(•̀ᴗ•́)', go: () => openMcpMode('hub') }); }
            if (HOME_GONE.indexOf('toolkit') < 0) HOME_GONE.push('toolkit');
            if (HOME_PAGE0.indexOf('mcphub') < 0) HOME_PAGE0.push('mcphub');
            GLYPH.mcphub = IC.plug;
        } catch (e) { }
        try { renderHome(); } catch (e) { }
    }

    /* ---------- 一键整理主屏：按类别归入文件夹（只动没进文件夹、没藏起来、不在底栏的图标） ---------- */
    const ORG = [
        ['生活服务', ['takeout', 'shopping', 'map', 'icost', 'period']],
        ['小天地', ['nest', 'homeland', 'study']],
        ['回忆日程', ['memo', 'album', 'agenda', 'countdown']],
        ['玩乐', ['games', 'tarot', 'match', 'forum', 'fanfic']],
        ['工具', ['mcphub', 'worldbook', 'theme']]
    ];
    async function organizeHome() {
        if (!(await uiConfirm('把桌面图标按类别归入 5 个文件夹：生活服务 / 小天地 / 回忆日程 / 玩乐 / 工具。微信、日常、亲密空间、设置留在外面。之后可以随时「取消整理」。', { ok: '整理' }))) return;
        const h = getHome(); let moved = 0;
        const loose = (id) => h.items.some((i) => i.t === 'a' && i.id === id) && h.dock.indexOf(id) < 0 && h.hidden.indexOf(id) < 0 && HOME_APPS.some((a) => a.id === id);
        ORG.forEach((o, n) => {
            const ids = o[1].filter(loose); if (!ids.length) return;
            let f = h.items.find((i) => i.t === 'f' && i.name === o[0]);
            const first = h.items.findIndex((i) => i.t === 'a' && i.id === ids[0]), pg = first >= 0 ? (h.items[first].page || 0) : 0;
            if (!f) { f = { t: 'f', id: 'fo' + Date.now().toString(36) + n, name: o[0], apps: [], page: pg }; h.items.splice(first >= 0 ? first : h.items.length, 0, f); }
            ids.forEach((id) => { if (f.apps.indexOf(id) < 0) f.apps.push(id); moved++; });
            h.items = h.items.filter((i) => !(i.t === 'a' && ids.indexOf(i.id) >= 0));
        });
        saveHome(h); try { renderHome(); } catch (e) { }
        uiAlert(moved ? '整理好啦，回桌面看看' : '没有需要整理的图标');
    }
    async function flattenHome() {
        if (!(await uiConfirm('把所有文件夹拆开，图标恢复成平铺。', { ok: '拆开' }))) return;
        const h = getHome(), out = [];
        h.items.forEach((i) => { if (i.t === 'f') (i.apps || []).forEach((id) => out.push({ t: 'a', id: id, page: i.page || 0 })); else out.push(i); });
        h.items = out; saveHome(h); try { renderHome(); } catch (e) { }
        uiAlert('已拆开');
    }
    function bindOrg() {
        const a = $('homeOrgBtn'), b = $('homeFlatBtn');
        if (a) a.onclick = organizeHome; if (b) b.onclick = flattenHome;
    }

    function init() {
        installWrappers(); buildMcp(); registerApps(); renderHub(); bindOrg();
        // 其他脚本晚一点才把 setMcpTab 再包一层（工具页），这里隔一会儿再检查一次，保证顺序不影响结果
        setTimeout(() => { registerApps(); }, 1500);
    }
    init();
})();
