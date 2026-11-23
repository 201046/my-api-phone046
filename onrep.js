/* onrep.js（v182）线上回复习惯
 *  每个角色单独设置：TA 在线上聊天里 一次回几条 / 每条多长 / 气泡间隔 / 主动找你的频率 /
 *  标点风格 / 颜文字 / 表情包 / 追问程度 / 自己补一句要求。
 *  设置存在角色身上（c.onRep），默认全是「自动」= 和以前完全一样。
 *  生效方式：① 写进提示词（script.js buildChatMessages）② 条数上限 / 下限在本地兜底（chatReply 的 segsOf）
 *           ③ 气泡间隔、主动消息各有一个小开关（replyPace / proactiveTick）。
 *  入口：聊天详情 →「聊天」板块 →「回复习惯」。线下模式不受影响（线下字数在原来的位置设置）。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const toInt = (v, lo, hi, d) => { const n = parseInt(v, 10); return n >= lo && n <= hi ? n : d; };

    const NS = [['auto', '默认（1~4 条）', 0, 0], ['1', '只发 1 条', 1, 1], ['1-2', '1~2 条', 1, 2], ['2-3', '2~3 条', 2, 3], ['3-5', '3~5 条', 3, 5]];
    const LENS = [['auto', '默认（像真人，一般一到几句）'], ['xs', '很短：不超过 10 字', 1, 10], ['s', '短：10~25 字', 10, 25], ['m', '中：25~60 字', 25, 60], ['l', '长：60~120 字', 60, 120]];
    const PACES = [['follow', '跟随设置里的全局选项'], ['fast', '一次全出来'], ['natural', '自然'], ['slow', '慢'], ['slower', '很慢']];
    const PROS = [['follow', '跟随设置里的全局选项'], ['less', '偶尔（比全局少很多）'], ['off', '不主动找我']];
    const PUNCT = [['auto', '默认'], ['loose', '像真人发微信：句末不加句号，少用逗号'], ['full', '标点完整、句子规整']];
    const FACE = [['auto', '默认'], ['none', '不用颜文字'], ['low', '很少用'], ['high', '多用颜文字和语气词']];
    const STK = [['auto', '默认'], ['none', '不发表情包'], ['low', '偶尔发'], ['high', '爱发表情包']];
    const ASK = [['auto', '默认'], ['passive', '少追问，以回应我为主'], ['active', '爱追问、爱抛话题']];
    const PRESETS = [
        ['默认（全部恢复自动）', {}],
        ['像真人发微信：2~4 条短句', { nMin: 2, nMax: 4, len: 's', punct: 'loose' }],
        ['话痨：3~5 条，爱追问', { nMin: 3, nMax: 5, len: 's', punct: 'loose', ask: 'active' }],
        ['惜字如金：1 条很短', { nMin: 1, nMax: 1, len: 'xs', ask: 'passive' }],
        ['长段倾诉：1~2 条，每条长', { nMin: 1, nMax: 2, len: 'l', punct: 'full' }]
    ];

    const lab = (list, v) => (list.find((x) => x[0] === v) || list[0])[1];
    function cfg(c) {
        const o = (c && c.onRep && typeof c.onRep === 'object') ? c.onRep : {};
        const pick = (list, v) => list.some((x) => x[0] === v) ? v : list[0][0];
        const lo = toInt(o.nMin, 1, 12, 0), hi = toInt(o.nMax, 1, 12, 0);
        const r = { nMin: 0, nMax: 0, len: 'auto', lMin: 0, lMax: 0, pace: pick(PACES, o.pace), pro: pick(PROS, o.pro), punct: pick(PUNCT, o.punct), face: pick(FACE, o.face), stk: pick(STK, o.stk), ask: pick(ASK, o.ask), free: String(o.free || '').slice(0, 200) };
        if (lo || hi) { r.nMax = Math.max(lo, hi) || lo; r.nMin = Math.min(lo || r.nMax, r.nMax); }
        if (o.len === 'c') { const a = toInt(o.lMin, 1, 2000, 0), b = toInt(o.lMax, 1, 2000, 0); if (a || b) { r.len = 'c'; r.lMax = Math.max(a, b); r.lMin = Math.min(a || b, b || a); } }
        else r.len = pick(LENS, o.len);
        return r;
    }
    const lenRange = (g) => { if (g.len === 'c') return [g.lMin, g.lMax]; const x = LENS.find((y) => y[0] === g.len); return x && x[2] ? [x[2], x[3]] : null; };
    const nLabel = (g) => !g.nMax ? '默认（1~4 条）' : g.nMin === g.nMax ? '只发 ' + g.nMax + ' 条' : g.nMin + '~' + g.nMax + ' 条';
    const lLabel = (g) => { if (g.len === 'c') return g.lMin === g.lMax ? '约 ' + g.lMax + ' 字' : g.lMin + '~' + g.lMax + ' 字'; if (g.len === 'auto') return '默认'; return (lab(LENS, g.len).split('：')[1] || '默认'); };

    /* ---------- 提示词 ---------- */
    function splitHint(c) {   // 没改过条数就返回 null，script.js 继续用原来的 SPLIT_HINT
        const g = cfg(c); if (!g.nMax) return null;
        const how = g.nMin === g.nMax ? '固定拆成 ' + g.nMax + ' 条' : '拆成 ' + g.nMin + '~' + g.nMax + ' 条';
        return '\n\n【聊天格式】你正在用微信和我聊天。像真人发消息一样，每次回复' + how + '短消息，每条单独占一行（用换行分开），不要写成一大段，也不要出现空行。条数以这一句为准，不要多也不要少。';
    }
    function rule(c) {
        const g = cfg(c), L = [], r = lenRange(g);
        if (r) L.push('每条消息' + (g.len === 'xs' ? '很短，一般不超过 ' + r[1] + ' 个字' : '约 ' + r[0] + '~' + r[1] + ' 个字') + '（颜文字、表情包不计字数）');
        if (g.punct === 'loose') L.push('像真人在手机上打字：句末不加句号，少用逗号，想停顿就换行或空一格，偶尔用「～」「…」');
        if (g.punct === 'full') L.push('标点完整，句子规整');
        if (g.face === 'none') L.push('不用颜文字');
        if (g.face === 'low') L.push('颜文字很少用，大部分消息不带');
        if (g.face === 'high') L.push('多用颜文字和语气词（啊、呀、嘛、哦），情绪表达得更外露');
        if (g.stk === 'none') L.push('不发表情包');
        if (g.stk === 'low') L.push('表情包很少发，十条里最多一两次');
        if (g.stk === 'high') L.push('爱发表情包，情绪到了就用表情包回应');
        if (g.ask === 'passive') L.push('以回应我说的话为主，少主动追问、少抛新话题');
        if (g.ask === 'active') L.push('爱追问细节、爱抛新话题，让聊天一直有来有回');
        if (g.free) L.push(g.free);
        return L.length ? '\n\n【线上回复习惯（我在聊天设置里定的，和上面的默认文风冲突时以这里为准）】\n' + L.map((x) => '- ' + x).join('\n') : '';
    }

    /* ---------- 条数兜底：太多就把多出来的文字并进前一条；太少就按句子拆开 ---------- */
    const special = (s) => /[\[［【]\s*(?:语音|voice|表情|图片|转账|红包|引用|撤回|心声)/i.test(s);
    function fit(segs, c, partial) {
        try {
            const g = cfg(c); if (!g.nMax || !segs || !segs.length) return segs;
            let a = segs.slice();
            while (a.length > g.nMax) {
                let k = -1;
                for (let i = a.length - 1; i > 0; i--) if (!special(a[i]) && !special(a[i - 1])) { k = i; break; }
                if (k < 0) break;
                a.splice(k - 1, 2, a[k - 1] + ' ' + a[k]);
            }
            if (!partial && a.length < g.nMin) {
                let guard = 0;
                while (a.length < g.nMin && guard++ < 8) {
                    let bi = -1, bl = 0;
                    a.forEach((s, i) => { if (!special(s) && s.length > bl) { bl = s.length; bi = i; } });
                    if (bi < 0 || bl < 14) break;
                    const ps = a[bi].match(/[^。！？!?～~…\n]+[。！？!?～~…]*/g) || [];
                    if (ps.length < 2) break;
                    const half = a[bi].length / 2; let acc = '', cut = 0;
                    for (let i = 0; i < ps.length - 1; i++) { acc += ps[i]; cut = i + 1; if (acc.length >= half) break; }
                    const x = ps.slice(0, cut).join('').trim(), y = ps.slice(cut).join('').trim();
                    if (!x || !y) break;
                    a.splice(bi, 1, x, y);
                }
            }
            return a;
        } catch (e) { return segs; }
    }

    const pace = (c) => { const p = cfg(c).pace; return p === 'follow' ? null : p; };
    function proOk(c) { const p = cfg(c).pro; if (p === 'off') return false; if (p === 'less') return Math.random() < 0.33; return true; }

    /* ---------- 最近的实际情况（只读聊天记录） ---------- */
    function recent(c) {
        const H = (c && c.chatHistory) || [], rounds = []; let cur = null, lastTs = 0;
        H.forEach((m) => {
            if (!m || m.rej) return;
            if (m.role === 'user') { cur = null; return; }
            if (m.role !== 'assistant' || m.off === true) return;
            const t = m.ts || 0;
            if (!cur || (t && lastTs && t - lastTs > 60000)) { cur = { n: 0, ch: 0, tx: 0 }; rounds.push(cur); }
            lastTs = t; cur.n++;
            const s = String(m.content || '');
            if (!/^\[(?:语音|图片|表情包|转账|红包)/.test(s) && !m.face && !m.img) { cur.tx++; cur.ch += s.replace(/\s+/g, '').length; }
        });
        const r = rounds.slice(-20); if (!r.length) return '';
        const n = r.reduce((x, y) => x + y.n, 0), tx = r.reduce((x, y) => x + y.tx, 0), ch = r.reduce((x, y) => x + y.ch, 0);
        return '最近 ' + r.length + ' 轮：TA 平均每轮发 ' + (n / r.length).toFixed(1) + ' 条' + (tx ? '，每条约 ' + Math.round(ch / tx) + ' 字' : '') + '。';
    }

    /* ---------- 界面 ---------- */
    const CSS = '#onRepApp .or-card{background:var(--card-bg);border-radius:14px;padding:12px 14px;margin:0 0 10px;font-size:13.5px;line-height:1.7;color:var(--text-sub)}'
        + '#onRepApp .or-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}'
        + '#onRepApp .or-chips button{border:.5px solid var(--border-color);background:var(--card-bg);color:var(--theme-dark);border-radius:999px;padding:8px 14px;font:inherit;font-size:13px;cursor:pointer}'
        + '#onRepApp .or-chips button:active{transform:scale(.96)}'
        + '#onRepApp .or-v{max-width:58%;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
        + '#onRepApp .cell-item{cursor:pointer}'
        + '#onRepEntry .cell-item{cursor:pointer}';
    function curChar() { const id = typeof currentChatCharId !== 'undefined' ? currentChatCharId : null; return id ? getChar(id) : null; }
    function summary(c) {
        const g = cfg(c), p = [];
        if (g.nMax) p.push(nLabel(g)); if (g.len !== 'auto') p.push(lLabel(g));
        ['pace', 'pro', 'punct', 'face', 'stk', 'ask'].forEach((k) => { if (g[k] !== 'auto' && g[k] !== 'follow') p.push('+'); });
        const extra = p.filter((x) => x === '+').length; const main = p.filter((x) => x !== '+');
        if (g.free) main.push('自定义');
        return main.length || extra ? main.join(' · ') + (extra ? (main.length ? ' · ' : '') + extra + ' 项设置' : '') : '默认';
    }
    function buildEntry() {
        const app = $('chatDetailApp'); if (!app || $('onRepEntry')) return;
        const sc = app.querySelector('.scroll-area'); if (!sc) return;
        if (!$('onRepCss')) { const st = document.createElement('style'); st.id = 'onRepCss'; st.textContent = CSS; document.head.appendChild(st); }
        const box = document.createElement('div'); box.id = 'onRepEntry'; box.setAttribute('data-t', 'chat'); box.style.order = 35;
        box.innerHTML = '<p class="section-title">线上回复习惯</p><div class="cell-group"><div class="cell-item" id="onRepGo"><span>条数 · 长度 · 频率 · 语气</span><span style="display:flex;align-items:center;gap:6px"><span class="cell-value" id="onRepSum"></span><span class="cell-arrow">›</span></span></div></div><p class="hint-line">让 TA 每次回几条、每条多长、多久回一条、会不会主动找你，都可以单独为这个角色定。</p>';
        sc.appendChild(box); $('onRepGo').onclick = openPage;
        refreshEntry();
    }
    function refreshEntry() { const c = curChar(), s = $('onRepSum'); if (s && c) s.textContent = summary(c); }
    function ensurePage() {
        let p = $('onRepApp'); if (p) return p;
        p = document.createElement('div'); p.id = 'onRepApp'; p.className = 'app-screen hidden';
        p.innerHTML = '<div class="app-header"><button id="onRepBack">‹ 返回</button><span>线上回复习惯</span><span></span></div><div class="scroll-area padded" id="onRepBody"></div>';
        const host = $('chatDetailApp'); (host ? host.parentNode : document.body).appendChild(p);
        try { if (typeof allApps !== 'undefined' && allApps.indexOf('onRep') < 0) allApps.push('onRep'); } catch (e) { }
        $('onRepBack').onclick = () => { openApp('chatDetail'); setTimeout(refreshEntry, 30); };
        return p;
    }
    function openPage() { ensurePage(); renderPage(); openApp('onRep'); }
    function row(k, name, val) { return '<div class="cell-item" data-k="' + k + '"><span>' + name + '</span><span style="display:flex;align-items:center;gap:6px"><span class="cell-value or-v">' + val + '</span><span class="cell-arrow">›</span></span></div>'; }
    function renderPage() {
        const c = curChar(), b = $('onRepBody'); if (!c || !b) return;
        const g = cfg(c), rc = recent(c);
        let h = '<div class="or-card">' + (rc || '还没有 TA 的回复记录。') + '<br>设置只影响线上聊天里之后的新回复，已有的不会被改。</div>';
        if (typeof getBool === 'function' && !getBool('chatSplit', true)) h += '<div class="or-card">提示：设置里的「分段连发」现在是关着的，TA 每次只会发一条，所以「条数」暂时不会生效。</div>';
        h += '<p class="section-title">一键套用</p><div class="or-chips">' + PRESETS.map((p, i) => '<button data-p="' + i + '">' + p[0] + '</button>').join('') + '</div>';
        h += '<p class="section-title">每次回复</p><div class="cell-group">' + row('n', '一次回几条', nLabel(g)) + row('len', '每条多长', lLabel(g)) + '</div>';
        h += '<p class="section-title">频率</p><div class="cell-group">' + row('pace', '气泡之间的间隔', lab(PACES, g.pace).replace('跟随设置里的全局选项', '跟随全局')) + row('pro', '主动找我', lab(PROS, g.pro).replace('跟随设置里的全局选项', '跟随全局').replace(/（.*）/, '')) + '</div>';
        h += '<p class="hint-line">「主动找我」只能比设置里的全局更少；想更频繁，请在 设置 里把主动消息的间隔调短。</p>';
        h += '<p class="section-title">说话习惯</p><div class="cell-group">' + row('punct', '标点', lab(PUNCT, g.punct).replace(/：.*/, '')) + row('face', '颜文字与语气词', lab(FACE, g.face)) + row('stk', '表情包', lab(STK, g.stk)) + row('ask', '追问与话题', lab(ASK, g.ask).replace(/，.*/, '')) + row('free', '再补一句要求', g.free ? g.free : '未填') + '</div>';
        h += '<p class="hint-line">这些都是写给 TA 的要求，模型不一定每次都做得刚刚好。条数会在本地再兜底一次：发多了会合并，发少了会按句子拆开。</p>';
        h += '<div class="cell-group"><div class="cell-item" data-k="all"><span>把这套设置用到所有角色</span><span class="cell-arrow">›</span></div><div class="cell-item danger-cell" data-k="reset"><span>全部恢复默认</span></div></div>';
        b.innerHTML = h;
    }
    async function save(mut) {
        const c = curChar(); if (!c) return;
        const cs = getChars(), cc = cs.find((x) => x.id === c.id); if (!cc) return;
        const o = Object.assign({}, cc.onRep || {}); mut(o); cc.onRep = o;
        if (saveChars(cs) === false) return;
        renderPage(); refreshEntry();
    }
    const opts = (list) => list.map((x) => ({ label: x[1], v: x[0] })).concat([{ label: '取消', v: null }]);
    async function onRow(k) {
        const c = curChar(); if (!c) return; const g = cfg(c);
        if (k === 'n') {
            const v = await uiChoose('TA 每次回复发几条消息？', NS.map((x) => ({ label: x[1], v: x[0] })).concat([{ label: '自定义…', v: 'c' }, { label: '取消', v: null }])); if (!v) return;
            if (v === 'c') {
                const s = await uiPrompt('最少几条、最多几条？（1~12，例如 2-4，只写一个数字就是固定条数）', g.nMax ? (g.nMin === g.nMax ? String(g.nMax) : g.nMin + '-' + g.nMax) : '', { placeholder: '例如 2-4' }); if (s === null || s === undefined) return;
                const m = String(s).match(/\d+/g) || []; const a = toInt(m[0], 1, 12, 0), z = toInt(m[1] || m[0], 1, 12, 0);
                if (!a || !z) { uiAlert('请填 1~12 的数字，例如 2-4'); return; }
                await save((o) => { o.nMin = Math.min(a, z); o.nMax = Math.max(a, z); });
            } else { const x = NS.find((y) => y[0] === v); await save((o) => { o.nMin = x[2]; o.nMax = x[3]; }); }
        } else if (k === 'len') {
            const v = await uiChoose('TA 每条消息大概写多少字？', LENS.map((x) => ({ label: x[1], v: x[0] })).concat([{ label: '自定义字数…', v: 'c' }, { label: '取消', v: null }])); if (!v) return;
            if (v === 'c') {
                const s = await uiPrompt('每条大约多少字？（例如 15-40，只写一个数字就是大约这么多）', '', { placeholder: '例如 15-40' }); if (s === null || s === undefined) return;
                const m = String(s).match(/\d+/g) || []; const a = toInt(m[0], 1, 2000, 0), z = toInt(m[1] || m[0], 1, 2000, 0);
                if (!a || !z) { uiAlert('请填数字，例如 15-40'); return; }
                await save((o) => { o.len = 'c'; o.lMin = Math.min(a, z); o.lMax = Math.max(a, z); });
            } else await save((o) => { o.len = v; });
        } else if (k === 'free') {
            const s = await uiPrompt('再给 TA 补一句线上聊天的要求（留空 = 不要）：', g.free, { placeholder: '例如：生气的时候回得很短，开心的时候多发几条' }); if (s === null || s === undefined) return;
            await save((o) => { o.free = String(s).trim().slice(0, 200); });
        } else if (k === 'all') {
            if (!(await uiConfirm('把「' + c.name + '」现在这套线上回复习惯用到所有角色？（会覆盖他们各自的设置）'))) return;
            const cs = getChars(), me = cs.find((x) => x.id === c.id), src = Object.assign({}, me && me.onRep || {});
            cs.forEach((x) => { x.onRep = Object.assign({}, src); }); if (saveChars(cs) !== false) uiAlert('已用到所有角色', 1500);
        } else if (k === 'reset') {
            if (!(await uiConfirm('把这个角色的线上回复习惯全部恢复默认？'))) return;
            await save((o) => { Object.keys(o).forEach((x) => delete o[x]); });
        } else {
            const T = { pace: ['气泡之间隔多久出来？', PACES], pro: ['TA 主动来找你的频率', PROS], punct: ['标点风格', PUNCT], face: ['颜文字与语气词', FACE], stk: ['表情包', STK], ask: ['追问与话题', ASK] }[k]; if (!T) return;
            const v = await uiChoose(T[0], opts(T[1])); if (!v) return;
            await save((o) => { o[k] = v; });
        }
    }
    document.addEventListener('click', (e) => {
        const body = e.target.closest && e.target.closest('#onRepBody'); if (!body) return;
        const p = e.target.closest('[data-p]'), r = e.target.closest('[data-k]');
        if (p) { const pr = PRESETS[+p.dataset.p]; save((o) => { Object.keys(o).forEach((x) => delete o[x]); Object.assign(o, pr[1]); }).then(() => uiAlert('已套用：' + pr[0], 1600)); }
        else if (r) onRow(r.dataset.k);
    });
    const app = $('chatDetailApp');
    if (app) {
        new MutationObserver(() => { if (!app.classList.contains('hidden')) { buildEntry(); refreshEntry(); } }).observe(app, { attributes: true, attributeFilter: ['class'] });
        if (!app.classList.contains('hidden')) { buildEntry(); refreshEntry(); }
    }
    window.XOnRep = { splitHint: splitHint, rule: rule, fit: fit, pace: pace, proOk: proOk, cfg: cfg, summary: summary };
})();
