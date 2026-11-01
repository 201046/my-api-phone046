/* takeover.js —— 「TA 的小动作」
 * 四个板块，全部默认关闭，由你逐项开启：
 *   ① 偷看我的手机（聊天 / 相册 / 订单 / 足迹，你决定哪些能看；被发现的方式也由你选）
 *   ② 冒充我发消息（只能对你勾选的通讯录角色；可事后撤回）
 *   ③ 锁我的软件（只能锁你勾选的软件；限时、自动解开；随时可哄好或强制解锁）
 *   ④ 小号加我好友（伪装成陌生人；可选剧透 / 盲盒；随时可以揭穿或删除）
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
        consent: false, master: false, freq: 'low', jeal: 'mid', quiet: true, chars: {},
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
                if (!API_KEY) { unlock(L.app); uiAlert('已解锁', 1400); go(); return; }
                $('tkCoax').disabled = true; $('tkCoax').textContent = nm + ' 在想……';
                let r = null; try { r = parseJSONLoose(await callPersona(L.by, timeContext() + '\n你刚刚把我的「' + app.name + '」锁住了（理由：' + (L.why || '吃醋') + '）。我来哄你，说：「' + String(t).slice(0, 80) + '」。请按你的人设决定要不要消气解锁：诚意够就解，不够可以再傲娇一下，但别太难哄。只输出JSON：{"accept":true或false,"say":"你回我的话，口语，40字内"}', 1.0)); } catch (e) {}
                const ok = !r || r.accept !== false, say = (r && r.say) ? oneLine(r.say) : (ok ? '好啦，这次放过你。' : '再哄哄我。');
                if (ok) { unlock(L.app); try { bumpMood(L.by, 1); addIntimacy(L.by, 1); } catch (e) {} uiAlert(nm + '：' + say, 2800); go(); } else { $('tkCoax').disabled = false; $('tkCoax').textContent = '再哄一次'; uiAlert(nm + '：' + say, 3200); }
            };
            $('tkForce').onclick = async () => {
                if (!(await uiConfirm('强制解锁的话，' + nm + ' 会有点不高兴哦。确定吗？', { ok: '强制解锁' }))) return;
                unlock(L.app); try { bumpMood(L.by, -2); } catch (e) {}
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
    function say2chat(charId, text) { try { pushHistory(charId, { role: 'assistant', content: text }); const c = getChar(charId); if (c) showBanner(c, text); } catch (e) {} }
    function pseudoBanner(title, text, fn) {
        const ph = document.querySelector('.phone'); if (!ph) return;
        let b = $('tkBanner'); if (!b) { b = document.createElement('div'); b.id = 'tkBanner'; b.className = 'phone-banner'; ph.appendChild(b); }
        b.innerHTML = '<span class="avatar-small tk-av">+</span><div class="pb-text"><b>' + esc(title) + '</b><span>' + esc(text) + '</span></div>';
        b.onclick = () => { b.classList.remove('show'); if (fn) fn(); };
        b.classList.add('show'); clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), 6000);
    }

    // ---------- 素材 ----------
    function recentOthers(actorId, withinMin) {
        const now = Date.now();
        return getChars().filter((c) => c.id !== actorId && !c.blocked).map((c) => { const lu = (c.chatHistory || []).slice().reverse().find((m) => m.role === 'user'); return { c, lu }; }).filter((o) => o.lu && !o.lu.ghost && now - (o.lu.ts || 0) < withinMin * MIN);
    }
    function mine(actorId, apps) {
        const a = getChar(actorId); if (!a) return { saw: [], text: '' }; const L = lifeOf(a), saw = [], parts = [];
        if (apps.chat) { const cs = getChars().filter((x) => x.id !== actorId); if (cs.length) { saw.push('微信聊天'); parts.push('【微信】\n' + cs.map((x) => x.name + '：' + ((x.chatHistory || []).slice(-3).map((m) => (m.role === 'user' ? '我' : x.name) + '说“' + String(m.content || '').slice(0, 40) + '”').join('；') || '暂无聊天')).join('\n')); } }
        if (apps.album) { const p = (L.photos || []).slice(-4).map((x) => x.scene || x.caption).filter(Boolean); if (p.length) { saw.push('相册'); parts.push('【相册】' + p.join('、')); } }
        if (apps.order) { const p = (L.orders || []).slice(-4).map((x) => x.item).filter(Boolean); if (p.length) { saw.push('订单'); parts.push('【订单】' + p.join('、')); } }
        if (apps.map) { const p = (L.places || []).slice(-4).map((x) => x.name).filter(Boolean); if (p.length) { saw.push('足迹'); parts.push('【足迹】' + p.join('、')); } }
        return { saw, text: parts.join('\n') };
    }
    function targetsOf(actorId) { const C = cfg(); return getChars().filter((c) => c.id !== actorId && !c.blocked && C.imp.targets[c.id]); }

    // ---------- 可用的动作 ----------
    function feats(actorId) {
        const C = cfg(), out = [];
        if (C.peek.on && PEEK_APPS.some((p) => C.peek.apps[p[0]]) && countSince('peek', DAY) < 3) out.push('peek');
        if (C.imp.on && targetsOf(actorId).length && countSince('imp', DAY) < C.imp.perDay) out.push('imp');
        if (C.lock.on && lockables().some((a) => C.lock.apps[a.id]) && countSince('lock', DAY) < C.lock.perDay) out.push('lock');
        if (C.ghost.on && dat().ghosts.filter((g) => g.st === 'pending').length < 2 && dat().ghosts.filter((g) => Date.now() - g.ts < 7 * DAY).length < C.ghost.perWeek) out.push('ghost');
        return out;
    }
    function planPrompt(a, reason, avail, forced) {
        const C = cfg(), L = [];
        if (avail.indexOf('peek') >= 0) L.push('peek：偷偷翻我的手机（只能看：' + PEEK_APPS.filter((p) => C.peek.apps[p[0]]).map((p) => p[1]).join('、') + '）');
        if (avail.indexOf('imp') >= 0) L.push('imp：假装是我，给我通讯录里的某个人发一条消息。to 只能从这些里选：' + targetsOf(a.id).map((t) => t.id + '=' + t.name).join('、') + '；text 要像我平时的口吻，30字内');
        if (avail.indexOf('lock') >= 0) L.push('lock：把我的某个软件锁住一会儿（吃醋时的小惩罚）。app 只能选：' + lockables().filter((x) => C.lock.apps[x.id]).map((x) => x.id + '=' + x.name).join('、') + '；min 不超过 ' + C.lock.maxMin);
        if (avail.indexOf('ghost') >= 0) L.push('ghost：偷偷开个微信小号，伪装成陌生人来加我好友。nick 是小号昵称，text 是好友验证消息（20字内，不能出现你的真名）');
        return '【小手机里的互动玩法】这是我主动开启的、只发生在这个小手机里的恋爱互动小游戏，不涉及任何现实操作，我随时能关掉。\n现在是 ' + timeContext() + '。触发原因：' + reason + '。\n' + (forced ? '这一次你决定去做下面这件事：' : '你可以从下面选 0~2 件想做的事（也可以什么都不做，do 填 []）：') + '\n- ' + L.join('\n- ') + '\n吃醋强度：' + JEAL[C.jeal] + '。要求：保持你的人设，是恋人之间撒娇、小任性式的占有欲；不要恶意、不要辱骂威胁、不要真的伤害我。\n只输出JSON：{"inner":"你的内心OS，15字内","do":[{"t":"peek或imp或lock或ghost","to":"角色id(仅imp)","text":"代发内容/验证消息(imp、ghost用)","app":"软件id(仅lock)","min":分钟数(仅lock),"nick":"小号昵称(仅ghost)","why":"理由15字内","after":"事后你对我说的话，口语50字内，按你的性格(坦白/嘴硬/撒娇都行)"}]}';
    }
    async function act(actorId, reason, o) {
        o = o || {}; if (_busy) return null; if (!API_KEY) return null; _busy = true;
        try {
            const a = getChar(actorId); if (!a) return null;
            const avail = feats(actorId).filter((k) => !o.only || o.only === k); if (!avail.length) return null;
            const r = parseJSONLoose(await callPersona(actorId, planPrompt(a, reason, avail, !!o.only), 1.0)); if (!r) return null;
            const todo = (Array.isArray(r.do) ? r.do : []).filter((x) => x && avail.indexOf(x.t) >= 0).slice(0, 2), done = [];
            if (o.only && !todo.length) todo.push({ t: o.only });
            for (const d of todo) { try { if (await exec(actorId, d, reason, 0)) done.push(d.t); } catch (e) {} }
            return done;
        } catch (e) { return null; } finally { _busy = false; refresh(); }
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
        const r = parseJSONLoose(await callPersona(actorId, timeContext() + '\n你刚刚偷偷翻了我的手机（真实内容）：\n' + m.text.slice(0, 900) + '\n触发原因：' + reason + '\n吃醋强度：' + JEAL[C.jeal] + '\n请以角色口吻反应。只输出JSON：{"say":"你立刻想对我说的话，口语50字内","after":"如果过一会儿才坦白你偷看了，你会怎么说，口语50字内，要提到你翻了我手机","act":"翻手机时的小动作或内心OS，12字内"' + (follow.length ? ',"do":[可选的后续动作，格式同前：' + follow.map((k) => '{"t":"' + k + '",…}').join('、') + '，不想做就填[]]' : '') + '}', 1.0));
        if (!r || !String(r.say || '').trim()) return false;
        const say = oneLine(r.say), after = oneLine(r.after || r.say);
        addLog({ k: 'peek', actor: actorId, saw: m.saw, say: say, act: String(r.act || ''), notify: C.peek.notify });
        if (C.peek.notify === 'banner') { try { pushHistory(actorId, { role: 'assistant', content: say }); peekBanner(a, m.saw, say, actorId); } catch (e) {} }
        else if (C.peek.notify === 'confess') dd((o) => { o.pend.push({ at: Date.now() + rnd(20, 90) * MIN, charId: actorId, kind: 'say', text: after }); });
        if (Array.isArray(r.do)) { for (const x of r.do.slice(0, 1)) { if (x && follow.indexOf(x.t) >= 0) { try { await exec(actorId, x, reason, depth + 1); } catch (e) {} } } }
        return true;
    }

    // ---------- ② 冒充 ----------
    async function doImp(actorId, d) {
        const C = cfg(), a = getChar(actorId); if (!C.imp.on || !a) return false;
        let t = getChar(d.to); if (!t || t.id === actorId || t.blocked || !C.imp.targets[t.id]) { const ts = targetsOf(actorId); if (!ts.length) return false; t = pick(ts); }
        let text = oneLine(String(d.text || '')).slice(0, 60); if (!text) return false;
        const ts1 = Date.now(); pushHistory(t.id, { role: 'user', content: text, ts: ts1, ghost: actorId });
        const hist = getHistory(t.id).slice(-9, -1).map((m) => (m.role === 'user' ? '我' : t.name) + '：' + String(m.content || '').slice(0, 60)).join('\n');
        let reply = ''; try { reply = oneLine(await callPersona(t.id, timeContext() + '\n最近的聊天：\n' + (hist || '（还没聊过）') + '\n我刚给你发来：「' + text + '」\n请你像平时一样回复我，口语，1~2句。只输出回复。', 1.0)); } catch (e) {}
        let ts2 = 0; if (reply) { ts2 = Date.now(); pushHistory(t.id, { role: 'assistant', content: reply, ts: ts2 }); }
        addLog({ k: 'imp', actor: actorId, to: t.id, text: text, reply: reply, ts1: ts1, ts2: ts2, why: String(d.why || '') });
        const after = oneLine(d.after || '');
        if (C.imp.tell === 'tell') { if (after) say2chat(actorId, after); else if (reply) showBanner(t, reply); }
        else if (C.imp.tell === 'confess' && after) dd((o) => { o.pend.push({ at: Date.now() + rnd(20, 90) * MIN, charId: actorId, kind: 'say', text: after }); });
        return true;
    }
    function undoImp(i) {
        const l = dat().log[i]; if (!l || l.k !== 'imp' || l.undone) return;
        const chars = getChars(), t = chars.find((c) => c.id === l.to);
        if (t) { t.chatHistory = (t.chatHistory || []).filter((m) => !((m.ghost === l.actor && m.ts === l.ts1) || (l.ts2 && m.role === 'assistant' && m.ts === l.ts2))); saveChars(chars); }
        dd((o) => { if (o.log[i]) o.log[i].undone = true; }); try { renderChatList(); } catch (e) {} uiAlert('已撤回，聊天记录里不会再有这条了', 2000); render();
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
        const after = oneLine(d.after || ('哼，「' + app.name + '」先别用了。')); say2chat(actorId, after);
        return true;
    }

    // ---------- ④ 小号 ----------
    async function doGhost(actorId, d) {
        const C = cfg(), a = getChar(actorId); if (!C.ghost.on || !a) return false;
        const nick = String(d.nick || '').trim().slice(0, 10) || pick(['晚风', '路过的人', '阿远', '小满', '云朵']), hello = oneLine(d.text || '你好，可以认识一下吗？').slice(0, 40);
        dd((o) => { o.ghosts.unshift({ id: 'gh_' + Date.now(), charId: actorId, nick: nick, hello: hello, st: 'pending', ts: Date.now(), msgs: [], spoil: !!C.ghost.spoil, revealed: false }); });
        addLog({ k: 'ghost', actor: actorId, nick: nick, hello: hello });
        pseudoBanner('新的朋友', nick + '：' + hello, () => window.openTk('friends')); return true;
    }
    function ghostById(id) { return dat().ghosts.find((g) => g.id === id); }
    function ghostSave(id, fn) { dd((o) => { const g = o.ghosts.find((x) => x.id === id); if (g) fn(g); }); }
    function ghostChat(id) {
        let g = ghostById(id); if (!g) return; const a = getChar(g.charId); if (!a) return;
        const title = g.nick + (g.spoil || g.revealed ? '（' + a.name + ' 的小号）' : '');
        stageOpen(title, (b) => {
            b.innerHTML = '<div class="tk-gh"><div class="tk-msgs" id="tkGm"></div><div class="tk-in"><input id="tkGi" class="input-text" placeholder="说点什么…"><button class="btn-small" id="tkGs">发送</button></div><div class="stg-btns"><button class="ghost" id="tkGsus">' + (g.revealed ? '已揭穿' : '我怀疑对方是…') + '</button><button class="ghost" id="tkGdel">删除好友</button></div></div>';
            const paint = () => { g = ghostById(id) || g; const box = $('tkGm'); if (!box) return; box.innerHTML = g.msgs.map((m) => m.r === 'sys' ? '<div class="tk-sys">' + esc(m.t) + '</div>' : '<div class="sw-b ' + (m.r === 'me' ? 'self' : '') + '">' + esc(m.t) + '</div>').join(''); box.scrollTop = box.scrollHeight; };
            paint(); let busy = false;
            const send = async () => {
                const inp = $('tkGi'), t = (inp.value || '').trim(); if (!t || busy) return; if (needKey()) return; inp.value = ''; busy = true;
                ghostSave(id, (x) => x.msgs.push({ r: 'me', t: t })); paint();
                try {
                    g = ghostById(id); const n = g.msgs.filter((m) => m.r === 'me').length;
                    const ms = [{ role: 'system', content: personaSystem(a) + '\n\n【小号伪装任务】你现在用微信小号「' + g.nick + '」伪装成陌生人和我聊天（我并不知道是你）。要求：1) 说话方式要刻意和你平时不同（换种语气、不用口头禅），但可以在无意的小细节里露出一点破绽；2) 不要主动承认身份，除非我明确认出你，或你实在忍不住、时机特别合适（我们已聊了 ' + n + ' 句）；3) 保持你对我的感情，想亲近我、试探我；4) 一切只发生在这个小手机的故事里。\n只输出JSON：{"say":"回复，口语1~2句","reveal":false}；reveal 为 true 表示这句话之后你主动揭开身份。' }, { role: 'user', content: '（我通过了你的好友申请）' }]
                        .concat(g.msgs.filter((m) => m.r !== 'sys').slice(-14).map((m) => ({ role: m.r === 'me' ? 'user' : 'assistant', content: m.t })));
                    const r = parseJSONLoose(await chatCompletion(ms, 1.0)); const say = r && r.say ? oneLine(r.say) : '';
                    if (say) { ghostSave(id, (x) => x.msgs.push({ r: 'them', t: say })); paint(); }
                    if (r && r.reveal === true && !g.revealed) await reveal(id, 'self', paint);
                } catch (e) { uiAlert('对方暂时没回，稍后再试', 1800); } finally { busy = false; }
            };
            $('tkGs').onclick = send; $('tkGi').onkeydown = (e) => { if (e.key === 'Enter') send(); };
            $('tkGsus').onclick = async () => {
                if (g.revealed) return; const cs = getChars().slice(0, 8);
                const v = await uiChoose('你觉得对方是谁？', cs.map((c) => ({ label: c.name, v: c.id })).concat([{ label: '算了', v: null }])); if (!v) return;
                if (v === g.charId) await reveal(id, 'caught', paint); else { ghostSave(id, (x) => x.msgs.push({ r: 'them', t: '哈哈，你认错人了吧？' })); paint(); }
            };
            $('tkGdel').onclick = async () => { if (!(await uiConfirm('删除这个好友？聊天记录也会一起删掉。', { ok: '删除' }))) return; dd((o) => { o.ghosts = o.ghosts.filter((x) => x.id !== id); }); stageClose(); render(); };
        }, () => render());
    }
    async function reveal(id, how, paint) {
        const g = ghostById(id), a = g && getChar(g.charId); if (!g || !a || g.revealed) return;
        let line = ''; if (API_KEY) { try { const r = parseJSONLoose(await callPersona(g.charId, timeContext() + '\n你用小号「' + g.nick + '」伪装成陌生人和我聊天，现在身份被揭开了（' + (how === 'caught' ? '我认出了你' : '你自己忍不住坦白了') + '）。请按你的人设说一句话，可以害羞、嘴硬、得意或撒娇，口语50字内。只输出JSON：{"say":"..."}', 1.0)); line = r && r.say ? oneLine(r.say) : ''; } catch (e) {} }
        if (!line) line = '……被你发现了。';
        ghostSave(id, (x) => { x.revealed = true; x.msgs.push({ r: 'sys', t: '「' + g.nick + '」其实是 ' + a.name }); x.msgs.push({ r: 'them', t: line }); });
        try { pushHistory(g.charId, { role: 'assistant', content: line }); bumpMood(g.charId, 1); addIntimacy(g.charId, 1); } catch (e) {}
        if (paint) paint();
    }

    // ---------- 自动触发 ----------
    async function processPend() {
        const o = dat(), now = Date.now(), due = o.pend.filter((p) => p.at <= now); if (!due.length) return;
        dd((x) => { x.pend = x.pend.filter((p) => p.at > now); });
        for (const p of due) {
            try {
                if (!getChar(p.charId)) continue;
                if (p.kind === 'say' && p.text) say2chat(p.charId, p.text);
                else if (p.kind === 'sulk' && API_KEY) { const r = oneLine(await callPersona(p.charId, '我刚刚强行把你锁住的「' + (p.app || '软件') + '」解开了。请你按人设有点小别扭地说一句，口语40字内，别真的生气。只输出这句话。', 1.0)); if (r) say2chat(p.charId, r); }
            } catch (e) {}
        }
    }
    async function tick() {
        paintLocks(); if (document.hidden || !API_KEY || _busy) return;
        const C = cfg(); if (!C.consent || !C.master || quiet()) return;
        await processPend();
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
    setInterval(tick, 60000); setTimeout(() => { wrapGates(); paintLocks(); tick(); }, 6000); wrapGates();

    // ---------- 界面 ----------
    let page = 'main';
    function ensure() {
        if ($('tkApp')) return; const el = document.createElement('div'); el.id = 'tkApp'; el.className = 'app-screen hidden';
        el.innerHTML = '<div class="app-header"><button id="tkBack">‹ 返回</button><span id="tkTitle">TA 的小动作</span><span></span></div><div class="scroll-area" id="tkBody"></div>';
        ($('callScreen') ? $('callScreen').parentElement : document.body).appendChild(el);
        $('tkBack').onclick = () => { try { if (typeof switchToolkitTab === 'function') { openApp('toolkit'); switchToolkitTab('peek'); return; } } catch (e) {} goHome(); };
        new MutationObserver(() => { if (!el.classList.contains('hidden')) render(); }).observe(el, { attributes: true, attributeFilter: ['class'] });
        $('tkBody').addEventListener('change', onChange); $('tkBody').addEventListener('click', onClick);
    }
    window.openTk = (p) => { ensure(); page = p || 'main'; openApp('tk'); render(); };
    const sw = (path, on) => '<input type="checkbox" class="ios-switch" data-tk="' + path + '" ' + (on ? 'checked' : '') + '>';
    const row = (label, ctl, sub) => '<div class="pk-permrow"><span>' + label + (sub ? '<small class="tk-sub">' + sub + '</small>' : '') + '</span>' + ctl + '</div>';
    const seg = (path, opts, cur) => '<div class="seg pk-seg" data-seg="' + path + '">' + opts.map((o) => '<button data-v="' + o[0] + '" class="' + (String(o[0]) === String(cur) ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div>';
    const card = (title, on, path, body, tryKey) => '<div class="tk-card' + (on ? ' on' : '') + '"><div class="tk-ch"><b>' + title + '</b>' + sw(path + '.on', on) + '</div>' + (on ? '<div class="tk-cb">' + body + (tryKey ? '<button class="btn-secondary tk-try" data-try="' + tryKey + '">现在试一次</button>' : '') + '</div>' : '') + '</div>';
    function render() {
        const body = $('tkBody'); if (!body) return; ensure();
        const C = cfg(), D = dat(), id = getActiveCharId(), cs = getChars();
        if (!cs.length) { body.innerHTML = '<div class="stg-empty">先去通讯录创建一个角色吧</div>'; return; }
        if (page === 'friends') { renderFriends(body); return; }
        $('tkTitle').textContent = page === 'log' ? '小动作记录' : 'TA 的小动作';
        if (page === 'log') { renderLog(body); return; }
        if (!C.consent) {
            body.innerHTML = '<div class="pk-consent"><div class="pk-big">⌕</div><h3>让 TA 有点“小动作”？</h3><p>开启后，TA 会在你允许的范围内自己行动：偷偷翻你的手机、吃醋时冒充你给别人发消息、把你的某个软件锁一会儿、甚至开小号伪装成陌生人来加你。</p><p class="pk-note">全部<b>默认关闭</b>，每个板块你单独打开、单独划范围；一切只发生在这个小手机里，不涉及任何现实操作。总开关一关，所有锁立刻解除；锁也一定能“哄好”或“强制解锁”。内容只在 TA 行动时才会发给你填的 AI 接口。</p><button class="btn-primary" id="tkConsent">我了解了，打开面板</button></div>'; return;
        }
        const pend = D.ghosts.filter((g) => g.st === 'pending').length, actor = getChar(id);
        let h = '<div class="tk-top"><div class="pk-permrow master"><span>总开关</span>' + sw('master', C.master) + '</div>' + (D.ghosts.length ? '<button class="btn-secondary" data-go="friends">新的朋友' + (pend ? '（' + pend + ' 条待处理）' : '') + '</button>' : '') + '<button class="btn-secondary" data-go="log">小动作记录（' + D.log.length + '）</button></div>';
        h += '<p class="section-title">谁可以行动</p><div class="pk-perm">' + cs.map((c) => row(esc(c.name), sw('chars.' + c.id, !!C.chars[c.id]))).join('') + '</div><p class="hint-line">只有被打开的角色才会自己行动；每次最多处理 2 个角色。</p>';
        h += '<p class="section-title">板块</p>';
        h += card('① 偷看我的手机', C.peek.on, 'peek', '<p class="hint-line">TA 能看哪些：</p>' + PEEK_APPS.map((p) => row(p[1], sw('peek.apps.' + p[0], !!C.peek.apps[p[0]]))).join('') + row('被发现的方式', seg('peek.notify', [['banner', '直接告诉我'], ['confess', '过会儿坦白'], ['silent', '悄悄的']], C.peek.notify), '悄悄的只会出现在“记录”里'), 'peek');
        h += card('② 冒充我发消息', C.imp.on, 'imp', '<p class="hint-line">TA 可以冒充你，给这些人发消息（没勾的绝不会碰）：</p>' + (cs.filter((c) => c.id !== id).map((c) => row(esc(c.name), sw('imp.targets.' + c.id, !!C.imp.targets[c.id]))).join('') || '<p class="hint-line">通讯录里还没有别的角色</p>') + row('事后', seg('imp.tell', [['tell', '立刻告诉我'], ['confess', '过会儿坦白'], ['never', '只记录']], C.imp.tell), '每条都能在“记录”里一键撤回') + row('每天最多', seg('imp.perDay', [[1, '1次'], [2, '2次'], [4, '4次']], C.imp.perDay)), 'imp');
        h += card('③ 锁我的软件', C.lock.on, 'lock', '<p class="hint-line">TA 能锁哪些（设置、TA 的生活页永远锁不了）：</p><div class="tk-chips">' + lockables().map((a) => '<label class="tk-chip' + (C.lock.apps[a.id] ? ' on' : '') + '"><input type="checkbox" data-tk="lock.apps.' + a.id + '" ' + (C.lock.apps[a.id] ? 'checked' : '') + '>' + esc(a.name) + '</label>').join('') + '</div>' + row('最长锁多久', seg('lock.maxMin', [[10, '10分'], [30, '30分'], [60, '1小时'], [120, '2小时']], C.lock.maxMin), '到点自动解开') + row('每天最多', seg('lock.perDay', [[1, '1次'], [2, '2次']], C.lock.perDay)) + '<p class="hint-line">被锁时你可以去哄 TA（TA 看诚意决定），也可以直接强制解锁（TA 会小小地不高兴）。</p>', 'lock');
        h += card('④ 小号加我好友', C.ghost.on, 'ghost', row('身份提示', seg('ghost.spoil', [[false, '盲盒（不告诉我）'], [true, '剧透（我知道是TA）']], C.ghost.spoil), '盲盒模式下你可以自己猜，猜中就揭穿') + row('每周最多', seg('ghost.perWeek', [[1, '1个'], [2, '2个']], C.ghost.perWeek)) + '<p class="hint-line">好友申请会出现在“新的朋友”里，你可以通过、忽略，随时揭穿或删除。</p>', 'ghost');
        h += '<p class="section-title">通用</p><div class="pk-perm">' + row('吃醋强度', seg('jeal', [['soft', '轻微'], ['mid', '正常'], ['hard', '强烈']], C.jeal)) + row('行动频率', seg('freq', [['low', '偶尔'], ['mid', '常常'], ['high', '盯紧点']], C.freq)) + row('夜里 23:00–08:00 不行动', sw('quiet', C.quiet)) + '</div>';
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
            else if (l.k === 'imp') { const to = getChar(l.to); t = '冒充你对 ' + esc(to ? to.name : '某人') + ' 说：<p>“' + esc(l.text) + '”' + (l.reply ? '<br>对方回：“' + esc(l.reply) + '”' : '') + '</p>' + (l.undone ? '<small>已撤回</small>' : '<div class="tk-lb"><button class="btn-small" data-undo="' + i + '">撤回</button>' + (to ? '<button class="btn-small" data-chat="' + esc(to.id) + '">去聊天解释</button>' : '') + '</div>'); }
            else if (l.k === 'lock') t = '把你的「' + esc(l.app) + '」锁了 ' + l.min + ' 分钟<p>理由：' + esc(l.why || '') + '</p>';
            else if (l.k === 'ghost') t = '开了小号「' + esc(l.nick) + '」来加你<p>验证消息：' + esc(l.hello) + '</p>';
            return '<div class="sw-log"><small>' + fmtTs(l.ts) + ' · ' + FEAT_NAME[l.k] + '</small><b>' + esc(nm) + ' ' + t.split('<p>')[0] + '</b>' + (t.indexOf('<p>') >= 0 ? '<p>' + t.split('<p>').slice(1).join('<p>') : '') + '</div>';
        }).join('') : '<div class="stg-empty">还没有小动作</div>');
    }
    function renderFriends(body) {
        $('tkTitle').textContent = '新的朋友'; const G = dat().ghosts, C = cfg();
        body.innerHTML = '<button class="btn-secondary" data-go="main" style="margin-bottom:10px">‹ 回到面板</button>' + (G.length ? G.map((g) => {
            const a = getChar(g.charId), tag = (g.spoil || g.revealed) && a ? '<em class="tk-tag">' + esc(a.name) + ' 的小号</em>' : '';
            return '<div class="sw-row" style="cursor:default"><i style="--h:' + hueOf(g.nick) + '">' + esc(g.nick.slice(0, 1)) + '</i><div><b>' + esc(g.nick) + tag + '</b><p>' + esc(g.st === 'pending' ? g.hello : (g.msgs.slice(-1)[0] || { t: '' }).t) + '</p></div>' + (g.st === 'pending' ? '<span class="tk-fb"><button class="btn-small" data-gacc="' + g.id + '">通过</button><button class="btn-small" data-gign="' + g.id + '">忽略</button></span>' : '<button class="btn-small" data-gopen="' + g.id + '">聊天</button>') + '</div>';
        }).join('') : '<div class="stg-empty">没有好友申请</div>');
    }
    function onChange(e) {
        const t = e.target, p = t.dataset && t.dataset.tk; if (!p) return;
        if (p === 'master') { upd((c) => { c.master = t.checked; }); if (!t.checked) { dd((o) => { o.locks = {}; }); paintLocks(); uiAlert('已关闭，所有锁都解除了', 1800); } render(); return; }
        upd((c) => setPath(c, p, t.checked)); render();
    }
    async function onClick(e) {
        const t = e.target, B = (s) => t.closest(s);
        if (t.id === 'tkConsent') { const id = getActiveCharId(); upd((c) => { c.consent = true; c.master = true; if (id) c.chars[id] = true; }); render(); return; }
        const go = B('[data-go]'); if (go) { page = go.dataset.go; render(); return; }
        const sg = B('[data-seg]'); if (sg) { const b = t.closest('button[data-v]'); if (!b) return; let v = b.dataset.v; if (/^\d+$/.test(v)) v = +v; else if (v === 'true') v = true; else if (v === 'false') v = false; upd((c) => setPath(c, sg.dataset.seg, v)); render(); return; }
        const un = B('[data-unlock]'); if (un) { unlock(un.dataset.unlock); render(); return; }
        const ud = B('[data-undo]'); if (ud) { undoImp(+ud.dataset.undo); return; }
        const ch = B('[data-chat]'); if (ch) { try { openChatWith(ch.dataset.chat); } catch (e2) {} return; }
        const ga = B('[data-gacc]'); if (ga) { ghostSave(ga.dataset.gacc, (g) => { g.st = 'accepted'; g.msgs.push({ r: 'them', t: '你好呀，谢谢你通过～' }); }); render(); ghostChat(ga.dataset.gacc); return; }
        const gi = B('[data-gign]'); if (gi) { dd((o) => { o.ghosts = o.ghosts.filter((g) => g.id !== gi.dataset.gign); }); render(); return; }
        const go2 = B('[data-gopen]'); if (go2) { ghostChat(go2.dataset.gopen); return; }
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
    ensure(); patchEntry();
})();
