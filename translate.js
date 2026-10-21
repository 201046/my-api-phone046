/* translate.js —— 聊天翻译：点消息 → 翻译；也可以自动把 TA 的新消息翻译成你想看的语言（气泡下方显示小字译文） */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const NAMES = { 'zh-CN': '简体中文', 'zh-TW': '繁體中文（台灣用語）', 'en': 'English', 'ja': '日本語', 'ko': '한국어' };
    const jget = (k, d) => { try { const v = JSON.parse(store.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    const cfg = () => Object.assign({ target: 'auto', auto: false }, jget('trCfg', {}));
    const saveCfg = (o) => { try { store.setItem('trCfg', JSON.stringify(Object.assign(cfg(), o))); } catch (e) { } };
    const uiLang = () => (window.XLang && XLang.get()) || 'zh-CN';
    const replyLang = () => (window.XLang && XLang.replyLang && XLang.replyLang()) || 'zh-CN';
    // 译成什么语言：自动 = TA 说外语就译成简体中文，TA 说中文就译成英文
    function target() { const c = cfg().target; if (c && c !== 'auto') return c; const r = replyLang(); return /^zh/.test(r) ? (/^zh/.test(uiLang()) ? 'en' : uiLang()) : (/^zh/.test(uiLang()) ? uiLang() : 'zh-CN'); }
    const translatable = (m) => m && (m.role === 'user' || m.role === 'assistant') && !m.recalled && !m.img && !m.gen && typeof m.content === 'string' && m.content.trim() && !/^\s*\[(?:图片|表情包|转账|红包|位置|位置分享|已收款|已领取红包)/.test(m.content);   // 语音消息也能翻译（翻译的是语音里的文字）
    const textOf = (m) => String(m.content).replace(/^\s*\[引用:[^\]]*\]/, '').replace(/^\s*\[(?:语音消息|语音)\]\s*/, '').trim();

    async function translateList(arr, tgt) {
        if (typeof API_KEY === 'undefined' || !API_KEY) throw new Error('先在设置里填好 API Key');
        const sys = 'You are a translation engine inside a chat app. Translate every item of the JSON array the user sends into ' + NAMES[tgt] + '. Rules: keep the speaker\'s tone, slang, kaomoji, emoji, punctuation style and line breaks; keep names, numbers and bracketed tags like [语音消息] unchanged; do not explain, do not add notes, do not censor. If an item is already in the target language, return it unchanged. Output ONLY a JSON array of strings with exactly the same length and order.';
        const one = async (items) => {
            const out = await chatCompletion([{ role: 'system', content: sys }, { role: 'user', content: JSON.stringify(items) }], 0.2);
            const j = parseJSONLoose(out); if (Array.isArray(j) && j.length === items.length) return j.map(x => String(x == null ? '' : x));
            return null;
        };
        let r = await one(arr);
        if (!r && arr.length > 1) { r = []; for (const t of arr) { const x = await one([t]); r.push(x ? x[0] : ''); } }
        if (!r) throw new Error('翻译结果格式不对，再试一次');
        return r;
    }
    // 给渲染好的气泡补上译文
    function decorate(el, m) {
        try {
            if (!el || !m || !m.tr) return; const t = m.tr[target()]; if (!t) return;
            const old = el.querySelector('.tr-line'); if (old) old.remove();
            const b = el.querySelector('.bubble'); if (!b) return;
            const d = document.createElement('div'); d.className = 'tr-line'; d.textContent = t; b.insertAdjacentElement('afterend', d);
        } catch (e) { }
    }
    function store2(idxMap, tgt) {
        // idxMap: [{idx, text}] → 写回历史
        if (currentGroupId) { const gs = getGroups(), g = gs.find(x => x.id === currentGroupId); if (!g) return; idxMap.forEach(o => { const m = (g.chatHistory || [])[o.idx]; if (m) { m.tr = m.tr || {}; m.tr[tgt] = o.text; } }); saveGroups(gs); return; }
        const cs = getChars(), c = cs.find(x => x.id === currentChatCharId); if (!c) return;
        idxMap.forEach(o => { const m = (c.chatHistory || [])[o.idx]; if (m) { m.tr = m.tr || {}; m.tr[tgt] = o.text; } }); saveChars(cs); chatHistory = c.chatHistory;
    }
    async function translateOne(idx) {
        const m = curHistory()[idx]; if (!m) return;
        const tgt = target();
        if (m.tr && m.tr[tgt]) { // 再点一次 = 隐藏译文
            mutateHistory(h => { const x = h[idx]; if (x && x.tr) { delete x.tr[tgt]; if (!Object.keys(x.tr).length) delete x.tr; } }); return;
        }
        uiAlert('翻译中…', 1200);
        try { const r = await translateList([textOf(m)], tgt); store2([{ idx: idx, text: r[0] }], tgt); renderChatMessages(); } catch (e) { uiAlert('翻译失败：' + (e && e.message || e), 2600); }
    }
    // 自动翻译：TA 刚发完的几条
    let busy = false;
    async function afterReply(charId) {
        const c = cfg(); if (!c.auto || busy || charId !== currentChatCharId || currentGroupId) return;
        const ch = getChar(charId); if (!ch) return; const h = ch.chatHistory || [], tgt = target(), list = [];
        for (let i = h.length - 1; i >= 0 && list.length < 8; i--) { if (h[i].role === 'user') break; if (translatable(h[i]) && !(h[i].tr && h[i].tr[tgt])) list.unshift({ idx: i, text: textOf(h[i]) }); }
        if (!list.length) return; busy = true;
        try { const r = await translateList(list.map(x => x.text), tgt); if (charId === currentChatCharId) { store2(list.map((x, i) => ({ idx: x.idx, text: r[i] })), tgt); renderChatMessages(); } } catch (e) { } finally { busy = false; }
    }
    window.XTrans = { decorate: decorate, afterReply: afterReply, target: target, translateList: translateList, names: NAMES };

    // ---------- 消息菜单里的「翻译」 ----------
    function ensureBtn() {
        const box = document.querySelector('#msgSheet .msg-actions'); if (!box || $('msgTrBtn')) return;
        const b = document.createElement('button'); b.className = 'btn-secondary'; b.id = 'msgTrBtn'; b.textContent = '翻译';
        box.insertBefore(b, box.firstChild);
        b.addEventListener('click', () => { if (!msgSel) return; const idx = msgSel.idx; closeMsgSheet(); translateOne(idx); });
    }
    function syncBtn() {
        ensureBtn(); const b = $('msgTrBtn'); if (!b) return;
        const m = msgSel ? curHistory()[msgSel.idx] : null, ok = translatable(m);
        b.classList.toggle('hidden', !ok); if (ok) b.textContent = (m.tr && m.tr[target()]) ? '隐藏译文' : '翻译';
    }
    const sheetEl = $('msgSheet'); if (sheetEl) new MutationObserver(() => { if (!sheetEl.classList.contains('hidden')) syncBtn(); }).observe(sheetEl, { attributes: true, attributeFilter: ['class'] });

    // ---------- 设置面板 ----------
    function panel() {
        const area = document.querySelector('#settingsApp .scroll-area'); if (!area || $('trPanel')) return;
        const c = cfg(), box = document.createElement('div'); box.id = 'trPanel';
        box.innerHTML = '<p class="section-title">聊天翻译</p><div class="cell-group">'
            + '<div class="cell-item"><span>译成什么语言</span><select id="trTarget" class="input-text" style="width:auto;margin:0"><option value="auto">自动（TA 说外语就译成中文）</option>' + Object.keys(NAMES).map(k => '<option value="' + k + '">' + NAMES[k] + '</option>').join('') + '</select></div>'
            + '<div class="cell-item"><span>自动翻译 TA 的新消息</span><input type="checkbox" id="trAuto" class="ios-switch"></div></div>'
            + '<p class="hint-line">点聊天里的气泡 →「翻译」，译文会以小字显示在气泡下面，再点「隐藏译文」可收起。开了自动翻译后，TA 每次回复完都会多调用一次接口来翻译。配合「角色回复语言」可以练外语。</p>';
        const anchor = area.querySelector('#liveEditBtn'); const grp = anchor ? anchor.closest('.cell-group') : null; const hint = grp ? grp.nextElementSibling : null;
        if (hint && hint.parentNode) hint.parentNode.insertBefore(box, hint.nextSibling); else area.appendChild(box);
        $('trTarget').value = c.target; $('trAuto').checked = !!c.auto;
        $('trTarget').onchange = () => { saveCfg({ target: $('trTarget').value }); try { renderChatMessages(); } catch (e) { } };
        $('trAuto').onchange = () => saveCfg({ auto: $('trAuto').checked });
    }
    const sa = $('settingsApp'); if (sa) new MutationObserver(() => { if (!sa.classList.contains('hidden')) { const o = $('trPanel'); if (o) o.remove(); panel(); } }).observe(sa, { attributes: true, attributeFilter: ['class'] });
    panel();
})();
