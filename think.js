/* think.js —— 聊天里显示模型的「思考过程」（v139）
 * 开关：设置 → 聊天设置 →「显示 TA 的思考过程」。打开后，如果模型在回复时输出了思考（DeepSeek-R1 / reasoner、Qwen3 / QwQ 的 thinking 版、
 * GLM / Kimi 的思考版、OpenRouter 的 reasoning、以及把 <think>…</think> 写在回复里的），TA 每次回复的第一条消息下面就会多一个「💭 思考过程」，点开就能看。
 * 注意：这是「模型」的思考，不是角色的内心；很多模型的思考是在分析怎么演这个角色，可能是英文。不会把思考发给模型、也不算进聊天内容。 */
(function () {
    'use strict';
    function on() { try { return getBool('chatThink', false); } catch (e) { return false; } }
    function openDefault() { try { return getBool('chatThinkOpen', false); } catch (e) { return false; } }
    // 流式 / 一次性返回里，各家把思考放的位置不一样
    function reasoningOf(m) {
        try {
            if (!m) return '';
            var s = m.reasoning_content != null ? m.reasoning_content : (m.reasoning != null ? m.reasoning : (m.thinking != null ? m.thinking : ''));
            if (s && typeof s === 'object') s = s.content || s.text || '';
            if (!s && Array.isArray(m.reasoning_details)) s = m.reasoning_details.map(function (x) { return (x && (x.text || x.summary || x.content)) || ''; }).join('');
            if (!s && Array.isArray(m.content)) s = m.content.map(function (p) { return p && (p.type === 'thinking' || p.type === 'reasoning') ? (p.thinking || p.text || p.reasoning || '') : ''; }).join('');
            return typeof s === 'string' ? s : '';
        } catch (e) { return ''; }
    }
    // 这次回复最终要存的思考：优先接口单独给的；没有就从正文里的 <think>…</think> 取
    function final(t, raw) {
        if (!on()) return '';
        var s = String(t || '').trim();
        if (!s && raw) {
            var re = /<(think|thinking|thought|reasoning)>([\s\S]*?)(?:<\/\1>|$)/gi, m, a = [];
            while ((m = re.exec(String(raw)))) { if (m[2].trim()) a.push(m[2].trim()); }
            s = a.join('\n\n');
        }
        return s.slice(0, 8000);
    }
    // 等待回复时，「正在输入…」气泡里滚动显示模型此刻在想什么
    function live(el, text) {
        try {
            if (!on() || !el || !el.isConnected || !el.classList.contains('typing-ph')) return;
            var b = el.querySelector('.bubble'); if (!b) return;
            var tail = String(text || '').replace(/\s+/g, ' ').trim(); if (tail.length > 40) tail = '…' + tail.slice(-40);
            b.textContent = '💭 ' + (tail || '思考中…');
        } catch (e) { }
    }
    function liveEnd(el) { try { if (el && el.isConnected && el.classList.contains('typing-ph')) { var b = el.querySelector('.bubble'); if (b) b.textContent = '正在输入...'; } } catch (e) { } }
    function decorate(el, text, fresh) {
        if (!el || !text || !on()) return;
        var w = el.querySelector('.bubble-wrapper') || el; if (w.querySelector('.xtk-bar')) return;
        var bar = document.createElement('div'); bar.className = 'xtk-bar';
        var b = document.createElement('button'); b.type = 'button'; b.className = 'xtk-btn'; b.textContent = '💭 思考过程'; b.setAttribute('aria-label', '查看模型的思考过程');
        bar.appendChild(b);
        var anchor = w.querySelector('.bubble, .msg-card');
        if (anchor && anchor.parentNode === w) anchor.insertAdjacentElement('beforebegin', bar); else w.insertBefore(bar, w.firstChild);
        function openCard() { var c = document.createElement('div'); c.className = 'xtk-card'; c.textContent = text; bar.insertAdjacentElement('afterend', c); b.classList.add('on'); }
        function closeCard() { var c = w.querySelector('.xtk-card'); if (c) c.remove(); b.classList.remove('on'); }
        b.addEventListener('click', function (e) { e.stopPropagation(); if (w.querySelector('.xtk-card')) closeCard(); else openCard(); });
        if (openDefault()) openCard();
    }
    window.XThink = { on: on, reasoningOf: reasoningOf, final: final, live: live, liveEnd: liveEnd, decorate: decorate };
})();
