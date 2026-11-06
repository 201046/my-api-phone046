/* v38.js —— 消息弹窗可以手动划走 + 提示铃声
 *  ① 顶部消息弹窗：往上划 / 左右划即可关掉；轻点 = 打开对应聊天；手指按住时不会自己消失
 *  ② TA 主动发来消息（你不在那个聊天里）时，自动弹出这个弹窗并响铃
 *  ③ 铃声：4 种内置提示音 + 音量 + 试听，设置页里可开关（铃声是现场合成的，不需要额外音频文件）
 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const sget = (k, d) => { try { const v = store.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
    const sset = (k, v) => { try { store.setItem(k, v); } catch (e) { } };
    const plain = (t) => String(t || '').replace(/^\[语音消息\]/, '[语音] ').replace(/^\[图片:[^\]]*\]/, '[图片]').replace(/\s+/g, ' ').trim().slice(0, 60);
    const SOUNDS = { ding: '叮咚', drop: '水滴', bell: '铃铛', pop: '泡泡' };
    const cfg = () => { const k = sget('xnSnd', 'ding'); return { banner: sget('xnBanner', '1') !== '0', snd: (k === 'off' || SOUNDS[k]) ? k : 'ding', vol: Math.max(0.05, Math.min(1, Number(sget('xnVol', '0.7')) || 0.7)) }; };

    // ---------- 铃声：现场合成 WAV，用 <audio> 播放（iOS 静音键下也比 WebAudio 更容易响） ----------
    const RATE = 22050, cache = {};
    function synth(kind, vol) {
        const dur = kind === 'bell' ? 1.1 : kind === 'ding' ? 0.8 : 0.35, n = Math.floor(RATE * dur), d = new Float32Array(n);
        const tone = (f, t0, len, decay, amp, sweepTo) => {
            const s = Math.floor(t0 * RATE), l = Math.floor(len * RATE); let ph = 0;
            for (let i = 0; i < l && s + i < n; i++) {
                const t = i / RATE, ff = sweepTo ? f + (sweepTo - f) * (i / l) : f; ph += 2 * Math.PI * ff / RATE;
                const env = Math.min(1, i / (RATE * 0.004)) * Math.exp(-decay * t);
                d[s + i] += Math.sin(ph) * env * amp;
            }
        };
        if (kind === 'ding') { tone(1318, 0, 0.45, 7, 0.55); tone(1318 * 2, 0, 0.3, 12, 0.12); tone(988, 0.2, 0.55, 6, 0.55); tone(988 * 2, 0.2, 0.3, 12, 0.1); }
        else if (kind === 'drop') { tone(1500, 0, 0.14, 18, 0.7, 500); tone(2200, 0.0, 0.05, 40, 0.2); }
        else if (kind === 'bell') { [[1, 0.5], [2.76, 0.25], [5.4, 0.12]].forEach((p) => tone(1568 * p[0], 0, 1.0, 4 + p[0], p[1])); }
        else { tone(420, 0, 0.1, 25, 0.7, 900); tone(840, 0.09, 0.12, 22, 0.35, 1300); }
        const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), W = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
        W(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); W(8, 'WAVE'); W(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
        v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); W(36, 'data'); v.setUint32(40, n * 2, true);
        for (let i = 0; i < n; i++) { const x = Math.max(-1, Math.min(1, d[i] * vol)); v.setInt16(44 + i * 2, x * 32767, true); }
        return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    }
    let el = null, lastPlay = 0;
    function player() { if (!el) { el = new Audio(); el.setAttribute('playsinline', ''); el.preload = 'auto'; } return el; }
    function play(force) {
        const c = cfg(); if (c.snd === 'off') return;
        if (!force) {   // 通话中、或正在播放音乐 / 语音时不响，免得打断（iOS 同时只能播一路声音）
            const cs = $('callScreen'); if (cs && !cs.classList.contains('hidden')) return;
            try { if (Array.prototype.some.call(document.querySelectorAll('audio,video'), (m) => m !== el && !m.paused && !m.ended && !m.loop && !m.muted)) return; } catch (e) { }
        }
        const now = Date.now(); if (!force && now - lastPlay < 1500) return; lastPlay = now;
        try {
            const key = c.snd + '@' + c.vol.toFixed(2); if (!cache[key]) cache[key] = synth(c.snd, c.vol);
            const a = player(); a.src = cache[key]; const p = a.play(); if (p && p.catch) p.catch(() => { });
        } catch (e) { }
        try { if (navigator.vibrate) navigator.vibrate(40); } catch (e) { }
    }
    // 浏览器要求「用户操作过一次」才允许自动出声：第一次触摸时静音解锁
    let unlocked = false;
    document.addEventListener('pointerdown', function () {
        if (unlocked) return; unlocked = true;
        try { const a = player(); a.muted = true; a.src = synth('pop', 0.01); const p = a.play(); if (p && p.then) p.then(() => { a.pause(); a.muted = false; }).catch(() => { a.muted = false; unlocked = false; }); else a.muted = false; } catch (e) { }
    }, { capture: true, passive: true });

    // ---------- 弹窗：划走 / 点开 ----------
    const HOLD = 5200;
    function hide(b, dir) {
        clearTimeout(b._t); b._drag = false;
        b.style.transition = 'transform .25s ease, opacity .25s ease';
        b.style.transform = 'translate(' + (dir === 'x' ? (b._dx > 0 ? '120%' : '-120%') : '0') + ',' + (dir === 'x' ? '0' : '-170%') + ')'; b.style.opacity = '0';
        setTimeout(() => { b.classList.remove('show'); b.style.transition = ''; b.style.transform = ''; b.style.opacity = ''; }, 260);
    }
    function arm(b, ms) { clearTimeout(b._t); b._t = setTimeout(() => { if (!b._drag) b.classList.remove('show'); }, ms || HOLD); }
    function wire(b, opts) {
        if (b._xn) return; b._xn = 1; b.classList.add('xn-swipe');
        let sx = 0, sy = 0, down = false, moved = false;
        b.addEventListener('pointerdown', (e) => { down = true; moved = false; b._drag = true; b._dx = 0; sx = e.clientX; sy = e.clientY; clearTimeout(b._t); b.style.transition = 'none'; try { b.setPointerCapture(e.pointerId); } catch (_) { } });
        b.addEventListener('pointermove', (e) => {
            if (!down) return; const dx = e.clientX - sx, dy = e.clientY - sy;
            if (!moved && Math.hypot(dx, dy) < 6) return; moved = true;
            b._dx = dx; const up = Math.min(0, dy);
            b.style.transform = 'translate(' + dx + 'px,' + up + 'px)'; b.style.opacity = String(Math.max(0.3, 1 - Math.hypot(dx, up) / 260));
        });
        const end = (e) => {
            if (!down) return; down = false;
            const dx = e.clientX - sx, dy = e.clientY - sy; b._dx = dx; b._wasMoved = moved;
            if (moved && (dy < -28 || Math.abs(dx) > 70)) { hide(b, Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'); return; }
            b._drag = false; b.style.transition = ''; b.style.transform = ''; b.style.opacity = '';
            if (!moved) { b.classList.remove('show'); if (opts && opts.tap) { try { opts.tap(b); } catch (_) { } } return; }
            arm(b, 3000);
        };
        b.addEventListener('click', (e) => { if (b._wasMoved) { b._wasMoved = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
        b.addEventListener('pointerup', end);
        b.addEventListener('pointercancel', () => { down = false; b._drag = false; b.style.transition = ''; b.style.transform = ''; b.style.opacity = ''; arm(b, 2500); });
    }

    // ---------- 接管 showBanner ----------
    function hook() {
        const f = window.showBanner; if (typeof f !== 'function' || f._v38) return;
        const w = function (char, text) {
            const r = f.apply(this, arguments);
            try {
                const b = $('phoneBanner'); if (!b) return r;
                b._cid = char && char.id; wire(b, { tap: (x) => { if (x._cid && typeof openChatWith === 'function') { const lock = $('lockScreen'); if (lock) lock.classList.add('hidden'); openChatWith(x._cid); } } });
                b.style.transition = ''; b.style.transform = ''; b.style.opacity = ''; b._drag = false;
                arm(b, HOLD);                                   // 原来 5.2 秒，略延长，且按住时不消失
                if (!(char && char.mute) && document.visibilityState === 'visible') play();
            } catch (e) { }
            return r;
        };
        w._v38 = 1; window.showBanner = w;
    }
    hook();
    // 「翻看了你的手机」那个弹窗也能划走
    (function () { const f = window.peekBanner; if (typeof f !== 'function' || f._v38) return; const w = function () { const r = f.apply(this, arguments); try { const b = $('peekBanner'); if (b) { wire(b, null); b.style.transition = ''; b.style.transform = ''; b.style.opacity = ''; b._drag = false; arm(b, 7000); } if (document.visibilityState === 'visible') play(); } catch (e) { } return r; }; w._v38 = 1; window.peekBanner = w; })();

    // 刚点开某个聊天的 2.5 秒内（世界书开场白等）不算「新消息」
    const openedAt = {};
    (function () { const f = window.openChatWith; if (typeof f !== 'function' || f._v38) return; const w = function (id) { openedAt[id] = Date.now(); return f.apply(this, arguments); }; w._v38 = 1; window.openChatWith = w; })();

    // ---------- TA 主动发来消息：不在那个聊天里时自动弹窗 + 响铃 ----------
    function wrapPush() {
        const f = window.pushHistory; if (typeof f !== 'function' || f._v38) return;
        const w = function (charId, msg) {
            const r = f.apply(this, arguments);
            try {
                if (msg && msg.role === 'assistant' && msg.content && !msg.recv && !msg.noBanner && Date.now() - (openedAt[charId] || 0) > 2500) {
                    const c = getChar(charId), inChat = typeof chatRoomOpen === 'function' && chatRoomOpen() && (typeof currentChatCharId !== 'undefined' && currentChatCharId === charId);
                    const cs = $('callScreen'), inCall = cs && !cs.classList.contains('hidden');
                    if (c && !c.mute && !c.blocked && !c.cut && !inChat && !inCall && document.visibilityState === 'visible') {
                        const lock = $('lockScreen'), locked = lock && !lock.classList.contains('hidden');
                        if (locked) play();
                        else if (cfg().banner) window.showBanner(c, plain(msg.content));
                        else play();
                    }
                }
            } catch (e) { }
            return r;
        };
        w._v38 = 1; window.pushHistory = w;
    }
    wrapPush();

    // ---------- 设置页 ----------
    function build() {
        if ($('xnBannerToggle')) return;
        const anchor = $('keepAliveToggle') || $('notifyToggle'); if (!anchor) return;
        const row = anchor.closest('.cell-item'); if (!row) return;
        const c = cfg(), box = document.createDocumentFragment();
        const mk = (html) => { const d = document.createElement('div'); d.className = 'cell-item'; d.innerHTML = html; box.appendChild(d); return d; };
        mk('<span>TA 发消息时顶部弹出提醒（可划走）</span><input type="checkbox" id="xnBannerToggle" class="ios-switch">');
        mk('<span>提示铃声</span><select id="xnSnd" class="input-text" style="width:auto;margin:0;padding:4px 8px"><option value="off">关闭</option>' + Object.keys(SOUNDS).map((k) => '<option value="' + k + '">' + SOUNDS[k] + '</option>').join('') + '</select>');
        mk('<span>铃声音量</span><input type="range" id="xnVol" min="5" max="100" step="5" style="width:45%"><button type="button" id="xnTest" class="btn-small">试听</button>');
        let ref = row; const kids = Array.from(box.children); kids.forEach((k) => { ref.parentNode.insertBefore(k, ref.nextSibling); ref = k; });
        $('xnBannerToggle').checked = c.banner; $('xnSnd').value = c.snd; $('xnVol').value = Math.round(c.vol * 100);
        $('xnBannerToggle').onchange = (e) => sset('xnBanner', e.target.checked ? '1' : '0');
        $('xnSnd').onchange = (e) => { sset('xnSnd', e.target.value); if (e.target.value !== 'off') play(true); };
        $('xnVol').onchange = (e) => { sset('xnVol', String(Number(e.target.value) / 100)); play(true); };
        $('xnTest').onclick = () => { play(true); const ch = (typeof getChars === 'function' ? getChars() : [])[0]; if (ch && cfg().banner) window.showBanner(ch, '这是一条测试提醒，往上划就能关掉～'); };
    }
    build();
    const sa = $('settingsApp'); if (sa) new MutationObserver(build).observe(sa, { attributes: true, attributeFilter: ['class'] });
    setTimeout(build, 600);
    window.XV38 = { play: play };
})();
