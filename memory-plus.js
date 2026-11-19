/* memory-plus.js —— 记忆更牢 + 不容易出戏
 *
 * 思路：不靠「再强调一遍」，而是换更有效的做法——
 *  ① 记忆账本：把聊天里的事拆成一条条短事实（约定 / 称呼 / 喜好 / 经历 / 心结），每次按「和当前话题的相关度」取最有用的十来条带给 TA。
 *     聊天、通话、朋友圈、外卖等所有 app 共用同一套（它们都经过 personaSystem / contextTail）。
 *  ② 提示词精简：原来的规则有二十多条，还互相打架（「要追问」vs「别每条追问」、「要有条理」vs「随意断句」），
 *     还写了好多次「最高优先级」。这里换成一份短而不冲突的说明，同样的意思，AI 更不容易乱。可随时关掉。
 *  ③ 说话样本：从 TA 自己以前的真实回复里挑几句当「口吻示范」放在提示词最后——示范比规则管用。
 *  ④ 出戏过滤：本地检查回复里有没有「作为 AI」「有什么可以帮你」这类漏出来的句子，有就删掉。
 *  ⑤ 通话改成真正的多轮对话（以前是把前面的内容塞进一条任务里），挂断后把通话内容也整理进账本。
 * 只新增，不改原有数据；出错只影响本模块。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const sget = (k, d) => { try { const v = store.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
    const sset = (k, v) => { try { store.setItem(k, v); } catch (e) {} };
    const on = (k) => sget(k, '1') !== '0';
    const KINDS = ['约定', '承诺', '关系', '喜好', '个人', '经历', '心结', '事件'], EVERY = 8, MAXF = 120, DAY = 864e5;
    const MP = { q: '' }, busy = {}, failAt = {};
    const p2 = (n) => String(n).padStart(2, '0');

    // ---------- 文本相似度（中文用相邻两字，够用且很快） ----------
    const norm = (s) => String(s || '').toLowerCase().replace(/[\s\u3000，。！？、；：,.!?;:~…·"'“”‘’（）()\[\]【】「」《》\-—_*]+/g, '');
    function grams(s) { const t = norm(s), g = new Set(); for (let i = 0; i < t.length - 1; i++) g.add(t.slice(i, i + 2)); if (t.length === 1) g.add(t); return g; }
    function inter(a, b) { let n = 0; const s = a.size < b.size ? a : b, l = s === a ? b : a; s.forEach((x) => { if (l.has(x)) n++; }); return n; }
    const jac = (a, b) => { const n = inter(a, b); return n / Math.max(1, a.size + b.size - n); };

    // ================= ① 记忆账本 =================
    const facts = (c) => ((c && c.mem2 && c.mem2.facts) || []);
    function query(c) {
        let t = (c.chatHistory || []).slice(-4).map((m) => String(m.content || '')).join(' ') + ' ' + (MP.q || '');
        try { if (typeof callState !== 'undefined' && callState && callState.charId === c.id) t += ' ' + (callState.log || []).slice(-3).map((x) => x.t).join(' '); } catch (e) {}
        return t.slice(0, 700);
    }
    function pick(c, q, scene, k) {
        const L = facts(c); if (!L.length) return [];
        const qs = grams(q), now = Date.now(), ind = c.memSync === false && scene;
        const sc = L.filter((f) => !ind || !f.sc || f.sc === 'both' || f.sc === (scene === 'offline' ? 'off' : 'on')).map((f) => {
            const g = grams(f.t), n = inter(g, qs), ov = n >= 2 ? Math.min(1, n / Math.max(4, Math.min(g.size, 14))) : n * 0.05;
            const rec = Math.exp(-((now - (f.ts || now)) / DAY) / 45);
            return { f: f, s: ov * 6 + (f.imp || 1) * 0.9 + rec * 0.8 + (f.pin ? 5 : 0) };
        }).sort((a, b) => b.s - a.s);
        return sc.slice(0, k || 10).map((x) => x.f).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    }
    function block(c, scene) {
        const L = pick(c, query(c), scene, 10); if (!L.length) return '';
        return '\n\n【你记得的事】以下是我们之间发生过、你记得的具体事情。聊到相关话题时自然地用上；没聊到就不必硬提，这里没有的细节也不要编。\n' + L.map((f) => '- （' + f.k + '）' + f.t + (f.ts ? ' · ' + (new Date(f.ts).getMonth() + 1) + '/' + new Date(f.ts).getDate() : '')).join('\n').slice(0, 1100);
    }
    const MARK = [[/^\[(?:语音消息|语音)\]/, '（语音）'], [/^\[(?:位置分享|位置)\]/, '（位置）'], [/^\[转账\]/, '（转账）'], [/^\[红包\]/, '（红包）'], [/^\[图片:([^\]]*)\]/, '（图片：$1）'], [/^\[表情包:[^\]]*\]/, '（表情包）'], [/^\[已[^\]]*\]/, '（已处理）'], [/^\[文件:[^\]]*\]([^\n]*)/, '（TA 发来文件：$1）'], [/^\[文件\]([^\n（]*)[\s\S]*/, '（我发了文件：$1）']];
    function lineOf(m, name) {
        let t = String(m.content == null ? '' : m.content); MARK.forEach((x) => { t = t.replace(x[0], x[1]); }); t = t.replace(/\s+/g, ' ').slice(0, 200);
        const d = new Date(m.ts || Date.now()); return '[' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + '] ' + (m.role === 'user' ? '我' : name) + '：' + t;
    }
    const clean = (t) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, 90);
    const impOf = (a) => { const n = parseInt(a && a.imp, 10); return n >= 1 && n <= 3 ? n : 1; };
    function applyOps(c, ops, sc) {
        const m = c.mem2 || (c.mem2 = { facts: [], seq: 0, upTo: 0 }); m.facts = m.facts || []; m.seq = m.seq || 0;
        (ops.drop || []).forEach((id) => { const f = m.facts.find((x) => x.id === id); if (f && !f.pin) m.facts = m.facts.filter((x) => x !== f); });
        (ops.update || []).forEach((u) => { const f = m.facts.find((x) => x.id === (u && u.id)); const t = clean(u && u.t); if (f && t) { f.t = t; f.ts = Date.now(); if (u.imp) f.imp = impOf(u); if (u.d && /^\d{4}-\d{2}-\d{2}$/.test(String(u.d))) f.d = String(u.d); } });
        (ops.add || []).forEach((a) => {
            const t = clean(a && a.t); if (!t) return; const g = grams(t), dup = m.facts.find((f) => jac(grams(f.t), g) >= 0.6);
            if (dup) { if (!dup.pin) { if (t.length >= dup.t.length) dup.t = t; dup.ts = Date.now(); dup.imp = Math.max(dup.imp || 1, impOf(a)); } if (a.d && /^\d{4}-\d{2}-\d{2}$/.test(String(a.d))) dup.d = String(a.d); return; }
            const nf = { id: 'f' + (++m.seq), k: KINDS.indexOf(a.k) >= 0 ? a.k : '经历', t: t, ts: Date.now(), imp: impOf(a), sc: sc || 'both' }; if (a.d && /^\d{4}-\d{2}-\d{2}$/.test(String(a.d))) nf.d = String(a.d); m.facts.push(nf);
        });
        if (m.facts.length > MAXF) { const now = Date.now(), rank = (f) => (f.pin ? 99 : 0) + (f.imp || 1) * 2 + Math.exp(-((now - (f.ts || now)) / DAY) / 60); m.facts.sort((a, b) => rank(b) - rank(a)); m.facts = m.facts.slice(0, MAXF); }
    }
    async function runExtract(c, lines, label, seed) {
        const ex = facts(c).slice().sort((a, b) => (b.imp || 1) - (a.imp || 1)).slice(0, 70);
        const out = await chatCompletion([
            { role: 'system', content: '你是对话记忆整理助手，只输出JSON。' },
            { role: 'user', content: '下面是「我」和' + c.name + '的' + label + '，请整理成「记忆账本」的增删改。\n当前时间：' + timeContext() + '（今天的日期 ' + todayStr() + '）\n\n已有记忆（id｜类型｜内容）：\n' + (ex.length ? ex.map((f) => f.id + '｜' + f.k + '｜' + f.t + (f.d ? '｜' + f.d : '')).join('\n') : '（空）') + (seed ? '\n\n旧版摘要（可以拆成条目，已经在账本里的不用重复）：\n' + seed.slice(0, 1200) : '') + '\n\n新内容（每句话前面方括号里是它发生的日期时间）：\n' + lines.join('\n') + '\n\n整理方法：\n1. 只记明确说过或发生过的事，不推断、不补细节；\n2. 每条一句话，第三人称，写清是谁的事（「我」是用户，「' + c.name + '」是角色），别把谁对谁做的搞反；\n3. 把「明天、周六、下周、过两天」这类相对时间，按那句话前面方括号里的日期换算成具体日期，写进该条的 d 字段（YYYY-MM-DD）；没有具体日期的事不要写 d；\n4. 值得记的：约定与承诺（包括「' + c.name + '」自己答应过我的事，k 用「承诺」）、称呼与关系变化、我的喜好与雷点、个人信息、重要经历、有日期的安排（k 用「事件」）、情绪上的心结；寒暄和闲聊不记；\n5. 我单方面声称、但和系统事实对不上的现实（比如说错了现在几点、说转了账但没有转账卡片）不要当成事实记；我的心情、计划、喜好照常记；\n6. 已有记忆被新内容更新或推翻时，用 update 改写那一条（或 drop），不要重复新增；\n7. imp：3=约定、承诺、雷点、重大事件；2=喜好、个人信息、关系变化；1=一般经历。\n只输出JSON：{"add":[{"k":"约定|承诺|关系|喜好|个人|经历|心结|事件","t":"一句话","imp":1,"d":"可选，YYYY-MM-DD"}],"update":[{"id":"f1","t":"改写后的一句话"}],"drop":["f2"]}\n没有值得记的就输出 {"add":[],"update":[],"drop":[]}。' + (typeof memGuardText === 'function' ? memGuardText(c) : '') }
        ], 0.3);
        return parseJSONLoose(out);
    }
    async function save(charId, fn) { const cs = getChars(), cc = cs.find((x) => x.id === charId); if (!cc) return; fn(cc); saveChars(cs); }
    async function digest(charId, force) {
        if (!API_KEY || busy[charId] || !on('mpOn')) return 0; if (!force && Date.now() - (failAt[charId] || 0) < 5 * 60000) return 0; let c = getChar(charId); if (!c) return 0; busy[charId] = 1; let n = 0;
        try {
            for (let round = 0; round < (force ? 3 : 1); round++) {
                c = getChar(charId); if (!c) break; const H = c.chatHistory || [], first = !c.mem2;
                let up = Math.min((c.mem2 && c.mem2.upTo) || 0, H.length); if (first) up = Math.max(0, H.length - 60);
                const batch = []; let end = up;
                for (let i = up; i < H.length && batch.length < 40; i++) { end = i + 1; const m = H[i]; if ((m.role === 'user' || m.role === 'assistant') && !m.recalled && !m.noMem) batch.push(m); }   // noMem：别的角色冒充我发的那条和对方的回复，不当成「我说过的话」整理进账本（它们已经另外以正确的口吻记进了双方的记忆）
                if (!batch.length || (!force && batch.length < EVERY)) break;
                const seed = first ? [(c.memory && c.memory.text) || '', (c.memory && c.memory.textOff) || ''].filter(Boolean).join('\n') : '';
                const groups = c.memSync === false ? [['on', batch.filter((m) => !m.off)], ['off', batch.filter((m) => m.off)]].filter((g) => g[1].length) : [['both', batch]];
                const res = [];
                for (const g of groups) { const ops = await runExtract(c, g[1].map((m) => lineOf(m, c.name)), g[0] === 'off' ? '线下相处记录' : '聊天记录', seed); if (!ops) throw new Error('parse'); res.push([g[0], ops]); }
                await save(charId, (cc) => { cc.mem2 = cc.mem2 || { facts: [], seq: 0, upTo: 0 }; res.forEach((r) => applyOps(cc, r[1], r[0])); cc.mem2.upTo = end; cc.mem2.ts = Date.now(); });
                n += res.reduce((s, r) => s + ((r[1].add || []).length), 0);
                if (end >= H.length) break;
            }
        } catch (e) { failAt[charId] = Date.now(); }
        busy[charId] = 0; try { paintLedger(); } catch (e) {} return n;
    }
    async function digestLines(charId, lines) {
        if (!API_KEY || !on('mpOn') || lines.length < 3) return;
        const c = getChar(charId); if (!c) return;
        try { const ops = await runExtract(c, lines.map((x) => '[通话] ' + (x.r === 'me' ? '我' : c.name) + '：' + String(x.t).replace(/\s+/g, ' ').slice(0, 160)), '一通电话的内容', ''); if (ops) await save(charId, (cc) => { cc.mem2 = cc.mem2 || { facts: [], seq: 0, upTo: 0 }; applyOps(cc, ops, 'both'); }); } catch (e) {}
        try { paintLedger(); } catch (e) {}
    }

    // ================= ② 提示词精简 =================
    // 提示词精简现在由 mind.js 统一负责（Mind.refine）；mind.js 没加载 / 被关掉时保持原样，不再在这里用字符串替换硬改
    function diet(s, c) { try { return on('mpDiet') && window.Mind && window.Mind.on() ? window.Mind.refine(s, c) : s; } catch (e) { return s; } }

    // ================= ③ 说话样本 =================
    function voice(c, off) {
        const H = (c.chatHistory || []).slice(-90), pool = [];
        H.forEach((m) => {
            if (m.role !== 'assistant' || m.recalled || m.thought === true || m.recv || m.cmoney || m.gen || m.img || !!m.off !== !!off) return;
            const t = String(m.content || '').replace(/\s+/g, ' ').trim(), lo = off ? 40 : 5, hi = off ? 130 : 60;
            if (t.length < lo || t.length > hi || /^\[/.test(t) || LEAK.some((r) => r.test(t))) return;
            if (!off && /[（(*]/.test(t.replace(/\([^)]{0,6}\)/g, ''))) return;
            pool.push(t);
        });
        const want = off ? 2 : 4, out = [];
        for (let i = 0; i < want && pool.length; i++) { const t = pool[Math.floor((i + 0.5) * pool.length / want)]; if (out.indexOf(t) < 0 && !out.some((o) => jac(grams(o), grams(t)) > 0.6)) out.push(t); }
        return out;
    }
    function voiceBlock(c, off) {
        if (!on('mpVoice')) return ''; const v = voice(c, off); if (v.length < 2) return '';
        return '\n\n【你平时说话的样子（取自你们真实的聊天，延续这个口吻和节奏，不要照抄原句）】\n' + v.map((x) => '- ' + x).join('\n');
    }

    // ================= ④ 出戏过滤 =================
    const LEAK = [/作为(一个)?\s*(AI|人工智能|语言模型|大模型|智能助手|虚拟助手)/i, /我是(一个)?\s*(AI|人工智能|语言模型|大模型|智能助手|虚拟助手)/i, /(as an ai|language model|i['’]?m an ai|i am an ai)/i, /希望以上(回答|内容|信息)(能|对)(你|您)?有(所)?帮助/, /(system prompt|系统提示词)/i];
    const isLeak = (s) => LEAK.some((r) => r.test(s));
    function oocClean(t) {
        if (!on('mpOoc')) return t; if (window.Mind && window.Mind.on()) return window.Mind.clean(t); const s = String(t == null ? '' : t); if (!isLeak(s)) return s;
        const out = s.split('\n').map((l) => isLeak(l) ? (l.match(/[^。！？!?]+[。！？!?]*/g) || []).filter((x) => !isLeak(x)).join('') : l).filter((l) => l.trim()).join('\n').trim();
        return out || s;
    }

    // ================= 挂接 =================
    const hooked = {};
    function hook(name, make) { try { if (hooked[name]) return; const old = window[name]; if (typeof old !== 'function') return; const nf = make(old); nf.__mp = 1; window[name] = nf; hooked[name] = 1; } catch (e) {} }
    function install() {
        hook('contextTail', (old) => function (c, scene) { let t = old.apply(this, arguments); try { if (c && on('mpOn')) t += block(c, scene); } catch (e) {} return t; });
        hook('buildChatMessages', (old) => function (userMessage, useHistory, charId) {
            MP.q = String(userMessage || ''); let r; try { r = old.apply(this, arguments); } finally { MP.q = ''; }
            try { const id = charId || getActiveCharId(), c = id ? getChar(id) : null; if (c && r && r[0] && r[0].role === 'system') r[0].content = diet(r[0].content, c) + voiceBlock(c, isOffline(c)); } catch (e) {}
            return r;
        });
        hook('personaSystem', (old) => function (c) { let s = old.apply(this, arguments); try { if (c) s = diet(s, c) + voiceBlock(c, false); } catch (e) {} return s; });
        hook('callPersona', (old) => function (charId, task) { MP.q = String(task || ''); try { return old.apply(this, arguments); } finally { MP.q = ''; } });
        hook('maybeSummarize', (old) => function (charId) { try { setTimeout(() => digest(charId, false), 1500); } catch (e) {} return old.apply(this, arguments); });
        hook('stripThink', (old) => function (t) { return oocClean(old.apply(this, arguments)); });
        hook('endCall', (old) => function () { let id = null, lines = []; try { if (callState && callState.charId) { id = callState.charId; lines = (callState.log || []).slice(); } } catch (e) {} const r = old.apply(this, arguments); if (id && lines.length >= 3) digestLines(id, lines); return r; });
    }

    // ================= ⑤ 通话：真正的多轮对话 =================
    function callClean(t) {
        t = String(t == null ? '' : t).replace(/[（(][^）)]{0,40}[）)]/g, '').replace(/\*[^*\n]{0,40}\*/g, '').replace(/^\s*(?:TA|你|我|[^\s：:]{1,8})[：:]\s*/, '').replace(/\n{2,}/g, '\n').trim();
        if (t.length > 360) { const cut = t.slice(0, 360), k = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('！'), cut.lastIndexOf('？'), cut.lastIndexOf('~'), cut.lastIndexOf('…')); t = (k > 120 ? cut.slice(0, k + 1) : cut) + (k > 120 ? '' : '…'); }
        return oocClean(t);
    }
    function installCall() {
        if (typeof window.callSpeak !== 'function' || window.callSpeak.__mp) return;
        const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').slice(0, n);
        window.callSpeak = async function (preset) {
            const st = callState, id = st.charId, cap = $('callCaption');
            if (!id || !API_KEY) { cap.textContent = '（通话中...）'; return; }
            if (st.busy) return;
            let my = preset;
            if (!preset) { my = await uiPrompt('对TA说点什么：'); if (my === null || my === undefined) return; my = String(my).trim(); if (!my) return; if (my.length > 300) my = my.slice(0, 300); }
            if (callState !== st) return;
            const first = preset === '（接起电话）';
            st.log = st.log || []; if (!first && my) st.log.push({ r: 'me', t: my });
            st.busy = true; cap.textContent = '......'; cap.scrollTop = 0;
            try {
                const c = getChar(id); MP.q = (first ? '' : my);
                const recent = (c.chatHistory || []).filter((m) => m.role === 'user' || m.role === 'assistant').slice(-10).map((m) => (m.role === 'user' ? '我' : c.name) + '：' + clip(m.content, 70)).join('\n');
                const sys = personaSystem(c) + '\n\n【现在在通话中】你们正在' + (st.type === 'video' ? '视频' : '语音') + '通话。像真的在打电话：口语、自然、亲密，1~3句话，总共不超过80个字；只说你要说的话，不写动作和括号旁白。接着前面的通话内容往下聊，我刚说过的事不用再问一遍。' + (recent ? '\n【通话前我们在微信上聊到】\n' + recent : '');
                MP.q = '';
                let turns = st.log.slice(-16).map((x) => ({ role: x.r === 'me' ? 'user' : 'assistant', content: clip(x.t, 300) }));
                while (turns.length && turns[0].role !== 'user') turns.shift();
                if (!turns.length || first) turns = [{ role: 'user', content: '（电话刚接通，我还没开口，你先自然地打个招呼。）' }];
                const msgs = [{ role: 'system', content: sys }].concat(mergeSameRole(turns));
                const text = callClean(await Promise.race([chatCompletion(msgs, 0.9), new Promise((_, rj) => setTimeout(() => rj(new Error('timeout')), 50000))]));
                if (callState !== st) return;
                if (text) st.log.push({ r: 'ta', t: text });
                cap.textContent = text || '（信号好像不太好...）'; cap.scrollTop = 0;
            } catch (e) { if (callState === st) cap.textContent = '（信号好像不太好...）'; }
            finally { st.busy = false; MP.q = ''; }
        };
        window.callSpeak.__mp = 1;
    }

    // ================= 界面：记忆账本 =================
    let ledgerChar = null;
    function paintLedger() { const box = $('mpBox'); if (box && ledgerChar) renderLedger(box); }
    function renderLedger(b) {
        const c = getChar(ledgerChar); if (!c) { b.innerHTML = '<div class="stg-empty">没有这个角色</div>'; return; }
        const L = facts(c).slice().sort((x, y) => (y.pin ? 1 : 0) - (x.pin ? 1 : 0) || (y.ts || 0) - (x.ts || 0));
        const pend = window.XFloor ? (() => { const H = c.chatHistory || [], F = XFloor.calc(H); return Math.max(0, F.total - XFloor.floorOfUp(F, Math.min((c.mem2 && c.mem2.upTo) || 0, H.length))); })() : Math.max(0, (c.chatHistory || []).length - ((c.mem2 && c.mem2.upTo) || 0));
        const tg = (k, label, sub) => '<div class="cell-item"><span>' + label + (sub ? '<small class="tk-sub">' + sub + '</small>' : '') + '</span><input type="checkbox" class="ios-switch" data-mp="' + k + '" ' + (on(k) ? 'checked' : '') + '></div>';
        b.innerHTML = '<p class="hint-line">' + esc(c.name) + ' 记得的具体事情（一条一句）。每次聊天、通话、用别的 app 时，会按和当前话题的相关度挑最有用的十来条带上。★ 钉住的一定会带。</p>'
            + '<div class="mp-list">' + (L.length ? L.map((f) => '<div class="mp-item' + (f.pin ? ' pin' : '') + '" data-id="' + esc(f.id) + '"><div class="mp-t"><em>' + esc(f.k) + '</em>' + (f.sc === 'off' ? '<em class="off">线下</em>' : f.sc === 'on' ? '<em class="on">线上</em>' : '') + '<span>' + esc(f.t) + '</span></div><div class="mp-ops"><button data-a="pin">' + (f.pin ? '★' : '☆') + '</button><button data-a="edit">改</button><button data-a="del">删</button></div></div>').join('') : '<div class="stg-empty">还没有记忆。聊上十来句后会自动整理，也可以点下面「立即整理」。</div>') + '</div>'
            + '<p class="hint-line">' + L.length + ' 条 · 还有 ' + pend + ' 楼聊天没整理' + (busy[c.id] ? ' · 正在整理…' : '') + '</p>'
            + '<div class="stg-btns"><button class="ghost" data-a="now">立即整理</button><button class="ghost" data-a="add">手动加一条</button><button class="ghost" data-a="clr">清空</button><button class="ghost" data-a="audit">提示词体检</button></div>'
            + '<p class="section-title">高级（出问题时可以单独关掉）</p><div class="cell-group">'
            + tg('mindOn', '统一整理（时间核对 / 记忆合并 / 活人感）', '把分散在各处的记忆和规则收成一份，不重复、不打架') + tg('mdLive', '活人感', '一份短而不冲突的说明，让 TA 像本人而不是助手') + tg('mdAnchor', '角色锚点', '每次回复前，把角色的核心性格、口吻和「先想想记得什么」再提醒一遍，减少出戏、忘事') + tg('mdQuick', '即时记住', '我说「记住 / 生日 / 叫我 / 约好」时，马上记进账本') + tg('mdRecall', '翻旧聊天', '聊到很久以前的事时，翻原始聊天记录找原话') + tg('mpOn', '记忆账本', '按相关度取记忆带给 TA') + tg('mpDiet', '提示词精简', '把冲突、重复的规则换成一份短说明') + tg('mpVoice', '说话样本', '用 TA 自己的真实回复当口吻示范') + tg('mpOoc', '出戏过滤', '删掉「作为 AI…」这类漏出来的句子') + '</div>';
    }
    async function onLedger(e) {
        const t = e.target, c = getChar(ledgerChar); if (!c) return;
        if (t.dataset && t.dataset.mp) { sset(t.dataset.mp, t.checked ? '1' : '0'); return; }
        const a = t.dataset && t.dataset.a; if (!a) return; const row = t.closest('.mp-item'), id = row && row.dataset.id;
        if (a === 'now') { t.disabled = true; t.textContent = '整理中…'; const n = await digest(ledgerChar, true); uiAlert(n ? '整理好了，新增 ' + n + ' 条' : '暂时没有新的内容可整理', 1800); paintLedger(); return; }
        if (a === 'add') { const v = await uiPrompt('加一条 TA 要记住的事（一句话）：', ''); if (!v || !String(v).trim()) return; await save(ledgerChar, (cc) => { cc.mem2 = cc.mem2 || { facts: [], seq: 0, upTo: 0 }; cc.mem2.seq = (cc.mem2.seq || 0) + 1; cc.mem2.facts.push({ id: 'f' + cc.mem2.seq, k: '约定', t: clean(v), ts: Date.now(), imp: 3, pin: true, sc: 'both' }); }); paintLedger(); return; }
        if (a === 'clr') { if (!(await uiConfirm('清空账本里所有记忆？聊天记录和其他记忆不受影响。', { ok: '清空' }))) return; await save(ledgerChar, (cc) => { cc.mem2 = { facts: [], seq: 0, upTo: (cc.chatHistory || []).length }; }); paintLedger(); return; }
        if (a === 'audit') { if (window.Mind) window.Mind.openAudit(ledgerChar); else uiAlert('统一整理模块没有加载'); return; }
        if (!id) return;
        if (a === 'pin') await save(ledgerChar, (cc) => { const f = facts(cc).find((x) => x.id === id); if (f) f.pin = !f.pin; });
        else if (a === 'del') await save(ledgerChar, (cc) => { cc.mem2.facts = facts(cc).filter((x) => x.id !== id); });
        else if (a === 'edit') { const f = facts(c).find((x) => x.id === id); const v = await uiPrompt('改写这条记忆：', f ? f.t : '', { multi: true }); if (v && String(v).trim()) await save(ledgerChar, (cc) => { const g = facts(cc).find((x) => x.id === id); if (g) { g.t = clean(v); g.ts = Date.now(); } }); }
        paintLedger();
    }
    window.openLedger = function (charId) {
        ledgerChar = charId || (typeof currentChatCharId !== 'undefined' ? currentChatCharId : null) || getActiveCharId(); if (!ledgerChar) { uiAlert('先选一个角色'); return; }
        stageOpen('记忆账本', (b) => { b.innerHTML = '<div id="mpBox"></div>'; const box = $('mpBox'); renderLedger(box); box.addEventListener('click', onLedger); box.addEventListener('change', onLedger); }, () => { ledgerChar = null; });
    };
    function buildEntry() {
        const anchor = $('memStatus'); if (!anchor || $('mpEntry')) return;
        const d = document.createElement('div'); d.id = 'mpEntry'; d.className = 'cell-group'; d.style.marginTop = '10px';
        d.innerHTML = '<div class="cell-item" style="cursor:pointer"><span>记忆账本（TA 记得的具体事）</span><span class="cell-arrow">›</span></div>';
        d.firstChild.onclick = () => window.openLedger(); anchor.insertAdjacentElement('afterend', d);
    }

    install(); installCall(); buildEntry();
    setTimeout(() => { install(); installCall(); buildEntry(); }, 1500);   // 兜底：其他模块晚加载时再挂一次
    window.MemPlus = { digest: digest, pick: pick, diet: diet, oocClean: oocClean, voice: voice, applyOps: applyOps, grams: grams };
})();
