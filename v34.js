/* v34.js —— 线上聊天心声：开了以后，TA 每次回复都会带一句没说出口的想法，默认收起，点气泡下面的「💭」才展开。
 * 做法：让 AI 在回复末尾加 [心声:…]，显示前把标签剥掉，存到这条消息的 thought 字段里；不会混进正文，也不会当成聊天内容再喂回给 AI。 */
(function () {
    'use strict';
    const K = 'thoughtOn';
    const RE_ALL = /[\[［【(（]\s*心声\s*[:：][\s\S]*?[\]］】)）]/g;
    const RE_TAIL = /[\[［【(（]\s*心声[^\]］】)）]*$/;   // 流式输出时还没写完的半截标签
    const on = () => store.getItem(K) === '1';
    function strip(t) { t = String(t == null ? '' : t); if (!/心声/.test(t)) return t; return t.replace(RE_ALL, '').replace(RE_TAIL, '').replace(/\n{3,}/g, '\n\n').trimEnd(); }
    function pick(t) { const m = String(t || '').match(/[\[［【(（]\s*心声\s*[:：]([\s\S]*?)[\]］】)）]/); return m ? m[1].trim().slice(0, 300) : ''; }
    function rule() { return '\n\n【心声】每次回复的最后另起一行，写一句你此刻没说出口的真实想法，格式 [心声:……]（第一人称，一两句，可以和嘴上说的不一样，符合你的性格）。心声只有我点开才看得到，不要在正文里提到「心声」两个字。'; }
    function decorate(el, text) {
        if (!el || el.querySelector('.xth-btn')) return;
        const w = el.querySelector('.bubble-wrapper') || el, tm = w.querySelector('.bubble-time');
        const b = document.createElement('button'); b.type = 'button'; b.className = 'xth-btn'; b.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6l-4 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><circle cx="8.5" cy="11" r=".6" fill="currentColor"/><circle cx="12" cy="11" r=".6" fill="currentColor"/><circle cx="15.5" cy="11" r=".6" fill="currentColor"/></svg>'; b.title = '看 TA 的心声'; b.setAttribute('aria-label', '心声');
        b.onclick = (e) => {
            e.stopPropagation(); const old = w.querySelector('.xth-card'); if (old) { old.remove(); return; }
            const c = document.createElement('div'); c.className = 'xth-card'; c.textContent = text; (tm || w.lastChild).insertAdjacentElement('beforebegin', c);
        };
        if (tm) tm.appendChild(b); else w.appendChild(b);
    }
    function attach(charId, raw) {
        if (!on()) return;
        const th = pick(raw); if (!th) return;
        try {
            const cs = getChars(), c = cs.find((x) => x.id === charId); if (!c || !c.chatHistory) return;
            let i = c.chatHistory.length - 1; while (i >= 0 && c.chatHistory[i].role !== 'assistant') i--;
            if (i < 0) return; c.chatHistory[i].thought = th; saveChars(cs);
            if (charId === currentChatCharId && !currentGroupId) { const el = document.querySelector('#chatBox [data-idx="' + i + '"]'); if (el) decorate(el, th); }
        } catch (e) { }
    }
    window.XThought = { on: on, strip: strip, rule: rule, attach: attach, decorate: decorate };

    const st = document.createElement('style');
    st.textContent = '.xth-btn{border:none;background:none;padding:0 0 0 6px;margin:0;line-height:1;cursor:pointer;color:var(--text-sub,#888);opacity:.8;vertical-align:middle;display:inline-flex;align-items:center}.xth-btn svg{display:block}.xth-btn:active{transform:scale(.88)}'
        + '.xth-card{margin:4px 0 2px;padding:7px 10px;max-width:100%;border:1px dashed var(--border-color,rgba(128,128,128,.4));border-radius:12px;background:color-mix(in srgb,var(--accent-soft,#ccc) 30%,var(--card-bg,#fff));color:var(--theme-dark,#333);font-size:12.5px;line-height:1.5;font-style:italic;word-break:break-word}';
    document.head.appendChild(st);

    function build() {
        const anchor = document.getElementById('chatSplitToggle'); if (!anchor || document.getElementById('thoughtToggle')) return;
        const row = anchor.closest('.cell-item'); if (!row) return;
        const d = document.createElement('div'); d.className = 'cell-item'; d.innerHTML = '<span>线上聊天显示 TA 的心声（点气泡下的小图标展开）</span><input type="checkbox" id="thoughtToggle" class="ios-switch">';
        row.parentNode.insertBefore(d, row.nextSibling);
        const t = document.getElementById('thoughtToggle'); t.checked = on(); t.onchange = () => store.setItem(K, t.checked ? '1' : '0');
    }
    build(); const sa = document.getElementById('settingsApp'); if (sa) new MutationObserver(build).observe(sa, { attributes: true, attributeFilter: ['class'] });
})();
