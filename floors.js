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
        try { const r = offRange(c); return r === '150~350' ? rules : String(rules).replace('约150~350字', '约' + r + '字'); } catch (e) { return rules; }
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
            + '<div class="cell-item" id="flOffLen" style="cursor:pointer"><span>TA 每次回复约</span><span style="display:flex;align-items:center;gap:6px"><span class="cell-value" id="flOffLenV"></span><span class="cell-arrow">›</span></span></div></div>'
            + '<p class="hint-line">只对「线下」模式生效，线上聊天还是短消息。字数是给 TA 的大致要求，模型不一定写得刚刚好；如果在设置里限制了「回复最大 token」，字数太多可能会被截断。</p>';
        const hint = sc.querySelector('.hint-line');
        if (hint) hint.insertAdjacentElement('afterend', box); else sc.insertBefore(box, sc.firstChild);
        $('flOffLen').onclick = pickOffLen;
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
            $('flOffLenV').textContent = offLabel(c);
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
    const app = $('chatDetailApp');
    if (app) {
        new MutationObserver(() => { if (!app.classList.contains('hidden')) { build(); render(); } }).observe(app, { attributes: true, attributeFilter: ['class'] });
        if (!app.classList.contains('hidden')) { build(); render(); }
    }

    window.XFloor = { calc: calc, startIdx: startIdx, floorOfUp: floorOfUp, every: every, keep: keep, pending: pending, windowSize: windowSize, render: render };
    window.XOffLen = { apply: applyOffLen, label: offLabel };
})();
