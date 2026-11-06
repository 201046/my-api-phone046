/* v33.js —— ① 消息通知：页面在后台 / 锁屏时，TA 的消息一到就弹系统通知  ② 后台保活（实验）：循环播放静音音频，减少页面被系统冻结
 * 说明：这是纯网页，手机系统把网页冻结后就收不到 TA 的回复了，这两项都只是「尽力而为」，不是 100% 可靠。
 * 要在锁屏也稳定弹通知，需要服务器替你调 AI 再推送，网页本身做不到。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const get = (k) => store.getItem(k) === '1';
    const NK = 'notifyOn', KK = 'keepAliveOn';
    const supported = () => typeof Notification !== 'undefined';
    const plain = (t) => String(t || '').replace(/^\[语音消息\]/, '[语音] ').replace(/^\[图片:[^\]]*\]/, '[图片]').replace(/\s+/g, ' ').trim().slice(0, 80);

    // ---------- 弹通知 ----------
    async function show(title, body, tag) {
        if (!supported() || Notification.permission !== 'granted') return false;
        const opt = { body: body, tag: tag || 'xsj-msg', renotify: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' };
        try {
            const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
            if (reg && reg.showNotification) { await reg.showNotification(title, opt); return true; }
        } catch (e) { }
        try { new Notification(title, opt); return true; } catch (e) { return false; }
    }
    const wrapPush = () => {
        const f = window.pushHistory; if (typeof f !== 'function' || f._v33) return;
        const w = function (charId, msg) {
            const r = f.apply(this, arguments);
            try {
                if (get(NK) && msg && msg.role === 'assistant' && !msg.miss && document.visibilityState === 'hidden') {
                    const c = getChar(charId); if (c && !c.mute && !c.blocked && !c.cut) show(c.name || 'TA', plain(msg.content), 'xsj-' + charId);
                }
            } catch (e) { }
            return r;
        };
        w._v33 = 1; window.pushHistory = w;
    };
    wrapPush();

    // ---------- 后台保活：静音音频循环 ----------
    let audio = null;
    function silentWav() {
        const n = 8000, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf), W = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
        W(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); W(8, 'WAVE'); W(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
        v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); W(36, 'data'); v.setUint32(40, n * 2, true);
        return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    }
    function startKeep() {
        try {
            if (!audio) { audio = new Audio(silentWav()); audio.loop = true; audio.setAttribute('playsinline', ''); }
            const p = audio.play(); if (p && p.catch) p.catch(() => { });
            if ('mediaSession' in navigator) { try { navigator.mediaSession.metadata = new MediaMetadata({ title: '小手机在线中', artist: '保持后台连接' }); } catch (e) { } }
        } catch (e) { }
    }
    function stopKeep() { try { if (audio) audio.pause(); } catch (e) { } }
    // 刷新页面后，第一次触摸屏幕时自动恢复（浏览器要求必须由用户操作触发播放）
    document.addEventListener('pointerdown', function once() { if (get(KK)) startKeep(); }, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (get(KK) && audio && audio.paused && document.visibilityState === 'visible') startKeep(); });

    // ---------- 设置页 ----------
    function status() {
        if (!supported()) return '这个浏览器不支持系统通知（iPhone 需要先「添加到主屏幕」，再从主屏幕图标打开）。';
        const p = Notification.permission;
        return p === 'granted' ? '通知权限：已开启。' : p === 'denied' ? '通知权限被拒绝了：请到手机系统设置 / 浏览器的网站设置里，把这个网页的通知打开。' : '还没授权：打开上面的开关时会弹出授权。';
    }
    function build() {
        const anchor = $('taBuyModeSel'); if (!anchor || $('notifyToggle')) return;
        const row = anchor.closest('.cell-item'); if (!row) return;
        const mk = (id, label) => { const d = document.createElement('div'); d.className = 'cell-item'; d.innerHTML = '<span>' + label + '</span><input type="checkbox" id="' + id + '" class="ios-switch">'; return d; };
        const r1 = mk('notifyToggle', 'TA 来消息时弹系统通知（页面在后台时）'), r2 = mk('keepAliveToggle', '后台保活（实验）：静音播放，减少被冻结');
        const hint = document.createElement('p'); hint.className = 'hint-line'; hint.id = 'notifyHint';
        const test = document.createElement('div'); test.className = 'cell-item'; test.innerHTML = '<span>发一条测试通知</span><button type="button" id="notifyTest" class="btn-small">测试</button>';
        row.parentNode.insertBefore(r1, row.nextSibling); r1.parentNode.insertBefore(r2, r1.nextSibling); r2.parentNode.insertBefore(test, r2.nextSibling);
        hint.style.cssText = 'margin:2px 2px 8px;text-align:left'; test.parentNode.insertBefore(hint, test.nextSibling);
        const paint = () => { $('notifyToggle').checked = get(NK); $('keepAliveToggle').checked = get(KK); hint.textContent = status() + ' 说明：手机把网页切到后台后可能会冻结它，冻结时收不到 TA 的回复，所以这两项只能「尽量」，不保证一定弹。保活会多耗一点电，手机的播放控制里会出现「小手机在线中」，不用时关掉即可。'; };
        $('notifyToggle').onchange = async (e) => {
            if (e.target.checked) {
                if (!supported()) { e.target.checked = false; uiAlert(status()); return; }
                let p = Notification.permission; if (p === 'default') { try { p = await Notification.requestPermission(); } catch (er) { } }
                if (p !== 'granted') { e.target.checked = false; store.setItem(NK, '0'); paint(); uiAlert('没有拿到通知权限，所以没法开启。\n' + status()); return; }
                store.setItem(NK, '1');
            } else store.setItem(NK, '0');
            paint();
        };
        $('keepAliveToggle').onchange = (e) => { store.setItem(KK, e.target.checked ? '1' : '0'); if (e.target.checked) startKeep(); else stopKeep(); paint(); };
        $('notifyTest').onclick = async () => {
            if (!supported()) { uiAlert(status()); return; }
            let p = Notification.permission; if (p === 'default') { try { p = await Notification.requestPermission(); } catch (er) { } }
            if (p !== 'granted') { uiAlert(status()); return; }
            uiAlert('3 秒后会弹出一条测试通知：现在请切到桌面或锁屏。');
            setTimeout(() => show('小手机', '这是一条测试通知，收到就说明通知可用 ✓', 'xsj-test'), 3000);
        };
        paint();
    }
    build();
    const sa = $('settingsApp'); if (sa) new MutationObserver(() => build()).observe(sa, { attributes: true, attributeFilter: ['class'] });
    const cl = document.getElementById('chatSplitToggle'); if (cl) setTimeout(build, 0);
})();
