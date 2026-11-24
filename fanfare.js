/* fanfare.js —— 「Fanfare」：韩式 Bubble 风格的明星 x 粉丝 app（v1）
 * 两种身份：fan = TA 当明星、我当粉丝；star = 我当明星、TA 当粉丝（匿名，要猜）
 * 数据：ffCfg 参数｜ffFans 粉丝库｜ffEvs 事件池｜ffS 当前世界（动态、评论、待翻牌）
 * 省钱：状态、事件、翻牌概率都在本地掷骰子，只有「刷新 / 发动态 / 被翻牌」才调一次模型 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const jg = (k, d) => { try { const v = JSON.parse(store.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const DC = { ppd: 2, silent: 25, flip: 12, delay: 30, cmts: 4, fanActive: 50, evRate: 15, subDays: 30, followers: 12000, nick: '小宝' };
    const LB = { ppd: ['每天大约发几条', 1, 8], silent: ['失联日概率 %', 0, 90], flip: ['翻牌概率 %', 0, 100], delay: ['翻牌延迟 分钟', 1, 600], cmts: ['每条动态的评论数', 0, 10], fanActive: ['TA 当粉丝时在线概率 %', 0, 100], evRate: ['每天出事件概率 %', 0, 100], subDays: ['订阅一次的天数', 1, 365], followers: ['粉丝数（展示用）', 0, 99999999] };
    const DF = [{ n: '晚风不睡觉', k: '老粉', s: '入坑五年，爱回忆旧舞台，说话慢热' }, { n: '糖炒栗子', k: '新粉', s: '刚入坑，爱用感叹号，什么都想问' }, { n: '站姐阿柚', k: '站姐', s: '专业拍摄，常报行程，爱说谢谢大家' }, { n: '路过的猫', k: '路人', s: '嘴硬，说只是路过，但每条都在' }, { n: '唯一的信徒', k: '唯粉', s: '只认他一个，对其他粉丝有点排外' }];
    const DE = [{ n: '回归预告', t: '刚宣布回归日期，粉丝在狂欢和焦虑', on: 1 }, { n: '生日应援', t: '生日周，粉丝在刷应援和祝福', on: 1 }, { n: '日程撞车', t: '行程连轴转，大家心疼没休息', on: 1 }, { n: '绯闻传言', t: '网上有传言，粉丝分成两派', on: 1 }, { n: '塌房谣言', t: '有不实的坏消息在扩散，粉丝在澄清', on: 0 }];
    const SC = ['练习', '通告', '休息', '录音'];
    let cfg = Object.assign({}, DC, jg('ffCfg', {})), fans = jg('ffFans', null) || DF.map((x) => Object.assign({}, x)), evs = jg('ffEvs', null) || DE.map((x) => Object.assign({}, x));
    let S = Object.assign({ mode: 'fan', charId: '', subAt: Date.now(), posts: [], flips: 0, pend: [], ev: null, day: '', st: '', hid: '', rev: {} }, jg('ffS', {}));
    let tab = 'feed', busy = false;
    const save = () => { try { store.setItem('ffCfg', JSON.stringify(cfg)); store.setItem('ffFans', JSON.stringify(fans)); store.setItem('ffEvs', JSON.stringify(evs)); store.setItem('ffS', JSON.stringify(S)); } catch (e) { } };
    const star = () => { try { return getChar(S.charId); } catch (e) { return null; } };
    const fill = (t) => String(t == null ? '' : t).replace(/\{nick\}/g, cfg.nick);
    const subLeft = () => Math.ceil((S.subAt + cfg.subDays * 864e5 - Date.now()) / 864e5);
    const card = (c) => { try { return String(buildCharacterCard(c) || '').slice(0, 1200); } catch (e) { return ''; } };
    const fanList = () => fans.map((f) => f.n + '（' + f.k + '：' + f.s + '）').join('\n');
    function roll() {
        const d = new Date().toDateString(); if (S.day === d) return; S.day = d;
        S.st = Math.random() * 100 < cfg.silent ? '失联' : SC[Math.floor(Math.random() * SC.length)];
        const on = evs.filter((e) => e.on); S.ev = on.length && Math.random() * 100 < cfg.evRate ? on[Math.floor(Math.random() * on.length)] : null; save();
    }
    async function ask(sys, usr) { const r = await chatCompletion([{ role: 'system', content: sys }, { role: 'user', content: usr }], 1.0); return parseJSONLoose(r) || {}; }
    const ctx = () => '今日状态：' + S.st + (S.ev ? '；今日事件：' + S.ev.n + '，' + S.ev.t : '；今天没有特别的事');
    const recent = () => S.posts.slice(-4).map((p) => (p.by === 'me' ? '[' + cfg.nick + ']' : '[明星]') + p.text).join('\n') || '（还没有动态）';
    function addCmts(p, arr, extra) { (arr || []).slice(0, 10).forEach((x) => { if (x && x.text) p.cmts.push(Object.assign({ n: String(x.fan || '路人'), t: fill(x.text), ts: Date.now(), ch: x.isChar ? 1 : 0 }, extra || {})); }); }
    async function work(fn) { if (busy) return; busy = true; render(); try { await fn(); } catch (e) { uiAlert('出错了：' + (e && e.message || e)); } busy = false; save(); render(); }

    /* ---- 我当粉丝：刷新明星动态 ---- */
    async function refresh() {
        const c = star(); if (!c) return uiAlert('先选一位角色当明星');
        if (subLeft() <= 0) return uiAlert('订阅已到期，去「设置」续订');
        roll(); if (S.st === '失联') return uiAlert('他今天失联了，明天再看看');
        const last = S.posts.filter((p) => p.by === 'star').pop();
        if (last && Date.now() - last.ts < 864e5 / cfg.ppd * (0.6 + Math.random() * 0.8)) return uiAlert('他还没发新的');
        await work(async () => {
            const sys = '你在模拟类似 Bubble 的明星粉丝平台。明星是「' + c.name + '」。\n' + card(c) + '\n' + ctx() + '\n粉丝库：\n' + fanList() +
                '\n规则：明星在给所有粉丝群发消息，像真人随手发的短句，写 1-2 条，不是每条都和某个粉丝有关，有自己的生活；称呼粉丝用{nick}。再写' + cfg.cmts + '条评论，来自粉丝库，风格各异，粉丝之间可以用@互相回复，不要全是夸。只输出 JSON：{"posts":["..."],"comments":[{"fan":"昵称","text":"..."}]}';
            const j = await ask(sys, '最近的动态：\n' + recent());
            const ps = (j.posts || []).slice(0, 2).map((t) => ({ id: uid(), ts: Date.now(), by: 'star', text: fill(t), cmts: [] }));
            if (!ps.length) throw new Error('这次没有生成内容，再试一次');
            addCmts(ps[ps.length - 1], j.comments); S.posts.push.apply(S.posts, ps);
        });
    }
    async function dueFlips() {
        const c = star(), due = S.pend.filter((x) => x.at <= Date.now()); if (!c || !due.length || busy) return;
        busy = true;
        for (const x of due) {
            try {
                const p = S.posts.find((q) => q.id === x.pid);
                const j = await ask('你是「' + c.name + '」，一位明星。\n' + card(c) + '\n你在 Bubble 上随手回了一条粉丝的评论（翻牌）。口吻像真人随手回，一两句，用{nick}称呼，不要太黏人。只输出 JSON：{"text":"..."}', '你的动态：' + (p ? p.text : '') + '\n粉丝{nick}的评论：' + x.t);
                if (p && j.text) { p.cmts.push({ n: c.name, t: fill(j.text), ts: Date.now(), star: 1 }); S.flips++; }
            } catch (e) { }
            S.pend = S.pend.filter((y) => y !== x);
        }
        busy = false; save(); render();
    }
    async function comment(pid) {
        const t = await uiPrompt('评论', ''); if (!t || !String(t).trim()) return;
        const p = S.posts.find((q) => q.id === pid); if (!p) return;
        p.cmts.push({ n: cfg.nick, t: String(t).trim(), ts: Date.now(), me: 1 });
        if (S.mode === 'fan' && Math.random() * 100 < cfg.flip) S.pend.push({ pid, t: String(t).trim(), at: Date.now() + cfg.delay * 6e4 * (0.5 + Math.random()) });
        save(); render();
    }
    /* ---- 我当明星：发动态，TA 当匿名粉丝 ---- */
    async function post() {
        const c = star(); if (!c) return uiAlert('先选一位角色当粉丝');
        const t = await uiPrompt('发一条动态', ''); if (!t || !String(t).trim()) return;
        const p = { id: uid(), ts: Date.now(), by: 'me', text: String(t).trim(), cmts: [] }; S.posts.push(p); roll(); save();
        await work(async () => {
            if (!S.hid) S.hid = '匿名粉丝' + Math.floor(1000 + Math.random() * 9000);
            const on = Math.random() * 100 < cfg.fanActive;
            const sys = '你在模拟类似 Bubble 的平台。用户（昵称「' + cfg.nick + '」）是明星，正在发动态。\n' + ctx() + '\n粉丝库：\n' + fanList() +
                '\n另有一位匿名粉丝「' + S.hid + '」，真实身份是角色「' + c.name + '」。' + card(c) + '\n他' + (on ? '现在在线，会留一条符合其性格但不暴露身份的评论（口吻像粉丝，不像恋人，标 isChar:true）' : '现在不在线，不要写他的评论') +
                '。再写' + cfg.cmts + '条粉丝库评论，风格各异，可互相回复。只输出 JSON：{"comments":[{"fan":"昵称","text":"...","isChar":false}]}';
            const j = await ask(sys, '明星的动态：' + p.text);
            (j.comments || []).forEach((x) => { if (x && x.isChar) x.fan = S.hid; }); addCmts(p, j.comments);
        });
    }
    /* ---- 画面 ---- */
    const TABS = [['feed', '动态'], ['fans', '粉丝'], ['evs', '事件'], ['set', '设置']];
    function feedHtml() {
        const cs = (typeof mainChars === 'function' ? mainChars() : getChars());
        if (!cs.length) return '<p class="ff-d">还没有角色，先去「微信」里创建一位吧。</p>';
        if (!S.charId || !cs.some((c) => c.id === S.charId)) S.charId = cs[0].id;
        const c = star(), fm = S.mode === 'fan';
        let h = '<div class="ff-card"><div class="ff-chips">' + [['fan', 'TA 当明星'], ['star', '我当明星']].map((m) => '<button data-act="mode" data-v="' + m[0] + '" class="' + (S.mode === m[0] ? 'on' : '') + '">' + m[1] + '</button>').join('') + '</div>' +
            '<div class="ff-chips">' + cs.map((x) => '<button data-act="char" data-v="' + esc(x.id) + '" class="' + (S.charId === x.id ? 'on' : '') + '">' + esc(x.name) + '</button>').join('') + '</div>' +
            '<div class="ff-st">' + esc(c ? c.name : '') + (fm ? ' · 订阅剩 ' + Math.max(0, subLeft()) + ' 天 · 被翻牌 ' + S.flips + ' 次' : ' · 他在匿名当你的粉丝') + (S.st ? ' · 今日 ' + esc(S.st) : '') + (S.ev ? ' · ' + esc(S.ev.n) : '') + '</div>' +
            '<button class="ff-main" data-act="' + (fm ? 'refresh' : 'post') + '"' + (busy ? ' disabled' : '') + '>' + (busy ? '处理中...' : fm ? '刷新动态' : '发一条动态') + '</button></div>';
        const list = S.posts.filter((p) => (p.by === 'star') === fm).slice().reverse();
        if (!list.length) h += '<p class="ff-d">' + (fm ? '还没有动态。点刷新看看他今天发了什么。' : '还没有动态。发一条，看看粉丝怎么说。') + '</p>';
        list.forEach((p) => {
            h += '<div class="ff-post"><div class="ff-bub">' + esc(p.text) + '</div><div class="ff-meta">' + new Date(p.ts).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + '<button data-act="cmt" data-v="' + p.id + '">评论</button>' + (p.by === 'me' && p.cmts.some((x) => x.ch) ? '<button data-act="rev" data-v="' + p.id + '">' + (S.rev[p.id] ? '收起' : '揭晓哪个是 TA') + '</button>' : '') + '<button data-act="delp" data-v="' + p.id + '">删除</button></div>';
            p.cmts.forEach((x) => { h += '<div class="ff-c' + (x.star ? ' star' : '') + (x.me ? ' me' : '') + '"><b>' + esc(x.n) + '</b>' + (x.ch && S.rev[p.id] ? '<i>TA</i>' : '') + '<span>' + esc(x.t) + '</span></div>'; });
            h += '</div>';
        });
        return h;
    }
    function listHtml(arr, kind, line, addLabel) {
        return '<div class="ff-card">' + arr.map((x, i) => '<div class="ff-row"><div>' + line(x) + '</div>' + (kind === 'evs' ? '<button data-act="tg" data-v="' + i + '" class="' + (x.on ? 'on' : '') + '">' + (x.on ? '开' : '关') + '</button>' : '') + '<button data-act="del' + kind + '" data-v="' + i + '">删</button></div>').join('') + '</div><button class="ff-main" data-act="add' + kind + '">' + addLabel + '</button>';
    }
    function setHtml() {
        return '<div class="ff-card"><div class="ff-row"><div>我的昵称（明星称呼我）</div><input data-cfg="nick" value="' + esc(cfg.nick) + '"></div>' + Object.keys(LB).map((k) => '<div class="ff-row"><div>' + LB[k][0] + '</div><input type="number" data-cfg="' + k + '" min="' + LB[k][1] + '" max="' + LB[k][2] + '" value="' + cfg[k] + '"></div>').join('') + '</div>' +
            '<button class="ff-main" data-act="renew">续订（剩 ' + Math.max(0, subLeft()) + ' 天）</button><button class="ff-sub" data-act="reset">清空动态，重新开始</button>';
    }
    function render() {
        const b = $('ffBody'); if (!b) return; $('ffTabs').innerHTML = TABS.map((t) => '<button data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('');
        const top = b.scrollTop;
        b.innerHTML = tab === 'fans' ? listHtml(fans, 'fans', (f) => '<b>' + esc(f.n) + '</b> <em>' + esc(f.k) + '</em><small>' + esc(f.s) + '</small>', '添加粉丝') : tab === 'evs' ? listHtml(evs, 'evs', (e) => '<b>' + esc(e.n) + '</b><small>' + esc(e.t) + '</small>', '添加事件') : tab === 'set' ? setHtml() : feedHtml();
        b.scrollTop = top;
    }
    async function onAct(a, v) {
        if (a === 'mode') { S.mode = v; } else if (a === 'char') { S.charId = v; S.hid = ''; }
        else if (a === 'refresh') return refresh(); else if (a === 'post') return post(); else if (a === 'cmt') return comment(v);
        else if (a === 'rev') { S.rev[v] = !S.rev[v]; }
        else if (a === 'delp') { if (!(await uiConfirm('删除这条动态？'))) return; S.posts = S.posts.filter((p) => p.id !== v); S.pend = S.pend.filter((x) => x.pid !== v); }
        else if (a === 'addfans') { const t = await uiPrompt('昵称|类型|性格口癖，例：小鹿|老粉|爱发长文', ''); if (!t) return; const q = String(t).split('|'); fans.push({ n: (q[0] || '').trim() || '路人', k: (q[1] || '路人').trim(), s: (q[2] || '').trim() }); }
        else if (a === 'delfans') fans.splice(+v, 1);
        else if (a === 'addevs') { const t = await uiPrompt('名称|说明，例：官宣恋情|全场炸锅，粉丝情绪两极', ''); if (!t) return; const q = String(t).split('|'); evs.push({ n: (q[0] || '').trim() || '事件', t: (q[1] || '').trim(), on: 1 }); }
        else if (a === 'delevs') evs.splice(+v, 1); else if (a === 'tg') evs[+v].on = evs[+v].on ? 0 : 1;
        else if (a === 'renew') { S.subAt = Math.max(Date.now(), S.subAt + cfg.subDays * 864e5); }
        else if (a === 'reset') { if (!(await uiConfirm('清空所有动态和评论？粉丝库和参数保留。'))) return; S.posts = []; S.pend = []; S.flips = 0; S.rev = {}; S.hid = ''; }
        save(); render();
    }
    function ensure() {
        if ($('fanfareApp')) return;
        const el = document.createElement('div'); el.id = 'fanfareApp'; el.className = 'app-screen hidden'; el.style.position = 'absolute';
        el.innerHTML = '<div class="app-header"><button id="ffBack">‹ 返回</button><span>Fanfare</span><span style="width:48px"></span></div><div class="ff-tabs" id="ffTabs"></div><div class="scroll-area ff-body" id="ffBody"></div>';
        ($('callScreen') ? $('callScreen').parentElement : document.body).appendChild(el);
        $('ffBack').onclick = () => goHome();
        $('ffTabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; render(); } };
        const body = $('ffBody');
        body.onclick = (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) onAct(b.dataset.act, b.dataset.v); };
        body.onchange = (e) => { const k = e.target.dataset.cfg; if (!k) return; if (k === 'nick') cfg.nick = e.target.value.trim() || DC.nick; else { const n = +e.target.value; cfg[k] = isFinite(n) ? Math.max(LB[k][1], Math.min(LB[k][2], n)) : DC[k]; } save(); render(); };
        new MutationObserver(() => { if (!el.classList.contains('hidden')) { roll(); render(); dueFlips(); } }).observe(el, { attributes: true, attributeFilter: ['class'] });
    }
    try {
        if (allApps.indexOf('fanfare') < 0) allApps.push('fanfare');
        if (!HOME_APPS.some((a) => a.id === 'fanfare')) HOME_APPS.push({ id: 'fanfare', name: 'Fanfare', cls: 'ff-icon', face: '(*ˊᵕˋ*)', go: () => openApp('fanfare') });
        GLYPH.fanfare = '<path d="M4 10v4l9 4V6z"/><path d="M13 9a3 3 0 0 1 0 6M17 7a6 6 0 0 1 0 10"/><path d="M6.5 14.5l1 4.5"/>';
    } catch (e) { }
    ensure();
    window.Fanfare = { open: () => openApp('fanfare') };
})();
