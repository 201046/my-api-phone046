/* photo-send.js —— 聊天里发「照片」时可以选：① 从手机相册选图（原来的做法）② 文字描述（没有图也能发，TA 会按你写的内容回应） */
(function () {
    'use strict';
    const esc = (s) => escapeHtml(String(s == null ? '' : s));
    function hue(s) { s = String(s || ''); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
    // 文字描述的照片：画成一张「照片卡片」，和 TA 发来的照片同一套样式
    function cardHtml(desc) {
        const h = hue(desc);
        let cam = ''; try { cam = LI('camera'); } catch (e) { }
        return '<div class="bubble gen-card" style="background:linear-gradient(135deg,hsl(' + h + ',75%,90%),hsl(' + ((h + 50) % 360) + ',70%,82%))"><div class="gc-ic">' + cam + '</div><div class="gc-t">' + esc(desc) + '</div><div class="gc-s">我发的照片</div></div>';
    }
    async function ask() {
        if (typeof ensureChatTarget === 'function' && !ensureChatTarget()) return;
        const v = await uiChoose('发送照片', [{ label: '从手机相册选择', v: 'pick', primary: true }, { label: '文字描述照片内容', v: 'text' }, { label: '取消', v: null }]);
        if (v === 'pick') { const f = document.getElementById('photoInput'); if (f) f.click(); }
        else if (v === 'text') await sendByText();
        try { closeAttachPanel(); } catch (e) { }
    }
    async function sendByText() {
        const raw = await uiPrompt('描述一下这张照片里有什么，TA 会当作亲眼看到了一样来回应你', '', { multi: true, placeholder: '例如：一碗番茄鸡蛋面，冒着热气，旁边放着一杯冰美式', ok: '发送' });
        const desc = String(raw == null ? '' : raw).trim(); if (!desc) return;
        const d = desc.slice(0, 300);
        const content = '（我发了一张照片，画面是：' + d + '）';
        const el = appendCardMessage('user-message', cardHtml(d), true);
        if (typeof currentGroupId !== 'undefined' && currentGroupId) {
            pushGroupHistory(currentGroupId, { role: 'user', content: content, photoDesc: d });
            if (el) el.dataset.idx = (getGroup(currentGroupId).chatHistory || []).length - 1;
        } else {
            const cid = currentChatCharId;
            pushHistory(cid, { role: 'user', content: content, photoDesc: d });
            if (el) el.dataset.idx = getHistory(cid).length - 1;
            onUserChatted(cid, '');
            userTriggerReply(cid, '（我发了一张照片，画面是：「' + d + '」。请用你自己的口吻自然回应，就像自己亲眼看到了一样，不要说“根据描述”。）', { silentError: true });
        }
    }
    window.PhotoSend = { ask: ask, cardHtml: cardHtml };
})();
