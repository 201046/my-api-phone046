/* v51.js —— 来自「功能许愿」
 * TA 能听懂「现在在聊头像」：聊天里提到头像时，TA 会知道我发的照片是头像候选，和我商量用哪张；
 * 商量定了（或我明确让它换）就在回复里单独写一行 [换头像:N]（N = 我发的第几张，1 = 最近一张），这行不会显示出来，头像随即换上。
 *   · 平时（没聊到头像）不会给 TA 这段提示，TA 不会自己乱换
 *   · 只改「这个聊天里 TA 的头像」（聊天详情 → TA 的头像 同一个位置），不动角色资料；想换回去：聊天详情 → 恢复默认头像
 *   · 设置 → 聊天设置 里有开关（默认开）；换了之后会写进 TA 的记忆
 * 只新增，出错只影响这个功能。 */
(function () {
    'use strict';
    var TAG = /[\[［【]\s*换头像\s*(?:[:：]\s*(?:第\s*)?(\d)\s*(?:张)?)?\s*[\]］】]/g;
    var TAIL = /[\[［【]\s*换[^\]］】\n]{0,8}$/;   // 流式输出时还没写完的半截标记

    function on() { try { return store.getItem('avSwap') !== 'false'; } catch (e) { return true; } }

    // 我发给 TA 的照片（新 → 旧）。表情包不算。
    function photos(c) {
        var h = (c && c.chatHistory) || [], out = [];
        for (var i = h.length - 1; i >= 0 && out.length < 5; i--) {
            var m = h[i];
            if (m && m.role === 'user' && m.img && /^\[图片\]/.test(String(m.content || ''))) out.push(m);
        }
        return out;
    }

    function strip(t) {
        t = String(t == null ? '' : t);
        if (t.indexOf('换') < 0) return t;
        return t.replace(TAG, '').replace(TAIL, '');
    }

    // 最近是不是在聊头像：近 8 条消息里、30 分钟内，我提到过「头像」之类的词
    var TOPIC = /头像|换.{0,2}像|当.{0,3}像|pfp|avatar|profile\s*pic/i;
    function topic(c) {
        var h = (c && c.chatHistory) || [], now = Date.now(), n = 0;
        for (var i = h.length - 1; i >= 0 && n < 8; i--, n++) {
            var m = h[i]; if (!m) continue;
            if (m.ts && now - m.ts > 30 * 60 * 1000) break;
            if (m.role === 'user' && TOPIC.test(String(m.content || ''))) return true;
        }
        return false;
    }

    // 只在聊到头像时才给 TA 这段提示：TA 听懂「现在在商量头像」，能和我讨论用哪张；我发的照片也会被当成头像候选
    function hint(char) {
        try {
            if (!on()) return '';
            var c = char || (typeof currentChatCharId !== 'undefined' && currentChatCharId ? getChar(currentChatCharId) : null);
            if (!c || (typeof currentGroupId !== 'undefined' && currentGroupId)) return '';
            if (!topic(c)) return '';
            var ps = photos(c), now = Date.now();
            var list = ps.length ? ps.map(function (m, i) {
                var fresh = m.ts && now - m.ts < 10 * 60 * 1000 ? '，刚发的' : '';
                var mins = m.ts ? Math.max(1, Math.round((now - m.ts) / 60000)) : 0, ago = mins ? (mins >= 1440 ? Math.floor(mins / 1440) + '天前' : mins >= 60 ? Math.floor(mins / 60) + '小时前' : mins + '分钟前') + '发的' : '';
                return '第' + (i + 1) + '张（' + ago + (m.desc ? '，' + String(m.desc).replace(/\s+/g, ' ').slice(0, 40) : '') + fresh + '）';
            }).join('；') : '（我还没有发过照片）';
            return '\n【头像】我们现在正在聊「你在这个聊天里的头像」。我发给你的照片：' + list + '。'
                + '请你明白：我提到头像的时候发给你的照片，多半就是想让你当头像的候选；如果我只说想给你换头像、还没发图，你可以问我想用哪张或让我发给你。'
                + '像真人一样和我商量——说说你喜欢哪张、觉得合不合适、愿不愿意用，别一上来就换。我刚发的图通常就是最新那张（第 1 张）；聊天记录截图、风景图之类明显不适合当头像的，别选；拿不准是哪张就问我，不要猜。'
                + '等我们谈定了、或我明确让你换、或你自己很想用，再单独一行写 [换头像:数字]（例如 [换头像:1] 表示第 1 张）真正换上，并自然地说一句话。还在商量的时候不要写这个标记。';
        } catch (e) { return ''; }
    }

    function repaint(charId) {
        try { if (typeof refreshChatIdentity === 'function' && charId === currentChatCharId) { refreshChatIdentity(); return; } } catch (e) { }
        try {
            if (charId === currentChatCharId && !(typeof currentGroupId !== 'undefined' && currentGroupId)) {
                var c = getChar(charId), av = document.getElementById('chatAvatar');
                if (av && c) av.innerHTML = charChatAvatarInner(c);
                renderChatMessages();
            }
        } catch (e) { }
        try { renderChatList(); } catch (e) { }
    }

    function commit(charId, p) {
        var cs = getChars(), c = cs.find(function (x) { return x.id === charId; }); if (!c || !p) return false;
        // v86：TA 换头像 = TA 真的换了头像，所有地方（日常、联系人、朋友圈、查手机……）都跟着变，不再只改聊天里那一处；原来的头像先备份，聊天详情里可以恢复
        if (!c.avBak) c.avBak = { avatarData: c.avatarData || null, avatar: c.avatar || '' };
        c.chatAv = p.img; c.avatarData = p.img;
        if (!saveChars(cs)) return false;
        try { logActivity(charId, 'avatar', '我把你发给我的一张照片' + (p.desc ? '（' + String(p.desc).slice(0, 30) + '）' : '') + '设成了我的头像'); } catch (e) { }
        repaint(charId);
        try { uiAlert((c.remark || c.name) + ' 把你发的照片换成了头像，所有地方都会跟着变（聊天详情里可以恢复原头像）', 2600); } catch (e) { }
        return true;
    }
    function src(d) { try { return typeof avSrc === 'function' ? avSrc(d) : d; } catch (e) { return d; } }
    // 换之前先让我看一眼：TA 选错了可以换另一张，也可以不换（以前直接换，常常选到聊天截图）
    function confirmSwap(charId, p) {
        var c = getChar(charId); if (!c) return;
        var ps = photos(c), mask = document.createElement('div'); mask.className = 'v85-mask';
        function top() {
            mask.innerHTML = '<div class="v85-sheet"><div class="v85-st">' + escapeHtml(c.remark || c.name) + ' 想把这张设成 TA 的聊天头像</div><div class="v85-avprev"><img src="' + src(p.img) + '" alt=""></div><div class="v85-rows"><button type="button" class="v85-row" data-k="ok">换上</button>' + (ps.length > 1 ? '<button type="button" class="v85-row" data-k="other">换另一张</button>' : '') + '</div><button type="button" class="v85-cancel" data-k="no">不换</button></div>';
        }
        function pick() {
            mask.innerHTML = '<div class="v85-sheet"><div class="v85-st">选一张（最新的在前面）</div><div class="v85-avgrid">' + ps.map(function (m, i) { return '<img data-i="' + i + '" src="' + src(m.img) + '" alt="">'; }).join('') + '</div><button type="button" class="v85-cancel" data-k="back">返回</button></div>';
        }
        top(); document.body.appendChild(mask);
        mask.addEventListener('click', function (e) {
            if (e.target === mask) { mask.remove(); return; }
            var im = e.target.closest('img[data-i]'); if (im) { p = ps[+im.dataset.i]; mask.remove(); commit(charId, p); return; }
            var b = e.target.closest('[data-k]'); if (!b) return; var k = b.dataset.k;
            if (k === 'ok') { mask.remove(); commit(charId, p); } else if (k === 'other') pick(); else if (k === 'back') top(); else mask.remove();
        });
    }
    function apply(charId, text) {
        if (!on()) return false;
        var s = String(text == null ? '' : text), m; TAG.lastIndex = 0; m = TAG.exec(s); TAG.lastIndex = 0;
        if (!m) return false;
        var n = Math.max(1, parseInt(m[1] || '1', 10) || 1);
        var c = getChar(charId); if (!c) return false;
        var p = photos(c)[n - 1]; if (!p) return false;
        confirmSwap(charId, p);
        return true;
    }

    window.AvSwap = { strip: strip, apply: apply, photos: photos, hint: hint };

    // 把提示词接到原有的「聊天小功能」后面（script.js 在拼提示词时会带上当前角色）
    var old = window.chatxHint;
    window.chatxHint = function (char) { var a = ''; try { a = old ? old(char) : ''; } catch (e) { } return a + hint(char); };

    // ---------- 设置开关 ----------
    function mountToggle() {
        if (document.getElementById('avSwapToggle')) return;
        var ref = document.getElementById('chatSplitToggle'); if (!ref) return;
        var row = ref.closest('.cell-item'); if (!row) return;
        var n = document.createElement('div'); n.className = 'cell-item';
        n.innerHTML = '<span>聊到头像时 TA 能和我商量并换上我发的照片</span><input type="checkbox" id="avSwapToggle" class="ios-switch">';
        row.after(n);
        var t = document.getElementById('avSwapToggle'); t.checked = on();
        t.addEventListener('change', function () { try { store.setItem('avSwap', String(t.checked)); } catch (e) { } });
    }
    mountToggle();
})();

// ---------- 异地 / 还没见面：线上聊天别说得像人就在身边（「过来给我抱一下」） ----------
// 根据角色卡 + 世界书里的文字判断（出现「异地 / 没见过面 / 网恋」且没写「同居 / 已见面」）；线下模式不加。
(function () {
    'use strict';
    var FAR = /异地|没见过面|还没见面|未见过面|未曾见面|从没见过|没有线下见过|网恋|网友|隔着屏幕|不在同一个城市/;
    var NEAR = /同居|已经见过面|见过面了|线下见过面|住在一起|同城同校/;
    var RULE = '\n【异地 / 还没见面】我们是隔着屏幕的异地关系（或还没线下见过面）。线上聊天时不要把我当成就在你身边：不说「过来」「来我这」「给我抱一下」「摸摸你」「亲你一口」这类当面接触的指令或动作；想念、想见面、想抱我都可以说，但要说成「好想抱你」「真想现在就在你身边」这种隔着距离的说法。只有我们的聊天转到线下模式，才可以当面接触。';
    window.DistRule = { text: function (card) { try { var t = String(card || ''); return FAR.test(t) && !NEAR.test(t) ? RULE : ''; } catch (e) { return ''; } } };
})();
