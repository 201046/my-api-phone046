/* moment-cmt.js —— 朋友圈评论：长按一条评论 → 编辑 / 重新生成（TA 的评论）/ 复制 / 删除。轻点还是「回复 TA」，原来的用法不变。 */
(function () {
    'use strict';
    const SEL = '.moment-comment[data-mcm]';
    let timer = 0, sx = 0, sy = 0, firedAt = 0, busy = false;
    const myNameNow = () => store.getItem('myName') || '我';

    function locate(row) {
        const mid = row.getAttribute('data-mcm'), ci = +row.getAttribute('data-ci');
        const ms = getMoments(), m = ms.find((x) => x.id === mid), c = m && m.comments && m.comments[ci];
        return c ? { ms: ms, m: m, c: c, ci: ci, mid: mid } : null;
    }
    function charOf(c) { return (c.by && getChar(c.by)) || mainChars().find((x) => x.name === c.authorName) || null; }

    async function menu(row) {
        const it = locate(row); if (!it) return;
        const mine = it.c.authorName === myNameNow(), ch = mine ? null : charOf(it.c);
        const opts = [{ label: '编辑', v: 'edit', primary: true }];
        if (ch) opts.push({ label: '重新生成', v: 'reroll' });
        const rp = mine ? replierOf(it) : null;
        if (rp) opts.push({ label: it.hasReply ? '让 TA 重新回复' : '让 TA 回复这条', v: 'again' });
        opts.push({ label: '复制', v: 'copy' }, { label: '删除', v: 'del' }, { label: '取消', v: null });
        const v = await uiChoose(clipS(cmtShow(it.c.text), 30), opts);
        if (v === 'edit') edit(it); else if (v === 'reroll') reroll(it, ch);
        else if (v === 'again') replyAgain(it, rp)
        else if (v === 'copy') { copyText(cmtShow(it.c.text)); uiAlert('已复制'); }
        else if (v === 'del') {
            if (!(await uiConfirm('删除这条评论？'))) return;
            const f = locate(row) || it; const ms = getMoments(), m = ms.find((x) => x.id === it.mid); if (!m) return;
            m.comments.splice(it.ci, 1); saveMoments(ms); renderMomentsFeed();
        }
    }

    async function edit(it) {
        const raw = await uiPrompt('编辑评论', cmtShow(it.c.text), { multi: true, ok: '保存' });
        const t = String(raw == null ? '' : raw).trim(); if (!t) return;
        const ms = getMoments(), m = ms.find((x) => x.id === it.mid), c = m && m.comments[it.ci]; if (!c) return;
        c.text = t.slice(0, 300); c.edited = true; saveMoments(ms); renderMomentsFeed();
    }

    // 我这条评论该由谁来回：我回复的那位角色 → 否则发这条朋友圈的角色（我自己的朋友圈里没点谁就没人回）
    function replierOf(it) {
        const m = it.m, my = myNameNow(), rt = it.c.replyTo || '';
        const r = (rt && mainChars().find((x) => x.name === rt)) || (m.author !== 'user' ? getChar(m.author) : null);
        if (!r || r.blocked) return null;
        // 我这条评论后面（到我下一条评论之前）有没有已经是 TA 回我的
        it.replyIdx = -1;
        for (let j = it.ci + 1; j < m.comments.length; j++) { const x = m.comments[j]; if (x.authorName === my) break; if (x.by === r.id && x.replyTo === my) { it.replyIdx = j; break; } }
        it.hasReply = it.replyIdx >= 0;
        return r;
    }
    // 让 TA 对「我的这条评论」重新回复：已有回复就换掉，没有就补一条，紧跟在我这条评论后面
    async function replyAgain(it, ch) {
        if (busy) return; if (!API_KEY) { uiAlert('还没有填 API，没法生成回复'); return; }
        busy = true; uiAlert('TA 正在回复…', 20000);
        try {
            const my = myNameNow(), m = it.m, rt = it.c.replyTo || '', text = cmtShow(it.c.text), mineP = m.author === 'user';
            const thread = momentThreadText({ comments: m.comments.slice(0, it.ci + 1) }, my, 8);
            const prompt = '【朋友圈评论区】' + (mineP ? '这是我（用户，朋友圈昵称「' + my + '」）发的朋友圈' : '这是你发的朋友圈') + '：「' + clipS(m.text || '[图片]', 120) + '」\n评论区（最新在最后，「我」就是和你聊天的那个人）：\n' + (thread || '（还没有别的评论）') + '\n\n现在我' + (rt ? '回复了「' + (rt === ch.name ? '你' : rt) + '」' : '评论') + '：「' + text + '」。请你以角色身份，照你们平时的关系和语气，直接回我一句（简短自然）。只输出回复正文：不要写[心声]、括号旁白，也不要加「回复」之类的前缀；评论的是我，不是陌生人。';
            const out = cmtClean(await askAI(prompt, false, ch.id));
            if (!out) throw new Error('没有返回内容');
            const ms = getMoments(), mm = ms.find((x) => x.id === it.mid); if (!mm) return;
            let j = -1;
            for (let k = it.ci + 1; k < mm.comments.length; k++) { const x = mm.comments[k]; if (x.authorName === my) break; if (x.by === ch.id && x.replyTo === my) { j = k; break; } }
            if (j >= 0) { mm.comments[j].text = out; delete mm.comments[j].edited; mm.comments[j].ts = Date.now(); }
            else mm.comments.splice(it.ci + 1, 0, { authorName: ch.name, by: ch.id, text: out, replyTo: my, ts: Date.now() });
            saveMoments(ms); renderMomentsFeed(); uiAlert('TA 回复好了');
        } catch (e) { uiAlert('生成失败：' + (e && e.message || e), 4200); }
        finally { busy = false; }
    }

    // 重新生成：按这条评论当时的场景重写（回复我的评论 / 在我的朋友圈下评论 / 在 TA 自己的朋友圈下评论）
    async function reroll(it, ch) {
        if (busy) return; if (!API_KEY) { uiAlert('还没有填 API，没法重新生成'); return; }
        busy = true; uiAlert('重新生成中…', 20000);
        try {
            const my = myNameNow(), m = it.m, before = m.comments.slice(0, it.ci), mineP = m.author === 'user';
            const thread = momentThreadText({ comments: before }, my, 8);
            let prompt;
            if (it.c.replyTo === my) {
                let my0 = null; for (let i = before.length - 1; i >= 0; i--) { if (before[i].authorName === my) { my0 = before[i]; break; } }
                const text = my0 ? cmtShow(my0.text) : '', rt = my0 && my0.replyTo || '';
                prompt = '【朋友圈评论区】' + (mineP ? '这是我（用户，朋友圈昵称「' + my + '」）发的朋友圈' : '这是你发的朋友圈') + '：「' + clipS(m.text || '[图片]', 120) + '」\n评论区（最新在最后，「我」就是和你聊天的那个人）：\n' + (thread || '（还没有别的评论）') + '\n\n现在我' + (rt ? '回复了「' + (rt === ch.name ? '你' : rt) + '」' : '评论') + '：「' + text + '」。请你以角色身份，照你们平时的关系和语气，直接回我一句（简短自然）。只输出回复正文：不要写[心声]、括号旁白，也不要加「回复」之类的前缀；评论的是我，不是陌生人。';
            } else if (mineP) {
                prompt = '我（就是和你聊天、你很熟悉的那个人，朋友圈昵称「' + my + '」）刚刚发了一条朋友圈："' + (m.text || '[图片]') + '"。' + (thread ? '\n目前的评论区：\n' + thread + '\n' : '') + '请你以角色身份，照你们平时相处的关系和语气，给这条朋友圈写一句评论（自然、简短，直接对我说）。只输出评论正文：不要写[心声]、括号旁白，也不要加「回复」之类的前缀。';
            } else {
                prompt = '【朋友圈评论区】这是你发的朋友圈：「' + clipS(m.text || '[图片]', 120) + '」\n评论区（最新在最后，「我」就是和你聊天的那个人）：\n' + (thread || '（还没有别的评论）') + '\n\n请你以角色身份，在自己的朋友圈下补一句评论或回应（简短自然）。只输出评论正文：不要写[心声]、括号旁白，也不要加「回复」之类的前缀。';
            }
            const out = cmtClean(await askAI(prompt, false, ch.id));
            if (!out) throw new Error('没有返回内容');
            const ms = getMoments(), mm = ms.find((x) => x.id === it.mid), c = mm && mm.comments[it.ci];
            if (!c) return;
            c.text = out; delete c.edited; c.ts = Date.now(); saveMoments(ms); renderMomentsFeed(); uiAlert('已重新生成');
        } catch (e) { uiAlert('重新生成失败：' + (e && e.message || e), 4200); }
        finally { busy = false; }
    }

    // ---- 长按触发（手机）/ 右键触发（电脑）；长按之后抢掉紧跟着的那一下「点击」，不会误触发回复 ----
    document.addEventListener('touchstart', (e) => {
        const row = e.target.closest && e.target.closest(SEL); clearTimeout(timer); if (!row || e.touches.length !== 1) return;
        sx = e.touches[0].clientX; sy = e.touches[0].clientY;
        timer = setTimeout(() => { firedAt = Date.now(); try { navigator.vibrate && navigator.vibrate(12); } catch (er) { } menu(row); }, 520);
    }, { passive: true });
    document.addEventListener('touchmove', (e) => { if (!timer) return; const t = e.touches[0]; if (Math.abs(t.clientX - sx) > 10 || Math.abs(t.clientY - sy) > 10) { clearTimeout(timer); timer = 0; } }, { passive: true });
    ['touchend', 'touchcancel'].forEach((n) => document.addEventListener(n, () => { clearTimeout(timer); timer = 0; }, { passive: true }));
    document.addEventListener('click', (e) => {
        if (firedAt && Date.now() - firedAt < 900 && e.target.closest && e.target.closest(SEL)) { e.stopPropagation(); e.preventDefault(); firedAt = 0; }
    }, true);
    document.addEventListener('contextmenu', (e) => { const row = e.target.closest && e.target.closest(SEL); if (!row) return; e.preventDefault(); menu(row); });

    // 长按时不弹出系统的「拷贝 / 选择文字」气泡
    const st = document.createElement('style'); st.textContent = SEL + '{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}'; document.head.appendChild(st);
})();
