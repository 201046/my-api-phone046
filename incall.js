/* incall.js —— 角色主动来电 + 通话记录
 *
 * 做了什么：
 *  ① 角色可以「主动给你打电话」：全屏来电界面（接听 / 拒绝），页面在后台时弹系统通知并反复提醒，到时间没接就转成未接 + 语音留言。
 *  ② 通话记录（像真电话）：来电 / 呼出 × 已接 / 未接 / 已拒绝 / 已取消，带时长、红点、TA 的来意、通话文字、语音留言、回拨。
 *  ③ 来电设置完全由用户自己填：开关、频率、免打扰、场景、来电习惯。默认全部关闭。
 *
 * 关于「像不像 TA」：这里不预设任何性格。要不要打、第一句说什么、没接时留什么言、被拒接后说什么，
 * 全部交给模型按这个角色自己的人设卡（personaSystem）+ 你们的聊天记忆 + 用户写的「来电习惯」来决定。代码只管边界（次数、时段、冷却）。
 *
 * 关于「后台」：这是纯网页，没有服务器。页面在后台还活着（比如开了「后台保活」）才能响；被系统冻结时这一通就记成未接。
 * 出错只影响本模块，不动原有数据。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const sget = (k, d) => { try { const v = store.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
    const sset = (k, v) => { try { store.setItem(k, v); } catch (e) { } };
    const jget = (k, d) => { try { const v = JSON.parse(sget(k, '') || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    const jset = (k, v) => sset(k, JSON.stringify(v));
    const p2 = (n) => String(n).padStart(2, '0');
    const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
    const K_SET = 'ic_set_', K_LOG = 'ic_log_', K_META = 'ic_meta_', K_PEND = 'ic_pending', K_ON = 'ic_on_ids';

    /* ---------------- 设置 ---------------- */
    const DEF = { on: false, level: 2, quiet: ['23:30', '07:30'], morning: ['07:30', '09:00'], night: ['22:00', '23:30'], missH: 10, type: 'voice', ring: 40, habit: '', scenes: { miss: true, morning: false, night: false, anniv: true, free: true } };
    const LEVELS = { 1: { n: 0.7, cool: 8, max: 1, label: '偶尔（一天最多 1 通）' }, 2: { n: 1.5, cool: 5, max: 2, label: '适中（一天最多 2 通）' }, 3: { n: 3, cool: 3, max: 4, label: '频繁（一天最多 4 通）' } };
    function cfgOf(id) { const u = jget(K_SET + id, {}); return Object.assign({}, DEF, u, { scenes: Object.assign({}, DEF.scenes, u.scenes || {}) }); }
    function saveCfg(id, cfg) {
        jset(K_SET + id, cfg);
        let ids = jget(K_ON, []); ids = ids.filter((x) => x !== id); if (cfg.on) ids.push(id); jset(K_ON, ids);
    }
    const toMin = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? (+m[1]) * 60 + (+m[2]) : 0; };
    const inWin = (now, w) => { const a = toMin(w[0]), b = toMin(w[1]); return a === b ? false : a < b ? (now >= a && now < b) : (now >= a || now < b); };
    const winLen = (w) => { const a = toMin(w[0]), b = toMin(w[1]); return a === b ? 0 : a < b ? b - a : 1440 - a + b; };
    const todayStr = (d) => { d = d || new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };

    /* ---------------- 通话记录 ---------------- */
    const logOf = (id) => jget(K_LOG + id, []);
    function addLog(id, rec) { const a = logOf(id); a.unshift(rec); jset(K_LOG + id, a.slice(0, 100)); return rec; }
    function patchLog(id, recId, patch) { const a = logOf(id), r = a.find((x) => x.id === recId); if (r) { Object.assign(r, patch); jset(K_LOG + id, a); } return r; }
    const findRec = (id, recId) => logOf(id).find((x) => x.id === recId) || null;
    const unreadOf = (id) => logOf(id).filter((r) => r.status === 'missed' && !r.read).length;
    function unreadAll() { let n = 0; try { (typeof mainChars === 'function' ? mainChars() : []).forEach((c) => { n += unreadOf(c.id); }); } catch (e) { } return n; }
    function badge() { try { const n = unreadAll(); if (navigator.setAppBadge) { n ? navigator.setAppBadge(n) : navigator.clearAppBadge && navigator.clearAppBadge(); } } catch (e) { } }
    const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

    /* ---------------- 每个角色的节奏记录 ---------------- */
    function metaOf(id) { const m = jget(K_META + id, {}); if (m.day !== todayStr()) { m.day = todayStr(); m.n = 0; } return m; }
    const saveMeta = (id, m) => jset(K_META + id, m);
    function lastChatTs(c) { const h = c.chatHistory || []; for (let i = h.length - 1; i >= 0; i--) { if (h[i].role === 'user' || h[i].role === 'assistant') return h[i].ts || 0; } return 0; }
    function annivToday(now) {
        const out = [], md = p2(now.getMonth() + 1) + '-' + p2(now.getDate()), full = todayStr(now);
        try { ((window.COUNTDOWN && COUNTDOWN.items && COUNTDOWN.items()) || []).forEach((it) => { const d = String(it.date || ''); if (d === full || d.slice(5) === md) out.push({ title: clip(it.title, 30) }); }); } catch (e) { }
        return out;
    }
    const callBusy = () => { const s = $('callScreen'); return !!s && !s.classList.contains('hidden'); };

    /* ---------------- 什么时候该考虑打（只管边界，不管性格） ---------------- */
    function check(c, cfg, now) {
        const ts = +now, nowMin = now.getHours() * 60 + now.getMinutes(), m = metaOf(c.id), L = LEVELS[cfg.level] || LEVELS[2], S = cfg.scenes;
        if (m.noUntil && ts < m.noUntil) return null;
        if (c.cut || c.blocked || c.altOf) return null;   // 被 TA 删除 / 拉黑 / 小号聊天：不会来电
        const lastChat = lastChatTs(c); if (!lastChat) return null;           // 还没聊过，不会凭空来电
        if (ts - lastChat < 3 * 60e3) return null;                           // 正在聊，不打断
        const quiet = inWin(nowMin, cfg.quiet), trig = [];
        annivToday(now).forEach((h) => { const key = todayStr(now) + ':' + h.title; if (S.anniv && !(m.anniv || {})[key] && (!quiet || nowMin < 10)) trig.push({ k: 'anniv', key, text: '今天是「' + h.title + '」' + (nowMin < 10 ? '，刚过零点' : '') }); });
        if (!quiet) {
            if (S.morning && inWin(nowMin, cfg.morning) && m.morning !== todayStr(now)) trig.push({ k: 'morning', text: '现在是早上，是我平时起床的时间' });
            if (S.night && inWin(nowMin, cfg.night) && m.night !== todayStr(now)) trig.push({ k: 'night', text: '现在是晚上，快到我睡觉的时间了' });
            const idle = ts - lastChat;
            if (S.miss && idle >= cfg.missH * 3600e3 && !(m.lastAt && m.lastAt > lastChat) && !(m.missFor === lastChat && (m.missN || 0) >= 2)) trig.push({ k: 'miss', text: '我们已经 ' + Math.floor(idle / 3600e3) + ' 小时没有聊天了' });
        }
        if (trig.length) {
            if (m.n >= L.max && !trig.some((t) => t.k === 'anniv')) return null;
            if (m.lastAt && ts - m.lastAt < 3600e3) return null;
            return { trig };
        }
        if (S.free && !quiet && m.n < L.max && ts - (m.lastAt || 0) >= L.cool * 3600e3) {
            const active = Math.max(60, 1440 - winLen(cfg.quiet));
            if (Math.random() < L.n / active) return { trig: [], free: true };
        }
        return null;
    }

    /* ---------------- 让模型按人设决定：打不打 / 说什么 ---------------- */
    function clean(t) {
        t = String(t == null ? '' : t).replace(/[（(][^）)]{0,40}[）)]/g, '').replace(/\*[^*\n]{0,40}\*/g, '').replace(/\s+/g, ' ').trim();
        try { if (window.MemPlus && MemPlus.oocClean) t = MemPlus.oocClean(t); } catch (e) { }
        return t.slice(0, 140);
    }
    function parseJson(txt) { const s = String(txt || ''), a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a < 0 || b <= a) return null; try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { return null; } }
    async function decide(c, cfg, info, force) {
        const now = new Date(), wd = '日一二三四五六'[now.getDay()];
        const recent = (c.chatHistory || []).filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string').slice(-8).map((m) => (m.role === 'user' ? '我' : c.name) + '：' + clip(m.content, 60)).join('\n') || '（还没怎么聊过）';
        const calls = logOf(c.id).slice(0, 3).map((r) => { const d = new Date(r.ts); return p2(d.getMonth() + 1) + '/' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ' ' + (r.dir === 'in' ? '你打给我' : '我打给你') + '，' + ({ answered: '接通了', missed: '我没接', declined: '我拒接了', cancelled: '没打通' }[r.status] || ''); }).join('；') || '（最近没有通话）';
        const sys = personaSystem(c) + '\n\n【现在你在考虑，要不要主动给我打一通电话】\n'
            + '1. 请完全按你自己的性格、你们现在的关系、以及你对我的了解来决定。拿不准、觉得会打扰我，就不要打。\n'
            + '2. 你说的话只能基于你真正知道的事，不要编造我没告诉过你的经历。\n'
            + '3. 不要用责备、愧疚、威胁的方式要我接电话或回应你；可以表达想念或关心，但不要给我压力。\n'
            + (force ? '4. 这次是我自己点了「试打一通」来测试，请直接打（call 填 true）。\n' : '')
            + (cfg.habit ? '【我对来电的偏好（我自己写的，请尊重）】' + cfg.habit + '\n' : '')
            + '只输出一行 JSON，不要任何其他文字：{"call":true或false,"reason":"一句话，你为什么现在想打（你的视角）","line":"电话接通后你开口说的第一句话，口语，不超过60字","voicemail":"如果我没接，你会留的一句语音留言，口语，不超过60字","declined":"如果我直接挂断，你过一会儿会发来的一条文字消息，符合你的性格，不超过40字","type":"voice或video"}。不打的话 call 填 false，其余留空。';
        const user = '现在是星期' + wd + ' ' + p2(now.getHours()) + ':' + p2(now.getMinutes()) + '。\n'
            + '触发线索：' + (info.trig && info.trig.length ? info.trig.map((t) => t.text).join('；') : (force ? '我点了试打' : '没有特别的事，只是你可以随时想打就打')) + '。\n'
            + '今天你已经给我打过 ' + metaOf(c.id).n + ' 通。\n最近的通话：' + calls + '\n最近的聊天：\n' + recent;
        const txt = await Promise.race([chatCompletion([{ role: 'system', content: sys }, { role: 'user', content: user }], 0.9), new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), 45000))]);
        const j = parseJson(txt); if (!j) return null;
        const call = j.call === true || j.call === 'true';
        return { call, reason: clip(clean(j.reason), 60), line: clean(j.line), voicemail: clean(j.voicemail), declined: clean(j.declined), type: j.type === 'video' ? 'video' : (cfg.type === 'video' ? 'video' : 'voice') };
    }

    /* ---------------- 响铃（提示音 / 震动 / 通知） ---------------- */
    let ctx = null, toneI = null, ringI = null, shownRec = null;
    function beep() {
        try {
            if (!ctx || ctx.state !== 'running') return;
            [0, 0.28].forEach((dl) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + dl; o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.22); });
        } catch (e) { }
    }
    function startTone() {
        stopTone();
        try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { ctx = ctx || new AC(); if (ctx.state === 'suspended') ctx.resume().catch(() => { }); } } catch (e) { }
        const go = () => { beep(); try { navigator.vibrate && navigator.vibrate([400, 200, 400]); } catch (e) { } };
        go(); toneI = setInterval(go, 3000);
    }
    function stopTone() { clearInterval(toneI); toneI = null; try { navigator.vibrate && navigator.vibrate(0); } catch (e) { } }
    async function notify(title, body, tag, opt) {
        if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
        const o = Object.assign({ body, tag, renotify: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' }, opt || {});
        try { const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()); if (reg && reg.showNotification) { await reg.showNotification(title, o); return true; } } catch (e) { }
        try { new Notification(title, o); return true; } catch (e) { return false; }
    }
    async function closeNotif(tag) { try { const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()); if (reg && reg.getNotifications) (await reg.getNotifications({ tag })).forEach((n) => n.close()); } catch (e) { } }

    /* ---------------- 来电界面（复用原来的通话页） ---------------- */
    function showIncoming(rec) {
        const c = getChar(rec.charId); if (!c) return;
        if (callBusy() && !(callState && callState.recId === rec.id)) return;
        if (shownRec === rec.id && callBusy()) return;
        callState = { type: rec.type, charId: c.id, timer: null, seconds: 0, muted: false, incoming: true, recId: rec.id, opening: rec.opening, log: [] };
        $('callAvatar').innerHTML = charAvatarInner(c); $('callName').textContent = c.name;
        $('callStatus').textContent = (rec.type === 'video' ? '视频' : '语音') + '来电...'; $('callCaption').textContent = '';
        $('callIncoming').classList.remove('hidden'); $('callInProgress').classList.add('hidden'); $('callScreen').classList.remove('hidden');
        shownRec = rec.id; startTone();
    }
    function startRinging(c, cfg, d, info) {
        const rec = addLog(c.id, { id: uid(), ts: Date.now(), charId: c.id, dir: 'in', type: d.type, status: 'ringing', sec: 0, reason: d.reason, opening: d.line, voicemail: d.voicemail, declined: d.declined, why: (info.trig || []).map((t) => t.k).join(','), read: false });
        jset(K_PEND, { id: rec.id, charId: c.id, expires: rec.ts + Math.max(20, Math.min(90, +cfg.ring || 40)) * 1000 });
        driveRing(rec);
    }
    function driveRing(rec) {
        clearInterval(ringI); let k = 0;
        const tickRing = () => {
            const p = jget(K_PEND, null); if (!p || p.id !== rec.id) { stopRing(); return; }
            if (Date.now() >= p.expires) { finishMissed(rec.charId, rec.id); return; }
            if (document.visibilityState === 'visible') { if (shownRec !== rec.id || !callBusy()) showIncoming(rec); }
            else if (k % 8 === 0) notify(getChar(rec.charId) ? getChar(rec.charId).name : 'TA', '📞 ' + (rec.type === 'video' ? '视频' : '语音') + '来电，点这里接听', 'xsj-call', { requireInteraction: true, vibrate: [400, 200, 400, 200, 400] });
            k++;
        };
        tickRing(); ringI = setInterval(tickRing, 1000);
    }
    function stopRing() { clearInterval(ringI); ringI = null; stopTone(); shownRec = null; closeNotif('xsj-call'); }
    const clearPending = () => { try { store.removeItem(K_PEND); } catch (e) { } };
    const chatLive = (id) => { try { if (typeof chatRoomOpen === 'function' && chatRoomOpen() && currentChatCharId === id) renderChatMessages(); } catch (e) { } };
    function finishMissed(id, recId) {
        stopRing(); clearPending();
        const rec = findRec(id, recId); if (!rec || rec.status !== 'ringing') return;
        if (callState && callState.recId === recId && callBusy()) { $('callScreen').classList.add('hidden'); callState = { type: null, charId: null, timer: null, seconds: 0, muted: false }; }
        patchLog(id, recId, { status: 'missed', read: false });
        const c = getChar(id), vm = rec.voicemail;
        if (vm) { try { pushHistory(id, { role: 'assistant', content: '[语音消息]' + vm }); chatLive(id); } catch (e) { } }
        notify(c ? c.name : 'TA', '未接来电' + (vm ? '：[语音留言] ' + vm : ''), 'xsj-miss-' + id);
        badge(); refreshEntry();
    }

    /* ---------------- 接 / 挂：包住原来的通话函数 ---------------- */
    function afterEnd(st, sec, lines) {
        if (!st || st.__ended) return; st.__ended = true;
        const id = st.charId; if (!id) return;
        const trans = (lines || []).filter((x) => x && x.t && !/^（/.test(x.t)).slice(0, 40).map((x) => ({ r: x.r, t: clip(x.t, 200) }));
        if (st.incoming) {
            stopRing(); clearPending();
            if (st.accepted) { patchLog(id, st.recId, { status: 'answered', sec, transcript: trans, read: true }); }
            else {
                const r = patchLog(id, st.recId, { status: 'declined', read: true });
                if (r && r.declined) setTimeout(() => { try { pushHistory(id, { role: 'assistant', content: r.declined }); chatLive(id); } catch (e) { } }, 12000 + Math.random() * 18000);
            }
        } else if (st.out) {
            addLog(id, { id: uid(), ts: st.startedAt || Date.now(), charId: id, dir: 'out', type: st.type === 'video' ? 'video' : 'voice', status: (sec > 0 || st.answeredOut) ? 'answered' : 'cancelled', sec, transcript: trans, read: true });
        }
        badge(); refreshEntry();
    }
    function wrapCalls() {
        if (window.__icWrapped) return true;
        if (typeof window.startCall !== 'function' || typeof window.acceptCall !== 'function' || typeof window.endCall !== 'function') return false;
        const os = window.startCall, oa = window.acceptCall, oe = window.endCall;
        window.startCall = function () { const r = os.apply(this, arguments); try { if (callState && callState.charId) { callState.out = true; callState.startedAt = Date.now(); } } catch (e) { } return r; };
        window.acceptCall = function () {
            const st = callState;
            if (!(st && st.incoming && !st.accepted)) { try { if (st && st.out) st.answeredOut = true; } catch (e) { } return oa.apply(this, arguments); }
            st.accepted = true; stopRing(); clearPending();
            const real = window.callSpeak; window.callSpeak = function () { };   // 来电的第一句话已经想好了，不用再现场生成
            let r; try { r = oa.apply(this, arguments); } finally { window.callSpeak = real; }
            try {
                const cap = $('callCaption'), line = st.opening || '喂？'; st.startedAt = Date.now();
                st.log = [{ r: 'me', t: '（接起了电话）' }, { r: 'ta', t: line }];
                cap.textContent = line; cap.scrollTop = 0;
                patchLog(st.charId, st.recId, { status: 'answered', read: true });
            } catch (e) { }
            return r;
        };
        window.endCall = function () {
            const st = callState, sec = st ? st.seconds || 0 : 0, lines = st && st.log ? st.log.slice() : [];
            const r = oe.apply(this, arguments);
            try { afterEnd(st, sec, lines); } catch (e) { }
            return r;
        };
        window.__icWrapped = true; return true;
    }

    /* ---------------- 定时检查（每分钟一次；页面还活着才会跑） ---------------- */
    let busy = false;
    async function attempt(c, cfg, info, force) {
        const now = Date.now(), m = metaOf(c.id), today = todayStr();
        (info.trig || []).forEach((t) => { if (t.k === 'morning') m.morning = today; if (t.k === 'night') m.night = today; if (t.k === 'anniv') { m.anniv = m.anniv || {}; m.anniv[t.key] = 1; } if (t.k === 'miss') { const lc = lastChatTs(c); m.missN = m.missFor === lc ? (m.missN || 0) + 1 : 1; m.missFor = lc; } });
        if (!force) m.noUntil = now + ((info.trig || []).length ? 45 : 90) * 60e3;   // 先占位：模型说不打、或请求失败，都不会马上再问
        saveMeta(c.id, m);
        let d = null; try { d = await decide(c, cfg, info, force); } catch (e) { return false; }
        if (!d || !d.call || !d.line) return false;
        if (callBusy() || jget(K_PEND, null)) return false;
        const m2 = metaOf(c.id); m2.lastAt = Date.now(); m2.n = (m2.n || 0) + 1; m2.noUntil = 0; saveMeta(c.id, m2);
        startRinging(c, cfg, d, info); return true;
    }
    async function tick() {
        if (busy || typeof API_KEY === 'undefined' || !API_KEY) return;
        if (callBusy() || jget(K_PEND, null)) return;
        busy = true;
        try {
            const now = new Date(), ids = jget(K_ON, []);
            for (const id of ids) {
                const c = getChar(id), cfg = cfgOf(id); if (!c || !cfg.on || c.mute || c.blocked) continue;
                const info = check(c, cfg, now); if (!info) continue;
                await attempt(c, cfg, info, false); break;
            }
        } catch (e) { } finally { busy = false; }
    }
    // 回到前台 / 点了通知：还在响就接着响，已经过了时间就记成未接
    function resume() {
        try {
            wrapCalls();
            const p = jget(K_PEND, null); if (!p) return;
            const rec = findRec(p.charId, p.id); if (!rec || rec.status !== 'ringing') { clearPending(); return; }
            if (Date.now() >= p.expires) finishMissed(p.charId, p.id); else driveRing(rec);
        } catch (e) { }
    }

    /* ---------------- 界面：通话记录 / 来电设置 ---------------- */
    const CSS = '.icl-wrap{padding:4px 2px 24px}.icl-tabs{display:flex;gap:8px;margin:0 0 12px}.icl-tabs button{flex:1;padding:8px 0;border-radius:10px;border:1px solid var(--border-color);background:var(--card-bg);color:var(--text-sub);font-size:14px}.icl-tabs button.on{background:var(--theme-color);color:var(--on-accent,#fff);border-color:transparent}'
        + '.icl-sel{width:100%;margin:0 0 10px;padding:9px 10px;border-radius:10px;border:1px solid var(--border-color);background:var(--card-bg);color:inherit;font-size:14px}'
        + '.icl-row{display:flex;align-items:center;gap:10px;padding:10px 4px;border-bottom:1px solid var(--border-color);cursor:pointer}.icl-av{width:40px;height:40px;border-radius:50%;overflow:hidden;flex:none;background:var(--accent-soft);display:flex;align-items:center;justify-content:center}.icl-av *{max-width:100%;max-height:100%}'
        + '.icl-mid{flex:1;min-width:0}.icl-mid b{display:block;font-size:15px;font-weight:600}.icl-mid span{font-size:12px;color:var(--text-sub)}.icl-row.miss .icl-mid b,.icl-row.miss .icl-mid span{color:#e5484d}.icl-right{text-align:right;font-size:12px;color:var(--text-sub);flex:none}.icl-right button{display:block;margin:4px 0 0 auto;padding:3px 10px;border-radius:12px;border:1px solid var(--border-color);background:var(--card-bg);color:var(--theme-dark,inherit);font-size:12px}'
        + '.icl-det{padding:8px 6px 12px 50px;font-size:13px;line-height:1.7;color:var(--text-sub);border-bottom:1px solid var(--border-color)}.icl-det p{margin:2px 0}.icl-det .icl-line{color:inherit}.icl-det button{margin-top:6px;padding:4px 12px;border-radius:12px;border:1px solid var(--border-color);background:var(--card-bg);color:inherit;font-size:12px}'
        + '.icl-set .cell-item small{display:block;font-size:11px;color:var(--text-sub);font-weight:400;margin-top:2px}.icl-set input[type=time],.icl-set input[type=number],.icl-set select{padding:5px 6px;border-radius:8px;border:1px solid var(--border-color);background:var(--card-bg);color:inherit;font-size:13px;max-width:46%}.icl-set textarea{width:100%;min-height:70px;box-sizing:border-box}'
        + '.icl-empty{text-align:center;color:var(--text-sub);padding:40px 0;font-size:13px}.icl-dot{display:inline-block;min-width:16px;height:16px;line-height:16px;padding:0 4px;margin-left:6px;border-radius:8px;background:#e5484d;color:#fff;font-size:11px;text-align:center;vertical-align:middle}';
    (function () { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); })();

    const fmtDur = (s) => p2(Math.floor(s / 60)) + ':' + p2(s % 60);
    function fmtTs(ts) {
        const d = new Date(ts), t = p2(d.getHours()) + ':' + p2(d.getMinutes()), now = new Date(), y = new Date(now.getTime() - 864e5);
        if (todayStr(d) === todayStr(now)) return t; if (todayStr(d) === todayStr(y)) return '昨天 ' + t; return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + t;
    }
    function statusText(r) {
        const kind = (r.type === 'video' ? '视频' : '语音'), arrow = r.dir === 'in' ? '↙ 来电' : '↗ 呼出';
        const st = r.status === 'answered' ? '已接通 ' + fmtDur(r.sec || 0) : r.status === 'missed' ? '未接' : r.status === 'declined' ? '已拒绝' : r.status === 'ringing' ? '响铃中' : '已取消';
        return arrow + ' · ' + kind + ' · ' + st;
    }
    let V = { id: '', tab: 'log', open: '' };
    function render(b) {
        const chars = (typeof mainChars === 'function' ? mainChars() : []);
        if (!chars.length) { b.innerHTML = '<div class="icl-empty">还没有角色</div>'; return; }
        if (V.tab === 'set' && !V.id) V.id = chars[0].id;
        const sel = '<select class="icl-sel" id="iclSel">' + (V.tab === 'log' ? '<option value="">全部角色</option>' : '') + chars.map((c) => '<option value="' + esc(c.id) + '"' + (c.id === V.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('') + '</select>';
        const un = unreadAll();
        b.innerHTML = '<div class="icl-wrap"><div class="icl-tabs"><button data-t="log" class="' + (V.tab === 'log' ? 'on' : '') + '">通话记录' + (un ? '<span class="icl-dot">' + un + '</span>' : '') + '</button><button data-t="set" class="' + (V.tab === 'set' ? 'on' : '') + '">来电设置</button></div>' + sel + '<div id="iclBody"></div></div>';
        V.tab === 'log' ? renderLog($('iclBody')) : renderSet($('iclBody'));
    }
    function renderLog(box) {
        const chars = mainChars(), ids = V.id ? [V.id] : chars.map((c) => c.id);
        let all = []; ids.forEach((id) => logOf(id).forEach((r) => all.push(r))); all.sort((a, b) => b.ts - a.ts); all = all.slice(0, 60);
        if (!all.length) { box.innerHTML = '<div class="icl-empty">还没有通话记录<br>角色来电、你打给 TA 的电话，都会记在这里</div>'; return; }
        // 看到未接就算已读
        ids.forEach((id) => { const a = logOf(id); let ch = false; a.forEach((r) => { if (r.status === 'missed' && !r.read) { r.read = true; ch = true; } }); if (ch) jset(K_LOG + id, a); });
        setTimeout(() => { badge(); refreshEntry(); }, 0);
        box.innerHTML = all.map((r) => {
            const c = getChar(r.charId), miss = r.status === 'missed' && r.dir === 'in', open = V.open === r.id;
            let det = '';
            if (open) {
                det = '<div class="icl-det">' + (r.reason ? '<p>TA 的来意：' + esc(r.reason) + '</p>' : '')
                    + (r.status === 'missed' && r.voicemail ? '<p class="icl-line">语音留言：' + esc(r.voicemail) + '</p><button data-a="vm" data-id="' + esc(r.id) + '" data-c="' + esc(r.charId) + '">播放留言</button>' : '')
                    + (r.transcript && r.transcript.length ? '<p>通话内容：</p>' + r.transcript.map((x) => '<p class="icl-line">' + (x.r === 'me' ? '我' : esc(c ? c.name : 'TA')) + '：' + esc(x.t) + '</p>').join('') : '')
                    + (!r.reason && !r.voicemail && !(r.transcript && r.transcript.length) ? '<p>没有更多内容</p>' : '')
                    + '<button data-a="del" data-id="' + esc(r.id) + '" data-c="' + esc(r.charId) + '">删除这条</button></div>';
            }
            return '<div class="icl-row' + (miss ? ' miss' : '') + '" data-row="' + esc(r.id) + '"><div class="icl-av">' + (c ? charAvatarInner(c) : '') + '</div><div class="icl-mid"><b>' + esc(c ? c.name : '已删除的角色') + '</b><span>' + statusText(r) + '</span></div><div class="icl-right">' + fmtTs(r.ts) + (c ? '<button data-a="cb" data-c="' + esc(r.charId) + '" data-t="' + esc(r.type) + '">回拨</button>' : '') + '</div></div>' + det;
        }).join('');
    }
    function renderSet(box) {
        const id = V.id, c = getChar(id); if (!c) { box.innerHTML = '<div class="icl-empty">没有这个角色</div>'; return; }
        const cfg = cfgOf(id), S = cfg.scenes, perm = typeof Notification === 'undefined' ? '这个浏览器不支持系统通知' : Notification.permission === 'granted' ? '已允许通知' : Notification.permission === 'denied' ? '通知被拒绝了，需要在系统/浏览器设置里打开' : '还没有允许通知';
        const keep = sget('keepAliveOn', '0') === '1';
        const sw = (k, label, sub, on) => '<div class="cell-item"><span>' + label + (sub ? '<small>' + sub + '</small>' : '') + '</span><input type="checkbox" class="ios-switch" data-k="' + k + '" ' + (on ? 'checked' : '') + '></div>';
        const tm = (k, label, w) => '<div class="cell-item"><span>' + label + '</span><span><input type="time" data-k="' + k + '0" value="' + esc(w[0]) + '"> – <input type="time" data-k="' + k + '1" value="' + esc(w[1]) + '"></span></div>';
        box.innerHTML = '<div class="icl-set"><p class="hint-line">让 ' + esc(c.name) + ' 可以主动给你打电话。要不要打、说什么，由 TA 按自己的人设来决定；这里只设置你允许的范围。默认关闭。</p>'
            + '<div class="cell-group">' + sw('on', '允许 ' + esc(c.name) + ' 主动来电', '关着就绝不会来电', cfg.on)
            + '<div class="cell-item"><span>主动程度</span><select data-k="level">' + [1, 2, 3].map((n) => '<option value="' + n + '"' + (+cfg.level === n ? ' selected' : '') + '>' + LEVELS[n].label + '</option>').join('') + '</select></div>'
            + tm('quiet', '免打扰时段<small>这段时间不会来电</small>', cfg.quiet)
            + '<div class="cell-item"><span>来电方式</span><select data-k="type"><option value="voice"' + (cfg.type === 'voice' ? ' selected' : '') + '>语音</option><option value="video"' + (cfg.type === 'video' ? ' selected' : '') + '>视频</option></select></div>'
            + '<div class="cell-item"><span>响铃多久没接算未接</span><select data-k="ring">' + [30, 40, 60, 90].map((n) => '<option value="' + n + '"' + (+cfg.ring === n ? ' selected' : '') + '>' + n + ' 秒</option>').join('') + '</select></div></div>'
            + '<p class="section-title">什么时候可能来电</p><div class="cell-group">'
            + sw('s_miss', '想我了', '很久没聊天时', S.miss) + '<div class="cell-item"><span>多久没聊算「很久」</span><span><input type="number" min="1" max="72" data-k="missH" value="' + (+cfg.missH || 10) + '" style="width:60px"> 小时</span></div>'
            + sw('s_morning', '早上', '起床的时间段', S.morning) + tm('morning', '　时间段', cfg.morning)
            + sw('s_night', '晚上', '睡前的时间段', S.night) + tm('night', '　时间段', cfg.night)
            + sw('s_anniv', '纪念日', '「倒数日」里的日子，当天（含零点）', S.anniv)
            + sw('s_free', '随机', '平时偶尔想打就打', S.free) + '</div>'
            + '<p class="section-title">我对来电的偏好（会原样告诉 TA）</p><textarea class="input-textarea" data-k="habit" placeholder="例如：睡前打给我、别在我上班时打、打来先说一句晚安……">' + esc(cfg.habit) + '</textarea>'
            + '<p class="section-title">通知</p><div class="cell-group"><div class="cell-item"><span>' + perm + '</span><button class="btn-small" data-a="perm">允许通知</button></div></div>'
            + '<p class="hint-line">' + (keep ? '后台保活已开启，页面在后台时来电更容易响。' : '想在退出到桌面后也能收到来电，请在设置里打开「后台保活」。') + '这是网页：如果系统把页面冻结了，那一通会直接记成未接，并留下语音留言。</p>'
            + '<div class="stg-btns"><button class="ghost" data-a="test">5 秒后试打一通</button></div></div>';
    }
    function onSetChange(e) {
        const t = e.target, k = t.dataset && t.dataset.k; if (!k || !V.id) return;
        const cfg = cfgOf(V.id), S = cfg.scenes;
        if (t.type === 'checkbox') { if (k === 'on') cfg.on = t.checked; else if (k.startsWith('s_')) S[k.slice(2)] = t.checked; }
        else if (k === 'habit') cfg.habit = t.value.slice(0, 300);
        else if (k === 'missH') cfg.missH = Math.max(1, Math.min(72, +t.value || 10));
        else if (/^(quiet|morning|night)[01]$/.test(k)) { const g = k.slice(0, -1), i = +k.slice(-1); cfg[g] = cfg[g].slice(); cfg[g][i] = t.value || cfg[g][i]; }
        else if (k === 'level' || k === 'ring') cfg[k] = +t.value;
        else cfg[k] = t.value;
        saveCfg(V.id, cfg);
        if (k === 'on' && t.checked && typeof Notification !== 'undefined' && Notification.permission === 'default') { try { Notification.requestPermission().then(() => renderSet($('iclBody'))); } catch (er) { } }
    }
    async function onClick(e) {
        const tab = e.target.closest('[data-t]'); if (tab && tab.parentElement.classList.contains('icl-tabs')) { V.tab = tab.dataset.t; if (V.tab === 'set' && !V.id) V.id = (mainChars()[0] || {}).id || ''; render($('stgB')); return; }
        const a = e.target.closest('[data-a]');
        if (a) {
            const act = a.dataset.a;
            if (act === 'cb') { e.stopPropagation(); try { setActiveCharId(a.dataset.c); stageClose(); startCall(a.dataset.t === 'video' ? 'video' : 'voice'); } catch (er) { uiAlert('现在没法拨出'); } return; }
            if (act === 'vm') { e.stopPropagation(); const r = findRec(a.dataset.c, a.dataset.id); try { if (r && window.ttsSpeak) await ttsSpeak(r.voicemail, a.dataset.c, { force: true, throw: true }); else uiAlert('先在设置里选一个语音引擎'); } catch (er) { } return; }
            if (act === 'del') { e.stopPropagation(); jset(K_LOG + a.dataset.c, logOf(a.dataset.c).filter((x) => x.id !== a.dataset.id)); V.open = ''; renderLog($('iclBody')); return; }
            if (act === 'perm') { try { if (typeof Notification === 'undefined') { uiAlert('这个浏览器不支持系统通知（iPhone 需要先「添加到主屏幕」再从图标打开）', 3500); return; } await Notification.requestPermission(); } catch (er) { } renderSet($('iclBody')); return; }
            if (act === 'test') { testCall(V.id); return; }
        }
        const row = e.target.closest('[data-row]'); if (row) { V.open = V.open === row.dataset.row ? '' : row.dataset.row; renderLog($('iclBody')); }
    }
    function testCall(id) {
        const c = getChar(id); if (!c) return;
        if (typeof API_KEY === 'undefined' || !API_KEY) { uiAlert('先填好 API Key'); return; }
        uiAlert('好，5 秒后 ' + c.name + ' 会来电。想试试通知的话，现在可以切到后台', 3200);
        setTimeout(async () => {
            if (callBusy() || jget(K_PEND, null)) return;
            const cfg = cfgOf(id); let d = null; try { d = await decide(c, cfg, { trig: [] }, true); } catch (e) { }
            if (!d || !d.line) { uiAlert('这次没打出来，可以再试一次'); return; }
            startRinging(c, cfg, Object.assign(d, { call: true }), { trig: [{ k: 'test' }] });
        }, 5000);
    }
    function openLog(charId, tab) {
        V = { id: charId || '', tab: tab || 'log', open: '' };
        stageOpen('通话记录', (b) => { render(b); const sel = () => $('iclSel'); b.onclick = onClick; b.onchange = (e) => { if (e.target.id === 'iclSel') { V.id = e.target.value; V.open = ''; render(b); } else onSetChange(e); }; b.oninput = (e) => { if (e.target.dataset && (e.target.dataset.k === 'habit')) onSetChange(e); }; }, () => { const b = $('stgB'); if (b) { b.onclick = null; b.onchange = null; b.oninput = null; } refreshEntry(); });
    }

    /* ---------------- 入口：角色详情页里 ---------------- */
    function refreshEntry() { const n = unreadAll(), d = $('iclEntry'); if (d) { const s = d.querySelector('.icl-n'); if (s) s.innerHTML = n ? '<span class="icl-dot">' + n + '</span>' : ''; } }
    function buildEntry() {
        if ($('iclEntry')) return;
        const anchor = $('mpEntry') || $('memStatus'); if (!anchor) return;
        const d = document.createElement('div'); d.id = 'iclEntry'; d.className = 'cell-group'; d.style.marginTop = '10px';
        d.innerHTML = '<div class="cell-item" style="cursor:pointer"><span>通话记录与来电设置<span class="icl-n"></span></span><span class="cell-arrow">›</span></div>';
        d.firstChild.onclick = () => openLog(currentChatCharId || getActiveCharId() || '', 'log');
        anchor.insertAdjacentElement('afterend', d); refreshEntry();
    }

    /* ---------------- 启动 ---------------- */
    const boot = () => { wrapCalls(); buildEntry(); resume(); badge(); };
    boot(); setTimeout(boot, 1800); setTimeout(boot, 5000);
    setInterval(tick, 60000); setTimeout(tick, 8000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { resume(); setTimeout(tick, 1500); } });
    window.addEventListener('focus', resume);
    window.InCall = { open: openLog, test: testCall, tick: tick, log: logOf };
})();
