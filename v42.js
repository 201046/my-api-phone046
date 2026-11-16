/* v42.js —— v4.2
 *  ① 朋友圈 / 广场：TA 自己发动态时可以自己配图（走和聊天「TA 发照片」同一套生图设置），配图可以单独重画
 *  ② 小红书 / 抖音链接解读：读标题 / 正文 / 热评（读不到的部分明确告诉 TA，不让它瞎编）
 *  ③ 设置里「转账 / 红包外观」并进「卡片美化」：一个入口，图标（线条图案 / 文字 / 图片）+ 颜色 + 圆角都在这
 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => (window.escapeHtml ? escapeHtml(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const sget = (k, d) => { try { const v = store.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
    const sset = (k, v) => { try { store.setItem(k, v); } catch (e) { } };
    const ld = (k, d) => { try { const v = JSON.parse(store.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    const sv = (k, v) => { try { store.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

    /* =====================================================================
     *  ① 动态配图
     * ===================================================================== */
    const postImgOn = () => sget('autoPostImg', '1') !== '0';
    window.postImgOn = postImgOn;
    window.postImgHint = function () {
        if (!postImgOn()) return '';
        return '\n如果这条适合配一张照片（吃的、风景、桌面、自拍、路上看到的东西等），就在正文后面另起一行写 [图片:具体的画面描述，30字内，写清楚拍的是什么]；不适合配图就不要写这一行，不用每条都配。';
    };
    const IRE = /[\[［【]\s*图片\s*[:：]\s*([^\]］】]+?)\s*[\]］】]/;
    function split(t) {
        t = String(t == null ? '' : t); const m = IRE.exec(t);
        if (!m || !postImgOn()) return { text: m ? t.replace(IRE, '').trim() : t.trim(), gen: '' };
        return { text: t.replace(IRE, '').replace(/\n{3,}/g, '\n\n').trim(), gen: m[1].trim().slice(0, 80) };
    }
    const mode = () => sget('imgGenMode', 'card');
    const seedFor = (id, rr) => { let h = 0; String(id).split('').forEach((ch) => { h = (h * 31 + ch.charCodeAt(0)) % 99991; }); return h + (rr || 0) * 7919 + 1; };
    const cardOnly = (desc, busy, failed) => window.ChatX ? ChatX.cardHtml(desc, busy, failed) : '<div class="bubble gen-card"><div class="gc-t">' + esc(desc) + '</div></div>';
    const rrBtn = (attr, id) => mode() === 'card' ? '' : '<button type="button" class="gen-rr" ' + attr + '="' + esc(id) + '" title="只重画这张图，不影响文字">' + (window.LI ? LI('refresh') : '↻') + ' 重画</button>';

    // —— 朋友圈 ——
    function momentPic(m) {
        const src = m.image || m.imageUrl;
        if (m.picBusy) return '<div class="moment-pic">' + cardOnly(m.gen || '照片', true) + '</div>';
        if (src && !m.picFail) return '<div class="moment-pic"><img src="' + esc(src) + '" alt="" onerror="this.closest(\'.moment-pic\').outerHTML=XPostImg.momentFail(\'' + esc(m.id) + '\')">' + (m.gen ? rrBtn('data-mrr', m.id) : '') + '</div>';
        return '<div class="moment-pic">' + cardOnly(m.gen || '照片', false, !!m.picFail) + (m.gen ? rrBtn('data-mrr', m.id) : '') + '</div>';
    }
    function momentFail(id) { const m = (getMoments().find((x) => x.id === id)) || {}; return '<div class="moment-pic">' + cardOnly(m.gen || '照片', false, true) + rrBtn('data-mrr', id) + '</div>'; }
    function patchMoment(id, fn) { const ms = getMoments(), m = ms.find((x) => x.id === id); if (!m) return; fn(m); saveMoments(ms); try { renderMomentsFeed(); } catch (e) { } }
    async function runMoment(id, charId, desc, isRoll) {
        if (mode() === 'card') return;                       // 卡片模式：只显示文字描述卡，不生图
        patchMoment(id, (m) => { m.gen = desc; m.picBusy = 1; delete m.picFail; if (isRoll) { m.rr = (m.rr || 0) + 1; delete m.image; delete m.imageUrl; } });
        const rr = ((getMoments().find((x) => x.id === id) || {}).rr) || 0;
        try {
            const r = await ChatX.request(charId, desc, seedFor(id, rr), 640);
            patchMoment(id, (m) => { delete m.picBusy; if (r && r.img) { m.image = r.img; delete m.imageUrl; } else if (r && r.imgUrl) { m.imageUrl = r.imgUrl; delete m.image; } else m.picFail = 1; });
        } catch (e) { patchMoment(id, (m) => { delete m.picBusy; m.picFail = 1; }); }
    }

    // —— 广场 ——
    const FM = () => window.__fm;
    function forumPic(p) {
        let h = '<div class="fm-dpic" data-fp="' + esc(p.id) + '">';
        if (p.picBusy) h += cardOnly(p.gen, true);
        else if (!p.img) h += cardOnly(p.gen, false, !!p.picFail) + rrBtn('data-frr', p.id);
        else h += '<img src="' + esc(p.img) + '" alt="">' + rrBtn('data-frr', p.id);   // 配图跟在对应段落下面（forum.js 的 bodyHtml 决定放哪一段）
        return h + '</div>';
    }
    function patchForum(id, fn) { const f = FM(); if (!f) return; const d = f.D(), p = d.posts.find((x) => x.id === id); if (!p) return; fn(p); f.S(d); const box = document.querySelector('.fm-dpic[data-fp="' + id + '"]'); if (box) { const t = document.createElement('div'); t.innerHTML = forumPic(p); box.replaceWith(t.firstChild); const im = document.querySelector('.fm-dimg'); if (im && p.img) im.src = p.img; } try { f.render(); } catch (e) { } }
    async function runForum(id, charId, isRoll) {
        if (mode() === 'card') return;
        const f = FM(); if (!f) return;
        let p = f.D().posts.find((x) => x.id === id); if (!p || !p.gen) return;
        patchForum(id, (q) => { q.picBusy = 1; delete q.picFail; if (isRoll) { q.rr = (q.rr || 0) + 1; delete q.img; } });
        p = f.D().posts.find((x) => x.id === id);
        try {
            const r = await ChatX.request(charId, p.gen, seedFor(id, p.rr || 0), 640);
            patchForum(id, (q) => { delete q.picBusy; if (r && (r.img || r.imgUrl)) q.img = r.img || r.imgUrl; else q.picFail = 1; });
        } catch (e) { patchForum(id, (q) => { delete q.picBusy; q.picFail = 1; }); }
    }
    document.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('.gen-rr[data-mrr],.gen-rr[data-frr]'); if (!b) return;
        e.stopPropagation(); e.preventDefault();
        if (mode() === 'card') { uiAlert('现在是「卡片」模式，只有文字描述，没有真实生图。到 设置 → TA 发照片 里切到「免费在线生图」或「我自己的生图接口」就能重画啦~'); return; }
        const mid = b.getAttribute('data-mrr'), fid = b.getAttribute('data-frr');
        if (mid) { const m = getMoments().find((x) => x.id === mid); if (m && m.gen && !m.picBusy) runMoment(mid, m.author, m.gen, true); }
        else if (fid && FM()) { const p = FM().D().posts.find((x) => x.id === fid); if (p && p.gen && !p.picBusy && p.by && p.by.t === 'char') runForum(fid, p.by.id, true); }
    }, true);
    window.XPostImg = { split, momentPic, momentFail, runMoment, forumPic, runForum };

    /* =====================================================================
     *  ② 小红书 / 抖音链接解读
     * ===================================================================== */
    const LRE = /https?:\/\/(?:[\w-]+\.)?(?:xhslink\.com|xiaohongshu\.com|douyin\.com|iesdouyin\.com)\/[^\s"'<>）)】\]，,。！!、]*/gi;
    const KC = 'linkReadCache';
    const linkOn = () => sget('linkRead', '1') !== '0';
    const siteOf = (u) => /douyin/i.test(u) ? '抖音' : '小红书';
    const urlsIn = (t) => { const out = []; String(t || '').replace(LRE, (u) => { u = u.replace(/[.,;:!?。，；：！？]+$/, ''); if (out.indexOf(u) < 0) out.push(u); return u; }); return out; };
    // 分享文案里本来就带着标题：「xx 发布了一篇小红书笔记，快来看吧！😆 标题 😆 链接」「复制打开抖音，看看【xx的作品】标题 链接」
    function shareTitle(msg) {
        let t = String(msg || '').replace(LRE, ' ');
        const em = /(?:😆|🥰|😊)\s*([^😆🥰😊]{2,80}?)\s*(?:😆|🥰|😊)/.exec(t); if (em) return em[1].trim();
        const dy = /【[^】]*】\s*([^\n]{2,120})/.exec(t); if (dy) t = dy[1];
        t = t.replace(/\d{1,2}\/\d{1,2}\s+\S*@\S*/g, ' ').replace(/\S*@\S+/g, ' ').replace(/[0-9]+\.[0-9]+\s*[A-Za-z@:\/.\s]{2,12}/g, ' ').replace(/复制打开抖音，?看看|复制此条信息，?打开[^，。！\s]*|发布了一篇小红书笔记，?快来看吧！?|快来看看这篇笔记|点击链接直接打开|打开Dou音搜索，?直接观看视频！?/g, ' ');
        t = t.replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, ' ').replace(/\s+/g, ' ').trim();
        return t.length >= 2 ? t.slice(0, 100) : '';
    }
    const cache = () => ld(KC, {}) || {};
    function putCache(u, v) { const c = cache(), ks = Object.keys(c); if (ks.length > 40) ks.sort((a, b) => (c[a].ts || 0) - (c[b].ts || 0)).slice(0, ks.length - 30).forEach((k) => delete c[k]); c[u] = v; sv(KC, c); }
    const clip = (s, n) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
    const pickStr = (o, keys) => { for (const k of keys) { const v = o && o[k]; if (typeof v === 'string' && v.trim()) return v.trim(); } return ''; };
    function findKey(o, keys, depth) {   // 在解析接口返回的 JSON 里找第一个叫这些名字的字段（最多往里找 4 层）
        if (!o || typeof o !== 'object' || (depth || 0) > 4) return null;
        for (const k of keys) if (o[k] != null && o[k] !== '') return o[k];
        for (const k of Object.keys(o)) { const r = findKey(o[k], keys, (depth || 0) + 1); if (r != null) return r; }
        return null;
    }
    function fromJson(j) {
        const title = findKey(j, ['title', 'desc_title', 'note_title']), body = findKey(j, ['desc', 'description', 'content', 'text', 'caption']);
        const au = findKey(j, ['nickname', 'author_name', 'author', 'user_name']);
        let cm = findKey(j, ['hot_comments', 'hotComments', 'comments', 'comment_list', 'commentList', 'top_comments']);
        const comments = [];
        if (Array.isArray(cm)) cm.slice(0, 8).forEach((c) => { const tx = typeof c === 'string' ? c : pickStr(c, ['text', 'content', 'comment', 'desc']); if (tx) comments.push(clip(tx, 80)); });
        return { title: typeof title === 'string' ? title : '', body: typeof body === 'string' ? body : '', author: typeof au === 'string' ? au : (au && typeof au === 'object' ? pickStr(au, ['nickname', 'name']) : ''), comments };
    }
    async function timed(url, opts, ms) {
        const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), ms || 8000);
        try { return await fetch(url, Object.assign({}, opts || {}, { signal: ctl.signal })); } finally { clearTimeout(tm); }
    }
    async function readLink(u, shareMsg) {
        const res = { ts: Date.now(), site: siteOf(u), title: shareTitle(shareMsg), body: '', author: '', comments: [], full: false };
        const api = String(sget('linkApiUrl', '') || '').trim();
        try {
            if (api) {
                const target = /\{url\}/.test(api) ? api.replace('{url}', encodeURIComponent(u)) : api + (api.indexOf('?') < 0 ? '?' : '&') + 'url=' + encodeURIComponent(u);
                const key = String(sget('linkApiKey', '') || '').trim();
                const r = await timed(target, key ? { headers: { Authorization: 'Bearer ' + key } } : {}, 12000);
                if (r.ok) {
                    const txt = await r.text(); let j = null; try { j = JSON.parse(txt); } catch (e) { }
                    if (j) { const x = fromJson(j); res.title = x.title || res.title; res.body = x.body; res.author = x.author; res.comments = x.comments; }
                    else res.body = txt;
                }
            } else if (sget('linkJina', '1') !== '0') {
                const r = await timed('https://r.jina.ai/' + u, { headers: { Accept: 'text/plain' } }, 9000);
                if (r.ok) {
                    let txt = await r.text(); const tm = /^Title:\s*(.+)$/m.exec(txt), bm = /Markdown Content:\s*([\s\S]*)$/.exec(txt);
                    let bodyRaw = (bm ? bm[1] : txt).trim(), cmBlock = '';
                    const ci = /\n[ \t#*]*(?:热门评论|热评|精选评论|评论)[ \t:：*]*\n/.exec(bodyRaw);
                    if (ci) { cmBlock = bodyRaw.slice(ci.index + ci[0].length); bodyRaw = bodyRaw.slice(0, ci.index).trim(); }
                    const blocked = /验证|captcha|登录后|请登录|安全|forbidden|access denied|enable javascript/i.test(bodyRaw.slice(0, 400)) && bodyRaw.length < 600;
                    if (tm && !/^(小红书|抖音|403|404|Just a moment)/i.test(tm[1].trim()) && !res.title) res.title = tm[1].trim();
                    if (!blocked && bodyRaw.length > 40) res.body = bodyRaw;
                    if (cmBlock && !blocked) cmBlock.slice(0, 900).split('\n').map((x) => x.replace(/^[-*•\s\d.]+/, '').trim()).filter((x) => x.length > 3).slice(0, 6).forEach((x) => res.comments.push(clip(x, 80)));
                }
            }
        } catch (e) { }
        res.body = clip(res.body, 1500); res.full = !!res.body || res.comments.length > 0;
        return res;
    }
    const inflight = {};
    async function prefetchLinks(charId, prompt) {
        if (!linkOn()) return;
        const c = getChar(charId); if (!c) return;
        const users = (c.chatHistory || []).filter((m) => m.role === 'user').slice(-3).map((m) => String(m.content || ''));
        users.push(String(prompt || '').slice(0, 600));
        const todo = [];
        users.forEach((msg) => urlsIn(msg).forEach((u) => { if (!cache()[u] && !todo.some((x) => x.u === u)) todo.push({ u, msg }); }));
        if (!todo.length) return;
        await Promise.all(todo.slice(0, 2).map(async (x) => { if (inflight[x.u]) return inflight[x.u]; inflight[x.u] = readLink(x.u, x.msg).then((r) => { putCache(x.u, r); }).finally(() => { delete inflight[x.u]; }); return inflight[x.u]; }));
    }
    window.linkContextFor = function (c) {
        if (!linkOn() || !c) return '';
        const users = (c.chatHistory || []).filter((m) => m.role === 'user').slice(-4).map((m) => String(m.content || '')), ca = cache(), lines = []; const seen = {};
        users.forEach((msg) => urlsIn(msg).forEach((u) => {
            if (seen[u]) return; seen[u] = 1; const r = ca[u]; if (!r) return;
            let s = (lines.length + 1) + '. ' + r.site + '链接' + (r.title ? '，标题：「' + r.title + '」' : '') + (r.author ? '，作者：' + r.author : '');
            if (r.body) s += '\n   读到的内容：' + r.body;
            if (r.comments && r.comments.length) s += '\n   热门评论：' + r.comments.map((x) => '「' + x + '」').join(' ');
            s += '\n   读取情况：' + (r.full ? '读到了正文 / 评论（以上就是全部）' : '只知道分享文案里的标题，没读到正文、画面和评论');
            lines.push(s);
        }));
        if (!lines.length) return '';
        return '\n【我分享给你的小红书 / 抖音链接（系统已经替你点开读过了）】\n' + lines.join('\n') + '\n（规则：只能依据上面真正读到的内容来聊；没读到的部分——正文细节、视频画面、评论——不要编造，可以坦率说「我没看清」或让我讲讲；读到热评的话可以自然地提一两句；不要提「系统」「接口」这些词。）';
    };
    // 在真正发请求前，先把新出现的链接读一下（最多等 12 秒，读不到也照常回复）
    if (typeof window.chatReply === 'function' && !window.chatReply.__v42) {
        const orig = window.chatReply;
        const w = async function (charId, prompt) { try { await prefetchLinks(charId, prompt); } catch (e) { } return orig.apply(this, arguments); };
        w.__v42 = 1; window.chatReply = w;
    }
    window.XLink = { urlsIn, shareTitle, readLink, cache };

    /* =====================================================================
     *  ③ 卡片美化 · 图标面板（并入原来的「转账 / 红包外观」）
     * ===================================================================== */
    const KIND = { transfer: 'tf', redpacket: 'rp' };
    function toHex(col) {
        try {
            const p = document.createElement('span'); p.style.cssText = 'position:absolute;visibility:hidden;color:' + col; document.body.appendChild(p);
            const m = String(getComputedStyle(p).color).match(/[\d.]+/g); p.remove(); if (!m || m.length < 3) return null;
            return '#' + [0, 1, 2].map((i) => Math.max(0, Math.min(255, Math.round(+m[i]))).toString(16).padStart(2, '0')).join('');
        } catch (e) { return null; }
    }
    const lum = (hex) => { const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
    const darken = (hex, k) => '#' + [16, 8, 0].map((s) => Math.round(((parseInt(hex.slice(1), 16) >> s) & 255) * k).toString(16).padStart(2, '0')).join('');
    // 老版本「转账 / 红包外观」里选过的卡片颜色 / 小图标：一次性搬到「卡片美化」里，功能不丢
    function migrate() {
        if (sget('xsjMcMig42', '') === '1' || !window.XMoneyCfg) return;
        try {
            const X = XMoneyCfg, c = X.cfg(), styles = ld('cardStyles', {}) || {}; let changed = false;
            Object.keys(KIND).forEach((name) => {
                const k = KIND[name], o = c[k];
                if (o.color === 'theme' || o.color === 'custom') {
                    const base = o.color === 'custom' ? o.hex : toHex('var(--theme-color)');
                    if (base && /^#[0-9a-f]{6}$/i.test(base) && !styles[name]) { styles[name] = { style: 'gradient', c1: base, c2: darken(base, .8), tx: lum(base) > .5 ? '#3a2a31' : '#ffffff', ic: '', r: 14 }; }
                    o.color = 'default'; changed = true;
                }
                const s = styles[name]; if (s && s.ic && !o.text && !o.img) { o.text = Array.from(String(s.ic)).slice(0, 2).join(''); changed = true; }
                if (s && s.ic) { s.ic = ''; }
            });
            if (changed) { X.save(c); sv('cardStyles', styles); }
        } catch (e) { }
        sset('xsjMcMig42', '1');
        try { XMoneyCfg.apply(); } catch (e) { }
    }
    function renderIconBox() {
        const box = $('csIconBox'), sel = $('csType'); if (!box || !sel || !window.XMoneyCfg) return;
        const name = sel.value, k = KIND[name];
        if (!k) { box.style.display = 'none'; return; }
        box.style.display = '';
        const X = XMoneyCfg, o = X.cfg()[k], P = X.PATHS[k];
        box.innerHTML = '<h5>图标 <small style="font-weight:400;opacity:.65;font-size:11px">图片 &gt; 文字 &gt; 图案，按这个顺序生效</small></h5>'
            + '<div class="mc-grid">' + Object.keys(P).map((id) => '<button type="button" class="mc-ico' + (!o.img && !o.text && o.icon === id ? ' on' : '') + '" data-i="' + id + '" title="' + P[id][0] + '"><svg class="ln" viewBox="0 0 24 24" aria-hidden="true">' + P[id][1] + '</svg><small>' + P[id][0] + '</small></button>').join('') + '</div>'
            + '<div class="ci-row"><span>自定义文字 / 表情</span><input type="text" class="ci-tx" maxlength="2" placeholder="如 ¥ 或 🧧" value="' + esc(o.text || '') + '"></div>'
            + '<div class="ci-row"><span>自定义图片</span><span><button type="button" class="ci-up">选择图片</button> <button type="button" class="ci-clr">清除</button></span></div>'
            + '<input type="file" accept="image/*" class="ci-file" style="display:none">';
        const commit = (fn) => { const c = X.cfg(); fn(c[k]); X.save(c); X.apply(); renderIconBox(); try { window.xsjCardPreview && xsjCardPreview(); } catch (e) { } try { if (window.renderChatMessages && typeof currentChatCharId !== 'undefined' && currentChatCharId) renderChatMessages(); } catch (e) { } };
        box.querySelectorAll('.mc-ico').forEach((b) => b.onclick = () => commit((x) => { x.icon = b.dataset.i; x.text = ''; x.img = ''; }));
        box.querySelector('.ci-tx').onchange = (e) => commit((x) => { x.text = e.target.value.trim().slice(0, 2); if (x.text) x.img = ''; });
        box.querySelector('.ci-clr').onclick = () => commit((x) => { x.img = ''; x.text = ''; });
        const file = box.querySelector('.ci-file'); box.querySelector('.ci-up').onclick = () => file.click();
        file.onchange = (e) => {
            const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
            const fr = new FileReader();
            fr.onload = () => { const im = new Image(); im.onload = () => { try { const cv = document.createElement('canvas'), n = 96; cv.width = cv.height = n; const x = cv.getContext('2d'), m = Math.min(im.width, im.height); x.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, n, n); const d = cv.toDataURL('image/png'); commit((q) => { q.img = d; q.text = ''; }); } catch (er) { uiAlert('这张图片处理失败，换一张试试'); } }; im.onerror = () => uiAlert('这张图片打不开'); im.src = fr.result; };
            fr.readAsDataURL(f);
        };
    }
    function buildIconBox() {
        const row = $('csIcRow'); if (!row || $('csIconBox')) return;
        const d = document.createElement('div'); d.id = 'csIconBox'; row.parentNode.insertBefore(d, row);
        const sel = $('csType'); sel.addEventListener('change', () => setTimeout(renderIconBox, 0));
        document.addEventListener('cs-filled', renderIconBox);
        // 「恢复这张卡片的默认样式」：转账 / 红包的图标一起恢复
        const rs = $('csReset'); if (rs) rs.addEventListener('click', () => { const k = KIND[sel.value]; if (!k || !window.XMoneyCfg) return; const c = XMoneyCfg.cfg(); c[k] = Object.assign({}, XMoneyCfg.DEF[k]); XMoneyCfg.save(c); XMoneyCfg.apply(); renderIconBox(); try { window.xsjCardPreview && xsjCardPreview(); } catch (e) { } });
        const t = document.querySelector('#csBox'); const sec = t && t.previousElementSibling; if (sec && sec.classList.contains('section-title')) sec.textContent = '卡片美化（转账 / 红包 / 位置 / 语音条：图标 + 颜色）';
        renderIconBox();
    }

    /* =====================================================================
     *  设置页：动态配图开关 + 链接解读
     * ===================================================================== */
    function buildSettings() {
        if ($('xl42Box')) return;
        const titles = Array.from(document.querySelectorAll('#settingsApp .section-title')), anchor = titles.find((x) => /聊天设置/.test(x.textContent)); if (!anchor) return;
        const wrap = document.createElement('div'); wrap.id = 'xl42Box';
        wrap.innerHTML = '<p class="section-title">动态配图 · 链接解读</p><div class="cell-group xl-link-box">'
            + '<div class="cell-item"><span>TA 发朋友圈 / 广场帖时自己配图</span><input type="checkbox" id="xpImgOn" class="ios-switch"></div>'
            + '<div class="cell-item"><span>读取小红书 / 抖音链接（含热评）</span><input type="checkbox" id="xlOn" class="ios-switch"></div>'
            + '<div class="cell-item"><span>用公共阅读服务读正文</span><input type="checkbox" id="xlJina" class="ios-switch"></div>'
            + '<div class="cell-item"><span>自己的解析接口</span><input id="xlApi" class="input-text" style="width:58%;margin:0" placeholder="https://你的接口/parse?url={url}"></div>'
            + '<div class="cell-item"><span>解析接口 Key（可空）</span><input id="xlKey" type="password" class="input-text" style="width:58%;margin:0" placeholder="留空 = 不带"></div></div>'
            + '<p class="hint-line">配图：跟着「TA 发照片」的生图设置走（免费在线 / 自己的接口）；「卡片」模式下只显示一张画面描述卡。生出来的图可以点「重画」单独重来。<br>链接：发小红书 / 抖音的分享链接，TA 会先读一下再回你。分享文案里的标题一定能读到；正文和热评要靠「公共阅读服务」（会把链接发给 r.jina.ai，不想发就关掉）或你自己的解析接口——接口返回 JSON，含 title / desc / comments（热评数组）即可，{url} 会替换成链接。手机浏览器直接抓这两个站有跨域和登录限制，读不到时 TA 会明说没看清，不会瞎编；你也可以把热评直接粘贴给 TA。</p>';
        anchor.parentNode.insertBefore(wrap, anchor);
        const bind = (id, key, def, isBool) => { const el = $(id); if (!el) return; if (isBool) { el.checked = sget(key, def) !== '0'; el.addEventListener('change', () => sset(key, el.checked ? '1' : '0')); } else { el.value = sget(key, ''); el.addEventListener('change', () => sset(key, el.value.trim())); } };
        bind('xpImgOn', 'autoPostImg', '1', true); bind('xlOn', 'linkRead', '1', true); bind('xlJina', 'linkJina', '1', true); bind('xlApi', 'linkApiUrl'); bind('xlKey', 'linkApiKey');
    }

    function init() {
        migrate(); buildIconBox(); buildSettings();
        const sa = $('settingsApp'); if (sa) new MutationObserver(() => { buildIconBox(); buildSettings(); }).observe(sa, { attributes: true, attributeFilter: ['class'] });
    }
    init();
})();

// ---- v4.2.4 状态栏 / 顶栏高度（设置 → 屏幕与桌面）----
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), root = document.documentElement;
    const lg = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const ls = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, String(v)); } catch (e) { } };
    const num = (v, lo, hi, d) => { v = Math.round(+v); return (isFinite(v) && v >= lo && v <= hi) ? v : d; };
    function apply(a, h, save) {
        a = num(a, 0, 40, 0); h = num(h, 40, 72, 40);
        if (a) root.style.setProperty('--sb-add', a + 'px'); else root.style.removeProperty('--sb-add');
        if (h !== 40) root.style.setProperty('--hd-h', h + 'px'); else root.style.removeProperty('--hd-h');
        if (save) { ls('xsj_sbadd', a || null); ls('xsj_hdh', h === 40 ? null : h); }
        const ra = $('sbAddRange'), rh = $('hdHRange'), va = $('sbAddVal'), vh = $('hdHVal');
        if (ra) ra.value = a; if (rh) rh.value = h;
        if (va) va.textContent = a ? '+' + a + 'px' : '标准'; if (vh) vh.textContent = h !== 40 ? '+' + (h - 40) + 'px' : '标准';
    }
    function cur() { return [num(lg('xsj_sbadd'), 0, 40, 0), num(lg('xsj_hdh'), 40, 72, 40)]; }
    function init() {
        const ra = $('sbAddRange'), rh = $('hdHRange'); if (!ra || !rh) return;
        const c = cur(); apply(c[0], c[1], false);
        ra.addEventListener('input', () => apply(ra.value, rh.value, true));
        rh.addEventListener('input', () => apply(ra.value, rh.value, true));
        const rs = $('hhReset'); if (rs) rs.addEventListener('click', () => apply(0, 40, true));
    }
    init();
})();
