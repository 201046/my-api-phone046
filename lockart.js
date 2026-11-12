/* lockart.js —— 锁屏新装（v115）：时间日期一行、三个小件、线条小星星、消息堆在最下面（最多叠 3 条，可收起 / 清掉） */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), lk = $('lockScreen'); if (!lk) return;
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const STAR = '<path d="M12 3.2l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.3 9.5l6.1-.7z"/>';
    const SPK = '<path d="M12 2c.6 5 2.4 7.4 8 10-5.6 2.6-7.4 5-8 10-.6-5-2.4-7.4-8-10 5.6-2.6 7.4-5 8-10z"/>';
    const HRT = '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.4A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>';
    const sv = (p, cls, st) => '<svg class="' + cls + '" viewBox="0 0 24 24" style="' + st + '">' + p + '</svg>';
    lk.classList.add('la');

    // 装饰（只是画上去的，不挡点击）
    const deco = document.createElement('div'); deco.className = 'la-deco';
    deco.innerHTML =
        sv(SPK, 'p', 'right:9%;top:96px;width:16px;height:16px') +
        sv(STAR, '', 'left:8%;top:300px;width:18px;height:18px') +
        sv(HRT, 'p', 'right:12%;top:372px;width:15px;height:15px') +
        sv(SPK, '', 'left:18%;top:430px;width:12px;height:12px') +
        sv(STAR, 'p', 'right:20%;top:480px;width:12px;height:12px');
    lk.insertBefore(deco, lk.firstChild);

    // 日期放在时间右边（同一行）
    const top = lk.querySelector('.lock-top'), tm = $('lockTime');
    if (top && tm) {
        const dt = document.createElement('div'); dt.className = 'la-date'; dt.id = 'laDate'; top.appendChild(dt);
    }
    const wg = lk.querySelector('.lock-widgets'), cw = $('charWidget');
    if (wg && cw) { const ss = document.createElement('div'); ss.className = 'la-stars'; ss.innerHTML = '<svg class="a" viewBox="0 0 24 24">' + STAR + '</svg><svg class="b" viewBox="0 0 24 24">' + STAR + '</svg><svg class="c" viewBox="0 0 24 24">' + SPK + '</svg>'; wg.insertBefore(ss, cw); }
    const hint = lk.querySelector('.lock-hint'); if (hint) hint.textContent = 'tap to open';
    const bot = document.createElement('div'); bot.className = 'la-bot';
    bot.innerHTML = '<span class="la-btn l"><svg viewBox="0 0 24 24">' + STAR + '</svg></span><span class="la-btn r"><svg viewBox="0 0 24 24">' + HRT + '</svg></span><i class="la-bar"></i>';
    lk.appendChild(bot);
    const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // 消息堆
    const st = document.createElement('div'); st.className = 'la-stack hidden'; st.id = 'laStack';
    st.innerHTML = '<div class="la-sh"><b class="la-st">Messages</b><span class="la-pill" id="laTog">show less</span><span class="la-x" id="laX">×</span></div><div class="la-cards" id="laCards"></div>';
    lk.insertBefore(st, hint || null);
    let list = [], last = '';
    const ago = (ts) => { const m = Math.floor((Date.now() - ts) / 60000); return m < 1 ? 'now' : m < 60 ? m + 'm ago' : Math.floor(m / 60) + 'h ago'; };
    function avatarOf(name) {
        try {
            let c = null; try { c = getChars().find((x) => x.name === name); } catch (e) { }
            if (!c) { try { const a = getChar(getActiveCharId()); if (a && (!name || a.name === name)) c = a; } catch (e) { } }
            if (c) return charAvatarInner(c);
        } catch (e) { }
        return esc((name || 'TA').slice(0, 1));
    }
    function draw() {
        st.classList.toggle('hidden', !list.length);
        $('laCards').innerHTML = list.map((m) => '<div class="la-card"><span class="la-avw"><span class="la-av">' + avatarOf(m.name) + '</span><i class="la-bd">♥</i></span><div class="la-tx"><div class="la-nm">' + esc(m.name) + '</div><div class="la-ms">' + esc(m.msg) + '</div></div><span class="la-tm" data-ts="' + m.ts + '">' + ago(m.ts) + '</span></div>').join('');
        $('laTog').textContent = st.classList.contains('col') ? 'show more' : 'show less'; $('laTog').style.display = list.length > 1 ? '' : 'none';
    }
    function sync() {
        const nt = $('lockNotification'), tx = $('lockNotifyText'); if (!nt || !tx) return;
        if (nt.classList.contains('hidden')) return;
        const t = (tx.textContent || '').trim(); if (!t || t === last) return; last = t;
        const i = t.search(/[：:]/), name = i > 0 ? t.slice(0, i).trim() : 'TA', msg = i > 0 ? t.slice(i + 1).trim() : t;
        list.unshift({ name: name, msg: msg, ts: Date.now() }); list = list.slice(0, 3); draw();
    }
    const nt0 = $('lockNotification'), tx0 = $('lockNotifyText');
    if (nt0) new MutationObserver(sync).observe(nt0, { attributes: true, attributeFilter: ['class'] });
    if (tx0) new MutationObserver(sync).observe(tx0, { childList: true, characterData: true, subtree: true });
    st.addEventListener('click', (e) => {
        if (e.target.closest('#laX')) { e.stopPropagation(); list = []; last = ''; draw(); return; }
        if (e.target.closest('#laTog')) { e.stopPropagation(); st.classList.toggle('col'); draw(); }
    });
    function tick() {
        const d = new Date(), el = $('laDate'); if (el) { const s = DAY[d.getDay()] + ' ' + MON[d.getMonth()] + ' ' + d.getDate(); if (el._s !== s) { el._s = s; el.innerHTML = s; } }
        st.querySelectorAll('.la-tm').forEach((n) => { n.textContent = ago(+n.dataset.ts); });
    }
    tick(); setInterval(tick, 15000);
})();
