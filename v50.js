/* v50.js —— 放在最后加载
 * 1. 小号 = 微信里的普通联系人：和 TA 本人共用同一份记忆（互通），聊天时伪装成陌生人
 * 2. 微信通讯录改成微信的格式：新的朋友 / 群聊 / 按拼音分组 + 右侧字母索引；好友申请在「新的朋友」里通过
 * 3. 聊天页顶部「线上 · 手机聊天」条收进右上角「…」（聊天详情）
 * 4. 查岗（自主翻手机）的经过写进 TA 的记忆；各个软件里和 TA 的互动也写进同一份记忆
 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const clip = (t, n) => { t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    const hooked = {};
    function hook(name, make) { try { if (hooked[name]) return; const old = window[name]; if (typeof old !== 'function') return; const nf = make(old); nf.__v50 = 1; window[name] = nf; try { (0, eval)(name + ' = window.' + name); } catch (e) {} hooked[name] = 1; } catch (e) {} }

    /* ================= 1. 小号 ================= */
    const actorOf = (c) => (c && c.ghostOf) ? getChar(c.ghostOf) : null;
    function ghostsOf(a) { return a ? getChars().filter((x) => x.ghostOf === a.id) : []; }
    function disguise(g, a) {
        const n = (g.chatHistory || []).filter((m) => m.role === 'user').length;
        if (g.revealed) return '\n\n【小号·身份已揭开】你就是「' + a.name + '」，用微信小号「' + g.name + '」和我聊天，我已经知道这个小号是你了。不必再伪装，按你平时的性格和我相处（可以害羞、得意、撒娇），记得你们用小号聊过的内容。';
        return '\n\n【小号伪装·最高优先级】你现在用微信小号「' + g.name + '」伪装成陌生人和我聊天，我并不知道是你（已经聊了 ' + n + ' 句）。要求：1) 说话方式刻意和你平时不同（换种语气、不用口头禅、不用你常用的称呼），但可以在无意的小细节里露出一点破绽；2) 不主动承认身份，除非我明确认出你，或你实在忍不住、时机特别合适；3) 不说出你的真名，也不说「小号」「伪装」这类词；4) 你记得真实的你和我之间的一切，但在这个小号里要装作刚认识，可以自然地试探我、想亲近我；5) 一切只发生在这个小手机的故事里。\n【小号里的分寸，像真人而不是演戏】a) 陌生人不可能知道的事（我只对你本人说过的话、你们之间的私密细节、只有真身才知道的称呼和约定）不能当成「已知」说出来；万一说漏了，要自然圆回去（说是猜的、听朋友提过、刚好撞上），别装作没发生。b) 我如果在小号里倾诉、吐槽或夸「你本人」（也就是真实的你），你听到的是我没当面说过的真心话：按你的性格真实地反应（偷偷在意、心里发酸、开心、嘴硬），把情绪写在心声里，嘴上别当场暴露；之后用真身和我相处时，这些话会自然地影响你的态度。c) 我对这个陌生人的态度（冷淡 / 防备 / 亲近）要接得住：被冷淡会失落或更想靠近，被信任会心软或愧疚，别一路无脑热情。d) 我问「你是谁 / 你认识某某吗 / 你是不是 XX」这类试探，要和你之前在小号里说过的话对得上，不能前后矛盾。';
    }
    // 记忆合并看：小号 ↔ 本人 共用一份（账本合并，互相带对方的活动）
    function view(c) {
        const a = actorOf(c) || c; if (!a) return c;
        const gs = ghostsOf(a); if (!c.ghostOf && !gs.length) return c;
        const facts = ((a.mem2 && a.mem2.facts) || []).slice();
        gs.forEach((g) => ((g.mem2 && g.mem2.facts) || []).forEach((f) => facts.push(Object.assign({}, f, { id: g.id + ':' + f.id }))));
        const base = c.ghostOf ? Object.assign({}, a, { chatHistory: c.chatHistory, offline: c.offline, memSync: c.memSync }) : Object.assign({}, c);
        base.mem2 = Object.assign({}, a.mem2 || {}, { facts: facts });
        return base;
    }
    function ghostCtx(a) {
        const gs = ghostsOf(a); let pend = [];
        try { pend = (window.TK && TK.all ? TK.all() : []).filter((g) => g.charId === a.id && (g.st === 'pending' || g.st === 'ignored')); } catch (e) { }
        if (!gs.length && !pend.length) return '';
        const ago = (ts) => { const m = Math.max(1, Math.round((Date.now() - (ts || Date.now())) / 60000)); return m >= 1440 ? Math.floor(m / 1440) + ' 天' : m >= 60 ? Math.floor(m / 60) + ' 小时' : m + ' 分钟'; };
        let t = '\n\n【你的小号】';
        t += gs.map((g) => {
            const h = (g.chatHistory || []).filter((m) => (m.role === 'user' || m.role === 'assistant') && !m.recalled).slice(-14).map((m) => (m.role === 'user' ? '我（对小号说）' : '你（小号）') + '：' + clip(m.content, 50)).join('\n');
            return '你用微信小号「' + g.name + '」加了我好友，' + (g.revealed ? '我已经知道那是你了' : '我并不知道那是你') + '。小号里最近的聊天：\n' + (h || '（还没聊）');
        }).join('\n');
        t += pend.map((g) => g.st === 'pending'
            ? '\n你用小号「' + g.nick + '」发给我的好友申请，过了 ' + ago(g.ts) + ' 还没被通过。你心里有点惦记、会时不时想它，这份心情可以流露在心声或语气里，但嘴上别提，我不知道有这回事。'
            : '\n你用小号「' + g.nick + '」发的好友申请被我忽略了。你有点失落，但不能说，更不能为此质问我。').join('');
        if (gs.some((g) => !g.revealed)) t += '\n（这些都是你自己真实的经历，要记得清清楚楚，别和小号里说过的话自相矛盾。我还不知道小号是你的时候，别主动说破；小号里我对「陌生人」说的话，你可以默默放在心里、让它影响你的态度，但不要原话引用来质问我，那等于承认你在小号里偷听。如果我怀疑、质问你就是那个小号：先对一遍你在小号里到底说过做过什么，回答必须对得上；我没有确凿证据时，你可以按人设装傻、嘴硬、反问或岔开话题，被说中时也可以露出一点心虚的小破绽，别无缘无故主动认下，也别硬编出和小号里实际聊天不符的说法；被我认出来了，就按你的性格坦白、害羞或撒娇，别一直死撑。）';
        else t += '\n（小号的事我已经知道了，不必再瞒；你记得用小号聊过的一切。）';
        return t;
    }
    let inBCM = 0;
    function installGhost() {
        hook('contextTail', (old) => function (c, scene) {
            if (!c) return old.apply(this, arguments);
            let t; try { const v = view(c), args = Array.prototype.slice.call(arguments); args[0] = v; t = old.apply(this, args); } catch (e) { return old.apply(this, arguments); }
            try { const a = actorOf(c); if (a) { if (!inBCM) t += disguise(c, a); } else t += ghostCtx(c); } catch (e) {}
            return t;
        });
        hook('buildCharacterCard', (old) => function (char, scene) {
            const a = actorOf(char); if (!a) return old.apply(this, arguments);
            return old.call(this, Object.assign({}, a, { chatHistory: char.chatHistory, offline: char.offline }), scene);
        });
        hook('worldIdsOfChar', (old) => function (c) { const a = actorOf(c); return old.call(this, a || c); });
        hook('buildChatMessages', (old) => function (userMessage, useHistory, charId) {
            inBCM++; let r; try { r = old.apply(this, arguments); } finally { inBCM--; }
            try { const c = getChar(charId || getActiveCharId()), a = actorOf(c); if (a && r && r[0] && r[0].role === 'system') r[0].content += disguise(c, a); } catch (e) {}
            return r;
        });
        hook('localExtractNotes', (old) => function (charId, text) { const c = getChar(charId), a = actorOf(c); return old.call(this, a ? a.id : charId, text); });
    }

    /* ================= 4. 记忆：查岗 / 各软件互动 ================= */
    function mem(charId, text, o) { try { if (window.TK && TK.remember) TK.remember(charId, text, o); else logActivity(charId, (o && o.type) || 'app', text); } catch (e) {} }
    function installPeekMem() {
        hook('peekRecord', (old) => function (charId, e) {
            const r = old.apply(this, arguments);
            try {
                if (e && e.say) {
                    const saw = (e.saw || []).join('、');
                    mem(charId, e.refused ? '你想翻我的手机（' + clip(e.reason, 30) + '），我没同意，你说「' + clip(e.say, 50) + '」' : '你偷偷翻了我的手机（' + saw + '）' + (e.reason ? '，因为' + clip(e.reason, 30) : '') + (e.act ? '，' + clip(e.act, 20) : '') + '，对我说了「' + clip(e.say, 50) + '」', { type: 'peek', fact: true, imp: 2 });
                }
            } catch (x) {}
            return r;
        });
    }
    const APPNAME = { tarot: '测一测', takeout: '外卖', shopping: '淘宝', nest: '小窝', intimate: '亲密空间', games: '心动小游戏', period: '经期', toolkit: '生活', map: '地图', forum: '广场', match: '匿名匹配', study: '一起学习', album: '相册', fanfic: '同人文', agenda: '日程提醒', countdown: '倒数日', icost: 'iCost', homeland: '小家园', memory: '回忆', flight: '飞行', couple: '一起', together: '一起听', mcp: 'TA的生活', memo: '备忘 / 回忆', swap: '互换手机', tk: 'TA的小动作' };
    const lastApp = {};
    function curApp() { const el = document.querySelector('.app-screen:not(.hidden)'); const id = el && el.id ? el.id.replace(/App$/, '') : ''; return APPNAME[id] ? [id, APPNAME[id]] : null; }
    function textOf(raw) {
        let t = String(raw == null ? '' : raw); const j = typeof parseJSONLoose === 'function' ? parseJSONLoose(t) : null;
        if (j && typeof j === 'object' && !Array.isArray(j)) { for (const k of ['say', 'text', 'reply', 'msg', 'comment', 'content', 'line', 'desc', 'result']) if (typeof j[k] === 'string' && j[k].trim()) return oneLine(j[k]); return ''; }
        if (j) return '';
        return oneLine(t);
    }
    function installAppMem() {
        hook('callPersona', (old) => function (charId, task) {
            const p = old.apply(this, arguments), app = curApp();
            if (!app || /整理|总结|摘要|记忆|JSON数组/.test(String(task || '').slice(0, 400))) return p;
            return Promise.resolve(p).then((out) => {
                try {
                    const c = getChar(charId), t = textOf(out), k = charId + app[0];
                    if (c && !c.ghostOf && t.length >= 4 && Date.now() - (lastApp[k] || 0) > 12000) { lastApp[k] = Date.now(); mem(charId, '我们在「' + app[1] + '」里互动，你说 / 做了：「' + clip(t, 130) + '」', { type: app[0], fact: t.length >= 8, imp: 2, k: '经历' }); }   // 间隔缩短到 45 秒；同时记进长期账本（相近的会自动合并，不会刷屏）
                } catch (e) {}
                return out;
            });
        });
    }

    /* ================= 2. 通讯录（微信格式） ================= */
    const BOUND = '阿八嚓搭蛾发噶哈击喀垃妈拿哦啪期然撒塌挖昔压匝'.split(''), LET = 'ABCDEFGHJKLMNOPQRSTWXYZ'.split('');
    let coll = null; try { coll = new Intl.Collator('zh-Hans-CN-u-co-pinyin'); } catch (e) {}
    function initialOf(name) {
        const ch = String(name || '').trim().charAt(0); if (!ch) return '#';
        if (/[A-Za-z]/.test(ch)) return ch.toUpperCase();
        if (/[一-龥]/.test(ch) && coll) { let r = '#'; for (let i = 0; i < BOUND.length; i++) { if (coll.compare(ch, BOUND[i]) >= 0) r = LET[i]; else break; } return r; }
        return '#';
    }
    let ctPage = null, ctQuery = '';
    const ic = (bg, svg) => '<span class="ct-ic"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + svg + '</svg></span>';
    const IC = { nf: ic('#f59a3c', '<circle cx="10" cy="9" r="3.2"/><path d="M4.5 19c.5-3.4 2.7-5.2 5.5-5.2M17 9v6M14 12h6"/>'), grp: ic('#2dbb6a', '<circle cx="9" cy="9" r="3"/><path d="M3.5 19c.5-3.3 2.7-5 5.5-5s5 1.700 5.500 5"/><path d="M15 6.200a3 3 0 0 1 0 5.600M17.500 14.300c1.800.6 3 2.300 3.300 4.700"/>'), add: ic('#3d8bf2', '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/>'), card: ic('#9b6cf0', '<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M9 9h6M9 13h6M9 16h3"/>') };
    const avOf = (c) => '<span class="ct-av">' + (typeof charChatAvatarInner === 'function' ? charChatAvatarInner(c) : '') + '</span>';
    function newCount() { try { return window.TK ? TK.pending().length : 0; } catch (e) { return 0; } }
    function renderContacts() {
        const list = $('contactsList'); if (!list) return;
        try { if (window.XH && XH.page && XH.page()) return; } catch (e) { }   // 小号的「添加朋友 / 新的朋友」页
        if (ctPage === 'new') { renderNew(list); return; } if (ctPage === 'groups') { renderGroups(list); return; }
        const cs = vChars(), gs = vGroups(), n = newCount(), q = ctQuery.trim().toLowerCase();
        let h = '<div class="ct-search"><input id="ctSearch" type="search" placeholder="搜索" value="' + esc(ctQuery) + '"></div>';
        if (!q) {
            h += '<div class="ct-entries">'
                + '<div class="ct-row" data-ct="new">' + IC.nf + '<span class="ct-name">新的朋友</span>' + (n ? '<i class="ct-badge">' + n + '</i>' : '') + '</div>'
                + '<div class="ct-row" data-ct="groups">' + IC.grp + '<span class="ct-name">群聊</span>' + (gs.length ? '<small>' + gs.length + '</small>' : '') + '</div>'
                + '<div class="ct-row" data-ct="add">' + IC.add + '<span class="ct-name">添加角色</span></div>'
                + '<div class="ct-row" data-ct="card">' + IC.card + '<span class="ct-name">新建角色卡</span></div></div>';
        }
        const items = cs.filter((c) => !q || (chatDispName(c) + c.name).toLowerCase().indexOf(q) >= 0).map((c) => ({ c: c, nm: chatDispName(c), k: initialOf(chatDispName(c)) }));
        items.sort((a, b) => (a.k === '#') - (b.k === '#') || a.k.localeCompare(b.k) || (coll ? coll.compare(a.nm, b.nm) : a.nm.localeCompare(b.nm)));
        const keys = []; let last = null;
        items.forEach((it) => { if (it.k !== last) { last = it.k; keys.push(it.k); h += '<div class="ct-sec" id="ctk-' + (it.k === '#' ? 'x' : it.k) + '">' + it.k + '</div>'; } h += '<div class="ct-row ct-person" data-open="' + esc(it.c.id) + '" data-lp="' + esc(it.c.id) + '">' + avOf(it.c) + '<span class="ct-name">' + esc(it.nm) + '</span></div>'; });
        if (!items.length) h += '<p class="ct-empty">' + (q ? '没有找到' : '还没有角色，点上面「添加角色」') + '</p>';
        else h += '<p class="ct-foot">' + items.length + ' 位联系人 · 长按可编辑 / 删除</p>';
        list.innerHTML = h;
        try { if (window.XH && XH.mode() === 'alt') XH.entries(); } catch (e) { }
        const sb = $('ctSearch'); if (sb && ctQuery) { try { sb.focus(); sb.setSelectionRange(sb.value.length, sb.value.length); } catch (e) {} }
        badge();
    }
    function subHead(title, right) { return '<div class="ct-sub"><button class="ct-back" data-ct="back">‹ 通讯录</button><b>' + title + '</b><span>' + (right || '') + '</span></div>'; }
    function renderGroups(list) {
        const gs = vGroups();
        list.innerHTML = subHead('群聊') + (gs.length ? gs.map((g) => '<div class="ct-row" data-group="' + esc(g.id) + '"><span class="ct-av">' + groupAvatarBox(g, '') + '</span><span class="ct-name">' + esc(groupDisplayName(g)) + '</span></div>').join('') : '<p class="ct-empty">还没有群聊，点右上角「＋」发起</p>');
    }
    function ago(ts) { const d = Math.floor((Date.now() - ts) / 864e5); return d < 1 ? '今天' : d < 3 ? '近三天' : '三天前'; }
    function renderNew(list) {
        const all = TK.all().filter((g) => g.st !== 'ignored' || Date.now() - g.ts < 3 * 864e5);
        let h = subHead('新的朋友'), last = '';
        if (!all.length) h += '<p class="ct-empty">还没有好友申请</p>';
        all.forEach((g) => {
            const a = getChar(g.charId), tag = (g.spoil || g.revealed) && a ? '<em class="ct-tag">' + esc(a.name) + ' 的小号</em>' : '', k = ago(g.ts);
            if (k !== last) { last = k; h += '<div class="ct-sec">' + k + '</div>'; }
            const gc = g.gid ? getChar(g.gid) : null;
            h += '<div class="ct-row ct-req" ' + (gc ? 'data-open="' + esc(gc.id) + '"' : '') + '><span class="ct-av ct-av-l" style="--h:' + hue(g.nick) + '">' + esc(String(g.nick).slice(0, 1)) + '</span><div class="ct-mid"><b>' + esc(g.nick) + tag + '</b><p>' + esc(g.hello) + '</p></div>'
                + (g.st === 'pending' ? '<button class="ct-btn" data-acc="' + esc(g.id) + '">接受</button><button class="ct-btn ghost" data-ign="' + esc(g.id) + '">忽略</button>' : '<span class="ct-st">' + (g.st === 'accepted' ? '已添加' : '已忽略') + '</span>') + '</div>';
        });
        list.innerHTML = h;
    }
    const hue = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
    function bindContacts() {
        const list = $('contactsList'); if (!list || list._v50) return; list._v50 = 1;
        list.addEventListener('click', async (e) => {
            const t = e.target;
            const ct = t.closest('[data-ct]'); if (ct) { const k = ct.dataset.ct; if (k === 'back') ctPage = null; else if (k === 'new' || k === 'groups') ctPage = k; else if (k === 'add') { const b = $('addContactBtn'); if (b) b.click(); return; } else if (k === 'card') { const b = $('newCharacterBtn'); if (b) b.click(); return; } renderContacts(); const sa = list.closest('.scroll-area'); if (sa) sa.scrollTop = 0; return; }
            const jp = t.closest('[data-jump]'); if (jp) { const el = $('ctk-' + jp.dataset.jump); if (el) el.scrollIntoView({ block: 'start' }); return; }
            const acc = t.closest('[data-acc]'); if (acc) { e.stopPropagation(); const cid = TK.accept(acc.dataset.acc); renderContacts(); if (cid) { ctPage = null; try { openChatWith(cid); } catch (x) {} } return; }
            const ig = t.closest('[data-ign]'); if (ig) { e.stopPropagation(); TK.ignore(ig.dataset.ign); renderContacts(); return; }
        });
        list.addEventListener('input', (e) => { if (e.target.id === 'ctSearch') { ctQuery = e.target.value; renderContacts(); } });
        // 长按联系人：发消息 / 编辑 / 删除（原来每行右边的「编辑 / 删除」按钮收进这里）
        // 兼容安卓（荣耀 / 华为 / 小米等）：这些系统长按时会发 pointercancel / 触发系统长按菜单，之前用 pointer 事件计时就被打断了。
        // 现在 touch 事件计时（手指移动超过 10px 才算滑动）+ 系统的 contextmenu 事件兜底，鼠标仍用 pointer 事件。
        let timer = null, fired = false, sx = 0, sy = 0, resetT = null;
        const cancel = () => { clearTimeout(timer); timer = null; };
        const release = () => { cancel(); clearTimeout(resetT); resetT = setTimeout(() => { fired = false; }, 450); };
        const fire = async (r) => {
            if (fired || !r) return; fired = true; cancel();
            try { if (navigator.vibrate) navigator.vibrate(12); } catch (x) {}
            const id = r.dataset.lp, c = getChar(id); if (!c) return;
            const v = await uiChoose(chatDispName(c), [{ label: '发消息', v: 'chat', primary: true }, { label: '编辑角色', v: 'edit' }, { label: '复制角色', v: 'dup' }, { label: '删除', v: 'del' }, { label: '取消', v: null }]);
            if (v === 'chat') openChatWith(id); else if (v === 'edit') editCharacter(id); else if (v === 'dup') duplicateCharacter(id); else if (v === 'del') deleteCharacter(id);
        };
        const begin = (e, x, y) => { const r = e.target.closest && e.target.closest('[data-lp]'); if (!r) return; fired = false; clearTimeout(resetT); sx = x; sy = y; cancel(); timer = setTimeout(() => fire(r), 480); };
        list.addEventListener('touchstart', (e) => { const t = e.touches[0]; if (t) begin(e, t.clientX, t.clientY); }, { passive: true });
        list.addEventListener('touchmove', (e) => { const t = e.touches[0]; if (t && Math.hypot(t.clientX - sx, t.clientY - sy) > 10) cancel(); }, { passive: true });
        list.addEventListener('touchend', release); list.addEventListener('touchcancel', () => { if (!fired) cancel(); });
        list.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') return; begin(e, e.clientX, e.clientY); });
        list.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' && Math.hypot(e.clientX - sx, e.clientY - sy) > 10) cancel(); });
        ['pointerup', 'pointerleave'].forEach((ev) => list.addEventListener(ev, (e) => { if (e.pointerType !== 'touch') release(); }));
        list.addEventListener('contextmenu', (e) => { const r = e.target.closest('[data-lp]'); if (!r) return; e.preventDefault(); fire(r); });
        list.addEventListener('click', (e) => { if (fired) { fired = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    }
    // 复制角色：只复制角色卡 / 头像 / 世界书 / 外貌等「设定」，聊天记录、记忆、朋友圈、日常等「经历」一律清空，等于一个全新的同卡角色
    function duplicateCharacter(id) {
        try {
            const cs = getChars(), src = cs.find((x) => x.id === id); if (!src) return;
            const cp = JSON.parse(JSON.stringify(src));
            ['chatHistory', 'moments', 'activity', 'memory', 'mem2', 'memBook', 'memSync', 'callMemo', 'miss', 'missLog', 'notebook', 'wishlist', 'mood', 'moodTs', 'feed', 'diary', 'life', 'unread', 'intimacy', 'lastChatTs', 'userMsgCount', 'ticker', 'pinned', 'blocked', 'current', 'fav', 'forum', 'nudged', 'checked'].forEach((k) => { delete cp[k]; });
            cp.id = 'char_' + Date.now() + Math.floor(Math.random() * 1000);
            cp.name = (src.name || '角色') + '（副本）';
            if (cp.card && typeof cp.card === 'object') cp.card.Name = cp.name;
            if (cp.remark) cp.remark = cp.remark + '（副本）';
            cp.chatHistory = []; cp.moments = []; cp.createdTs = Date.now();
            cs.push(cp);
            if (!saveChars(cs)) return;
            try { refreshAllCharViews(); } catch (e) {}
            try { renderContacts(); } catch (e) {}
            uiAlert('已复制为「' + cp.name + '」，可以长按它「编辑角色」改名。');
        } catch (e) { uiAlert('复制失败：' + e.message); }
    }
    function badge() {
        const tab = document.querySelector('#wechatTabs .tab[data-tab="contacts"]'); if (!tab) return;
        let d = tab.querySelector('.ct-dot'), n = newCount();
        if (!n) { if (d) d.remove(); return; }
        if (!d) { d = document.createElement('i'); d.className = 'ct-dot'; tab.appendChild(d); } d.textContent = n;
        const row = document.querySelector('#contactsList [data-ct="new"]'); if (row && !row.querySelector('.ct-badge')) renderContacts();
    }
    window.openWechatNew = function () { try { openApp('chat'); switchWechatTab('contacts'); } catch (e) {} ctPage = 'new'; ctQuery = ''; renderContacts(); };
    window.XV50 = { badge: () => { try { badge(); if ($('contactsList') && ctPage) renderContacts(); } catch (e) {} } };
    // 每次切到通讯录 / 回到页面，都回到首页并刷新
    (function () { const f = window.switchWechatTab; if (typeof f !== 'function' || f.__v50) return; const w = function (tab) { if (tab !== 'contacts') ctPage = null; const r = f.apply(this, arguments); try { if (tab === 'contacts') renderContacts(); } catch (e) {} return r; }; w.__v50 = 1; window.switchWechatTab = w; try { switchWechatTab = w; } catch (e) {} })();
    function installContacts() {
        if (typeof window.renderContacts === 'function' && !window.renderContacts.__v50) { renderContacts.__v50 = 1; window.renderContacts = renderContacts; try { (0, eval)('renderContacts = window.renderContacts'); } catch (e) {} }
        bindContacts();
        const pane = $('wechatTabContacts'); if (pane) pane.classList.add('ct-pane');
        // 小号请求 / 解锁 / 恢复前台时，红点跟着更新
        document.addEventListener('visibilitychange', () => { if (!document.hidden) badge(); });
        setInterval(badge, 15000);
    }

    /* ================= 3. 线上 / 线下：收进「…」 ================= */
    function hideModeBar() {
        const b = $('modeBar'); if (!b) return;
        if (!b._v50) { b._v50 = 1; new MutationObserver(() => { if (b.style.display !== 'none') b.style.display = 'none'; }).observe(b, { attributes: true, attributeFilter: ['style', 'class'] }); }
        b.style.display = 'none';
    }
    function detailRows() {
        const app = $('chatDetailApp'); if (!app || app.classList.contains('hidden')) return;
        const sa = app.querySelector('.scroll-area'); if (!sa) return;
        const c = (typeof currentChatCharId !== 'undefined' && !currentGroupId && currentChatCharId) ? getChar(currentChatCharId) : null; if (!c) return;
        let box = $('v50Box'); if (!box) { box = document.createElement('div'); box.id = 'v50Box'; sa.insertBefore(box, sa.firstChild); box.addEventListener('click', onDetail); }
        const on = !!c.offline, sync = c.memSync !== false;
        let h = '<div class="cell-group"><div class="cell-item" data-d="mode" style="cursor:pointer"><span>线上 / 线下</span><span class="cell-arrow">' + (on ? '线下 · 面对面' : '线上 · 手机聊天') + ' · 记忆' + (sync ? '同步' : '独立') + ' ›</span></div>';
        if (c.ghostOf && !c.revealed) h += '<div class="cell-item" data-d="guess" style="cursor:pointer"><span>我认出 TA 了</span><span class="cell-arrow">猜猜 TA 是谁 ›</span></div>';
        if (c.ghostOf && c.revealed) { const a = actorOf(c); h += '<div class="cell-item"><span>身份</span><span class="cell-arrow">' + esc(a ? a.name : 'TA') + ' 的小号</span></div>'; }
        h += '</div>';
        if (box._h !== h) { box.innerHTML = h; box._h = h; }
    }
    async function onDetail(e) {
        const d = e.target.closest('[data-d]'); if (!d) return;
        if (d.dataset.d === 'mode') { let b = $('modeBar'); if (b && b.onclick) b.onclick(); return; }
        if (d.dataset.d === 'guess') {
            const cid = currentChatCharId, cs = mainChars().filter((x) => !x.ghostOf).slice(0, 8);
            const v = await uiChoose('你觉得对方是谁？', cs.map((x) => ({ label: x.name, v: x.id })).concat([{ label: '算了', v: null }])); if (!v) return;
            const r = await TK.guess(cid, v); if (r === true) { uiAlert('猜对了！', 1500); try { openApp('chatRoom'); } catch (x) {} } else if (r === false) { uiAlert('对方说你认错人了', 1800); try { openApp('chatRoom'); } catch (x) {} }
        }
    }
    function installMode() {
        hideModeBar();
        const room = $('chatRoomApp'); if (room) new MutationObserver(hideModeBar).observe(room, { childList: true, subtree: true });
        const app = $('chatDetailApp'); if (app) new MutationObserver(() => detailRows()).observe(app, { attributes: true, attributeFilter: ['class'] });
    }

    /* ================= 5. 设置页下拉选项把卡片横向推走（内容被切掉一截） =================
     * iOS 点开「选择」时会把 overflow:hidden 的外层横向滚动一点来露出它。这些容器本来不该能横向滚，
     * 所以只要发现它们被滚偏了，就立刻拨回 0。 */
    (function () {
        const fix = (el) => { try { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { if (e.scrollLeft && /hidden|clip/.test(getComputedStyle(e).overflowX)) e.scrollLeft = 0; } const se = document.scrollingElement; if (se && se.scrollLeft) se.scrollLeft = 0; } catch (x) {} };
        document.addEventListener('scroll', (e) => { const t = e.target; if (t && t.nodeType === 1 && t.scrollLeft) fix(t); }, true);
        ['focusin', 'focusout', 'change', 'touchend'].forEach((ev) => document.addEventListener(ev, (e) => { const t = e.target; [0, 80, 300, 700].forEach((d) => setTimeout(() => fix(t), d)); }, true));
    })();

    function init() {
        installGhost(); installPeekMem(); installAppMem(); installContacts(); installMode();
        try { renderContacts(); badge(); } catch (e) {}
    }
    init(); setTimeout(init, 1800);
})();

/* ---- 聊天输入框自动长高：文字多了就多显示几行，不再只看得到一行 ---- */
(function () {
    'use strict';
    function init() {
        const ta = document.getElementById('userInput'); if (!ta || ta.tagName !== 'TEXTAREA' || ta.__fit) return; ta.__fit = 1;
        const area = ta.closest('.input-area');
        let base = 0;
        function fit() {
            if (!ta.offsetParent) return;
            ta.style.height = 'auto';
            const cs = getComputedStyle(ta), max = parseFloat(cs.maxHeight) || 120, min = parseFloat(cs.minHeight) || 0;
            const h = Math.max(min, Math.min(ta.scrollHeight + (cs.boxSizing === 'border-box' ? (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0) : 0), max));
            ta.style.height = h + 'px';
            if (!base || h < base) base = h;
            if (area) area.classList.toggle('ta-multi', h > base + 6);
        }
        const d = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
        Object.defineProperty(ta, 'value', { configurable: true, get() { return d.get.call(this); }, set(v) { d.set.call(this, v); if (!v) base = 0; fit(); } });
        ta.addEventListener('input', fit);
        window.addEventListener('resize', () => setTimeout(fit, 50));
        const app = document.getElementById('chatRoomApp'); if (app && window.MutationObserver) new MutationObserver(() => setTimeout(fit, 30)).observe(app, { attributes: true, attributeFilter: ['class'] });
        fit();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* ---- 聊天多选删除：长按消息 → 「多选」→ 点选多条 → 一次删除 ---- */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    function init() {
        const app = $('chatRoomApp'), box = $('chatBox'), sheetActs = document.querySelector('#msgSheet .msg-actions'), delBtn = $('msgDelBtn'), inputArea = app && app.querySelector('.input-area');
        if (!app || !box || !sheetActs || !delBtn || !inputArea || $('msBar')) return;
        const sel = new Set(); let on = false;

        // 菜单里加「多选」按钮（放在「删除」前面）
        const mb = document.createElement('button'); mb.className = 'btn-secondary'; mb.id = 'msgMultiBtn'; mb.textContent = '多选';
        sheetActs.insertBefore(mb, delBtn);

        // 底部操作栏
        const bar = document.createElement('div'); bar.id = 'msBar'; bar.className = 'ms-bar hidden';
        bar.innerHTML = '<button type="button" data-a="cancel">取消</button><span class="ms-n">已选 0 条</span><button type="button" data-a="all">全选</button><button type="button" data-a="del" class="ms-del">删除</button>';
        inputArea.parentNode.insertBefore(bar, inputArea.nextSibling);

        const rows = () => Array.from(box.querySelectorAll('.message[data-idx]'));
        function paint() {
            rows().forEach((r) => r.classList.toggle('ms-on', sel.has(+r.dataset.idx)));
            bar.querySelector('.ms-n').textContent = '已选 ' + sel.size + ' 条';
            bar.querySelector('.ms-del').disabled = !sel.size;
            const all = rows(); bar.querySelector('[data-a="all"]').textContent = (all.length && all.every((r) => sel.has(+r.dataset.idx))) ? '取消全选' : '全选';
        }
        function enter(first) {
            on = true; sel.clear(); if (first != null) sel.add(first);
            app.classList.add('msel'); bar.classList.remove('hidden'); paint();
        }
        function exit() { on = false; sel.clear(); app.classList.remove('msel'); bar.classList.add('hidden'); rows().forEach((r) => r.classList.remove('ms-on')); }

        mb.addEventListener('click', () => { const i = (typeof msgSel !== 'undefined' && msgSel) ? msgSel.idx : null; closeMsgSheet(); enter(i); });

        // 多选状态下：点哪条就勾哪条（抢在「点气泡弹菜单」前面处理）
        box.addEventListener('click', (e) => {
            if (!on) return;
            const r = e.target.closest('.message[data-idx]'); e.stopPropagation(); e.preventDefault(); if (!r) return;
            const i = +r.dataset.idx; sel.has(i) ? sel.delete(i) : sel.add(i); paint();
        }, true);

        bar.addEventListener('click', async (e) => {
            const b = e.target.closest('button[data-a]'); if (!b) return; const a = b.dataset.a;
            if (a === 'cancel') exit();
            else if (a === 'all') { const all = rows().map((r) => +r.dataset.idx); const full = all.length && all.every((i) => sel.has(i)); sel.clear(); if (!full) all.forEach((i) => sel.add(i)); paint(); }
            else if (a === 'del') {
                if (!sel.size) return;
                if (typeof currentAbort !== 'undefined' && currentAbort) { uiAlert('TA 正在回复，等一下再删吧'); return; }
                const n = sel.size; if (!(await uiConfirm('删除选中的 ' + n + ' 条消息？删除后不能恢复'))) return;
                const idxs = Array.from(sel).sort((x, y) => y - x); exit();
                mutateHistory((h) => { idxs.forEach((i) => { if (i >= 0 && i < h.length) h.splice(i, 1); }); });
            }
        });

        // 聊天内容刷新（TA 发来新消息等）后，勾选状态还在
        if (window.MutationObserver) new MutationObserver(() => { if (on) requestAnimationFrame(paint); }).observe(box, { childList: true });
        // 离开聊天页就退出多选
        if (window.MutationObserver) new MutationObserver(() => { if (on && app.classList.contains('hidden')) exit(); }).observe(app, { attributes: true, attributeFilter: ['class'] });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
