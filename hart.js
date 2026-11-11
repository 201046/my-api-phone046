/* hart.js —— 白黑粉主页：4 款可以自己改图、改字、改装饰的桌面小组件 + 一键套用模板
 *   art_title  花体标题        art_div    颜文字分割线
 *   art_post   明信片卡        art_glass  毛玻璃信息卡
 * 数据存在桌面布局里：{ t:'w', kind:'art_*', data:{…} }，所以「我的主题」会连组件一起存、一起导出。
 * 文字里可以写：{date} 11月11日  {weekday} 周三  {time} 07:55  {ymd} 2026-11-11  {name} 角色名  {days} 在一起第几天  {weather} 天气 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => escapeHtml(String(s == null ? '' : s));
    const isArt = (k) => /^art_/.test(k || '');
    const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    /* ---------- 颜文字 / 装饰分割线（想加自己的：在编辑框里直接粘贴就行） ---------- */
    const DIVS = [
        '━━━━━━ ฅ˶•ᴗ•˶ฅ ━━━━━━',
        '･ﾟ✧ ───── ♡ ───── ✧ﾟ･',
        '⋆｡˚ ☁︎ ˚｡⋆ ┈┈┈ ⋆｡˚ ☁︎ ˚｡⋆',
        '•┈┈•┈•⊰ ♡ ⊱•┈•┈┈•',
        '✂ ┈┈┈┈┈ ˶ᵔ ᵕ ᵔ˶ ┈┈┈┈┈',
        'ʚ♡ɞ ・‥・ ʚ♡ɞ',
        '⁺˖ ⸜(｡˃ ᵕ ˂ )⸝♡ ˖⁺',
        '꒰ ˶• ༝ •˶꒱ ┈┈┈ ꒰ ˶• ༝ •˶꒱'
    ];

    const FACES = ['˶ᵔ ᵕ ᵔ˶', '(ᵔ◡ᵔ)♡', '₍ᐢ•ﻌ•ᐢ₎', '(๑•ᴗ•๑)', '⸜(｡˃ ᵕ ˂ )⸝', '˘͈ ᵕ ˘͈', 'ᵔ.ᵔ', '•ᴗ•', '૮ ˶ᵔ ᵕ ᵔ˶ ა', 'ʕ•ᴥ•ʔ'];

    const DEF = {
        art_title: { text: 'Hello, my dear', sub: '{date} · {weekday}', font: 'script', align: 'left', sz: 'm' },
        art_div: { text: DIVS[0], sz: 'm', color: 'sub' },
        art_post: {
            tone: 'light', metaL: '{time}', metaR: '{ymd}', pillL: '˶ᵔ ᵕ ᵔ˶', pillR: '(ᵔ◡ᵔ)♡', name: 'your name',
            tag: 'POSTMARK · HAVE A NICE DAY', title: '오늘도, 네 곁에서', quote: '星がほどける夜に、きみの名前をそっと呼んだ',
            sig: 'with love', sig2: 'xoxo', avL: '', avR: ''
        },
        art_glass: {
            tone: 'light', av: '', time: '{time}', say: 'また明日も、きみに会えますように ᵔ◡ᵔ', date: '{ymd}',
            div: DIVS[0], album: 'dear you ♡', p1: '', p2: '', p3: '', foot: 'Continue to...30%', pct: '30'
        }
    };
    const SLOTS = { art_post: ['avL', 'avR'], art_glass: ['av', 'p1', 'p2', 'p3'] };
    const TITLES = { art_title: '花体标题', art_div: '颜文字分割线', art_post: '明信片卡', art_glass: '毛玻璃信息卡' };

    const TONE = ['tone', '底色', 'pick', [['light', '白'], ['ink', '黑'], ['pink', '粉']]];
    const SIZE = ['sz', '大小', 'pick', [['s', '小'], ['m', '中'], ['l', '大']]];
    const SCHEMA = {
        art_title: [
            ['text', '标题（英文花体最好看）', 'text'],
            ['sub', '小字（可以用 {date} {weekday} {time} {name} {days}）', 'text'],
            ['font', '字体', 'pick', [['script', '花体'], ['sign', '签名体'], ['serif', '衬线']]],
            ['align', '位置', 'pick', [['left', '靠左'], ['center', '居中']]],
            SIZE
        ],
        art_div: [
            ['text', '分割线（点下面的预设，或者自己粘贴颜文字）', 'text', true],
            SIZE,
            ['color', '颜色', 'pick', [['sub', '灰'], ['pink', '粉'], ['ink', '黑']]]
        ],
        art_post: [
            TONE,
            ['metaL', '左上角小字', 'text'], ['metaR', '右上角小字', 'text'],
            ['avL', '左边头像（不选就用我的头像）', 'img'], ['avR', '右边头像（不选就用 TA 的头像）', 'img'],
            ['pillL', '左边小气泡（点下面的颜文字，或自己粘贴）', 'text', 'face'], ['pillR', '右边小气泡', 'text', 'face'],
            ['name', '@ 后面的名字', 'text'], ['tag', '邮戳标签', 'text'],
            ['title', '标题', 'text'], ['quote', '引用的话', 'area'],
            ['sig', '落款', 'text'], ['sig2', '落款右边', 'text']
        ],
        art_glass: [
            TONE,
            ['av', '头像（不选就用 TA 的头像）', 'img'],
            ['time', '时间', 'text'], ['say', '一句话', 'area'], ['date', '日期', 'text'],
            ['div', '分割线', 'text', true],
            ['album', '相册标题', 'text'],
            ['p1', '照片 1', 'img'], ['p2', '照片 2', 'img'], ['p3', '照片 3', 'img'],
            ['foot', '底部小字', 'text'], ['pct', '进度条（0–100，留空就不显示）', 'text']
        ]
    };

    /* ---------- 小图标 ---------- */
    const I = {
        back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
        home: '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" fill="currentColor" stroke="none"/></svg>',
        more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg>',
        bolt: '<svg viewBox="0 0 24 24"><path d="M13 3L5 13h6l-1 8 8-10h-6z" fill="currentColor" stroke="none"/></svg>',
        plus: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="15" height="14" rx="3"/><path d="M8 15l3-3.2 2.4 2.4 1.8-1.8 2.8 2.9"/><path d="M19 2.5v5M16.5 5h5"/></svg>'
    };

    /* ---------- 文字里的占位符 ---------- */
    function ctx() {
        const d = new Date(); let c = null, days = '', wx = null;
        try { const id = getActiveCharId(); c = id ? getChar(id) : null; } catch (e) { }
        try { wx = getWeather(); } catch (e) { }
        if (c) { try { const x = lifeOf(c).days.find(v => /在一起/.test(v.name)); if (x) days = Math.max(1, dayNum(todayStr()) - dayNum(x.date) + 1); } catch (e) { } }
        return {
            date: pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()), weekday: WD[d.getDay()],
            time: pad2(d.getHours()) + ':' + pad2(d.getMinutes()), ymd: todayStr(),
            name: c ? (c.name || 'TA') : 'TA', days: days === '' ? '—' : days, weather: (wx && wx.name) ? wx.name : 'today', _c: c
        };
    }
    const fill = (s, X) => String(s == null ? '' : s).replace(/\{(\w+)\}/g, (m, k) => (k !== '_c' && k in X) ? X[k] : m);
    const bgOf = (img) => 'background-image:url(\'' + String(avSrc(img)).replace(/'/g, '%27') + '\')';

    /* ---------- 渲染 ---------- */
    function html(w) {
        const k = w.kind, d = Object.assign({}, DEF[k] || {}, w.data || {}), X = ctx(), f = (s) => esc(fill(s, X));
        const root = (cls, inner) => '<div class="hw hw-art art wide ' + cls + '" data-w="' + w.id + '">' + inner + '</div>';
        const sz = ['s', 'm', 'l'].indexOf(d.sz) >= 0 ? d.sz : 'm';
        if (k === 'art_title') {
            const fam = d.font === 'sign' ? 'sign' : d.font === 'serif' ? 'serif' : 'script';
            return root('at al-' + (d.align === 'center' ? 'c' : 'l') + ' sz-' + sz,
                '<div class="at-t ff-' + fam + '">' + f(d.text) + '</div>' + (d.sub ? '<div class="at-s">' + f(d.sub) + '</div>' : ''));
        }
        if (k === 'art_div') {
            return root('ad sz-' + sz + ' co-' + (['sub', 'pink', 'ink'].indexOf(d.color) >= 0 ? d.color : 'sub'), '<div class="ad-t">' + f(d.text) + '</div>');
        }
        const tone = ['light', 'ink', 'pink'].indexOf(d.tone) >= 0 ? d.tone : 'light';
        const av = (img, fallback, slot, cls) => '<span class="' + cls + '" data-slot="' + slot + '"' + (img ? ' style="' + bgOf(img) + '"' : '') + '>' + (img ? '' : fallback) + '</span>';
        if (k === 'art_post') {
            const me = (() => { try { return myAvatarInner(); } catch (e) { return ''; } })();
            const ta = X._c ? charAvatarInner(X._c) : (() => { try { return DEFAV(); } catch (e) { return ''; } })();
            return root('ap-w', '<div class="art-c t-' + tone + ' ap">' +
                '<div class="ap-top"><span>' + f(d.metaL) + '</span><span>' + f(d.metaR) + '</span></div><div class="ap-dots"></div>' +
                '<div class="ap-card"><i class="ap-n l"></i><i class="ap-n r"></i>' +
                '<div class="ap-avs">' + (d.pillL ? '<b class="ap-pill l">' + f(d.pillL) + '</b>' : '') +
                av(d.avL, me, 'avL', 'ap-av') + av(d.avR, ta, 'avR', 'ap-av') +
                (d.pillR ? '<b class="ap-pill r">' + f(d.pillR) + '</b>' : '') + '</div>' +
                '<div class="ap-at">@</div>' + (d.name ? '<div class="ap-name">' + f(d.name) + '</div>' : '') +
                (d.tag ? '<div class="ap-tag">' + f(d.tag) + '</div>' : '') +
                (d.title ? '<div class="ap-title">' + f(d.title) + '</div>' : '') +
                (d.quote ? '<div class="ap-quote">“' + f(d.quote).replace(/\n/g, '<br>') + '”</div>' : '') +
                ((d.sig || d.sig2) ? '<div class="ap-sig">' + (d.sig ? '<span>—— ' + f(d.sig) + '</span>' : '') + (d.sig2 ? '<em>' + f(d.sig2) + ' ✎</em>' : '') + '</div>' : '') +
                '</div></div>');
        }
        if (k === 'art_glass') {
            const ta = X._c ? charAvatarInner(X._c) : (() => { try { return DEFAV(); } catch (e) { return ''; } })();
            const pic = (slot) => d[slot] ? '<span class="ag-p" data-slot="' + slot + '" style="' + bgOf(d[slot]) + '"></span>' : '<span class="ag-p e" data-slot="' + slot + '"><i>✧</i></span>';
            const pct = parseFloat(d.pct), hasP = String(d.pct).trim() !== '' && isFinite(pct);
            return root('ag-w', '<div class="art-c t-' + tone + ' ag">' +
                '<div class="ag-head">' + av(d.av, ta, 'av', 'ag-av') +
                '<div class="ag-txt"><div class="ag-time">' + f(d.time) + '</div><div class="ag-say">' + f(d.say).replace(/\n/g, '<br>') + '</div><div class="ag-date">' + f(d.date) + '</div></div></div>' +
                (d.div ? '<div class="ag-div">' + f(d.div) + '</div>' : '') +
                '<div class="ag-bar"><span class="ag-ic">' + I.back + '</span><b>' + f(d.album) + '</b><span class="ag-ic">' + I.home + '</span><span class="ag-ic">' + I.more + '</span></div>' +
                '<div class="ag-pics">' + pic('p1') + pic('p2') + pic('p3') + '</div>' +
                '<div class="ag-foot"><span class="ag-bolt">' + I.bolt + '</span><b>' + f(d.foot) + '</b><span class="ag-plus">' + I.plus + '</span></div>' +
                (hasP ? '<div class="ag-prog" style="--p:' + Math.max(0, Math.min(100, pct)) + '%"><i></i></div>' : '') +
                '</div>');
        }
        return root('', '');
    }

    /* ---------- 点击：点图片直接换图，点别处打开编辑 ---------- */
    function itemOf(id) { const h = getHome(); return { h: h, it: h.items.find(x => x.id === id) }; }
    function pickSlot(id, slot) {
        homePickImage((data) => {
            const r = itemOf(id); if (!r.it) return;
            r.it.data = r.it.data || {}; r.it.data[slot] = data; saveHome(r.h); renderHome();
        }, slot[0] === 'p' ? 640 : 360);
    }
    function click(it, e) {
        const s = e && e.target && e.target.closest ? e.target.closest('[data-slot]') : null;
        if (s && SLOTS[it.kind] && SLOTS[it.kind].indexOf(s.dataset.slot) >= 0) { pickSlot(it.id, s.dataset.slot); return; }
        edit(it.id);
    }

    /* ---------- 编辑面板 ---------- */
    function mask(inner) {
        const m = document.createElement('div'); m.className = 'dd-mask'; m.innerHTML = '<div class="dd-sheet hart-sheet">' + inner + '</div>';
        m.addEventListener('mousedown', (e) => { if (e.target === m) m.remove(); });
        (document.querySelector('.phone') || document.body).appendChild(m); return m;
    }
    function fieldHtml(fd, cur) {
        const k = fd[0], label = fd[1], type = fd[2], v = cur[k] == null ? '' : cur[k];
        let o = '<label>' + esc(label) + '</label>';
        if (type === 'text') {
            o += '<input type="text" data-k="' + k + '" value="' + esc(v) + '" autocomplete="off">';
            if (fd[3]) { const L = fd[3] === 'face' ? FACES : DIVS; o += '<div class="hart-chips">' + L.map((x, i) => '<button type="button" data-chip="' + i + '" data-set="' + (fd[3] === 'face' ? 'face' : 'div') + '" data-for="' + k + '">' + esc(x) + '</button>').join('') + '</div>'; }
        } else if (type === 'area') o += '<textarea data-k="' + k + '" rows="3">' + esc(v) + '</textarea>';
        else if (type === 'pick') o += '<div class="hart-pick" data-k="' + k + '">' + fd[3].map(p => '<button type="button" data-pk="' + p[0] + '" class="' + (String(v) === p[0] ? 'on' : '') + '">' + p[1] + '</button>').join('') + '</div>';
        else if (type === 'img') o += '<div class="hart-img" data-k="' + k + '"><span class="hi-pv"' + (v ? ' style="' + bgOf(v) + '"' : '') + '></span><button type="button" data-a="pick" data-k="' + k + '">换图</button><button type="button" data-a="clear" data-k="' + k + '">清除</button></div>';
        return o;
    }
    function edit(id) {
        const r = itemOf(id), it = r.it; if (!it || !SCHEMA[it.kind]) return;
        const base = DEF[it.kind], cur = Object.assign({}, base, it.data || {});
        const m = mask('<h3 class="dd-h">' + TITLES[it.kind] + '</h3>' +
            '<p class="dd-tip hart-tip">文字想改就改，留空就不显示。可以写 {date}（11.11）{weekday}（Wed）{time} {name} {days}，会自动换成真的日期、时间和天数。</p>' +
            '<div class="hart-form">' + SCHEMA[it.kind].map(fd => fieldHtml(fd, cur)).join('') + '</div>' +
            '<div class="dd-btns"><button data-a="reset">恢复默认</button><button data-a="cancel">取消</button><button data-a="ok" class="pri">保存</button></div>');
        const refreshPv = (k) => { const pv = m.querySelector('.hart-img[data-k="' + k + '"] .hi-pv'); if (pv) pv.setAttribute('style', cur[k] ? bgOf(cur[k]) : ''); };
        const done = () => { m.remove(); try { renderHome(); } catch (e) { } try { const ed = $('homeEditApp'); if (ed && !ed.classList.contains('hidden')) renderHomeEdit(); } catch (e) { } };
        m.addEventListener('click', async (e) => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.pk != null) { const row = b.parentNode; cur[row.dataset.k] = b.dataset.pk; row.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); return; }
            if (b.dataset.chip != null) { const inp = m.querySelector('input[data-k="' + b.dataset['for'] + '"]'); if (inp) inp.value = (b.dataset.set === 'face' ? FACES : DIVS)[+b.dataset.chip]; return; }
            const a = b.dataset.a, k = b.dataset.k;
            if (a === 'pick') { homePickImage((data) => { cur[k] = data; refreshPv(k); }, k[0] === 'p' ? 640 : 360); }
            else if (a === 'clear') { cur[k] = ''; refreshPv(k); }
            else if (a === 'cancel') m.remove();
            else if (a === 'reset') {
                if (!(await uiConfirm('这一块恢复成默认的文字和样子吗？（图片也会清掉）'))) return;
                const r2 = itemOf(id); if (r2.it) { r2.it.data = {}; saveHome(r2.h); } done();
            } else if (a === 'ok') {
                m.querySelectorAll('input[data-k],textarea[data-k]').forEach(el => { cur[el.dataset.k] = el.value; });
                const r2 = itemOf(id); if (!r2.it) { m.remove(); return; }
                const out = {}; Object.keys(cur).forEach(x => { if (cur[x] !== base[x]) out[x] = cur[x]; });
                r2.it.data = out; saveHome(r2.h); done();
            }
        });
    }

    /* ---------- 添加 / 模板 ---------- */
    const wipe = (x) => { delete x.gr; delete x.gc; delete x.fx; delete x.fy; delete x.chk; };
    function add(kind) {
        const h = getHome(), pg = window.homePage || 0;
        const w = { t: 'w', id: 'w_' + kind.slice(4) + Date.now().toString(36), kind: kind, size: 'wide', data: {}, page: pg };
        let at = h.items.findIndex(x => (x.page || 0) === pg); if (at < 0) at = h.items.length;
        h.items.forEach(x => { if ((x.page || 0) === pg) wipe(x); });
        h.items.splice(at, 0, w); h.hartFix = 1; saveHome(h); renderHomeEdit(); renderHome();
        uiAlert('已放到第 ' + (pg + 1) + ' 页最上面，点它就能改图改字，也可以用 ↑↓ 调整位置');
    }
    /* ---------- 排版：每一页最多 1 个组件，图标错落摆（蜂巢式），页面高度固定、不用上下滑 ----------
       第 1 页 = 毛玻璃卡（上 2 下 3 个图标）；第 2 页 = 明信片（上 3 下 2 个图标）；剩下的图标放在后面的页，一页最多 13 个。
       手机屏幕矮、放不下时，会自动把最后一行挪到下一页。 */
    const mk = (id, kind) => ({ t: 'w', id: id, kind: kind, size: 'wide', data: {}, page: 0 });
    const XS = { a: [.07, .62], 3: [0, .383, .766], 2: [.1915, .5745] };   // 横向位置（占内容宽度的比例）：3 个一行 / 2 个一行错开半格 / 组件上方一左一右
    const DY = { a: [0, 10], 3: [6, 0, 10], 2: [0, 8] };                  // 每个图标再上下错开一点，像随手摆的
    const GAP_MIN = 6, GAP_MAX = 56;
    function probeH(kind, data, cw) {   // 在屏幕外量一下组件真实高度（跟字多字少有关）
        const fb = kind === 'art_post' ? 342 : kind === 'art_glass' ? 319 : 90, d = $('desktop'); if (!d) return fb;
        const box = document.createElement('div');
        box.style.cssText = 'position:absolute;left:-9999px;top:0;width:' + cw + 'px;visibility:hidden;pointer-events:none';
        try { box.innerHTML = html({ id: 'probe', kind: kind, data: data || {} }); d.appendChild(box); const hh = box.firstElementChild ? box.firstElementChild.offsetHeight : 0; box.remove(); return hh > 40 ? hh : fb; }
        catch (e) { try { box.remove(); } catch (x) { } return fb; }
    }
    function arrange(h) {
        const g = $('desktopGrid'), cs = g ? getComputedStyle(g) : null, num = (v) => parseFloat(v) || 0;
        const cw = g && g.clientWidth ? g.clientWidth - num(cs.paddingLeft) - num(cs.paddingRight) : 350;
        const H = (g && g.clientHeight ? g.clientHeight - num(cs.paddingTop) - num(cs.paddingBottom) : 634) - 14;   // 留一点余量，保证不会多出一截要往下滑
        const ai = g && g.querySelector('.app-icon'), Ih = ai && ai.offsetHeight > 40 ? ai.offsetHeight : 81;
        const rowH = (k) => Ih + Math.max.apply(null, DY[k]), cap = (rows) => rows.reduce((s, k) => s + (k === 'W' ? 0 : XS[k].length), 0);
        const dock = h.dock || [], hid = h.hidden || [];
        const isIcon = (x) => x.t === 'a' || x.t === 'f';
        const icons = h.items.filter(x => isIcon(x) && dock.indexOf(x.id) < 0 && hid.indexOf(x.id) < 0);
        const fixed = h.items.filter(x => isIcon(x) && !(dock.indexOf(x.id) < 0 && hid.indexOf(x.id) < 0));      // Dock 里的、隐藏的：不动
        const others = h.items.filter(x => x.t === 'w' && !isArt(x.kind) && x.kind !== 'us');                      // 你自己放的别的组件：挪到最后一页
        const glass = h.items.find(x => x.kind === 'art_glass') || mk('w_aglass', 'art_glass');
        const post = h.items.find(x => x.kind === 'art_post') || mk('w_apost', 'art_post');
        const gH = probeH('art_glass', glass.data, cw), pH = probeH('art_post', post.data, cw);
        const fit = (pat, wH) => { const r = pat.slice(), need = (rr) => rr.reduce((s, k) => s + (k === 'W' ? wH : rowH(k)), 0) + GAP_MIN * (rr.length - 1); while (r.length > 1 && need(r) > H) r.pop(); return r; };
        const P0 = fit(['a', 'W', 3], gH), P1 = fit([3, 'W', 'a'], pH), PL = fit([3, 2, 3, 2, 3], 0);
        const q = icons.slice(), pages = [];
        pages.push({ w: glass, wH: gH, rows: P0, list: q.splice(0, cap(P0)) });
        pages.push({ w: post, wH: pH, rows: P1, list: q.splice(0, cap(P1)) });
        while (q.length) pages.push({ w: null, wH: 0, rows: PL, list: q.splice(0, cap(PL)) });
        pages.forEach((p, i) => {
            const hs = p.rows.map(k => k === 'W' ? p.wH : rowH(k)), total = hs.reduce((a, b) => a + b, 0), n = p.rows.length;
            const gap = n > 1 ? Math.min(GAP_MAX, Math.max(GAP_MIN, (H - total) / (n - 1 + .6))) : 0;
            let y = Math.max(0, Math.min(24, (H - total - gap * (n - 1)) / 2)), k = 0;
            p.rows.forEach((kind, ri) => {
                if (kind === 'W') { p.w.fx = 0; p.w.fy = Math.round(y); }
                else { const xs = XS[kind], dy = DY[kind]; for (let c = 0; c < xs.length && k < p.list.length; c++, k++) { p.list[k].fx = xs[c]; p.list[k].fy = Math.round(y + dy[c]); } }
                y += hs[ri] + gap;
            });
            [p.w].concat(p.list).forEach(x => { if (!x) return; x.page = i; delete x.chk; delete x.gr; delete x.gc; });
        });
        const last = pages.length - 1;
        others.forEach(x => { wipe(x); x.page = last; });
        fixed.forEach(x => { if ((x.page || 0) > last) x.page = last; });
        h.items = [].concat.apply([], pages.map(p => (p.w ? [p.w] : []).concat(p.list))).concat(others, fixed);
        h.pages = pages.length; h.hartFix = 1;
    }
    const KEYS = ['homeLayout', 'themeMode', 'themeColor', 'homeIconStyle', 'homeWidgetStyle', 'uiSettings'];
    async function applyPreset() {
        if (!(await uiConfirm('把桌面换成「白黑粉」新版面吗？\n每一页放一个组件（第 1 页毛玻璃卡、第 2 页明信片），图标重新错落摆好，页面不用上下滑。你自己放的别的小组件会挪到最后一页。不喜欢可以点「恢复套用前的样子」。'))) return;
        try { const b = {}; KEYS.forEach(k => { b[k] = store.getItem(k); }); store.setItem('homeLayoutBackup', JSON.stringify(b)); } catch (e) { }
        try { setTheme('mpb'); } catch (e) { }
        settle();
        uiAlert('换好啦～左右滑动看每一页，点组件就能改图改字');
    }
    function undo() {
        let b = null; try { b = JSON.parse(store.getItem('homeLayoutBackup') || 'null'); } catch (e) { }
        if (!b) { uiAlert('还没有可以恢复的旧样子（要先点过「一键套用」）'); return; }
        KEYS.forEach(k => { try { if (b[k] == null) store.removeItem(k); else store.setItem(k, b[k]); } catch (e) { } });
        try { applyMode(store.getItem('themeMode') || 'cream'); setAccent(store.getItem('themeColor') || THEMES.cream); } catch (e) { }
        try { applyUI(); } catch (e) { } try { renderUIControls(); } catch (e) { }
        try { store.removeItem('homeLayoutBackup'); } catch (e) { }
        renderHome(); try { renderHomeEdit(); } catch (e) { } try { markStyle(); } catch (e) { }
        uiAlert('已经恢复到套用之前的样子');
    }
    document.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('#hartApply,#hartUndo'); if (!b) return;
        if (b.id === 'hartApply') applyPreset(); else undo();
    });

    function settle() {
        try {
            const h = getHome(); arrange(h); saveHome(h);
            window.homePage = 0; renderHome(); try { renderHomeEdit(); } catch (e) { }
        } catch (e) { console.warn('hart settle', e); }
    }

    function fixShellPositions() {
        try {
            const h = getHome();
            if (h.hartFix || !h.items.some(x => x.t === 'w' && isArt(x.kind))) return false;
            h.hartFix = 1; h.items.forEach(wipe); saveHome(h); return true;
        } catch (e) { return false; }
    }

    window.HART = { arrange: arrange, settle: settle, html: html, click: click, edit: edit, add: add, applyPreset: applyPreset, undo: undo, DIVS: DIVS };
    // 默认桌面里的新组件在这个文件加载之前画的是空壳，加载完补画一次
    const fresh = fixShellPositions();
    setTimeout(() => { try { renderHome(); } catch (e) { } if (fresh) setTimeout(settle, 200); }, 0);
})();
