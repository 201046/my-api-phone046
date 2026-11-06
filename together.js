/* 一起听 / 一起看（放在「MCP → 一起」里）
 * - 真的播放你选的音乐/电影（本地文件或直链），TA 实时知道播到哪、当前台词/歌词
 * - 陪伴者就是手机里的 TA（用你在设置里填的 AI 接口）
 * - 没有字幕/歌词时，TA 只知道标题和进度，不会假装看到了画面
 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => escapeHtml(String(s == null ? '' : s));
    const pad = (n) => String(n).padStart(2, '0');
    const fmt = (t) => { t = Math.max(0, Math.floor(t || 0)); const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(s); };
    const get = (k, d) => { const v = store.getItem(k); return v == null ? d : v; };

    const TG = { queue: [], qi: -1, ncm: 0, pic: '', ar: '', sec: 0, secId: '', retry: 0, seeking: false, title: '', kind: '', cues: [], cueKind: '', built: false, busy: false, nextAt: 0, lastStatePost: 0, error: '', loadedAt: 0, objUrl: null };
    let video = null;


    // ───────── 线条图标（全部 stroke，无 emoji / 无字符图标） ─────────
    const IP = {
        prev: '<path d="M6.5 5.5v13"/><path d="M18 6l-8.5 6 8.5 6z"/>',
        next: '<path d="M17.5 5.5v13"/><path d="M6 6l8.5 6L6 18z"/>',
        play: '<path d="M8 5.5v13l11-6.5z"/>',
        pause: '<path d="M9 6v12M15 6v12"/>',
        note: '<path d="M9 18V6l10-2v12"/><circle cx="7" cy="18" r="2.2"/><circle cx="17" cy="16" r="2.2"/>',
        face: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c1 1.6 2.2 2.3 3.5 2.3s2.5-.7 3.5-2.3"/><path d="M9 9.8h.01M15 9.8h.01"/>',
        chat: '<path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v6a2.5 2.5 0 0 1-2.5 2.5H11l-3.5 3v-3A2.5 2.5 0 0 1 5 12.5z"/><path d="M9 9.5h.01M12 9.5h.01M15 9.5h.01"/>',
        look: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
        x: '<path d="M6 6l12 12M18 6L6 18"/>',
        user: '<circle cx="12" cy="9" r="3.4"/><path d="M5.5 19.5c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5"/>',
        file: '<path d="M6 4h8l4 4v12H6z"/><path d="M14 4v4h4"/>',
        text: '<path d="M5 6h14M5 11h14M5 16h9"/>',
        link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>',
        image: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4.500 17l4.500-4.500 3.500 3.500 2.500-2.500 4.500 4"/>',
        qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2M14 18h2M18 18v2h-2"/>'
    };
    const IC = {}; Object.keys(IP).forEach(k => { IC[k] = '<svg class="tgx-i" viewBox="0 0 24 24" aria-hidden="true">' + IP[k] + '</svg>'; });

    // ───────── 字幕 / 歌词解析 ─────────
    function parseTime(s) {
        const m = /(?:(\d+):)?(\d+):(\d+)(?:[.,](\d+))?/.exec(s.trim()); if (!m) return null;
        return (+m[1] || 0) * 3600 + (+m[2]) * 60 + (+m[3]) + (m[4] ? +('0.' + m[4]) : 0);
    }
    function parseSubs(raw) {
        const txt = String(raw).replace(/^﻿/, '').replace(/\r/g, ''), cues = []; let kind = 'sub';
        if (!/-->/.test(txt) && /\[\d+:\d+(?:[.:]\d+)?\]/.test(txt)) {
            kind = 'lrc';
            txt.split('\n').forEach(line => {
                const tags = line.match(/\[\d+:\d+(?:[.:]\d+)?\]/g); if (!tags) return;
                const t = line.replace(/\[[^\]]*\]/g, '').trim(); if (!t) return;
                tags.forEach(tg => { const s = parseTime(tg.slice(1, -1)); if (s != null) cues.push({ s: s, e: null, t: t }); });
            });
            cues.sort((a, b) => a.s - b.s); cues.forEach((c, i) => { c.e = cues[i + 1] ? cues[i + 1].s : c.s + 6; });
        } else {
            txt.split(/\n\s*\n/).forEach(block => {
                const ls = block.split('\n'), i = ls.findIndex(l => l.indexOf('-->') >= 0); if (i < 0) return;
                const [a, b] = ls[i].split('-->'); const s = parseTime(a), e = parseTime(b.trim().split(/\s+/)[0]); if (s == null || e == null) return;
                const t = ls.slice(i + 1).join(' ').replace(/<[^>]+>|\{[^}]*\}/g, '').replace(/\s+/g, ' ').trim(); if (t) cues.push({ s: s, e: e, t: t });
            });
            cues.sort((a, b) => a.s - b.s);
        }
        return { cues: cues, kind: kind };
    }
    async function decodeText(buf) { try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { try { return new TextDecoder('gbk').decode(buf); } catch (e2) { return new TextDecoder().decode(buf); } } }
    function lineAt(pos) { let cur = null; for (const c of TG.cues) { if (c.s <= pos) { if (pos < c.e) cur = c; } else break; } return cur; }
    function recentLines(pos, back, max) { return TG.cues.filter(c => c.s <= pos && c.s >= pos - back).slice(-max).map(c => '[' + fmt(c.s) + '] ' + c.t); }

    // ───────── 房间聊天（按角色保存） ─────────
    const charId = () => { const id = get('tg_char', ''); return (id && getChar(id)) ? id : getActiveCharId(); };
    function chatKey() { return 'tg_chat_' + (charId() || '_'); }
    function getChat() { try { return JSON.parse(store.getItem(chatKey()) || '[]'); } catch (e) { return []; } }
    function saveLast() {
        const id = charId(); if (!id || !TG.title) return;
        store.setItem('tg_last_' + id, JSON.stringify({ title: TG.title, kind: TG.kind, ts: Date.now(), lines: getChat().slice(-6).map(m => (m.r === 'me' ? '我：' : 'TA：') + m.t) }));
    }
    function addMsg(role, text, opts) {
        text = String(text || '').trim(); if (!text) return;
        const arr = getChat(); arr.push({ r: role, t: text, ts: Date.now(), at: video ? Math.floor(video.currentTime || 0) : 0 }); store.setItem(chatKey(), JSON.stringify(arr.slice(-80)));
        saveLast(); renderChat();
        if (role === 'ta') { const pane = $('mcpPaneTogether'); const visible = pane && !pane.classList.contains('hidden') && $('mcpApp') && !$('mcpApp').classList.contains('hidden'); if (!visible) { try { const c = getChar(charId()); uiAlert((c ? c.name : 'TA') + '：' + text, 4000); } catch (e) {} } }
    }
    function renderChat() {
        const box = $('tgChat'); if (!box) return; const c = getChar(charId()); const arr = getChat();
        box.innerHTML = arr.length ? arr.map(m => '<div class="tg-msg ' + m.r + '"><span class="tg-who">' + (m.r === 'me' ? '我' : esc(c ? c.name : 'TA')) + (m.at ? ' · ' + fmt(m.at) : '') + '</span><p>' + esc(m.t) + '</p></div>').join('') : '<div class="tg-empty">选好片子开始吧，边看边聊~</div>';
        box.scrollTop = box.scrollHeight;
    }

    // ───────── 提示词 ─────────
    const verb = () => TG.kind === 'video' ? '看' : '听';
    function mediaCtx() {
        const v = video, pos = v ? v.currentTime : 0;
        let t = '我们正在一起' + verb() + '《' + TG.title + '》，' + (v && !v.paused ? '正在播放' : '已暂停') + '，进度 ' + fmt(pos) + (v && isFinite(v.duration) ? ' / ' + fmt(v.duration) : '') + '。';
        const ls = recentLines(pos, 75, 7);
        if (ls.length) t += '\n刚刚的' + (TG.cueKind === 'lrc' ? '歌词' : '台词/字幕') + '：\n' + ls.join('\n');
        else t += '\n（没有字幕/歌词：你看不到画面也听不到声音，只知道标题和进度。不要编造具体情节或歌词；可以聊你对这部作品本身的了解、感受，或问我现在看到/听到了什么。）';
        return t;
    }
    function roomCtx() { const a = getChat().slice(-8); return a.length ? '\n房间里刚聊的：' + a.map(m => (m.r === 'me' ? '我：' : '你：') + m.t).join(' / ') : ''; }
    async function askTA(task) {
        const id = charId(); if (!id) throw new Error('先去通讯录创建一个角色');
        const text = await callPersona(id, timeContext() + '\n' + mediaCtx() + roomCtx() + '\n' + task, 1.0);
        const j = parseJSONLoose(text) || { say: oneLine(text), ctl: 'none' };
        return { say: String(j.say || '').trim(), ctl: j.ctl };
    }
    const FMT = '只输出JSON：{"say":"你说的话","ctl":"none"}（想暂停下来聊就把 ctl 写成 "pause"）';
    async function react(reason) {
        if (TG.busy || !API_KEY || !charId() || !TG.title) return; TG.busy = true;
        try {
            const task = reason === 'ended' ? '刚刚放完了，说说你的感受（口语，两句内）。' + FMT
                : '请像真的坐在我身边一起' + verb() + '一样，自然地说一句（口语，30字内，可以感叹、吐槽、问我、靠过来的小动作；别总结剧情，别播报进度或“系统”）。' + FMT;
            const r = await askTA(task); if (r.say) addMsg('ta', r.say); if (r.ctl === 'pause' && video && !video.paused) video.pause();
        } catch (e) {} finally { TG.busy = false; schedule(); }
    }
    async function userSay(text) {
        text = String(text || '').trim(); if (!text) return; addMsg('me', text);
        if (needKey()) return; if (!TG.title) { addMsg('ta', '（先选一首歌或一部电影吧）'); return; }
        TG.busy = true; try { const r = await askTA('我对你说：“' + text + '”。像一起' + verb() + '时的聊天那样回我（口语，1-2句）。' + FMT); if (r.say) addMsg('ta', r.say); if (r.ctl === 'pause' && video && !video.paused) video.pause(); } catch (e) { uiAlert('TA 没回上：' + e.message); } finally { TG.busy = false; }
    }
    const EVERY = { quiet: 300, mid: 150, chatty: 70 };
    function schedule(first) { const base = EVERY[get('tg_freq', 'mid')] || 150; TG.nextAt = Date.now() + (first ? base * 0.4 : base * (0.7 + Math.random() * 0.6)) * 1000; }
    setInterval(() => {
        if (!video || video.paused || document.hidden || TG.busy || !TG.title) return;
        if (Date.now() >= TG.nextAt) react('auto');
    }, 4000);

    // ───────── 播放器 ─────────
    function setMedia(title, kind) { TG.title = title; TG.kind = kind || 'audio'; TG.error = ''; TG.loadedAt = Date.now(); applyKind(); updateAll(); }
    function applyKind() { const st = $('tgStage'); if (!st) return; setArt(); st.classList.toggle('is-video', TG.kind === 'video'); $('tgArtTitle').textContent = TG.title || '选一首歌或一部电影'; }
    function loadFile(file) {
        if (!file) return; if (TG.objUrl) { try { URL.revokeObjectURL(TG.objUrl); } catch (e) {} }
        TG.objUrl = URL.createObjectURL(file); TG.cues = []; TG.cueKind = ''; TG.ncm = 0; TG.pic = ''; TG.ar = ''; TG.queue = []; TG.qi = -1; video.src = TG.objUrl;
        setMedia(file.name.replace(/\.[^.]+$/, ''), (file.type || '').startsWith('video') || /\.(mp4|webm|mkv|mov|m4v|ogv)$/i.test(file.name) ? 'video' : 'audio');
        pushCues(); schedule(true); addSys('已加载《' + TG.title + '》。点播放就开始啦' + (TG.kind === 'audio' ? '；想看歌词的话再选一个 .lrc 文件。' : '；有字幕文件的话再选一下，TA 就能跟上剧情。'));
        pushState('load');
    }
    function loadUrl(url, title, kind, autoplay) {
        TG.cues = []; TG.cueKind = ''; TG.ncm = 0; TG.pic = ''; TG.ar = ''; TG.queue = []; TG.qi = -1; video.crossOrigin = 'anonymous'; video.src = url;
        const guess = kind || (/\.(mp4|webm|mkv|mov|m4v|ogv)(\?|$)/i.test(url) ? 'video' : 'audio');
        setMedia(title || decodeURIComponent((url.split('?')[0].split('/').pop() || '在线媒体')).replace(/\.[^.]+$/, ''), guess); pushCues(); schedule(true); pushState('load');
        if (autoplay) video.play().catch(onPlayBlocked);
    }
    async function loadSubFile(file) { if (!file) return; const t = await decodeText(await file.arrayBuffer()); applySubs(t, file.name); }
    function applySubs(text, name) {
        const r = parseSubs(text); if (!r.cues.length) { uiAlert('没读出字幕/歌词，确认是 .srt / .vtt / .lrc'); return; }
        TG.cues = r.cues; TG.cueKind = r.kind; pushCues(); addSys('已载入' + (r.kind === 'lrc' ? '歌词' : '字幕') + '（' + r.cues.length + ' 句）：' + (name || '')); updateLive();
    }
    function addSys(t) { const box = $('tgChat'); if (!box) return; const d = document.createElement('div'); d.className = 'tg-sys'; d.textContent = t; box.appendChild(d); box.scrollTop = box.scrollHeight; }
    function onPlayBlocked() { TG.error = '浏览器拦截了自动播放，请在手机上点一下播放'; uiAlert(TG.error); pushState('error'); }
    function updateLive() { const el = $('tgLive'); if (!el || !video) return; const c = lineAt(video.currentTime); el.textContent = c ? c.t : (TG.cues.length ? '' : (TG.title ? '' : '')); el.classList.toggle('on', !!c); }
    window.tgNow = () => ({ title: TG.title, playing: !!(video && !video.paused && !video.ended), kind: TG.kind });
    function updateAll() {
        updateWho(); updateLock(); try { renderHome(); } catch (e) {} const pb = $('tgPlay'); if (pb) pb.innerHTML = (video && !video.paused && !video.ended) ? IC.pause : IC.play; const st = $('tgStage'); if (st) st.classList.toggle('playing', !!(video && !video.paused && !video.ended));
    }
    function updateLock() {
        const t = $('musicTitle'), w = $('musicWidget'); if (!t || !w) return; const sub = w.querySelector('.lw-sub');
        t.textContent = TG.title ? '《' + TG.title + '》' : '一起听 / 看'; if (sub) sub.textContent = TG.title ? (video && !video.paused ? '正在和 TA 一起' + verb() : '已暂停 · 点我回去') : '点我选一首歌 / 一部电影';
    }
    function updateWho() {
        const el = $('tgWho'); if (!el) return; const c = getChar(charId());
        el.textContent = (c ? c.name + ' 在陪你' : '先去通讯录创建一个角色') + (API_KEY ? '' : '（还没填 API Key，TA 开不了口）');
    }

    const pushState = () => {}, pushCues = () => {};

    // ───────── 网易云队列 / 封面 / 计时 ─────────
    function setArt() {
        const d = $('tgDisc'); if (d) d.style.backgroundImage = TG.pic ? 'url("' + String(TG.pic).replace(/"/g, '') + '?param=500y500")' : 'none';
        const a = $('tgArtist'); if (a) a.textContent = TG.ar || '';
    }
    async function playQueue(i, auto) {
        const t = TG.queue[i]; if (!t) return; TG.qi = i;
        try {
            const u = await NCM.songUrl(t.id);
            if (!u.url) { uiAlert('这首歌暂时放不了（可能没有版权，或需要会员 / 单独购买），换一首试试'); return; }
            TG.retry = 0; TG.cues = []; TG.cueKind = ''; video.removeAttribute('crossorigin'); video.src = u.url;
            TG.ncm = t.id; TG.pic = t.pic; TG.ar = t.ar; setMedia(t.name, 'audio'); setArt(); pushCues(); schedule(true); pushState('load');
            NCM.lyric(t.id).then(l => { if (l && TG.ncm === t.id && /\[\d+:\d+/.test(l)) applySubs(l, ''); }).catch(() => {});
            if (u.trial) addSys('提示：这首现在只能试听片段（账号没有会员，或这首需要单独购买）');
            if (auto !== false) video.play().catch(onPlayBlocked);
        } catch (e) { uiAlert(e.message || '取歌失败'); }
    }
    function updateSeek() {
        const sk = $('tgSeek'); if (!sk || !video || TG.seeking) return; const d = isFinite(video.duration) ? video.duration : 0;
        sk.max = d || 1; sk.value = d ? video.currentTime : 0; sk.style.setProperty('--p', (d ? video.currentTime / d * 100 : 0) + '%');
        $('tgCur').textContent = fmt(video.currentTime); $('tgDur').textContent = fmt(d);
    }
    function updateTime() {
        const el = $('tgTime'); if (!el) return; const m = Math.floor((TG.sec || 0) / 60);
        el.textContent = (video && !video.paused ? '正在一起' + verb() + '，' : '') + '一起' + verb() + '了 ' + (m < 1 ? '不到 1' : m) + ' 分钟';
    }
    setInterval(() => {
        const id = charId(); if (!id) return; if (TG.secId !== id) { TG.secId = id; TG.sec = +get('tg_sec_' + id, 0) || 0; }
        if (video && !video.paused && !video.ended) { TG.sec++; if (TG.sec % 15 === 0) store.setItem('tg_sec_' + id, String(TG.sec)); }
        updateTime();
    }, 1000);
    window.addEventListener('pagehide', () => { if (TG.secId) store.setItem('tg_sec_' + TG.secId, String(TG.sec || 0)); });

    // ───────── 外观（用户自己调） ─────────
    const DEF_STYLE = { c1: '#4a4a58', c2: '#2c2c36', ac: '#ffffff', cord: '#e8e8ee', disc: 'vinyl', bg: '' };
    const getStyle = () => { try { return Object.assign({}, DEF_STYLE, JSON.parse(store.getItem('tg_style') || '{}')); } catch (e) { return Object.assign({}, DEF_STYLE); } };
    const setStyle = (patch) => { store.setItem('tg_style', JSON.stringify(Object.assign(getStyle(), patch))); applyStyle(); };
    function applyStyle() {
        const r = $('tgRoot'); if (!r) return; const s = getStyle();
        r.style.setProperty('--tg-c1', s.c1); r.style.setProperty('--tg-c2', s.c2); r.style.setProperty('--tg-ac', s.ac); r.style.setProperty('--tg-cord', s.cord);
        r.style.setProperty('--tg-bgimg', s.bg ? 'url("' + s.bg + '")' : 'none'); r.dataset.disc = s.disc;
    }
    function updateAvatars() {
        const me = $('tgAvaMe'), ta = $('tgAvaTa'); if (!me || !ta) return; const c = getChar(charId());
        try { me.innerHTML = myAvatarInner(); } catch (e) {} try { ta.innerHTML = c ? charChatAvatarInner(c) : ''; } catch (e) {}
    }
    function resizeImg(file, max, cb) {
        const fr = new FileReader(); fr.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); const cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); cb(cv.toDataURL('image/jpeg', 0.75)); }; im.src = fr.result; }; fr.readAsDataURL(file);
    }

    // ───────── 抽屉 / 面板 ─────────
    let bubbleTimer = 0;
    function openDrawer(on) { const d = $('tgDrawer'); if (!d) return; d.classList.toggle('open', on); if (on) { $('tgChatBtn').classList.remove('dot'); $('tgBubble').classList.remove('show'); renderChat(); } }
    function bubble(text) {
        const d = $('tgDrawer'), b = $('tgBubble'); if (!d || !b || d.classList.contains('open')) return;
        b.textContent = text; b.classList.add('show'); $('tgChatBtn').classList.add('dot'); clearTimeout(bubbleTimer); bubbleTimer = setTimeout(() => b.classList.remove('show'), 6500);
    }
    const TITLES = { src: '选歌 / 选电影', who: '谁陪你一起', style: '外观' };
    function openSheet(p) {
        const sh = $('tgSheet'); if (!sh) return; sh.classList.add('open'); $('tgSheetT').textContent = TITLES[p] || '';
        sh.querySelectorAll('[data-p]').forEach(el => el.classList.toggle('hidden', el.dataset.p !== p));
        if (p === 'src') renderNcm(); if (p === 'who') renderWho(); if (p === 'style') renderStyle();
    }
    const closeSheet = () => { const sh = $('tgSheet'); if (sh) sh.classList.remove('open'); stopQr(); };
    function renderWho() {
        const box = $('tgCharList'); if (!box) return; const cur = charId(), cs = mainChars();
        box.innerHTML = cs.length ? cs.map(c => '<button class="tgx-chip' + (c.id === cur ? ' on' : '') + '" data-id="' + esc(c.id) + '"><span class="tgx-chip-a">' + (function () { try { return charChatAvatarInner(c); } catch (e) { return ''; } })() + '</span>' + esc(c.name) + '</button>').join('') : '<div class="tg-sys">还没有角色，先去通讯录创建一个</div>';
        box.querySelectorAll('.tgx-chip').forEach(b => b.addEventListener('click', () => { store.setItem('tg_char', b.dataset.id); TG.secId = ''; renderWho(); updateAvatars(); updateWho(); renderChat(); updateTime(); }));
        updateWho();
    }
    function renderStyle() {
        const s = getStyle(), box = $('tgStyleBox'); if (!box) return;
        const col = (k, label) => '<label class="tgx-field">' + label + '<input type="color" data-k="' + k + '" value="' + s[k] + '"></label>';
        box.innerHTML = col('c1', '背景色（上）') + col('c2', '背景色（下）') + col('ac', '文字 / 按钮色') + col('cord', '耳机线颜色') +
            '<label class="tgx-field">圆盘样式<select data-k="disc" class="input-text"><option value="vinyl">黑胶唱片</option><option value="round">圆形封面</option><option value="square">方形封面</option></select></label>' +
            '<div class="tg-row"><label class="tgx-btn tg-file">' + IC.image + '背景图片<input type="file" id="tgBgFile" accept="image/*"></label><button class="tgx-btn" id="tgBgClr">去掉背景图</button><button class="tgx-btn" id="tgStyleRst">恢复默认</button></div>';
        box.querySelector('select').value = s.disc;
        box.querySelectorAll('[data-k]').forEach(el => el.addEventListener('input', () => setStyle({ [el.dataset.k]: el.value })));
        $('tgBgFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) resizeImg(f, 900, d => setStyle({ bg: d })); });
        $('tgBgClr').addEventListener('click', () => setStyle({ bg: '' }));
        $('tgStyleRst').addEventListener('click', () => { store.removeItem('tg_style'); applyStyle(); renderStyle(); });
    }

    // ───────── 网易云面板 ─────────
    let qrTimer = 0; const stopQr = () => { clearInterval(qrTimer); qrTimer = 0; };
    const songRows = (arr) => arr.map((t, i) => '<div class="tgx-song" data-i="' + i + '"><b>' + esc(t.name) + '</b><span>' + esc(t.ar) + '</span></div>').join('') || '<div class="tg-sys">没有结果</div>';
    function bindSongs(box, arr) { box.querySelectorAll('.tgx-song').forEach(el => el.addEventListener('click', () => { TG.queue = arr.slice(); closeSheet(); playQueue(+el.dataset.i, true); })); }
    // 「选歌」面板里的网易云部分（接口 / 登录已经在进入页面前完成，这里只剩搜索和歌单）
    function renderNcm() {
        const box = $('tgNcm'); if (!box) return; stopQr();
        if (!NCM.base()) { box.innerHTML = '<div class="tgx-note">还没有接入网易云。</div><button class="tgx-btn" id="tgJoin">现在接入</button>'; $('tgJoin').addEventListener('click', () => { store.removeItem('tg_skip'); closeSheet(); route(); }); return; }
        if (!NCM.loggedIn()) { box.innerHTML = '<div class="tgx-note">还没有登录网易云。</div><button class="tgx-btn" id="tgJoin">去登录</button>'; $('tgJoin').addEventListener('click', () => { store.removeItem('tg_nologin'); closeSheet(); route(); }); return; }
        box.innerHTML = '<div class="tg-row"><input id="tgQ" class="input-text" placeholder="搜歌名 / 歌手"><button class="tgx-btn" id="tgQGo">搜索</button></div>' +
            '<div class="tg-row"><button class="tgx-btn" id="tgMyPl">我的歌单</button><button class="tgx-btn" id="tgOut">退出登录</button><button class="tgx-btn" id="tgBaseChg2">换接口地址</button></div><div id="tgRes" class="tgx-list"></div>';
        const res = $('tgRes'), show = (arr) => { res.innerHTML = songRows(arr); bindSongs(res, arr); };
        const go = async () => { const q = $('tgQ').value.trim(); if (!q) return; res.innerHTML = '<div class="tg-sys">搜索中…</div>'; try { show(await NCM.search(q)); } catch (e) { res.innerHTML = '<div class="tg-sys">' + esc(e.message) + '</div>'; } };
        $('tgQGo').addEventListener('click', go); $('tgQ').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) go(); });
        $('tgOut').addEventListener('click', () => { NCM.logout(); store.removeItem('tg_nologin'); closeSheet(); route(); });
        $('tgBaseChg2').addEventListener('click', () => { NCM.logout(); NCM.setBase(''); store.removeItem('tg_skip'); closeSheet(); route(); });
        $('tgMyPl').addEventListener('click', async () => {
            res.innerHTML = '<div class="tg-sys">读取中…</div>';
            try { const pls = await NCM.playlists(); if (!pls.length) { res.innerHTML = '<div class="tg-sys">没读到歌单（可能刚登录，退出后重新扫码试试）</div>'; return; }
                res.innerHTML = pls.map((p, i) => '<div class="tgx-song" data-i="' + i + '"><b>' + esc(p.name) + '</b><span>' + p.n + ' 首</span></div>').join('');
                res.querySelectorAll('.tgx-song').forEach(el => el.addEventListener('click', async () => { res.innerHTML = '<div class="tg-sys">读取中…</div>'; try { show(await NCM.tracks(pls[+el.dataset.i].id)); } catch (e) { res.innerHTML = '<div class="tg-sys">' + esc(e.message) + '</div>'; } }));
            } catch (e) { res.innerHTML = '<div class="tg-sys">' + esc(e.message) + '</div>'; }
        });
    }

    // ───────── 进入前的接入流程：先接口，再登录，最后才出现播放页 ─────────
    function stage() {
        if (!NCM.base()) return get('tg_skip', '') === '1' ? 'play' : 'setup';
        if (!NCM.loggedIn()) return (get('tg_skip', '') === '1' || get('tg_nologin', '') === '1') ? 'play' : 'login';
        return 'play';
    }
    function route() {
        const r = $('tgRoot'); if (!r) return; const st = stage(); stopQr();
        r.dataset.stage = st; if (st === 'setup') drawSetup(); else if (st === 'login') drawLogin();
        if (st === 'play') { applyStyle(); updateAvatars(); updateWho(); updateLock(); applyKind(); renderChat(); updateSeek(); updateTime(); }
    }
    const stepRow = (n, html) => '<li><i>' + n + '</i><div>' + html + '</div></li>';
    function drawSetup() {
        const g = $('tgGate'); if (!g) return;
        g.innerHTML = '<div class="tgx-gh"><div class="tgx-gico">' + IC.note + '</div><h2>先接上网易云</h2><p>一起听需要一个你自己的「中转接口」。免费，手机上就能弄，大约 5 分钟。</p></div>' +
            '<ol class="tgx-steps">' +
            stepRow(1, '注册 GitHub，打开 <code>neteasecloudmusicapienhanced/api-enhanced</code>，点右上角 Fork') +
            stepRow(2, '用 GitHub 登录 vercel.com → Add New → Project → 选刚 fork 的项目 → Deploy') +
            stepRow(3, '拿到 <code>xxx.vercel.app</code> 开头的地址，粘贴到下面') + '</ol>' +
            '<div class="tgx-form"><input id="tgBase" class="input-text" placeholder="https://你的接口地址" autocapitalize="off" autocorrect="off" spellcheck="false"><button class="tgx-btn solid" id="tgBaseOk">检测并保存</button></div>' +
            '<div class="tgx-msg" id="tgGateMsg"></div>' +
            '<button class="tgx-link" id="tgSkip">暂时不用网易云，只用本地文件 / 直链</button>';
        $('tgBaseOk').addEventListener('click', async () => {
            const u = $('tgBase').value.trim(), msg = $('tgGateMsg');
            if (!/^https:\/\//i.test(u)) { msg.textContent = '地址要以 https:// 开头'; return; }
            const old = NCM.base(); NCM.setBase(u); msg.textContent = '检测中…';
            try { const j = await NCM.ping(); if (j.code !== 200) throw new Error('接口有回应但不正常，确认部署的是 api-enhanced'); route(); }
            catch (e) { NCM.setBase(old); msg.textContent = e.message; }
        });
        $('tgSkip').addEventListener('click', () => { store.setItem('tg_skip', '1'); route(); });
    }
    function drawLogin() {
        const g = $('tgGate'); if (!g) return;
        g.innerHTML = '<div class="tgx-gh"><div class="tgx-gico">' + IC.qr + '</div><h2>登录网易云</h2><p>打开网易云 App，扫一扫下面的二维码。登录信息只保存在这台手机里。</p></div>' +
            '<div class="tgx-qr" id="tgQr"><span class="tgx-qr-ph">正在生成二维码</span></div><div class="tgx-msg" id="tgQrMsg"></div>' +
            '<div class="tgx-form two"><button class="tgx-btn" id="tgQrAgain">重新生成</button><button class="tgx-btn" id="tgBaseChg">换接口地址</button></div>' +
            '<button class="tgx-link" id="tgNoLogin">先不登录，直接进入</button>';
        const go = async () => {
            stopQr(); $('tgQr').innerHTML = '<span class="tgx-qr-ph">正在生成二维码</span>'; $('tgQrMsg').textContent = '';
            try {
                const q = await NCM.qrStart(); $('tgQr').innerHTML = '<img alt="二维码" src="' + q.img + '">'; $('tgQrMsg').textContent = '等待扫码';
                qrTimer = setInterval(async () => {
                    try { const c = await NCM.qrCheck(q.key);
                        if (c === 803) { stopQr(); route(); } else if (c === 802) $('tgQrMsg').textContent = '已扫码，请在手机上点确认';
                        else if (c === 800) { stopQr(); $('tgQr').innerHTML = '<span class="tgx-qr-ph">二维码过期了</span>'; $('tgQrMsg').textContent = '点「重新生成」'; }
                    } catch (e) {}
                }, 2500);
            } catch (e) { $('tgQr').innerHTML = '<span class="tgx-qr-ph">没生成出来</span>'; $('tgQrMsg').textContent = e.message; }
        };
        $('tgQrAgain').addEventListener('click', go);
        $('tgBaseChg').addEventListener('click', () => { NCM.setBase(''); route(); });
        $('tgNoLogin').addEventListener('click', () => { store.setItem('tg_nologin', '1'); route(); });
        go();
    }

    // ───────── 界面 ─────────
    // 耳机线：照网易云「一起听」那样，从两个头像外侧垂下来，越往下越淡
    const CORD = '<svg class="tgx-cord" viewBox="0 0 220 150" aria-hidden="true"><defs><linearGradient id="tgCg" gradientUnits="userSpaceOnUse" x1="0" y1="46" x2="0" y2="146"><stop offset="0" stop-color="var(--tg-cord)" stop-opacity=".9"/><stop offset="1" stop-color="var(--tg-cord)" stop-opacity="0"/></linearGradient></defs>' +
        '<path d="M59 46C48 72 58 112 82 148" fill="none" stroke="url(#tgCg)" stroke-width="1.5" stroke-linecap="round"/><path d="M161 46C172 72 162 112 138 148" fill="none" stroke="url(#tgCg)" stroke-width="1.5" stroke-linecap="round"/></svg>';
    function build() {
        const body = $('tgBody'); if (!body || TG.built) return; TG.built = true;
        body.innerHTML =
            '<div class="tgx-root" id="tgRoot" data-stage="play"><div class="tgx-bg"></div>' +
            '<div class="tgx-gate" id="tgGate"></div>' +
            '<div class="tgx-top"><div id="tgArtTitle" class="tgx-title">选一首歌或一部电影</div><div id="tgArtist" class="tgx-artist"></div></div>' +
            '<div class="tgx-pair">' + CORD + '<div class="tgx-a tgx-a1" id="tgAvaMe"></div><div class="tgx-a tgx-a2" id="tgAvaTa"></div><div class="tgx-time" id="tgTime"></div></div>' +
            '<div class="tgx-stage" id="tgStage"><div class="tgx-disc"><div class="tgx-cover" id="tgDisc"></div></div><video id="tgVideo" playsinline preload="metadata"></video></div>' +
            '<div class="tgx-live tg-live" id="tgLive"></div>' +
            '<div class="tgx-bar"><input type="range" id="tgSeek" min="0" max="1" step="0.1" value="0"><div class="tgx-times"><span id="tgCur">0:00</span><span id="tgDur">0:00</span></div></div>' +
            '<div class="tgx-ctl"><button id="tgPrev" aria-label="上一首">' + IC.prev + '</button><button id="tgPlay" class="big" aria-label="播放 / 暂停">' + IC.play + '</button><button id="tgNext" aria-label="下一首">' + IC.next + '</button></div>' +
            '<div class="tgx-acts"><button data-sheet="src" aria-label="选歌">' + IC.note + '<small>选歌</small></button><button data-sheet="who" aria-label="角色">' + IC.face + '<small>TA</small></button>' +
            '<button id="tgChatBtn" class="chat" aria-label="聊天">' + IC.chat + '<small>聊天</small></button><button data-sheet="style" aria-label="外观">' + IC.look + '<small>外观</small></button></div>' +
            '<div class="tgx-bubble" id="tgBubble"></div>' +
            '<div class="tgx-drawer" id="tgDrawer"><div class="tgx-dh"><b>边听边聊</b><button class="tgx-x" id="tgDrawerX" aria-label="关闭">' + IC.x + '</button></div>' +
            '<div class="tg-chat" id="tgChat"></div><div class="tg-row"><input id="tgInput" class="input-text" placeholder="边听边说点什么…"><button class="tgx-btn solid" id="tgSend">发送</button></div>' +
            '<button class="tgx-btn wide" id="tgAsk">问问 TA 现在的感受</button></div>' +
            '<div class="tgx-sheet" id="tgSheet"><div class="tgx-sheet-in"><div class="tgx-dh"><b id="tgSheetT"></b><button class="tgx-x" id="tgSheetX" aria-label="关闭">' + IC.x + '</button></div>' +
            '<div data-p="src"><div class="tgx-hr first">网易云</div><div id="tgNcm"></div>' +
            '<div class="tgx-hr">本地文件 / 直链</div><div class="tg-row"><label class="tgx-btn tg-file">' + IC.file + '本地音乐 / 电影<input type="file" id="tgFile" accept="audio/*,video/*,.mp3,.m4a,.flac,.wav,.ogg,.mp4,.webm,.mkv,.mov"></label>' +
            '<label class="tgx-btn tg-file">' + IC.text + '字幕 / 歌词<input type="file" id="tgSub" accept=".srt,.vtt,.lrc,.txt"></label></div>' +
            '<div class="tg-row"><input id="tgUrl" class="input-text" placeholder="粘贴 mp3 / mp4 / webm 直链"><button class="tgx-btn" id="tgUrlBtn">加载</button></div></div>' +
            '<div data-p="who" class="hidden"><div class="tgx-chips" id="tgCharList"></div><div class="tg-who" id="tgWho"></div>' +
            '<div class="tg-row tg-freqrow"><span>TA 插话频率</span><select id="tgFreq" class="input-text"><option value="quiet">安静（约 5 分钟）</option><option value="mid">适中（约 2.5 分钟）</option><option value="chatty">话多（约 1 分钟）</option></select></div></div>' +
            '<div data-p="style" class="hidden" id="tgStyleBox"></div></div></div></div>';

        video = $('tgVideo');
        $('tgFile').addEventListener('change', e => { loadFile(e.target.files[0]); e.target.value = ''; closeSheet(); });
        $('tgSub').addEventListener('change', e => { loadSubFile(e.target.files[0]); e.target.value = ''; closeSheet(); });
        $('tgUrlBtn').addEventListener('click', () => { const u = $('tgUrl').value.trim(); if (!/^https?:\/\//i.test(u)) { uiAlert('请粘贴 http(s) 开头的直链'); return; } loadUrl(u, '', '', false); closeSheet(); });
        $('tgFreq').value = get('tg_freq', 'mid'); $('tgFreq').addEventListener('change', e => { store.setItem('tg_freq', e.target.value); schedule(); });
        const send = () => { const i = $('tgInput'), t = i.value; i.value = ''; userSay(t); };
        $('tgSend').addEventListener('click', send); $('tgInput').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) send(); });
        $('tgAsk').addEventListener('click', () => userSay('你现在有什么感觉？'));
        $('tgChatBtn').addEventListener('click', () => openDrawer(true)); $('tgDrawerX').addEventListener('click', () => openDrawer(false)); $('tgBubble').addEventListener('click', () => openDrawer(true));
        $('tgSheetX').addEventListener('click', closeSheet); $('tgRoot').querySelectorAll('[data-sheet]').forEach(b => b.addEventListener('click', () => openSheet(b.dataset.sheet)));
        $('tgPlay').addEventListener('click', () => { if (!TG.title) { openSheet('src'); return; } if (video.paused) video.play().catch(onPlayBlocked); else video.pause(); });
        const step = (d) => { if (TG.queue.length > 1) playQueue((TG.qi + d + TG.queue.length) % TG.queue.length, true); else if (isFinite(video.duration)) video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + d * 15)); };
        $('tgPrev').addEventListener('click', () => step(-1)); $('tgNext').addEventListener('click', () => step(1));
        const sk = $('tgSeek'); sk.addEventListener('input', () => { TG.seeking = true; $('tgCur').textContent = fmt(+sk.value); sk.style.setProperty('--p', (+sk.value / (+sk.max || 1) * 100) + '%'); });
        sk.addEventListener('change', () => { video.currentTime = +sk.value; TG.seeking = false; });
        ['play', 'pause', 'ended', 'seeked', 'volumechange', 'timeupdate', 'loadedmetadata', 'durationchange', 'error'].forEach(ev => video.addEventListener(ev, () => {
            if (ev === 'timeupdate') { updateLive(); updateSeek(); return; }
            if (ev === 'durationchange') { updateSeek(); return; }
            if (ev === 'error') {
                if (TG.ncm && !TG.retry) { // 网易云链接过期了：重新取一次，从原来的位置接着播
                    TG.retry = 1; const at = video.currentTime || 0;
                    NCM.songUrl(TG.ncm).then(u => { if (u.url) { video.src = u.url; video.addEventListener('loadedmetadata', () => { video.currentTime = at; video.play().catch(() => {}); }, { once: true }); } }).catch(() => {}); return;
                }
                if (TG.title) { TG.error = '这个文件/链接播放不了（格式不支持或不允许跨域）'; uiAlert(TG.error); pushState('error'); } return;
            }
            if (ev === 'seeked' && Date.now() - TG.loadedAt < 800) return;
            if (ev === 'volumechange') return;
            if (ev === 'loadedmetadata') { if (!video.videoWidth && TG.kind === 'video') { TG.kind = 'audio'; applyKind(); } else if (video.videoWidth && TG.kind !== 'video') { TG.kind = 'video'; applyKind(); } updateSeek(); pushState('load'); return; }
            if (ev === 'play') { schedule(true); TG.error = ''; TG.retry = 0; }
            updateAll(); saveLast(); pushState(ev === 'seeked' ? 'seek' : ev);
            if (ev === 'ended') { react('ended'); if (TG.queue.length > 1) playQueue((TG.qi + 1) % TG.queue.length, true); }
        }));
        route();
    }
    window.renderTogether = function () { build(); route(); const f = $('tgFreq'); if (f) f.value = get('tg_freq', 'mid'); };
    const _addMsg = addMsg; addMsg = function (role, text, opts) { _addMsg(role, text, opts); if (role === 'ta') bubble(String(text || '').trim()); };

    // 让平时聊天的 TA 也知道你们一起听/看的事
    const _peekContext = window.peekContext;
    window.peekContext = function (c) {
        let t = ''; try { t = _peekContext ? _peekContext(c) : ''; } catch (e) {}
        try {
            if (video && TG.title && !video.paused && !video.ended) { t += '\n【此刻我们正在一起' + verb() + '《' + TG.title + '》，进度 ' + fmt(video.currentTime) + (lineAt(video.currentTime) ? '，当前这句：' + lineAt(video.currentTime).t : '') + '】'; }
            else { const l = JSON.parse(store.getItem('tg_last_' + c.id) || 'null'); if (l && Date.now() - l.ts < 3 * 864e5) t += '\n【我们最近一起' + (l.kind === 'video' ? '看' : '听') + '过《' + l.title + '》' + (l.lines && l.lines.length ? '，当时聊到：' + l.lines.join(' / ') : '') + '（可以自然提起，别硬聊）】'; }
        } catch (e) {}
        return t;
    };

    // 锁屏小组件 → 直达「一起」
    const mw = $('musicWidget'); if (mw) { mw.style.cursor = 'pointer'; mw.addEventListener('click', (e) => { e.stopPropagation(); try { unlockPhone(); openApp('mcp'); setMcpTab('together'); } catch (er) {} }); }
    window.addEventListener('pagehide', saveLast);
})();
