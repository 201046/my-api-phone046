/* chat-imsg.js —— 聊天页：「＋」面板按板块分区 / 顶部「更多」菜单 / iMessage 的已读与点按看时间
 * 所有原有功能都保留：只是把按钮挪位、分组，点击后仍然走原来的处理函数。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);

    // ---------- ① 「＋」面板：按板块分组 ----------
    const SECS = [['media', '图片与表情'], ['voice', '语音与位置'], ['money', '转账与红包'], ['call', '通话'], ['more', '更多']];
    function secOf(l) { if (/通话|视频/.test(l)) return 'call'; if (/拍|相册|表情|图片|照片/.test(l)) return 'media'; if (/语音|位置|定位/.test(l)) return 'voice'; if (/转账|红包/.test(l)) return 'money'; return 'more'; }
    function labelOf(it) { const s = [].filter.call(it.children, (c) => c.tagName === 'SPAN')[0]; return ((s || it).textContent || '').trim(); }
    function regroup() {
        const p = $('attachPanel'); if (!p) return;
        if (![].some.call(p.children, (c) => c.classList && c.classList.contains('attach-item'))) return;
        let wrap = $('attachSecs'); if (!wrap) { wrap = document.createElement('div'); wrap.id = 'attachSecs'; p.insertBefore(wrap, p.firstChild); }
        const all = [].slice.call(p.querySelectorAll('.attach-item')), B = {}; SECS.forEach((s) => { B[s[0]] = []; });
        all.forEach((it) => B[secOf(labelOf(it))].push(it));
        wrap.innerHTML = '';
        SECS.forEach((s) => {
            if (!B[s[0]].length) return;
            const sec = document.createElement('div'); sec.className = 'attach-sec'; sec.innerHTML = '<div class="attach-sec-t">' + s[1] + '</div><div class="attach-grid"></div>';
            B[s[0]].forEach((it) => sec.lastChild.appendChild(it)); wrap.appendChild(sec);
        });
    }

    // ---------- ② 顶部「更多」菜单（iMessage 原生风格下，把线上/线下、TA主动说话 等收进来） ----------
    function ensureMenu() {
        let m = $('cmMask'); if (m) return m;
        m = document.createElement('div'); m.id = 'cmMask'; m.className = 'cm-mask hidden'; m.innerHTML = '<div class="cm-sheet" id="cmSheet"></div>';
        $('chatRoomApp').appendChild(m); m.addEventListener('click', (e) => { if (e.target === m) m.classList.add('hidden'); });
        return m;
    }
    function openMenu() {
        const m = ensureMenu(), sh = $('cmSheet'), off = $('offlineBtn'), pro = $('proactiveBtn');
        const shown = (b) => b && b.style.display !== 'none' && !b.classList.contains('hidden');
        const run = (fn) => () => { m.classList.add('hidden'); try { fn(); } catch (e) {} };
        const S = [['聊天', [['查找聊天内容', '', run(() => openChatSearch())], ['聊天背景、风格与头像显示', '', run(() => openChatBgModal('one'))], ['头像大小 / 形状、消息时间', '', run(() => { if (window.XChatLook) XChatLook.open(); })]]]];
        const act = [];
        if (shown(off)) act.push(['线上 / 线下', (off.textContent || '').trim(), run(() => off.click())]);
        if (pro) act.push([(pro.textContent || 'TA主动说话').trim(), '', run(() => pro.click())]);
        const extra = [].filter.call(document.querySelectorAll('#chatRoomApp > .app-header .hdr-btn'), (b) => b !== off && b !== pro && !/openChatDetail/.test(b.getAttribute('onclick') || '') && shown(b));
        extra.forEach((b) => act.push([(b.textContent || '功能').trim(), '', run(() => b.click())]));
        if (act.length) S.push(['互动', act]);
        S.push(['设置', [['聊天详情（备注、头像、记忆等）', '', run(() => openChatDetail())]]]);
        sh.innerHTML = '<div class="cm-grab"></div>' + S.map((s, i) => '<div class="cm-sec-t">' + s[0] + '</div><div class="cm-group">' + s[1].map((r, j) => '<div class="cm-row" data-i="' + i + '" data-j="' + j + '"><span>' + r[0] + '</span>' + (r[1] ? '<small>当前：' + r[1] + '</small>' : '<i>›</i>') + '</div>').join('') + '</div>').join('');
        sh.querySelectorAll('.cm-row').forEach((el) => { el.onclick = S[el.dataset.i][1][el.dataset.j][2]; });
        m.classList.remove('hidden');
    }

    // ---------- ③ 已读 / 点按看时间 ----------
    let raf = 0;
    function tagLast() {
        raf = 0; const box = $('chatBox'); if (!box) return;
        box.querySelectorAll('.imsg-last-user').forEach((e) => e.classList.remove('imsg-last-user'));
        const u = box.querySelectorAll('.message.user-message'); if (u.length) u[u.length - 1].classList.add('imsg-last-user');
    }

    function init() {
        const app = $('chatRoomApp'), box = $('chatBox'); if (!app || !box) return;
        regroup(); const p = $('attachPanel'); if (p) new MutationObserver(regroup).observe(p, { childList: true });
        new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(tagLast); }).observe(box, { childList: true });
        const hdr = app.querySelector('.app-header');
        if (hdr) hdr.addEventListener('click', (e) => {
            if (e.target.closest('.hdr-btn[onclick*="openChatDetail"]')) { e.stopPropagation(); e.preventDefault(); openMenu(); return; }
            if (e.target.closest('#chatAvatar,#chatTitle')) { try { openChatDetail(); } catch (x) {} }
        }, true);
        box.addEventListener('click', (e) => {
            if (!app.classList.contains('chat-imsg')) return;
            const b = e.target.closest('.bubble'); if (!b || e.target.closest('a,button,input,.msg-card,.card-voice')) return;
            const m = b.closest('.message'); if (m) m.classList.toggle('imsg-showtime');
        });
        tagLast();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
