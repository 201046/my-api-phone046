/* v37.js —— 内测反馈修复
 *  ① 广场 / 淘宝 / 日记等「掉格式」：统一在接口返回处兜底（剥推理、剥代码块、JSON 修复、格式不对自动重问一次）
 *  ② 清空记忆 / 清空聊天记录：真的让 TA 忘掉（记忆册、长期记忆、笔记、最近发生的事、购买外卖记录）
 *  ③ 线上 / 线下清晰：每条消息明确打标、顶部模式条、分开显示、分隔线；记忆由你选「同步 / 独立」
 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const sget = (k, d) => { try { const v = store.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
    const sset = (k, v) => { try { store.setItem(k, v); } catch (e) { } };
    const strip = (t) => (window.stripThink ? window.stripThink(String(t == null ? '' : t)) : String(t == null ? '' : t));

    /* ================= ① 格式兜底 ================= */
    const CJK = /[\u3040-\u30ff\u3400-\u9fff]/;
    function stripLead(t) {   // 没带标签的英文推理开场白：整段英文 → 丢掉，留下后面带中日文的部分
        if (!CJK.test(t)) return t;   // 整段都没有中日文 = 本来就是英文回复，不是推理，原样保留（否则只剩最后一段）
        if (!/^\s*(?:\**\s*)?(thinking process|thought process|reasoning|analysis|let me|okay[,.\s]|alright|the user\b|first,? i\b|i need to|step 1|here'?s? (?:my|the) )/i.test(t)) return t;
        const ps = t.split(/\n{2,}/); let i = 0;
        while (i < ps.length - 1 && !CJK.test(ps[i])) i++;
        return i ? ps.slice(i).join('\n\n') : t;
    }
    function cleanText(t) {
        t = strip(t); t = stripLead(t);
        return t.replace(/^\s*```(?:json|JSON)?\s*\n?/, '').replace(/\n?```\s*$/, '').trim();
    }
    function tryParse(s) {
        const att = [(x) => x, (x) => x.replace(/,\s*([}\]])/g, '$1')];
        att.push((x) => att[1](x).replace(/"((?:[^"\\]|\\.)*)"/g, (m) => m.replace(/\r/g, '').replace(/\n/g, '\\n')));
        att.push((x) => att[2](x).replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":'));
        att.push((x) => att[3](x).replace(/[“”]/g, '"'));
        for (const f of att) { try { return JSON.parse(f(s)); } catch (e) { } }
        return undefined;
    }
    function take(t, i) {
        let inStr = false, esc = false; const st = [];
        for (let k = i; k < t.length; k++) {
            const ch = t[k];
            if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
            if (ch === '"') { inStr = true; continue; }
            if (ch === '{' || ch === '[') st.push(ch);
            else if (ch === '}' || ch === ']') { st.pop(); if (!st.length) return t.slice(i, k + 1); }
        }
        // 被截断：补齐
        let s = t.slice(i) + (inStr ? '"' : '');
        s = s.replace(/,\s*$/, '').replace(/,\s*"[^"]*"\s*:?\s*$/, '');
        return s + st.slice().reverse().map((c) => c === '{' ? '}' : ']').join('');
    }
    function parseLoose(text) {
        const t = cleanText(text); let n = 0;
        for (let i = 0; i < t.length && n < 40; i++) {
            const ch = t[i]; if (ch !== '{' && ch !== '[') continue; n++;
            const v = tryParse(take(t, i));
            if (v !== undefined && v !== null && typeof v === 'object') return v;
        }
        return null;
    }
    window.parseJSONLoose = parseLoose;
    const TEXTKEYS = ['say', 'text', 'content', 'reply', 'comment', 'diary', 'message', 'title', 'caption'];
    function pickText(j) {
        if (Array.isArray(j)) { for (const x of j) { const v = typeof x === 'string' ? x : pickText(x); if (v) return v; } return ''; }
        if (j && typeof j === 'object') { for (const k of TEXTKEYS) if (typeof j[k] === 'string' && j[k].trim()) return j[k]; }
        return '';
    }
    // 解析失败时各处拿原文当正文用：现在会先把里面的 JSON / 推理 / 代码块去掉，只留人话
    window.oneLine = function (t) {
        t = cleanText(t);
        if (/[{\[]/.test(t) && /["“]\s*:/.test(t)) {
            const j = parseLoose(t), v = j && pickText(j);
            if (v) t = v;
            else { const m = /"(?:say|text|content|reply|comment|diary|title|caption)"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(t); if (m) { try { t = JSON.parse('"' + m[1] + '"'); } catch (e) { t = m[1]; } } }
        }
        return String(t).replace(/^[\s"“”「]+|[\s"“”」]+$/g, '').replace(/\s*\n+\s*/g, ' ').trim();
    };
    function cleanDeep(v) {
        if (typeof v === 'string') return strip(v).replace(/^```\w*|```$/g, '').trim();
        if (Array.isArray(v)) return v.map(cleanDeep);
        if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach((k) => { o[k] = cleanDeep(v[k]); }); return o; }
        return v;
    }
    const _cc = window.chatCompletion;
    if (typeof _cc === 'function' && !_cc._v37) {
        const w = async function (messages, temperature) {
            const last = (messages || []).slice().reverse().find((m) => m.role === 'user');
            const want = !!(last && typeof last.content === 'string' && /JSON/i.test(last.content) && !/(?:不要|别|不用|无需|禁止|不能)[^。\n]{0,8}JSON/i.test(last.content));
            let out = cleanText(await _cc.call(this, messages, temperature));
            if (!want) return out;
            let j = parseLoose(out);
            if (j == null) {   // 格式不对：带着上一次的回复，让它只重发合法 JSON，最多一次
                try {
                    const fix = messages.concat([{ role: 'assistant', content: out.slice(0, 1800) || '（空）' }, { role: 'user', content: '刚才的格式不对。请重新输出：只输出一个合法的 JSON，不要任何解释、推理过程、前后缀文字或代码块。' }]);
                    const o2 = cleanText(await _cc.call(this, fix, Math.min(temperature == null ? 0.7 : temperature, 0.7)));
                    const j2 = parseLoose(o2); if (j2 != null) { j = j2; out = o2; }
                } catch (e) { }
            }
            return j == null ? out : JSON.stringify(cleanDeep(j));
        };
        w._v37 = 1; window.chatCompletion = w;
    }
    const _ask = window.askAI;
    if (typeof _ask === 'function' && !_ask._v37) {
        const w = async function () { const r = await _ask.apply(this, arguments); return typeof r === 'string' ? cleanText(r) : r; };
        w._v37 = 1; window.askAI = w;
    }

    /* ================= ② 真·清空 ================= */
    const hasLife = () => typeof lifeUpdate === 'function';
    function wipeMemory(charId, o) {
        o = o || {};
        const cs = getChars(), c = cs.find((x) => x.id === charId); if (!c) return false;
        const n = (c.chatHistory || []).length, pin = (c.memBook && c.memBook.pin) || '';
        c.memory = { text: '', textOff: '', upTo: n, ts: Date.now() };
        c.memBook = { items: [], pin: pin, up: n };          // 「永远记住」是你亲手写的，保留
        c.mem2 = { facts: ((c.mem2 && c.mem2.facts) || []).filter((f) => f.pin), seq: (c.mem2 && c.mem2.seq) || 0, upTo: n };   // 记忆账本也一起清（手动钉住的保留），不然「清空」之后 TA 还记得
        c.notebook = []; c.callMemo = []; c.activity = [];   // TA 记得的关于你的事 / 通话 / 最近发生的事（含买东西、点外卖）
        saveChars(cs);
        if (o.records) {
            try { if (hasLife()) lifeUpdate(charId, (L) => { L.buys = []; L.orders = []; }); } catch (e) { }
            try { const a = JSON.parse(sget('shopOrders', '[]')) || []; sset('shopOrders', JSON.stringify(a.filter((x) => !(x.cid === charId || (!x.cid && x.cname && x.cname === c.name))))); } catch (e) { }
        }
        try { const el = $('memText'); if (el) el.value = ''; const e2 = $('memTextOff'); if (e2) e2.value = ''; } catch (e) { }
        try { if (window.XMem) { const b = $('xmList'); if (b) b.innerHTML = ''; } } catch (e) { }
        return true;
    }
    async function clearMemoryFlow(charId) {
        if (!charId) return;
        const v = await uiChoose('清空记忆：TA 会忘掉长期记忆、近期记忆册、记得的关于你的事、最近发生的事（买东西 / 点外卖 / 通话等）。「永远记住」里你亲手写的会保留。', [
            { label: '清空记忆（购买 / 外卖列表保留）', v: 'mem', primary: true },
            { label: '记忆 + 购买 / 外卖记录全部清掉', v: 'all' },
            { label: '取消', v: null }]);
        if (!v) return;
        wipeMemory(charId, { records: v === 'all' });
        try { renderChatList(); } catch (e) { }
        uiAlert(v === 'all' ? '记忆和购买记录都清空了，TA 不记得了' : '记忆已清空，TA 忘掉了', 2200);
    }
    function clearChatChoice() {
        return uiChoose('清空聊天记录？', [
            { label: '只清聊天记录（TA 的记忆还在）', v: 'chat' },
            { label: '聊天 + 记忆 + 购买记录，全部清空', v: 'all', primary: true },
            { label: '取消', v: null }]);
    }

    /* ================= ③ 线上 / 线下 ================= */
    const offOf = (m) => m.off !== undefined ? !!m.off : ((String(m.content || '').length > 110 || (String(m.content || '').length > 55 && /[「」]/.test(String(m.content || '')))) && !/^\[(?:语音|图片|表情包)/.test(String(m.content || '')));
    const curChar = () => (typeof currentGroupId !== 'undefined' && !currentGroupId && currentChatCharId) ? getChar(currentChatCharId) : null;
    const viewSplit = () => sget('modeView', 'split') !== 'all';
    function setSync(charId, sync) { const cs = getChars(), c = cs.find((x) => x.id === charId); if (!c) return; c.memSync = !!sync; saveChars(cs); }

    // 模式条
    function bar() {
        let b = $('modeBar'); if (b) return b;
        const box = $('chatBox'); if (!box) return null;
        b = document.createElement('div'); b.id = 'modeBar'; b.className = 'mode-bar';
        b.onclick = () => openModeSheet();
        box.parentNode.insertBefore(b, box); return b;
    }
    function updateBar() {
        const room = $('chatRoomApp'), b = bar(), c = curChar(); if (!room || !b) return;
        room.classList.toggle('view-split', viewSplit());
        if (!c) { b.style.display = 'none'; return; }
        const on = !!c.offline, sync = c.memSync !== false;
        b.style.display = ''; b.className = 'mode-bar ' + (on ? 'is-off' : 'is-on');
        b.innerHTML = '<b>' + (on ? '线下 · 面对面' : '线上 · 手机聊天') + '</b><span>记忆' + (sync ? '同步' : '独立') + (viewSplit() ? ' · 分开显示' : ' · 合在一起') + '</span><i>设置</i>';
    }
    async function openModeSheet() {
        const c = curChar(); if (!c) return;
        const sync = c.memSync !== false;
        const v = await uiChoose('线上 / 线下设置\n· 同步：TA 在两边都记得对方发生的事\n· 独立：线上、线下各记各的，互相不知道', [
            { label: (sync ? '✓ ' : '') + '记忆同步', v: 'sync' },
            { label: (!sync ? '✓ ' : '') + '记忆独立', v: 'ind' },
            { label: viewSplit() ? '聊天界面：改成合在一起显示' : '聊天界面：改成线上线下分开显示', v: 'view' },
            { label: '关闭', v: null }]);
        if (v === 'sync') setSync(c.id, true); else if (v === 'ind') setSync(c.id, false);
        else if (v === 'view') { sset('modeView', viewSplit() ? 'all' : 'split'); try { renderChatMessages(); } catch (e) { } }
        updateBar(); fillDetail();
    }
    const _sou = window.syncOfflineUI;
    if (typeof _sou === 'function' && !_sou._v37) { const w = function () { const r = _sou.apply(this, arguments); try { updateBar(); } catch (e) { } return r; }; w._v37 = 1; window.syncOfflineUI = w; }

    // 切换按钮：第一次切换时让你选记忆方式；切换后重画，让两种模式的消息各归各位
    const _tog = window.toggleOffline;
    (function rebind() {
        const b = $('offlineBtn'); if (!b || typeof _tog !== 'function') return;
        const nb = b.cloneNode(true); b.parentNode.replaceChild(nb, b);
        nb.addEventListener('click', async () => {
            if (currentGroupId || !currentChatCharId || currentAbort) return;
            const c = getChar(currentChatCharId); if (!c) return;
            if (c.memSync === undefined) {
                const v = await uiChoose('线上聊天和线下相处的记忆，要怎么处理？\n（以后可以点聊天顶部的模式条随时改）', [
                    { label: '同步：TA 两边都记得', v: 'sync', primary: true },
                    { label: '独立：线上线下各记各的', v: 'ind' }]);
                setSync(c.id, v !== 'ind');
            }
            _tog(); try { renderChatMessages(); } catch (e) { } updateBar();
        });
    })();

    // 每条消息归到线上 / 线下，模式变化处画分隔线
    let lastMode = null;
    const _rcm = window.renderChatMessages;
    if (typeof _rcm === 'function' && !_rcm._v37) { const w = function () { lastMode = null; const r = _rcm.apply(this, arguments); try { updateBar(); } catch (e) { } return r; }; w._v37 = 1; window.renderChatMessages = w; }
    const _rhm = window.renderHistMsg;
    if (typeof _rhm === 'function' && !_rhm._v37) {
        const w = function (m) {
            const el = _rhm.apply(this, arguments);
            try {
                if (el && m && !currentGroupId && (m.role === 'user' || m.role === 'assistant') && el.classList) {
                    const off = offOf(m); el.classList.add(off ? 'm-off' : 'm-on');
                    if (lastMode !== null && lastMode !== off && el.parentNode) {
                        const d = document.createElement('div'); d.className = 'mode-div ' + (off ? 'to-off' : 'to-on'); d.textContent = off ? '线下 · 面对面' : '线上 · 手机聊天';
                        el.parentNode.insertBefore(d, el);
                    }
                    lastMode = off;
                }
            } catch (e) { }
            return el;
        };
        w._v37 = 1; window.renderHistMsg = w;
    }

    // 聊天详情页：记忆方式 + 线下长期记忆
    function fillDetail() {
        const c = curChar(); const sel = $('msSync'); if (!sel || !c) return;
        sel.value = c.memSync === false ? 'ind' : 'sync';
        const t = $('memTextOff'); if (t) { t.parentNode.style.display = c.memSync === false ? '' : 'none'; if (document.activeElement !== t) t.value = (c.memory && c.memory.textOff) || ''; }
        const v = $('msView'); if (v) v.checked = viewSplit();
    }
    function buildDetail() {
        const anchor = $('memText'); if (!anchor || $('msBox')) return;
        const box = document.createElement('div'); box.id = 'msBox';
        box.innerHTML = '<p class="section-title">线上 / 线下的记忆</p><div class="cell-group">'
            + '<div class="cell-item"><span>记忆方式</span><select id="msSync" class="input-text" style="width:auto;margin:0"><option value="sync">同步（两边互通）</option><option value="ind">独立（各记各的）</option></select></div>'
            + '<div class="cell-item"><span>线上线下分开显示</span><input type="checkbox" id="msView" class="ios-switch"></div></div>'
            + '<p class="hint-line">同步：线上说过的，线下 TA 也记得；线下发生的，线上 TA 也记得。独立：长期记忆、记忆册、通话各记各的，TA 在这一边不知道另一边的事（购买 / 外卖等生活记录、你的个人信息笔记两边共用）。</p>'
            + '<div id="msOffWrap" style="display:none"><p class="section-title">线下的长期记忆（独立模式）</p><textarea id="memTextOff" class="input-textarea" placeholder="线下相处的摘要会自动写在这里，也可以自己改。上面那一栏是线上的。"></textarea></div>';
        anchor.parentNode.insertBefore(box, anchor.previousElementSibling && anchor.previousElementSibling.classList.contains('section-title') ? anchor.previousElementSibling : anchor);
        const offW = $('msOffWrap'); const t = $('memTextOff'); t.parentNode.style.display = 'none';
        $('msSync').onchange = (e) => { const id = currentChatCharId; if (!id) return; setSync(id, e.target.value !== 'ind'); fillDetail(); updateBar(); };
        $('msView').onchange = (e) => { sset('modeView', e.target.checked ? 'split' : 'all'); try { renderChatMessages(); } catch (x) { } updateBar(); };
        t.addEventListener('change', () => { const id = currentChatCharId; const cs = getChars(), c = cs.find((x) => x.id === id); if (!c) return; c.memory = Object.assign({ text: '' }, c.memory || {}, { textOff: t.value.trim().slice(0, 1600) }); saveChars(cs); });
        fillDetail();
    }
    // 「保存记忆」按钮只存了线上那栏，不会碰线下那栏（textOff 在上面单独保存）
    const app = $('chatDetailApp');
    if (app) { new MutationObserver(() => { if (!app.classList.contains('hidden')) { buildDetail(); fillDetail(); } }).observe(app, { attributes: true, attributeFilter: ['class'] }); if (!app.classList.contains('hidden')) buildDetail(); }
    buildDetail();
    try { updateBar(); } catch (e) { }

    window.XV37 = { wipeMemory: wipeMemory, clearMemoryFlow: clearMemoryFlow, clearChatChoice: clearChatChoice, parseLoose: parseLoose, cleanText: cleanText };
})();

// ---- v3.7.2：键盘盖住最新消息 / 「＋」面板卡住退不出去 ----
(function () {
    'use strict';
    var $ = function (i) { return document.getElementById(i); };
    function init() {
        var app = $('chatRoomApp'), box = $('chatBox'), inp = $('userInput'), btn = $('attachBtn'), panel = $('attachPanel');
        if (!app || !box) return;

        // 1) 聊天区高度一变（键盘弹出/收起动画、面板开合），只要原来贴在底部，就继续贴着底部
        var stick = true, lastH = box.clientHeight, locking = 0;
        function atBottom() { return box.scrollHeight - box.scrollTop - box.clientHeight < 90; }
        function pin() { box.scrollTop = box.scrollHeight; }
        box.addEventListener('scroll', function () { if (!locking) stick = atBottom(); }, { passive: true });
        function onSize() {
            var h = box.clientHeight;
            if (h !== lastH) {
                lastH = h;
                if (stick || document.activeElement === inp) { locking++; pin(); requestAnimationFrame(function () { pin(); locking = Math.max(0, locking - 1); }); }
            }
        }
        if (window.ResizeObserver) new ResizeObserver(onSize).observe(box);
        if (window.visualViewport) window.visualViewport.addEventListener('resize', function () { setTimeout(onSize, 0); setTimeout(onSize, 300); });
        if (inp) inp.addEventListener('focus', function () {
            stick = true; closePanel();
            // iOS 键盘动画约 250~400ms，分几次对齐
            [0, 120, 300, 500].forEach(function (t) { setTimeout(function () { if (document.activeElement === inp) pin(); }, t); });
        });

        // 2) 「＋」面板：打开时先收键盘（键盘+面板同时出现会把面板顶出屏幕）；输入框聚焦 / 点聊天区 / 再点＋ 都能收起
        function closePanel() { if (panel && !panel.classList.contains('hidden')) { panel.classList.add('hidden'); app.classList.remove('att-open'); } }
        function openPanel() {
            if (inp && document.activeElement === inp) inp.blur();
            panel.classList.remove('hidden'); app.classList.add('att-open');
            stick = true; [0, 150, 350].forEach(function (t) { setTimeout(pin, t); });
        }
        if (btn && panel) {
            // 捕获阶段接管（script.js 里原来那个 toggle 不再执行）
            btn.addEventListener('click', function (e) {
                e.stopImmediatePropagation(); e.preventDefault();
                if (panel.classList.contains('hidden')) openPanel(); else closePanel();
            }, true);
            box.addEventListener('click', closePanel);
            panel.addEventListener('click', function (e) { if (e.target.closest('.attach-item')) setTimeout(closePanel, 0); });
            // 离开聊天页（或别处调用 closeAttachPanel 隐藏面板）时同步状态
            new MutationObserver(function () { if (panel.classList.contains('hidden')) app.classList.remove('att-open'); }).observe(panel, { attributes: true, attributeFilter: ['class'] });
            new MutationObserver(function () { if (app.classList.contains('hidden')) closePanel(); }).observe(app, { attributes: true, attributeFilter: ['class'] });
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

// ---- v3.8.1：模型把中文「思考过程」直接写进回复（没带 <think> 标签）→ 变成一堆气泡 ----
(function () {
    'use strict';
    const HEAD = /^[\s>#*\-•·]*\**\s*(?:自检|检查[^\n：:]{0,12}|思考(?:过程)?|分析|推理|草稿|草拟|核对|复核|校对|微调|回复前[^\n：:]{0,6}|思路|规划|计划|人设[^\n：:]{0,6}|角色设定[^\n：:]{0,6})\s*\**\s*[:：]/;
    const BUL = /^\s*[-•·*]\s*\**\s*(?:标点|表达倾向|表达|格式|长度|语气|人设|心声|时间|对方|用户[^\n：:]{0,8}|角色|背景|输入|要点|风格|称呼|内容|字数|情绪|状态|场景|是否|有没有|符合|检查)[^\n：:]{0,8}\**\s*[:：]/;
    const ECHO = /^\s*[-•·*]?\s*(?:时间|对方|用户上一条消息|用户上一句|用户最后一条消息|当前时间|最近消息|本条表达倾向)\s*[:：]/;
    const FINAL = /^[\s>#*\-•·]*\**\s*(?:最终(?:版本|回复|输出)?|成稿|定稿|正式回复|修改后|微调后|输出)\s*\**\s*[:：]\s*(.*)$/;
    // v4.2.5：Gemini 风格的「编号 Markdown 思考」：  1. **小标题:**  /  * 用户说：… / * 当前时间：… / * 语言：日语 / * Line 1: … / * 注意标点：…
    //   没有「自检：」这种标题行，旧规则认不出来。这里按「长相」认：一堆 N. **标题 / ** 标题 / * 项目 行，并且带着典型的思考关键词。
    //   三种写法都认：①≥2 条标题 + ≥2 条项目；②只有项目（≥4 条，≥2 条带关键词）；③1 条标题 + ≥3 条项目（≥2 条带关键词）。
    const NUMH = /^\s*\d{1,2}\s*[.．、)）]\s*\*\*/;
    const BOLDH = /^\s*(?:\d{1,2}\s*[.．、)）]\s*)?\*\*[^\n]*$/;
    const BULL = /^\s*[*\-•·]\s+\S/;
    const KEYW = /用[户戶](?:说|最后|最後|上一|刚|发|的|想|提|问)|当前时间|目前时间|语言\s*[:：]|注意标点|原文严禁|Line\s*\d+\s*[:：]|Draft|Constraint|Analy[sz]e|Final\s*(?:check|polish|output|decision|reply)|Persona|Thinking|Self-?correct|Language\s*:|Context\s*:|Tone\s*:|Request\b|Input\b|Output\b|思考|推理|草稿|自检|检查|分析|语气|人设|字数|标点|格式/i;
    function stripNumLeak(t) {
        t = String(t == null ? '' : t);
        const L = t.replace(/\r/g, '').split('\n'), ne = L.filter((x) => x.trim());
        if (ne.length < 4) return null;
        let nh = 0, nb = 0, nk = 0; const isR = L.map((x) => {
            if (!x.trim()) return false;
            if (NUMH.test(x) || BOLDH.test(x)) { nh++; if (KEYW.test(x)) nk++; return true; }
            if (BULL.test(x)) { nb++; if (KEYW.test(x.slice(0, 60))) nk++; return true; }
            return /^\s{3,}\S/.test(x);        // 缩进的续行也算思考的一部分
        });
        const ratio = isR.filter(Boolean).length / ne.length;
        const hit = (nh >= 2 && nb >= 2 && nk >= 1 && ratio >= 0.7) || (nb >= 4 && nh === 0 && nk >= 2 && ratio >= 0.85) || (nh === 1 && nb >= 3 && nk >= 2 && ratio >= 0.85);
        if (!hit) return null;
        for (let i = L.length - 1; i >= 0; i--) { const m = FINAL.exec(L[i]); if (m) { const rest = [m[1]].concat(L.slice(i + 1)).join('\n').trim(); if (rest) return rest; break; } }
        let last = -1; isR.forEach((r, i) => { if (r) last = i; });
        return L.slice(last + 1).join('\n').trim();      // 思考行之后还有正文就留正文；全是思考就是空（上层会提示「没有收到回复」，不会再发一堆气泡）
    }
    // 流式时：开头就像思考过程（「1. **…」「**…」「* 用户说…」）就先别往屏幕上画，等整段到齐再判断
    function leakStart(t) {
        const f = String(t == null ? '' : t).split('\n').find((x) => x.trim()); if (!f) return false;
        if (RULEBUL.test(f) && RULEKW.test(f)) return true;
        return /^\s*(?:\d{1,2}\s*[.．、)）]\s*)?\*\*/.test(f) || /^\s*[*\-•·]\s+(?:用[户戶]|当前时间|目前时间|语言|Line\s*\d|注意标点|\*\*)/i.test(f);
    }
    // v4.2.6：模型把「提示词里的规则」复述成 - 开头的条目发出来（如「- 纯线上聊天，不带动作描写、括号旁白。」「- 换行短句，1~4条短消息。」）。
    //   这种复述没有标题、没有冒号、也凑不够 4 条，上面的规则都认不出来，所以会变成一个个气泡。这里按「- 开头 + 带规则用语」直接删掉那几行。
    const RULEKW = /纯线上聊天|线上聊天|线下模式|不带动作|不要动作|动作描写|括号旁白|换行短句|短消息|单独占一行|不要出现空行|不要写成一大段|最高优先级|聊天格式|心声规则|人设优先|第一人称直接|只写说出口|纯文字对话|语气词|颜文字|表情包规则/;
    const RULEBUL = /^\s*[-•·*]\s*\S/;
    const RULESTRONG = /括号旁白|动作描写|换行短句|1\s*[~～\-到]\s*4\s*条|最高优先级|聊天格式/g;
    const NORM = (x) => String(x || '').replace(/[\s\-•·*,，。.！!？?、～~…「」“”"'（）()【】\[\]:：;；]/g, '');
    // sys：这次发给模型的完整提示词。「- 开头」的回复行，只要内容原样出现在提示词里，就一定是模型在念提示词（不管有没有规则用语）
    function stripRuleEcho(t, sys) {
        t = String(t == null ? '' : t);
        const ns = sys ? NORM(sys) : '';
        if (!ns && !RULEKW.test(t)) return t;
        const L = t.replace(/\r/g, '').split('\n'); let n = 0;
        const keep = L.filter((x) => {
            const s = x.trim(); if (!s) return true;
            const isB = RULEBUL.test(x);
            const bullet = isB && s.length <= 160 && (RULEKW.test(x) || (ns && NORM(s).length >= 6 && ns.indexOf(NORM(s)) >= 0));
            const strong = !isB && s.length <= 80 && ((s.match(RULESTRONG) || []).length >= 2);
            if (bullet || strong) { n++; return false; }
            return true;
        });
        if (!n) return t;
        return keep.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    function isEchoMsg(t) { t = String(t == null ? '' : t); return !!t.trim() && stripRuleEcho(t) === ''; }
    // 清理历史里已经存下来的「复述规则」气泡：留着它们，模型会把它们当成「我平时就这么说话」继续学（自我强化），所以一定要清掉。原文备份在 echoPurgeBackup。
    function purgeHistory() {
        try {
            if (typeof getChars !== 'function' || typeof saveChars !== 'function') return;
            const chars = getChars(); let n = 0, ch = 0; const bak = [];
            chars.forEach((c) => {
                if (!c || !Array.isArray(c.chatHistory)) return;
                const out = []; let up = c.memory && c.memory.upTo;
                c.chatHistory.forEach((m, i) => {
                    if (m && m.role === 'assistant' && typeof m.content === 'string' && !m.cmoney && !m.img && !m.gen) {
                        const cl = stripRuleEcho(m.content);
                        if (cl !== m.content) {
                            n++; bak.push({ who: c.name, t: m.content, ts: m.ts });
                            if (!cl) { if (typeof up === 'number' && i < up) up--; ch = 1; return; }
                            m.content = cl; ch = 1;
                        }
                    }
                    out.push(m);
                });
                if (ch) { c.chatHistory = out; if (c.memory && typeof up === 'number') c.memory.upTo = Math.max(0, up); }
            });
            if (n) {
                saveChars(chars);
                try { const o = JSON.parse(store.getItem('echoPurgeBackup') || '[]'); store.setItem('echoPurgeBackup', JSON.stringify(o.concat(bak).slice(-80))); } catch (e) { }
                try { window.toast && toast('已清理 ' + n + ' 条模型复述规则的消息'); } catch (e) { }
            }
        } catch (e) { }
    }
    setTimeout(function () { try { (window.storeReady || Promise.resolve()).then(function () { setTimeout(purgeHistory, 2500); }); } catch (e) { } }, 0);
    function stripCnLeak(t) {
        t = String(t == null ? '' : t);
        t = stripRuleEcho(t);
        if (t.length < 8 || !/[:：*]/.test(t)) return t;
        const num = stripNumLeak(t); if (num !== null) return num;
        if (!/[:：]/.test(t)) return t;
        const L = t.replace(/\r/g, '').split('\n');
        let hasHead = false, n = 0; const isR = L.map((x) => { const h = HEAD.test(x), r = h || BUL.test(x) || ECHO.test(x); if (h) hasHead = true; if (r) n++; return r; });
        if (!hasHead || n < 2) return t;                       // 要「有标题行 + 至少两条这种行」才认定为思考过程，避免误伤正常聊天
        // 1) 有「最终 / 成稿 / 输出：」→ 取最后一个之后的内容
        for (let i = L.length - 1; i >= 0; i--) { const m = FINAL.exec(L[i]); if (m) { const rest = [m[1]].concat(L.slice(i + 1)).join('\n').trim(); if (rest) return rest; break; } }
        // 2) 否则：取最后一条思考行之后的内容；没有就取第一条思考行之前的内容
        let first = -1, last = -1; isR.forEach((r, i) => { if (r) { if (first < 0) first = i; last = i; } });
        const after = L.slice(last + 1).join('\n').trim(); if (after) return after;
        return L.slice(0, first).join('\n').trim();
    }
    window.XV37 = window.XV37 || {}; window.XV37.stripCnLeak = stripCnLeak; window.XV37.stripNumLeak = stripNumLeak; window.XV37.leakStart = leakStart; window.XV37.stripRuleEcho = stripRuleEcho; window.XV37.isEchoMsg = isEchoMsg; window.XV37.purgeHistory = purgeHistory;
})();

// ---- v4.2.5：把「思考过程外泄」的过滤放到最底下的接口返回处，所有走接口的功能（真心话 / 通话 / 默契问答 / 朋友圈 / 私信…）都受保护，不只是聊天 ----
(function () {
    'use strict';
    const _af = window.apiFetch;
    if (typeof _af !== 'function' || _af._v425) return;
    const w = async function (url, init) {
        const r = await _af.apply(this, arguments);
        try {
            if (!r || !r.ok || !/json/i.test(r.headers.get('content-type') || '')) return r;
            let body = null; try { body = JSON.parse(init && init.body); } catch (e) { return r; }
            if (!body || !body.messages || body.stream) return r;
            const txt = await r.clone().text();
            if (!/\*\*|\\n\s*[*•\-·]\s/.test(txt)) return r;
            const j = JSON.parse(txt), m = j && j.choices && j.choices[0] && j.choices[0].message;
            if (!m || typeof m.content !== 'string' || !window.XV37 || !XV37.stripNumLeak) return r;
            const c2 = XV37.stripNumLeak(m.content); if (c2 === null || c2 === m.content) return r;
            m.content = c2;
            return new Response(JSON.stringify(j), { status: r.status, statusText: r.statusText, headers: { 'Content-Type': 'application/json' } });
        } catch (e) { return r; }
    };
    w._v425 = 1; window.apiFetch = w;
})();
