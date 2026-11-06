/* v85.js —— 1) 聊天列表：长按 / 左滑 → 置顶、标为未读、免打扰、改备注、编辑角色、隐藏、清空、删除；顶部搜索
 *           2) 主号里让 TA「把刚加你的人删掉 / 拉黑 / 拒绝」：真的生效（TA 写隐藏标记，系统执行；模型忘写标记但嘴上说删了也会兜底）
 *           3) 聊天详情：TA 的性别（自动 / 男 / 女），决定「他 / 她」
 *           4) 提示词最末尾：性别提醒 + 不许出戏（OOC）核对；小号陌生人末尾再压一次「好感从 0 开始」
 *           5) 小号里的陌生人不会「主动说话」
 * 只新增；出错只影响各自功能。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const clip = (t, n) => { t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
    const toast = (m) => { try { uiAlert(m, 1800); } catch (e) { } };
    function setG(name, f) { window[name] = f; try { (0, eval)(name + ' = window.' + name); } catch (e) { } }
    function hook(name, make, tag) {
        try { const old = window[name]; if (typeof old !== 'function' || (old.__v85 && old.__v85[tag])) return; const nf = make(old); nf.__v85 = Object.assign({}, old.__v85 || {}); nf.__v85[tag] = 1; setG(name, nf); } catch (e) { }
    }

    /* ================= 1. 聊天列表：长按 / 左滑 / 隐藏 / 搜索 ================= */
    const W = 192;   // 左滑露出的按钮条宽度
    let foldOpen = false, searchQ = '', openEl = null, fired = 0, swallow = 0;
    const lastTs = (x) => { const h = x.chatHistory || [], m = h[h.length - 1]; return m ? (m.ts || 0) : 0; };
    const isHid = (x) => !!x.listHide && lastTs(x) <= x.listHide;   // 隐藏之后 TA 再发消息，会自动重新出现
    const unreadOf = (x) => (x.chatHistory || []).filter((m) => m.role === 'assistant' && m.read === false).length;
    function ownerOf(el) {
        if (!el) return null;
        const g = el.getAttribute('data-group'), c = el.getAttribute('data-open');
        return g ? { kind: 'g', id: g } : c ? { kind: 'c', id: c } : null;
    }
    const getOwner = (o) => o ? (o.kind === 'g' ? getGroups().find((x) => x.id === o.id) : getChars().find((x) => x.id === o.id)) : null;
    function mutate(o, fn) {
        if (o.kind === 'g') { const gs = getGroups(), g = gs.find((x) => x.id === o.id); if (!g) return; fn(g); saveGroups(gs); }
        else { const cs = getChars(), c = cs.find((x) => x.id === o.id); if (!c) return; fn(c); saveChars(cs); }
        try { renderChatList(); } catch (e) { }
    }
    function openSheet(title, rows) {
        return new Promise((resolve) => {
            const mask = document.createElement('div'); mask.className = 'v85-mask';
            mask.innerHTML = '<div class="v85-sheet"><div class="v85-st">' + esc(title) + '</div><div class="v85-rows">'
                + rows.map((r, i) => '<button type="button" class="v85-row' + (r.danger ? ' danger' : '') + '" data-i="' + i + '">' + esc(r.label) + '</button>').join('')
                + '</div><button type="button" class="v85-cancel">取消</button></div>';
            document.body.appendChild(mask);
            const close = (v) => { mask.remove(); resolve(v); };
            mask.addEventListener('click', (e) => {
                if (e.target === mask || e.target.closest('.v85-cancel')) { close(null); return; }
                const b = e.target.closest('.v85-row'); if (b) close(rows[+b.dataset.i].v);
            });
        });
    }
    function titleOf(o, x) { return o.kind === 'g' ? (typeof groupDisplayName === 'function' ? groupDisplayName(x) : (x.name || '群聊')) : (typeof chatDispName === 'function' ? chatDispName(x) : x.name); }
    async function openMenu(el) {
        const o = ownerOf(el), x = getOwner(o); if (!x) return;
        const isG = o.kind === 'g', alt = !isG && !!x.altOf, rows = [];
        rows.push({ label: x.pinned ? '取消置顶' : '置顶聊天', v: 'pin' });
        rows.push(unreadOf(x) ? { label: '标为已读', v: 'read' } : { label: '标为未读', v: 'unread' });
        rows.push({ label: x.mute ? '取消免打扰' : '消息免打扰', v: 'mute' });
        rows.push({ label: isG ? '修改群名' : '编辑备注名', v: 'rename' });
        if (!isG && !alt) rows.push({ label: '编辑角色资料', v: 'edit' });
        rows.push(isHid(x) ? { label: '取消隐藏', v: 'unhide' } : { label: '隐藏聊天', v: 'hide' });
        rows.push({ label: '清空聊天记录', v: 'clear' });
        rows.push({ label: alt ? '删除这个好友' : isG ? '删除群聊' : '删除聊天', v: 'del', danger: true });
        if (!isG && !alt) rows.push({ label: '删除角色…', v: 'delchar', danger: true });
        const v = await openSheet(titleOf(o, x), rows); if (v) act(v, o);
    }
    async function delAlt(cid) {
        const c = getChar(cid); if (!c) return;
        const a = c.altOf ? getChar(c.altOf) : null;
        try { if (a && window.TK && TK.remember) TK.remember(a.id, '陌生人「' + (c.xhNick || '') + '」把你删掉了', { type: 'xh', fact: true, imp: 2, k: '事件' }); } catch (e) { }
        try { const d = JSON.parse(store.getItem('xhData') || '{}') || {}; (d.reqs || []).forEach((r) => { if (r.altId === cid) { r.st = 'deleted'; r.altId = null; } }); store.setItem('xhData', JSON.stringify(d)); } catch (e) { }
        saveChars(getChars().filter((x) => x.id !== cid));
        try { if (store.getItem('activeCharId') === cid) store.removeItem('activeCharId'); } catch (e) { }
        try { if (currentChatCharId === cid) currentChatCharId = null; } catch (e) { }
        try { renderChatList(); renderContacts(); } catch (e) { }
    }
    async function act(v, o) {
        const x = getOwner(o); if (!x) return;
        const isG = o.kind === 'g', alt = !isG && !!x.altOf;
        if (v === 'pin') mutate(o, (t) => { t.pinned = !t.pinned; });
        else if (v === 'mute') mutate(o, (t) => { t.mute = !t.mute; });
        else if (v === 'read') mutate(o, (t) => { (t.chatHistory || []).forEach((m) => { if (m.role === 'assistant' && m.read === false) m.read = true; }); });
        else if (v === 'unread') {
            let ok = false;
            mutate(o, (t) => { const h = t.chatHistory || []; for (let i = h.length - 1; i >= 0; i--) if (h[i].role === 'assistant') { h[i].read = false; ok = true; break; } });
            if (!ok) toast('还没有 TA 的消息，没法标为未读');
        }
        else if (v === 'rename') {
            const r = await uiPrompt(isG ? '群名称（留空恢复默认）' : '备注名（留空恢复原名）', isG ? (x.name || '') : (x.remark || ''), { ok: '保存' });
            if (r == null) return; const val = String(r).trim().slice(0, 20);
            mutate(o, (t) => { if (isG) { if (val) t.name = val; else delete t.name; } else { if (val) t.remark = val; else delete t.remark; } });
            try { refreshChatIdentity(); } catch (e) { }
        }
        else if (v === 'edit') { try { editCharacter(o.id); } catch (e) { toast('打不开编辑页'); } }
        else if (v === 'hide') { mutate(o, (t) => { t.listHide = Date.now(); }); toast('已隐藏：TA 再发消息会重新出现，也能在列表底部「已隐藏的聊天」找回'); }
        else if (v === 'unhide') mutate(o, (t) => { delete t.listHide; });
        else if (v === 'clear') {
            const rows = [{ label: '只清空聊天记录', v: 'rec' }];
            if (!isG && !alt && window.XV37 && XV37.wipeMemory) rows.push({ label: '连 TA 对这些聊天的记忆一起清掉', v: 'all', danger: true });
            const ch = await openSheet('清空聊天记录', rows); if (!ch) return;
            mutate(o, (t) => { t.chatHistory = []; if (t.memBook) t.memBook.up = 0; if (t.memory) t.memory.upTo = 0; });
            if (ch === 'all') { try { XV37.wipeMemory(o.id, { records: true }); } catch (e) { } }
            try { if (!isG && currentChatCharId === o.id) chatHistory = []; } catch (e) { }
            toast('已清空');
        }
        else if (v === 'del') {
            if (isG) { if (!(await uiConfirm('确定删除群聊「' + titleOf(o, x) + '」吗？聊天记录会一起删除。', { ok: '删除' }))) return; saveGroups(getGroups().filter((g) => g.id !== o.id)); try { renderChatList(); renderContacts(); } catch (e) { } }
            else if (alt) { if (!(await uiConfirm('删除这个小号好友？聊天记录会一起删掉（TA 的记忆里会记得被删了）', { ok: '删除' }))) return; await delAlt(o.id); }
            else {
                if (!(await uiConfirm('删除与「' + titleOf(o, x) + '」的聊天？聊天记录会清空，角色仍在通讯录里（TA 再发消息会重新出现在列表）', { ok: '删除' }))) return;
                mutate(o, (t) => { t.chatHistory = []; if (t.memBook) t.memBook.up = 0; if (t.memory) t.memory.upTo = 0; t.listHide = Date.now(); });
                try { if (currentChatCharId === o.id) chatHistory = []; } catch (e) { }
            }
        }
        else if (v === 'delchar') { try { deleteCharacter(o.id); } catch (e) { } }
    }

    // 列表画完之后：藏起「已隐藏」的、给每行加左滑按钮条、底部「已隐藏的聊天」、搜索过滤
    function applyFilter() {
        const list = $('chatList'); if (!list) return; const q = searchQ.trim().toLowerCase();
        list.querySelectorAll('.chat-list-item').forEach((el) => { el.style.display = (!q || (el.querySelector('.chat-list-info') || el).textContent.toLowerCase().indexOf(q) >= 0) ? '' : 'none'; });
    }
    function afterRender() {
        const list = $('chatList'); if (!list) return;
        ensureSearch(); openEl = null;
        const hidden = [];
        list.querySelectorAll('.chat-list-item').forEach((el) => {
            const o = ownerOf(el), x = getOwner(o); if (!x) return;
            const hid = isHid(x);
            el.insertAdjacentHTML('beforeend', '<div class="v85-act"><button type="button" data-a="' + (x.pinned ? 'pin' : 'pin') + '">' + (x.pinned ? '取消置顶' : '置顶') + '</button><button type="button" data-a="' + (hid ? 'unhide' : 'hide') + '">' + (hid ? '取消隐藏' : '隐藏') + '</button><button type="button" data-a="del" class="danger">删除</button></div>');
            if (hid) { hidden.push(el); if (!foldOpen) el.remove(); else el.classList.add('v85-hid'); }
        });
        const old = list.querySelector('.v85-fold'); if (old) old.remove();
        if (hidden.length) {
            const f = document.createElement('div'); f.className = 'v85-fold'; f.setAttribute('data-v85fold', '1');
            f.innerHTML = '<span>已隐藏的聊天（' + hidden.length + '）</span><i>' + (foldOpen ? '⌃' : '⌄') + '</i>';
            list.appendChild(f);
            if (foldOpen) hidden.forEach((el) => list.appendChild(el));
        }
        applyFilter();
    }
    function ensureSearch() {
        const list = $('chatList'); if (!list || $('v85Q')) return;
        const w = document.createElement('div'); w.className = 'v85-search';
        w.innerHTML = '<input id="v85Q" type="search" placeholder="搜索" autocomplete="off">';
        list.parentNode.insertBefore(w, list);
        $('v85Q').addEventListener('input', (e) => { searchQ = e.target.value; applyFilter(); });
    }
    function closeOpen(except) {
        if (openEl && openEl !== except) { openEl.style.transition = 'transform .2s'; openEl.style.transform = ''; openEl.classList.remove('v85-open'); }
        if (openEl !== except) openEl = null;
    }
    function bindList() {
        const list = $('chatList'); if (!list || list._v85) return; list._v85 = 1;
        let sw = null, lp = 0;
        list.addEventListener('touchstart', (e) => {
            const el = e.target.closest('.chat-list-item'); if (!el || e.touches.length !== 1 || e.target.closest('.v85-act')) return;
            closeOpen(el);
            const t = e.touches[0]; sw = { el: el, x0: t.clientX, y0: t.clientY, dx: 0, dir: '', base: el === openEl ? -W : 0 };
            clearTimeout(lp); lp = setTimeout(() => { if (sw && !sw.dir) { fired = Date.now(); try { navigator.vibrate && navigator.vibrate(12); } catch (x) { } const e2 = sw.el; sw = null; openMenu(e2); } }, 500);
        }, { passive: true });
        list.addEventListener('touchmove', (e) => {
            if (!sw) return; const t = e.touches[0], dx = t.clientX - sw.x0, dy = t.clientY - sw.y0;
            if (!sw.dir && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) { clearTimeout(lp); sw.dir = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'h' : 'v'; }
            if (sw.dir === 'h') {
                if (e.cancelable) e.preventDefault();
                sw.dx = dx; const x = Math.max(-W, Math.min(0, sw.base + dx));
                sw.el.style.transition = 'none'; sw.el.style.transform = 'translateX(' + x + 'px)';
            }
        }, { passive: false });
        const end = () => {
            clearTimeout(lp); if (!sw) return; const s = sw; sw = null;
            if (s.dir === 'h') {
                const cur = Math.max(-W, Math.min(0, s.base + s.dx)), open = cur < -W / 2;
                s.el.style.transition = 'transform .2s'; s.el.style.transform = open ? 'translateX(' + (-W) + 'px)' : '';
                s.el.classList.toggle('v85-open', open); openEl = open ? s.el : null; swallow = Date.now();
            }
        };
        list.addEventListener('touchend', end); list.addEventListener('touchcancel', () => { clearTimeout(lp); sw = null; });
        list.addEventListener('contextmenu', (e) => { const el = e.target.closest('.chat-list-item'); if (!el) return; e.preventDefault(); fired = Date.now(); openMenu(el); });
        // 捕获阶段先处理：按钮条、长按 / 滑动之后紧跟的那一下点击、「已隐藏的聊天」
        list.addEventListener('click', (e) => {
            const b = e.target.closest('.v85-act button');
            if (b) { e.stopImmediatePropagation(); e.preventDefault(); const el = b.closest('.chat-list-item'), o = ownerOf(el); closeOpen(); if (o) act(b.dataset.a, o); return; }
            if (e.target.closest('.v85-fold')) { e.stopImmediatePropagation(); e.preventDefault(); foldOpen = !foldOpen; try { renderChatList(); } catch (x) { } return; }
            if (Date.now() - fired < 900 || Date.now() - swallow < 400) { e.stopImmediatePropagation(); e.preventDefault(); return; }
            if (openEl) { e.stopImmediatePropagation(); e.preventDefault(); closeOpen(); }
        }, true);
        document.addEventListener('click', (e) => { if (openEl && !e.target.closest('#chatList')) closeOpen(); }, true);
    }

    /* ================= 2. 主号里：TA 真的把「小号陌生人」删掉 / 拉黑 / 拒绝 ================= */
    const TAGA = /[\[［【]\s*(删除小号好友|拉黑小号|拒绝小号申请|忽略小号申请)(?:\s*[:：]\s*([^\]］】\n]{1,20}))?\s*[\]］】]/g;
    const TAILA = /[\[［【]\s*(?:删除小号|拉黑小号|拒绝小号|忽略小号)[^\]］】\n]{0,24}$/;
    const XD = () => { try { return JSON.parse(store.getItem('xhData') || '{}') || {}; } catch (e) { return {}; } };
    function liveReqs(actorId) {
        const rs = Array.isArray(XD().reqs) ? XD().reqs : [];
        return rs.filter((r) => r.charId === actorId && (r.st === 'pending' || (r.st === 'accepted' && r.altId))).filter((r) => {
            if (r.st !== 'accepted') return true; const alt = getChar(r.altId); return !!alt && !alt.cut;
        });
    }
    function stripA(t) { t = String(t == null ? '' : t); if (!/小号/.test(t)) return t; return t.replace(TAGA, '').replace(TAILA, ''); }
    function altRule(a) {
        const rs = liveReqs(a.id).slice(0, 3); if (!rs.length) return '';
        const lines = rs.map((r) => '- 陌生人「' + clip(r.nick, 10) + '」：' + (r.st === 'accepted' ? '你已经通过了，在微信里能聊天' : '好友申请你还没通过')).join('\n');
        return '\n\n【你微信里的陌生人（小号）·处置会真实生效】\n' + lines + '\n如果我让你把 TA 删掉 / 拉黑 / 不通过，而你决定照做：先正常回我的话，再单独另起一行写标记 [删除小号好友] 或 [拉黑小号]（还没通过的申请写 [拒绝小号申请]；有好几个时写 [删除小号好友:昵称]）。这一行系统会读取并真正执行，不会显示出来。'
            + '重要：只有写了标记才算真的做了；没写标记就等于没做，所以绝不能嘴上说「删了」却不写标记。你决定不删 / 先留着时，就直说没删，不许假装已经删了。没有这类事时，不要写这个标记。';
    }
    const ASKED = /(删|拉黑|拒绝|屏蔽|别通过|不要通过|不通过).{0,14}(陌生人|小号|刚(刚|才)?加|加你|好友|申请|那个人|这个人|他|她)|把.{0,8}(陌生人|那个人|这个人|刚加你的).{0,6}(删|拉黑)/;
    const CLAIM = /(删(掉|除)?了|已(经)?删|拉黑了|已(经)?拉黑|拒绝了|没通过|不通过了)/, NEG = /(没|不|未|别|还没)(有)?(删|拉黑)/;
    function applyAlt(charId, text) {
        const a = getChar(charId); if (!a || a.altOf) return false;
        const rs = liveReqs(a.id); if (!rs.length) return false;
        text = String(text || '');
        let kind = '', nick = ''; TAGA.lastIndex = 0; const m = TAGA.exec(text); TAGA.lastIndex = 0;
        if (m) { kind = /拉黑/.test(m[1]) ? 'blk' : /拒绝|忽略/.test(m[1]) ? 'rej' : 'del'; nick = (m[2] || '').trim(); }
        else {   // 兜底：我明明让 TA 删，TA 嘴上说「删了」却没写标记
            const lastU = ([].concat(a.chatHistory || []).reverse().find((x) => x.role === 'user') || {}).content || '';
            if (ASKED.test(String(lastU)) && CLAIM.test(text) && !NEG.test(text)) kind = /拉黑/.test(text) ? 'blk' : 'del';
        }
        if (!kind) return false;
        const all = /^(全部|所有|都)/.test(nick);
        const targets = all ? rs : [(nick && rs.find((r) => String(r.nick || '').indexOf(nick) >= 0 || nick.indexOf(String(r.nick || '')) >= 0)) || rs[0]];
        const now = Date.now(), d = XD(), done = [];
        targets.forEach((r) => {
            const dr = (d.reqs || []).find((x) => x.id === r.id); if (!dr) return;
            if (dr.st === 'pending') { dr.st = 'expired'; dr.decision = 'reject'; }
            else if (dr.st === 'accepted' && dr.altId) {
                const cs = getChars(), alt = cs.find((x) => x.id === dr.altId);
                if (alt && !alt.cut) { alt.cut = { k: kind === 'blk' ? 'blk' : 'del', ts: now, why: '' }; saveChars(cs); }
            }
            done.push(r.nick);
            try { if (window.TK && TK.remember) TK.remember(a.id, '你把陌生人「' + r.nick + '」' + (kind === 'blk' ? '拉黑了' : kind === 'rej' ? '的申请拒绝了' : '删除了') + '（我让你处理的）', { type: 'xh', fact: true, imp: 2, k: '事件' }); } catch (e) { }
        });
        if (!done.length) return false;
        try { store.setItem('xhData', JSON.stringify(d)); } catch (e) { }
        const msg = '「' + (a.remark || a.name) + '」已' + (kind === 'blk' ? '拉黑' : kind === 'rej' ? '拒绝' : '删除') + '陌生人「' + done.join('、') + '」';
        toast(msg);
        try { pushHistory(charId, { role: 'system', content: msg }); if (chatRoomOpen() && currentChatCharId === charId && !currentGroupId) renderChatMessages(); } catch (e) { }
        return true;
    }
    function wrapCutX() {
        const C = window.CutX; if (!C || C.__v85) return;
        const s0 = C.strip, a0 = C.apply;
        C.strip = function (t) { return stripA(s0.apply(this, arguments)); };
        C.apply = function (charId, text) { const r = a0.apply(this, arguments); try { applyAlt(charId, text); } catch (e) { } return r; };
        C.__v85 = 1;
    }

    /* ================= 3. 聊天详情：性别（TA 的 / 我的） ================= */
    function detailGender() {
        const app = $('chatDetailApp'); if (!app || app.classList.contains('hidden')) return;
        const sa = app.querySelector('.scroll-area'); if (!sa) return;
        const c = (typeof currentChatCharId !== 'undefined' && !currentGroupId && currentChatCharId) ? getChar(currentChatCharId) : null; if (!c) return;
        const actor = c.altOf ? (getChar(c.altOf) || c) : c;
        let box = $('v85Gender');
        if (!box) { box = document.createElement('div'); box.id = 'v85Gender'; sa.insertBefore(box, sa.firstChild); box.addEventListener('click', onGender); }
        let det = ''; try { const g = charGenderInfo(actor); det = g.g ? g.g + '生（用「' + g.p + '」）' : '没识别出来'; } catch (e) { }
        let me = ''; try { const m = myGenderInfo(c); me = m.g ? m.g + '（TA 叫我「' + m.p + '」）' : '保密（TA 用「TA」）'; } catch (e) { }
        const h = '<div class="cell-group">'
            + '<div class="cell-item" data-v85g="ta" style="cursor:pointer"><span>TA 自己的性别</span><span class="cell-arrow">' + (actor.genderSet ? '已指定：' + esc(actor.genderSet) + '生' : '自动 · ' + esc(det)) + ' ›</span></div>'
            + '<div class="cell-item" data-v85g="me" style="cursor:pointer"><span>我的性别（TA 怎么称呼我）</span><span class="cell-arrow">' + (c.myGenderSet ? '已指定：' + esc(c.myGenderSet) : '跟随「我的人设」') + ' · ' + esc(me) + ' ›</span></div></div>';
        if (box._h !== h) { box.innerHTML = h; box._h = h; }
    }
    async function onGender(e) {
        const row = e.target.closest('[data-v85g]'); if (!row) return;
        const c = getChar(currentChatCharId); if (!c) return; const actor = c.altOf ? (getChar(c.altOf) || c) : c;
        const mine = row.dataset.v85g === 'me';
        const v = mine
            ? await uiChoose('我是男生还是女生？指定后，TA 在这个聊天里提到我都按这个来（「自动」= 用「我的人设」里填的性别）。', [{ label: '我是男生（他）', v: '男生' }, { label: '我是女生（她）', v: '女生' }, { label: '保密（TA 用「TA」）', v: '保密' }, { label: '跟随「我的人设」', v: 'auto', primary: true }, { label: '取消', v: null }])
            : await uiChoose('这里设的是 TA（角色）自己的性别，不是你的。指定后，TA 提到自己和别人提到 TA 都按这个来。', [{ label: 'TA 是男生（他）', v: '男' }, { label: 'TA 是女生（她）', v: '女' }, { label: '自动识别', v: 'auto', primary: true }, { label: '取消', v: null }]);
        if (!v) return;
        const cs = getChars(), a = cs.find((x) => x.id === (mine ? c.id : actor.id)); if (!a) return;
        if (mine) { if (v === 'auto') delete a.myGenderSet; else a.myGenderSet = v; }
        else { if (v === 'auto') delete a.genderSet; else a.genderSet = v; }
        saveChars(cs); const b = $('v85Gender'); if (b) b._h = ''; detailGender();
        toast(v === 'auto' ? '已恢复自动' : mine ? '已指定：我是' + (v === '保密' ? '保密' : v) : '已指定 TA 为' + v + '生');
    }

    /* ================= 4. 提示词末尾：性别提醒 + 不许出戏 ================= */
    function endBlock(c) {
        let t = ''; try { t += genderTail(c); } catch (e) { }
        const nm = c.name || 'TA';
        t += '\n【不许出戏（OOC）·落笔前最后一遍】你是「' + nm + '」本人。每句话发出去之前问自己：1）这是「' + nm + '」会说的话吗？语气、用词、口头禅、长短、对人的距离感，要和设定、和你前面几句一致；2）没有具体原因，不要突然变性格——冷淡的人不会忽然热情话多，嘴硬的人不会把心里话全倒出来，温柔的人也不会变成客服 / 心理咨询师；3）称呼我的方式按设定和聊天记录，不要凭空换；4）不替我说话、不替我做决定、不写我的动作和想法；5）不知道的事不编，不出现不属于你的世界 / 时代的词；6）永远不提 AI、模型、设定、提示词。';
        if (c.altOf && !c.revealed) t += '\n（再提醒：现在对面是刚认识的陌生人，你对 TA 的好感从 0 开始；不用任何爱称 / 暗号，不撒娇、不吃醋，不主动关心 TA 的私事。）';
        return t;
    }
    function installPrompt() {
        hook('buildChatMessages', (old) => function (userMessage, useHistory, charId, opts) {
            const r = old.apply(this, arguments);
            try {
                const c = getChar(charId || getActiveCharId());
                if (c && r && r[0] && r[0].role === 'system') {
                    r[0].content += endBlock(c);
                    if (opts && opts.chat && !c.altOf && !c.ghostOf && !(typeof isOffline === 'function' && isOffline(c))) r[0].content += altRule(c);
                }
            } catch (e) { }
            return r;
        }, 'end');
        // 小号里的陌生人不会「主动说话」
        hook('chatReply', (old) => function (charId, text) {
            try { const c = getChar(charId); if (c && c.altOf && typeof text === 'string' && /^（你有一阵子没说话了/.test(text)) return Promise.resolve(); } catch (e) { }
            return old.apply(this, arguments);
        }, 'pro');
    }

    /* ================= 启动 ================= */
    function install() {
        try { hook('renderChatList', (old) => function () { const r = old.apply(this, arguments); try { afterRender(); } catch (e) { } return r; }, 'list'); } catch (e) { }
        try { bindList(); } catch (e) { }
        try { wrapCutX(); } catch (e) { }
        try { installPrompt(); } catch (e) { }
    }
    function init() {
        install(); try { bindKb(); } catch (e) { }
        try { renderChatList(); } catch (e) { }
        try { const app = $('chatDetailApp'); if (app) new MutationObserver(() => detailGender()).observe(app, { attributes: true, attributeFilter: ['class'] }); } catch (e) { }
        [1500, 5000].forEach((ms) => setTimeout(() => { try { install(); } catch (e) { } }, ms));   // 别的脚本稍后才换函数时，补包一次（包过的不会重复）
    }

    /* ================= 6. 键盘弹出：输入栏自动对齐（不再被顶得老高） =================
     * 以前固定把页面抬高 56px 避开 iOS 26 键盘上方的「∧ ∨ ✓」玻璃条，再加上输入栏自己的底部留白，
     * 在有的机型 / 系统上叠成一大块空白。现在改成「量」：键盘起来后量一下输入栏离「可见区域底部」多远，
     * 自动补偿到刚好留出玻璃条的位置，机型 / 系统 / 输入法不同都能贴合。
     * 想固定死：控制台 localStorage.setItem('xsj_kblift','数字')（会跳过自动对齐）；想关掉自动：localStorage.setItem('xsj_kbauto','0') */
    const root = document.documentElement, vv = window.visualViewport;
    const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let kbBusy = 0;
    function barH() { try { return isIOS && window.CSS && CSS.supports && CSS.supports('anchor-name', '--a') ? 60 : 0; } catch (e) { return 0; } }   // iOS 26 浮在键盘上方的玻璃条（约 48pt + 间距）
    function baseLift() { try { const o = localStorage.getItem('xsj_kblift'); if (o !== null && o !== '' && !isNaN(+o)) return Math.max(0, Math.min(120, +o)); } catch (e) { } return barH() ? 56 : 0; }
    function calibrate() {
        try {
            if (!vv || !root.classList.contains('kb')) return;
            if (localStorage.getItem('xsj_kbauto') === '0' || (localStorage.getItem('xsj_kblift') || '') !== '') return;
            const app = $('chatRoomApp'); if (!app || app.classList.contains('hidden')) return;
            const bar = app.querySelector('.input-area'); if (!bar) return;
            root.style.setProperty('--kb-acc', baseLift() + 'px');   // 先回到默认，再量（同一帧内完成，不会闪）
            const r = bar.getBoundingClientRect();
            const want = vv.offsetTop + vv.height - barH() - 6;     // 输入栏底边应该在的位置：可见区域底部 − 玻璃条 − 一点间距
            let acc = baseLift() - (want - r.bottom);
            acc = Math.max(-140, Math.min(140, Math.round(acc)));
            if (Math.abs(acc - baseLift()) > 1) root.style.setProperty('--kb-acc', acc + 'px');
            const box = $('chatBox'); if (box) box.scrollTop = box.scrollHeight;
        } catch (e) { }
    }
    function schedCal() { if (kbBusy) return; kbBusy = 1; requestAnimationFrame(() => { kbBusy = 0; calibrate(); }); [120, 360, 800].forEach((ms) => setTimeout(calibrate, ms)); }
    function bindKb() {
        if (!vv || window.__v85kb) return; window.__v85kb = 1;
        vv.addEventListener('resize', () => setTimeout(schedCal, 30));
        vv.addEventListener('scroll', () => setTimeout(schedCal, 30));
        document.addEventListener('focusin', (e) => { if (e.target && e.target.id === 'userInput') [60, 300, 700].forEach((ms) => setTimeout(calibrate, ms)); });
        new MutationObserver(() => schedCal()).observe(root, { attributes: true, attributeFilter: ['class'] });
    }

    window.V85 = { applyAlt: applyAlt, stripA: stripA, menu: openMenu };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
