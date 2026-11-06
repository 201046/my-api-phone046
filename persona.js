/* persona.js —— 「我的人设」：给 user 准备多套人设，不同角色可以对不同的我（名字、性别、头像、背景介绍都可以不一样） */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const KEY = 'userPersonas';
    const uid = () => 'up' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    function list() { try { const a = JSON.parse(store.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    function saveList(a) { try { store.setItem(KEY, JSON.stringify(a)); } catch (e) { uiAlert('保存失败，空间不够了'); } }
    function def() { return { id: 'default', isDefault: true, name: store.getItem('myName') || '我', gender: store.getItem('myGender') || '女生', sig: store.getItem('mySignature') || '', desc: store.getItem('myPersona') || '', avatarData: store.getItem('myAvatarData') || '' }; }
    // 取「这个角色眼中的我」
    window.userFor = function (c) {
        const ch = typeof c === 'string' ? getChar(c) : c, id = ch && ch.personaId;
        if (id && id !== 'default') { const p = list().find(x => x.id === id); if (p) return Object.assign({ isDefault: false, desc: '', sig: '', avatarData: '' }, p); }
        return def();
    };
    // 写进提示词的「我的人设」
    window.userCard = function (char) {
        const u = window.userFor(char), nm = u.name && u.name !== '我' ? u.name : '';
        if (!nm && !u.desc && !u.sig && u.isDefault) return '';
        let t = '\n\n【我（用户）的人设】（这是你眼中的我；你只认这一套，不要混入别的身份）\n';
        if (nm) t += (char && char.altOf) ? '名字：' + nm + '（这是你刚认识的陌生人，就叫 TA 这个昵称；你设定里对「我」的专属昵称 / 爱称 / 暗号，一律不能用在 TA 身上）\n' : '名字：' + nm + '（在你面前我就是这个名字；如果你的设定里有对我的固定昵称，称呼按设定，但我的身份和背景以这里为准）\n';
        if (u.gender) t += '性别：' + u.gender + '\n';
        if (u.sig) t += '个性签名：' + u.sig + '\n';
        if (u.desc) t += '我的情况/人设：' + u.desc + '\n';
        t += '以上是你已经知道的关于我的事，请据此调整你对我的态度、话题和了解程度；没写到的就是你不知道的，不要编造。';
        return t;
    };
    const usedBy = (id) => mainChars().filter(c => (c.personaId || 'default') === id);

    // ---------- 编辑弹层 ----------
    function editor(pid) {
        const isDef = pid === 'default', p = isDef ? def() : (list().find(x => x.id === pid) || { id: uid(), name: '', gender: '女生', sig: '', desc: '', avatarData: '' });
        const isNew = !isDef && !list().some(x => x.id === p.id);
        let av = p.avatarData || '';
        const chars = mainChars(), mask = document.createElement('div'); mask.className = 'x28-mask';
        mask.innerHTML = '<div class="x28-sheet"><h3>' + (isDef ? '默认的我（我的资料）' : isNew ? '新建人设' : '编辑人设') + '</h3>'
            + '<div class="x28-row"><div class="x28-av" id="upAv"></div><button class="btn-small" id="upAvBtn" type="button">上传头像</button><button class="btn-small" id="upAvClr" type="button">清除</button><input type="file" id="upAvFile" accept="image/*" style="display:none"></div>'
            + '<label>名字（TA 怎么称呼这个我）</label><input id="upName" class="input-text" maxlength="20" placeholder="例如：小满 / 学姐 / 陈同学">'
            + '<label>性别</label><select id="upGender" class="input-text"><option value="女生">女生</option><option value="男生">男生</option><option value="保密">保密</option></select>'
            + '<label>个性签名（可选）</label><input id="upSig" class="input-text" maxlength="60">'
            + '<label>人设 / 背景介绍（TA 会当作已经知道的事）</label><textarea id="upDesc" class="input-textarea" style="min-height:130px" placeholder="例如：22 岁大四学生，在准备考研；怕黑，喜欢甜食；和 TA 是高中同学，已经认识五年。"></textarea>'
            + (isDef ? '<p class="hint-line">没有指定人设的角色，都会用这一套。</p>' : '<label>让这些角色对我使用这套人设</label><div class="x28-chars" id="upChars">' + (chars.length ? chars.map(c => '<label class="x28-chk"><input type="checkbox" data-c="' + esc(c.id) + '"' + (c.personaId === p.id ? ' checked' : '') + '><span class="avatar-small" style="width:22px;height:22px">' + charAvatarInner(c) + '</span>' + esc(c.name) + '</label>').join('') : '<span class="hint-line">还没有角色</span>') + '</div>')
            + '<div class="x28-btns">' + (isDef || isNew ? '' : '<button class="btn-danger" id="upDel" type="button">删除</button>') + '<button class="btn-secondary" id="upCancel" type="button">取消</button><button class="btn-primary" id="upSave" type="button">保存</button></div></div>';
        document.body.appendChild(mask);
        const phone = document.querySelector('.phone'); if (phone) phone.appendChild(mask);
        const g = (i) => mask.querySelector('#' + i);
        const paint = () => { g('upAv').innerHTML = av ? '<img src="' + av + '" alt="">' : avatarInner('', store.getItem('myAvatar') || ''); };
        g('upName').value = isDef ? (store.getItem('myName') || '') : p.name; g('upGender').value = p.gender || '女生'; g('upSig').value = p.sig || ''; g('upDesc').value = p.desc || ''; paint();
        g('upAvBtn').onclick = () => g('upAvFile').click(); g('upAvClr').onclick = () => { av = ''; paint(); };
        g('upAvFile').onchange = (e) => { const f = e.target.files[0]; if (!f) return; readImageCompressed(f, (d) => { av = d; paint(); }); e.target.value = ''; };
        g('upCancel').onclick = () => mask.remove(); mask.addEventListener('mousedown', (e) => { if (e.target === mask) mask.remove(); });
        if (g('upDel')) g('upDel').onclick = async () => {
            if (!(await uiConfirm('删除人设「' + p.name + '」？用它的角色会改回默认的我。', { ok: '删除' }))) return;
            saveList(list().filter(x => x.id !== p.id)); const cs = getChars(); cs.forEach(c => { if (c.personaId === p.id) delete c.personaId; }); saveChars(cs); mask.remove(); refresh();
        };
        g('upSave').onclick = () => {
            const name = g('upName').value.trim(), gender = g('upGender').value, sig = g('upSig').value.trim(), desc = g('upDesc').value.trim();
            if (isDef) {
                store.setItem('myName', name || '我'); store.setItem('myGender', gender); store.setItem('mySignature', sig); store.setItem('myPersona', desc);
                if (av) store.setItem('myAvatarData', av); else store.removeItem('myAvatarData');
                try { loadProfile(); } catch (e) { }
            } else {
                if (!name) { uiAlert('给这套人设起个名字吧'); return; }
                const a = list(), obj = { id: p.id, name: name, gender: gender, sig: sig, desc: desc, avatarData: av }, i = a.findIndex(x => x.id === p.id);
                if (i >= 0) a[i] = obj; else a.push(obj); saveList(a);
                const cs = getChars(), picked = {}; mask.querySelectorAll('#upChars input[data-c]').forEach(b => { picked[b.dataset.c] = b.checked; });
                cs.forEach(c => { if (picked[c.id] === true) c.personaId = p.id; else if (picked[c.id] === false && c.personaId === p.id) delete c.personaId; }); saveChars(cs);
            }
            mask.remove(); refresh(); afterChange();
        };
    }
    function afterChange() { try { if (currentChatCharId && !currentGroupId && document.getElementById('chatBox')) renderChatMessages(); } catch (e) { } }

    // ---------- 「我」页面里的人设管理 ----------
    function paintMe() {
        const pane = document.querySelector('#wechatTabMe .scroll-area'); if (!pane) return;
        let box = $('personaSection');
        if (!box) { box = document.createElement('div'); box.id = 'personaSection'; box.className = 'me-section'; const first = pane.querySelector('.me-section'); if (first && first.nextSibling) pane.insertBefore(box, first.nextSibling); else pane.appendChild(box); }
        const d = def(), rows = [d].concat(list());
        box.innerHTML = '<p class="section-title">我的人设（不同角色对不同的我）</p><div class="x28-plist">' + rows.map(u => {
            const n = usedBy(u.id).map(c => c.name);
            return '<div class="x28-prow" data-p="' + esc(u.id) + '"><span class="avatar-small">' + (u.avatarData ? '<img src="' + u.avatarData + '" style="width:100%;height:100%;object-fit:cover">' : avatarInner('', store.getItem('myAvatar') || '')) + '</span><div class="x28-pm"><b>' + esc(u.name || '我') + (u.isDefault ? '<i>默认</i>' : '') + '</b><small>' + esc(u.desc ? u.desc.slice(0, 28) : '还没写人设') + '</small><small class="x28-use">' + (n.length ? '给 ' + esc(n.slice(0, 3).join('、')) + (n.length > 3 ? ' 等 ' + n.length + ' 个角色' : '') + ' 用' : '暂时没有角色在用') + '</small></div><span class="cell-arrow">›</span></div>';
        }).join('') + '</div><button id="upNew" class="btn-secondary" type="button">＋ 新建一套人设</button><p class="hint-line">每个角色可以在「聊天详情 → 我的人设」里单独选择；TA 只会知道你给 TA 的那一套。</p>';
        box.querySelectorAll('[data-p]').forEach(e => e.onclick = () => editor(e.dataset.p));
        $('upNew').onclick = () => editor('new');
    }
    // ---------- 聊天详情里：对这个角色用哪套人设 ----------
    function paintDetail() {
        const area = document.querySelector('#chatDetailApp .scroll-area'); if (!area) return;
        let row = $('personaPick'); if (row) row.remove();
        if (currentGroupId || !currentChatCharId) return;
        const c = getChar(currentChatCharId); if (!c) return;
        const opts = [def()].concat(list());
        row = document.createElement('div'); row.id = 'personaPick'; row.className = 'cell-group';
        row.innerHTML = '<div class="cell-item"><span>我的人设（对 ' + esc(c.name) + '）</span><select id="personaSel" class="input-text" style="width:auto;max-width:55%;margin:0">' + opts.map(u => '<option value="' + esc(u.id) + '"' + ((c.personaId || 'default') === u.id ? ' selected' : '') + '>' + (u.isDefault ? '默认：' : '') + esc(u.name || '我') + '</option>').join('') + '</select></div>';
        area.insertBefore(row, area.firstChild);
        $('personaSel').onchange = (e) => { const cs = getChars(), ch = cs.find(x => x.id === currentChatCharId); if (!ch) return; if (e.target.value === 'default') delete ch.personaId; else ch.personaId = e.target.value; saveChars(cs); uiAlert('已切换：' + ch.name + ' 现在眼里的我是「' + (userFor(ch).name || '我') + '」', 1800); afterChange(); paintMe(); };
    }
    function refresh() { paintMe(); }
    function watch(id, fn) { const el = $(id); if (el) new MutationObserver(() => { if (!el.classList.contains('hidden')) fn(); }).observe(el, { attributes: true, attributeFilter: ['class'] }); }
    watch('chatDetailApp', paintDetail); watch('wechatApp', paintMe);
    const tabs = $('wechatTabs'); if (tabs) tabs.addEventListener('click', () => setTimeout(paintMe, 30));
    paintMe();
})();
