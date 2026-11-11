/* v53.js —— TA 可以主动「删除好友 / 拉黑」我（和微信一样）
 *
 * 触发：聊天时，TA 按人设觉得「到此为止」，会在回复里单独写一行 [删除好友] 或 [拉黑]（这行不会显示出来）。
 *       只在极端情况（被反复骚扰 / 严重伤害 / 决裂）才会用；对陌生人（小号）门槛低得多。
 * 之后：
 *   · 删除好友：我再发消息，会显示「对方开启了朋友验证，你还不是 TA 的朋友……」，消息 TA 收不到；可以发「朋友验证」重新申请，TA 按人设决定通不通过。
 *   · 拉黑：我再发消息，会显示「消息已发出，但被对方拒收了」；同样可以发验证申请，但 TA 更不容易通过。
 *   · 被删 / 被拉黑期间 TA 不会主动找我（主动消息、查岗、来电等都停）。
 *   · 聊天详情里能看到「好友状态」，也能手动恢复。设置里有总开关（默认开）。
 * 只新增，出错只影响这个功能。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const MIN = 60000, rnd = (a, b) => a + Math.random() * (b - a);
    const clip = (t, n) => { t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    const one = (t) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
    const withT = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
    const on = () => { try { return store.getItem('xhCut') !== 'false'; } catch (e) { return true; } };
    const hasKey = () => { try { return !!API_KEY; } catch (e) { return false; } };
    function setG(name, f) { window[name] = f; try { (0, eval)(name + ' = window.' + name); } catch (e) { } }
    /* 钩子安装记录：控制台输入 xsjHooks() 就能看到每个钩子装上了没（装不上不再是悄悄失效） */
    const HOOKS = window.__xsjHooks = window.__xsjHooks || {};
    window.xsjHooks = function () { try { console.table(HOOKS); } catch (e) { } return HOOKS; };
    function hook(name, make, tag) {
        tag = tag || name;
        const key = 'v53:' + tag;
        try {
            const old = window[name];
            if (typeof old !== 'function') { HOOKS[key] = '没装上：找不到函数 ' + name; return; }
            if (old.__cx && old.__cx[tag]) { HOOKS[key] = '已装好'; return; }
            const nf = make(old); nf.__cx = Object.assign({}, old.__cx || {}); nf.__cx[tag] = 1; setG(name, nf); HOOKS[key] = '已装好';
        } catch (e) { HOOKS[key] = '出错：' + (e && e.message); }
    }
    function mem(id, text, o) { try { if (window.TK && TK.remember) TK.remember(id, text, Object.assign({ type: 'cut' }, o || {})); } catch (e) { } }
    function edit(id, fn) { const cs = getChars(), c = cs.find((x) => x.id === id); if (!c) return null; fn(c); saveChars(cs); return c; }
    const meName = (c) => { try { return ((window.userFor && userFor(c)) || {}).name || store.getItem('myName') || '我'; } catch (e) { return '我'; } };
    /* 同一瞬间连着触发多次重画（删除 + 提示 + 验证…）时合并成一次，聊天多的时候不卡 */
    const rdq = {}; let rdT = 0, rdList = false;
    function redraw(charId) {
        rdq[charId] = 1; rdList = true;
        if (rdT) return;
        rdT = setTimeout(() => {
            rdT = 0; const ids = Object.keys(rdq); ids.forEach((k) => delete rdq[k]); rdList = false;
            try { if (chatRoomOpen() && !currentGroupId && ids.indexOf(currentChatCharId) >= 0) renderChatMessages(); } catch (e) { }
            try { renderChatList(); } catch (e) { }
        }, 30);
    }

    /* ---------- 标记：[删除好友] / [拉黑] ---------- */
    const TAG = /[\[［【]\s*(?:删除好友|删好友|把你删了?|删除对方|拉黑对方|拉黑你|把你拉黑|拉黑)\s*[\]］】]/g;
    const TAIL = /[\[［【]\s*(?:删|拉)[^\]］】\n]{0,6}$/;
    function strip(t) { t = String(t == null ? '' : t); if (!/[删拉]/.test(t)) return t; return t.replace(TAG, '').replace(TAIL, ''); }
    function kindIn(t) { TAG.lastIndex = 0; const m = TAG.exec(String(t || '')); TAG.lastIndex = 0; if (!m) return ''; return /拉黑/.test(m[0]) ? 'blk' : 'del'; }

    /* ---------- 提示词：什么时候才可以删 / 拉黑 ---------- */
    function rule(c) {
        if (c.altOf) {
            return '\n\n【删除 / 拉黑对方（你随时有权这么做）】对方只是微信里的陌生人，你没有义务一直陪聊。对方骚扰、油腻、越界、纠缠、冒犯、说话让你不舒服、聊不下去或你就是烦了，你可以直接结束：先在回复里说最后一句话（或干脆不多说），再单独另起一行写 [删除好友]（删掉对方）或 [拉黑]（更决绝：拉黑后对方发的消息你收不到）。'
                + '按你的人设来：警惕 / 冷淡 / 暴躁的人门槛更低，随和的人更有耐心。正常礼貌的聊天不要乱删。这一行不会显示出来；没真的决定这样做，绝对不要写这个标记，也不要提到它。';
        }
        return '\n\n【删除好友 / 拉黑（极少使用）】你有权在极端情况下结束这段关系：我严重伤害了你 / 背叛了你 / 反复纠缠骚扰你 / 触碰了你绝对的底线，而且你已经警告过、对方不听，或者我明确决裂、你已经心死。普通吵架、赌气、开玩笑、冷战、闹别扭都不算，不要轻易用。'
            + '一定要符合你的人设性格与你和我的关系（深情隐忍的人几乎不会；决绝冷硬的人才可能）。动用时先在回复里说最后一句话，再单独另起一行写 [删除好友]（把我从好友里删了，我还能再申请）或 [拉黑]（更决绝：我发的消息你收不到）。这一行不会显示出来；没真的决定这样做，绝对不要写这个标记，也不要提到它。';
    }

    /* ---------- 被 TA 删了 / 拉黑了 ---------- */
    function apply(charId, text) {
        if (!on()) return false;
        const k = kindIn(text); if (!k) return false;
        const c0 = getChar(charId); if (!c0 || c0.cut) return false;
        const lastU = ([].concat(c0.chatHistory || []).reverse().find((m) => m.role === 'user' && !m.rej) || {}).content || '';
        edit(charId, (c) => { c.cut = { k: k, ts: Date.now(), why: clip(lastU, 40) }; });
        try { logActivity(charId, 'cut', '你把对方（' + meName(c0) + '）' + (k === 'blk' ? '拉黑了' : '从好友里删除了')); } catch (e) { }
        mem(charId, '你把' + (c0.altOf ? '这位陌生人' : '我（用户）') + (k === 'blk' ? '拉黑了' : '删除了好友') + (lastU ? '（导火索：对方最后说的「' + clip(lastU, 30) + '」）' : '') + '；对方现在发的消息你都收不到', { fact: true, imp: 3, k: '事件' });
        try { pushHistory(charId, { role: 'system', cut: k, content: k === 'blk' ? '对方已将你拉黑，你发的消息对方收不到了' : '对方已将你从好友中删除，你需要重新发送朋友验证' }); } catch (e) { }
        redraw(charId);
        return true;
    }
    const NOTICE_DEL = '对方开启了朋友验证，你还不是 TA 的朋友。请先发送朋友验证请求，对方验证通过后，才能聊天。';
    const NOTICE_BLK = '消息已发出，但被对方拒收了';
    /* 聊天里的小字提示（灰色小字，和微信一样；删除好友那条带「发送朋友验证」链接） */
    function row(m) {
        const box = $('chatBox'); if (!box) return null;
        const d = document.createElement('div'); d.className = 'sys-msg cut-tip';
        d.appendChild(document.createTextNode(String(m.content || '')));
        if (m.cut === 'del' || m.cut === 'blk') {
            const a = document.createElement('a'); a.className = 'cut-link'; a.textContent = '发送朋友验证'; a.setAttribute('data-cutreq', '1'); d.appendChild(document.createTextNode(' ')); d.appendChild(a);
        }
        box.appendChild(d); return d;
    }
    document.addEventListener('click', (e) => {
        const a = e.target.closest && e.target.closest('[data-cutreq]'); if (!a) return;
        try { const cid = currentChatCharId; if (cid && !currentGroupId) askReapply(cid); } catch (e2) { }
    });
    let asking = {};
    async function askReapply(charId) {
        if (asking[charId]) return; asking[charId] = 1;
        try {
            const c = getChar(charId); if (!c || !c.cut) return;
            const rq = c.cut.req;
            if (rq && rq.st === 'pending') { uiAlert('朋友验证已经发过了，等 TA 通过吧', 1800); return; }
            if (!(await uiConfirm((c.cut.k === 'blk' ? '消息被对方拒收了。' : '你还不是 TA 的朋友。') + '要发送朋友验证请求吗？', { ok: '发送' }))) return;
            const hello = await uiPrompt('发送朋友验证\n填写验证信息（对方会看到）', '我是' + meName(c), { ok: '发送' }); if (hello == null) return;
            request(charId, String(hello).trim() || '我是' + meName(c));
        } finally { asking[charId] = 0; }
    }
    function request(charId, hello) {
        edit(charId, (c) => { if (c.cut) c.cut.req = { hello: hello, ts: Date.now(), st: 'pending', decision: '', say: '', readyAt: 0 }; });
        pushHistory(charId, { role: 'system', content: '已发送朋友验证请求，等待对方通过' });
        mem(charId, '对方（' + (getChar(charId) ? meName(getChar(charId)) : '我') + '）给你发来朋友验证申请，验证消息「' + clip(hello, 30) + '」（你之前把对方' + ((getChar(charId) || {}).cut && getChar(charId).cut.k === 'blk' ? '拉黑' : '删除') + '了，还没处理）', { fact: false, imp: 2 });
        redraw(charId); decide(charId);
    }
    async function decide(charId) {
        const c = getChar(charId); if (!c || !c.cut || !c.cut.req) return;
        let dec = '', say = '';
        if (hasKey()) {
            const task = timeContext() + '\n你之前把对方（' + meName(c) + '）' + (c.cut.k === 'blk' ? '拉黑' : '从好友里删除') + '了' + (c.cut.why ? '（导火索：对方最后说的「' + c.cut.why + '」）' : '') + '。现在对方发来朋友验证申请，验证消息「' + clip(c.cut.req.hello, 40) + '」。'
                + (c.altOf ? '对方对你来说只是个陌生人。' : '') + '请严格按你的人设和当时的心情，决定是通过（accept）还是先晾着不理（ignore）：气没消、还很反感就晾着；气消了、舍不得、被打动才通过。只输出JSON：{"decision":"accept或ignore","say":"你的真实想法，20字内"}';
            for (let i = 0; i < 2 && !dec; i++) {
                try { const j = parseJSONLoose(await withT(callPersona(charId, task, 1.0), 60000)); if (j && /^(accept|ignore)$/.test(String(j.decision))) { dec = String(j.decision); say = one(j.say || '').slice(0, 40); } } catch (e) { }
            }
        }
        const cur = getChar(charId); if (!cur || !cur.cut || !cur.cut.req || cur.cut.req.st !== 'pending') return;
        if (!dec) dec = Math.random() < (cur.cut.k === 'blk' ? 0.12 : 0.3) ? 'accept' : 'ignore';
        edit(charId, (x) => { if (x.cut && x.cut.req) { x.cut.req.decision = dec; x.cut.req.say = say; x.cut.req.readyAt = Date.now() + (dec === 'accept' ? rnd(1, 6) : 0) * MIN; } });
        mem(charId, '你看了对方的朋友验证申请，' + (dec === 'accept' ? '决定通过' : '决定先晾着') + (say ? '：' + clip(say, 30) : ''), { fact: false, imp: 1 });
    }
    async function accept(charId) {
        const c = getChar(charId); if (!c || !c.cut) return;
        const why = c.cut.why, k = c.cut.k;
        edit(charId, (x) => { delete x.cut; });
        pushHistory(charId, { role: 'system', content: '「' + (c.remark || c.name) + '」通过了你的朋友验证请求，现在可以开始聊天了' });
        mem(charId, '你通过了对方的朋友验证，重新加回了好友（之前你把对方' + (k === 'blk' ? '拉黑' : '删除') + '了）', { fact: true, imp: 3, k: '事件' });
        redraw(charId);
        if (hasKey()) {
            let line = '';
            try { line = one(await withT(callPersona(charId, timeContext() + '\n你刚刚重新通过了对方的好友申请（之前你把对方' + (k === 'blk' ? '拉黑' : '删除') + '了' + (why ? '，导火索是对方说的「' + why + '」' : '') + '）。请按你的人设，像真人在微信里那样自然地说一句话（30字内，可以别扭、冷淡、嘴硬或缓和，别太热情）。只输出这句话。', 1.0), 60000)); } catch (e) { }
            if (/^\s*\{/.test(line)) { const j = parseJSONLoose(line); line = j ? one(j.say || j.text || '') : ''; }
            if (line) { pushHistory(charId, { role: 'assistant', content: line.slice(0, 80) }); redraw(charId); }
        }
    }
    function tick() {
        try {
            const now = Date.now();
            getChars().forEach((c) => {
                const r = c.cut && c.cut.req; if (!r) return;
                if (r.st === 'pending' && r.decision === 'accept' && r.readyAt && r.readyAt <= now) accept(c.id);
                else if (r.st === 'pending' && r.decision === 'ignore' && now - r.ts > 24 * 36e5) edit(c.id, (x) => { if (x.cut && x.cut.req) x.cut.req.st = 'expired'; });
                else if (r.st === 'pending' && !r.decision && now - r.ts > 10 * MIN) decide(c.id);
            });
        } catch (e) { }
    }

    /* ---------- 钩子 ---------- */
    function install() {
        // 我发消息：被删 / 被拉黑后，TA 收不到（打上 rej 标记，不会进 TA 的上下文），并提示 + 提供「发朋友验证」
        hook('pushHistory', (old) => function (charId, msg) {
            let isRej = false;
            try { if (msg && msg.role === 'user' && !msg.rej) { const c = getChar(charId); if (c && c.cut) { msg.rej = true; isRej = true; } } } catch (e) { }
            const r = old.apply(this, arguments);
            if (isRej) {
                try {
                    const c = getChar(charId), h = (c && c.chatHistory) || [], last = h[h.length - 2];
                    old.call(this, charId, { role: 'system', cut: (c && c.cut && c.cut.k === 'blk') ? 'blk' : 'del', content: c && c.cut && c.cut.k === 'blk' ? NOTICE_BLK : NOTICE_DEL });
                    redraw(charId);
                } catch (e) { }
            }
            return r;
        });
        // TA 不回（被删 / 被拉黑期间，任何路径都不会让 TA 说话 / 主动找我）
        hook('chatReply', (old) => function (charId) {
            try { const c = getChar(charId); if (c && c.cut) { try { setSendBusy(false); } catch (e) { } return Promise.resolve(); } } catch (e) { }
            return old.apply(this, arguments);
        });
        // 提示词：只在线上聊天里带上「删 / 拉黑」规则
        hook('buildChatMessages', (old) => function (userMessage, useHistory, charId, opts) {
            const r = old.apply(this, arguments);
            try {
                if (on() && opts && opts.chat && r && r[0] && r[0].role === 'system') {
                    const c = getChar(charId || getActiveCharId());
                    if (c && !c.cut && !(typeof isOffline === 'function' && isOffline(c))) r[0].content += rule(c);
                }
            } catch (e) { }
            return r;
        });
    }

    /* ---------- 聊天详情：好友状态 ---------- */
    function detail() {
        const app = $('chatDetailApp'); if (!app || app.classList.contains('hidden')) return;
        const sa = app.querySelector('.scroll-area'); if (!sa) return;
        const c = (typeof currentChatCharId !== 'undefined' && !currentGroupId && currentChatCharId) ? getChar(currentChatCharId) : null; if (!c) return;
        let box = $('cutBox');
        if (!box) { box = document.createElement('div'); box.id = 'cutBox'; const ref = $('xhBox') || $('v50Box'); sa.insertBefore(box, ref ? ref.nextSibling : sa.firstChild); box.addEventListener('click', onDetail); }
        let h = '';
        if (c.cut) {
            const rq = c.cut.req, st = rq ? (rq.st === 'pending' ? '（你的验证申请等待中）' : rq.st === 'expired' ? '（你的验证申请没有回应）' : '') : '';
            h = '<div class="cell-group"><div class="cell-item"><span>好友状态</span><span class="cell-arrow">TA 已把你' + (c.cut.k === 'blk' ? '拉黑' : '删除') + st + '</span></div>'
                + '<div class="cell-item" data-cut="restore" style="cursor:pointer"><span>恢复好友关系（我自己改回来）</span><span class="cell-arrow">›</span></div></div>';
        }
        if (box._h !== h) { box.innerHTML = h; box._h = h; }
    }
    async function onDetail(e) {
        const d = e.target.closest('[data-cut]'); if (!d) return; const cid = currentChatCharId, c = getChar(cid); if (!c || !c.cut) return;
        if (!(await uiConfirm('把好友关系恢复成正常？TA 会当作和好了。', { ok: '恢复' }))) return;
        edit(cid, (x) => { delete x.cut; });
        pushHistory(cid, { role: 'system', content: '你们的好友关系已恢复' });
        mem(cid, '你和对方的好友关系恢复了正常（之前你把对方' + (c.cut.k === 'blk' ? '拉黑' : '删除') + '了）', { fact: true, imp: 2, k: '事件' });
        const b = $('cutBox'); if (b) b._h = ''; detail(); redraw(cid);
    }

    /* ---------- 设置开关 ---------- */
    function mountToggle() {
        if ($('cutToggle')) return;
        const ref = $('chatSplitToggle'); if (!ref) return; const row = ref.closest('.cell-item'); if (!row) return;
        const n = document.createElement('div'); n.className = 'cell-item';
        n.innerHTML = '<span>TA 可以在极端情况下删除 / 拉黑我</span><input type="checkbox" id="cutToggle" class="ios-switch">';
        row.after(n);
        const t = $('cutToggle'); t.checked = on();
        t.addEventListener('change', () => { try { store.setItem('xhCut', String(t.checked)); } catch (e) { } });
    }

    function init() {
        try { install(); } catch (e) { }
        try { mountToggle(); } catch (e) { }
        try { const app = $('chatDetailApp'); if (app) new MutationObserver(() => detail()).observe(app, { attributes: true, attributeFilter: ['class'] }); } catch (e) { }
        setInterval(tick, 15000); setTimeout(tick, 3000);
        [1500, 5000].forEach((ms) => setTimeout(() => { try { install(); } catch (e) { } }, ms));
    }
    window.CutX = { row: row, strip: strip, apply: apply, rule: rule, request: request, tick: tick, is: (id) => { const c = getChar(id); return !!(c && c.cut); } };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
