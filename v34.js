/* v34.js —— 线上聊天「心声」（v3.5 重做）
 * 开了以后，TA 每次回复都会带一句没说出口的想法：
 *   · 气泡下面是一枚线条小图标（心 + 思绪的小圆点），点开才看（也可以设成一直显示）
 *   · 展开样式三选一：便签 / 云朵 / 小字，字体、字号、字间距都能自己调（设置 → 心声外观）
 * 做法：让 AI 在回复末尾加 [心声:…]，显示前把标签剥掉，存到这条消息的 thought 字段里；不会混进正文，也不会当成聊天内容再喂回给 AI。 */
(function () {
    'use strict';
    const K = 'thoughtOn', CK = 'thoughtCfg';
    const DEF = { mode: 'tap', skin: 'note', font: '', size: 13, space: 0.3, type: 1, fill: 1 };
    const on = () => store.getItem(K) === '1';
    const cfg = () => { try { return Object.assign({}, DEF, JSON.parse(store.getItem(CK) || '{}')); } catch (e) { return Object.assign({}, DEF); } };
    const saveCfg = (c) => { try { store.setItem(CK, JSON.stringify(c)); } catch (e) { } };
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

    // ---------- 标签的剥离 / 提取（括号要配对：[心声:他说（笑）…] 里的「）」不会把标签提前截断） ----------
    const PAIRS = [['\\[', '\\]'], ['［', '］'], ['【', '】'], ['\\(', '\\)'], ['（', '）']];
    const RE_ALL = new RegExp(PAIRS.map((p) => p[0] + '\\s*心[声聲]\\s*[:：]([\\s\\S]*?)' + p[1]).join('|'), 'g');
    const RE_TAIL = /[\[［【(（]\s*心[声聲][^\]］】)）]*$/;   // 流式输出时还没写完的半截标签
    function strip(t) {
        t = String(t == null ? '' : t); if (window.stripThink) t = window.stripThink(t); if (!/心[声聲]/.test(t)) return t;
        return t.replace(RE_ALL, '').replace(RE_TAIL, '').replace(/\n{3,}/g, '\n\n').trimEnd();
    }
    function pick(t) {
        const re = new RegExp(RE_ALL.source, 'g'); let m, last = ''; t = window.stripThink ? window.stripThink(String(t || '')) : String(t || '');
        while ((m = re.exec(t))) { for (let i = 1; i < m.length; i++) if (m[i] != null) { last = m[i]; break; } }
        return String(last).trim().slice(0, 300);
    }
    function rule() {
        let extra = ''; try { const u = String(store.getItem('thoughtRule') || '').trim().slice(0, 200); if (u) extra = '\n【心声的额外要求（我自己写的，照着写）】' + u; } catch (e) { }
        return '\n\n【心声（必须执行，优先级和上面的线上格式同级）】你每一次回复，无论回了几条、多短，最后都要另起一行，写一句你此刻没说出口的真实想法，格式严格是 [心声:……]（半角方括号，第一人称，一两句话，40字以内，可以和嘴上说的不一样，符合你的性格）。这一行是系统要读取的标签，不算旁白、不算动作描写，不会显示在聊天气泡里，所以一定要写。正文里不要提到「心声」两个字。\n【说出口的话 和 心里想的话，必须分开】正文的每一条消息都是直接发给我看的，称呼我只能用「你」（保持你自己的说话习惯）；凡是自言自语、琢磨我、用「她/他」指我、带「难道/不对/该不会」这类自己嘀咕的句子，只能写进 [心声:…]，绝对不能单独做成一条消息发出来。心声要写正文里没说的东西（真实情绪、顾虑、打算），不要把上面已经说过的话换个说法再重复一遍。\n示例：\n（正文第一条）\n（正文第二条）\n[心声:其实有点想你，但不好意思说]' + extra;
    }
    // 模型有时会把心声写成正文最后一条（没带标签）：认出来，挪进心声，不当消息发出去
    const SECOND = /[你您妳泥]/, THIRD_ANY = /[她他]/;
    const RECENT = new Map();
    function userPron(cid) { try { const p = (typeof myGenderInfo === 'function' ? myGenderInfo(cid && typeof getChar === 'function' ? getChar(cid) : null) : {}).p; return p === '她' || p === '他' ? p : ''; } catch (e) { return ''; } }
    function looksInner(t, cid) {
        t = String(t || '').trim(); if (t.length < 6 || t.length > 90 || /^[\[［【]/.test(t)) return false;
        if (SECOND.test(t)) return false;
        const p = userPron(cid), hasHer = p ? t.indexOf(p) >= 0 : THIRD_ANY.test(t);
        if (!hasHer) return false;
        return /^(不对|奇怪|难道|该不会|完了|糟了|等等|她怎么|他怎么|她是不是|他是不是|她到底|他到底)/.test(t) || /(难道|该不会|是不是发现|是不是看出|怎么这么(?:笃定|确定)|心里|暗想|嘀咕)/.test(t);
    }
    function dropLeak(segs, raw, cid) {
        try {
            if (!on() || !Array.isArray(segs) || segs.length < 2) return segs;
            const last = segs[segs.length - 1];
            if (typeof last !== 'string' || !looksInner(last, cid)) return segs;
            RECENT.set(String(raw), last.trim()); if (RECENT.size > 6) RECENT.delete(RECENT.keys().next().value);
            return segs.slice(0, -1);
        } catch (e) { return segs; }
    }
    function leakOf(raw) { return RECENT.get(String(raw)) || ''; }
    // 上一条没说出口的话：只当心情背景带给 TA（v86：只带最近 1 条、3 小时内；明确禁止照抄——以前带 2 条 + 12 小时，flash 这类模型会整句抄下来，每条消息的心声都一样）
    function recent(c) {
        try {
            if (!on() || !c || !c.chatHistory) return '';
            const now = Date.now();
            for (let i = c.chatHistory.length - 1; i >= 0; i--) {
                const m = c.chatHistory[i]; if (!m || m.role !== 'assistant' || typeof m.thought !== 'string' || !m.thought) continue;
                if (now - (m.ts || 0) > 3 * 36e5) return '';
                return '\n\n【你上一轮心里想的（旧的，只有你自己知道，我看不到）】' + m.thought.slice(0, 60) + '\n这只是上一轮的心情背景。这一轮的 [心声:…] 必须针对我刚刚说的这句话，写一条全新的、内容不同的想法；绝对不要照抄、改写或续写上面这一条。';
            }
            return '';
        } catch (e) { return ''; }
    }
    // 防重复：和最近几条心声太像（整句相同 / 大部分字相同）就算重复
    const norm = (t) => String(t || '').replace(/[\s，。！？、,.!?~…「」“”"'（）()\[\]【】:：;；—\-]/g, '');
    function similar(a, b) {
        a = norm(a); b = norm(b); if (!a || !b) return false; if (a === b) return true;
        const sh = a.length < b.length ? a : b, lg = sh === a ? b : a; if (sh.length >= 8 && lg.indexOf(sh) >= 0) return true;
        const bg = (x) => { const o = new Set(); for (let i = 0; i < x.length - 1; i++) o.add(x.substr(i, 2)); return o; };
        const A = bg(a), B = bg(b); if (!A.size || !B.size) return false; let n = 0; A.forEach((k) => { if (B.has(k)) n++; });
        return n / (A.size + B.size - n) >= 0.55;
    }
    function recentThoughts(c, skipIdx, n) {
        const out = []; const h = (c && c.chatHistory) || [];
        for (let i = h.length - 1; i >= 0 && out.length < n; i--) { if (i === skipIdx) continue; const m = h[i]; if (m && m.role === 'assistant' && typeof m.thought === 'string' && m.thought) out.push(m.thought); }
        return out;
    }

    // ---------- 线条图标：心 + 飘起来的两个小圆点（一直是描边，不填色） ----------
    const ICON = (n) => '<svg class="xth-ic" viewBox="0 0 24 24" width="' + (n || 15) + '" height="' + (n || 15) + '" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 19.5s-5.6-3.4-5.6-7.8a3.1 3.1 0 0 1 5.6-1.9 3.1 3.1 0 0 1 5.6 1.9c0 4.4-5.6 7.8-5.6 7.8z"/><path d="M18.2 9.2a3.6 3.6 0 0 1 0 5"/><path d="M20.9 7a7 7 0 0 1 0 9.4"/></svg>';

    // ---------- 字体 ----------
    const STACKS = {
        kai: '"Kaiti SC","STKaiti","KaiTi","楷体","LXGW WenKai",serif',
        song: '"Songti SC","STSong","SimSun","Noto Serif SC",serif',
        hand: '"Bradley Hand","Segoe Script","Yuppy SC","Xingkai SC","Comic Sans MS",cursive',
        round: '"Yuanti SC","Hiragino Maru Gothic ProN","M PLUS Rounded 1c","PingFang SC",sans-serif',
        mono: 'ui-monospace,"SF Mono",Menlo,Consolas,monospace'
    };
    const SYS_FALLBACK = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
    let fontToken = 0;
    function idbGet(id) {
        return new Promise((res) => {
            try {
                const r = indexedDB.open('xsj-fonts', 1);
                r.onsuccess = () => { try { const q = r.result.transaction('f').objectStore('f').get(id); q.onsuccess = () => res(q.result); q.onerror = () => res(null); } catch (e) { res(null); } };
                r.onerror = () => res(null);
            } catch (e) { res(null); }
        });
    }
    async function loadLibFont(f) {   // f 来自 XFonts.list()（内置在线字体 / 自己导入的字体文件或链接）
        try {
            if (f.type === 'file') { const rec = await idbGet(f.id); if (!rec) return false; const face = new FontFace(f.family, rec.buf); await face.load(); document.fonts.add(face); return true; }
            if (f.type === 'font') { const face = new FontFace(f.family, 'url(' + f.url + ')'); await face.load(); document.fonts.add(face); return true; }
            if (f.css) {
                const list = (window.XFonts && XFonts.sources) ? XFonts.sources(f) : [f.css], t0 = Date.now();
                for (const url of list) {
                    if (Date.now() - t0 > 30000) break;
                    document.querySelectorAll('link[data-xth-font]').forEach((l) => l.remove());   // 只留这一个，省内存
                    const okLink = await new Promise((res) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; l.setAttribute('data-xth-font', f.id); l.onload = () => res(true); l.onerror = () => { l.remove(); res(false); }; document.head.appendChild(l); setTimeout(() => res(false), 7000); });
                    if (!okLink) continue;
                    let got = []; try { got = await Promise.race([document.fonts.load('16px "' + f.family + '"', 'Aa你好心声'), new Promise((r) => setTimeout(() => r(null), 8000))]); } catch (e) { got = null; }
                    if (got && got.length) return true;
                }
                document.querySelectorAll('link[data-xth-font]').forEach((l) => l.remove());
                return false;
            }
            return true;
        } catch (e) { return false; }
    }
    async function applyCfg() {
        const c = cfg(), r = document.documentElement, my = ++fontToken;
        r.style.setProperty('--xth-size', c.size + 'px');
        r.style.setProperty('--xth-ls', c.space + 'px');
        let fam = 'inherit';
        if (STACKS[c.font]) fam = STACKS[c.font];
        else if (/^lib:/.test(c.font || '')) {
            const id = c.font.slice(4), list = (window.XFonts && XFonts.list && XFonts.list()) || [], f = list.find((x) => x.id === id);
            if (f) { const ok = await loadLibFont(f); if (my !== fontToken) return; fam = ok ? '"' + f.family + '",' + SYS_FALLBACK : 'inherit'; }
        }
        if (my === fontToken) r.style.setProperty('--xth-font', fam);
        return fam !== 'inherit' || !/^lib:/.test(c.font || '');
    }

    // ---------- 展开的卡片 ----------
    function typeInto(el, text) {
        el.textContent = ''; const arr = Array.from(text), step = Math.max(14, Math.min(40, Math.round(1500 / Math.max(1, arr.length)))); let i = 0;
        el.classList.add('typing');
        const tm = setInterval(() => { if (!el.isConnected) { clearInterval(tm); return; } el.textContent += arr[i++] || ''; if (i >= arr.length) { clearInterval(tm); el.classList.remove('typing'); } }, step);
        el._tm = tm;
    }
    const PEN = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
    function makeCard(text, animate, editable) {
        const c = cfg(), d = document.createElement('div');
        d.className = 'xth-card sk-' + c.skin;
        d.innerHTML = '<div class="xth-hd">' + ICON(12) + '<span>心声</span>' + (editable ? '<button type="button" class="xth-ed" aria-label="修改心声" title="修改心声">' + PEN + '</button>' : '') + '</div><div class="xth-tx"></div>';
        const tx = d.querySelector('.xth-tx');
        if (animate && c.type) typeInto(tx, text); else tx.textContent = text;
        return d;
    }
    // 把改好的心声存回这条消息（空 = 删掉这条心声）
    function saveThought(el, oldText, nv) {
        try {
            const cs = getChars(), c = cs.find((x) => x.id === currentChatCharId); if (!c || !c.chatHistory) return false;
            let i = +el.getAttribute('data-idx'); let m = c.chatHistory[i];
            if (!m || m.role !== 'assistant' || m.thought !== oldText) { i = c.chatHistory.findIndex((x) => x && x.role === 'assistant' && x.thought === oldText); m = c.chatHistory[i]; }
            if (!m) return false;
            if (nv) m.thought = nv; else delete m.thought;
            saveChars(cs); return true;
        } catch (e) { return false; }
    }
    function decorate(el, text, fresh) {
        if (!el || !text || el.querySelector('.xth-btn')) return;
        const w = el.querySelector('.bubble-wrapper') || el, tm = w.querySelector('.bubble-time'), c = cfg();
        const b = document.createElement('button'); b.type = 'button'; b.className = 'xth-btn' + (fresh ? ' xth-new' : ''); b.innerHTML = ICON(15);
        b.title = '看 TA 的心声'; b.setAttribute('aria-label', '心声');
        const bar = document.createElement('div'); bar.className = 'xth-bar'; bar.appendChild(b);
        const anchor = w.querySelector('.bubble, .msg-card');
        if (anchor && anchor.parentNode === w) anchor.insertAdjacentElement('afterend', bar); else if (tm) tm.insertAdjacentElement('beforebegin', bar); else w.appendChild(bar);
        const place = (card) => bar.insertAdjacentElement('afterend', card);
        const reveal = (card) => { const go = () => { try { if (card.isConnected) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { } }; requestAnimationFrame(go); setTimeout(go, 420); setTimeout(go, 1700); };
        const editable = !!el.getAttribute('data-idx') && !currentGroupId;
        const open = (animate) => {
            const card = makeCard(text, animate, editable); place(card); b.classList.add('on'); b.classList.remove('xth-new'); if (animate) reveal(card);
            const ed = card.querySelector('.xth-ed'); if (!ed) return;
            ed.onclick = (e) => {
                e.stopPropagation(); const tx = card.querySelector('.xth-tx'); if (!tx || card.querySelector('.xth-ta')) return;
                if (card._tm) clearInterval(card._tm); tx.classList.remove('typing'); tx.textContent = text;
                const old = text, box = document.createElement('div'); box.className = 'xth-edbox';
                box.innerHTML = '<textarea class="xth-ta" maxlength="300" rows="3" placeholder="写下 TA 此刻没说出口的话（留空保存 = 删除这条心声）"></textarea><div class="xth-eda"><button type="button" class="ghost">取消</button><button type="button" class="ok">保存</button></div>';
                tx.style.display = 'none'; tx.insertAdjacentElement('afterend', box);
                const ta = box.querySelector('textarea'); ta.value = old; try { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e2) { }
                const back = () => { box.remove(); tx.style.display = ''; };
                box.querySelector('.ghost').onclick = (e3) => { e3.stopPropagation(); back(); };
                box.querySelector('.ok').onclick = (e3) => {
                    e3.stopPropagation(); const nv = ta.value.replace(/\s*\n+\s*/g, ' ').trim().slice(0, 300);
                    if (!saveThought(el, old, nv)) { try { uiAlert('没改成功，再试一次'); } catch (e4) { } return; }
                    if (!nv) { close(); bar.remove(); return; }
                    text = nv; tx.textContent = nv; back();
                };
            };
        };
        const close = () => { const old = w.querySelector('.xth-card'); if (old) { if (old._tm) clearInterval(old._tm); old.remove(); } b.classList.remove('on'); };
        b.onclick = (e) => { e.stopPropagation(); if (w.querySelector('.xth-card')) close(); else open(true); };
        if (c.mode === 'always') open(!!fresh);
    }
    // 模型没按格式写心声时（很多模型会漏），悄悄补一次：单独请求一句，不占聊天记录
    const filling = {};
    async function fill(charId, avoid) {
        if (filling[charId] || typeof callPersona !== 'function') return;
        let key = null;
        try {
            const c = getChar(charId); if (!c || !c.chatHistory || c.offline) return;   // 线下面对面没有「微信回复」，不补心声
            const h = c.chatHistory; let i = h.length - 1; while (i >= 0 && (h[i].role !== 'assistant' || h[i].recv)) i--;
            if (i < 0 || h[i].thought || h[i].recalled || /^\[(?:表情包|图片|语音消息)/.test(String(h[i].content))) return;
            key = h[i].ts; let j = i; while (j > 0 && h[j - 1].role === 'assistant') j--;
            const said = h.slice(j, i + 1).map((m) => String(m.content)).join(' / ').slice(0, 300);
            let u = ''; for (let k = j - 1; k >= 0; k--) if (h[k].role === 'user') { u = String(h[k].content).slice(0, 120); break; }
            filling[charId] = 1;
            let t = await callPersona(charId, '【心声】刚才我对你说：「' + (u || '（没说什么）') + '」，你在微信上回了我：「' + said + '」。现在请写一句你此刻没说出口的真实想法（第一人称，40字以内，可以和嘴上说的不一样，符合你的性格）。必须针对我刚说的这句话，不要和你之前的心声重复' + ((avoid && avoid.length) ? '（不要再写这些：' + avoid.map((x) => '「' + String(x).slice(0, 40) + '」').join('') + '）' : '') + '。只输出这句话本身，不要加括号、标签、引号和解释。', 1.0);
            t = String(window.stripThink ? window.stripThink(t) : t).replace(/^[\s"“「\[［【(（]+|[\s"”」\]］】)）]+$/g, '').replace(/^心声\s*[:：]\s*/, '').replace(/\s*\n+\s*/g, ' ').trim().slice(0, 120);
            if (!t) return;
            const cs = getChars(), cc = cs.find((x) => x.id === charId); if (!cc) return;
            const idx = cc.chatHistory.findIndex((m) => m.role === 'assistant' && m.ts === key && !m.thought); if (idx < 0) return;
            if (recentThoughts(cc, idx, 4).some((x) => similar(x, t))) return;   // 补出来的还是重复的：宁可这条没有心声
            cc.chatHistory[idx].thought = t; saveChars(cs);
            if (charId === currentChatCharId && !currentGroupId) { const el = document.querySelector('#chatBox [data-idx="' + idx + '"]'); if (el) decorate(el, t, true); }
        } catch (e) { } finally { filling[charId] = 0; }
    }
    function attach(charId, raw) {
        if (!on()) return;
        try { const c0 = getChar(charId); if (c0 && c0.offline) return; } catch (e) { }   // 线下面对面不要心声：以前线下回复后会偷偷补一条，气泡下多出一行，头像就从下面跳到上面
        const th = pick(raw) || leakOf(raw); if (!th) { if (cfg().fill) fill(charId); return; }
        try {
            const cs = getChars(), c = cs.find((x) => x.id === charId); if (!c || !c.chatHistory) return;
            let i = c.chatHistory.length - 1; while (i >= 0 && c.chatHistory[i].role !== 'assistant') i--;
            if (i < 0) return;
            const prev = recentThoughts(c, i, 4);
            if (prev.some((x) => similar(x, th))) { if (cfg().fill) fill(charId, prev); return; }   // 模型把上一条心声又抄了一遍：丢掉，重新单独要一条不一样的
            c.chatHistory[i].thought = th; saveChars(cs);
            if (charId === currentChatCharId && !currentGroupId) { const el = document.querySelector('#chatBox [data-idx="' + i + '"]'); if (el) decorate(el, th, true); }
        } catch (e) { }
    }
    window.XThought = { on: on, strip: strip, rule: rule, attach: attach, decorate: decorate, cfg: cfg, icon: ICON, dropLeak: dropLeak, recent: recent };

    // ---------- 样式 ----------
    const st = document.createElement('style');
    st.textContent = [
        '.xth-btn{border:none;background:none;padding:0;margin:0 0 0 4px;width:22px;height:22px;line-height:1;cursor:pointer;color:var(--theme-color,#e8a0b8);opacity:.72;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;vertical-align:middle;transition:opacity .2s,background .2s,transform .12s}',
        '.xth-btn svg{display:block}.xth-btn:active{transform:scale(.86)}',
        '.xth-btn.on{opacity:1;background:color-mix(in srgb,var(--theme-color,#e8a0b8) 16%,transparent)}',
        '.xth-btn.xth-new{opacity:1;animation:xthPulse 1.8s ease-out 3}',
        '@keyframes xthPulse{0%{box-shadow:0 0 0 0 color-mix(in srgb,var(--theme-color,#e8a0b8) 55%,transparent)}100%{box-shadow:0 0 0 9px transparent}}',
        '@keyframes xthIn{from{opacity:0;transform:translateY(-5px) scale(.97)}to{opacity:1;transform:none}}',
        '.xth-card{position:relative;box-sizing:border-box;align-self:flex-start;margin:6px 0 3px;max-width:100%;font-family:var(--xth-font,inherit);font-size:var(--xth-size,13px);letter-spacing:var(--xth-ls,.3px);line-height:1.7;color:var(--theme-dark,#333);word-break:break-word;animation:xthIn .3s cubic-bezier(.2,.8,.2,1)}',
        '.xth-hd{display:flex;align-items:center;gap:4px;font-family:var(--app-font,inherit);font-size:11px;letter-spacing:.14em;opacity:.85;margin-bottom:2px;color:color-mix(in srgb,var(--theme-color,#c9739a) 55%,var(--theme-dark,#333))}',
        '.xth-hd svg{width:12px;height:12px}',
        '.xth-ed{border:none;background:none;padding:2px 3px;margin-left:2px;cursor:pointer;color:inherit;opacity:.55;display:inline-flex;border-radius:6px}.xth-ed svg{width:13px;height:13px}.xth-ed:active{opacity:1}',
        '.xth-edbox{margin-top:4px}.xth-ta{display:block;width:100%;box-sizing:border-box;min-width:220px;resize:none;border:1px solid color-mix(in srgb,var(--theme-color,#e8a0b8) 40%,transparent);border-radius:10px;padding:7px 9px;background:var(--card-bg,#fff);color:var(--text-main,#333);font:inherit;font-size:max(16px,var(--xth-size,13px));line-height:1.6;outline:none}',
        '.xth-eda{display:flex;gap:8px;justify-content:flex-end;margin-top:6px}.xth-eda button{border:none;border-radius:999px;padding:5px 14px;font-size:13px;cursor:pointer;background:var(--theme-color,#e8a0b8);color:var(--send-fg,#fff)}.xth-eda button.ghost{background:rgba(128,128,128,.16);color:inherit}',
        '.xth-tx{white-space:pre-wrap}.xth-tx.typing::after{content:"";display:inline-block;width:1.5px;height:1em;margin-left:2px;vertical-align:-.12em;background:currentColor;opacity:.6;animation:xthBlink .8s steps(2) infinite}',
        '@keyframes xthBlink{50%{opacity:0}}',
        /* 便签 */
        '.xth-card.sk-note{padding:8px 13px 9px 15px;border-radius:5px 16px 16px 16px;background:color-mix(in srgb,var(--theme-color,#e8a0b8) 11%,var(--card-bg,#fff));border:1px solid color-mix(in srgb,var(--theme-color,#e8a0b8) 26%,transparent);box-shadow:0 5px 16px color-mix(in srgb,var(--theme-color,#e8a0b8) 14%,transparent)}',
        '.xth-card.sk-note::before{content:"";position:absolute;left:0;top:9px;bottom:9px;width:3px;border-radius:3px;background:var(--theme-color,#e8a0b8);opacity:.7}',
        /* 云朵（想法气泡，左上角拖着两个小圆圈） */
        '.xth-card.sk-cloud{margin-top:15px;padding:9px 15px 10px;border-radius:20px;background:color-mix(in srgb,var(--card-bg,#fff) 82%,var(--theme-color,#e8a0b8) 10%);border:1.5px solid color-mix(in srgb,var(--theme-color,#e8a0b8) 38%,transparent)}',
        '.xth-card.sk-cloud::before,.xth-card.sk-cloud::after{content:"";position:absolute;border-radius:50%;background:var(--card-bg,#fff);border:1.5px solid color-mix(in srgb,var(--theme-color,#e8a0b8) 38%,transparent)}',
        '.xth-card.sk-cloud::before{width:8px;height:8px;left:14px;top:-11px}.xth-card.sk-cloud::after{width:4.5px;height:4.5px;left:8px;top:-17px}',
        /* 小字（脚注，只有一条细线） */
        '.xth-card.sk-foot{padding:1px 0 1px 11px;border-left:1.5px solid color-mix(in srgb,var(--theme-color,#e8a0b8) 60%,transparent);opacity:.92}',
        '@media (prefers-reduced-motion:reduce){.xth-card,.xth-btn.xth-new{animation:none}}',
        /* 设置面板 */
        '.xth-ov{position:absolute;inset:0;z-index:960;background:rgba(0,0,0,.38);display:flex;align-items:flex-end;animation:xthFade .2s}',
        '@keyframes xthFade{from{opacity:0}}',
        '.xth-sheet{width:100%;max-height:88%;overflow-y:auto;-webkit-overflow-scrolling:touch;box-sizing:border-box;background:var(--card-bg,#fff);color:var(--text-main,#333);border-radius:22px 22px 0 0;padding:16px 18px calc(22px + env(safe-area-inset-bottom,0px))}',
        '.xth-sheet h3{margin:0 0 12px;font-size:16px;text-align:center;font-weight:600}',
        '.xth-pv{padding:12px 10px 8px;margin-bottom:12px;border-radius:14px;background:var(--bg-color,#f6f2f4);display:flex;flex-direction:column;align-items:flex-start;min-height:62px}',
        '.xth-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;font-size:14px;border-top:.5px solid var(--border-color,rgba(128,128,128,.2))}',
        '.xth-row>span:first-child{flex:none}.xth-row select{flex:1 1 auto;min-width:0;max-width:62%;padding:7px 8px;border-radius:10px;border:.5px solid var(--border-color,#ccc);background:var(--bg-color,#fff);color:var(--text-main,#333);font-size:13px}',
        '.xth-row input[type=range]{flex:1 1 auto;min-width:0;max-width:56%;-webkit-appearance:none;appearance:none;height:4px;border-radius:4px;background:color-mix(in srgb,var(--theme-color,#e8a0b8) 35%,transparent);outline:none}.xth-row input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:22px;height:22px;border-radius:50%;background:var(--theme-color,#e8a0b8);border:2px solid var(--card-bg,#fff);box-shadow:0 1px 5px rgba(0,0,0,.25)}.xth-row input[type=range]::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:var(--theme-color,#e8a0b8);border:2px solid var(--card-bg,#fff)}.xth-row b{font-weight:400;font-size:12px;opacity:.65;min-width:34px;text-align:right}',
        '.xth-seg{display:flex;gap:4px;flex:1 1 auto;justify-content:flex-end}.xth-seg button{flex:0 1 auto;border:1px solid var(--border-color,#ddd);background:none;color:inherit;padding:6px 11px;border-radius:999px;font-size:13px;cursor:pointer}',
        '.xth-seg button.on{background:var(--theme-color,#e8a0b8);border-color:transparent;color:var(--send-fg,#fff);font-weight:600}',
        '.xth-foot{display:flex;gap:10px;margin-top:12px}.xth-foot button{flex:1;padding:11px;border:none;border-radius:14px;font-size:15px;cursor:pointer;background:var(--theme-color,#e8a0b8);color:var(--send-fg,#fff);font-weight:600}.xth-foot button.ghost{background:rgba(128,128,128,.14);color:inherit;font-weight:400}',
        '.xth-hint{font-size:12px;opacity:.6;margin:6px 2px 0;line-height:1.6}'
    ].join('');
    document.head.appendChild(st);

    // ---------- 「心声外观」面板 ----------
    function openSheet() {
        if (document.getElementById('xthSheet')) return;
        let c = cfg(); const host = document.querySelector('.phone') || document.body;
        const ov = document.createElement('div'); ov.className = 'xth-ov'; ov.id = 'xthSheet';
        const lib = (window.XFonts && XFonts.list && XFonts.list()) || [];
        const fontOpts = '<option value="">跟随小手机的字体</option><option value="kai">楷体</option><option value="song">宋体（衬线）</option><option value="hand">手写感</option><option value="round">圆体</option><option value="mono">等宽</option>'
            + (lib.length ? '<optgroup label="我的字体库（设置 → 字体 里的字体）">' + lib.map((f) => '<option value="lib:' + esc(f.id) + '">' + esc(f.name || f.family) + '</option>').join('') + '</optgroup>' : '');
        const seg = (k, arr) => '<div class="xth-seg" data-k="' + k + '">' + arr.map((a) => '<button type="button" data-v="' + a[0] + '">' + a[1] + '</button>').join('') + '</div>';
        ov.innerHTML = '<div class="xth-sheet"><h3>心声外观</h3><div class="xth-pv" id="xthPv"></div>'
            + '<div class="xth-row"><span>显示方式</span>' + seg('mode', [['tap', '点开才看'], ['always', '一直显示']]) + '</div>'
            + '<div class="xth-row"><span>样式</span>' + seg('skin', [['note', '便签'], ['cloud', '云朵'], ['foot', '小字']]) + '</div>'
            + '<div class="xth-row"><span>字体</span><select id="xthFont">' + fontOpts + '</select></div>'
            + '<div class="xth-row"><span>字号</span><input type="range" id="xthSize" min="11" max="18" step="1"><b id="xthSizeV"></b></div>'
            + '<div class="xth-row"><span>字间距</span><input type="range" id="xthSp" min="0" max="2" step="0.1"><b id="xthSpV"></b></div>'
            + '<div class="xth-row"><span>逐字浮现动画</span><input type="checkbox" class="ios-switch" id="xthType"></div>'
            + '<div class="xth-row"><span>TA 漏写时自动补一句（多一次请求）</span><input type="checkbox" class="ios-switch" id="xthFill"></div>'
            + '<div class="xth-row" style="display:block"><span style="display:block;margin-bottom:6px">心声的额外要求（可选）</span><textarea id="xthRule" maxlength="200" rows="2" style="width:100%;box-sizing:border-box;resize:none;border:.5px solid var(--border-color,#ccc);border-radius:10px;padding:7px 9px;background:var(--bg-color,#fff);color:var(--text-main,#333);font:inherit;font-size:16px" placeholder="比如：更俏皮一点 / 多写一点吃醋的小心思 / 偶尔用英文"></textarea></div>'
            + '<p class="xth-hint">想用更多字体：先在「主题 → 字体」里导入或下载，这里就能选到。在线字体第一次加载需要几秒。</p>'
            + '<div class="xth-foot"><button type="button" class="ghost" id="xthReset">恢复默认</button><button type="button" id="xthOk">完成</button></div></div>';
        host.appendChild(ov);
        const $ = (s) => ov.querySelector(s);
        const paint = () => {
            ov.querySelectorAll('.xth-seg').forEach((g) => g.querySelectorAll('button').forEach((b) => b.classList.toggle('on', c[g.dataset.k] === b.dataset.v)));
            $('#xthFont').value = c.font || ''; if ($('#xthFont').value !== (c.font || '')) $('#xthFont').value = '';
            $('#xthSize').value = c.size; $('#xthSizeV').textContent = c.size + 'px'; $('#xthSp').value = c.space; $('#xthSpV').textContent = (+c.space).toFixed(1) + 'px'; $('#xthType').checked = !!c.type; $('#xthFill').checked = !!c.fill;
            const pv = $('#xthPv'); pv.innerHTML = ''; const card = makeCard('其实我一直在等你的消息，只是不好意思先开口。', false); pv.appendChild(card);
        };
        const commit = () => { saveCfg(c); applyCfg().then((ok) => { if (ok === false) { try { uiAlert('这个字体没加载出来（多半是网络连不上字体服务器），先用小手机默认字体显示。可以换「系统自带」字体，或先在设置→字体里导入字体文件。', 6000); } catch (e) { } } const pv = $('#xthPv'); if (pv) { const old = pv.querySelector('.xth-card'); if (old) old.className = 'xth-card sk-' + c.skin; } }); };
        ov.querySelectorAll('.xth-seg button').forEach((b) => b.onclick = () => { c[b.parentNode.dataset.k] = b.dataset.v; paint(); commit(); });
        $('#xthFont').onchange = (e) => { c.font = e.target.value; commit(); };
        $('#xthSize').oninput = (e) => { c.size = +e.target.value; $('#xthSizeV').textContent = c.size + 'px'; commit(); };
        $('#xthSp').oninput = (e) => { c.space = +e.target.value; $('#xthSpV').textContent = c.space.toFixed(1) + 'px'; commit(); };
        $('#xthType').onchange = (e) => { c.type = e.target.checked ? 1 : 0; commit(); };
        $('#xthFill').onchange = (e) => { c.fill = e.target.checked ? 1 : 0; commit(); };
        $('#xthRule').value = store.getItem('thoughtRule') || ''; $('#xthRule').oninput = (e) => store.setItem('thoughtRule', e.target.value.slice(0, 200));
        $('#xthReset').onclick = () => { c = Object.assign({}, DEF); paint(); commit(); };
        const close = () => { ov.remove(); try { if (window.renderChatMessages && typeof currentChatCharId !== 'undefined' && currentChatCharId) renderChatMessages(); } catch (e) { } };
        $('#xthOk').onclick = close; ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
        paint();
    }
    window.openThoughtSheet = openSheet;

    function build() {
        const anchor = document.getElementById('chatSplitToggle'); if (!anchor || document.getElementById('thoughtToggle')) return;
        const row = anchor.closest('.cell-item'); if (!row) return;
        const d = document.createElement('div'); d.className = 'cell-item'; d.innerHTML = '<span>线上聊天显示 TA 的心声（点气泡下的小图标展开）</span><input type="checkbox" id="thoughtToggle" class="ios-switch">';
        const d2 = document.createElement('div'); d2.className = 'cell-item'; d2.style.cursor = 'pointer'; d2.innerHTML = '<span>心声外观（样式 / 字体 / 字号）</span><span class="cell-arrow">›</span>'; d2.onclick = openSheet;
        row.parentNode.insertBefore(d, row.nextSibling); d.parentNode.insertBefore(d2, d.nextSibling);
        const t = document.getElementById('thoughtToggle'); t.checked = on(); t.onchange = () => store.setItem(K, t.checked ? '1' : '0');
    }
    const boot = () => { applyCfg(); build(); const sa = document.getElementById('settingsApp'); if (sa) new MutationObserver(build).observe(sa, { attributes: true, attributeFilter: ['class'] }); };
    if (window.storeReady && window.storeReady.then) window.storeReady.then(boot, boot); else boot();
})();
