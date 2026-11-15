/* v40.js —— TA 可以主动给你发转账 / 红包
 *  · 提示词里告诉 TA 可以单独一行写 [转账:金额|说明] 或 [红包:金额|祝福语]；金额让模型按角色的身份、经济状况、性格、和你的亲密程度、事情轻重自己定，不写死
 *  · 聊天回复解析时把标记变成「转账 / 红包」卡片（角色这一侧），金额做了范围保护（防止模型乱写）
 *  · 点卡片可以选「收款 / 领取」或「退还 / 退回」，选完卡片变灰并出现你这边的回执卡片，TA 再按性格回应
 *  · 频率控制：距上一次太近、或上一次你还没处理，这一轮就不会告诉 TA 可以发（设置页可选 少 / 适度 / 多）
 *  · 设置页有总开关（默认开）；群聊里不生效
 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const sget = (k, d) => { try { const v = store.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
    const sset = (k, v) => { try { store.setItem(k, v); } catch (e) { } };
    const enabled = () => sget('xnCharMoney', '1') !== '0';
    // 出手档位：auto 按人设（提示词已校准过量级）/ big 大方 / rich 阔绰。以前提示词里的例子（23.5、68、147.2）和「学生党几十块」把模型锚得太小，所以 TA 总是发几十块。
    const scale = () => { const v = sget('xnCharMoneyScale', 'auto'); return v === 'big' || v === 'rich' ? v : 'auto'; };
    const SCALE_TXT = {
        auto: '金额的量级（参考，别总往小里取）：随手的小心意（奶茶、夜宵）50~200；正经的心意（请吃饭、买礼物、哄我、感谢我）200~1000；认真表达、节日生日纪念日、你很在乎我的时候 1000~5200，甚至更多；你经济宽裕、亲密度高时，大方的数目很自然。除非你的设定里明确很穷，否则不要老是发几十块——几十块只适合真的是一杯饮料的小事。',
        big: '你出手大方：随手的小心意也有 100~500，正经的心意 500~2000，认真表达或重要的日子 2000~8000，别发几十块这种小数目。',
        rich: '你出手阔绰、不在意钱：日常的心意 1000~5000，重要的日子 5000~20000 甚至更高，520、1314、5200、13140 这类有寓意的大数也常用；绝不发几十块这种小数目。'
    };
    const freq = () => { const v = sget('xnCharMoneyFreq', 'mid'); return v === 'low' || v === 'high' ? v : 'mid'; };
    const COOLDOWN = { low: 20 * 3600e3, mid: 5 * 3600e3, high: 45 * 60e3 };
    const MAX_TF = 200000, MAX_RED = 50000;

    // ---------- 标记解析 ----------
    // [转账:68|请你喝奶茶]  [红包:8.8|今天辛苦啦]（全角括号、全角数字、带 ¥ / 元 都认）
    const TAG_SRC = '[\\[［【]\\s*(转账|红包)\\s*[:：]\\s*[¥￥]?\\s*([0-9０-９][0-9０-９.．,，]*)\\s*元?\\s*(?:[|｜:：,，]\\s*([^\\]］】\\n]*?))?\\s*[\\]］】]';
    const num = (s) => {
        const t = String(s).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[．]/g, '.').replace(/[,，]/g, '');
        const v = parseFloat(t); return isFinite(v) ? v : NaN;
    };
    const cleanNote = (n) => String(n || '').replace(/[\r\n]+/g, ' ').replace(/[\[\]［］【】]/g, '').trim().slice(0, 30);
    // 模型常常照着聊天记录的写法回「[转账]¥468.00 说明：xxx」「[红包]祝福 ¥8.00」，这里统一改写成标准标记，免得被当成普通文字显示
    const NUM = '([0-9０-９][0-9０-９.．,，]*)';
    function normalize(x) {
        return String(x == null ? '' : x)
            .replace(new RegExp('[\\[［【]\\s*转账\\s*[\\]］】]\\s*[¥￥]?\\s*' + NUM + '\\s*元?(?:[ \\t]*(?:说明|备注)?[:：][ \\t]*([^\\n]*))?', 'g'),
                (m, a, n) => '[转账:' + a + (n && n.trim() ? '|' + n.trim() : '') + ']')
            .replace(new RegExp('[\\[［【]\\s*红包\\s*[\\]］】][ \\t]*([^\\n¥￥]*?)[ \\t]*[¥￥]\\s*' + NUM + '\\s*元?', 'g'),
                (m, n, a) => '[红包:' + a + (n && n.trim() ? '|' + n.trim() : '') + ']');
    }
    const has = (x) => new RegExp(TAG_SRC).test(normalize(x));

    // 让标记单独成行（统一成半角括号，免得被「去掉动作描写」那一步当成旁白删掉）；金额无效的丢掉；一次回复最多留一个
    function claimTag(x) {   // 我刚开口要过钱，TA 在文字里说「转你 520 元了」却忘了写标记：照它说的金额补一张卡片
        try {
            if (!enabled() || typeof currentChatCharId === 'undefined' || !currentChatCharId || (typeof currentGroupId !== 'undefined' && currentGroupId)) return '';
            const q = askOf(currentChatCharId); if (!q) return '';
            const s = String(x || '').replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
            if (/(没|不|未|别)[^。！!\n]{0,4}转|转[^。！!\n]{0,3}(不了|不出去|失败)|(要|想|能|可以|让我|等我|等下|待会|一会)[^。！!\n]{0,3}转/.test(s)) return '';
            const m = /转(?:给你|了你|你|账给你)?(?:了)?\s*[¥￥]?\s*(\d+(?:\.\d+)?)\s*(?:元|块钱|块)/.exec(s) || /转(?:了|给你|账)?\s*[¥￥]\s*(\d+(?:\.\d+)?)/.exec(s) || /(?:给你|发你)(?:转|发)?(?:了)?\s*[¥￥]\s*(\d+(?:\.\d+)?)/.exec(s);
            if (!m) return '';
            const v = parseFloat(m[1]); if (!(v > 0)) return '';
            return '\n[' + (q.red ? '红包' : '转账') + ':' + v + ']\n';
        } catch (e) { return ''; }
    }
    function isolate(x) {
        let kept = 0;
        const nx = normalize(x), extra = new RegExp(TAG_SRC).test(nx) ? '' : claimTag(nx);
        return (nx + extra).replace(new RegExp(TAG_SRC, 'g'), function (m, k, a, n) {
            const v = num(a);
            if (!(v > 0) || kept >= 1) return '';
            kept++;
            return '\n[' + k + ':' + a + (n ? '|' + n : '') + ']\n';
        });
    }

    // 一整行就是一个标记 → 返回要存进聊天记录的内容
    function parse(seg) {
        const m = new RegExp('^\\s*' + TAG_SRC + '\\s*$').exec(String(seg == null ? '' : seg));
        if (!m) return null;
        const red = m[1] === '红包';
        let amt = num(m[2]); if (!(amt > 0)) return null;
        amt = Math.round(Math.min(amt, red ? MAX_RED : MAX_TF) * 100) / 100; if (amt < 0.01) return null;
        const note = cleanNote(m[3]) || (red ? '恭喜发财，大吉大利' : '');
        return {
            kind: red ? 'red' : 'tf', amt: amt, note: note,
            content: red ? '[红包]' + note + ' ¥' + amt.toFixed(2) : '[转账]¥' + amt.toFixed(2) + (note ? ' 说明：' + note : '')
        };
    }

    const isMoneyMsg = (m) => m && m.role === 'assistant' && /^\[(?:转账|红包)\]/.test(String(m.content || ''));
    function infoOf(m) {
        const c = String(m.content || ''), red = /^\[红包\]/.test(c); let r;
        if (red) { r = /^\[红包\]([\s\S]*) ¥([\d.]+)$/.exec(c); return r ? { red: true, note: r[1], amt: parseFloat(r[2]) } : null; }
        r = /^\[转账\]¥([\d.]+)(?: 说明：([\s\S]*))?$/.exec(c); return r ? { red: false, note: r[2] || '', amt: parseFloat(r[1]) } : null;
    }
    function recentMoney(charId, n) {
        const h = (typeof getHistory === 'function' ? getHistory(charId) : []) || [], out = [];
        for (let i = h.length - 1; i >= 0 && out.length < n; i--) if (isMoneyMsg(h[i])) out.push(h[i]);
        return out;
    }

    // ---------- 我在向 TA 要钱 / 让 TA 转账 ----------
    // 以前：只有「冷却期外」才会告诉 TA 转账的写法。我让 TA 转账时如果正好在冷却期，TA 不知道要写标记，
    // 就只在文字里说「转你了」——卡片没有出来，钱就没有真的转出去。现在我开口要钱的这一轮，一定会告诉 TA 写法。
    const ASK = /(转账|转我|转给我|给我转|转点|打钱|打我|红包|发我.{0,4}(钱|元|块)|给我.{0,4}(钱|元|块)|零花钱|生活费|[vV]我|要钱|借我.{0,4}(钱|块)|想要.{0,3}(红包|转账)|请我.{0,3}(吃|喝)|买单)/;
    function amtIn(s) {
        s = String(s || '').replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
        let m = /[¥￥]\s*(\d+(?:\.\d+)?)/.exec(s) || /(\d+(?:\.\d+)?)\s*(?:元|块钱|块)/.exec(s);
        if (m) return parseFloat(m[1]);
        m = /(\d+(?:\.\d+)?)\s*(?:w|W|万)/.exec(s); if (m) return parseFloat(m[1]) * 10000;
        m = /(?:转我|转给我|给我转|[vV]我|发我|打我|给我|发红包)\s*(\d+(?:\.\d+)?)/.exec(s); if (m) return parseFloat(m[1]);   // 「转我500」没写单位也认
        return 0;
    }
    function askOf(charId) {
        try {
            const h = (typeof getHistory === 'function' ? getHistory(charId) : []) || [];
            for (let i = h.length - 1; i >= 0; i--) {
                const m = h[i]; if (!m || m.role !== 'user' || m.rej || m.urecv) continue;
                const s = String(m.content || '');
                if (!m.ts || Date.now() - m.ts > 10 * 60e3 || !ASK.test(s)) return null;
                return { amt: amtIn(s), red: /红包/.test(s) && !/转账|转我|转给我|给我转/.test(s) };
            }
        } catch (e) { }
        return null;
    }
    function askRule(charId, q) {
        const recent = recentMoney(charId, 2), last = recent[0];
        const kind = q.red ? '红包' : '转账', tag = q.red ? '[红包:金额|祝福语]' : '[转账:金额|一句说明]';
        let t = '\n\n【我在向你要钱 / 让你转账】我刚才的话是在请你' + (q.red ? '发红包' : '转账') + '。按你的性格和你们现在的关系，有两种自然的做法：\n' +
            '① 愿意给：在回复里单独占一行写 ' + tag + '（这是唯一允许出现的方括号标记，不算旁白），有这一行，钱才真的到我手上；再配一两句你自己的话，文字里提到的金额和这一行保持一致。\n' +
            '② 不想给、或想先逗逗我：用你自己的口吻直接说出来（撒娇、讨价还价、拒绝、让我先说理由都行），这时只用文字，把「转你了」留到你真的写了标记的那一刻。\n';
        if (q.amt > 0) t += '我提到的金额是 ' + q.amt + ' 元：你愿意给的话，就按这个数；觉得不合适，就用话说出你想给多少、为什么。\n';
        else t += '我没说具体金额：按你的身份和经济状况、花钱习惯、你对我的重视程度、这件事的轻重来定，量级和你们的关系相称——你把我放在心上，出手就会有这份心意。' + SCALE_TXT[scale()] + '\n';
        t += '金额用阿拉伯数字，比如 500、88.8（不写「五百」），可以带小数。一次回复最多一个。';
        if (last && !last.cstate) t += '\n你之前发的那笔我还没点开处理，可以顺口提醒我先收一下。';
        return t;
    }

    // ---------- 提示词 ----------
    function rule(charId) {
        try {
            if (!enabled() || !charId) return '';
            if (typeof currentGroupId !== 'undefined' && currentGroupId) return '';
            const q = askOf(charId); if (q) return askRule(charId, q);   // 我开口要钱：不受冷却限制
            const recent = recentMoney(charId, 3), last = recent[0], now = Date.now();
            if (last) {
                const age = now - (last.ts || 0);
                if (!last.cstate && age < 24 * 3600e3) return '';   // 上一笔我还没处理，先别再发
                if (age < COOLDOWN[freq()]) return '';               // 距上一笔太近
            }
            const f = freq();
            const how = f === 'low' ? '你很少这样做，通常只在节日、纪念日、生日，或我明显遇到难处、你特别想表示心意的时候。'
                : f === 'high' ? '你可以比较主动，只要气氛合适、想宠我、哄我、感谢我或想请我吃点什么，就可以发。'
                    : '你偶尔会这样做，挑你觉得合适的时机。';
            let t = '\n\n【主动发转账 / 红包】你可以主动给我发转账或红包。想发的时候，在回复里单独占一行，严格写成下面两种格式之一（这是唯一允许出现的方括号标记，不算旁白）：\n' +
                '[转账:金额|一句说明]\n[红包:金额|祝福语]\n' +
                '金额用阿拉伯数字（比如 500，不写「五百」），可以带小数；说明和祝福语要短，用你自己的口吻。这一行之外，你可以像平时一样再配一两句话。一次回复最多发一个。\n' +
                '什么时候发：由你的性格和当下的情境决定，比如我提到想吃想买什么、生病加班心情不好、节日生日纪念日、你想道歉或哄我、你想请我喝奶茶吃饭。' + how +
                '有合适的理由再发，让每一笔都有来由；我没提的时候，金额和当下的情境、你们的关系相称。\n' +
                '金额怎么定（重点）：按你这个人来——身份、职业和经济状况、花钱习惯、和我现在的亲密程度、这件事本身的轻重。小事小钱，大事大钱，但对在乎的人不要小气。' + SCALE_TXT[scale()] +
                '金额带点生活感，不要总是整数，比如 88、188.8、266、520、888、1314、2000、5200 这样的数，让每次都不一样；节日或你有意表达心意时，再用有寓意的数字。';
            if (recent.length) {
                const parts = recent.map((m) => {
                    const i = infoOf(m); if (!i) return '';
                    return (i.red ? '红包' : '转账') + ' ¥' + i.amt.toFixed(2) + (m.cstate === 'accepted' ? '（我收下了）' : m.cstate === 'refunded' ? '（我退回了）' : '（我还没处理）');
                }).filter(Boolean);
                if (parts.length) t += '\n你之前发过：' + parts.join('、') + '。这次的金额不要和它们一样，量级也要看这次的情境，不要机械重复。';
                if (last && last.cstate === 'refunded') t += '你上一次被我退回了，这次别急着再发，除非情境很特别。';
            }
            t += '\n我可能收下，也可能退回；你会在聊天里看到「（我收下了…）」或「（我没有收…）」，按你的性格自然回应，退回了也不要纠缠、不要生气说教。';
            return t;
        } catch (e) { return ''; }
    }

    // ---------- 卡片：角色发来的转账 / 红包可以点 ----------
    const origCard = window.histCardHtml;
    if (typeof origCard === 'function') {
        window.histCardHtml = function (m) {
            const html = origCard.apply(this, arguments);
            try {
                if (html && isMoneyMsg(m)) {
                    const red = /^\[红包\]/.test(m.content), st = m.cstate || '';
                    const label = st === 'accepted' ? (red ? '已领取' : '已收款') : st === 'refunded' ? (red ? '已退回' : '已退还') : (red ? '待领取，点击处理' : '待收款，点击处理');
                    const cls = 'cm-money ' + (st ? 'cm-done' + (st === 'refunded' ? ' cm-refund' : '') : 'cm-pending');
                    return String(html).replace('class="msg-card ', 'class="msg-card ' + cls + ' ').replace(/<\/div><\/div>$/, '<div class="mc-t2 cm-st">' + label + '</div></div></div>');
                }
            } catch (e) { }
            return html;
        };
    }

    // 流式显示时别把标记原样露出来
    if (window.ChatX && typeof ChatX.live === 'function' && !ChatX.live.__xm) {
        const o = ChatX.live;
        ChatX.live = function (t) { if (/^\s*[\[［【]\s*(?:转账|红包)\s*[:：]/.test(String(t))) return '…'; return o.apply(this, arguments); };
        ChatX.live.__xm = 1;
    }

    let busy = false;
    async function handle(card) {
        if (busy) return;
        if (typeof currentGroupId !== 'undefined' && currentGroupId) return;
        const charId = currentChatCharId, row = card.closest('.message');
        const idx = row && row.dataset.idx !== undefined ? parseInt(row.dataset.idx, 10) : -1;
        const m = (getHistory(charId) || [])[idx];
        if (!isMoneyMsg(m)) return;
        const info = infoOf(m); if (!info) return;
        if (m.cstate) { uiAlert(m.cstate === 'accepted' ? (info.red ? '这个红包已经领取了' : '这笔转账已经收下了') : (info.red ? '这个红包已经退回了' : '这笔转账已经退还了')); return; }
        busy = true;
        let pick = null;
        try {
            pick = await uiChoose('TA ' + (info.red ? '给你发了一个红包' : '给你转了账') + ' ¥' + info.amt.toFixed(2) + (info.note ? '：' + info.note : ''),
                [{ label: info.red ? '领取' : '收款', v: 'ok', primary: true }, { label: info.red ? '退回' : '退还', v: 'no' }, { label: '先放着', v: null }]);
        } finally { busy = false; }
        if (!pick) return;
        const chars = getChars(), c = chars.find((x) => x.id === charId), mm = c && c.chatHistory && c.chatHistory[idx];
        if (!mm || mm.cstate || !isMoneyMsg(mm)) return;
        mm.cstate = pick === 'ok' ? 'accepted' : 'refunded'; saveChars(chars);
        // 原卡片变灰
        try { const tmp = document.createElement('div'); tmp.innerHTML = window.histCardHtml(mm); const nc = tmp.firstElementChild; if (nc && card.isConnected) card.replaceWith(nc); } catch (e) { }
        // 我这一侧的回执卡片
        const t1 = '¥' + info.amt.toFixed(2), ok = pick === 'ok', cls = info.red ? 'card-redpacket' : 'card-transfer';
        const word = ok ? (info.red ? '已领取红包' : '已收款') : (info.red ? '已退回红包' : '已退还');
        pushHistory(charId, { role: 'user', content: '[' + word + ']' + t1, urecv: 1 });
        if (charId === currentChatCharId && !currentGroupId) {
            let html = recvCardHtml(cls, t1, word); if (!ok) html = html.replace('card-recv', 'card-recv card-refund');
            const el = appendCardMessage('user-message', html, true, Date.now(), undefined, false);
            if (el) el.dataset.idx = getHistory(charId).length - 1;
        }
        if (ok) { try { bumpMood(charId, 2); } catch (e) { } }
        const what = info.red ? '红包' : '转账';
        aiRespondTo(ok
            ? '（我收下了你刚发给我的' + what + ' ¥' + info.amt.toFixed(2) + '）请以角色身份按你的性格自然回应，不要重复解释这笔钱，也不要再发一次。'
            : '（我没有收你刚发给我的' + what + ' ¥' + info.amt.toFixed(2) + '，已经退还给你了）请以角色身份按你的性格自然回应，比如关心我为什么不收，或者尊重我的决定；不要强迫、不要说教，也别马上再发。', charId);
    }
    document.addEventListener('click', function (e) {
        const card = e.target && e.target.closest ? e.target.closest('.msg-card.cm-money') : null;
        if (card) handle(card);
    });

    // ---------- 样式 ----------
    const st = document.createElement('style');
    st.textContent = [
        '.msg-card.cm-money{cursor:pointer;flex-wrap:wrap}',
        '.msg-card .cm-st{margin-top:4px;font-size:11px;opacity:.9}',
        '.msg-card.cm-pending .cm-st{font-weight:600}',
        '.msg-card.cm-done{filter:grayscale(.55);opacity:.72;cursor:default}',
        '.msg-card.cm-refund{filter:grayscale(.9);opacity:.6}'
    ].join('\n');
    document.head.appendChild(st);

    // ---------- 设置页 ----------
    function build() {
        if ($('xnCharMoneyToggle')) return;
        const anchor = $('xnRecvToggle') || $('xnTest') || $('keepAliveToggle') || $('notifyToggle'); if (!anchor) return;
        const row = anchor.closest('.cell-item'); if (!row) return;
        const d = document.createElement('div'); d.className = 'cell-item';
        d.innerHTML = '<span>TA 可以主动给我发转账 / 红包（金额按角色人设定）</span><input type="checkbox" id="xnCharMoneyToggle" class="ios-switch">';
        const f = document.createElement('div'); f.className = 'cell-item'; f.id = 'xnCharMoneyFreqRow';
        f.innerHTML = '<span>主动发的频率</span><select id="xnCharMoneyFreq" class="input-text" style="width:auto;margin:0"><option value="low">少（约一天一次）</option><option value="mid">适度（约几小时一次）</option><option value="high">多（气氛合适就发）</option></select>';
        const g = document.createElement('div'); g.className = 'cell-item'; g.id = 'xnCharMoneyScaleRow';
        g.innerHTML = '<span>出手大方程度</span><select id="xnCharMoneyScale" class="input-text" style="width:auto;margin:0"><option value="auto">按人设（偏大方）</option><option value="big">大方（几百~几千）</option><option value="rich">阔绰（几千~上万）</option></select>';
        row.parentNode.insertBefore(d, row.nextSibling); d.parentNode.insertBefore(f, d.nextSibling); f.parentNode.insertBefore(g, f.nextSibling);
        const t = $('xnCharMoneyToggle'), s = $('xnCharMoneyFreq');
        t.checked = enabled(); t.onchange = () => { sset('xnCharMoney', t.checked ? '1' : '0'); f.style.display = t.checked ? '' : 'none'; g.style.display = t.checked ? '' : 'none'; };
        const sc = $('xnCharMoneyScale'); sc.value = scale(); sc.onchange = () => sset('xnCharMoneyScale', sc.value);
        s.value = freq(); s.onchange = () => sset('xnCharMoneyFreq', s.value);
        f.style.display = t.checked ? '' : 'none'; g.style.display = t.checked ? '' : 'none';
    }
    build(); setTimeout(build, 900); setTimeout(build, 1800);
    const sa = $('settingsApp'); if (sa) new MutationObserver(build).observe(sa, { attributes: true, attributeFilter: ['class'] });

    // ---------- 兜底：转账 / 红包若还显示成文字，就重画成卡片 ----------
    // 切后台再回来、回复被打断重来之类的情况下，这一条可能是按普通文字画出来的；记录里其实是对的，重画一次就变回卡片
    function heal() {
        try {
            if (typeof currentChatCharId === 'undefined' || !currentChatCharId) return false;
            if (typeof currentGroupId !== 'undefined' && currentGroupId) return false;
            if (typeof currentAbort !== 'undefined' && currentAbort) return false;   // TA 还在回复，等播完再说
            const box = document.getElementById('chatBox'); if (!box) return false;
            const h = (typeof getHistory === 'function' ? getHistory(currentChatCharId) : []) || []; let bad = false;
            box.querySelectorAll('.message.ai-message[data-idx]').forEach(function (row) {
                const m = h[parseInt(row.dataset.idx, 10)];
                if (m && isMoneyMsg(m) && !row.querySelector('.msg-card')) bad = true;
            });
            if (bad && typeof renderChatMessages === 'function') { renderChatMessages(); return true; }
        } catch (e) { }
        return false;
    }
    const later = function () { setTimeout(heal, 400); setTimeout(heal, 2000); };
    document.addEventListener('visibilitychange', function () { if (!document.hidden) later(); });
    window.addEventListener('pageshow', later); window.addEventListener('focus', later);

    window.XMoney = { rule: rule, isolate: isolate, has: has, parse: parse, enabled: enabled, heal: heal };
})();
