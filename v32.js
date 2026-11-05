/* v32.js —— v3.3
 * 1 键盘弹出时页面跟着缩（编辑时可以一边输入一边滑动）
 * 2 设置里加「查手机和互动的反应同步到聊天记录」开关
 * 3 通话：字幕区滚动、按钮固定、记得这通电话聊过什么、可缩小成小窗、通话记录、通话记忆
 * 4 聊天里的图片：点开大图、保存
 * 5 日程只留一个：「生活」里的「TA的日程」直接去「TA的生活」的日程页
 * 6 世界书编辑页：角色与关系设定默认折叠，有内容时自动展开 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const phone = () => document.querySelector('.phone');

    // ---------- 1 键盘与可视区域 ----------
    (function () {
        const vv = window.visualViewport; if (!vv) return;
        let raf = 0;
        const set = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { document.documentElement.style.setProperty('--vvh', Math.round(vv.height) + 'px'); if (vv.offsetTop > 0) window.scrollTo(0, 0); }); };
        vv.addEventListener('resize', set); vv.addEventListener('scroll', set); set();
        document.addEventListener('focusin', (e) => {
            const t = e.target; if (!t || !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.id === 'userInput') return; // 聊天输入框由 v37 负责贴底，这里再滚会把页面顶歪
            setTimeout(() => { try { t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) {} }, 320);   // nearest：输入框本来就看得见就不动；只在被键盘挡住时才滚一点点（以前居中会把朋友圈整条顶上去）
        });
    })();

    // ---------- 2 反应同步开关 ----------
    (function () {
        const ref = $('chatStreamToggle'); if (!ref || $('syncReactToggle')) return;
        const row = ref.closest('.cell-item'); if (!row) return;
        const n = document.createElement('div'); n.className = 'cell-item';
        n.innerHTML = '<span>查手机和互动里 TA 的反应，同步到聊天记录</span><input type="checkbox" id="syncReactToggle" class="ios-switch">';
        row.after(n);
        const t = $('syncReactToggle'); t.checked = store.getItem('syncReact') === '1';
        t.onchange = () => store.setItem('syncReact', t.checked ? '1' : '0');
    })();

    // ---------- 3 通话 ----------
    const CL_KEY = 'callLogs';
    const logs = () => { try { const a = JSON.parse(store.getItem(CL_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
    const saveLogs = (a) => { try { store.setItem(CL_KEY, JSON.stringify(a.slice(-80))); } catch (e) {} };
    const fmtDur = (s) => { s = s || 0; return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
    const fmtDate = (ts) => { const d = new Date(ts); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    let mini = false, pill = null, pillT = null;

    function ensurePill() {
        if (pill) return pill;
        pill = document.createElement('div'); pill.className = 'call-mini hidden'; pill.id = 'callMini';
        pill.innerHTML = '<span class="cm-av"></span><span class="cm-t">通话中</span><button class="cm-x" aria-label="挂断">' + LI('close') + '</button>';
        (phone() || document.body).appendChild(pill);
        pill.querySelector('.cm-x').onclick = (e) => { e.stopPropagation(); window.endCall(); };
        // 可拖动；轻点展开
        let sx, sy, ox, oy, moved = false, down = false;
        pill.addEventListener('pointerdown', (e) => { if (e.target.closest('.cm-x')) return; down = true; moved = false; sx = e.clientX; sy = e.clientY; const r = pill.getBoundingClientRect(), pr = phone().getBoundingClientRect(); ox = r.left - pr.left; oy = r.top - pr.top; try { pill.setPointerCapture(e.pointerId); } catch (_) {} });
        pill.addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.hypot(dx, dy) > 6) moved = true; if (!moved) return; const pr = phone().getBoundingClientRect(); pill.style.right = 'auto'; pill.style.left = Math.max(4, Math.min(pr.width - pill.offsetWidth - 4, ox + dx)) + 'px'; pill.style.top = Math.max(4, Math.min(pr.height - pill.offsetHeight - 4, oy + dy)) + 'px'; });
        pill.addEventListener('pointerup', () => { if (down && !moved) setMini(false); down = false; });
        return pill;
    }
    function paintPill() {
        const p = ensurePill(), cs = $('callScreen'), on = mini && cs && !cs.classList.contains('hidden');
        p.classList.toggle('hidden', !on); clearInterval(pillT);
        if (!on) return;
        const c = callState && callState.charId ? getChar(callState.charId) : null;
        p.querySelector('.cm-av').innerHTML = c ? charAvatarInner(c) : LI('user');
        const tick = () => { const st = $('callStatus'); const t = st ? st.textContent : ''; p.querySelector('.cm-t').textContent = /^\d\d:\d\d$/.test(t) ? t : '呼叫中'; };
        tick(); pillT = setInterval(tick, 1000);
    }
    function setMini(on) { const cs = $('callScreen'); if (!cs) return; mini = !!on; cs.classList.toggle('mini', mini); paintPill(); }
    window.callMinimize = () => setMini(true);

    // 开始通话
    const _start = window.startCall;
    window.startCall = function () {
        _start.apply(this, arguments);
        if (callState && callState.charId) { callState.log = []; callState.ts = Date.now(); callState.saved = false; setMini(false); }
    };

    // 说话：把这通电话里已经聊过的、和通话前的微信聊天一起带上，TA 才记得住上一句
    window.callSpeak = async function (preset) {
        const id = callState.charId, cap = $('callCaption');
        if (!id || !API_KEY) { cap.textContent = '（通话中...）'; return; }
        let my = preset;
        if (!preset) { my = await uiPrompt('对TA说点什么：'); if (my === null) return; my = String(my).trim(); if (!my) return; }
        const first = preset === '（接起电话）';
        if (!first && my) { callState.log = callState.log || []; callState.log.push({ r: 'me', t: my }); }
        cap.textContent = '......'; cap.scrollTop = 0;
        try {
            const c = getChar(id);
            const recent = (c.chatHistory || []).filter(m => m.role === 'user' || m.role === 'assistant').slice(-12).map(m => (m.role === 'user' ? '我' : c.name) + '：' + String(m.content).replace(/\s+/g, ' ').slice(0, 90)).join('\n');
            const past = (callState.log || []).slice(0, -1).slice(-16).map(x => (x.r === 'me' ? '我' : '你') + '：' + x.t).join('\n');
            const task = '我们正在' + (callState.type === 'video' ? '视频' : '语音') + '通话，像真的在打电话一样回应我：口语、自然、亲密，1~3句话；只输出你说的话，不要动作描写和括号旁白。'
                + '\n' + (recent ? '【通话前我们在微信上聊到】\n' + recent + '\n' : '')
                + (past ? '【这通电话到目前为止的对话（要记得，别重复问我刚说过的事）】\n' + past + '\n' : '')
                + (first ? '电话刚接通，我还没开口，你先自然地打个招呼。' : '我刚刚说：' + my);
            const text = String(await callPersona(id, task, 1.0) || '').trim();
            if (text) { callState.log.push({ r: 'ta', t: text }); }
            cap.textContent = text || '（信号好像不太好...）'; cap.scrollTop = 0;
        } catch (e) { cap.textContent = '（信号好像不太好...）'; }
    };

    // 挂断：存通话记录 + 通话记忆
    function saveCall() {
        const s = callState; if (!s || !s.charId || s.saved) return; s.saved = true;
        const lines = (s.log || []).slice(-60); if (!lines.length && !(s.seconds > 0)) return;
        const rec = { id: 'cl' + Date.now().toString(36), charId: s.charId, type: s.type, ts: s.ts || Date.now(), secs: s.seconds || 0, lines: lines };
        const a = logs(); a.push(rec); saveLogs(a);
        const mine = lines.filter(x => x.r === 'me').map(x => x.t).slice(0, 3).join('；');
        remember(s.charId, rec, '通话' + Math.max(1, Math.round(rec.secs / 60)) + '分钟' + (mine ? '，我说过：' + mine.slice(0, 70) : ''));
        if (API_KEY && lines.length >= 2) {
            const txt = lines.map(x => (x.r === 'me' ? '我' : 'TA') + '：' + x.t).join('\n').slice(0, 1800);
            callPersona(s.charId, '下面是我们刚打完的一通电话：\n' + txt + '\n请用第三人称写一句话摘要（60字内），记下聊了什么、定了什么、情绪怎样。只输出摘要。' + (window.memIdentityText ? memIdentityText(getChar(s.charId)) : ''), 0.5)
                .then(r => { const t = String(r || '').replace(/\s+/g, ' ').trim(); if (t) remember(s.charId, rec, t.slice(0, 90)); }).catch(() => {});
        }
    }
    function remember(charId, rec, text) {
        try {
            const cs = getChars(), c = cs.find(x => x.id === charId); if (!c) return;
            c.callMemo = (c.callMemo || []).filter(m => m.id !== rec.id); c.callMemo.push({ id: rec.id, ts: rec.ts, secs: rec.secs, text: text });
            c.callMemo = c.callMemo.slice(-8); saveChars(cs);
        } catch (e) {}
    }
    const _end = window.endCall;
    window.endCall = function () { try { saveCall(); } catch (e) {} setMini(false); return _end.apply(this, arguments); };

    // ---------- 通话记录页（聊天详情里） ----------
    function openLogs(charId) {
        const c = getChar(charId); if (!c) return;
        const a = logs().filter(x => x.charId === charId).reverse();
        const sh = document.createElement('div'); sh.className = 'cl-sheet';
        const body = a.length ? a.map(r => '<details class="cl-item"><summary><b>' + (r.type === 'video' ? '视频通话' : '语音通话') + ' · ' + fmtDur(r.secs) + '</b><small>' + fmtDate(r.ts) + ' · ' + esc(((c.callMemo || []).find(m => m.id === r.id) || {}).text || '点开看对话文字') + '</small></summary><div class="cl-lines">' + (r.lines.length ? r.lines.map(l => '<p class="' + l.r + '">' + esc(l.t) + '</p>').join('') : '<small>这通电话没有文字记录</small>') + '</div></details>').join('') + '<button class="cl-clr" id="clClr">清空和 ' + esc(c.name) + ' 的通话记录</button>' : '<div class="cl-empty">还没有通话记录</div>';
        sh.innerHTML = '<div class="cl-card"><div class="cl-hd"><span>通话记录</span><button id="clX" aria-label="关闭">' + LI('close') + '</button></div><div class="cl-body">' + body + '</div></div>';
        (phone() || document.body).appendChild(sh);
        const close = () => sh.remove();
        sh.onclick = (e) => { if (e.target === sh) close(); }; sh.querySelector('#clX').onclick = close;
        const clr = sh.querySelector('#clClr'); if (clr) clr.onclick = async () => { if (!(await uiConfirm('清空后无法恢复，确定吗？'))) return; saveLogs(logs().filter(x => x.charId !== charId)); try { const cs = getChars(), cc = cs.find(x => x.id === charId); if (cc) { cc.callMemo = []; saveChars(cs); } } catch (e) {} close(); paintDetail(); };
    }
    function paintDetail() {
        const app = $('chatDetailApp'); if (!app || app.classList.contains('hidden')) return;
        const id = (typeof currentChatCharId !== 'undefined' && !currentGroupId) ? currentChatCharId : null;
        let box = $('cdCallBox'); if (box) box.remove(); if (!id) return;
        const n = logs().filter(x => x.charId === id).length;
        box = document.createElement('div'); box.id = 'cdCallBox';
        box.innerHTML = '<p class="section-title">通话</p><div class="cell-group"><div class="cell-item" id="cdCallRow" style="cursor:pointer"><span>通话记录</span><span style="color:var(--text-sub)">' + n + ' 通 ›</span></div></div>';
        const mem = [...app.querySelectorAll('.section-title')].find(x => /长期记忆/.test(x.textContent));
        if (mem) mem.parentNode.insertBefore(box, mem); else (app.querySelector('.scroll-area') || app).appendChild(box);
        $('cdCallRow').onclick = () => openLogs(id);
    }
    const cda = $('chatDetailApp'); if (cda) new MutationObserver(() => { if (!cda.classList.contains('hidden')) setTimeout(paintDetail, 30); }).observe(cda, { attributes: true, attributeFilter: ['class'] });

    // ---------- 4 图片：点开大图 / 保存 ----------
    function saveImg(src) {
        fetch(src).then(r => r.blob()).then(b => {
            const ext = ((b.type || 'image/png').split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/\+.*/, '');
            const f = new File([b], 'xsj-' + Date.now() + '.' + ext, { type: b.type });
            if (navigator.canShare && navigator.canShare({ files: [f] }) && /iPhone|iPad|iPod/i.test(navigator.userAgent)) { return navigator.share({ files: [f] }).catch(() => {}); }
            const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
            uiAlert('已保存', 1200);
        }).catch(() => uiAlert('这个浏览器不能直接保存，请在大图上长按图片再保存'));
    }
    function openViewer(src) {
        const v = document.createElement('div'); v.className = 'img-viewer';
        v.innerHTML = '<img alt="" src="' + esc(src) + '"><div class="iv-bar"><button id="ivSave">' + LI('download') + '保存图片</button><button id="ivX">' + LI('close') + '关闭</button></div>';
        (phone() || document.body).appendChild(v);
        v.onclick = (e) => { if (e.target === v) v.remove(); };
        v.querySelector('#ivX').onclick = () => v.remove(); v.querySelector('#ivSave').onclick = () => saveImg(src);
    }
    document.addEventListener('click', (e) => {
        const im = e.target && e.target.closest ? e.target.closest('#chatBox .bubble img, #chatBox .msg-card img') : null;
        if (!im || im.closest('.sticker-img') || im.closest('.sticker-face')) return;
        e.preventDefault(); e.stopPropagation(); openViewer(im.currentSrc || im.src);
    }, true);
    // 长按菜单里加「查看大图」「保存图片」
    (function () {
        const sheet = $('msgSheet'), acts = sheet && sheet.querySelector('.msg-actions'); if (!acts) return;
        const mk = (id, txt) => { const b = document.createElement('button'); b.className = 'btn-secondary hidden'; b.id = id; b.textContent = txt; acts.insertBefore(b, acts.firstChild); return b; };
        const bSave = mk('msgSaveImgBtn', '保存图片'), bBig = mk('msgBigImgBtn', '查看大图');
        const cur = () => { try { return curHistory()[msgSel.idx]; } catch (e) { return null; } };
        bSave.onclick = () => { const m = cur(); closeMsgSheet(); if (m && m.img) saveImg(m.img); };
        bBig.onclick = () => { const m = cur(); closeMsgSheet(); if (m && m.img) openViewer(m.img); };
        new MutationObserver(() => { if (sheet.classList.contains('hidden')) return; const m = cur(), ok = !!(m && m.img && !/^\[表情包/.test(String(m.content || '')) || (m && m.img)); bSave.classList.toggle('hidden', !ok); bBig.classList.toggle('hidden', !ok); }).observe(sheet, { attributes: true, attributeFilter: ['class'] });
    })();

    // ---------- 5 日程只留一个 ----------
    (function () {
        const b = $('scheduleBtn'); if (!b) return;
        b.addEventListener('click', (e) => { e.stopImmediatePropagation(); e.preventDefault(); openApp('mcp'); setTimeout(() => { try { setMcpTab('plan'); } catch (_) {} }, 80); }, true);
        const h = $('calendarContent_h_sched'); if (h) h.style.display = 'none';
    })();

    // ---------- 6 世界书：角色与关系设定默认折叠 ----------
    (function () {
        const adv = $('wbAdvanced'), pane = $('wbEditPane'); if (!adv || !pane) return;
        const chk = () => { if (pane.classList.contains('hidden')) return; adv.open = [...adv.querySelectorAll('input,select')].some(e => e.value && e.value !== ''); };
        new MutationObserver(() => { setTimeout(chk, 150); }).observe(pane, { attributes: true, attributeFilter: ['class'] });
    })();

    // ---------- 7 字体微调：字间距 / 行高（对任何字体，包括自己导入的）----------
    (function () {
        const K = 'fontTune', get = () => { try { return Object.assign({ ls: 0, lh: 1.6 }, JSON.parse(store.getItem(K) || '{}')); } catch (e) { return { ls: 0, lh: 1.6 }; } };
        const root = document.documentElement;
        function apply() { const c = get(), on = c.ls !== 0 || Math.abs(c.lh - 1.6) > 0.001; root.classList.toggle('xf-tuned', on); root.style.setProperty('--xf-ls', c.ls + 'px'); root.style.setProperty('--xf-lh', String(c.lh)); }
        apply();
        function panel() {
            const fp = $('fontPanel'); if (!fp || $('xfTune')) return; const card = fp.querySelector('.xf-card'); if (!card) return; const c = get();
            const d = document.createElement('div'); d.id = 'xfTune'; d.className = 'xf-tune';
            d.innerHTML = '<div class="cell-item"><span>字间距</span><input type="range" id="xtLs" min="-1" max="3" step="0.1" value="' + c.ls + '"><b id="xtLsV">' + c.ls + 'px</b></div><div class="cell-item"><span>行高</span><input type="range" id="xtLh" min="1.3" max="2.1" step="0.05" value="' + c.lh + '"><b id="xtLhV">' + c.lh + '</b></div><div class="xf-btns"><button type="button" class="btn-small" id="xtReset">恢复默认</button></div><p class="hint-line">导入的字体看起来挤或者散，可以在这里微调；只调间距和行高，不会改动你选的字体和主题。</p>';
            const msg = card.querySelector('#xfMsg'); card.insertBefore(d, msg || null);
            const save = () => { const o = { ls: +$('xtLs').value, lh: +$('xtLh').value }; store.setItem(K, JSON.stringify(o)); $('xtLsV').textContent = o.ls + 'px'; $('xtLhV').textContent = o.lh; apply(); };
            $('xtLs').oninput = save; $('xtLh').oninput = save;
            $('xtReset').onclick = () => { store.setItem(K, JSON.stringify({ ls: 0, lh: 1.6 })); $('xtLs').value = 0; $('xtLh').value = 1.6; save(); };
        }
        const ta = $('themeApp'); if (ta) new MutationObserver(() => { if (!ta.classList.contains('hidden')) setTimeout(panel, 200); }).observe(ta, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
    })();
})();
