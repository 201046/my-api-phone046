/* v35.js —— v3.5：修复 + 强化（全部集中在这一个文件，方便回退）
 *  ① 语音条可以删除了（长按语音条 / 展开文字后点「删除 / 更多」）
 *  ② TA 回复的时候你接着发话：自动排队，TA 回完再接着回你（以前是直接吞掉）
 *  ③ 发送键在半透明气泡主题下对比度不够会「看不见」：按气泡颜色自动选文字色，并加边框
 *  ④ 接口请求加了超时，网络卡住不会一直转圈；接口返回空内容不再报「Cannot read properties」
 *  ⑤ 通话：你说的话 / TA 回的话再长也不会撑爆页面或提示词
 *  ⑥ 记忆强化：钉住的记忆 + 近期记忆册（自动总结）+ 长期记忆（旧册自动并进去），都能手动改
 *  ⑦ 流畅模式：一键关掉毛玻璃 / 动画（旧手机、聊天很长时更顺） */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    const sget = (k, d) => { try { const v = store.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
    const pad = (n) => String(n).padStart(2, '0');
    const fmt = (ts) => { const d = new Date(ts); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };

    /* ============ ① 语音条：长按 / 展开后点「删除」 ============ */
    (function voice() {
        const open = (v) => { const msg = v && v.closest('.message'); if (msg && msg.dataset.idx !== undefined && typeof openMsgSheet === 'function') openMsgSheet(Number(msg.dataset.idx)); };
        const _tv = window.toggleVoiceText;
        if (typeof _tv === 'function' && !_tv._v35) {
            const w = function (el) {
                const r = _tv.apply(this, arguments);
                try {
                    const t = el.parentElement.querySelector('.voice-text'), msg = el.closest('.message');
                    if (t && msg && msg.dataset.idx !== undefined && !t.querySelector('.vt-act')) {
                        const b = document.createElement('button'); b.type = 'button'; b.className = 'vt-act'; b.textContent = '删除 / 更多';
                        b.onclick = (e) => { e.stopPropagation(); open(el); }; t.appendChild(b);
                    }
                } catch (e) { }
                return r;
            };
            w._v35 = 1; window.toggleVoiceText = w;
        }
        const box = $('chatBox'); if (!box) return;
        let tm = null, sx = 0, sy = 0;
        const cancel = () => { clearTimeout(tm); tm = null; };
        const down = (e) => {
            const v = e.target.closest && e.target.closest('.card-voice'); if (!v) return;
            const p = e.touches ? e.touches[0] : e; sx = p.clientX; sy = p.clientY; cancel();
            tm = setTimeout(() => { tm = null; v.__lp = Date.now(); open(v); }, 520);
        };
        const move = (e) => { if (!tm) return; const p = e.touches ? e.touches[0] : e; if (Math.abs(p.clientX - sx) > 9 || Math.abs(p.clientY - sy) > 9) cancel(); };
        box.addEventListener('touchstart', down, { passive: true }); box.addEventListener('touchmove', move, { passive: true });
        box.addEventListener('touchend', cancel); box.addEventListener('touchcancel', cancel);
        box.addEventListener('mousedown', down); box.addEventListener('mousemove', move); box.addEventListener('mouseup', cancel); box.addEventListener('mouseleave', cancel);
        box.addEventListener('contextmenu', (e) => { const v = e.target.closest && e.target.closest('.card-voice'); if (v) { e.preventDefault(); cancel(); v.__lp = Date.now(); open(v); } });
        box.addEventListener('click', (e) => { const v = e.target.closest && e.target.closest('.card-voice'); if (v && v.__lp && Date.now() - v.__lp < 900) { e.stopPropagation(); e.preventDefault(); v.__lp = 0; } }, true);
    })();

    /* ============ ② TA 还在回复时接着发话：排队 ============ */
    (function queue() {
        const _send = window.sendMessage; if (typeof _send !== 'function' || _send._v35) return;
        let q = null;
        const w = function () {
            if (typeof currentAbort !== 'undefined' && currentAbort) {
                const inp = $('userInput'); if (!inp || !inp.value.trim() || q) return;
                const key = String(currentGroupId || currentChatCharId || ''), ph = inp.placeholder; inp.placeholder = 'TA 回完就发送…';
                const done = () => { clearInterval(q); q = null; inp.placeholder = ph; };
                const t0 = Date.now();
                q = setInterval(() => {
                    if (Date.now() - t0 > 120000 || key !== String(currentGroupId || currentChatCharId || '') || !inp.value.trim()) { done(); return; }
                    if (!currentAbort) { done(); _send.call(window); }
                }, 250);
                return;
            }
            return _send.apply(this, arguments);
        };
        w._v35 = 1; window.sendMessage = w;
    })();

    /* ============ ③ 发送键：永远看得见 ============ */
    (function sendBtn() {
        const probe = (v) => { const p = document.createElement('span'); p.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;background:' + v; document.body.appendChild(p); const c = getComputedStyle(p).backgroundColor; p.remove(); return c; };
        const lum = (c) => { const m = String(c).match(/[\d.]+/g); if (!m || m.length < 3) return 0.5; const a = m.length > 3 ? +m[3] : 1, ch = [0, 1, 2].map((i) => { let v = (+m[i] * a + 255 * (1 - a)) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]; };
        let t = 0;
        const paint = () => { try { const L = lum(probe('var(--my-bubble,#e8a0b8)')); document.documentElement.style.setProperty('--send-fg', L > 0.5 ? '#3a2a31' : '#ffffff'); } catch (e) { } };
        const later = () => { clearTimeout(t); t = setTimeout(paint, 120); };
        paint(); new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'data-theme'] });
        const room = $('chatRoomApp'); if (room) new MutationObserver(later).observe(room, { attributes: true, attributeFilter: ['class', 'style'] });
    })();

    /* ============ ④ 接口：超时 + 空返回 ============ */
    (function api() {
        const _af = window.apiFetch;
        if (typeof _af === 'function' && !_af._v35) {
            const w = function (url, init) {
                init = init || {}; if (init.signal) return _af.call(this, url, init);
                const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 75000);
                return _af.call(this, url, Object.assign({}, init, { signal: ctl.signal }))
                    .catch((e) => { if (e && e.name === 'AbortError') throw new Error('接口 75 秒没有响应（网络慢或接口卡住了），稍后再试一次'); throw e; })
                    .finally(() => clearTimeout(t));
            };
            w._v35 = 1; window.apiFetch = w;
        }
        if (typeof window.chatCompletion === 'function' && !window.chatCompletion._v35) {
            const cc = async function (messages, temperature) {
                if (!API_KEY) throw new Error('请先填入API Key');
                const body = { model: API_MODEL, messages: messages, stream: false };
                if (temperature != null) body.temperature = temperature;
                const r = await apiFetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + API_KEY }, body: JSON.stringify(body) });
                if (!r.ok) throw await apiFail(r);
                const j = await apiJson(r), m = j && j.choices && j.choices[0] && j.choices[0].message;
                if (!m || m.content == null) throw new Error('接口没有返回内容（可能被内容审核拦截，或模型出错了）');
                return Array.isArray(m.content) ? m.content.map((x) => (x && x.text) || '').join('') : String(m.content);
            };
            cc._v35 = 1; window.chatCompletion = cc;
        }
    })();

    /* ============ ⑤ 通话：再长的话也不会炸 ============ */
    (function call() {
        if (typeof window.callSpeak !== 'function') return;
        const clean = (t) => {
            t = String(t == null ? '' : t).replace(/[（(][^）)]{0,40}[）)]/g, '').replace(/\*[^*\n]{0,40}\*/g, '').replace(/^\s*(?:TA|你|我|[^\s：:]{1,8})[：:]\s*/, '').replace(/\n{2,}/g, '\n').trim();
            if (t.length > 360) { const cut = t.slice(0, 360), k = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('！'), cut.lastIndexOf('？'), cut.lastIndexOf('~'), cut.lastIndexOf('…')); t = (k > 120 ? cut.slice(0, k + 1) : cut) + (k > 120 ? '' : '…'); }
            return t;
        };
        const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').slice(0, n);
        window.callSpeak = async function (preset) {
            const st = callState, id = st.charId, cap = $('callCaption');
            if (!id || !API_KEY) { cap.textContent = '（通话中...）'; return; }
            if (st.busy) return;
            let my = preset;
            if (!preset) { my = await uiPrompt('对TA说点什么：'); if (my === null || my === undefined) return; my = String(my).trim(); if (!my) return; if (my.length > 300) my = my.slice(0, 300); }
            if (callState !== st) return;                                  // 等你输入的时候已经挂断了
            const first = preset === '（接起电话）';
            st.log = st.log || [];
            if (!first && my) st.log.push({ r: 'me', t: my });
            st.busy = true; cap.textContent = '......'; cap.scrollTop = 0;
            try {
                const c = getChar(id);
                const recent = (c.chatHistory || []).filter((m) => m.role === 'user' || m.role === 'assistant').slice(-10).map((m) => (m.role === 'user' ? '我' : c.name) + '：' + clip(m.content, 70)).join('\n');
                const past = st.log.slice(0, -1).slice(-14).map((x) => (x.r === 'me' ? '我' : '你') + '：' + clip(x.t, 120)).join('\n');
                const task = '我们正在' + (st.type === 'video' ? '视频' : '语音') + '通话，像真的在打电话一样回应我：口语、自然、亲密，1~3句话，总共不超过80个字；只输出你说的话，不要动作描写和括号旁白。'
                    + '\n' + (recent ? '【通话前我们在微信上聊到】\n' + recent + '\n' : '')
                    + (past ? '【这通电话到目前为止的对话（要记得，别重复问我刚说过的事）】\n' + past + '\n' : '')
                    + (first ? '电话刚接通，我还没开口，你先自然地打个招呼。' : '我刚刚说：' + clip(my, 300));
                const text = clean(await Promise.race([callPersona(id, task, 1.0), new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), 50000))]));
                if (callState !== st) return;
                if (text) st.log.push({ r: 'ta', t: text });
                cap.textContent = text || '（信号好像不太好...）'; cap.scrollTop = 0;
            } catch (e) { if (callState === st) cap.textContent = '（信号好像不太好...）'; }
            finally { st.busy = false; }
        };
    })();

    /* ============ ⑥ 记忆：钉住 + 近期记忆册 + 长期记忆 ============ */
    const XMem = (function () {
        const busy = {};
        const auto = () => sget('xmAuto', '1') !== '0';
        const every = () => (window.XFloor ? XFloor.every() : 4);   // v162：按「楼」算（一楼 = 你说一轮 + TA 回一轮）
        const book = (c) => { const b = c.memBook || {}; return { items: Array.isArray(b.items) ? b.items : [], pin: String(b.pin || ''), up: b.up == null ? ((c.memory && c.memory.upTo) || 0) : b.up }; };
        const plain = (m) => String(m.content == null ? '' : m.content).replace(/^\[(?:语音消息|语音)\]/, '（语音）').replace(/^\[图片:[^\]]*\]/, '（图片）').replace(/^\[表情包:[^\]]*\]/, '（表情包）').replace(/\s+/g, ' ').slice(0, 160);
        const FOLD_AT = 14, FOLD_N = 8;

        // 写进每次聊天的提示词（短、有上限，不会越积越长把聊天拖慢）
        // 记忆册每一条都带「线上 / 线下」标记（md）；独立模式下只带当前模式的（没有标记的老条目两边都带）
        const mdOk = (c, x, scene) => !scene || c.memSync !== false || !x.md || x.md === 'both' || x.md === (scene === 'offline' ? 'off' : 'on');
        function promptFor(c, scene) {
            if (!c) return '';
            const b = book(c); let t = '';
            if (b.pin.trim()) t += '\n【永远记住（我特意交代的，一定不能忘）】' + b.pin.trim().slice(0, 500);
            const items = b.items.filter((x) => mdOk(c, x, scene));
            const stars = items.filter((x) => x.star).slice(-6), rest = items.filter((x) => !x.star).slice(-8), use = stars.concat(rest);
            if (use.length) t += '\n【近期记忆册（你自己记得的事，越靠后越新；自然地用上，不要逐条复述，也别说「我的记忆里」）】\n' + use.map((x) => '- ' + (x.md === 'off' ? '【线下】' : x.md === 'on' ? '【线上】' : '') + (x.range || fmt(x.ts)) + '：' + x.text).join('\n').slice(0, 1700);
            return t;
        }

        async function save(charId, fn) {
            const cs = getChars(), c = cs.find((x) => x.id === charId); if (!c) return false;
            const b = book(c); fn(b, c); c.memBook = { items: b.items, pin: b.pin, up: b.up };
            c.memory = Object.assign({ text: '' }, c.memory || {}, { upTo: Math.min(b.up, (c.chatHistory || []).length) });
            return saveChars(cs);
        }

        async function noteOf(c, slice, md) {
            const first = slice[0], last = slice[slice.length - 1];
            const range = first.ts && last.ts ? fmt(first.ts) + (new Date(first.ts).toDateString() === new Date(last.ts).toDateString() ? '–' + pad(new Date(last.ts).getHours()) + ':' + pad(new Date(last.ts).getMinutes()) : ' 至 ' + fmt(last.ts)) : '';
            let chunk = slice.map((m) => (m.role === 'user' ? '我' : c.name) + '：' + plain(m)).join('\n');
            if (chunk.length > 3600) chunk = chunk.slice(0, 3600);
            const out = await chatCompletion([
                { role: 'system', content: '你是对话记忆整理助手，只输出整理结果本身，不要解释。' },
                { role: 'user', content: '下面是「我」和' + c.name + '的一段' + (md === 'off' ? '线下面对面相处（小说式叙述）的记录' : md === 'on' ? '线上手机聊天记录' : '聊天记录') + (range ? '（' + range + '）' : '') + '。请整理成一条「近期记忆」：第三人称，100字以内，只记以后值得想起来的内容——发生了什么事、约定与承诺、情绪和关系的变化、我透露的个人信息与喜好、' + c.name + '说过的重要的话。寒暄闲聊不要记。如果这段几乎没有值得记的内容，只输出一个字：无' + (window.memGuardText ? memGuardText(c) : '') + '\n\n聊天记录：\n' + chunk }
            ], 0.4);
            let t = String(out || '').replace(/^[\s\S]*?近期记忆[:：]\s*/, '').replace(/\s+/g, ' ').trim();
            if (!t || /^无[。.!！]?$/.test(t)) return { range: range, text: '' };
            return { range: range, text: t.slice(0, 140) };
        }

        async function fold(charId) {   // 记忆册太长了：把最老的几条并进「长期记忆」
            const c = getChar(charId); if (!c) return;
            const b = book(c); let pool = b.items.filter((x) => !x.star), field = 'text';
            if (c.memSync === false) { const offs = pool.filter((x) => x.md === 'off'), ons = pool.filter((x) => x.md !== 'off'); if (offs.length > ons.length) { pool = offs; field = 'textOff'; } else pool = ons; }
            const old = pool.slice(0, FOLD_N); if (old.length < 4) return;
            let text = '';
            try {
                text = String(await chatCompletion([
                    { role: 'system', content: '你是对话记忆整理助手，只输出整理结果本身。' },
                    { role: 'user', content: '已有的长期记忆：\n' + ((c.memory && c.memory[field]) || '（无）') + '\n\n要并进去的较早的记忆：\n' + old.map((x) => '- ' + (x.range || fmt(x.ts)) + '：' + x.text).join('\n') + '\n\n请合并成一份新的长期记忆：第三人称，条理清楚，保留重要事件、约定与承诺、关系变化、我的个人信息和喜好，去重，不超过900字。只输出记忆内容。如果已有的长期记忆里有和角色设定冲突的身份 / 职业说法（例如设定是大学生却写成上班），把它改回设定，不要保留。' + (window.memGuardText ? memGuardText(c) : '') }
                ], 0.4) || '').trim();
            } catch (e) { text = ''; }
            if (!text) return;
            const ids = old.map((x) => x.id);
            await save(charId, (bb, cc) => { bb.items = bb.items.filter((x) => ids.indexOf(x.id) < 0); const o = {}; o[field] = text.slice(0, 1600); cc.memory = Object.assign({}, cc.memory || {}, o, { ts: Date.now() }); });
        }

        async function summarize(charId, force) {
            if (!API_KEY || busy[charId]) return 0;
            let c = getChar(charId); if (!c) return 0;
            busy[charId] = true; let made = 0;
            try {
                for (let round = 0; round < 3; round++) {
                    c = getChar(charId); if (!c) break;
                    const hist = c.chatHistory || [], b = book(c), up = Math.min(b.up, hist.length);
                    if (!window.XFloor) break;
                    // v162：按楼整理。最近 keep 楼留着原话不整理；更早的、攒够 every 楼就整理成一条
                    const F = XFloor.calc(hist), tgtFl = F.total - (force ? 1 : XFloor.keep()), target = tgtFl >= 1 ? XFloor.startIdx(F, tgtFl + 1) : 0;
                    const upFl = XFloor.floorOfUp(F, up), pend = target > up ? tgtFl - upFl : 0;
                    if (pend < (force ? 1 : every())) { if (up !== b.up) await save(charId, (bb) => { bb.up = up; }); break; }
                    const nF = Math.min(pend, force ? 6 : Math.min(every(), 12));      // 一条记忆最多管 12 楼，攒了很多的话分几次
                    const end = Math.min(target, XFloor.startIdx(F, upFl + nF + 1)), fl0 = F.fl[up], fl1 = F.fl[end - 1];
                    const slice = hist.slice(up, end).filter((m) => m.role === 'user' || m.role === 'assistant');
                    // 独立模式：线上 / 线下的聊天分开各整理各的；同步模式：一起整理，条目也标上主要来自哪边
                    const isOff = (m) => m.off === true;
                    const groups = c.memSync === false ? [['on', slice.filter((m) => !isOff(m))], ['off', slice.filter(isOff)]].filter((g) => g[1].length) : [[slice.some(isOff) && slice.some((m) => !isOff(m)) ? 'both' : (slice.some(isOff) ? 'off' : 'on'), slice]];
                    const notes = []; let failed = false;
                    for (const g of groups) { try { const n = await noteOf(c, g[1], g[0]); notes.push({ md: g[0], n: n, sl: g[1] }); } catch (e) { failed = true; break; } }
                    if (failed) break;
                    await save(charId, (bb) => {
                        bb.up = end;
                        notes.forEach((o, gi) => { if (o.n.text) { bb.items.push({ id: 'mb' + Date.now().toString(36) + round + gi, ts: (o.sl[o.sl.length - 1] && o.sl[o.sl.length - 1].ts) || Date.now(), range: o.n.range, text: o.n.text, md: o.md, fl: [fl0, fl1] }); made++; } });
                    });
                    if (!force && end >= target) break;
                }
                const c2 = getChar(charId); if (c2 && book(c2).items.filter((x) => !x.star).length > FOLD_AT) await fold(charId);
            } catch (e) { }
            busy[charId] = false;
            try { renderPanel(); } catch (e) { }
            return made;
        }

        // ---------- 聊天详情里的「近期记忆册」面板 ----------
        function renderPanel() {
            const box = $('xmBox'); if (!box || typeof currentChatCharId === 'undefined' || !currentChatCharId) return;
            const c = getChar(currentChatCharId); if (!c) return;
            const b = book(c), list = $('xmList');
            $('xmAuto').checked = auto(); $('xmEvery').value = String(every()); if ($('xmKeep') && window.XFloor) $('xmKeep').value = String(XFloor.keep());
            if (document.activeElement !== $('xmPin')) $('xmPin').value = b.pin;
            const pend = window.XFloor ? XFloor.pending(c.chatHistory || [], Math.min(b.up, (c.chatHistory || []).length)) : 0;
            $('xmStat').textContent = '记忆册 ' + b.items.length + ' 条 · 还有 ' + pend + ' 楼没整理' + (busy[c.id] ? ' · 正在整理…' : '');
            list.innerHTML = b.items.length ? b.items.slice().reverse().map((x) => '<div class="xm-item' + (x.star ? ' star' : '') + '" data-id="' + esc(x.id) + '"><div class="xm-t"><span>' + (x.md === 'off' ? '<em class="xm-md off">线下</em>' : x.md === 'on' ? '<em class="xm-md on">线上</em>' : '') + (x.fl ? '第' + x.fl[0] + (x.fl[1] > x.fl[0] ? '–' + x.fl[1] : '') + '楼 · ' : '') + esc(x.range || fmt(x.ts)) + '</span><span class="xm-ops"><button data-a="star" title="钉住：不会被并进长期记忆，每次都带上">' + (x.star ? '★' : '☆') + '</button><button data-a="edit">改</button><button data-a="del">删</button></span></div><div class="xm-x">' + esc(x.text) + '</div></div>').join('')
                : '<p class="hint-line">还没有记忆册。聊到一定楼数后 TA 会自动整理，也可以点下面「立即整理」。</p>';
        }
        function build() {
            const anchor = $('memStatus'); if (!anchor || $('xmBox')) return;
            const box = document.createElement('div'); box.id = 'xmBox';
            box.innerHTML = '<p class="section-title">永远记住（钉住的记忆）</p><textarea id="xmPin" class="input-textarea" style="min-height:64px" maxlength="500" placeholder="你特意要 TA 记住的事，每次聊天都会带上。例如：我对花生过敏；我们的纪念日是 3 月 14 日；叫我小满。"></textarea>'
                + '<p class="section-title">近期记忆册（自动总结）</p><div class="cell-group">'
                + '<div class="cell-item"><span>自动总结近期聊天</span><input type="checkbox" id="xmAuto" class="ios-switch"></div>'
                + '<div class="cell-item"><span>每新增多少楼整理一次</span><select id="xmEvery" class="input-text" style="width:auto;margin:0"><option value="2">2 楼</option><option value="3">3 楼</option><option value="4">4 楼</option><option value="6">6 楼</option><option value="8">8 楼</option><option value="12">12 楼</option><option value="20">20 楼</option></select></div>'
                + '<div class="cell-item"><span>最近多少楼保留原话</span><select id="xmKeep" class="input-text" style="width:auto;margin:0"><option value="3">3 楼</option><option value="4">4 楼</option><option value="6">6 楼</option><option value="8">8 楼</option><option value="12">12 楼</option></select></div></div>'
                + '<div id="xmList"></div><p id="xmStat" class="hint-line"></p>'
                + '<button id="xmNow" class="btn-small">立即整理一次</button><button id="xmAdd" class="btn-small">手动加一条</button>'
                + '<p class="hint-line">分三层：最近几楼的原话（短期，留多少楼可以在上面设置）→ 记忆册里一条条的小结（近期，最多 14 条）→ 更早的会自动并进上面的「长期记忆」。★ 钉住的小结不会被并走。</p>';
            anchor.insertAdjacentElement('afterend', box);
            $('xmAuto').onchange = (e) => store.setItem('xmAuto', e.target.checked ? '1' : '0');
            $('xmEvery').onchange = (e) => { store.setItem('xmEvF', e.target.value); renderPanel(); try { if (window.XFloor) XFloor.render(); } catch (er) { } };
            $('xmKeep').onchange = (e) => { store.setItem('xmKeepF', e.target.value); renderPanel(); try { if (window.XFloor) XFloor.render(); } catch (er) { } };
            $('xmPin').addEventListener('change', async () => { const id = currentChatCharId; if (!id) return; await save(id, (bb) => { bb.pin = $('xmPin').value.trim().slice(0, 500); }); });
            $('xmNow').onclick = async () => { const id = currentChatCharId; if (!id) return; if (!API_KEY) { uiAlert('请先在设置里填 API Key'); return; } $('xmNow').disabled = true; $('xmStat').textContent = '正在整理…'; const n = await summarize(id, true); $('xmNow').disabled = false; renderPanel(); uiAlert(n ? '整理好了，新增 ' + n + ' 条' : '没有需要整理的新内容', 1800); };
            $('xmAdd').onclick = async () => { const id = currentChatCharId; if (!id) return; const t = await uiPrompt('写一条你希望 TA 记住的事：'); if (!t || !String(t).trim()) return; await save(id, (bb) => { bb.items.push({ id: 'mb' + Date.now().toString(36), ts: Date.now(), range: fmt(Date.now()), text: String(t).trim().slice(0, 600), star: true }); }); renderPanel(); };
            $('xmList').addEventListener('click', async (e) => {
                const btn = e.target.closest('button[data-a]'); if (!btn) return; const row = btn.closest('.xm-item'), id = currentChatCharId, mid = row && row.dataset.id; if (!id || !mid) return;
                const a = btn.dataset.a;
                if (a === 'star') await save(id, (bb) => { const x = bb.items.find((i) => i.id === mid); if (x) x.star = !x.star; });
                else if (a === 'del') { if (!(await uiConfirm('删除这条记忆吗？'))) return; await save(id, (bb) => { bb.items = bb.items.filter((i) => i.id !== mid); }); }
                else if (a === 'edit') { const cur = (book(getChar(id)).items.find((i) => i.id === mid) || {}).text || ''; const t = await uiPrompt('修改这条记忆：', cur, { multi: true }); if (t === null || t === undefined) return; await save(id, (bb) => { const x = bb.items.find((i) => i.id === mid); if (x) { if (String(t).trim()) x.text = String(t).trim().slice(0, 600); else bb.items = bb.items.filter((i) => i.id !== mid); } }); }
                renderPanel();
            });
            renderPanel();
        }
        const app = $('chatDetailApp');
        if (app) { new MutationObserver(() => { if (!app.classList.contains('hidden')) { build(); renderPanel(); } }).observe(app, { attributes: true, attributeFilter: ['class'] }); if (!app.classList.contains('hidden')) build(); }
        // 接进聊天：提示词里带上钉住的 + 近期记忆册；回复完自动总结（替换原来只有一条摘要的版本）
        const _ct = window.contextTail;
        if (typeof _ct === 'function' && !_ct._v35) { const w = function (c) { let t = _ct.apply(this, arguments); try { t += promptFor(c, arguments[1]); } catch (e) { } return t; }; w._v35 = 1; window.contextTail = w; }
        window.maybeSummarize = function (charId) { if (!auto()) return; return summarize(charId, false); };
        document.addEventListener('visibilitychange', () => { if (document.hidden && auto()) { try { const id = typeof currentChatCharId !== 'undefined' ? currentChatCharId : null; if (id) summarize(id, false); } catch (e) { } } });
        return { summarize: summarize, promptFor: promptFor, book: book };
    })();
    window.XMem = XMem;

    /* ============ ⑦ 流畅模式 ============ */
    (function fx() {
        const mem = navigator.deviceMemory, low = (mem && mem <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 3);
        const on = () => { const v = sget('lowFx', ''); return v === '' ? !!low : v === '1'; };
        const apply = () => document.documentElement.classList.toggle('lowfx', on());
        apply();
        function build() {
            const anchor = $('thoughtToggle') || $('chatSplitToggle'); if (!anchor || $('lowFxToggle')) return;
            const row = anchor.closest('.cell-item'); if (!row) return;
            const d = document.createElement('div'); d.className = 'cell-item'; d.innerHTML = '<span>流畅模式（关掉毛玻璃和动画，卡顿时打开）</span><input type="checkbox" id="lowFxToggle" class="ios-switch">';
            let after = row; if (anchor.id === 'thoughtToggle' && row.nextElementSibling) after = row.nextElementSibling;
            after.parentNode.insertBefore(d, after.nextSibling);
            const t = $('lowFxToggle'); t.checked = on(); t.onchange = () => { store.setItem('lowFx', t.checked ? '1' : '0'); apply(); };
        }
        build(); const sa = $('settingsApp'); if (sa) new MutationObserver(build).observe(sa, { attributes: true, attributeFilter: ['class'] });
    })();
    /* ============ ⑧ 转账 / 红包：线条图标 + 可自定义（图标 / 文字 / 图片 / 卡片颜色） ============ */
    (function money() {
        const K = 'moneyCfg', COIN = '<circle cx="12" cy="12" r="9"/><path d="M9.3 8.3L12 12.2l2.7-3.9M12 12.2v5M9.6 13.4h4.8M9.6 15.4h4.8"/>';
        const PATHS = {
            tf: { swap: ['双箭头', '<path d="M5 8.5h13l-3-3M19 15.5H6l3 3"/>'], swapc: ['圆圈双箭头', '<circle cx="12" cy="12" r="9"/><path d="M7.6 10h8.4l-2.1-2.1M16.4 14H8l2.1 2.1"/>'], coin: ['钱币', COIN], wallet: ['钱包', '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H17a1 1 0 0 1 1 1v2"/><rect x="4" y="8.5" width="16" height="10.5" rx="2.5"/><path d="M16.5 13.8h.01"/>'], plane: ['纸飞机', '<path d="M20 4L4 11l6 2.5L12.5 20z"/><path d="M10 13.5L20 4"/>'] },
            rp: { rp: ['红包', '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M5 9c4 3 10 3 14 0"/><circle cx="12" cy="11.5" r="1.5"/>'], env: ['信封', '<rect x="3.5" y="6" width="17" height="12" rx="3"/><path d="M4 8l8 5.5L20 8"/>'], heart: ['爱心', '<path d="M12 19s-6.5-3.9-6.5-8.6A3.4 3.4 0 0 1 12 8.5a3.4 3.4 0 0 1 6.5 1.9C18.5 15.1 12 19 12 19z"/>'], gift: ['礼盒', '<rect x="4" y="9" width="16" height="10.5" rx="2"/><path d="M12 9v10.5M3.5 9h17M12 9C9 9 7.5 7.8 7.5 6.3c0-1.6 2.9-1.5 4.5 2.700 1.600-4.200 4.500-4.300 4.500-2.700C16.500 7.800 15 9 12 9z"/>'], coin: ['钱币', COIN] }
        };
        const DEF = { tf: { icon: 'swap', text: '', img: '', color: 'default', hex: '#ff9052' }, rp: { icon: 'rp', text: '', img: '', color: 'default', hex: '#ee5253' } };
        const cfg = () => { let o = {}; try { o = JSON.parse(sget(K, '{}')) || {}; } catch (e) { } return { tf: Object.assign({}, DEF.tf, o.tf), rp: Object.assign({}, DEF.rp, o.rp) }; };
        const save = (c) => { try { store.setItem(K, JSON.stringify(c)); } catch (e) { } };
        const lumOfColor = (v) => { const p = document.createElement('span'); p.style.cssText = 'position:absolute;visibility:hidden;background:' + v; document.body.appendChild(p); const c = getComputedStyle(p).backgroundColor; p.remove(); const m = String(c).match(/[\d.]+/g); if (!m || m.length < 3) return 0.4; const ch = [0, 1, 2].map((i) => { const x = +m[i] / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]; };
        function iconHtml(kind) {
            const c = cfg()[kind];
            if (c.img) return '<img class="mc-img" alt="" src="' + esc(c.img) + '">';
            if (c.text) return '<span class="mc-tx">' + esc(c.text) + '</span>';
            const p = (PATHS[kind][c.icon] || PATHS[kind][DEF[kind].icon])[1];
            return '<svg class="ln" viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
        }
        const _LI = window.LI;
        if (typeof _LI === 'function' && !_LI._v35m) {
            const w = function (n) { if (n === 'transfer') return iconHtml('tf'); if (n === 'redpacket') return iconHtml('rp'); return _LI.apply(this, arguments); };
            w._v35m = 1; window.LI = w;
        }
        function apply() {
            const r = document.documentElement, c = cfg();
            [['tf', 'tf'], ['rp', 'rp']].forEach((k) => {
                const o = c[k[0]];
                if (o.color === 'theme') { r.style.setProperty('--mc-' + k[1] + '-bg', 'linear-gradient(135deg,var(--theme-color),color-mix(in srgb,var(--theme-color) 78%,#000))'); r.style.setProperty('--mc-' + k[1] + '-fg', lumOfColor('var(--theme-color)') > 0.5 ? '#3a2a31' : '#fff'); }
                else if (o.color === 'custom') { r.style.setProperty('--mc-' + k[1] + '-bg', 'linear-gradient(135deg,' + o.hex + ',color-mix(in srgb,' + o.hex + ' 80%,#000))'); r.style.setProperty('--mc-' + k[1] + '-fg', lumOfColor(o.hex) > 0.5 ? '#3a2a31' : '#fff'); }
                else { r.style.removeProperty('--mc-' + k[1] + '-bg'); r.style.removeProperty('--mc-' + k[1] + '-fg'); }
            });
            // v30「卡片美化」的样式带 !important，会盖住上面的变量；这里选了「主题色 / 自选」时补一条优先级更高的规则，让这里的选择生效
            try {
                let css = '';
                [['tf', 'card-transfer'], ['rp', 'card-redpacket']].forEach((k) => {
                    const o = c[k[0]]; if (o.color !== 'theme' && o.color !== 'custom') return;
                    const base = o.color === 'theme' ? 'var(--theme-color)' : (/^#[0-9a-f]{6}$/i.test(o.hex) ? o.hex : DEF[k[0]].hex);
                    css += 'html body .msg-card.' + k[1] + '{background:linear-gradient(135deg,' + base + ',color-mix(in srgb,' + base + (o.color === 'theme' ? ' 78%' : ' 80%') + ',#000)) !important;color:' + (lumOfColor(base) > 0.5 ? '#3a2a31' : '#fff') + ' !important;border:none !important;backdrop-filter:none !important;-webkit-backdrop-filter:none !important;}\n';
                });
                let st = document.getElementById('mcColCss'); if (!st) { st = document.createElement('style'); st.id = 'mcColCss'; }
                st.textContent = css; document.head.appendChild(st);
            } catch (e) { }
            document.querySelectorAll('.attach-item').forEach((it) => {
                const oc = it.getAttribute('onclick') || '', ic = it.querySelector('.attach-icon'); if (!ic) return;
                if (/openTransfer/.test(oc)) ic.innerHTML = iconHtml('tf'); else if (/openRedPacket/.test(oc)) ic.innerHTML = iconHtml('rp');
            });
        }
        apply();
        const demo = (kind) => kind === 'tf'
            ? '<div class="msg-card card-transfer"><span class="mc-ic">' + iconHtml('tf') + '</span><div class="mc-body"><div class="mc-t1">¥52.00</div><div class="mc-t2">请你喝奶茶</div></div></div>'
            : '<div class="msg-card card-redpacket"><span class="mc-ic">' + iconHtml('rp') + '</span><div class="mc-body"><div class="mc-t1">恭喜发财，大吉大利</div><div class="mc-t2">领取红包</div></div></div>';
        function openSheet() {
            if ($('mcSheet')) return;
            let c = cfg(); const host = document.querySelector('.phone') || document.body;
            const ov = document.createElement('div'); ov.className = 'xth-ov'; ov.id = 'mcSheet';
            const part = (k, title) => '<div class="mc-part" data-k="' + k + '"><h4>' + title + '</h4><div class="xth-pv mc-pv"></div>'
                + '<div class="mc-grid">' + Object.keys(PATHS[k]).map((id) => '<button type="button" class="mc-ico" data-i="' + id + '" title="' + PATHS[k][id][0] + '"><svg class="ln" viewBox="0 0 24 24" aria-hidden="true">' + PATHS[k][id][1] + '</svg><small>' + PATHS[k][id][0] + '</small></button>').join('') + '</div>'
                + '<div class="xth-row"><span>自定义文字 / 表情</span><input type="text" class="mc-tx-in" maxlength="2" placeholder="如 ¥ 或 🧧"></div>'
                + '<div class="xth-row"><span>自定义图片</span><span class="mc-imgops"><button type="button" class="mc-up">选择图片</button><button type="button" class="mc-clr">清除</button></span></div>'
                + '<div class="xth-row"><span>卡片颜色</span><div class="xth-seg mc-colseg"><button type="button" data-v="default">默认</button><button type="button" data-v="theme">主题色</button><button type="button" data-v="custom">自选</button></div><input type="color" class="mc-hex"></div></div>';
            ov.innerHTML = '<div class="xth-sheet"><h3>转账 / 红包外观</h3>' + part('tf', '转账') + part('rp', '红包')
                + '<p class="xth-hint">图标可以选线条图案、写 1~2 个字 / 表情，或者用自己的图片；优先级：图片 > 文字 > 图案。改完会同时应用到聊天里的卡片和「＋」面板。</p>'
                + '<input type="file" accept="image/*" id="mcFile" style="display:none"><div class="xth-foot"><button type="button" class="ghost" id="mcReset">恢复默认</button><button type="button" id="mcOk">完成</button></div></div>';
            host.appendChild(ov);
            let upK = null;
            const paint = () => {
                ov.querySelectorAll('.mc-part').forEach((pt) => {
                    const k = pt.dataset.k, o = c[k];
                    pt.querySelector('.mc-pv').innerHTML = demo(k);
                    pt.querySelectorAll('.mc-ico').forEach((b) => b.classList.toggle('on', !o.img && !o.text && o.icon === b.dataset.i));
                    pt.querySelector('.mc-tx-in').value = o.text || '';
                    pt.querySelectorAll('.mc-colseg button').forEach((b) => b.classList.toggle('on', o.color === b.dataset.v));
                    pt.querySelector('.mc-hex').value = o.hex; pt.querySelector('.mc-hex').style.display = o.color === 'custom' ? '' : 'none';
                });
            };
            const commit = () => { save(c); apply(); paint(); };
            ov.querySelectorAll('.mc-part').forEach((pt) => {
                const k = pt.dataset.k;
                pt.querySelectorAll('.mc-ico').forEach((b) => b.onclick = () => { c[k].icon = b.dataset.i; c[k].text = ''; c[k].img = ''; commit(); });
                pt.querySelector('.mc-tx-in').oninput = (e) => { c[k].text = e.target.value.trim().slice(0, 2); if (c[k].text) c[k].img = ''; commit(); };
                pt.querySelector('.mc-up').onclick = () => { upK = k; $('mcFile').click(); };
                pt.querySelector('.mc-clr').onclick = () => { c[k].img = ''; c[k].text = ''; commit(); };
                pt.querySelectorAll('.mc-colseg button').forEach((b) => b.onclick = () => { c[k].color = b.dataset.v; commit(); });
                pt.querySelector('.mc-hex').oninput = (e) => {
                    c[k].hex = e.target.value; c[k].color = 'custom'; save(c); apply();
                    pt.querySelector('.mc-pv').innerHTML = demo(k);
                    pt.querySelectorAll('.mc-colseg button').forEach((b) => b.classList.toggle('on', b.dataset.v === 'custom'));
                };
            });
            $('mcFile').onchange = (e) => {
                const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f || !upK) return; const k = upK;
                const fr = new FileReader();
                fr.onload = () => { const im = new Image(); im.onload = () => { try { const cv = document.createElement('canvas'), n = 96; cv.width = cv.height = n; const x = cv.getContext('2d'), m = Math.min(im.width, im.height); x.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, n, n); c[k].img = cv.toDataURL('image/png'); c[k].text = ''; commit(); } catch (er) { uiAlert('这张图片没能用上，换一张试试'); } }; im.onerror = () => uiAlert('这张图片打不开，换一张试试'); im.src = fr.result; };
                fr.readAsDataURL(f);
            };
            $('mcReset').onclick = () => { c = JSON.parse(JSON.stringify(DEF)); commit(); };
            const close = () => { ov.remove(); try { if (typeof currentChatCharId !== 'undefined' && currentChatCharId && window.renderChatMessages) renderChatMessages(); } catch (e) { } };
            $('mcOk').onclick = close; ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
            paint();
        }
        window.openMoneySheet = openSheet;
        // v4.2：「转账 / 红包外观」不再单独占一行设置，图标（图案 / 文字 / 图片）并进了「卡片美化」里（v42.js），这里只把接口露出去
        window.XMoneyCfg = { PATHS: PATHS, DEF: DEF, cfg: cfg, save: save, apply: apply, iconHtml: iconHtml };
        new MutationObserver(() => apply()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    })();
})();
