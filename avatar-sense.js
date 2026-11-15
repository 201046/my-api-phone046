/* avatar-sense.js —— TA 能感知到「我换了头像」
 *  · 盯着三处我的头像：主号头像 / 此聊天专用头像 / 人设头像（取 TA 眼里实际看到的那一个），
 *    以及「TA 的头像」（被我改过也算）。第一次只记下现在的样子，之后变了才算「换了」。
 *  · 换完等 90 秒没再动，TA 才反应（免得你挑图的时候一张一张地被念）；你在用微信时先等着，等你离开微信再说，不会突然插进来。
 *  · 聊天详情里可以标记「我们在用情侣头像」：标了之后 TA 知道你们是配套的，被偷偷换掉时反应会更大。
 *  · 变化会写进 TA 的记忆（活动记录 + 长期记忆），并且一段时间内 TA 聊天时都记得这件事。
 *  · 总开关：聊天详情 →「TA 能感知我换头像」。TA 看不到图片的具体画面，只知道「变了」。
 * 只新增，出错只影响本功能。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const MIN = 60000, HOUR = 36e5, DAY = 864e5, SETTLE = 90 * 1000, COOLDOWN = 6 * HOUR;
    const CHAT_SCREENS = ['chatApp', 'chatRoomApp', 'chatDetailApp', 'contactsApp', 'contactDetailApp', 'chatSearchApp', 'groupPickApp', 'groupDetailApp'];
    const on = () => { try { return store.getItem('avSenseOn') !== 'false'; } catch (e) { return true; } };
    const inWechat = () => CHAT_SCREENS.some((id) => { const e = $(id); return !!e && !e.classList.contains('hidden'); });

    function hash(s) {
        s = String(s || ''); if (!s) return '';
        let h = 2166136261 ^ s.length; const n = s.length, step = Math.max(1, Math.floor(n / 3000));
        for (let i = 0; i < n; i += step) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
        for (let i = Math.max(0, n - 200); i < n; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
        return (h >>> 0).toString(36) + '.' + n;
    }
    function effMe(c) {
        let v = c.myChatAv || '';
        if (!v) { try { const u = window.userFor && userFor(c); if (u && u.avatarData) v = u.avatarData; } catch (e) {} }
        if (!v) { try { v = store.getItem('myAvatarData') || store.getItem('myAvatar') || ''; } catch (e) {} }
        return v;
    }
    const effTa = (c) => c.chatAv || c.avatarData || c.avatar || '';
    const clip = (t, n) => { t = String(t || ''); return t.length > n ? t.slice(0, n) + '…' : t; };
    const ago = (ts) => { const m = Math.round((Date.now() - ts) / MIN); return m < 60 ? Math.max(1, m) + ' 分钟' : m < 1440 ? Math.round(m / 60) + ' 小时' : Math.round(m / 1440) + ' 天'; };

    // ---------- 写进记忆 ----------
    function remember(charId, text) {
        try {
            const cs = getChars(), c = cs.find((x) => x.id === charId); if (!c) return;
            c.activity = c.activity || []; c.activity.unshift({ type: 'avatar', text: clip(text, 170), ts: Date.now() }); c.activity = c.activity.slice(0, 240);
            if (window.MemPlus && MemPlus.applyOps) { try { MemPlus.applyOps(c, { add: [{ k: '事件', t: clip(text, 88), imp: 2 }] }, 'both'); } catch (e) {} }
            saveChars(cs);
        } catch (e) {}
    }

    // ---------- 检测 ----------
    function setAvs(charId, fn) { const cs = getChars(), c = cs.find((x) => x.id === charId); if (!c) return null; c.avs = c.avs || {}; fn(c.avs, c); saveChars(cs); return c; }
    function scan() {
        if (!on()) return;
        let cs; try { cs = getChars(); } catch (e) { return; }
        (cs || []).forEach((c) => {
            try {
                if (!c || c.ghostOf || c.isGroup) return;
                const me = hash(effMe(c)), ta = hash(effTa(c)), a = c.avs;
                if (!a || a.me === undefined) { setAvs(c.id, (v) => { v.me = me; v.ta = ta; }); return; }
                const meCh = me !== a.me, taCh = ta !== a.ta;
                if (meCh || taCh) {
                    setAvs(c.id, (v) => {
                        v.me = me; v.ta = ta; const now = Date.now();
                        const p = v.pend || { at: now, me: 0, ta: 0, couple: !!v.couple };
                        if (meCh) p.me++; if (taCh) p.ta++; p.last = now; v.pend = p;
                    });
                }
            } catch (e) {}
        });
        settle();
    }
    // 动完 90 秒没再动 + 不在微信里 → 反应
    async function settle() {
        if (inWechat() || document.hidden) return;
        const cs = getChars(), now = Date.now();
        for (const c of cs) {
            const p = c.avs && c.avs.pend; if (!p || now - p.last < SETTLE || busy[c.id]) continue;
            busy[c.id] = 1;
            try { await react(c.id, p); } catch (e) {} finally { delete busy[c.id]; }
            return;   // 一次只处理一个角色
        }
    }
    const busy = {};
    async function react(charId, p) {
        const c = getChar(charId); if (!c) return;
        const was = !!p.couple, who = p.me && p.ta ? '我把我们俩的头像都换了' : p.me ? '我把我的头像换了' : '我把你的头像换了';
        const gap = Date.now() - ((c.avs && c.avs.lastReact) || 0), quietTime = gap < COOLDOWN;
        // 先把事实记下来、把标记清掉（就算后面接口失败，TA 也「知道」这件事）
        const note = who + (was ? '，我们本来用的是情侣头像，现在不配套了' : '') + '（' + new Date().toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) + '）';
        remember(charId, note);
        setAvs(charId, (v) => { delete v.pend; v.lastChange = Date.now(); v.lastWho = who; if (was) { v.couple = false; v.brokeAt = Date.now(); } });
        if (!API_KEY || quietTime || c.blocked) return;
        let t = '';
        try {
            t = oneLine(await callPersona(charId, timeContext() + '\n刚发生的小事：' + who + '。' + (was ? '你们之前一直用着配套的情侣头像，现在它被换掉了，不再成对。这对你来说是件有点在意的事（按你的性格表现：吃醋、委屈、嘴硬、撒娇、追问都行，别生气过头）。' : '你注意到了。') + '\n你看不到新头像的具体画面，只知道它变了——不要编造新头像是什么样，可以好奇地问我换成了什么、为什么换。\n用角色口吻对我说一两句话（不超过50字），像在微信里随口发的。只输出这句话。', 1.0));
        } catch (e) { return; }
        if (!t) return;
        try { pushHistory(charId, { role: 'assistant', content: t }); showBanner(getChar(charId) || c, t); setAvs(charId, (v) => { v.lastReact = Date.now(); }); } catch (e) {}
        try { addFeed(charId, t, '我换了头像'); } catch (e) {}
    }

    // ---------- 写进提示词：TA 平时就知道 ----------
    function block(c) {
        try {
            const a = c && c.avs; if (!a || !on()) return '';
            let s = '';
            if (a.couple) s += '我们现在用的是情侣头像（我和你的头像是配套的），你知道这一点，也会为此有点小开心；如果我偷偷换掉它，你会察觉到。';
            if (a.lastChange && Date.now() - a.lastChange < 3 * DAY) s += (s ? '\n' : '') + (a.brokeAt && Date.now() - a.brokeAt < 3 * DAY ? '你们的情侣头像已经被换掉了，不再配套，你还记着。' : '') + ago(a.lastChange) + '前，' + (a.lastWho || '我换了头像') + '，你注意到了（你看不到具体画面，只知道变了）。';
            return s ? '\n\n【头像】' + s : '';
        } catch (e) { return ''; }
    }
    function hookAll(tries) {
        let ok = true;
        const hk = (name, make) => { const old = window[name]; if (typeof old !== 'function') { ok = false; return; } if (old.__avs) return; const nf = make(old); nf.__avs = 1; window[name] = nf; };
        hk('personaSystem', (old) => function (c) { let s = old.apply(this, arguments); try { if (c) s += block(c); } catch (e) {} return s; });
        hk('buildChatMessages', (old) => function (userMessage, useHistory, charId) {
            const r = old.apply(this, arguments);
            try { const id = charId || getActiveCharId(), c = id ? getChar(id) : null, b = c && block(c); if (b && r && r[0] && r[0].role === 'system') r[0].content += b; } catch (e) {}
            return r;
        });
        if (!ok && (tries || 0) < 20) setTimeout(() => hookAll((tries || 0) + 1), 1500);
    }

    // ---------- 聊天详情里的两个开关 ----------
    function injectUI() {
        const me = $('cdMeAv'); if (!me || $('cdCouple')) return;
        const mk = (id, label, sub) => { const d = document.createElement('div'); d.className = 'cell-item'; d.innerHTML = '<span>' + label + '<small style="display:block;font-size:11px;opacity:.55;margin-top:2px">' + sub + '</small></span><input type="checkbox" id="' + id + '" class="ios-switch">'; return d; };
        const r1 = mk('cdCouple', '我们在用情侣头像', '开了之后，偷偷换掉 TA 会有反应'), r2 = mk('cdAvSense', 'TA 能感知我换头像', '关掉就完全不会察觉');
        me.after(r1); r1.after(r2);
        $('cdCouple').onchange = (e) => {
            const id = (typeof currentChatCharId !== 'undefined') ? currentChatCharId : null; if (!id) return; const v = e.target.checked;
            setAvs(id, (a, c) => { a.couple = v; a.me = hash(effMe(c)); a.ta = hash(effTa(c)); delete a.pend; if (v) delete a.brokeAt; });
            if (v) remember(id, '我告诉你：我们现在用的是情侣头像');
        };
        $('cdAvSense').onchange = (e) => { try { store.setItem('avSenseOn', e.target.checked ? 'true' : 'false'); } catch (er) {} };
        const app = $('chatDetailApp');
        const sync = () => { try { const c = getChar(currentChatCharId); $('cdCouple').checked = !!(c && c.avs && c.avs.couple); $('cdAvSense').checked = on(); } catch (e) {} };
        if (app) new MutationObserver(() => { if (!app.classList.contains('hidden')) sync(); }).observe(app, { attributes: true, attributeFilter: ['class'] });
        sync();
    }

    try { injectUI(); } catch (e) {}
    hookAll(0);
    setTimeout(scan, 4000); setInterval(scan, 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(scan, 500); });
    window.AvatarSense = { scan: scan, block: block };
})();
