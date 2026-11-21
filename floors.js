/* floors.js（v162）
 *  ① 楼层：一楼 = 你说一轮 + TA 回一轮。你连发几条、TA 一次回好几个气泡，都只算一楼。
 *     记忆册的「多久整理一次」「保留多少原话」都按楼来算；聊天详情里能看到现在第几楼、一共聊了多少楼、整理到第几楼。
 *  ② 线下模式回复字数：每个角色可以自己选（短 / 中 / 长 / 超长 / 自定义字数），写进线下模式的提示词里。
 *  只读聊天记录、不改聊天记录；设置存在 localStorage（xmEvF / xmKeepF）和角色身上（offLen）。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const sget = (k, d) => { try { const v = store.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
    const toInt = (v, lo, hi, d) => { const n = parseInt(v, 10); return n >= lo && n <= hi ? n : d; };

    /* ---------- 楼层计算 ---------- */
    // 返回 { fl: 每条消息所在的楼, total: 一共几楼, real: 真正的聊天消息条数 }
    // 规则：「我」的消息接在 TA 的消息后面 = 新的一楼；连着发的算同一楼；开头 TA 先说的话归进第 1 楼。
    function calc(hist) {
        hist = hist || [];
        const fl = new Array(hist.length);
        let n = 0, prevUser = false, real = 0;
        for (let i = 0; i < hist.length; i++) {
            const m = hist[i];
            if (m && (m.role === 'user' || m.role === 'assistant') && !m.rej) {
                real++;
                if (m.role === 'user') { if (!prevUser) n++; prevUser = true; } else prevUser = false;
            }
            fl[i] = n > 0 ? n : 1;
        }
        return { fl: fl, total: n > 0 ? n : (real > 0 ? 1 : 0), real: real };
    }
    // 第 k 楼的第一条消息在聊天记录里的位置（k 超出总楼数 = 记录末尾）
    function startIdx(F, k) {
        if (k <= 1) return 0;
        const fl = F.fl;
        for (let i = 0; i < fl.length; i++) if (fl[i] >= k) return i;
        return fl.length;
    }
    // 记忆指针 up（聊天记录下标）对应「已整理到第几楼」
    function floorOfUp(F, up) { return up > 0 && F.fl.length ? F.fl[Math.min(up, F.fl.length) - 1] : 0; }

    /* ---------- 设置（按楼） ---------- */
    const every = () => toInt(sget('xmEvF', '4'), 2, 60, 4);      // 每新增多少楼整理一次
    const keep = () => toInt(sget('xmKeepF', '6'), 2, 40, 6);     // 最近多少楼保留原话、不整理
    // 还有多少楼「可以整理但还没整理」（要留下最近 keep 楼原话）
    function pending(hist, up) { const F = calc(hist); return Math.max(0, F.total - keep() - floorOfUp(F, up)); }
    // 带进提示词的聊天记录条数：覆盖所有还没整理的 + 4 条，但最多带「保留 + 整理间隔 + 1」楼，保证不会越积越长
    function windowSize(hist, un) {
        const F = calc(hist), k = F.total - (keep() + every() + 1) + 1;
        const cap = k <= 1 ? hist.length : hist.length - startIdx(F, k);
        return Math.max(30, Math.min(160, un, cap));
    }

    /* ---------- 线下模式回复字数 ---------- */
    const LENS = [['s', '短', '80~160'], ['m', '中（默认）', '150~350'], ['l', '长', '350~700'], ['x', '超长', '700~1200']];
    function offCfg(c) {
        const o = c && c.offLen; if (!o || typeof o !== 'object') return { m: 'm', n: 300 };
        if (o.m === 'c') return { m: 'c', n: toInt(o.n, 30, 3000, 300) };
        return { m: LENS.some((x) => x[0] === o.m) ? o.m : 'm', n: toInt(o.n, 30, 3000, 300) };
    }
    function offRange(c) {            // 例如 '150~350' 或 '600'
        const o = offCfg(c);
        if (o.m === 'c') return String(o.n);
        return (LENS.find((x) => x[0] === o.m) || LENS[1])[2];
    }
    const offLabel = (c) => offRange(c) + ' 字';
    // 把线下模式提示词里默认的「约150~350字」换成这个角色自己的字数
    function applyOffLen(rules, c) {
        try { const r = offRange(c); rules = r === '150~350' ? rules : String(rules).replace('约150~350字', '约' + r + '字'); } catch (e) { }
        return applyPov(rules, c);   // v169：同时把「线下人称」写进去
    }

    /* ---------- 线下模式人称 / 视角（v169） ---------- */
    const POVS = [
        ['f', '第一人称（默认）', '「我」写自己，称呼你为「你」'],
        ['t', '第三人称 · 他/她', '用「他/她」和名字写 TA 自己，称呼你为「你」'],
        ['n', '第三人称 · 旁白', '像小说叙述者，称呼你为你的名字'],
        ['a', '双方都用第三人称', 'TA 写作「他/她」，你写作「你的名字/他/她」'],
        ['c', '自定义…', '自己写一句要求']
    ];
    function povCfg(c) {
        const o = c && c.offPov; if (!o || typeof o !== 'object') return { m: 'f', t: '' };
        return { m: POVS.some((x) => x[0] === o.m) ? o.m : 'f', t: String(o.t || '').slice(0, 200) };
    }
    function povLabel(c) { const o = povCfg(c); if (o.m === 'c') return o.t ? '自定义' : '自定义（未填）'; return (POVS.find((x) => x[0] === o.m) || POVS[0])[1]; }
    function nameOfMe(c) { try { const u = window.userFor ? userFor(c) : null; if (u && u.name && u.name !== '我') return u.name; } catch (e) { } try { return store.getItem('myName') || ''; } catch (e) { return ''; } }
    function povText(c) {      // 写进提示词里的那一句；默认（第一人称）返回空
        const o = povCfg(c); if (o.m === 'f') return '';
        const cn = (c && c.name) || 'TA', me = nameOfMe(c) || '你';
        let cp = '他', mp = '';
        try { if (typeof charGenderInfo === 'function') { const g = charGenderInfo(c); if (g && g.p) cp = g.p; } } catch (e) { }
        try { if (typeof myGenderInfo === 'function') { const g = myGenderInfo(c); if (g && g.p) mp = g.p; } } catch (e) { }
        if (o.m === 't') return '用第三人称写你自己：叙述里不要出现「我」指代你自己，用「' + cn + '」或「' + cp + '」来指代你自己；称呼我为「你」（对白里' + cn + '对我说话时照常说「你」「我」）';
        if (o.m === 'n') return '用第三人称旁白，像小说叙述者一样写' + cn + '这一边发生的事与环境（用「' + cn + '」或「' + cp + '」，不写「我」）；称呼我为「' + me + '」';
        if (o.m === 'a') return '全程用第三人称叙述：你自己写作「' + cn + '」或「' + cp + '」，我写作「' + me + '」' + (mp ? '或「' + mp + '」' : '') + '，叙述里不要出现「我」和「你」（「」里的对白照常用「我」「你」）';
        if (o.m === 'c') return o.t ? '人称与视角按我的要求：' + o.t : '';
        return '';
    }
    function applyPov(rules, c) {
        try {
            const t = povText(c); if (!t) return rules;
            const old = '用第一人称「我」写你自己，称呼我为「你」';
            const add = '（全程保持这个人称，不要中途改回；上面的聊天记录里即使写过别的人称，也以这一条为准）';
            return String(rules).indexOf(old) >= 0 ? String(rules).replace(old, t + add) : String(rules) + '\n【人称】' + t + add;
        } catch (e) { return rules; }
    }

    /* ---------- 聊天详情里的面板 ---------- */
    function build() {
        const app = $('chatDetailApp'); if (!app || $('flBox')) return;
        const sc = app.querySelector('.scroll-area'); if (!sc) return;
        const box = document.createElement('div'); box.id = 'flBox';
        box.innerHTML = '<p class="section-title">聊天楼层</p><div class="cell-group">'
            + '<div class="cell-item"><span>现在在</span><span class="cell-value" id="flCur"></span></div>'
            + '<div class="cell-item"><span>一共聊了</span><span class="cell-value" id="flAll"></span></div>'
            + '<div class="cell-item"><span>记忆已整理到</span><span class="cell-value" id="flUp"></span></div></div>'
            + '<p class="hint-line" id="flHint"></p>'
            + '<p class="section-title">线下模式回复字数</p><div class="cell-group">'
            + '<div class="cell-item" id="flOffLen" style="cursor:pointer"><span>TA 每次回复约</span><span style="display:flex;align-items:center;gap:6px"><span class="cell-value" id="flOffLenV"></span><span class="cell-arrow">›</span></span></div>'
            + '<div class="cell-item" id="flOffPov" style="cursor:pointer"><span>线下人称 / 视角</span><span style="display:flex;align-items:center;gap:6px"><span class="cell-value" id="flOffPovV"></span><span class="cell-arrow">›</span></span></div></div>'
            + '<p class="hint-line">只对「线下」模式生效，线上聊天还是短消息。「人称 / 视角」可以让 TA 用第一人称「我」，或第三人称「他/她」来写，也能自己写要求（只影响之后的新回复）。字数是给 TA 的大致要求，模型不一定写得刚刚好；如果在设置里限制了「回复最大 token」，字数太多可能会被截断。</p>';
        const hint = sc.querySelector('.hint-line');
        if (hint) hint.insertAdjacentElement('afterend', box); else sc.insertBefore(box, sc.firstChild);
        $('flOffLen').onclick = pickOffLen; $('flOffPov').onclick = pickOffPov;
    }
    function curChar() {
        const id = typeof currentChatCharId !== 'undefined' ? currentChatCharId : null;
        return id ? getChar(id) : null;
    }
    function render() {
        try {
            const c = curChar(); if (!c || !$('flBox')) return;
            const H = c.chatHistory || [], F = calc(H), b = c.memBook || {};
            const up = Math.min(b.up == null ? ((c.memory && c.memory.upTo) || 0) : b.up, H.length), upF = floorOfUp(F, up);
            $('flCur').textContent = F.total ? '第 ' + F.total + ' 楼' : '还没开始聊';
            $('flAll').textContent = F.total + ' 楼 · ' + F.real + ' 条消息';
            $('flUp').textContent = upF ? '第 ' + upF + ' 楼' : '还没整理';
            const pend = Math.max(0, F.total - keep() - upF), need = Math.max(0, every() - pend);
            let t = '一楼 = 你说一轮 + TA 回一轮（TA 一次发好几个气泡也只算一楼）。';
            if (sget('xmAuto', '1') !== '0') t += need ? ' 再聊 ' + need + ' 楼，记忆册会自动整理一次。' : ' 下一次回复之后，记忆册就会自动整理。';
            else t += ' 记忆册的自动整理现在是关着的。';
            $('flHint').textContent = t;
            $('flOffLenV').textContent = offLabel(c); $('flOffPovV').textContent = povLabel(c);
        } catch (e) { }
    }
    async function pickOffLen() {
        const c = curChar(); if (!c) return;
        const opts = LENS.map((x) => ({ label: x[1] + ' ' + x[2] + ' 字', v: x[0] })).concat([{ label: '自定义字数', v: 'c' }, { label: '取消', v: null }]);
        const v = await uiChoose('线下模式下，TA 每次回复大概写多少字？', opts);
        if (!v) return;
        let n = offCfg(c).n;
        if (v === 'c') {
            const s = await uiPrompt('每次大约写多少字？（30~3000 的整数）', String(n), { placeholder: '例如 600' });
            if (s === null || s === undefined) return;
            const k = parseInt(String(s).replace(/[^\d]/g, ''), 10);
            if (!(k >= 30 && k <= 3000)) { uiAlert('请填 30~3000 之间的整数'); return; }
            n = k;
        }
        const cs = getChars(), cc = cs.find((x) => x.id === c.id); if (!cc) return;
        cc.offLen = { m: v, n: n };
        await saveChars(cs);
        render();
        uiAlert('线下模式每次回复约 ' + offLabel(cc), 1800);
    }
    async function pickOffPov() {
        const c = curChar(); if (!c) return;
        const cur = povCfg(c);
        const opts = POVS.map((x) => ({ label: (x[0] === cur.m ? '✓ ' : '') + x[1] + (x[0] === 'c' ? '' : '：' + x[2]), v: x[0] })).concat([{ label: '取消', v: null }]);
        const v = await uiChoose('线下模式下，TA 用什么人称 / 视角来写？', opts);
        if (!v) return;
        let t = cur.t;
        if (v === 'c') {
            const s = await uiPrompt('写一句要求，例如：用第三人称「他」写 TA 自己，称呼我为「她」', t, { placeholder: '例如：第三人称，写「他」，称呼我为「小满」' });
            if (s === null || s === undefined) return;
            t = String(s).trim().slice(0, 200);
            if (!t) { uiAlert('没有填内容，已取消'); return; }
        }
        const cs = getChars(), cc = cs.find((x) => x.id === c.id); if (!cc) return;
        cc.offPov = { m: v, t: t };
        await saveChars(cs);
        render();
        uiAlert('线下人称：' + povLabel(cc), 1600);
    }
    const app = $('chatDetailApp');
    if (app) {
        new MutationObserver(() => { if (!app.classList.contains('hidden')) { build(); render(); } }).observe(app, { attributes: true, attributeFilter: ['class'] });
        if (!app.classList.contains('hidden')) { build(); render(); }
    }

    window.XFloor = { calc: calc, startIdx: startIdx, floorOfUp: floorOfUp, every: every, keep: keep, pending: pending, windowSize: windowSize, render: render };
    window.XOffLen = { apply: applyOffLen, label: offLabel, povOn: (c) => povCfg(c).m !== 'f' };
})();
