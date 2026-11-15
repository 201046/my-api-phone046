/* takeover.js —— 「TA 的小动作」
 * 四个板块，全部默认关闭，由你逐项开启：
 *   ① 偷看我的手机（聊天 / 相册 / 订单 / 足迹，你决定哪些能看；被发现的方式也由你选）
 *   ② 冒充我发消息（只能对你勾选的通讯录角色；可事后撤回）
 *   ③ 锁我的软件（只能锁你勾选的软件；限时、自动解开；随时可哄好或强制解锁）
 *   ④ 小号加我好友（伪装成陌生人；可选剧透 / 盲盒；随时可以揭穿或删除）
 *      —— v50：好友申请出现在「微信 → 通讯录 → 新的朋友」，通过后是一个普通联系人，聊天都在微信里；
 *         TA 做过的每一件事都会写进 TA 自己（和相关角色）的记忆里，和别的软件里的互动是同一份记忆。
 * 一切只发生在这个小手机里，总开关一关，所有锁立刻解除。只新增，出错只影响本页面。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
    const CK = 'tkCfg', DK = 'tkData', MIN = 60000, HOUR = 36e5, DAY = 864e5;
    const EXEMPT = ['settings', 'mcp', 'swap', 'theme']; // 这几个永远锁不住，保证你随时能回到设置里关掉
    const FAMILY = { chat: ['chat', 'chatRoom', 'chatDetail', 'contacts', 'contactDetail', 'chatSearch', 'groupPick', 'groupDetail'] };
    const FREQ = { low: [240, 480], mid: [120, 300], high: [50, 140] };
    const JEAL = { soft: '只有一点点小吃醋，嘴硬、爱撒娇的程度', mid: '正常的吃醋，会有点小别扭、小任性', hard: '占有欲比较强、很会闹，但仍然是恋人之间打闹的程度' };
    const PEEK_APPS = [['chat', '微信聊天记录'], ['album', '相册'], ['order', '订单'], ['map', '地图足迹']];
    const FEAT_NAME = { peek: '偷看', imp: '冒充', lock: '上锁', ghost: '小号' };
    const hueOf = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
    let _busy = false, bypass = false;

    // ---------- 接入 ----------
    try {
        if (allApps.indexOf('tk') < 0) allApps.push('tk');
        GLYPH.tk = '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 14c1 1.5 2.5 2 4 2s3-.5 4-2M9 9.5h.01M15 9.5h.01"/>';
    } catch (e) {}

    // ---------- 设置 / 数据 ----------
    const DEF = () => ({
        consent: false, master: false, freq: 'low', jeal: 'mid', quiet: true, noChat: true, chars: {},
        peek: { on: false, apps: { chat: true, album: false, order: false, map: false }, notify: 'banner' },
        imp: { on: false, targets: {}, tell: 'confess', perDay: 2 },
        lock: { on: false, apps: {}, maxMin: 30, perDay: 1 },
        ghost: { on: false, spoil: false, perWeek: 1 }
    });
    function merge(a, b) { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) a[k] = merge(a[k] && typeof a[k] === 'object' ? a[k] : {}, b[k]); else a[k] = b[k]; } return a; }
    function cfg() { let o = {}; try { o = JSON.parse(store.getItem(CK) || '{}') || {}; } catch (e) {} return merge(DEF(), o); }
    function upd(fn) { const c = cfg(); fn(c); try { store.setItem(CK, JSON.stringify(c)); } catch (e) {} return c; }
    function setPath(c, path, v) { const p = path.split('.'); let o = c; for (let i = 0; i < p.length - 1; i++) { if (!o[p[i]] || typeof o[p[i]] !== 'object') o[p[i]] = {}; o = o[p[i]]; } o[p[p.length - 1]] = v; }
    function dat() { let o = {}; try { o = JSON.parse(store.getItem(DK) || '{}') || {}; } catch (e) {} o.log = o.log || []; o.locks = o.locks || {}; o.ghosts = o.ghosts || []; o.pend = o.pend || []; o.nx = o.nx || {}; o.evAt = o.evAt || {}; return o; }
    function saveDat(o) { o.log = o.log.slice(0, 60); o.ghosts = o.ghosts.slice(0, 20); o.pend = o.pend.slice(-20); try { store.setItem(DK, JSON.stringify(o)); } catch (e) {} }
    function dd(fn) { const o = dat(), r = fn(o); saveDat(o); return r; }
    function addLog(e) { e.ts = e.ts || Date.now(); dd((o) => { o.log.unshift(e); }); }
    function countSince(k, ms) { const t = Date.now() - ms; return dat().log.filter((l) => l.k === k && l.ts > t && !l.undone).length; }
    const quiet = () => { const h = new Date().getHours(); return cfg().quiet && (h >= 23 || h < 8); };
    // 「正在用微信」：微信相关页面开着（列表 / 聊天室 / 通讯录 / 朋友圈…），或者刚离开不到 1 分钟。
    // 开着「用微信时不打扰」（默认开）时，TA 的自动小动作会先等着，等你离开微信再行动，不会在你聊天时突然插进来。
    const CHAT_SCREENS = ['chatApp', 'chatRoomApp', 'chatDetailApp', 'contactsApp', 'contactDetailApp', 'chatSearchApp', 'groupPickApp', 'groupDetailApp'];
    let _lastInChat = 0;
    const chatVisible = () => CHAT_SCREENS.some((id) => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden'); });
    function usingChat() {
        if (!cfg().noChat) return false;
        const now = Date.now(); if (chatVisible()) { _lastInChat = now; return true; }
        return now - _lastInChat < 60000;
    }
    setInterval(() => { try { if (chatVisible()) _lastInChat = Date.now(); } catch (e) {} }, 3000);
    const clip = (t, n) => { t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    const nameOf = (id) => { const c = getChar(id); return c ? c.name : 'TA'; };

    // ---------- 记忆：TA 做的每件事，都写进相关角色自己的记忆（和聊天、别的软件里的互动是同一份） ----------
    // 口吻跟聊天里一致：「我」= 用户，「你」= 收到这条记忆的角色本人
    function remember(charId, text, o) {
        o = o || {}; text = clip(text, 170); if (!text) return;
        try {
            const cs = getChars(), c = cs.find((x) => x.id === charId); if (!c) return;
            c.activity = c.activity || []; c.activity.unshift({ type: o.type || 'tk', text: text, ts: Date.now(), tag: o.tag || undefined }); c.activity = c.activity.slice(0, 240);
            if (o.fact && window.MemPlus && MemPlus.applyOps) MemPlus.applyOps(c, { add: [{ k: o.k || '事件', t: clip(text, 88), imp: o.imp || 2 }] }, 'both');
            saveChars(cs);
        } catch (e) {}
    }
    function forgetTag(charId, tag) { try { const cs = getChars(), c = cs.find((x) => x.id === charId); if (!c || !c.activity) return; c.activity = c.activity.filter((a) => a.tag !== tag); saveChars(cs); } catch (e) {} }

    // ---------- 可被锁的软件 ----------
    function lockables() { try { return HOME_APPS.filter((a) => EXEMPT.indexOf(a.id) < 0).map((a) => ({ id: a.id, name: a.name })); } catch (e) { return []; } }
    function lockInfo(name) {
        const o = dat(), now = Date.now(); let ch = false;
        for (const k in o.locks) { if (o.locks[k].until <= now) { delete o.locks[k]; ch = true; } }
        if (ch) saveDat(o);
        for (const k in o.locks) { if (k === name || (FAMILY[k] || []).indexOf(name) >= 0) return Object.assign({ app: k }, o.locks[k]); }
        return null;
    }
    function unlock(app) { dd((o) => { delete o.locks[app]; }); paintLocks(); }
    function paintLocks() { try { document.querySelectorAll('[data-app]').forEach((el) => el.classList.toggle('tk-locked', !!lockInfo(el.dataset.app))); } catch (e) {} }
    function leftText(until) { const m = Math.max(1, Math.ceil((until - Date.now()) / MIN)); return m >= 60 ? Math.floor(m / 60) + ' 小时 ' + (m % 60) + ' 分钟' : m + ' 分钟'; }
    function lockSheet(L, want) {
        const a = getChar(L.by), nm = a ? a.name : 'TA', app = lockables().find((x) => x.id === L.app) || { name: L.app };
        stageOpen(app.name + ' 被锁住了', (b) => {
            b.innerHTML = '<div class="tk-lock"><div class="tk-bigl"><svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></div><h3>「' + esc(app.name) + '」被 ' + esc(nm) + ' 锁住了</h3>' + (L.why ? '<p>理由：' + esc(L.why) + '</p>' : '') + '<p class="hint-line">还剩 ' + leftText(L.until) + '，到点会自动解开。</p><div class="stg-btns"><button class="ghost" id="tkCoax">去哄哄 ' + esc(nm) + '</button><button class="ghost" id="tkForce">强制解锁</button></div></div>';
            const go = () => { stageClose(); bypass = true; try { openApp(want || L.app); } finally { bypass = false; } };
            $('tkCoax').onclick = async () => {
                const t = await uiPrompt('对 ' + nm + ' 说点什么，哄哄 TA～', '', { placeholder: '比如：我错了，下次先跟你说', ok: '发送' }); if (!t || !String(t).trim()) return;
                if (!API_KEY) { unlock(L.app); remember(L.by, '你把我的「' + app.name + '」锁住了，我哄了你一句「' + clip(t, 50) + '」，你解开了', { fact: false }); uiAlert('已解锁', 1400); go(); return; }
                $('tkCoax').disabled = true; $('tkCoax').textContent = nm + ' 在想……';
                let r = null; try { r = parseJSONLoose(await callPersona(L.by, timeContext() + '\n你刚刚把我的「' + app.name + '」锁住了（理由：' + (L.why || '吃醋') + '）。我来哄你，说：「' + String(t).slice(0, 80) + '」。请按你的人设决定要不要消气解锁：诚意够就解，不够可以再傲娇一下，但别太难哄。只输出JSON：{"accept":true或false,"say":"你回我的话，口语，40字内"}', 1.0)); } catch (e) {}
                const ok = !r || r.accept !== false, say = (r && r.say) ? oneLine(r.say) : '';
                remember(L.by, '你把我的「' + app.name + '」锁住了，我来哄你：「' + clip(t, 50) + '」，你' + (ok ? '消了气，解开了锁，说「' + clip(say, 40) + '」' : '还没消气，说「' + clip(say, 40) + '」'), { fact: ok, imp: 2 });
                if (ok) { unlock(L.app); try { bumpMood(L.by, 1); addIntimacy(L.by, 1); } catch (e) {} uiAlert(say ? nm + '：' + say : '已解锁', 2800); go(); } else { $('tkCoax').disabled = false; $('tkCoax').textContent = '再哄一次'; uiAlert(say ? nm + '：' + say : nm + ' 还没消气', 3200); }
            };
            $('tkForce').onclick = async () => {
                if (!(await uiConfirm('强制解锁的话，' + nm + ' 会有点不高兴哦。确定吗？', { ok: '强制解锁' }))) return;
                unlock(L.app); try { bumpMood(L.by, -2); } catch (e) {}
                remember(L.by, '你把我的「' + app.name + '」锁住了，我没哄你，直接强制解锁了，你有点不高兴', { fact: true, imp: 2 });
                dd((o) => { o.pend.push({ at: Date.now() + rnd(1, 5) * MIN, charId: L.by, kind: 'sulk', app: app.name }); }); go();
            };
        }, null);
    }
    function wrapGates() {
        try {
            if (typeof openApp === 'function' && !openApp.__tk) {
                const old = openApp, nf = function (n) { if (!bypass) { const L = lockInfo(n); if (L) { lockSheet(L, n); return; } } return old.apply(this, arguments); };
                nf.__tk = 1; window.openApp = nf; try { openApp = nf; } catch (e) {}
            }
            if (typeof appBy === 'function' && !appBy.__tk) {
                const oa = appBy, nb = function (id) { const a = oa(id); if (!a || bypass) return a; const L = lockInfo(id); return L ? Object.assign({}, a, { go: () => lockSheet(L, id) }) : a; };
                nb.__tk = 1; window.appBy = nb; try { appBy = nb; } catch (e) {}
            }
            if (typeof renderHome === 'function' && !renderHome.__tk) {
                const orh = renderHome, nh = function () { const r = orh.apply(this, arguments); paintLocks(); return r; };
                nh.__tk = 1; window.renderHome = nh; try { renderHome = nh; } catch (e) {}
            }
        } catch (e) {}
    }

    // ---------- 通知 ----------
    function say2chat(charId, text, mem) { try { if (usingChat()) { dd((o) => { o.pend.push({ kind: 'say', at: Date.now() + 90000, charId: charId, text: text, mem: mem || undefined }); }); return; } } catch (e) {} try { pushHistory(charId, { role: 'assistant', content: text }); const c = getChar(charId); if (c) showBanner(c, text); } catch (e) {} }
    // 弹窗排队：一条一条来，每条停 8 秒；点一下直接跳到对应的地方；锁屏时改成锁屏通知，也不会因为没看到就丢了
    const _bq = []; let _bShow = false;
    function pseudoBanner(title, text, fn, avatar) {
        _bq.push({ title: title, text: text, fn: fn, avatar: avatar }); if (_bq.length > 4) _bq.shift(); if (!_bShow) nextBanner();
    }
    function nextBanner() {
        const it = _bq.shift(); if (!it) { _bShow = false; return; } _bShow = true;
        try {
            const lock = $('lockScreen'), locked = lock && !lock.classList.contains('hidden');
            if (locked) { const ln = $('lockNotification'), lt = $('lockNotifyText'); if (ln && lt) { lt.textContent = it.title + '：' + it.text; ln.classList.remove('hidden'); } }
            const ph = document.querySelector('.phone'); if (!ph) { _bShow = false; return; }
            let b = $('tkBanner'); if (!b) { b = document.createElement('div'); b.id = 'tkBanner'; b.className = 'phone-banner'; ph.appendChild(b); }
            b.innerHTML = '<span class="avatar-small tk-av">' + (it.avatar || '+') + '</span><div class="pb-text"><b>' + esc(it.title) + '</b><span>' + esc(it.text) + '</span></div>';
            b.onclick = () => { b.classList.remove('show'); clearTimeout(b._t); if (it.fn) { try { if (lock && !lock.classList.contains('hidden')) lock.classList.add('hidden'); it.fn(); } catch (e) {} } setTimeout(nextBanner, 300); };
            b.classList.add('show'); clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('show'); setTimeout(nextBanner, 450); }, 8000);
        } catch (e) { _bShow = false; }
    }
    function openNewFriends() {
        try { if (typeof window.openWechatNew === 'function') { window.openWechatNew(); return; } } catch (e) {}
        try { openApp('chat'); switchWechatTab('contacts'); } catch (e) {}
    }
    function pokeBadge() { try { if (window.XV50 && XV50.badge) XV50.badge(); } catch (e) {} }

    // ---------- 素材 ----------
    function recentOthers(actorId, withinMin) {
        const now = Date.now();
        return mainChars().filter((c) => c.id !== actorId && !c.blocked && !c.ghostOf).map((c) => { const lu = (c.chatHistory || []).slice().reverse().find((m) => m.role === 'user'); return { c, lu }; }).filter((o) => o.lu && !o.lu.ghost && now - (o.lu.ts || 0) < withinMin * MIN);
    }
    function mine(actorId, apps) {
        const a = getChar(actorId); if (!a) return { saw: [], text: '' }; const L = lifeOf(a), saw = [], parts = [];
        if (apps.chat) { const cs = mainChars().filter((x) => x.id !== actorId && !x.ghostOf); if (cs.length) { saw.push('微信聊天'); parts.push('【微信】\n' + cs.map((x) => x.name + '：' + ((x.chatHistory || []).slice(-3).map((m) => (m.role === 'user' ? '我' : x.name) + '说“' + String(m.content || '').slice(0, 40) + '”').join('；') || '暂无聊天')).join('\n')); } }
        if (apps.album) { const p = (L.photos || []).slice(-4).map((x) => x.scene || x.caption).filter(Boolean); if (p.length) { saw.push('相册'); parts.push('【相册】' + p.join('、')); } }
        if (apps.order) { const p = (L.orders || []).slice(-4).map((x) => x.item).filter(Boolean); if (p.length) { saw.push('订单'); parts.push('【订单】' + p.join('、')); } }
        if (apps.map) { const p = (L.places || []).slice(-4).map((x) => x.name).filter(Boolean); if (p.length) { saw.push('足迹'); parts.push('【足迹】' + p.join('、')); } }
        return { saw, text: parts.join('\n') };
    }
    function targetsOf(actorId) { const C = cfg(); return mainChars().filter((c) => c.id !== actorId && !c.blocked && !c.ghostOf && C.imp.targets[c.id]); }

    // ---------- 可用的动作 ----------
    function feats(actorId) {
        const C = cfg(), out = [];
        if (C.peek.on && PEEK_APPS.some((p) => C.peek.apps[p[0]]) && countSince('peek', DAY) < 3) out.push('peek');
        if (C.imp.on && targetsOf(actorId).length && countSince('imp', DAY) < C.imp.perDay) out.push('imp');
        if (C.lock.on && lockables().some((a) => C.lock.apps[a.id]) && countSince('lock', DAY) < C.lock.perDay) out.push('lock');
        if (C.ghost.on && dat().ghosts.filter((g) => g.st === 'pending').length < 2 && dat().ghosts.filter((g) => Date.now() - g.ts < 7 * DAY).length < C.ghost.perWeek) out.push('ghost');
        return out;
    }
    // 冒充的人选：连同「我最近和 TA 聊到哪了」一起给 TA 看，这样冒充出来的话才接得上真实的聊天，不会凭空编
    function impTargetLine(t) {
        const h = (t.chatHistory || []).filter((m) => (m.role === 'user' || m.role === 'assistant') && !m.noMem && !m.recalled).slice(-3).map((m) => (m.role === 'user' ? '我' : t.name) + '：' + clip(m.content, 28)).join(' / ');
        const last = (t.chatHistory || []).slice(-1)[0];
        return t.id + '=' + t.name + '（' + (last && last.ts ? agoText(last.ts) + '聊过：' : '') + (h || '还没怎么聊过') + '）';
    }
    function planPrompt(a, reason, avail, forced) {
        const C = cfg(), L = [];
        if (avail.indexOf('peek') >= 0) L.push('peek：偷偷翻我的手机（只能看：' + PEEK_APPS.filter((p) => C.peek.apps[p[0]]).map((p) => p[1]).join('、') + '）');
        if (avail.indexOf('imp') >= 0) L.push('imp：假装是我，给我通讯录里的某个人发一条消息。to 只能从这些里选：' + targetsOf(a.id).map(impTargetLine).join('；') + '；text 要像我平时对 TA 说话的口吻，30字内，要和括号里的最近聊天自然衔接，不要编造我们没发生过的事（比如凭空说“好几天没联系”）');
        if (avail.indexOf('lock') >= 0) L.push('lock：把我的某个软件锁住一会儿（吃醋时的小惩罚）。app 只能选：' + lockables().filter((x) => C.lock.apps[x.id]).map((x) => x.id + '=' + x.name).join('、') + '；min 不超过 ' + C.lock.maxMin);
        if (avail.indexOf('ghost') >= 0) L.push('ghost：偷偷开个微信小号，伪装成陌生人来加我好友。nick 是小号昵称（别带你的名字），text 是好友验证消息（20字内，不能出现你的真名，像陌生人搭讪）');
        return '【小手机里的互动玩法】这是我主动开启的、只发生在这个小手机里的恋爱互动小游戏，不涉及任何现实操作，我随时能关掉。\n现在是 ' + timeContext() + '。触发原因：' + reason + '。\n' + (forced ? '这一次你决定去做下面这件事：' : '你可以从下面选 0~2 件想做的事（也可以什么都不做，do 填 []）：') + '\n- ' + L.join('\n- ') + '\n吃醋强度：' + JEAL[C.jeal] + '。要求：保持你的人设，是恋人之间撒娇、小任性式的占有欲；不要恶意、不要辱骂威胁、不要真的伤害我。\n只输出JSON：{"inner":"你的内心OS，15字内","do":[{"t":"peek或imp或lock或ghost","to":"角色id(仅imp)","text":"代发内容/验证消息(imp、ghost用)","app":"软件id(仅lock)","min":分钟数(仅lock),"nick":"小号昵称(仅ghost)","why":"理由15字内","after":"事后你对我说的话，口语50字内，按你的性格(坦白/嘴硬/撒娇都行)"}]}';
    }
    // 防卡死：接口一直不回时，_busy 不会永远是 true（以前卡住一次，之后 TA 就再也不行动了，弹窗也就一直收不到）
    const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
    async function act(actorId, reason, o) {
        o = o || {}; if (_busy) return null; if (!API_KEY) return null; _busy = true;
        const guard = setTimeout(() => { _busy = false; }, 150000);
        try {
            const a = getChar(actorId); if (!a) return null;
            const avail = feats(actorId).filter((k) => !o.only || o.only === k); if (!avail.length) return null;
            const r = parseJSONLoose(await withTimeout(callPersona(actorId, planPrompt(a, reason, avail, !!o.only), 1.0), 70000)); if (!r) return null;
            const todo = (Array.isArray(r.do) ? r.do : []).filter((x) => x && avail.indexOf(x.t) >= 0).slice(0, 2), done = [];
            if (o.only && !todo.length) todo.push({ t: o.only });
            for (const d of todo) { try { if (await exec(actorId, d, reason, 0)) done.push(d.t); } catch (e) {} }
            return done;
        } catch (e) { return null; } finally { clearTimeout(guard); _busy = false; refresh(); }
    }
    async function exec(actorId, d, reason, depth) {
        if (d.t === 'peek') return doPeek(actorId, d, reason, depth);
        if (d.t === 'imp') return doImp(actorId, d);
        if (d.t === 'lock') return doLock(actorId, d);
        if (d.t === 'ghost') return doGhost(actorId, d);
        return false;
    }

    // ---------- ① 偷看 ----------
    async function doPeek(actorId, d, reason, depth) {
        const C = cfg(), a = getChar(actorId); if (!C.peek.on || !a) return false;
        const m = mine(actorId, C.peek.apps); if (!m.saw.length) return false;
        const follow = depth < 1 ? ['imp', 'lock', 'ghost'].filter((k) => feats(actorId).indexOf(k) >= 0) : [];
        const r = parseJSONLoose(await withTimeout(callPersona(actorId, timeContext() + '\n你刚刚偷偷翻了我的手机（真实内容）：\n' + m.text.slice(0, 900) + '\n触发原因：' + reason + '\n吃醋强度：' + JEAL[C.jeal] + '\n请以角色口吻反应，只依据上面真的看到的内容，别编没看到的。只输出JSON：{"say":"你立刻想对我说的话，口语50字内","after":"如果过一会儿才坦白你偷看了，你会怎么说，口语50字内，要提到你翻了我手机","act":"翻手机时的小动作或内心OS，12字内"' + (follow.length ? ',"do":[可选的后续动作，格式同前：' + follow.map((k) => '{"t":"' + k + '",…，why 和 after 必填}').join('、') + '，不想做就填[]]' : '') + '}', 1.0), 70000));
        if (!r || !String(r.say || '').trim()) return false;
        const say = oneLine(r.say), after = oneLine(r.after || r.say);
        addLog({ k: 'peek', actor: actorId, saw: m.saw, say: say, act: String(r.act || ''), notify: C.peek.notify });
        // 记忆：看了什么、怎么反应的、有没有告诉我——聊天里问起来，TA 才答得上
        const how = C.peek.notify === 'banner' ? '，当场对我说了「' + clip(say, 50) + '」' : C.peek.notify === 'confess' ? '，心里想着「' + clip(say, 40) + '」，打算过一会儿再向我坦白' : '，没有告诉我（心里想着「' + clip(say, 40) + '」）';
        remember(actorId, '你偷偷翻了我的手机（' + m.saw.join('、') + '）' + (r.act ? '，' + clip(r.act, 20) : '') + how, { fact: true, imp: 2 });
        if (C.peek.notify === 'banner') { try { pushHistory(actorId, { role: 'assistant', content: say }); peekBanner(a, m.saw, say, actorId); } catch (e) {} }
        else if (C.peek.notify === 'confess') dd((o) => { o.pend.push({ at: Date.now() + rnd(20, 90) * MIN, charId: actorId, kind: 'say', text: after, mem: '你翻我手机的事，你过了一会儿主动向我坦白了：「' + clip(after, 60) + '」' }); });
        if (Array.isArray(r.do)) { for (const x of r.do.slice(0, 1)) { if (x && follow.indexOf(x.t) >= 0) { try { await exec(actorId, x, reason, depth + 1); } catch (e) {} } } }
        return true;
    }

    // ---------- ② 冒充 ----------
    async function doImp(actorId, d) {
        const C = cfg(), a = getChar(actorId); if (!C.imp.on || !a) return false;
        let t = getChar(d.to); if (!t || t.id === actorId || t.blocked || t.ghostOf || !C.imp.targets[t.id]) { const ts = targetsOf(actorId); if (!ts.length) return false; t = pick(ts); }
        const text = oneLine(String(d.text || '')).slice(0, 60); if (!text) return false;
        const why = clip(d.why || '吃醋了', 30), ts1 = Date.now();
        // noMem：这条是别人冒充的，不让「整理记忆」把它当成我说过的话（真实经过由下面的 remember 以正确的口吻记）
        pushHistory(t.id, { role: 'user', content: text, ts: ts1, ghost: actorId, noMem: true });
        const hist = getHistory(t.id).slice(-9, -1).filter((m) => !m.noMem).map((m) => (m.role === 'user' ? '我' : t.name) + '：' + String(m.content || '').slice(0, 60)).join('\n');
        let reply = '';
        for (let i = 0; i < 2 && !reply; i++) { try { reply = oneLine(await withTimeout(callPersona(t.id, timeContext() + '\n最近的聊天：\n' + (hist || '（还没聊过）') + '\n我刚给你发来：「' + text + '」\n请你像平时一样回复我，口语，1~2句。只依据上面的聊天记录和你的记忆来回应，不要编造我们之间没发生过的事（比如没说过的天数、约定）。只输出回复。', 1.0), 60000)); } catch (e) {} }
        const tag = 'imp' + ts1;
        let ts2 = 0; if (reply) { ts2 = Date.now(); pushHistory(t.id, { role: 'assistant', content: reply, ts: ts2, noMem: true, noBanner: C.imp.tell !== 'tell' }); }
        try { if (typeof chatRoomOpen === 'function' && chatRoomOpen() && currentChatCharId === t.id && !currentGroupId) renderChatMessages(); } catch (e) {}
        // 对方（被发消息的那个人）：从 TA 的角度，就是我发来一句话、TA 回了一句
        remember(t.id, '我给你发来「' + clip(text, 36) + '」，你' + (reply ? '回了「' + clip(reply, 36) + '」' : '还没来得及回') + '（我若说没发过，你会很疑惑、想弄清楚）', { fact: false, tag: tag });
        // 善后①：对方不知道这条是冒充的。我发完就没下文，对方过一阵会纳闷，主动来问（下面 processPend 处理；我中途自己去聊了就不再问）
        if (Math.random() < .8) dd((o) => { o.pend.push({ at: Date.now() + rnd(25, 100) * MIN, charId: t.id, kind: 'impAsk', actor: actorId, ts1: ts1, text: text, reply: reply, mem: '' }); });
        // 冒充的人：事后的话要在知道对方真的怎么回之后再说，这样不会和实际发生的事对不上
        let after = '';
        if (C.imp.tell === 'tell' || C.imp.tell === 'confess') {
            try { after = oneLine(await withTimeout(callPersona(actorId, timeContext() + '\n你刚才偷偷冒充我，给' + t.name + '发了「' + text + '」（理由：' + why + '），' + t.name + (reply ? '回了「' + reply + '」' : '暂时没回') + '。现在你要对我说起这件事，按你的人设（坦白 / 嘴硬 / 撒娇都行），口语50字内，要提到你冒充我给 ' + t.name + ' 发了消息' + (reply ? '以及对方的反应' : '') + '。只输出这句话。', 1.0), 60000)); } catch (e) {}
            if (!after) after = oneLine(d.after || '');
        }
        addLog({ k: 'imp', actor: actorId, to: t.id, text: text, reply: reply, ts1: ts1, ts2: ts2, why: why, after: after });
        remember(actorId, '你偷偷冒充我，给' + t.name + '发了「' + clip(text, 40) + '」（' + why + '），' + t.name + (reply ? '回了「' + clip(reply, 40) + '」' : '没回') + '；' + (C.imp.tell === 'tell' ? '你当场告诉了我' : C.imp.tell === 'confess' ? '你打算过一会儿再向我坦白' : '你没告诉我'), { fact: true, imp: 2, tag: tag });
        if (C.imp.tell === 'tell') { if (after) say2chat(actorId, after); else if (reply) showBanner(t, reply); }
        else if (C.imp.tell === 'confess' && after) dd((o) => { o.pend.push({ at: Date.now() + rnd(20, 90) * MIN, charId: actorId, kind: 'say', text: after, mem: '冒充我给' + t.name + '发消息的事，你过了一会儿向我坦白了：「' + clip(after, 60) + '」' }); });
        return true;
    }
    function undoImp(i) {
        const l = dat().log[i]; if (!l || l.k !== 'imp' || l.undone) return;
        const chars = getChars(), t = chars.find((c) => c.id === l.to);
        if (t) { t.chatHistory = (t.chatHistory || []).filter((m) => !((m.ghost === l.actor && m.ts === l.ts1) || (l.ts2 && m.role === 'assistant' && m.ts === l.ts2))); saveChars(chars); }
        // 记忆跟着改：对方的「收到过这条」整段忘掉；冒充的人记下「被我撤回了」
        forgetTag(l.to, 'imp' + l.ts1); forgetTag(l.actor, 'imp' + l.ts1);
        remember(l.actor, '你冒充我给' + nameOf(l.to) + '发「' + clip(l.text, 40) + '」的事，被我发现并撤回了', { fact: true, imp: 2 });
        dd((o) => { if (o.log[i]) o.log[i].undone = true; o.pend = o.pend.filter((p) => !(p.kind === 'impAsk' && p.ts1 === l.ts1)); }); try { renderChatList(); } catch (e) {} uiAlert('已撤回，聊天记录里不会再有这条了', 2000); render();
    }

    // ---------- ③ 上锁 ----------
    async function doLock(actorId, d) {
        const C = cfg(), a = getChar(actorId); if (!C.lock.on || !a) return false;
        const ok = lockables().filter((x) => C.lock.apps[x.id]); if (!ok.length) return false;
        const app = ok.find((x) => x.id === d.app) || pick(ok), min = Math.max(3, Math.min(C.lock.maxMin, Math.round(+d.min || 10)));
        if (lockInfo(app.id)) return false;
        const why = String(d.why || '吃醋了').slice(0, 30);
        dd((o) => { o.locks[app.id] = { by: actorId, until: Date.now() + min * MIN, why: why }; });
        addLog({ k: 'lock', actor: actorId, app: app.name, min: min, why: why }); paintLocks();
        // 事后的话：计划里带了就用；没带（后续动作 / 强制触发时模型常漏填）就让角色按人设、结合真实理由现想一句，绝不套固定句子
        let after = oneLine(d.after || '');
        if (!after && API_KEY) { try { after = oneLine(await withTimeout(callPersona(actorId, timeContext() + '\n你刚刚因为「' + why + '」把我的「' + app.name + '」锁住了 ' + min + ' 分钟。请你按你的人设、用你平时跟我说话的口吻，对我说一句话（宣布、嘴硬、撒娇、警告、傲娇都行，看你的性格）。要结合你锁它的真实原因，别用「先别用了」这类套话。口语40字内。只输出这句话。', 1.0), 60000)); } catch (e) {} }
        remember(actorId, '你因为「' + why + '」把我的「' + app.name + '」锁了 ' + min + ' 分钟' + (after ? '，对我说了「' + clip(after, 50) + '」' : '，什么也没说'), { fact: true, imp: 2 });
        if (after) say2chat(actorId, after);
        return true;
    }

    // ---------- ④ 小号 ----------
    // 流程：TA 发出好友申请（出现在 微信 → 通讯录 → 新的朋友）→ 我通过 → 小号成为一个普通联系人，在微信里直接聊天。
    // 小号和 TA 本人共用同一份记忆（v50.js 里把两边的记忆合在一起看），聊天时伪装成陌生人（见 v50.js 的 disguise）。
    async function doGhost(actorId, d) {
        const C = cfg(), a = getChar(actorId); if (!C.ghost.on || !a) return false;
        let nick = String(d.nick || '').trim().slice(0, 10), hello = oneLine(d.text || '').slice(0, 40);
        if ((!nick || !hello) && API_KEY) { try { const g = parseJSONLoose(await withTimeout(callPersona(actorId, timeContext() + '\n你要偷偷开一个微信小号，伪装成陌生人来加我好友。请按你的人设想一个小号昵称（别带你的名字，10字内）和一句好友验证消息（20字内，不能出现你的真名，像陌生人搭讪）。只输出JSON：{"nick":"...","text":"..."}', 1.0), 60000)); if (g) { nick = nick || String(g.nick || '').trim().slice(0, 10); hello = hello || oneLine(g.text || '').slice(0, 40); } } catch (e) {} }
        if (!nick || !hello) return false;
        const gid = 'gh_' + Date.now();
        dd((o) => { o.ghosts.unshift({ id: gid, charId: actorId, nick: nick, hello: hello, st: 'pending', ts: Date.now(), spoil: !!C.ghost.spoil, revealed: false }); });
        addLog({ k: 'ghost', actor: actorId, nick: nick, hello: hello, gid: gid });
        remember(actorId, '你偷偷开了微信小号「' + nick + '」，用验证消息「' + clip(hello, 30) + '」来加我好友（我还没通过，' + (C.ghost.spoil ? '我知道这是你' : '我不知道是你') + '）', { fact: true, imp: 2 });
        pokeBadge();
        pseudoBanner('新的朋友', nick + '：' + hello, openNewFriends, esc(nick.slice(0, 1)));
        return true;
    }
    function ghostById(id) { return dat().ghosts.find((g) => g.id === id); }
    function ghostAvatar(nick) {
        const h = hueOf(nick), ch = esc((String(nick).trim().slice(0, 1) || '?').toUpperCase());
        return 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="hsl(' + h + ',14%,70%)"/><text x="40" y="53" text-anchor="middle" font-size="38" font-family="-apple-system,PingFang SC,sans-serif" font-weight="600" fill="#fff">' + ch + '</text></svg>');
    }
    function acceptGhost(id) {
        const g = ghostById(id); if (!g || g.st !== 'pending') return null;
        const a = getChar(g.charId); if (!a) { dd((o) => { o.ghosts = o.ghosts.filter((x) => x.id !== id); }); return null; }
        const cid = 'ghost_' + Date.now().toString(36), now = Date.now();
        const ch = { id: cid, name: g.nick, avatar: String(g.nick).slice(0, 1), avatarData: ghostAvatar(g.nick), card: {}, gender: a.gender, worldIds: Array.isArray(a.worldIds) ? a.worldIds.slice() : undefined, look: a.look,
            chatHistory: [{ role: 'assistant', content: g.hello, ts: now - 1000, read: true, noBanner: true, off: false }, { role: 'system', content: '你通过了「' + g.nick + '」的朋友验证请求，现在可以开始聊天了', ts: now }],
            moments: [], ghostOf: g.charId, revealed: !!g.spoil, peekOn: false, createdTs: now, remark: g.spoil ? g.nick + '（' + a.name + ' 的小号）' : '' };
        const cs = getChars(); cs.push(ch); saveChars(cs);
        dd((o) => { const x = o.ghosts.find((v) => v.id === id); if (x) { x.st = 'accepted'; x.gid = cid; x.at = now; x.revealed = !!g.spoil; } });
        remember(g.charId, '我通过了你小号「' + g.nick + '」的好友申请，现在可以在微信里和你（小号）聊天了' + (g.spoil ? '（我知道这是你）' : '（我不知道是你）'), { fact: true, imp: 2 });
        dd((o) => { o.pend.push({ at: Date.now() + rnd(1, 6) * MIN, charId: cid, kind: 'ghostHi', since: now }); });
        try { renderChatList(); renderContacts(); renderAllPickers(); } catch (e) {}
        pokeBadge();
        return cid;
    }
    function ignoreGhost(id) {
        const g = ghostById(id); if (!g) return;
        dd((o) => { const x = o.ghosts.find((v) => v.id === id); if (x) x.st = 'ignored'; });
        remember(g.charId, '你小号「' + g.nick + '」发出的好友申请，我没通过（' + (g.spoil ? '我知道是你' : '我不知道是你') + '）', { fact: true, imp: 2 });
        pokeBadge();
    }
    // 揭穿：我认出来了（caught）/ TA 自己忍不住了（self）
    async function revealGhost(cid, how) {
        const ch = getChar(cid), a = ch && getChar(ch.ghostOf); if (!ch || !a || ch.revealed) return false;
        const cs = getChars(), c2 = cs.find((x) => x.id === cid); c2.revealed = true; c2.remark = ch.name + '（' + a.name + ' 的小号）'; saveChars(cs);   // 先标记，之后 TA 的提示词就不再叫它继续伪装
        let line = '';
        for (let i = 0; i < 2 && !line && API_KEY; i++) { try { const r = parseJSONLoose(await withTimeout(callPersona(cid, timeContext() + '\n你用小号「' + ch.name + '」伪装成陌生人和我聊天，现在身份被揭开了（' + (how === 'caught' ? '我认出了你' : '你自己忍不住坦白了') + '）。请按你的人设说一句话，可以害羞、嘴硬、得意或撒娇，口语50字内。只输出JSON：{"say":"..."}', 1.0), 60000)); line = r && r.say ? oneLine(r.say) : ''; } catch (e) {} }
        pushHistory(cid, { role: 'system', content: '「' + ch.name + '」其实是 ' + a.name + ' 的小号' });
        if (line) pushHistory(cid, { role: 'assistant', content: line });
        const gr = dat().ghosts.find((x) => x.gid === cid); if (gr) dd((o) => { const x = o.ghosts.find((v) => v.id === gr.id); if (x) x.revealed = true; });
        remember(a.id, '你用小号「' + ch.name + '」的身份被揭开了（' + (how === 'caught' ? '我认出了你' : '你自己忍不住坦白了') + '）' + (line ? '，你说「' + clip(line, 50) + '」' : ''), { fact: true, imp: 3, k: '关系' });
        try { bumpMood(a.id, 1); addIntimacy(a.id, 1); renderChatList(); renderContacts(); } catch (e) {}
        try { if (typeof chatRoomOpen === 'function' && chatRoomOpen() && currentChatCharId === cid) renderChatMessages(); } catch (e) {}
        return true;
    }
    // 我猜 TA 是谁：猜对就揭穿，猜错对方否认
    async function guessGhost(cid, guessId) {
        const ch = getChar(cid); if (!ch || !ch.ghostOf || ch.revealed) return null;
        if (guessId === ch.ghostOf) { await revealGhost(cid, 'caught'); return true; }
        const gn = nameOf(guessId); let deny = '';
        for (let i = 0; i < 2 && !deny && API_KEY; i++) { try { deny = oneLine(await withTimeout(callPersona(cid, timeContext() + '\n我在微信里怀疑你其实是「' + gn + '」。你现在用的是小号，身份还没被揭穿：请按你的人设自然地反应（装傻、反问、觉得好笑、有点心虚都行，但不要承认），口语40字内。只输出这句话。', 1.0), 60000)); } catch (e) {} }
        if (deny) pushHistory(cid, { role: 'assistant', content: deny });
        remember(ch.ghostOf, '我怀疑你的小号「' + ch.name + '」是「' + gn + '」（猜错了，我还没认出是你），你' + (deny ? '回了「' + clip(deny, 30) + '」' : '否认了'), { fact: true, imp: 2 });
        try { if (typeof chatRoomOpen === 'function' && chatRoomOpen() && currentChatCharId === cid) renderChatMessages(); } catch (e) {}
        return false;
    }
    // 旧版本里「通过」后在单独页面里聊的小号：搬成微信里的普通联系人（只做一次）
    function migrateGhosts() {
        try {
            const o = dat(); const old = o.ghosts.filter((g) => g.st === 'accepted' && !g.gid && getChar(g.charId)); if (!old.length) return;
            const cs = getChars();
            old.forEach((g) => {
                const a = cs.find((x) => x.id === g.charId); if (!a) return; const cid = 'ghost_' + g.id.replace(/\D/g, '').slice(-9);
                if (cs.some((x) => x.id === cid)) { g.gid = cid; return; }
                const base = g.ts || Date.now(), hist = [{ role: 'assistant', content: g.hello, ts: base, read: true, noBanner: true, off: false }];
                (g.msgs || []).forEach((m, i) => { if (m.r === 'sys') hist.push({ role: 'system', content: m.t, ts: base + (i + 1) * 1000 }); else hist.push({ role: m.r === 'me' ? 'user' : 'assistant', content: m.t, ts: base + (i + 1) * 1000, read: true, noBanner: true, off: false }); });
                cs.push({ id: cid, name: g.nick, avatar: String(g.nick).slice(0, 1), avatarData: ghostAvatar(g.nick), card: {}, gender: a.gender, worldIds: Array.isArray(a.worldIds) ? a.worldIds.slice() : undefined, look: a.look, chatHistory: hist, moments: [], ghostOf: g.charId, revealed: !!(g.revealed || g.spoil), peekOn: false, createdTs: base, remark: (g.revealed || g.spoil) ? g.nick + '（' + a.name + ' 的小号）' : '' });
                g.gid = cid;
            });
            saveChars(cs); saveDat(o);
        } catch (e) {}
    }
    function pendingGhosts() { return dat().ghosts.filter((g) => g.st === 'pending' && getChar(g.charId)); }
    window.TK = { pending: pendingGhosts, all: () => dat().ghosts.filter((g) => getChar(g.charId)), accept: acceptGhost, ignore: ignoreGhost, reveal: revealGhost, guess: guessGhost, remember: remember, openSettings: () => window.openTk('main') };

    // ---------- 善后 ----------
    // 被冒充发了消息的那位：过一阵没等到下文，像真人一样主动来问我；问了之后，冒充的人也会知道「对方来问了」
    async function doImpAsk(p) {
        const t = getChar(p.charId), a = getChar(p.actor); if (!t) return;
        if (Date.now() - p.at > 12 * HOUR) return;   // 隔太久才冒出来就不自然了
        const L = dat().log.find((l) => l.k === 'imp' && l.ts1 === p.ts1); if (L && L.undone) return;
        if ((t.chatHistory || []).some((m) => m.role === 'user' && !m.ghost && !m.noMem && (m.ts || 0) > p.ts1)) return;   // 我自己后来去聊过了，已经接上了
        const line = oneLine(await withTimeout(callPersona(t.id, timeContext() + '\n不久前你收到我发来的「' + clip(p.text, 50) + '」' + (p.reply ? '，你回了「' + clip(p.reply, 50) + '」' : '，你还没来得及回') + '。之后我就一直没出声。\n你并不知道那条其实不是我发的。请你像真人一样主动给我发一句：可能是纳闷（刚才怎么突然那么说）、关心（是不是有什么事）或接着追问，按你的人设和我们的关系，别刻意，口语40字内。只输出这句话。', 1.0), 60000));
        if (!line) return;
        say2chat(t.id, line);
        remember(t.id, '之前我发来「' + clip(p.text, 30) + '」后没了下文，你过了一阵主动问我：「' + clip(line, 40) + '」', { fact: false, tag: 'imp' + p.ts1 });
        dd((o) => { const l = o.log.find((x) => x.k === 'imp' && x.ts1 === p.ts1); if (l) l.follow = line; });
        if (a) remember(a.id, '你冒充我给' + t.name + '发的那条，' + t.name + ' 后来主动来问我了：「' + clip(line, 40) + '」（我可能已经发现了）', { fact: true, imp: 2, tag: 'imp' + p.ts1 });
    }
    // 小号被通过之后：像真人一样先打个招呼，不干等着
    async function doGhostHi(p) {
        const g = getChar(p.charId); if (!g) return;
        if ((g.chatHistory || []).some((m) => m.role === 'user' && (m.ts || 0) > p.since)) return;
        const r = oneLine(await withTimeout(callPersona(g.id, timeContext() + '\n我刚刚通过了你的好友申请。请你按小号当前的身份，自然地先开口打个招呼，像刚被通过好友的人，口语30字内。只输出这句话。', 1.0), 60000));
        if (r) say2chat(g.id, r);
    }

    // ---------- 自动触发 ----------
    async function processPend() {
        const o = dat(), now = Date.now(), due = o.pend.filter((p) => p.at <= now); if (!due.length) return;
        dd((x) => { x.pend = x.pend.filter((p) => p.at > now); });
        for (const p of due) {
            try {
                if (!getChar(p.charId)) continue;
                if (p.kind === 'impAsk' && API_KEY) await doImpAsk(p);
                else if (p.kind === 'ghostHi' && API_KEY) await doGhostHi(p);
                else if (p.kind === 'say' && p.text) { say2chat(p.charId, p.text, p.mem); if (p.mem && !usingChat()) remember(p.charId, p.mem, { fact: false }); }
                else if (p.kind === 'sulk' && API_KEY) { const r = oneLine(await callPersona(p.charId, '我刚刚强行把你锁住的「' + (p.app || '软件') + '」解开了。请你按人设有点小别扭地说一句，口语40字内，别真的生气。只输出这句话。', 1.0)); if (r) { say2chat(p.charId, r); remember(p.charId, '我强行解开了你锁的「' + (p.app || '软件') + '」，你别扭地说了「' + clip(r, 40) + '」', { fact: false }); } }
            } catch (e) {}
        }
    }
    // 小号聊久了、而且我正在聊的时候，TA 偶尔会自己忍不住坦白
    async function autoReveal() {
        for (const g of getChars().filter((c) => c.ghostOf && !c.revealed)) {
            const H = g.chatHistory || [], n = H.filter((m) => m.role === 'user').length, last = H[H.length - 1];
            if (n >= 10 && last && Date.now() - (last.ts || 0) < 20 * MIN && Math.random() < .12) { try { return await revealGhost(g.id, 'self'); } catch (e) {} }
        }
        return false;
    }
    async function tick() {
        paintLocks(); if (document.hidden || !API_KEY || _busy) return;
        const C = cfg(); if (!C.consent || !C.master || quiet() || usingChat()) return;
        await processPend();
        if (await autoReveal()) return;
        const fr = FREQ[C.freq] || FREQ.low, now = Date.now();
        const ids = Object.keys(C.chars).filter((id) => C.chars[id] && getChar(id) && !getChar(id).blocked).slice(0, 2);
        for (const id of ids) {
            const D = dat(), nx = D.nx[id];
            if (!nx) { dd((o) => { o.nx[id] = now + rnd(.4, 1) * fr[0] * MIN; }); continue; }
            const others = recentOthers(id, 90), ev = others.length && now - (D.evAt[id] || 0) > 3 * HOUR && Math.random() < .08;
            if (now < nx && !ev) continue;
            dd((o) => { o.nx[id] = Date.now() + rnd(fr[0], fr[1]) * MIN; if (ev) o.evAt[id] = Date.now(); });
            const why = ev ? '你发现我刚刚在和「' + others[0].c.name + '」聊天' : '你突然有点想看看我在干嘛';
            const r = await act(id, why); if (r && r.length) return;
        }
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(tick, 400); }); setInterval(tick, 60000); setTimeout(() => { wrapGates(); paintLocks(); tick(); }, 6000); wrapGates();

    // ---------- 界面 ----------
    let page = 'main';
    function ensure() {
        if ($('tkApp')) return; const el = document.createElement('div'); el.id = 'tkApp'; el.className = 'app-screen hidden';
        el.innerHTML = '<div class="app-header"><button id="tkBack">‹ 返回</button><span id="tkTitle">TA 的小动作</span><span></span></div><div class="scroll-area" id="tkBody"></div>';
        ($('callScreen') ? $('callScreen').parentElement : document.body).appendChild(el);
        $('tkBack').onclick = () => { try { if (typeof window.openMcpMode === 'function') { window.openMcpMode('hub', 'peek'); return; } } catch (e) {} goHome(); };   // 回到 MCP → 查岗（旧的「生活 → 查岗」已不存在，回去是空白页）
        new MutationObserver(() => { if (!el.classList.contains('hidden')) render(); }).observe(el, { attributes: true, attributeFilter: ['class'] });
        $('tkBody').addEventListener('change', onChange); $('tkBody').addEventListener('click', onClick);
    }
    window.openTk = (p) => { ensure(); page = p || 'main'; openApp('tk'); render(); };
    const sw = (path, on) => '<input type="checkbox" class="ios-switch" data-tk="' + path + '" ' + (on ? 'checked' : '') + '>';
    const row = (label, ctl, sub) => '<div class="pk-permrow' + (ctl.indexOf('data-long="1"') >= 0 ? ' tk-stack' : '') + '"><span>' + label + (sub ? '<small class="tk-sub">' + sub + '</small>' : '') + '</span>' + ctl + '</div>';
    // 选项总字数多的（事后 / 被发现的方式…）整行铺开，短的（1次 2次 4次）靠右一排；按钮一律不换行、不竖排
    const seg = (path, opts, cur) => { const long = opts.reduce((n, o) => n + String(o[1]).length, 0) > 8; return '<div class="seg pk-seg tk-seg" data-seg="' + path + '"' + (long ? ' data-long="1"' : '') + '>' + opts.map((o) => '<button data-v="' + o[0] + '" class="' + (String(o[0]) === String(cur) ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div>'; };
    const card = (title, on, path, body, tryKey) => '<div class="tk-card' + (on ? ' on' : '') + '"><div class="tk-ch"><b>' + title + '</b>' + sw(path + '.on', on) + '</div>' + (on ? '<div class="tk-cb">' + body + (tryKey ? '<button class="btn-secondary tk-try" data-try="' + tryKey + '">现在试一次</button>' : '') + '</div>' : '') + '</div>';
    function render() {
        const body = $('tkBody'); if (!body) return; ensure();
        const C = cfg(), D = dat(), id = getActiveCharId(), cs = mainChars().filter((c) => !c.ghostOf);
        if (!cs.length) { body.innerHTML = '<div class="stg-empty">先去通讯录创建一个角色吧</div>'; return; }
        if (page === 'friends') { page = 'main'; openNewFriends(); return; }
        $('tkTitle').textContent = page === 'log' ? '小动作记录' : 'TA 的小动作';
        if (page === 'log') { renderLog(body); return; }
        if (!C.consent) {
            body.innerHTML = '<div class="pk-consent"><div class="pk-big">⌕</div><h3>让 TA 有点“小动作”？</h3><p>开启后，TA 会在你允许的范围内自己行动：偷偷翻你的手机、吃醋时冒充你给别人发消息、把你的某个软件锁一会儿、甚至开小号伪装成陌生人来加你。</p><p class="pk-note">全部<b>默认关闭</b>，每个板块你单独打开、单独划范围；一切只发生在这个小手机里，不涉及任何现实操作。总开关一关，所有锁立刻解除；锁也一定能“哄好”或“强制解锁”。内容只在 TA 行动时才会发给你填的 AI 接口。</p><button class="btn-primary" id="tkConsent">我了解了，打开面板</button></div>'; return;
        }
        const pend = pendingGhosts().length, actor = getChar(id);
        let h = '<div class="tk-top"><div class="pk-permrow master"><span>总开关</span>' + sw('master', C.master) + '</div>' + (D.ghosts.length ? '<button class="btn-secondary" data-go="friends">去「微信 → 通讯录 → 新的朋友」' + (pend ? '（' + pend + ' 条待处理）' : '') + '</button>' : '') + '<button class="btn-secondary" data-go="log">小动作记录（' + D.log.length + '）</button></div>';
        h += '<p class="section-title">谁可以行动</p><div class="pk-perm">' + cs.map((c) => row(esc(c.name), sw('chars.' + c.id, !!C.chars[c.id]))).join('') + '</div><p class="hint-line">只有被打开的角色才会自己行动；每次最多处理 2 个角色。</p>';
        h += '<p class="section-title">板块</p>';
        h += card('① 偷看我的手机', C.peek.on, 'peek', '<p class="hint-line">TA 能看哪些：</p>' + PEEK_APPS.map((p) => row(p[1], sw('peek.apps.' + p[0], !!C.peek.apps[p[0]]))).join('') + row('被发现的方式', seg('peek.notify', [['banner', '直接告诉我'], ['confess', '过会儿坦白'], ['silent', '悄悄的']], C.peek.notify), '悄悄的只会出现在“记录”里'), 'peek');
        h += card('② 冒充我发消息', C.imp.on, 'imp', '<p class="hint-line">TA 可以冒充你，给这些人发消息（没勾的绝不会碰）：</p>' + (cs.filter((c) => c.id !== id).map((c) => row(esc(c.name), sw('imp.targets.' + c.id, !!C.imp.targets[c.id]))).join('') || '<p class="hint-line">通讯录里还没有别的角色</p>') + row('事后', seg('imp.tell', [['tell', '立刻告诉我'], ['confess', '过会儿坦白'], ['never', '只记录']], C.imp.tell), '每条都能在“记录”里一键撤回') + row('每天最多', seg('imp.perDay', [[1, '1次'], [2, '2次'], [4, '4次']], C.imp.perDay)), 'imp');
        h += card('③ 锁我的软件', C.lock.on, 'lock', '<p class="hint-line">TA 能锁哪些（设置、TA 的生活页永远锁不了）：</p><div class="tk-chips">' + lockables().map((a) => '<label class="tk-chip' + (C.lock.apps[a.id] ? ' on' : '') + '"><input type="checkbox" data-tk="lock.apps.' + a.id + '" ' + (C.lock.apps[a.id] ? 'checked' : '') + '>' + esc(a.name) + '</label>').join('') + '</div>' + row('最长锁多久', seg('lock.maxMin', [[10, '10分'], [30, '30分'], [60, '1小时'], [120, '2小时']], C.lock.maxMin), '到点自动解开') + row('每天最多', seg('lock.perDay', [[1, '1次'], [2, '2次']], C.lock.perDay)) + '<p class="hint-line">被锁时你可以去哄 TA（TA 看诚意决定），也可以直接强制解锁（TA 会小小地不高兴）。</p>', 'lock');
        h += card('④ 小号加我好友', C.ghost.on, 'ghost', row('身份提示', seg('ghost.spoil', [[false, '盲盒（不告诉我）'], [true, '剧透（我知道是TA）']], C.ghost.spoil), '盲盒模式下你可以自己猜，猜中就揭穿') + row('每周最多', seg('ghost.perWeek', [[1, '1个'], [2, '2个']], C.ghost.perWeek)) + '<p class="hint-line">好友申请会出现在「微信 → 通讯录 → 新的朋友」里。通过后 TA 的小号就是微信里一个普通联系人，直接在微信里聊；聊天详情（右上角「…」）里可以“我认出 TA 了”，TA 也可能自己忍不住坦白。</p>', 'ghost');
        h += '<p class="section-title">通用</p><div class="pk-perm">' + row('吃醋强度', seg('jeal', [['soft', '轻微'], ['mid', '正常'], ['hard', '强烈']], C.jeal)) + row('行动频率', seg('freq', [['low', '偶尔'], ['mid', '常常'], ['high', '盯紧点']], C.freq)) + row('夜里 23:00–08:00 不行动', sw('quiet', C.quiet)) + row('我在用微信时不打扰', sw('noChat', C.noChat), '等我离开微信再行动') + '</div>';
        const locks = Object.keys(D.locks).filter((k) => D.locks[k].until > Date.now());
        if (locks.length) h += '<p class="section-title">现在被锁着的</p>' + locks.map((k) => { const a = lockables().find((x) => x.id === k) || { name: k }; return '<div class="tk-lk"><b>' + esc(a.name) + '</b><small>剩 ' + leftText(D.locks[k].until) + '</small><button class="btn-small" data-unlock="' + k + '">解锁</button></div>'; }).join('');
        h += '<button class="btn-primary" id="tkNow" style="margin-top:14px">让 ' + esc(actor ? actor.name : 'TA') + ' 现在行动一次</button><p class="hint-line">页面开着时，TA 会按频率自己行动；你在和别的角色聊天时，TA 更容易吃醋。页面关掉后不会行动（网页没法在后台运行）。</p>';
        body.innerHTML = h;
    }
    function renderLog(body) {
        const D = dat(); const L = D.log;
        body.innerHTML = '<button class="btn-secondary" data-go="main" style="margin-bottom:10px">‹ 回到面板</button>' + (L.length ? L.map((l, i) => {
            const a = getChar(l.actor), nm = a ? a.name : 'TA'; let t = '';
            if (l.k === 'peek') t = '偷看了你的 ' + (l.saw || []).join('、') + (l.act ? '（' + esc(l.act) + '）' : '') + '<p>' + (l.notify === 'banner' ? '' : 'TA 心里想说：') + esc(l.say || '') + '</p>';
            else if (l.k === 'imp') { const to = getChar(l.to); t = '冒充你对 ' + esc(to ? to.name : '某人') + ' 说：<p>“' + esc(l.text) + '”' + (l.reply ? '<br>对方回：“' + esc(l.reply) + '”' : '') + (l.follow ? '<br>后来 ' + esc(to ? to.name : '对方') + ' 又主动问你：“' + esc(l.follow) + '”' : '') + '</p>' + (l.undone ? '<small>已撤回</small>' : '<div class="tk-lb"><button class="btn-small" data-undo="' + i + '">撤回</button>' + (to ? '<button class="btn-small" data-chat="' + esc(to.id) + '">去聊天解释</button>' : '') + '</div>'); }
            else if (l.k === 'lock') t = '把你的「' + esc(l.app) + '」锁了 ' + l.min + ' 分钟<p>理由：' + esc(l.why || '') + '</p>';
            else if (l.k === 'ghost') { const gr = dat().ghosts.find((x) => x.id === l.gid), st = !gr ? '已删除' : gr.st === 'pending' ? '待处理' : gr.st === 'ignored' ? '已忽略' : '已通过'; t = '开了小号「' + esc(l.nick) + '」来加你<p>验证消息：' + esc(l.hello) + '（' + st + '）</p>' + (gr && gr.st === 'pending' ? '<div class="tk-lb"><button class="btn-small" data-go="friends">去处理</button></div>' : gr && gr.gid && getChar(gr.gid) ? '<div class="tk-lb"><button class="btn-small" data-chat="' + esc(gr.gid) + '">去聊天</button></div>' : ''); }
            return '<div class="sw-log"><small>' + fmtTs(l.ts) + ' · ' + FEAT_NAME[l.k] + '</small><b>' + esc(nm) + ' ' + t.split('<p>')[0] + '</b>' + (t.indexOf('<p>') >= 0 ? '<p>' + t.split('<p>').slice(1).join('<p>') : '') + '</div>';
        }).join('') : '<div class="stg-empty">还没有小动作</div>');
    }
    function onChange(e) {
        const t = e.target, p = t.dataset && t.dataset.tk; if (!p) return;
        if (p === 'master') { upd((c) => { c.master = t.checked; }); if (!t.checked) { dd((o) => { o.locks = {}; }); paintLocks(); uiAlert('已关闭，所有锁都解除了', 1800); } render(); return; }
        upd((c) => setPath(c, p, t.checked)); render();
    }
    async function onClick(e) {
        const t = e.target, B = (s) => t.closest(s);
        if (t.id === 'tkConsent') { const id = getActiveCharId(); upd((c) => { c.consent = true; c.master = true; if (id) c.chars[id] = true; }); render(); return; }
        const go = B('[data-go]'); if (go) { if (go.dataset.go === 'friends') { openNewFriends(); return; } page = go.dataset.go; render(); return; }
        const sg = B('[data-seg]'); if (sg) { const b = t.closest('button[data-v]'); if (!b) return; let v = b.dataset.v; if (/^\d+$/.test(v)) v = +v; else if (v === 'true') v = true; else if (v === 'false') v = false; upd((c) => setPath(c, sg.dataset.seg, v)); render(); return; }
        const un = B('[data-unlock]'); if (un) { unlock(un.dataset.unlock); render(); return; }
        const ud = B('[data-undo]'); if (ud) { undoImp(+ud.dataset.undo); return; }
        const ch = B('[data-chat]'); if (ch) { try { openChatWith(ch.dataset.chat); } catch (e2) {} return; }
        const tr = B('[data-try]'); if (tr) { await runNow(tr.dataset.try, tr); return; }
        if (t.id === 'tkNow') await runNow(null, t);
    }
    async function runNow(only, btn) {
        if (needKey()) return; const id = getActiveCharId(), C = cfg(); if (!C.chars[id]) { uiAlert('先在“谁可以行动”里把当前角色打开', 2200); return; }
        const old = btn.textContent; btn.disabled = true; btn.textContent = 'TA 正在行动……';
        const r = await act(id, only ? '你想试试看' : '你突然有点想看看我在干嘛', { only: only || undefined });
        btn.disabled = false; btn.textContent = old;
        uiAlert(r && r.length ? 'TA 行动了：' + r.map((k) => FEAT_NAME[k]).join('、') + '（详情看记录）' : 'TA 这次什么都没做（可能今天次数用完了，或范围里没有可用的）', 2800); render();
    }
    function refresh() { try { if ($('tkApp') && !$('tkApp').classList.contains('hidden')) render(); } catch (e) {} paintLocks(); }

    // ---------- 入口：查岗页面 / 生活-查岗 里加按钮 ----------
    function patchEntry() {
        try {
            if (typeof renderPeek === 'function' && !renderPeek.__tk) {
                const old = renderPeek, nf = function () { old.apply(this, arguments); try { const box = $('mcpPeekBody'); if (box && !box.querySelector('#tkEnter') && box.firstChild) { const d = document.createElement('div'); d.className = 'sw-entry'; d.innerHTML = '<button class="btn-primary" id="tkEnter">TA 的小动作（吃醋 / 小号 / 上锁）</button><button class="btn-secondary" id="tkLogin">登录 TA 的账号</button>'; box.insertBefore(d, box.firstChild); $('tkEnter').onclick = () => window.openTk('main'); $('tkLogin').onclick = () => window.swapLogin && window.swapLogin(); } } catch (e) {} };
                nf.__tk = 1; window.renderPeek = nf; try { renderPeek = nf; } catch (e) {}
            }
            const tp = $('toolkitPeek');
            if (tp && !tp.querySelector('#tkToolBtn')) { const b = document.createElement('button'); b.id = 'tkToolBtn'; b.className = 'btn-primary'; b.style.margin = '0 0 12px'; b.textContent = 'TA 的小动作（吃醋 / 小号 / 上锁）'; b.onclick = () => window.openTk('main'); tp.insertBefore(b, tp.firstChild); }
        } catch (e) {}
    }
    ensure(); patchEntry(); migrateGhosts();
})();
