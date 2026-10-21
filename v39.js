/* v39.js —— 转账 / 红包：TA 按性格决定收不收，不再秒收
 *  · 你转账 / 发红包后，TA 过几秒才「看到」，再按角色性格、你们现在的关系、金额、聊天气氛决定：收下 / 退回
 *  · 收下 → 出「已收款 / 已领取红包」卡片；退回 → 出「已退还 / 已退回红包」灰色卡片，TA 再按性格说为什么
 *  · 设置页有开关（默认开）；关掉就回到以前「秒收」；没填 API Key 或判断失败时按「收下」处理
 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const sget = (k, d) => { try { const v = store.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
    const sset = (k, v) => { try { store.setItem(k, v); } catch (e) { } };
    const on = () => sget('xnRecvDecide', '1') !== '0';
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    // 在 TA 这一侧出一张小卡片（退回卡片是灰色的）
    function pushCard(charId, content, cls, t1, t2, refund) {
        pushHistory(charId, { role: 'assistant', content: content, recv: 1 });
        if (charId === currentChatCharId && !currentGroupId && typeof chatRoomOpen === 'function' && chatRoomOpen()) {
            let html = recvCardHtml(cls, t1, t2); if (refund) html = html.replace('card-recv', 'card-recv card-refund');
            const el = appendCardMessage('ai-message', html, false, Date.now(), currentAiAvatarHTML(), true);
            if (el) el.dataset.idx = getHistory(charId).length - 1;
        }
    }

    async function decide(charId, what, amt, note) {
        const fb = { accept: true, delay: 2 + Math.random() * 3, reason: '' };
        if (!API_KEY) return fb;
        try {
            const ask = '（我刚刚' + what + ' ¥' + amt.toFixed(2) + (note ? '，说明是「' + note + '」' : '') + '。）\n现在轮到你决定收不收。请完全按你的性格、你和我现在的关系、最近聊天的气氛、金额大小来决定：可以爽快收下，也可以犹豫一会儿再收，也可以因为你的性格（骄傲、不愿占便宜、觉得还没到这一步、金额太大、正在生气、别扭嘴硬……）而退回。不要每次都收，也不要为了拒绝而拒绝，要符合你这个人。\n只输出 JSON，不要别的：{"accept":true或false,"delay":你过多少秒才看到并处理（整数，2~30，粘人秒回的人小，高冷忙碌的人大）,"reason":"一句话原因（只给系统看）"}';
            const raw = await callPersona(charId, ask, 0.9);
            const j = (window.XV37 && XV37.parseLoose ? XV37.parseLoose(raw) : null) || parseJSONLoose(String(raw));
            if (j && typeof j === 'object') {
                const a = j.accept; const acc = !(a === false || a === 'false' || a === 0 || /^(拒|退|不收|no)/i.test(String(a)));
                return { accept: acc, delay: Math.max(2, Math.min(30, Number(j.delay) || 4)), reason: String(j.reason || '').slice(0, 80) };
            }
        } catch (e) { }
        return fb;
    }

    async function flow(charId, kind, amt, note) {
        const red = kind === 'red', what = red ? '给你发了一个红包' : '给你转了账';
        const d = await decide(charId, what, amt, note);
        await sleep(d.delay * 1000);
        const t1 = '¥' + amt.toFixed(2);
        if (d.accept) {
            pushCard(charId, red ? '[已领取红包]' + t1 : '[已收款]' + t1, red ? 'card-redpacket' : 'card-transfer', t1, red ? '已领取红包' : '已收款', false);
            bumpMood(charId, red ? 8 : 6);
            aiRespondTo(red
                ? '（我给你发了一个红包 ¥' + amt.toFixed(2) + '，祝福语是「' + note + '」，你已经领取了）请以角色身份按你的性格回应，并说一句领到红包的话。'
                : '（我给你转账了 ¥' + amt.toFixed(2) + '，' + (note ? '说明是「' + note + '」' : '没写说明') + '，你已经收下了）请以角色身份按你的性格自然回应，表达收到转账的心情。', charId);
        } else {
            pushCard(charId, red ? '[已退回红包]' + t1 : '[已退还]' + t1, red ? 'card-redpacket' : 'card-transfer', t1, red ? '已退回红包' : '已退还', true);
            bumpMood(charId, -1);
            aiRespondTo('（我' + what + ' ¥' + amt.toFixed(2) + (note ? '，说明是「' + note + '」' : '') + '，但你决定不收，已经退回给我了' + (d.reason ? '；你自己的考虑：' + d.reason : '') + '）请以角色身份按你的性格自然地说说，为什么不收、或者别的态度，不要生硬，不要说教，也别说成是系统自动的。', charId);
        }
    }

    const origT = window.confirmTransfer, origR = window.confirmRedPacket;
    if (typeof origT === 'function' && typeof origR === 'function') {
        window.confirmTransfer = function () {
            if (!on()) return origT.apply(this, arguments);
            const amt = parseFloat($('transferAmount').value);
            if (!amt || amt <= 0) { uiAlert('请输入金额'); return; }
            const note = $('transferNote').value.trim(), charId = currentChatCharId;
            if (!charId || currentGroupId) return origT.apply(this, arguments);
            closeMoney();
            appendCardMessage('user-message', '<div class="msg-card card-transfer"><span class="mc-ic">' + LI('transfer') + '</span><div class="mc-body"><div class="mc-t1">¥' + amt.toFixed(2) + '</div><div class="mc-t2">' + (note ? escapeHtml(note) : '转账') + '</div></div></div>', true);
            pushHistory(charId, { role: 'user', content: '[转账]¥' + amt.toFixed(2) + (note ? ' 说明：' + note : '') });
            flow(charId, 'tf', amt, note);
        };
        window.confirmRedPacket = function () {
            if (!on()) return origR.apply(this, arguments);
            const amt = parseFloat($('redPacketAmount').value);
            if (!amt || amt <= 0) { uiAlert('请输入金额'); return; }
            const note = $('redPacketNote').value.trim() || '恭喜发财，大吉大利', charId = currentChatCharId;
            if (!charId || currentGroupId) return origR.apply(this, arguments);
            closeMoney();
            appendCardMessage('user-message', '<div class="msg-card card-redpacket"><span class="mc-ic">' + LI('redpacket') + '</span><div class="mc-body"><div class="mc-t1">' + escapeHtml(note) + '</div><div class="mc-t2">领取红包</div></div></div>', true);
            pushHistory(charId, { role: 'user', content: '[红包]' + note + ' ¥' + amt.toFixed(2) });
            flow(charId, 'red', amt, note);
        };
    }

    // ---------- 设置页开关 ----------
    function build() {
        if ($('xnRecvToggle')) return;
        const anchor = $('xnTest') || $('keepAliveToggle') || $('notifyToggle'); if (!anchor) return;
        const row = anchor.closest('.cell-item'); if (!row) return;
        const d = document.createElement('div'); d.className = 'cell-item';
        d.innerHTML = '<span>转账 / 红包：TA 按性格决定收不收（关掉＝秒收）</span><input type="checkbox" id="xnRecvToggle" class="ios-switch">';
        row.parentNode.insertBefore(d, row.nextSibling);
        const t = $('xnRecvToggle'); t.checked = on(); t.onchange = () => sset('xnRecvDecide', t.checked ? '1' : '0');
    }
    build(); setTimeout(build, 800);
    const sa = $('settingsApp'); if (sa) new MutationObserver(build).observe(sa, { attributes: true, attributeFilter: ['class'] });
})();
