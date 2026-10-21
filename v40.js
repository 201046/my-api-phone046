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
    const freq = () => { const v = sget('xnCharMoneyFreq', 'mid'); return v === 'low' || v === 'high' ? v : 'mid'; };
    const COOLDOWN = { low: 20 * 3600e3, mid: 5 * 3600e3, high: 45 * 60e3 };
    const MAX_TF = 100000, MAX_RED = 5000;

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
    function isolate(x) {
        let kept = 0;
        return normalize(x).replace(new RegExp(TAG_SRC, 'g'), function (m, k, a, n) {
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

    // ---------- 提示词 ----------
    function rule(charId) {
        try {
            if (!enabled() || !charId) return '';
            if (typeof currentGroupId !== 'undefined' && currentGroupId) return '';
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
                '金额只写数字，可以带小数；说明和祝福语要短，用你自己的口吻。这一行之外，你可以像平时一样再配一两句话。一次回复最多发一个。\n' +
                '什么时候发：由你的性格和当下的情境决定，比如我提到想吃想买什么、生病加班心情不好、节日生日纪念日、你想道歉或哄我、你想请我喝奶茶吃饭。' + how +
                '没有合适理由就不要发，不要每次聊天都发，不要为了发而发；我没提的时候也别凭空发大额。\n' +
                '金额怎么定（重点）：完全按你这个人来——你的身份、职业和经济状况（穷学生和大老板差得很远）、花钱习惯（大方、抠门还是务实）、你和我现在的亲密程度、这件事本身的轻重（一杯奶茶、一顿饭、一份礼物、一次认真的道歉）。小事就小钱，大事才大钱，不要超出你负担得起的范围。' +
                '不要总用整数或固定的吉利数（别老是 520、1314、100、200），可以是 23.5、68、147.2、399 这种带生活感的数；只有节日或你有意想表达心意时，才用有寓意的数字。';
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
        row.parentNode.insertBefore(d, row.nextSibling); d.parentNode.insertBefore(f, d.nextSibling);
        const t = $('xnCharMoneyToggle'), s = $('xnCharMoneyFreq');
        t.checked = enabled(); t.onchange = () => { sset('xnCharMoney', t.checked ? '1' : '0'); f.style.display = t.checked ? '' : 'none'; };
        s.value = freq(); s.onchange = () => sset('xnCharMoneyFreq', s.value);
        f.style.display = t.checked ? '' : 'none';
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
