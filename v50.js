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
        return '\n\n【小号伪装·最高优先级】你现在用微信小号「' + g.name + '」伪装成陌生人和我聊天，我并不知道是你（已经聊了 ' + n + ' 句）。要求：1) 说话方式刻意和你平时不同（换种语气、不用口头禅、不用你常用的称呼），但可以在无意的小细节里露出一点破绽；2) 不主动承认身份，除非我明确认出你，或你实在忍不住、时机特别合适；3) 不说出你的真名，也不说「小号」「伪装」这类词；4) 你记得真实的你和我之间的一切，但在这个小号里要装作刚认识，可以自然地试探我、想亲近我；5) 一切只发生在这个小手机的故事里。';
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
        const gs = ghostsOf(a); if (!gs.length) return '';
        return '\n\n【你的小号】' + gs.map((g) => {
            const h = (g.chatHistory || []).filter((m) => (m.role === 'user' || m.role === 'assistant') && !m.recalled).slice(-8).map((m) => (m.role === 'user' ? '我' : '你（小号）') + '：' + clip(m.content, 40)).join('\n');
            return '你用微信小号「' + g.name + '」加了我好友，' + (g.revealed ? '我已经知道那是你了' : '我并不知道那是你') + '。小号里最近的聊天：\n' + (h || '（还没聊）');
        }).join('\n') + '\n（这是你自己的经历，聊到可以自然带出；我还不知道小号是你的话，别主动说破。）';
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
    const APPNAME = { tarot: '测一测', takeout: '外卖', shopping: '淘宝', nest: '小窝', intimate: '亲密空间', games: '心动小游戏', period: '经期', toolkit: '生活', map: '地图', forum: '广场', match: '匿名匹配', study: '一起学习', album: '相册', fanfic: '同人文', agenda: '日程提醒', countdown: '倒数日', icost: 'iCost', homeland: '小家园', memory: '回忆', flight: '飞行', couple: '一起', together: '一起听', mcp: 'TA的生活' };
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
                    if (c && !c.ghostOf && t.length >= 4 && Date.now() - (lastApp[k] || 0) > 5 * 60000) { lastApp[k] = Date.now(); mem(charId, '我们在「' + app[1] + '」里互动，你说 / 做了：「' + clip(t, 60) + '」', { type: 'app', fact: false }); }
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
        if (ctPage === 'new') { renderNew(list); return; } if (ctPage === 'groups') { renderGroups(list); return; }
        const cs = getChars(), gs = typeof getGroups === 'function' ? getGroups() : [], n = newCount(), q = ctQuery.trim().toLowerCase();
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
        const sb = $('ctSearch'); if (sb && ctQuery) { try { sb.focus(); sb.setSelectionRange(sb.value.length, sb.value.length); } catch (e) {} }
        badge();
    }
    function subHead(title, right) { return '<div class="ct-sub"><button class="ct-back" data-ct="back">‹ 通讯录</button><b>' + title + '</b><span>' + (right || '') + '</span></div>'; }
    function renderGroups(list) {
        const gs = getGroups();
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
        let timer = null, fired = false;
        const cancel = () => { clearTimeout(timer); };
        list.addEventListener('pointerdown', (e) => { const r = e.target.closest('[data-lp]'); if (!r) return; fired = false; timer = setTimeout(async () => { fired = true; const id = r.dataset.lp, c = getChar(id); if (!c) return; const v = await uiChoose(chatDispName(c), [{ label: '发消息', v: 'chat', primary: true }, { label: '编辑角色', v: 'edit' }, { label: '删除', v: 'del' }, { label: '取消', v: null }]); if (v === 'chat') openChatWith(id); else if (v === 'edit') editCharacter(id); else if (v === 'del') deleteCharacter(id); }, 520); });
        ['pointerup', 'pointermove', 'pointercancel', 'pointerleave'].forEach((ev) => list.addEventListener(ev, cancel));
        list.addEventListener('click', (e) => { if (fired) { fired = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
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
            const cid = currentChatCharId, cs = getChars().filter((x) => !x.ghostOf).slice(0, 8);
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
