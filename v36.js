/* v36.js —— 内测反馈修复
 *  ① <think> 推理文字不再漏进广场 / 淘宝 / 私信 / 聊天（统一在接口返回处剥掉，并且 JSON 解析不再被它带偏）
 *  ② 切后台 / 锁屏导致「Failed to fetch」：自动等回到前台再重试（最多 2 次）
 *  ③ 设置 → API 设置 里新增「API 调用记录」：聊天 / 文字生成 / 识图 / 生图 / 语音 的每一次请求（时间、结果、耗时、报错原文）
 *  ④ 淘宝：下单立刻记账、立刻出结果，不再等 TA 回话才显示；新增「我的订单」（我送 TA 的 / 我自己买的）
 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    const sget = (k, d) => { try { const v = store.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
    const sset = (k, v) => { try { store.setItem(k, v); } catch (e) { } };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    /* ================= ① 剥掉推理文字 ================= */
    const TAGS = '(think|thinking|thought|reasoning)';
    /*LEAK-BEGIN*/
    // 有些模型（Gemini 系等）会把「思考摘要」直接写进回复正文，没有 <think> 标签：
    //   **Analyzing the Request**\nOkay, so the scenario is this: ……（一大段英文推理）\n真正的回复
    // 这里认出这种「英文粗体小标题 + 英文推理」的开头，把它连同后面英文为主的段落一起丢掉，只留真正的回复。
    const LAT = /[A-Za-z]/g, CJK = /[\u3400-\u9fff\uf900-\ufaff]/g;
    const cnt = (s, re) => (s.match(re) || []).length;
    const CUE = /^(?:okay|ok|alright|all right|so|let me|let['’]s|i['’]?m|i['’]?ve|i['’]?ll|i need|i should|i will|i have|i want|i can|the user|the scenario|the character|my response|my goal|first|now|hmm|this is|they|considering|analyzing|looking|thinking|crafting|drafting)\b/i;
    const CUE2 = /^(?:okay|alright|all right|let me think|the user (?:wants|is|asked|has|said)|i need to (?:respond|write|craft|reply)|my response|the scenario)\b/i;
    const HEAD = /^\*\*([^*\n]{4,120})\*\*[ \t]*/;
    const engLine = (l) => { const a = cnt(l, LAT), c = cnt(l, CJK); return a >= 3 && a >= c * 3; };
    const headOnly = (l) => /^\s*\*\*[^*\n]{2,120}\*\*\s*$/.test(l);
    function isLeakHead(s) {
        const h = HEAD.exec(s); if (!h) return null;
        const a = cnt(h[1], LAT), c = cnt(h[1], CJK);
        if (!/[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(h[1]) || a < c * 3) return null;
        const rest = s.slice(h[0].length).replace(/^\s+/, '');
        return (CUE.test(rest) || cnt(rest.split('\n')[0], LAT) >= 20 && engLine(rest.split('\n')[0])) ? h : null;
    }
    function looksThoughtLeak(t) { const s = String(t == null ? '' : t).replace(/^\s+/, ''); return !!isLeakHead(s); }
    function dropThought(t) {
        const s = String(t == null ? '' : t).replace(/^\s+/, '');
        if (!s) return t;
        let lines;
        if (s.charAt(0) === '*' && isLeakHead(s)) lines = s.split('\n');
        else if (CUE2.test(s) && cnt(s.split('\n')[0], LAT) >= 20 && engLine(s.split('\n')[0])) lines = s.split('\n');
        else return t;
        while (lines.length && (!lines[0].trim() || headOnly(lines[0]) || engLine(lines[0].replace(HEAD, '')))) lines.shift();
        return lines.join('\n').replace(/^\s+/, '');
    }
    window.looksThoughtLeak = looksThoughtLeak;
    /*LEAK-END*/
    function stripThink(t) { return dropThought(stripTags(t)); }
    function stripTags(t) {
        t = String(t == null ? '' : t);
        if (!/think|thought|reasoning/i.test(t)) return t.replace(PART, '');
        t = t.replace(new RegExp('<' + TAGS + '\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>', 'gi'), '');
        const m = new RegExp('<\\/' + TAGS + '\\s*>', 'i').exec(t);                 // 只剩结尾标签：开头标签被模板吃掉了
        if (m) t = t.slice(m.index + m[0].length);
        t = t.replace(new RegExp('<' + TAGS + '\\b[^>]*>[\\s\\S]*$', 'i'), '');       // 没写完（被截断）的推理
        return t.replace(PART, '').replace(/^\s+/, '');
    }
    const PART = /<(?:\/(?:t|th|thi|thin|think|thinki|thinkin|tho|thou|thoug|though|r|re|rea|reas|reaso|reason|reasoni|reasonin)?|(?:t|th|thi|thin|think|thinki|thinkin|tho|thou|thoug|though|r|re|rea|reas|reaso|reason|reasoni|reasonin))$/i;   // 流式时刚到一半的「<thi」
    window.stripThink = stripThink;

    /* ================= ② 网络重试 ================= */
    let lastVis = 0;
    ['visibilitychange', 'pageshow', 'pagehide', 'resume', 'freeze', 'online'].forEach((ev) => { try { (ev === 'visibilitychange' ? document : window).addEventListener(ev, () => { lastVis = Date.now(); }, true); } catch (e) { } });
    window.xsjWaitVisible = function () {
        return new Promise((res) => {
            if (!document.hidden) { res(); return; }
            const done = () => { document.removeEventListener('visibilitychange', f); clearTimeout(tm); res(); };
            const f = () => { if (!document.hidden) done(); }, tm = setTimeout(done, 90000);
            document.addEventListener('visibilitychange', f);
        });
    };
    window.xsjNetRetryable = function (e, t0) {
        if (!e || e.name === 'AbortError') return false;
        const m = String(e.message || e);
        if (!/没能连上接口|没有响应|Failed to fetch|Load failed|NetworkError|network error|network connection|terminated|aborted|reset/i.test(m)) return false;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
        return document.hidden || lastVis >= (t0 || Date.now() - 120000) - 4000;
    };
    function cleanResp(r, init) {
        try {
            if (!r || !r.ok || !/json/i.test(r.headers.get('content-type') || '')) return r;
            let body = null; try { body = JSON.parse(init && init.body); } catch (e) { return r; }
            if (!body || !body.messages || body.stream) return r;
            return r.clone().text().then((txt) => {
                if (!/<\/?(?:think|thinking|thought|reasoning)\b/i.test(txt)) return r;
                const j = JSON.parse(txt), m = j && j.choices && j.choices[0] && j.choices[0].message;
                if (!m || typeof m.content !== 'string') return r;
                try { const inner = []; m.content.replace(/<(think|thinking|thought|reasoning)>([\s\S]*?)<\/\1>/gi, (a, b, c) => { if (c.trim()) inner.push(c.trim()); return a; }); if (inner.length && !m.reasoning_content) m.reasoning_content = inner.join('\n\n'); } catch (e) { }   // v139：思考过程留给「显示思考过程」
                m.content = stripThink(m.content);
                return new Response(JSON.stringify(j), { status: r.status, statusText: r.statusText, headers: { 'Content-Type': 'application/json' } });
            }).catch(() => r);
        } catch (e) { return r; }
    }
    const _af = window.apiFetch;
    if (typeof _af === 'function' && !_af._v36) {
        const w = async function (url, init) {
            const t0 = Date.now();
            for (let k = 0; ; k++) {
                try { return await cleanResp(await _af.call(this, url, init), init); }
                catch (e) {
                    if (k >= 2 || (init && init.signal && init.signal.aborted) || !window.xsjNetRetryable(e, t0)) throw e;
                    await window.xsjWaitVisible(); await sleep(900 * (k + 1));
                }
            }
        };
        w._v36 = 1; window.apiFetch = w;
    }

    /* ================= ③ API 调用记录 ================= */
    const LK = 'apiLog', MAXLOG = 300;
    let LOG = []; try { LOG = JSON.parse(sget(LK, '[]')) || []; } catch (e) { LOG = []; }
    LOG.forEach((x) => { if (x.st === 'pending' && Date.now() - x.ts > 180000) { x.st = 'lost'; x.err = x.err || '没有收到结果（页面被关掉 / 切到后台被冻结）'; } });
    let saveT = null;
    const saveLog = () => { clearTimeout(saveT); saveT = setTimeout(() => { sset(LK, JSON.stringify(LOG.slice(-MAXLOG))); }, 800); };
    const APPS = { chatRoomApp: '聊天', forumApp: '广场', shoppingApp: '淘宝', takeoutApp: '外卖', mapApp: '地图', matchApp: '匹配', albumApp: '相册', fanficApp: '同人', callApp: '通话' };
    function where() { try { const e = document.querySelector('.app-screen:not(.hidden)'); return e ? (APPS[e.id] || e.id.replace(/App$/, '')) : ''; } catch (e) { return ''; } }
    function kindOf(url, body) {
        if (/\/images?\//i.test(url)) return '生图';
        if (/t2a|\/audio\/|speech|tts/i.test(url)) return '语音';
        if (/chat\/completions|\/messages/i.test(url)) {
            const msgs = (body && body.messages) || [];
            if (msgs.some((m) => Array.isArray(m.content) && m.content.some((c) => c && c.type === 'image_url'))) return '识图';
            return body && body.stream ? '聊天' : '文字生成';
        }
        return '其他';
    }
    const _fetch = window.fetch ? window.fetch.bind(window) : null;
    if (_fetch && !window.fetch._v36) {
        const f = async function (input, init) {
            let url = '', method = 'GET';
            try { url = typeof input === 'string' ? input : (input && input.url) || String(input); method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase(); } catch (e) { }
            let ext = false; try { ext = new URL(url, location.href).origin !== location.origin; } catch (e) { }
            if (method !== 'POST' || !ext) return _fetch(input, init);
            let body = null; try { body = init && typeof init.body === 'string' ? JSON.parse(init.body) : null; } catch (e) { }
            const msgs = (body && body.messages) || [], lastU = msgs.slice().reverse().find((m) => m.role === 'user');
            let u; try { u = new URL(url); } catch (e) { u = { host: '', pathname: url }; }
            const en = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ts: Date.now(), kind: kindOf(url, body), host: u.host, path: u.pathname, model: (body && body.model) || '', from: where(), st: 'pending', n: msgs.length, stream: !!(body && body.stream), req: lastU ? String(Array.isArray(lastU.content) ? (lastU.content.find((c) => c.type === 'text') || {}).text || '[图片]' : lastU.content).replace(/\s+/g, ' ').slice(0, 160) : (body && body.prompt ? String(body.prompt).slice(0, 160) : (body && body.input ? String(body.input).slice(0, 160) : '')) };
            LOG.push(en); if (LOG.length > MAXLOG) LOG.splice(0, LOG.length - MAXLOG); saveLog(); try { paintLog(); } catch (e) { }
            const t0 = Date.now();
            try {
                const r = await _fetch(input, init);
                en.ms = Date.now() - t0; en.status = r.status; en.st = r.ok ? 'ok' : 'fail';
                if (!r.ok) { try { en.err = (await r.clone().text()).replace(/\s+/g, ' ').slice(0, 400); } catch (e) { } }
                else if (!en.stream && /json/i.test(r.headers.get('content-type') || '')) { try { const j = await r.clone().json(); const m = j && j.choices && j.choices[0] && j.choices[0].message; en.res = m ? String(typeof m.content === 'string' ? m.content : JSON.stringify(m.content)).replace(/\s+/g, ' ').slice(0, 200) : JSON.stringify(j).slice(0, 120); if (m && typeof m.content === 'string' && /<\/?think/i.test(m.content)) en.note = '返回里带了 <think> 推理文字，已自动去掉'; if (m && (m.content === '' || m.content == null)) { en.st = 'fail'; en.err = '返回成功但内容是空的（可能被审核拦截 / 模型出错）'; } } catch (e) { } }
                saveLog(); try { paintLog(); } catch (e) { }
                return r;
            } catch (e) {
                en.ms = Date.now() - t0; en.st = (e && e.name === 'AbortError') ? 'abort' : 'fail'; en.err = String((e && e.message) || e).slice(0, 300) + (document.hidden ? '（当时页面在后台）' : '');
                saveLog(); try { paintLog(); } catch (e2) { } throw e;
            }
        };
        f._v36 = 1; window.fetch = f;
    }

    // ---- 记录页 ----
    let filt = 'all';
    const STN = { ok: '成功', fail: '失败', pending: '进行中', abort: '已取消', lost: '没结果' };
    function paintLog() {
        const ov = $('xlOv'); if (!ov) return;
        const box = ov.querySelector('.xl-list'), arr = LOG.slice().reverse().filter((x) => filt === 'all' || (filt === 'bad' ? (x.st === 'fail' || x.st === 'lost') : x.kind === filt));
        const open = new Set(Array.from(box.querySelectorAll('.xl-it.open')).map((e) => e.dataset.id));
        const fmt = (ts) => { const d = new Date(ts), p = (n) => String(n).padStart(2, '0'); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()); };
        box.innerHTML = arr.length ? arr.slice(0, 120).map((x) => '<div class="xl-it ' + x.st + (open.has(x.id) ? ' open' : '') + '" data-id="' + x.id + '"><div class="xl-r1"><b>' + esc(x.kind) + '</b><span class="xl-b ' + x.st + '">' + (x.status ? x.status + ' ' : '') + STN[x.st] + '</span><i>' + (x.ms != null ? (x.ms / 1000).toFixed(1) + 's' : '') + '</i></div><div class="xl-r2">' + fmt(x.ts) + (x.from ? ' · ' + esc(x.from) : '') + (x.model ? ' · ' + esc(x.model) : '') + '</div>'
            + (x.st === 'fail' || x.st === 'lost' ? '<div class="xl-er">' + esc((x.err || '').slice(0, 90)) + '</div>' : '')
            + '<div class="xl-dt"><p><em>地址</em>' + esc(x.host + x.path) + (x.stream ? '（流式）' : '') + '</p>' + (x.req ? '<p><em>请求</em>' + esc(x.req) + '（共 ' + x.n + ' 条消息）</p>' : '') + (x.res ? '<p><em>返回</em>' + esc(x.res) + '</p>' : '') + (x.err ? '<p><em>报错</em>' + esc(x.err) + '</p>' : '') + (x.note ? '<p><em>备注</em>' + esc(x.note) + '</p>' : '') + '</div></div>').join('') : '<div class="xl-empty">还没有记录（只记录之后发出的请求；Key 不会被记录）</div>';
        const bad = LOG.filter((x) => x.st === 'fail' || x.st === 'lost').length; const cnt = ov.querySelector('.xl-cnt'); if (cnt) cnt.textContent = '共 ' + LOG.length + ' 条，失败 ' + bad + ' 条';
    }
    function openLog() {
        if ($('xlOv')) return;
        const ov = document.createElement('div'); ov.id = 'xlOv'; ov.className = 'xl-ov';
        ov.innerHTML = '<div class="xl-sheet"><div class="xl-hd"><b>API 调用记录</b><button type="button" id="xlX">✕</button></div><div class="xl-cnt"></div>'
            + '<div class="xl-fl">' + [['all', '全部'], ['bad', '只看失败'], ['聊天', '聊天'], ['文字生成', '文字生成'], ['识图', '识图'], ['生图', '生图'], ['语音', '语音']].map((a) => '<button type="button" data-f="' + a[0] + '" class="' + (a[0] === filt ? 'on' : '') + '">' + a[1] + '</button>').join('') + '</div>'
            + '<div class="xl-list"></div><div class="xl-ft"><button type="button" class="ghost" id="xlCopy">复制失败记录</button><button type="button" class="ghost" id="xlClr">清空</button></div></div>';
        ($('xsjPhone') || document.querySelector('.phone') || document.body).appendChild(ov);
        ov.querySelector('#xlX').onclick = () => ov.remove(); ov.addEventListener('click', (e) => { if (e.target === ov) ov.remove(); });
        ov.querySelectorAll('.xl-fl button').forEach((b) => b.onclick = () => { filt = b.dataset.f; ov.querySelectorAll('.xl-fl button').forEach((x) => x.classList.toggle('on', x === b)); paintLog(); });
        ov.querySelector('.xl-list').addEventListener('click', (e) => { const it = e.target.closest('.xl-it'); if (it) it.classList.toggle('open'); });
        ov.querySelector('#xlClr').onclick = async () => { if (await uiConfirm('清空所有 API 调用记录吗？')) { LOG = []; saveLog(); paintLog(); } };
        ov.querySelector('#xlCopy').onclick = () => { const t = LOG.filter((x) => x.st === 'fail' || x.st === 'lost').slice(-30).map((x) => new Date(x.ts).toLocaleString() + ' ' + x.kind + ' ' + (x.status || '') + ' ' + x.host + x.path + ' ' + x.model + (x.from ? ' @' + x.from : '') + ' → ' + (x.err || '')).join('\n') || '没有失败记录'; try { copyText(t); uiAlert('已复制，可以直接发给开发者'); } catch (e) { } };
        paintLog();
    }
    window.openApiLog = openLog;
    function buildLogBtn() {
        const t = $('testApiBtn'); if (!t || $('apiLogBtn')) return;
        const b = document.createElement('button'); b.type = 'button'; b.id = 'apiLogBtn'; b.className = 'btn-secondary'; b.style.marginTop = '6px'; b.textContent = 'API 调用记录（聊天 / 生图 / 语音 的成功与报错）'; b.onclick = openLog;
        t.insertAdjacentElement('afterend', b);
    }

    /* ================= ④ 淘宝：订单记录 + 不再卡住 ================= */
    const OK = 'shopOrders';
    const orders = () => { try { return JSON.parse(sget(OK, '[]')) || []; } catch (e) { return []; } };
    const saveOrders = (a) => sset(OK, JSON.stringify(a.slice(0, 120)));
    function addOrder(o) { const a = orders(); o.id = 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4); o.ts = Date.now(); a.unshift(o); saveOrders(a); return o.id; }
    function setOrder(id, patch) { const a = orders(), o = a.find((x) => x.id === id); if (o) { Object.assign(o, patch); saveOrders(a); } }
    const nameOfChar = () => { try { const c = getChar(getActiveCharId()); return c ? c.name : 'TA'; } catch (e) { return 'TA'; } };
    const ago = (ts) => { try { return agoText(ts); } catch (e) { return new Date(ts).toLocaleString(); } };

    function doneView(kind, name, price, oid) {
        const gift = kind === 'gift', who = esc(nameOfChar());
        return '<div class="product-detail-desc" style="text-align:center;padding-top:50px;"><div style="font-size:30px;">' + (gift ? LI('gift') : '(＾▽＾)') + '</div><p style="font-weight:600;margin:14px 0 4px;">' + (gift ? '礼物下单成功！' : '下单成功！') + '</p>'
            + '<p style="font-size:13px;margin:0 0 4px;">' + esc(name) + ' · ¥' + esc(price) + '</p><p style="color:var(--text-sub);font-size:12px;margin:0 0 12px;">' + (gift ? '送给 ' + who + '　' : '') + '已记入「我的订单」</p>'
            + '<div id="sxReply" style="min-height:44px;font-size:14px;line-height:1.7;padding:0 18px"><span style="color:var(--text-sub);font-size:12px">' + who + (gift ? ' 正在拆礼物…' : ' 正在回应…') + '</span></div>'
            + '<button class="product-detail-btn" style="margin-top:16px;" onclick="backToShopping()">继续逛逛</button><button class="product-detail-btn" style="margin-top:8px;background:transparent;color:var(--theme-color);border:1px solid var(--theme-color)" onclick="openShopOrders()">查看我的订单</button></div>';
    }
    async function buy(kind, name, price) {
        const gift = kind === 'gift', detail = $('productDetail');
        const oid = addOrder({ kind: kind, name: name, price: price, cname: nameOfChar(), cid: (typeof getActiveCharId === 'function' && getActiveCharId()) || '' });
        try { if (gift) userEvent('gift', '【我（用户）→你】我给你买了礼物「' + name + '」¥' + price + '。买礼物的人是我，收到礼物的人是你。', { mood: 10, react: false }); else userEvent('shop', '【我（用户）→我自己】我给自己买了「' + name + '」¥' + price + '，是我自己用的，不是给你的。', { mood: 1 }); } catch (e) { }
        detail.innerHTML = doneView(kind, name, price, oid);
        const put = (html) => { const r = $('sxReply'); if (r && r.isConnected) r.innerHTML = html; };
        if (typeof API_KEY !== 'undefined' && !API_KEY) { put('<span style="color:var(--text-sub);font-size:12px">（还没填 API Key，TA 暂时没法回应）</span>'); return; }
        try {
            const p = gift ? '【方向：我（用户）买礼物送给你，你是收礼物的人】我给你买了一份礼物：' + name + '，花了' + price + '元。请你以角色身份，完全按你自己的性格和习惯，自然地表达收到礼物的反应（不要套用常见的嘴硬/害羞模板，每次说法都不一样）。直接输出即可。'
                : '【方向：我（用户）给我自己买的，不是给你的】我买了' + name + '，花了' + price + '元，请你以角色身份，按你自己的性格给个自然的反馈。直接输出即可。';
            const reply = String(window.stripThink(await askAI(p, true))).trim();
            setOrder(oid, { reply: reply.slice(0, 300) });
            put('<p style="color:var(--text-sub);font-size:12px;margin:0 0 6px">' + esc(nameOfChar()) + '</p><p style="margin:0">' + esc(reply).replace(/\n/g, '<br>') + '</p>');
        } catch (e) { put('<span style="color:var(--text-sub);font-size:12px">订单已经成功了，只是 ' + esc(nameOfChar()) + ' 这次没回上话（' + esc(e && e.message || '') + '）</span>'); }
    }
    window.buyGift = function (name, price) { return buy('gift', name, price); };
    window.buyProduct = function (name, price) { return buy('self', name, price); };

    function renderOrders() {
        const box = $('ordersList'); if (!box) return;
        const a = orders();
        box.innerHTML = a.length ? a.map((o) => '<div class="mine-card"><div class="mi">' + (o.kind === 'gift' ? LI('gift') : LI('bag')) + '</div><div style="min-width:0"><b>' + (o.kind === 'gift' ? '我送给 ' + esc(o.cname || 'TA') + '：' : '我给自己买了：') + '</b><p>' + esc(o.name) + ' · ¥' + esc(o.price) + '</p>' + (o.reply ? '<p style="color:var(--text-sub)">' + esc(o.cname || 'TA') + '：' + esc(o.reply) + '</p>' : '') + '<small>' + ago(o.ts) + '</small></div><button type="button" class="mine-del" data-oid="' + esc(o.id) + '">删除</button></div>').join('') + '<div style="padding:2px 12px 14px"><button class="sx-btn ghost" id="ordClear" style="width:100%;color:#e5484d">清空全部订单</button></div>' : '<div class="sx-empty">还没有订单。在「给TA挑礼物」里买下的礼物会记在这里。</div>';
        const forget = (list) => { try { const cid = (typeof getActiveCharId === 'function' && getActiveCharId()) || ''; const cs = getChars(), c = cs.find((x) => x.id === cid); if (!c) return; c.activity = (c.activity || []).filter((x) => !((x.type === 'gift' || x.type === 'shop') && (!list || list.some((o) => String(x.text || '').indexOf('「' + o.name + '」') >= 0)))); saveChars(cs); } catch (e) { } };
        box.querySelectorAll('.mine-del').forEach((b) => { b.onclick = async () => { if (!(await uiConfirm('删除这条订单？TA 也会忘掉这件事。', { ok: '删除' }))) return; const o = orders().find((x) => x.id === b.dataset.oid); saveOrders(orders().filter((x) => x.id !== b.dataset.oid)); if (o) forget([o]); renderOrders(); }; });
        const oc = $('ordClear'); if (oc) oc.onclick = async () => { if (!(await uiConfirm('清空全部订单？TA 也会忘掉这些购买和送礼。', { ok: '清空' }))) return; saveOrders([]); forget(null); renderOrders(); };
    }
    window.openShopOrders = function () { const t = document.querySelector('.taobao-tab[data-t="orders"]'); if (t) window.switchTaobaoTab(t, 'orders'); };
    function wireShop() {
        const tabs = document.querySelector('.taobao-tabs'); if (!tabs || tabs.querySelector('[data-t="orders"]')) return;
        const t = document.createElement('div'); t.className = 'taobao-tab'; t.dataset.t = 'orders'; t.textContent = '我的订单'; t.onclick = () => window.switchTaobaoTab(t, 'orders'); tabs.appendChild(t);
        const ml = document.createElement('div'); ml.id = 'ordersList'; ml.className = 'hidden'; ml.style.padding = '4px 0'; $('productList').parentNode.insertBefore(ml, $('productDetail'));
        const orig = window.switchTaobaoTab;
        window.switchTaobaoTab = function (el, type) {
            const ol = $('ordersList'); if (ol) ol.classList.add('hidden');
            if (type === 'orders') {
                document.querySelectorAll('.taobao-tab').forEach((x) => x.classList.remove('active')); el.classList.add('active');
                ['productDetail', 'productList', 'giftList', 'mineList'].forEach((id) => { const e = $(id); if (e) e.classList.add('hidden'); });
                ol.classList.remove('hidden'); renderOrders(); return;
            }
            return orig(el, type);
        };
        const ob = window.backToShopping; window.backToShopping = function () { const ol = $('ordersList'); if (ol) ol.classList.add('hidden'); return ob(); };
    }

    /* ================= 样式 ================= */
    const st = document.createElement('style');
    st.textContent = [
        '.card-recv{opacity:.92}.card-recv .mc-t2{opacity:.95}',
        '.xl-ov{position:absolute;inset:0;z-index:980;background:rgba(0,0,0,.4);display:flex;align-items:flex-end}',
        '.xl-sheet{width:100%;height:86%;display:flex;flex-direction:column;box-sizing:border-box;background:var(--card-bg,#fff);color:var(--text-main,#333);border-radius:22px 22px 0 0;padding:14px 14px calc(14px + env(safe-area-inset-bottom,0px))}',
        '.xl-hd{display:flex;align-items:center;justify-content:space-between;font-size:16px;padding:2px 4px 6px}.xl-hd button{border:none;background:none;font-size:18px;color:inherit;opacity:.6;padding:2px 6px}',
        '.xl-cnt{font-size:12px;opacity:.6;padding:0 4px 8px}',
        '.xl-fl{display:flex;gap:6px;overflow-x:auto;padding:0 2px 8px;-webkit-overflow-scrolling:touch}.xl-fl button{flex:none;border:1px solid var(--border-color,#ddd);background:none;color:inherit;border-radius:999px;padding:5px 11px;font-size:12px}.xl-fl button.on{background:var(--theme-color,#e8a0b8);border-color:transparent;color:var(--send-fg,#fff)}',
        '.xl-list{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch}',
        '.xl-it{padding:9px 6px;border-bottom:.5px solid var(--border-color,rgba(128,128,128,.2));font-size:13px}',
        '.xl-r1{display:flex;align-items:center;gap:8px}.xl-r1 i{margin-left:auto;font-style:normal;opacity:.55;font-size:12px}',
        '.xl-b{font-size:11px;padding:1px 7px;border-radius:999px;background:rgba(128,128,128,.15)}.xl-b.ok{background:rgba(60,170,100,.18);color:#2e9a5b}.xl-b.fail,.xl-b.lost{background:rgba(230,70,70,.16);color:#d64545}.xl-b.pending{background:rgba(230,160,40,.18);color:#c98a10}',
        '.xl-r2{font-size:11px;opacity:.55;margin-top:2px;word-break:break-all}.xl-er{font-size:12px;color:#d64545;margin-top:3px;word-break:break-all}',
        '.xl-dt{display:none;margin-top:6px;font-size:12px;line-height:1.6;word-break:break-all}.xl-it.open .xl-dt{display:block}.xl-dt p{margin:2px 0}.xl-dt em{font-style:normal;opacity:.5;margin-right:6px}',
        '.xl-empty{text-align:center;opacity:.55;font-size:13px;padding:36px 0}',
        '.xl-ft{display:flex;gap:10px;padding-top:10px}.xl-ft button{flex:1;padding:10px;border:none;border-radius:14px;font-size:14px;background:rgba(128,128,128,.14);color:inherit}'
    ].join('');
    document.head.appendChild(st);

    const boot = () => {
        buildLogBtn(); wireShop();
        const sa = $('settingsApp'); if (sa) new MutationObserver(buildLogBtn).observe(sa, { attributes: true, attributeFilter: ['class'] });
    };
    boot();
})();
