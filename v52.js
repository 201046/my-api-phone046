/* v52.js —— 微信小号（反向的小号：我伪装成陌生人，用「微信号」去加 TA）
 *
 * 流程：我 → 微信小号 → 切换到小号 → 通讯录 → 添加朋友 → 搜 TA 的微信号 → 发验证消息
 *       → TA 按人设决定通过 / 不理（我可以「强制通过」）→ 通过后是微信里的一个普通联系人（只在小号模式里能看到）
 *
 * 记忆互通（重点）：
 *   - 小号这条聊天 = TA 自己的经历。主号聊天里 TA 一定知道：谁加过 TA、验证消息是什么、通没通过、小号里聊过什么
 *     （写进 TA 的记忆 + 每次说话前的提示词），我随口提起陌生人 / 加好友，TA 不会装不知道；
 *   - 反过来，小号聊天时 TA 带着自己全部的记忆，但把我当陌生人；是否起疑、是否认出，由人设决定（可设「认不出」）。
 *   - 对方的认知口径：TA 记得「有个陌生人」，不知道那是我，直到被揭穿 / 认出。
 * 只新增，不改原有数据结构；出错只影响本页面。
 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const MIN = 60000, KEY = 'xhData';
    const rnd = (a, b) => a + Math.random() * (b - a);
    const clip = (t, n) => { t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    const withT = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
    const hash36 = (s) => { let h = 5381; for (const ch of String(s)) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; return h.toString(36); };
    const hue = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
    const ATT = {
        wary: '警惕：对陌生人戒备心重，多半不会轻易通过，聊天也保持距离、爱盘问',
        easy: '随和：对陌生人比较友善，愿意聊聊，但对方仍只是个客气的陌生人',
        mood: '看心情：按你当下的心情、忙不忙、验证消息有没有让你有好感来决定'
    };
    const ATT_LABEL = { wary: '警惕', easy: '随和', mood: '看心情' };
    const SHARP_LABEL = { persona: '看人设（会起疑 / 可能认出）', blind: '认不出（盲盒）' };

    /* ---------- 数据 ---------- */
    function D() {
        let o = {}; try { o = JSON.parse(store.getItem(KEY) || '{}') || {}; } catch (e) { }
        o.acc = Object.assign({ name: '', gender: '保密', sig: '', desc: '', wxid: '' }, o.acc || {});
        o.reqs = Array.isArray(o.reqs) ? o.reqs : []; o.mode = o.mode === 'alt' ? 'alt' : 'main'; o.unseen = o.unseen || 0;
        return o;
    }
    function save(o) { try { o.reqs = o.reqs.slice(0, 60); store.setItem(KEY, JSON.stringify(o)); } catch (e) { } }
    function upd(fn) { const o = D(), r = fn(o); save(o); return r; }
    const rawChars = () => { try { return JSON.parse(store.getItem('characters') || '[]'); } catch (e) { return []; } };
    function editChar(id, fn) { const cs = rawChars(), c = cs.find((x) => x.id === id); if (!c) return null; fn(c); saveChars(cs); return c; }
    const mode = () => D().mode;
    const myWxid = () => { const a = D().acc; return a.wxid || ('wxid_' + hash36('xh' + (a.name || 'me'))); };
    const wxidOf = (c) => String(c.wxid || ('wxid_' + hash36(c.id) + hash36(c.name || 'x')).slice(0, 15)).toLowerCase();
    const isReal = (c) => c && !c.altOf && !c.ghostOf;
    const reqOf = (cid) => D().reqs.find((r) => r.altId === cid);
    function avatarSvg(nm) {
        const h = hue(nm), ch = esc((String(nm).trim().slice(0, 1) || '?').toUpperCase());
        return 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="hsl(' + h + ',14%,70%)"/><text x="40" y="53" text-anchor="middle" font-size="38" font-family="-apple-system,PingFang SC,sans-serif" font-weight="600" fill="#fff">' + ch + '</text></svg>');
    }
    // 写进 TA 自己的记忆（和聊天、别的软件里的互动是同一份）
    function mem(charId, text, o) { try { if (window.TK && TK.remember) TK.remember(charId, text, Object.assign({ type: 'xh' }, o || {})); } catch (e) { } }
    const hasKey = () => { try { return !!API_KEY; } catch (e) { return false; } };

    /* ---------- hook 工具（和 v50 同一套做法：包一层，不改原函数） ---------- */
    function setG(name, f) { window[name] = f; try { (0, eval)(name + ' = window.' + name); } catch (e) { } }
    function hook(name, make, tag) {
        tag = tag || name;
        try { const old = window[name]; if (typeof old !== 'function' || (old.__xh && old.__xh[tag])) return; const nf = make(old); nf.__xh = Object.assign({}, old.__xh || {}); nf.__xh[tag] = 1; setG(name, nf); } catch (e) { }
    }

    /* ================= 1. 小号 = 微信里一个普通联系人，和 TA 本人共用记忆，但 TA 把我当陌生人 ================= */
    const actorOf = (c) => (c && c.altOf) ? getChar(c.altOf) : null;
    const altsOf = (a) => a ? rawChars().filter((x) => x.altOf === a.id) : [];
    function altFacts(a) {   // 小号里聊出来的事实：带上「陌生人」前缀，免得和「我」（主号）混成一个人
        const out = [];
        altsOf(a).forEach((g) => ((g.mem2 && g.mem2.facts) || []).forEach((f) => out.push(Object.assign({}, f, { id: g.id + ':' + f.id, t: typeof f.t === 'string' ? '（和陌生人「' + (g.xhNick || '小号') + '」聊的）' + f.t : f.t }))));
        return out;
    }
    // v85：陌生人聊天里，角色卡中「和用户 / 对我的关系」的条目整条拿掉（以前原样带进提示词，TA 就对陌生人有好感、叫爱称）
    const REL_T = /(用户|对我|对你|我们|你们|恋人|情侣|对象|爱称|称呼我|叫我|怎么认识|初遇|相识|对.{0,3}态度|关系设定|与我|和我|跟我|互动规则|亲密|CallMe|Attitude|HowMet|\{\{user\}\})/i;
    function relSafeCard(card) {
        if (!card || typeof card !== 'object') return card;
        const c = Object.assign({}, card);
        ['CallMe', 'Attitude', 'HowMet'].forEach((k) => { delete c[k]; });
        if (Array.isArray(c.sections)) c.sections = c.sections.filter((x) => !REL_T.test(String((x && x.g) || '') + ' ' + String((x && x.t) || '')));
        return c;
    }
    function altView(c, a) {   // 用 TA 本人的资料和记忆去想，聊天记录是小号这一条
        // 注意：大号里和「我」有关的记忆 / 笔记 / 通话 / 互动记录 / 亲密度 / 约定 / 养成 / 查岗 / 朋友圈可见内容，一律不带进小号聊天
        // （以前带进来了，TA 满脑子都是和主号的感情，对陌生人就莫名有好感、很 OOC）
        const lf = a.life ? Object.assign({}, a.life, { vows: [], days: [], nest: null, checkin: { morning: [], night: [] }, capsules: [], orders: [], peek: undefined }) : undefined;
        const base = Object.assign({}, a, { card: relSafeCard(a.card), chatHistory: c.chatHistory, offline: c.offline, memSync: c.memSync, altOf: c.altOf, personaId: undefined,
            cut: c.cut, notebook: [], callMemo: [], activity: [], intimacy: 0, peekOn: false, miss: undefined, missLog: undefined, moments: [], life: lf,
            memory: { text: '', textOff: '', upTo: 0 }, memBook: { items: [], pin: '', up: 0 } });
        const facts = [];
        altsOf(a).forEach((g) => { if (g.id !== c.id) ((g.mem2 && g.mem2.facts) || []).forEach((f) => facts.push(Object.assign({}, f, { id: g.id + ':' + f.id, t: typeof f.t === 'string' ? '（和陌生人「' + (g.xhNick || '小号') + '」聊的）' + f.t : f.t }))); });
        ((c.mem2 && c.mem2.facts) || []).forEach((f) => facts.push(Object.assign({}, f, { id: c.id + ':' + f.id, t: typeof f.t === 'string' ? '（和这位陌生人聊的）' + f.t : f.t })));
        base.mem2 = { facts: facts, seq: 0, upTo: 0 };
        return base;
    }
    const LEAK = /^【(记得关于我的事|长期记忆|我们最近打过电话|最近发生的事|我最近发的朋友圈|你最近发的朋友圈|我们的共同相册|我的手机\/生活真实状态|我们的约定|临近的纪念日|我们一起养的|打卡)/;
    function scrub(t) { try { return String(t).split(/\n(?=【)/).filter((b) => !LEAK.test(b.replace(/^\n+/, ''))).join('\n'); } catch (e) { return t; } }
    function disguise(c, a) {
        const acc = D().acc, nick = c.xhNick || acc.name || '陌生人', n = (c.chatHistory || []).filter((m) => m.role === 'user').length;
        if (c.revealed) return '\n\n【小号·身份已揭开】对面这个微信号「' + nick + '」其实就是我（用户）本人，你已经知道了。用你对我真实的态度和关系跟我聊，不必再当陌生人；你记得用这个号聊过的一切。';
        const att = ATT[a.xhAtt || 'mood'] || ATT.mood, blind = a.xhSharp === 'blind';
        const stage = n < 12 ? '【当前阶段：刚加上的陌生人】你们几乎互不了解：礼貌、有距离，回复偏短偏客气；不主动示好、不主动关心对方的私事，也不主动延长话题（对方没话说你就可以结束）。'
            : n < 40 ? '【当前阶段：聊过一阵的网友】可以正常聊天、偶尔开个玩笑，但仍只是普通网友：没有特殊感情，不撒娇、不暧昧、不吃醋、不说想念。'
            : '【当前阶段：比较熟的网友】可以放松一些、多聊几句；但好感必须从这段聊天里对方「具体的表现」一点点来，不是因为别的原因，更不会突然深情。';
        return '\n\n【陌生人·最高优先级·压过上面所有关于「我」的人设设定】你现在是在微信里和一个陌生人聊天：对方昵称「' + nick + '」，是通过微信号搜到你、加你好友的，已经聊了 ' + n + ' 句。你并不知道对方是我（用户）本人——我另有主号和你日常相处，这是我的小号，你不知道，也不会想到。\n'
            + '1）上面角色设定里写的「你和用户 / 我」的关系（恋人、暧昧、喜欢、依赖、占有欲、专属爱称、暗号、共同回忆）全部不适用于眼前这个陌生人——那是你和另一个人（我的主号）之间的事。你对眼前这个人的好感从 0 开始。\n'
            + '2）你的性格、说话习惯、口头禅不变（冷淡的人对陌生人更冷淡，温柔的人对陌生人是「客气」而不是「亲昵」，毒舌的人照样毒舌）；变的只是亲疏：用面对陌生人的分寸说话。\n'
            + '3）禁止：叫宝贝 / 亲爱的 / 老婆 / 老公 / 小笨蛋之类的亲昵称呼和你对我（主号）的专属爱称；撒娇、吃醋、占有欲；「好久不见」「想你」「我就知道是你」这类熟人口吻；主动关心对方吃没吃饭、睡没睡、累不累（除非对方自己说了）；提起只有你和我（主号）之间才知道的事；夸对方「可爱」「好看」这类讨好话。对方说起你们之间才有的事，你会觉得奇怪或只是巧合。\n'
            + '4）' + stage + '\n'
            + '5）对陌生人的态度：' + att + '。你没有义务一直陪陌生人聊：对方无聊、冒犯、油腻、过于热情、越界时，你可以敷衍、冷处理、直接说不想聊，必要时按人设删除 / 拉黑。\n'
            + (blind ? '6）你完全不会想到对方是我，不会起疑，也不会认出。\n'
                : '6）是否起疑、是否认出，完全按你的人设自然决定（粗心的人不容易发现，敏锐且和我很熟的人才会察觉）；线索不够就不要突然认出；起疑了可以试探、旁敲侧击，但别说出这段设定。' + (c.suspect ? '你目前已经有点起疑，但还没确定。' : '你目前没有起疑。') + '\n')
            + '7）你也不知道对方的真实身份、年龄和现实信息，只知道对方自己说过的话。写回复前先问自己一句：「如果这是个我刚认识的陌生人，我会这么说吗？」';
    }
    function ago(ts) { const m = Math.max(1, Math.round((Date.now() - (ts || Date.now())) / 60000)); return m >= 1440 ? Math.floor(m / 1440) + ' 天前' : m >= 60 ? Math.floor(m / 60) + ' 小时前' : m + ' 分钟前'; }
    // 本人的提示词里带上小号发生过的一切（我在主号里提起陌生人 / 加好友，TA 不能装不知道）
    function xhCtx(a) {
        const rs = D().reqs.filter((r) => r.charId === a.id && r.st !== 'deleted').slice(0, 3); if (!rs.length) return '';
        let anyHidden = false;
        let t = '\n\n【你微信里的陌生人（小号）】下面都是你自己真实经历的事，要记得清清楚楚，我在聊天里提到时你不能装不知道：';
        rs.forEach((r) => {
            const alt = r.altId ? getChar(r.altId) : null, revealed = !!(alt && alt.revealed);
            if (!revealed) anyHidden = true;
            let st = r.st === 'accepted' ? (r.forced ? '你起初没通过，后来还是通过了（你自己也说不清为什么）' : '你通过了') : r.st === 'expired' ? '你一直没理它' : '你还没处理 / 没通过';
            t += '\n- 陌生人「' + r.nick + '」' + ago(r.ts) + '用微信号搜到你，验证消息「' + clip(r.hello, 30) + '」，' + st + (r.say ? '（你当时的想法：' + clip(r.say, 40) + '）' : '') + (revealed ? '；你已经知道这个号其实是我（用户）的小号' : '') + '。';
            if (alt) {
                const h = (alt.chatHistory || []).filter((m) => (m.role === 'user' || m.role === 'assistant') && !m.recalled).slice(-12).map((m) => (m.role === 'user' ? '对方：' : '你：') + clip(m.content, 50)).join('\n');
                if (h) t += '\n  你们在微信里聊过（最近）：\n' + h.replace(/^/gm, '  ');
                const fx = ((alt.mem2 && alt.mem2.facts) || []).slice(-6).map((f) => clip(f.t, 40)).filter(Boolean);
                if (fx) t += '\n  你记得关于 TA 的：' + fx.join('；');
            }
        });
        t += anyHidden ? '\n（你不知道那个陌生人是我，别把 TA 当成我；但如果我在聊天里提起陌生人、加好友、有人搭讪之类，你要按这些真实经历自然回应——比如吐槽、好奇、讲给我听——不要装没发生，也不要编造没发生过的细节。）' : '\n（小号的事我已经知道了，不必再瞒；你记得用小号聊过的一切。）';
        return t;
    }
    let inB = 0;
    function installAlt() {
        hook('contextTail', (old) => function (c, scene) {
            if (!c) return old.apply(this, arguments);
            const a = actorOf(c);
            if (a) {
                let t; try { const args = Array.prototype.slice.call(arguments); args[0] = altView(c, a); t = old.apply(this, args); } catch (e) { return old.apply(this, arguments); }
                try { t = scrub(t); } catch (e) { }
                try { if (!inB) t += disguise(c, a); } catch (e) { }
                return t;
            }
            let t = old.apply(this, arguments);
            try { if (isReal(c)) t += xhCtx(c); } catch (e) { }
            return t;
        });
        hook('buildCharacterCard', (old) => function (char, scene) {
            const a = actorOf(char); if (!a) return old.apply(this, arguments);
            let out = old.call(this, altView(char, a), scene);
            try { if (!char.revealed) out = '【重要·场景】接下来你要聊的，是一个刚通过微信搜到你、加你好友的陌生人，不是你熟悉的那个人。下面设定里所有写到「你和用户 / 我」的关系、感情、称呼、暗号都不适用于 TA。\n\n' + out; } catch (e) { }
            return out;
        });
        hook('worldIdsOfChar', (old) => function (c) { const a = actorOf(c); return old.call(this, a || c); });
        hook('buildChatMessages', (old) => function (userMessage, useHistory, charId) {
            inB++; let r; try { r = old.apply(this, arguments); } finally { inB--; }
            try { const c = getChar(charId || getActiveCharId()), a = actorOf(c); if (a && r && r[0] && r[0].role === 'system') r[0].content += disguise(c, a); } catch (e) { }
            return r;
        });
        // 「我」的人设：小号这条聊天里，TA 眼中的我就是小号的资料
        hook('userFor', (old) => function (c) {
            const ch = typeof c === 'string' ? getChar(c) : c;
            if (ch && ch.altOf) { const a = D().acc; return { id: 'xh', isDefault: false, name: a.name || '陌生人', gender: a.gender || '保密', sig: a.sig || '', desc: a.desc || '', avatarData: a.avatar || avatarSvg(a.name || '陌') }; }
            return old.apply(this, arguments);
        });
        // 头像直接用 TA 本人的，不重复存一份大图
        ['charChatAvatarInner', 'charAvatarInner'].forEach((n) => hook(n, (old) => function (c) { const a = actorOf(c); return old.call(this, a ? Object.assign({}, a, { id: c.id }) : c); }));
    }

    /* ================= 2. 列表只显示当前模式的联系人（主号看不到小号联系人，小号看不到主号的） ================= */
    function withFilter(fn, self, args) {
        const m = mode(), rawGet = window.getChars, rawSave = window.saveChars, rawGroups = window.getGroups;
        const vis = (c) => m === 'alt' ? !!c.altOf : !c.altOf;
        setG('getChars', function () { return rawGet.apply(this, arguments).filter(vis); });
        setG('saveChars', function (arr) { const ids = new Set((arr || []).map((c) => c.id)), hid = rawGet().filter((c) => !vis(c) && !ids.has(c.id)); return rawSave.call(this, (arr || []).concat(hid)); });
        if (m === 'alt' && typeof rawGroups === 'function') setG('getGroups', function () { return []; });
        try { return fn.apply(self, args); }
        finally { setG('getChars', rawGet); setG('saveChars', rawSave); if (typeof rawGroups === 'function') setG('getGroups', rawGroups); }
    }
    function installFilters() { /* v83：不再临时替换 getChars；列表一律在源头用 vChars / vGroups 过滤 */ }
    let inFilter = 0;

    /* ================= 3. 切换账号 + 小号资料 ================= */
    function refreshAll() { try { renderChatList(); } catch (e) { } try { renderContacts(); } catch (e) { } try { renderAllPickers(); } catch (e) { } paintMe(); pills(); titleSync(); }
    function setMode(m) {
        upd((o) => { o.mode = m; if (m === 'alt') o.unseen = 0; });
        document.body.classList.toggle('xh-alt', m === 'alt');
        xhPage = null; refreshAll();
        try { const cur = document.querySelector('#wechatTabs .tab.active'); if (m === 'alt' && cur && cur.dataset.tab === 'moments') switchWechatTab('chat'); } catch (e) { }
        titleSync();
    }
    function pills() {
        ['wechatTabChat', 'wechatTabContacts'].forEach((id) => {
            const p = $(id); if (!p) return; let el = p.querySelector('.xh-pill');
            if (!el) { el = document.createElement('div'); el.className = 'xh-pill'; el.innerHTML = '<span>小号模式 · ' + '<b></b></span><button type="button">回到主号</button>'; p.insertBefore(el, p.firstChild); el.querySelector('button').onclick = () => setMode('main'); }
            const b = el.querySelector('b'); if (b) b.textContent = D().acc.name || '未设置昵称';
        });
    }
    function paintMe() {
        const sa = document.querySelector('#wechatTabMe .scroll-area'); if (!sa) return;
        let box = $('xhMe'); if (!box) { box = document.createElement('div'); box.id = 'xhMe'; box.className = 'me-section'; const card = sa.querySelector('.me-card'); sa.insertBefore(box, card ? card.nextSibling : sa.firstChild); box.addEventListener('click', onMe); }
        const o = D(), alt = o.mode === 'alt', nm = o.acc.name || '';
        let h;
        if (alt) {
            h = '<div class="xh-card"><img src="' + (o.acc.avatar || avatarSvg(nm || '小')) + '" alt=""><div><b>' + esc(nm || '小号') + '</b><p>微信号：' + esc(myWxid()) + '</p>' + (o.acc.sig ? '<p>' + esc(o.acc.sig) + '</p>' : '') + '</div></div>'
                + '<div class="cell-group">'
                + '<div class="cell-item" data-xh="goadd" style="cursor:pointer"><span>添加朋友（搜微信号）</span><span class="cell-arrow">›</span></div>'
                + '<div class="cell-item" data-xh="prof" style="cursor:pointer"><span>小号资料</span><span class="cell-arrow">›</span></div>'
                + '<div class="cell-item" data-xh="acct" style="cursor:pointer"><span>切换账号</span><span class="cell-arrow">当前：小号 ›</span></div></div>'
                + '<p class="hint-line" style="margin:6px 2px 0">现在是小号：这里的聊天、通讯录和主号完全分开，TA 会把你当陌生人。</p>';
        } else {
            h = '<p class="section-title">账号</p><div class="cell-group">'
                + '<div class="cell-item" data-xh="acct" style="cursor:pointer"><span>切换账号' + (o.unseen ? '<i class="xh-dot"></i>' : '') + '</span><span class="cell-arrow">当前：主号 ›</span></div>'
                + '<div class="cell-item" data-xh="prof" style="cursor:pointer"><span>小号资料</span><span class="cell-arrow">' + esc(nm || '还没设置') + ' ›</span></div></div>';
        }
        if (box._h !== h) { box.innerHTML = h; box._h = h; }
    }
    function goAdd() {
        xhPage = 'add'; xhHit = null; xhQ = '';
        try { switchWechatTab('contacts'); } catch (e) { }
        try { renderContacts(); } catch (e) { }
    }
    function accountSheet() {
        return new Promise((resolve) => {
            const o = D(), mask = document.createElement('div'); mask.className = 'xh-mask';
            const mainName = store.getItem('myName') || '我', chk = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.500 4.500L19 7.500"/></svg>';
            const row = (k, nm, sub, img, on) => '<div class="xh-acc' + (on ? ' on' : '') + '" data-k="' + k + '">' + img + '<div class="xh-accm"><b>' + esc(nm) + '</b><p>' + esc(sub) + '</p></div><span class="xh-chk">' + (on ? chk : '') + '</span></div>';
            mask.innerHTML = '<div class="xh-sheet"><h3>切换账号</h3><p class="xh-tip">两个微信号完全独立：各自的好友、聊天、群聊互不相通。</p>'
                + row('main', mainName, '主号', '<i class="xh-ini" style="--h:' + hue(mainName) + '">' + esc(String(mainName).slice(0, 1)) + '</i>', o.mode === 'main')
                + row('alt', o.acc.name || '小号（还没设置）', o.acc.name ? '小号 · 微信号 ' + myWxid() : '点这里先设置小号资料', '<img src="' + (o.acc.avatar || avatarSvg(o.acc.name || '小')) + '" alt="">', o.mode === 'alt')
                + '<div class="xh-btns"><button type="button" id="xhAccProf">小号资料</button><button type="button" id="xhAccCancel">取消</button></div></div>';
            document.body.appendChild(mask);
            const close = (v) => { mask.remove(); resolve(v); };
            mask.addEventListener('click', (e) => { if (e.target === mask) { close(null); return; } const r = e.target.closest('.xh-acc'); if (r) close(r.dataset.k); });
            $('xhAccCancel').onclick = () => close(null);
            $('xhAccProf').onclick = async () => { mask.remove(); await profileSheet(); paintMe(); pills(); resolve(null); };
        });
    }
    async function switchAccount() {
        const v = await accountSheet(); if (!v || v === D().mode) return;
        if (v === 'alt' && !D().acc.name) { uiAlert('先设置一下小号资料吧'); await profileSheet(); if (!D().acc.name) return; }
        setMode(v); uiAlert(v === 'alt' ? '已切换到小号' : '已切换到主号', 1400);
    }
    async function onMe(e) {
        const d = e.target.closest('[data-xh]'); if (!d) return; const k = d.dataset.xh;
        if (k === 'prof') { await profileSheet(); paintMe(); pills(); }
        else if (k === 'acct') await switchAccount();
        else if (k === 'goadd') goAdd();
    }
    function titleSync() {   // 顶部标题 / 右上角「＋」：小号模式下标题带「小号」，「＋」直接变成添加朋友
        const t = $('chatAppTitle'); if (t) t.textContent = mode() === 'alt' ? '微信 · 小号' : '微信';
        const app = $('chatApp'), hd = app && app.querySelector('.app-header'); if (hd && !hd._xh) {
            hd._xh = 1;
            hd.addEventListener('click', (e) => { if (mode() !== 'alt') return; const b = e.target.closest('.hdr-btn'); if (!b) return; e.stopPropagation(); e.preventDefault(); goAdd(); }, true);
        }
    }
    function profileSheet() {
        return new Promise((resolve) => {
            const a = D().acc, mask = document.createElement('div'); mask.className = 'xh-mask';
            mask.innerHTML = '<div class="xh-sheet"><h3>小号资料</h3><p class="xh-tip">TA 看到的就是这些：一个陌生人。</p>'
                + '<label>头像</label><div class="xh-avrow"><img id="xhAvImg" src="' + (a.avatar || avatarSvg(a.name || '小')) + '" alt=""><button type="button" id="xhAvBtn">更换头像</button><button type="button" id="xhAvClr">清除</button></div>'
                + '<label>昵称</label><input id="xhName" maxlength="12" placeholder="例如：晚风 / 阿衍" value="' + esc(a.name) + '">'
                + '<label>性别</label><select id="xhGender"><option>女生</option><option>男生</option><option>保密</option></select>'
                + '<label>个性签名（可选）</label><input id="xhSig" maxlength="40" value="' + esc(a.sig) + '">'
                + '<label>这个陌生人的设定（TA 能从你说的话里看出来的：身份、性格、说话方式）</label><textarea id="xhDesc" rows="4" placeholder="例如：刚毕业的插画师，话不多，爱养猫，说话比较冷淡">' + esc(a.desc) + '</textarea>'
                + '<label>我的微信号</label><input id="xhWx" maxlength="20" placeholder="字母开头，6-20 位" value="' + esc(a.wxid || myWxid()) + '">'
                + '<div class="xh-btns"><button type="button" id="xhCancel">取消</button><button type="button" class="ok" id="xhSave">保存</button></div></div>';
            document.body.appendChild(mask); $('xhGender').value = a.gender || '保密';
            let av = a.avatar || '';
            $('xhAvBtn').onclick = () => { try { homePickImage((d) => { if (d) { av = d; $('xhAvImg').src = d; } }, 256); } catch (e) { uiAlert('选择图片失败'); } };
            $('xhAvClr').onclick = () => { av = ''; $('xhAvImg').src = avatarSvg(($('xhName').value || a.name || '小')); };
            const close = () => { mask.remove(); resolve(); };
            $('xhCancel').onclick = close; mask.addEventListener('click', (e) => { if (e.target === mask) close(); });
            $('xhSave').onclick = () => {
                const nm = $('xhName').value.trim(); if (!nm) { uiAlert('给小号起个昵称吧'); return; }
                const wx = $('xhWx').value.trim(); if (wx && !/^[a-zA-Z][-_a-zA-Z0-9]{5,19}$/.test(wx)) { uiAlert('微信号要字母开头，6-20 位字母 / 数字 / 下划线'); return; }
                upd((o) => { o.acc = { name: nm, gender: $('xhGender').value, sig: $('xhSig').value.trim(), desc: $('xhDesc').value.trim(), wxid: wx, avatar: av }; });
                        pills(); close();
            };
        });
    }

    /* ================= 4. 搜微信号 → 发申请 → TA 按人设决定 ================= */
    let xhPage = null, xhHit = null, xhMsg = '', xhQ = '';
    function findByWxid(q) { q = String(q || '').trim().toLowerCase(); if (!q) return null; return rawChars().find((c) => isReal(c) && wxidOf(c) === q) || null; }
    async function sendRequest(a, hello) {
        const nick = D().acc.name, rid = 'xr_' + Date.now().toString(36);
        upd((o) => { o.reqs.unshift({ id: rid, charId: a.id, nick: nick, hello: hello, st: 'pending', ts: Date.now(), decision: '', say: '', readyAt: 0 }); });
        mem(a.id, '有个陌生人「' + nick + '」用微信号搜到你，发来好友申请，验证消息「' + clip(hello, 30) + '」（你不知道对方是谁，还没处理）', { fact: true, imp: 2, k: '事件' });
        decide(rid);
        return rid;
    }
    async function decide(rid) {
        const r = D().reqs.find((x) => x.id === rid), a = r && getChar(r.charId); if (!r || !a) return;
        const acc = D().acc, att = a.xhAtt || 'mood';
        let dec = '', say = '';
        if (hasKey()) {
            const task = timeContext() + '\n你的微信收到一条陌生人的好友申请：对方昵称「' + r.nick + '」，' + (acc.gender && acc.gender !== '保密' ? '性别' + acc.gender + '，' : '') + (acc.sig ? '签名「' + clip(acc.sig, 30) + '」，' : '') + '验证消息「' + clip(r.hello, 40) + '」。你不认识 TA（不知道 TA 和我有什么关系）。\n你对陌生人的态度：' + ATT[att] + '。\n请完全按你的人设（性格、当下的状态、你和我现在的关系、你平时加不加陌生人）决定：accept=通过，ignore=先晾着不理，reject=不通过。\n只输出JSON：{"decision":"accept或ignore或reject","say":"你此刻真实的想法，第一人称，30字内"}';
            for (let i = 0; i < 2 && !dec; i++) {
                try { const j = parseJSONLoose(await withT(callPersona(a.id, task, 1.0), 60000)); if (j && /^(accept|ignore|reject)$/.test(String(j.decision))) { dec = String(j.decision); say = oneLine(j.say || '').slice(0, 60); } } catch (e) { }
            }
        }
        { const cur = D().reqs.find((x) => x.id === rid); if (!cur || cur.st !== 'pending') return; }   // 等 TA 想的时候，我已经强制通过 / 对方已经没了，就不用再记了
        if (!dec) { const p = att === 'easy' ? 0.85 : att === 'wary' ? 0.25 : 0.55; dec = Math.random() < p ? 'accept' : 'ignore'; }
        const delay = (dec === 'accept' ? rnd(1, 5) : rnd(2, 8)) * MIN;
        upd((o) => { const x = o.reqs.find((v) => v.id === rid); if (x) { x.decision = dec; x.say = say; x.readyAt = Date.now() + delay; } });
        mem(a.id, '你看了陌生人「' + r.nick + '」的好友申请，' + (dec === 'accept' ? '决定通过' : dec === 'ignore' ? '决定先晾着' : '决定不通过') + (say ? '：' + clip(say, 40) : ''), { fact: false, imp: 1 });
    }
    // 通过（forced = 我强制通过）
    function acceptReq(rid, forced) {
        const r = D().reqs.find((x) => x.id === rid), a = r && getChar(r.charId); if (!r || !a || r.altId) return null;
        const cid = 'xh_' + Date.now().toString(36), now = Date.now();
        const alt = { id: cid, name: a.name, avatar: a.avatar, avatarData: a.avatarData || null, chatAv: a.chatAv, gender: a.gender, look: a.look, worldIds: Array.isArray(a.worldIds) ? a.worldIds.slice() : undefined, card: {},
            chatHistory: [{ role: 'user', content: r.hello, ts: now - 1000, read: true, noBanner: true, off: false }, { role: 'system', content: '「' + a.name + '」通过了你的朋友验证请求，现在可以开始聊天了', ts: now }],
            moments: [], altOf: a.id, revealed: false, suspect: false, peekOn: false, xhNick: r.nick, createdTs: now };
        const cs = rawChars(); cs.push(alt); if (!saveChars(cs)) return null;
        upd((o) => { const x = o.reqs.find((v) => v.id === rid); if (x) { x.st = 'accepted'; x.altId = cid; x.at = now; x.forced = !!forced; x.greetAt = now + (forced ? rnd(0.3, 1.2) : rnd(0.5, 4)) * MIN; x.greeted = false; } if (mode() !== 'alt') o.unseen = (o.unseen || 0) + 1; });
        mem(a.id, forced ? '陌生人「' + r.nick + '」的好友申请你一开始没通过，后来不知怎么通过了（手滑 / 改了主意都有可能），现在能聊天了（你不知道 TA 是谁）' : '你通过了陌生人「' + r.nick + '」的好友申请，现在能在微信里和 TA 聊天了（你不知道 TA 是谁）', { fact: true, imp: 2, k: '事件' });
        refreshAll();
        return cid;
    }
    async function greet(r) {
        upd((o) => { const x = o.reqs.find((v) => v.id === r.id); if (x) x.greeted = true; });
        const alt = getChar(r.altId); if (!alt) return;
        let line = '';
        for (let i = 0; i < 2 && !line && hasKey(); i++) {
            try {
                line = oneLine(await withT(callPersona(alt.id, timeContext() + '\n你刚刚通过了陌生人「' + r.nick + '」的好友申请（对方的验证消息是「' + clip(r.hello, 40) + '」）。' + (r.forced ? '注意：你之前其实没打算通过它，现在却通过了，请顺口给出一个合理的说法（手滑、刚看到、改了主意……按人设）。' : '') + '请像真人在微信里那样，对这位陌生人自然地说一句，口语30字内。只输出这句话。', 1.0), 60000));
            } catch (e) { }
        }
        if (/^\s*\{/.test(line)) { const j = parseJSONLoose(line); line = j ? oneLine(j.say || j.text || j.reply || '') : ''; }
        if (!line) line = '你好，刚看到你的申请';
        pushHistory(alt.id, { role: 'assistant', content: line });
        try { if (chatRoomOpen() && currentChatCharId === alt.id) renderChatMessages(); } catch (e) { }
        if (mode() === 'alt') { try { uiAlert(alt.name + ' 通过了你的好友申请', 2200); } catch (e) { } }
    }
    // 揭穿：TA 认出了我 / 我自己坦白
    async function revealAlt(cid, how) {
        const alt = getChar(cid), a = alt && getChar(alt.altOf); if (!alt || !a || alt.revealed) return false;
        editChar(cid, (c) => { c.revealed = true; c.suspect = false; });
        let line = '';
        for (let i = 0; i < 2 && !line && hasKey(); i++) {
            try {
                const r = parseJSONLoose(await withT(callPersona(cid, timeContext() + '\n你一直在微信里聊的这个陌生人「' + (alt.xhNick || '') + '」，其实就是我（用户）的小号。' + (how === 'caught' ? '你自己认出来了。' : '我自己坦白了。') + '请按你的人设说一句话——可以惊讶、得意、吐槽、撒娇或嘴硬，口语50字内。只输出JSON：{"say":"..."}', 1.0), 60000));
                line = r && r.say ? oneLine(r.say) : '';
            } catch (e) { }
        }
        pushHistory(cid, { role: 'system', content: how === 'caught' ? '「' + a.name + '」认出了你的小号' : '你向「' + a.name + '」坦白了小号的身份' });
        if (line) pushHistory(cid, { role: 'assistant', content: line });
        mem(a.id, '陌生人「' + (alt.xhNick || '') + '」其实是我（用户）的小号' + (how === 'caught' ? '，你自己认出来了' : '，我自己坦白了') + (line ? '，你说「' + clip(line, 40) + '」' : ''), { fact: true, imp: 3, k: '关系' });
        try { bumpMood(a.id, 1); addIntimacy(a.id, 1); } catch (e) { }
        try { if (chatRoomOpen() && currentChatCharId === cid) renderChatMessages(); } catch (e) { }
        refreshAll(); return true;
    }
    // 聊久了，TA 按人设自己判断有没有起疑 / 认出
    let checking = false;
    async function suspectCheck(alt) {
        const a = getChar(alt.altOf); if (!a || alt.revealed || a.xhSharp === 'blind' || !hasKey()) return;
        const n = (alt.chatHistory || []).filter((m) => m.role === 'user').length;
        editChar(alt.id, (c) => { c.xhChecked = n; });
        let j = null;
        try { j = parseJSONLoose(await withT(callPersona(alt.id, timeContext() + '\n回想你和这位陌生人「' + (alt.xhNick || '') + '」聊过的话。你对「TA 其实就是我（用户）的小号」这件事，怀疑到哪一步了？\n0=完全没想到；1=有点起疑但不确定；2=基本确定。\n严格按你的人设：粗心 / 迟钝的人不容易发现，敏锐且和我很熟的人才会察觉；只有出现具体线索（说话习惯、只有我知道的事、巧合）才能往上提，别凭空怀疑。\n只输出JSON：{"level":0或1或2,"why":"一句理由","say":"level>=1时你接下来想对TA说的一句试探或反应，口语40字内，没有就留空"}', 1.0), 60000)); } catch (e) { return; }
        if (!j) return;
        const lv = +j.level || 0, say = j.say ? oneLine(j.say) : '';
        if (lv >= 2) { await revealAlt(alt.id, 'caught'); return; }
        if (lv === 1 && !alt.suspect) { editChar(alt.id, (c) => { c.suspect = true; }); mem(a.id, '你开始怀疑陌生人「' + (alt.xhNick || '') + '」可能就是我（用户）的小号' + (j.why ? '：' + clip(j.why, 40) : '') + '（还没确定）', { fact: true, imp: 2, k: '事件' }); }
        if (lv === 1 && say) { pushHistory(alt.id, { role: 'assistant', content: say }); try { if (chatRoomOpen() && currentChatCharId === alt.id) renderChatMessages(); } catch (e) { } }
    }
    function tick() {
        try {
            const o = D(), now = Date.now(), acc = [], exp = [], gone = [];
            o.reqs.forEach((r) => {
                if (r.st === 'deleted') return;
                if (!getChar(r.charId)) { gone.push(r.id); return; }
                if (r.st === 'pending' && r.decision === 'accept' && r.readyAt && r.readyAt <= now) acc.push(r.id);
                else if (r.st === 'pending' && r.decision && r.decision !== 'accept' && now - r.ts > 24 * 36e5) exp.push(r.id);
            });
            acc.forEach((id) => acceptReq(id, false));
            if (gone.length || exp.length) upd((x) => { x.reqs.forEach((r) => { if (gone.indexOf(r.id) >= 0) r.st = 'deleted'; else if (exp.indexOf(r.id) >= 0) r.st = 'expired'; }); });
            D().reqs.forEach((r) => { if (r.st === 'accepted' && !r.greeted && r.greetAt && r.greetAt <= now) greet(r); });
            if (!checking) {
                const alt = rawChars().find((c) => c.altOf && !c.revealed && (getChar(c.altOf) || {}).xhSharp !== 'blind' && (c.chatHistory || []).filter((m) => m.role === 'user').length - (c.xhChecked || 0) >= 6);
                if (alt) { checking = true; suspectCheck(alt).finally(() => { checking = false; }); }
            }
            paintMe();
        } catch (e) { }
    }

    /* ================= 5. 小号模式下的通讯录：添加朋友 / 新的朋友 ================= */
    const sub = (title) => '<div class="ct-sub"><button class="ct-back" data-xh="back">‹ 通讯录</button><b>' + title + '</b><span></span></div>';
    function statusOf(r) { return r.st === 'accepted' ? '已添加' : r.st === 'expired' ? '对方未通过' : r.st === 'deleted' ? '已失效' : '等待对方验证'; }
    function renderAlt() {
        const list = $('contactsList'); if (!list) return false;
        if (xhPage === 'add') {
            const o = D(); let h = sub('添加朋友') + '<div class="xh-add"><p class="xh-my">我的微信号：<b>' + esc(myWxid()) + '</b>　小号：' + esc(o.acc.name || '未设置') + '</p>'
                + '<p class="xh-tip2">TA 的微信号在「聊天详情」里能看到，也可以自己改。</p>'
                + '<div class="xh-srow"><input id="xhSearch" type="search" placeholder="搜索微信号" autocapitalize="off" autocorrect="off" spellcheck="false" value="' + esc(xhQ) + '"><button class="ct-btn" data-xh="search">搜索</button></div>';
            if (xhHit === 0) h += '<p class="ct-empty">该用户不存在</p>';
            else if (xhHit) {
                const c = xhHit, req = o.reqs.find((r) => r.charId === c.id && r.st !== 'deleted' && r.st !== 'expired');
                h += '<div class="ct-row ct-req xh-hit"><span class="ct-av">' + (typeof charChatAvatarInner === 'function' ? charChatAvatarInner(c) : '') + '</span><div class="ct-mid"><b>' + esc(c.name) + '</b><p>微信号：' + esc(wxidOf(c)) + '</p></div>'
                    + (req ? '<span class="ct-st">' + statusOf(req) + '</span>' : '<button class="ct-btn" data-xh="apply" data-id="' + esc(c.id) + '">添加到通讯录</button>') + '</div>';
            }
            h += '</div>';
            list.innerHTML = h; return true;
        }
        if (xhPage === 'new') {
            const rs = D().reqs.filter((r) => r.st !== 'deleted'); let h = sub('新的朋友（我发出的申请）');
            if (!rs.length) h += '<p class="ct-empty">还没有发出过申请</p>';
            rs.forEach((r) => {
                const c = getChar(r.charId); if (!c) return;
                h += '<div class="ct-row ct-req"' + (r.altId && getChar(r.altId) ? ' data-open="' + esc(r.altId) + '"' : '') + '><span class="ct-av">' + (typeof charChatAvatarInner === 'function' ? charChatAvatarInner(c) : '') + '</span><div class="ct-mid"><b>' + esc(c.name) + '</b><p>' + esc(r.hello) + '</p></div>'
                    + (r.st === 'pending' || r.st === 'expired' ? '<span class="ct-st">' + statusOf(r) + '</span><button class="ct-btn" data-xh="force" data-id="' + esc(r.id) + '">强制通过</button>' : '<span class="ct-st">' + statusOf(r) + '</span>') + '</div>';
            });
            list.innerHTML = h; return true;
        }
        return false;
    }
    function altEntries() {   // 通讯录首页：小号模式下换成「新的朋友 / 添加朋友」
        const list = $('contactsList'); if (!list) return;
        const box = list.querySelector('.ct-entries'); if (!box) return;
        const n = D().reqs.filter((r) => r.st === 'pending').length;
        box.innerHTML = '<div class="ct-row" data-xh="new"><span class="ct-ic" style="background:#f59a3c"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="9" r="3.2"/><path d="M4.5 19c.5-3.4 2.7-5.2 5.5-5.2M17 9v6M14 12h6"/></svg></span><span class="ct-name">新的朋友</span>' + (n ? '<small>' + n + '</small>' : '') + '</div>'
            + '<div class="ct-row" data-xh="add"><span class="ct-ic" style="background:#3d8bf5"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/></svg></span><span class="ct-name">添加朋友（搜微信号）</span></div>';
        list.querySelectorAll('.ct-foot').forEach((x) => { x.textContent = x.textContent.replace(/ · 长按可编辑 \/ 删除/, ''); });
    }
    function installContacts() {
        hook('renderContacts', (old) => function () {
            if (mode() === 'alt') { try { if (renderAlt()) return; } catch (e) { } }
            const r = old.apply(this, arguments);
            if (mode() === 'alt') { try { altEntries(); } catch (e) { } }
            return r;
        }, 'renderContacts#alt');
        const list = $('contactsList'); if (!list || list._xh) return; list._xh = 1;
        list.addEventListener('click', async (e) => {
            const d = e.target.closest('[data-xh]'); if (!d) return; e.stopPropagation(); const k = d.dataset.xh;
            if (k === 'back') { xhPage = null; xhHit = null; renderContacts(); return; }
            if (k === 'new' || k === 'add') { xhPage = k; xhHit = null; xhQ = ''; renderContacts(); return; }
            if (k === 'search') { const v = ($('xhSearch') || {}).value || ''; xhQ = v; const c = findByWxid(v); xhHit = c || (v.trim() ? 0 : null); renderContacts(); return; }
            if (k === 'apply') {
                const a = getChar(d.dataset.id); if (!a) return;
                if (!D().acc.name) { uiAlert('先设置一下小号资料吧'); await profileSheet(); if (!D().acc.name) return; }
                const hello = await uiPrompt('发送好友申请\n填写验证信息（对方会看到）', '我是' + D().acc.name, { ok: '发送' }); if (hello == null) return;
                const msg = String(hello).trim() || '我是' + D().acc.name;
                await sendRequest(a, msg); uiAlert('申请已发送，等待对方验证', 1800); xhPage = 'new'; renderContacts(); return;
            }
            if (k === 'force') {
                const r = D().reqs.find((x) => x.id === d.dataset.id), a = r && getChar(r.charId); if (!r) return;
                if (!(await uiConfirm('强制通过后，' + (a ? a.name : 'TA') + ' 会觉得有点奇怪（比如手滑了），但不会知道是你。确定吗？', { ok: '强制通过' }))) return;
                const cid = acceptReq(r.id, true); if (cid) { xhPage = null; renderContacts(); uiAlert('已添加，TA 稍后会打招呼', 1800); }
            }
        });
        list.addEventListener('input', (e) => { if (e.target.id === 'xhSearch') xhQ = e.target.value; });
        list.addEventListener('keydown', (e) => { if (e.target.id === 'xhSearch' && e.key === 'Enter') { e.preventDefault(); const b = list.querySelector('[data-xh="search"]'); if (b) b.click(); } });
    }

    /* ================= 6. 聊天详情：TA 的微信号 / 对陌生人的态度 / 能不能认出 ================= */
    function detailRows() {
        const app = $('chatDetailApp'); if (!app || app.classList.contains('hidden')) return;
        const sa = app.querySelector('.scroll-area'); if (!sa) return;
        const c = (typeof currentChatCharId !== 'undefined' && !currentGroupId && currentChatCharId) ? getChar(currentChatCharId) : null; if (!c) return;
        let box = $('xhBox'); if (!box) { box = document.createElement('div'); box.id = 'xhBox'; const v = $('v50Box'); sa.insertBefore(box, v ? v.nextSibling : sa.firstChild); box.addEventListener('click', onDetail); }
        let h = '';
        if (c.altOf) {
            h = '<div class="cell-group"><div class="cell-item"><span>这是我的小号聊天</span><span class="cell-arrow">' + esc(c.xhNick || '') + (c.revealed ? ' · 已揭开' : c.suspect ? ' · TA 好像起疑了' : ' · TA 还不知道是我') + '</span></div>'
                + (!c.revealed ? '<div class="cell-item" data-xhd="reveal" style="cursor:pointer"><span>向 TA 坦白身份</span><span class="cell-arrow">›</span></div>' : '')
                + '<div class="cell-item" data-xhd="del" style="cursor:pointer"><span>删除这个小号好友</span><span class="cell-arrow">›</span></div></div>';
        } else if (isReal(c)) {
            h = '<div class="cell-group"><div class="cell-item" data-xhd="wxid" style="cursor:pointer"><span>TA 的微信号</span><span class="cell-arrow">' + esc(wxidOf(c)) + ' ›</span></div>'
                + '<div class="cell-item" data-xhd="att" style="cursor:pointer"><span>对陌生人（小号）</span><span class="cell-arrow">' + ATT_LABEL[c.xhAtt || 'mood'] + ' ›</span></div>'
                + '<div class="cell-item" data-xhd="sharp" style="cursor:pointer"><span>能不能认出小号</span><span class="cell-arrow">' + (c.xhSharp === 'blind' ? '认不出' : '看人设') + ' ›</span></div></div>';
        }
        if (box._h !== h) { box.innerHTML = h; box._h = h; }
    }
    async function onDetail(e) {
        const d = e.target.closest('[data-xhd]'); if (!d) return; const k = d.dataset.xhd, cid = currentChatCharId, c = getChar(cid); if (!c) return;
        if (k === 'wxid') {
            const v = await uiPrompt('TA 的微信号（小号要搜这个才能加到 TA）', wxidOf(c), { ok: '保存' }); if (v == null) return;
            const w = String(v).trim(); if (!/^[a-zA-Z][-_a-zA-Z0-9]{5,19}$/.test(w)) { uiAlert('微信号要字母开头，6-20 位字母 / 数字 / 下划线'); return; }
            if (rawChars().some((x) => x.id !== cid && isReal(x) && wxidOf(x) === w.toLowerCase())) { uiAlert('这个微信号已经有人用了'); return; }
            editChar(cid, (x) => { x.wxid = w; }); detailRows();
        } else if (k === 'att') {
            const v = await uiChoose('TA 对陌生人是什么态度？（决定会不会通过、聊天时的距离感）', [{ label: '警惕（不容易通过）', v: 'wary' }, { label: '随和', v: 'easy' }, { label: '看心情', v: 'mood', primary: true }, { label: '取消', v: null }]); if (!v) return;
            editChar(cid, (x) => { x.xhAtt = v; }); const b = $('xhBox'); if (b) b._h = ''; detailRows();
        } else if (k === 'sharp') {
            const v = await uiChoose('小号聊久了，TA 会不会认出是你？', [{ label: '看人设（会起疑，可能认出）', v: 'persona', primary: true }, { label: '认不出（盲盒，除非我自己坦白）', v: 'blind' }, { label: '取消', v: null }]); if (!v) return;
            editChar(cid, (x) => { x.xhSharp = v; }); const b = $('xhBox'); if (b) b._h = ''; detailRows();
        } else if (k === 'reveal') {
            if (!(await uiConfirm('向 TA 坦白这个小号就是你？', { ok: '坦白' }))) return;
            await revealAlt(cid, 'self'); const b = $('xhBox'); if (b) b._h = ''; detailRows();
        } else if (k === 'del') {
            if (!(await uiConfirm('删除这个小号好友？聊天记录会一起删掉（TA 的记忆里会记得被删了）', { ok: '删除', danger: true }))) return;
            const a = getChar(c.altOf);
            if (a) mem(a.id, '陌生人「' + (c.xhNick || '') + '」把你删掉了', { fact: true, imp: 2, k: '事件' });
            upd((o) => { const r = o.reqs.find((x) => x.altId === cid); if (r) { r.st = 'deleted'; r.altId = null; } });
            const cs = rawChars().filter((x) => x.id !== cid); saveChars(cs);
            try { if (store.getItem('activeCharId') === cid) store.removeItem('activeCharId'); } catch (x) { }
            currentChatCharId = null; refreshAll(); try { openApp('chat'); switchWechatTab('chat'); } catch (x) { }
        }
    }
    function installDetail() {
        const app = $('chatDetailApp'); if (app) new MutationObserver(() => detailRows()).observe(app, { attributes: true, attributeFilter: ['class'] });
    }

    /* ================= 启动 ================= */
    function init() {
        try { installAlt(); } catch (e) { }
        try { hook('openApp', (old) => function (n) { const r = old.apply(this, arguments); if (n === 'chat') { try { titleSync(); } catch (e) { } } return r; }, 'openApp#xh'); } catch (e) { }
        try { installFilters(); } catch (e) { }
        try { installContacts(); } catch (e) { }
        try { installDetail(); } catch (e) { }
        try { document.body.classList.toggle('xh-alt', mode() === 'alt'); pills(); paintMe(); refreshAll(); } catch (e) { }
        setInterval(tick, 15000); setTimeout(tick, 2500);
        // v50 等脚本如果稍后才把函数换成自己的版本，这里再补包一次（包过的不会重复包）
        [1500, 5000].forEach((ms) => setTimeout(() => { try { installAlt(); installFilters(); installContacts(); } catch (e) { } }, ms));
        document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
        const f = window.switchWechatTab;
        if (typeof f === 'function' && !f.__v52) { const w = function (tab) { if (mode() === 'alt' && tab === 'moments') return f.call(this, 'chat'); const r = f.apply(this, arguments); try { paintMe(); } catch (e) { } return r; }; w.__v52 = 1; setG('switchWechatTab', w); }
    }
    window.XH = { page: function () { if (mode() !== 'alt') return false; try { return renderAlt(); } catch (e) { return false; } }, entries: function () { try { altEntries(); } catch (e) { } }, mode: mode, setMode: setMode, state: D, send: sendRequest, accept: acceptReq, reveal: revealAlt, tick: tick, wxid: wxidOf };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
