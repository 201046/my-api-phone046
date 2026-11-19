/* 聊天增强：引用 / 撤回 / TA 发照片（生图） */
(function () {
    'use strict';
    var QRE = /^\s*[\[［【]\s*引用\s*[:：]\s*([^\]］】]{1,160}?)\s*[\]］】]\s*([\s\S]+)$/;
    var IRE = /^\s*[\[［【]\s*图片\s*[:：]\s*([^\]］】]{2,200}?)\s*[\]］】]\s*$/;
    var RRE = /^\s*[\[［【]\s*撤回\s*[\]］】]\s*$/;
    var VRE = /^\s*[\[［【]\s*(?:语音|语音消息|voice)\s*[:：]\s*([\s\S]{1,400}?)\s*[\]］】]\s*$/i;
    var pendingQuote = null;
    var busy = {};

    function esc(s) { return escapeHtml(String(s == null ? '' : s)); }
    function sget(k, d) { try { var v = store.getItem(k); return v === null || v === undefined ? d : v; } catch (e) { return d; } }
    function sset(k, v) { try { store.setItem(k, v); } catch (e) {} }

    // 把一条消息变成适合引用的短文字
    function briefOf(m) {
        var c = String(m.content == null ? '' : m.content);
        if (/^\[表情包/.test(c)) return '[表情包]';
        if (/^\[图片:/.test(c)) return '[照片] ' + (m.gen || '');
        if (/^\[(图片|相册)/.test(c) || m.img) return '[图片]';
        if (/^\[(语音消息|语音)\]/.test(c)) return '[语音] ' + c.replace(/^\[[^\]]*\]/, '');
        if (/^\[转账\]/.test(c)) return '[转账]';
        if (/^\[红包\]/.test(c)) return '[红包]';
        if (/^\[位置/.test(c)) return '[位置]';
        return c.replace(/\s+/g, ' ');
    }
    function clip(t, n) { t = String(t); return t.length > n ? t.slice(0, n) + '…' : t; }

    // ---------- 引用 ----------
    function bar() {
        var b = document.getElementById('quoteBar');
        if (b) return b;
        var area = document.querySelector('#chatRoomApp .input-area'); if (!area) return null;
        b = document.createElement('div'); b.id = 'quoteBar'; b.className = 'quote-bar hidden';
        b.innerHTML = '<div class="qb-body"><b></b><span></span></div><button type="button" class="qb-x" aria-label="取消引用">×</button>';
        area.parentNode.insertBefore(b, area);
        b.querySelector('.qb-x').addEventListener('click', clearQuote);
        return b;
    }
    function setQuote(q) {
        pendingQuote = q;
        var b = bar(); if (!b) return;
        if (!q) { b.classList.add('hidden'); return; }
        b.querySelector('b').textContent = q.w === 'me' ? '引用我：' : '引用TA：';
        b.querySelector('span').textContent = clip(q.t, 40);
        b.classList.remove('hidden');
        var inp = document.getElementById('userInput'); if (inp) inp.focus();
    }
    function clearQuote() { setQuote(null); }
    function takeQuote() { var q = pendingQuote; setQuote(null); return q; }
    function addQuote(el, q) {
        if (!el || !q) return;
        var w = el.querySelector('.bubble-wrapper'), b = el.querySelector('.bubble'); if (!w || !b) return;
        var d = document.createElement('div'); d.className = 'quote-box';
        d.innerHTML = '<b>' + (q.w === 'me' ? '我' : 'TA') + '：</b>' + esc(clip(q.t, 60));
        // 引用框放在气泡下方（和微信一致）
        b.insertAdjacentElement('afterend', d);
    }


    // ---------- 线上聊天：去掉括号 / 星号里的动作描写（线上只有对话） ----------
    var HAN = /[一-龥]/g;
    var KEEP_TAG = /^[\[【]\s*(?:语音|voice|引用|图片|撤回|表情|转账|红包|心声|拍一拍|已收款|已退还|已领取|已退回|文件\s*[:：])/i;   // 这些是系统标签，不当旁白删
    function hasText(x) { var m = String(x).match(HAN); return !!m && m.length >= 1; }
    // 括号里有汉字 = 动作/神态/心理描写，删掉；纯颜文字 (๑>ᴗ<๑) 这类没有汉字，保留
    function stripActions(t, keepOpen) {
        t = String(t == null ? '' : t);
        if (!t) return t;
        var o = t
            .replace(/（[^（）\n]*）/g, function (m) { return hasText(m) ? '' : m; })
            .replace(/\([^()\n]*\)/g, function (m) { return hasText(m) ? '' : m; })
            .replace(/［[^［］\n]*］/g, function (m) { return /^［\s*(引用|图片|语音|撤回|表情包)/.test(m) ? m : (hasText(m) ? '' : m); })
            .replace(/\*[^*\n]{1,80}\*/g, function (m) { return hasText(m) ? '' : m; })
            .replace(/＊[^＊\n]{1,80}＊/g, function (m) { return hasText(m) ? '' : m; })
            // 半角 [ ] / 【 】 里的心理、旁白（例如 [Daddy心里觉得她八成是随便塞了点什么]）：不是系统标签就删掉
            .replace(/[\[【][^\[\]【】\n]*[\]】]/g, function (m) { return KEEP_TAG.test(m) || !hasText(m) ? m : ''; });
        // 流式输出时括号还没写完：先藏起来，免得动作闪一下
        o = o.replace(/[（(][^）)\n]*$/, function (m) { return hasText(m) || m.length <= 1 ? '' : m; });
        o = o.replace(/\*[^*\n]*$/, function (m) { return hasText(m) ? '' : m; });
        o = o.replace(/[\[【][^\]】\n]*$/, function (m) { return KEEP_TAG.test(m) || !hasText(m) ? m : ''; });   // 半截的 [ 旁白 ]
        // 清理删除后留下的多余空格/标点
        o = o.replace(/[ \t]{2,}/g, ' ').replace(/^[ \t，,、]+/gm, '').replace(/[ \t]+$/gm, '');
        return o;
    }
    function voiceText(seg) { var m = VRE.exec(String(seg)); return m ? m[1].trim() : null; }
    function isLatin(t) { var a = (String(t).match(/[A-Za-z]/g) || []).length, h = (String(t).match(HAN) || []).length; return a > 3 && a > h * 2; }
    function playVoice(text, charId) {
        if (typeof window.ttsSpeak !== 'function') { uiAlert('语音模块没有加载'); return; }
        if (window.ttsMuted && window.ttsMuted()) { uiAlert('已开启彻底静音（可在「设置 → 语音」里关闭）'); return; }
        var lang = isLatin(text) ? 'en-US' : /[぀-ヿ]/.test(text) ? 'ja-JP' : 'zh-CN';
        var off = (window.ttsProvider && window.ttsProvider()) === 'off';
        window.ttsSpeak(text, charId || null, { force: true, provider: off ? 'browser' : undefined, lang: lang, silent: false });
    }

    // ---------- 角色输出的特殊标记 ----------
    function splitQuote(seg, charId) {
        var m = QRE.exec(String(seg)); if (!m) return null;
        var t = m[1].trim(), w = 'me';
        try {
            var c = getChar(charId), h = (c && c.chatHistory) || [];
            for (var i = h.length - 1; i >= 0 && i > h.length - 40; i--) {
                if (String(h[i].content).indexOf(t) >= 0) { w = h[i].role === 'user' ? 'me' : 'ta'; break; }
            }
        } catch (e) {}
        return { quote: { w: w, t: t }, text: m[2].trim() };
    }
    function imgTag(seg) { var m = IRE.exec(String(seg)); return m ? m[1].trim() : null; }
    function isRecall(seg) { return RRE.test(String(seg)); }
    // 流式显示时，别把标记原样露出来
    function live(t) {
        t = String(t);
        var m = QRE.exec(t); if (m) return m[2];
        if (/^\s*[\[［【]\s*引用[^\]］】]*$/.test(t)) return '…';
        var g = imgTag(t); if (g) return '正在拍照…';
        if (voiceText(t) !== null || /^\s*[\[［【]\s*(语音|voice)/i.test(t)) return '正在录语音…';
        if (/^\s*[\[［【]\s*(图片|撤回|表情|表情包)[^\]］】]*$/.test(t)) return '…';
        return t;
    }

    // 撤回
    function recallLastAi(charId) {
        var cs = getChars(), c = cs.find(function (x) { return x.id === charId; }); if (!c) return false;
        var h = c.chatHistory || [];
        for (var i = h.length - 1; i >= 0; i--) {
            if (h[i].role === 'user') break;
            if (h[i].role === 'assistant' && !h[i].recalled) {
                h[i].orig = String(h[i].content); h[i].recalled = true; h[i].content = '（你撤回了一条消息）';
                saveChars(cs); return true;
            }
        }
        return false;
    }

    // ---------- 渲染 ----------
    function hue(s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
    function rrBtn(ts) {   // 「重画」小按钮：卡片模式没有真图，就不显示
        if (sget('imgGenMode', 'card') === 'card' || !ts) return '';
        return '<button type="button" class="gen-rr" data-rr="' + ts + '" title="只重画这张图，不影响文字">' + (window.LI ? LI('refresh') : '↻') + ' 重画</button>';
    }
    function cardHtml(desc, busyNow, failed, ts, err) {
        var h = hue(desc);
        return '<div class="bubble gen-card" style="background:linear-gradient(135deg,hsl(' + h + ',75%,90%),hsl(' + ((h + 50) % 360) + ',70%,82%))"><div class="gc-ic">'+LI('camera')+'</div><div class="gc-t">' + esc(desc) + '</div><div class="gc-s">' + (busyNow ? '显影中…' : failed ? ('没画出来' + (err ? '：' + esc(err) : '')) : 'TA 拍的照片') + '</div>' + (busyNow ? '' : rrBtn(ts)) + '</div>';
    }
    function genHtml(m) {
        var src = m.img || m.imgUrl;
        if (m.rolling) return cardHtml(m.gen, true);
        if (src && !m.genFail) return '<div class="bubble gen-img"><img src="' + esc(src) + '" data-d="' + esc(m.gen) + '" data-ts="' + esc(m.ts) + '" onerror="ChatX.imgFail(this)"><div class="gen-cap">' + esc(clip(m.gen, 60)) + '</div>' + rrBtn(m.ts) + '</div>';
        return cardHtml(m.gen, false, !!m.genFail, m.ts, m.genErr);
    }
    function imgFail(img) {
        var p = img.closest('.bubble'); if (!p) return;
        var t = document.createElement('div'); t.innerHTML = cardHtml(img.getAttribute('data-d') || '照片', false, true, +img.getAttribute('data-ts') || 0);
        p.replaceWith(t.firstChild);
    }
    document.addEventListener('click', function (e) {   // 抢在「点气泡弹菜单」前处理
        var b = e.target.closest && e.target.closest('.gen-rr[data-rr]'); if (!b) return;
        e.stopPropagation(); e.preventDefault();
        if (typeof currentChatCharId !== 'undefined' && currentChatCharId) reroll(currentChatCharId, +b.getAttribute('data-rr'));
    }, true);
    function recalledRow(m, isUser) {
        var box = document.getElementById('chatBox'); if (!box) return null;
        var d = document.createElement('div'); d.className = 'sys-msg recalled';
        d.innerHTML = (isUser ? '你撤回了一条消息 <a data-act="re">重新编辑</a>' : 'TA 撤回了一条消息 <a data-act="peek">看看撤回了什么</a>');
        d.dataset.orig = m.orig == null ? '' : String(m.orig);
        box.appendChild(d); return d;
    }
    document.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('.sys-msg.recalled a'); if (!a) return;
        var row = a.closest('.sys-msg'), o = row.dataset.orig || '';
        if (a.dataset.act === 're') {
            var inp = document.getElementById('userInput'); if (inp) { inp.value = o.replace(/^\[[^\]]*\]/, ''); inp.focus(); }
        } else { uiAlert('TA 撤回的是：\n' + o.replace(/^\[[^\]]*\]/, function (x) { return x; })); }
    });

    // ---------- 消息菜单扩展 ----------
    function ensureSheetButtons() {
        var box = document.querySelector('#msgSheet .msg-actions'); if (!box || document.getElementById('msgQuoteBtn')) return;
        var q = document.createElement('button'); q.className = 'btn-secondary'; q.id = 'msgQuoteBtn'; q.textContent = '引用';
        var r = document.createElement('button'); r.className = 'btn-secondary'; r.id = 'msgRecallBtn'; r.textContent = '撤回';
        box.insertBefore(q, box.firstChild); box.insertBefore(r, box.children[1]);
        q.addEventListener('click', function () {
            if (!msgSel) return; var m = curHistory()[msgSel.idx]; if (!m) return;
            var who = m.role === 'user' ? 'me' : 'ta'; closeMsgSheet();
            setQuote({ w: who, t: briefOf(m) });
        });
        r.addEventListener('click', function () {
            if (!msgSel) return; var idx = msgSel.idx, m = curHistory()[idx]; if (!m || m.role !== 'user') return;
            if (Date.now() - (m.ts || 0) > 120000) { closeMsgSheet(); uiAlert('超过 2 分钟的消息不能撤回啦'); return; }
            closeMsgSheet();
            mutateHistory(function (h) {
                var x = h[idx]; if (!x) return;
                x.orig = String(x.content); x.recalled = true;
                x.content = '（我撤回了一条消息，撤回前写的是：' + String(x.orig).replace(/^\[[^\]]*\]/, '') + '）';
                delete x.quote;
            });
        });
    }
    function sheet(m) {
        ensureSheetButtons();
        var q = document.getElementById('msgQuoteBtn'), r = document.getElementById('msgRecallBtn');
        if (q) q.classList.toggle('hidden', !!currentGroupId);
        if (r) r.classList.toggle('hidden', !(m.role === 'user' && Date.now() - (m.ts || 0) <= 120000));
    }

    // ---------- 提示词 ----------
    function hint() {
        var auto = sget('imgGenAuto', '1') !== '0';
        return '\n【聊天小功能】\n1. 引用：想回应我之前说的某句话时，这条消息写成 [引用:我说过的原话片段]你的回复，片段要简短，偶尔用。\n2. 撤回：如果你说错话、说了害羞的话想收回，可以单独一行写 [撤回]，你上一条消息就会被撤回（别滥用）。我撤回消息时你会看到「（我撤回了一条消息…）」，可以好奇、调侃，也可以装作没看见。\n3. 发照片：' + (auto ? '我想看你的照片/自拍/风景，或情境很合适时，' : '只有我明确要看照片时，') + '单独一行写 [图片:照片内容的详细画面描述]（描述要具体：人物、动作、场景、光线），再另起一行说句话。我发的照片你直接按描述理解。\n4. 发语音：你完全可以发语音。当我说「发语音/说句话给我听/给我发一句语音/念给我听」，或你自己想用声音表达时，单独一行写 [语音:你要说的那句话]，方括号里就是你说的原话（我要求用英语/日语等外语就直接写外语原文，不要加翻译和括号说明）。系统会把它显示成语音条，我点一下就能听。只要我提出要语音，就要发，不能说「语音坏了/发不了」；如果你的性格别扭，也要用符合性格的方式照做（可以嘴硬一句，再把语音发出来）。语音里只放要说的话，不要放动作描写。';
    }

    // ---------- TA 拍照 ----------
    function askPhoto() {
        if (typeof closeAttachPanel === 'function') closeAttachPanel();
        if (currentGroupId) { uiAlert('群聊里暂时不能让 TA 拍照，请在单聊里使用~'); return; }
        if (!currentChatCharId) { uiAlert('请先选一个聊天~'); return; }
        var cid = currentChatCharId;
        uiPrompt('想看 TA 拍什么？（留空就让 TA 自己决定）', '', { placeholder: '例如：现在窗外的风景 / 一张自拍' }).then(function (v) {
            if (v === null) return;
            v = String(v || '').trim();
            chatReply(cid, '（我想看你拍的照片' + (v ? '：' + v : '，你自己决定拍什么') + '。请单独一行用 [图片:画面描述] 发一张照片，再简单说一句话。）');
        });
    }

    function updateMsg(charId, ts, fn) {
        var cs = getChars(), c = cs.find(function (x) { return x.id === charId; }); if (!c) return;
        var m = (c.chatHistory || []).find(function (x) { return x.ts === ts && x.gen; }); if (!m) return;
        fn(m); saveChars(cs);
        if (charId === currentChatCharId && !currentGroupId) renderChatMessages();
    }
    function compress(b64, cb, maxPx) {
        var img = new Image();
        img.onload = function () {
            try { var sc = Math.min(1, (maxPx || 768) / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc); var cx = cv.getContext('2d'); try { cx.imageSmoothingQuality = 'high'; } catch (_) { } cx.drawImage(img, 0, 0, cv.width, cv.height); var d = cv.toDataURL('image/webp', 0.9); if (d.indexOf('webp') < 0) d = cv.toDataURL('image/jpeg', 0.88); cb(d); } catch (e) { cb(b64); }
        };
        img.onerror = function () { cb(b64); }; img.src = b64;
    }
    // 提示词 = 画面描述 + 角色外貌 + 固定画风 + 避免项；有参考图时再加一句「保持人物一致」
    function buildPrompt(charId, m, hasRef) {
        var c = (typeof getChar === 'function' && getChar(charId)) || {}, look = String(c.look || '').trim(),
            sty = String(c.imgSty || sget('imgGenSuf', '') || '').trim(), neg = String(c.imgNeg || sget('imgGenNeg', '') || '').trim(), p = String(m.gen || '');   // 角色自己填了就用角色的，没填用全局
        if (look) p += '。如果画面里有人物，人物的外貌是：' + look;
        if (hasRef) p += '。如果画面里有人物，请让人物的脸和整体外貌与参考图中的人物保持一致';
        p += sty ? '，' + sty : '，高清，柔和自然光，细节丰富';
        if (neg) p += '。避免出现：' + neg;
        return p;
    }

    // ---------- 生图费用保护：每日上限 / 串行队列 / 超时 / 不乱重试 ----------
    function todayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
    function usage() { try { var u = JSON.parse(sget('imgGenUsage', 'null')); if (u && u.d === todayKey()) return u; } catch (_) { } return { d: todayKey(), n: 0 }; }
    function limitOf() { var v = parseInt(sget('imgGenLimit', '20'), 10); return isNaN(v) ? 20 : v; }
    function overLimit() { var l = limitOf(); return l > 0 && usage().n >= l; }
    function bumpUsage() { var u = usage(); u.n = (u.n || 0) + 1; sset('imgGenUsage', JSON.stringify(u)); refreshUsage(); }
    function refreshUsage() { var el = document.getElementById('imgGenUsageTxt'); if (!el) return; var l = limitOf(); el.textContent = '今日已向生图接口发送 ' + usage().n + ' 次' + (l > 0 ? ' / 上限 ' + l + ' 次' : '（未设上限）'); }
    function errText(e) {
        var m = e && e.message || ''; if (m === 'limit') return '今日次数已达上限'; if (m === 'timeout') return '超时（可能已扣费，不自动重试）';
        if (m === 'net') return '网络中断（可能已扣费）'; if (m === 'no-url') return '没填生图接口地址'; if (m === 'empty') return '接口没返回图片（可能已扣费）';
        if (/^\d{3}$/.test(m)) return '接口返回 ' + m; return '失败';
    }
    var chain = Promise.resolve();   // 付费请求一次只跑一个，避免同时刷出好几张
    function queued(fn) { var p = chain.then(fn, fn); chain = p.catch(function () { }); return p; }
    var CONSIST = { sty: 'consistent facial features, same face shape, same hairstyle and hair color, stable facial structure, symmetrical eyes', neg: 'face swap, new character, distorted face, asymmetrical eyes, plastic face, text watermark' };
    function overlay(html) {
        var o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:24px';
        o.innerHTML = '<div style="background:var(--card-bg,#fff);color:var(--text,#222);border-radius:16px;padding:16px;max-width:420px;width:100%;max-height:80vh;overflow:auto">' + html + '<button type="button" style="margin-top:12px;width:100%;padding:9px;border:0;border-radius:10px;background:rgba(128,128,128,.15);color:inherit">关闭</button></div>';
        o.onclick = function (e) { if (e.target === o || e.target.tagName === 'BUTTON') o.remove(); }; document.body.appendChild(o); return o;
    }
    function dataUrlToBlob(u) {
        var m = /^data:([^;,]+)?(;base64)?,(.*)$/.exec(u || ''); if (!m) return null;
        var bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]), arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); return new Blob([arr], { type: m[1] || 'image/png' });
    }
    function toResult(j, maxPx) {   // 接口返回 → {img:dataURL} 或 {imgUrl:url}
        var d = j && j.data && j.data[0]; if (!d) return Promise.reject(new Error('empty'));
        if (d.b64_json) return new Promise(function (ok) { compress('data:image/png;base64,' + d.b64_json, function (u) { ok({ img: u }); }, maxPx); });
        if (d.url) return Promise.resolve({ imgUrl: d.url });
        return Promise.reject(new Error('empty'));
    }
    // 通用生图（聊天照片 / 朋友圈 / 广场都用这一个）：card 模式没有真图，返回 null；free / api 返回 {img} 或 {imgUrl}；失败会 reject
    // seed：同一句描述想「再来一张」就换一个 seed
    function request(charId, desc, seed, maxPx) {
        var m = { gen: String(desc || ''), ts: seed || Date.now() };
        var mode = sget('imgGenMode', 'card'), c = (typeof getChar === 'function' && getChar(charId)) || {}, ref = (mode === 'api' && c.lookRef) || '', refMode = sget('imgGenRef', 'edits');
        if (refMode === 'off') ref = '';
        if (mode === 'card') return Promise.resolve(null);
        var prompt = buildPrompt(charId, m, !!ref);
        if (mode === 'free') return Promise.resolve({ imgUrl: 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt) + '?width=768&height=768&nologo=true&seed=' + (Math.abs(m.ts) % 99999) });
        var base = String(sget('imgGenUrl', '') || '').trim().replace(/\/+$/, ''), key2 = sget('imgGenKey', '') || (typeof API_KEY !== 'undefined' ? API_KEY : '');
        if (!base) return Promise.reject(new Error('no-url'));
        var root = base.replace(/\/images\/(generations|edits)$/, ''), model = sget('imgGenModel', '') || 'dall-e-3';
        var size = sget('imgGenSize', '1024x1024') || '1024x1024', quality = sget('imgGenQuality', '');
        // 每发一次都计数；超时/断网/5xx 都不会再偷偷重发（因为这些情况服务器可能已经扣费了）
        var send = function (url, opts) {
            if (overLimit()) return Promise.reject(new Error('limit'));
            bumpUsage();
            var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 150000);
            if (ctl) opts.signal = ctl.signal;
            return fetch(url, opts).then(function (r) { clearTimeout(t); if (!r.ok) { var e = new Error(r.status); e.status = r.status; throw e; } return r.json(); },
                function (e) { clearTimeout(t); throw new Error(e && e.name === 'AbortError' ? 'timeout' : 'net'); });
        };
        var soft = function (e) { return e && e.status && [400, 404, 405, 415, 422].indexOf(e.status) >= 0; };   // 只有「参数不支持」这类没生成过的错误，才允许换一种方式再试
        var plain = function (withImageField) {
            var body = { model: model, prompt: prompt, n: 1, size: size };
            if (!/gpt-image/i.test(model)) body.response_format = 'b64_json';   // gpt-image 系列不认这个字段，带了会直接 400
            if (quality) body.quality = quality;
            if (withImageField && ref) body.image = ref;
            return send(root + '/images/generations', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key2 }, body: JSON.stringify(body) });
        };
        var viaEdits = function () { // 参考图当作「待编辑的图」上传（gpt-image-1 等支持）
            var blob = dataUrlToBlob(ref); if (!blob) return Promise.reject(new Error('ref'));
            var fd = new FormData(); fd.append('model', model); fd.append('prompt', prompt); fd.append('n', '1'); fd.append('size', size); if (quality) fd.append('quality', quality);
            fd.append('image', blob, 'ref.' + (/png/.test(blob.type) ? 'png' : /webp/.test(blob.type) ? 'webp' : 'jpg'));
            return send(root + '/images/edits', { method: 'POST', headers: { 'Authorization': 'Bearer ' + key2 }, body: fd });
        };
        var fallback = function (e) { return soft(e) ? plain(false) : Promise.reject(e); };
        return queued(function () {
            return ref ? (refMode === 'field' ? plain(true).catch(fallback) : viaEdits().catch(function (e) { return e && e.message === 'ref' || soft(e) ? plain(false) : Promise.reject(e); })) : plain(false);
        }).then(function (j) { return toResult(j, maxPx); });
    }
    function seedOf(m) { return (m.ts || 0) + (m.rr || 0) * 7919; }
    function job(charId, m) {
        var key = charId + ':' + m.ts; if (busy[key]) return; busy[key] = 1;
        if (sget('imgGenMode', 'card') === 'card') { delete busy[key]; return; }
        var done = function () { delete busy[key]; };
        updateMsg(charId, m.ts, function (x) { x.genTried = 1; });   // 先记一笔「已经试过」，刷新页面也不会再自动重发
        request(charId, m.gen, seedOf(m)).then(function (r) {
            done(); if (!r) return;
            updateMsg(charId, m.ts, function (x) { delete x.genFail; delete x.genErr; delete x.img; delete x.imgUrl; if (r.img) x.img = r.img; else x.imgUrl = r.imgUrl; });
        }).catch(function (e) { done(); updateMsg(charId, m.ts, function (x) { x.genFail = true; x.genErr = errText(e); }); });
    }
    // 单独重 roll：只重画这一张图，不重新生成整段回复
    function reroll(charId, ts) {
        var c = getChar(charId), m = c && (c.chatHistory || []).find(function (x) { return x.ts === ts && x.gen; }); if (!m) return;
        if (sget('imgGenMode', 'card') === 'card') { if (typeof uiAlert === 'function') uiAlert('现在是「卡片」模式，只有文字描述，没有真实生图。到 设置 → TA 发照片 里切到「免费在线生图」或「我自己的生图接口」就能重画啦~'); return; }
        var key = charId + ':' + ts; if (busy[key]) return;
        var go = function () {
            updateMsg(charId, ts, function (x) { x.rr = (x.rr || 0) + 1; delete x.img; delete x.imgUrl; delete x.genFail; delete x.genErr; x.rolling = 1; });
            var m2 = getChar(charId).chatHistory.find(function (x) { return x.ts === ts && x.gen; }); busy[key] = 1;
            request(charId, m2.gen, seedOf(m2)).then(function (r) {
                delete busy[key];
                updateMsg(charId, ts, function (x) { delete x.rolling; if (r && r.img) x.img = r.img; else if (r) x.imgUrl = r.imgUrl; else x.genFail = true; });
            }).catch(function (e) { delete busy[key]; updateMsg(charId, ts, function (x) { delete x.rolling; x.genFail = true; x.genErr = errText(e); }); });
        };
        if (sget('imgGenMode', 'card') === 'api' && sget('imgGenConfirm', '1') !== '0' && typeof uiConfirm === 'function') {
            uiConfirm('重画会再调用一次生图接口，可能再扣一次费，继续吗？').then(function (ok) { if (ok) go(); }); return;
        }
        go();
    }
    function afterReply(charId) {
        if (sget('imgGenMode', 'card') === 'card') return;
        var c = getChar(charId); if (!c) return;
        (c.chatHistory || []).slice(-12).forEach(function (m) { if (m.gen && !m.img && !m.imgUrl && !m.genFail && !m.genTried && Date.now() - (m.ts || 0) < 180000) job(charId, m); });
    }

    // ---------- 设置 ----------
    function bindSettings() {
        var mode = document.getElementById('imgGenMode'); if (!mode) return;
        var api = document.getElementById('imgGenApiBox'), auto = document.getElementById('imgGenAuto');
        mode.value = sget('imgGenMode', 'card'); auto.checked = sget('imgGenAuto', '1') !== '0';
        var show = function () { api.classList.toggle('hidden', mode.value !== 'api'); };
        show();
        mode.addEventListener('change', function () { sset('imgGenMode', mode.value); show(); });
        auto.addEventListener('change', function () { sset('imgGenAuto', auto.checked ? '1' : '0'); });
        var rf = document.getElementById('imgGenRef'); if (rf) { rf.value = sget('imgGenRef', 'edits'); rf.addEventListener('change', function () { sset('imgGenRef', rf.value); }); }
        var simple = function (id, key, def) { var el = document.getElementById(id); if (!el) return; el.value = sget(key, def); el.addEventListener('change', function () { sset(key, String(el.value).trim()); refreshUsage(); }); };
        simple('imgGenSize', 'imgGenSize', '1024x1024'); simple('imgGenQuality', 'imgGenQuality', ''); simple('imgGenLimit', 'imgGenLimit', '20');
        var cf = document.getElementById('imgGenConfirm'); if (cf) { cf.checked = sget('imgGenConfirm', '1') !== '0'; cf.addEventListener('change', function () { sset('imgGenConfirm', cf.checked ? '1' : '0'); }); }
        var rs = document.getElementById('imgGenUsageReset'); if (rs) rs.addEventListener('click', function () { sset('imgGenUsage', ''); refreshUsage(); });
        refreshUsage();
        // 风格预设：点一下加进「固定画风」，再点取消
        var PRE = ['胶片质感', '日系清透', '写实摄影', '动漫插画', '水彩手绘', '复古拍立得', '电影感', '手机随手拍'], box = document.getElementById('imgGenPresets'), suf = document.getElementById('imgGenSuf');
        if (box && suf) {
            var paint = function () { var cur = suf.value; Array.prototype.forEach.call(box.children, function (b) { var on = cur.indexOf(b.textContent) >= 0; b.style.cssText = 'border:1px solid ' + (on ? 'var(--primary,#07c160)' : 'rgba(128,128,128,.35)') + ';background:' + (on ? 'rgba(7,193,96,.12)' : 'transparent') + ';color:inherit;border-radius:14px;padding:3px 10px;font-size:12px'; }); };
            PRE.forEach(function (t) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = function () { var parts = suf.value.split(/[，,、]\s*/).filter(Boolean), i = parts.indexOf(t); if (i >= 0) parts.splice(i, 1); else parts.push(t); suf.value = parts.join('，'); sset('imgGenSuf', suf.value); paint(); }; box.appendChild(b); });
            suf.addEventListener('input', paint); paint();
        }
        var tp = document.getElementById('imgGenTpl'); if (tp) tp.addEventListener('click', function () {
            var a = document.getElementById('imgGenSuf'), b = document.getElementById('imgGenNeg'); if (!a || !b) return;
            a.value = CONSIST.sty; b.value = CONSIST.neg; sset('imgGenSuf', a.value); sset('imgGenNeg', b.value); a.dispatchEvent(new Event('input')); uiAlert('已套用全局的「人物一致性」模板');
        });
        var pv = document.getElementById('imgGenPreview'); if (pv) pv.addEventListener('click', function () {
            var cid = (typeof currentChatCharId !== 'undefined' && currentChatCharId) || '', ref = (sget('imgGenMode', 'card') === 'api' && sget('imgGenRef', 'edits') !== 'off' && ((getChar(cid) || {}).lookRef)) ? 1 : 0;
            var txt = buildPrompt(cid, { gen: '窗边桌上一杯冒着热气的咖啡，清晨的光' }, !!ref);
            overlay('<h3 style="margin:0 0 8px">最终提示词（示例画面）</h3><div style="font-size:13px;line-height:1.6;white-space:pre-wrap;word-break:break-all">' + esc(txt) + '</div><p style="font-size:12px;opacity:.6;margin:8px 0 0">' + (cid ? '已带上当前聊天角色的外貌描述。' : '没有选中聊天，所以没带外貌描述。') + '「窗边…咖啡」这段是示例，实际会换成 TA 写的画面。</p>');
        });
        var ts = document.getElementById('imgGenTest'); if (ts) ts.addEventListener('click', function () {
            var m0 = sget('imgGenMode', 'card'); if (m0 === 'card') { uiAlert('现在是「文字照片卡」模式，不会生图。先把呈现方式切到免费在线或自己的接口。'); return; }
            var cid = (typeof currentChatCharId !== 'undefined' && currentChatCharId) || '', run = function () {
                var o = overlay('<div id="igTestBody" style="text-align:center;padding:20px 0">生成中…（最长约 2.5 分钟）</div>');
                request(cid, '窗边桌上一杯冒着热气的咖啡，清晨的光', Date.now(), 768).then(function (r) {
                    var src = r && (r.img || r.imgUrl), b = document.getElementById('igTestBody'); if (!b) return;
                    b.innerHTML = src ? '<img src="' + esc(src) + '" style="width:100%;border-radius:12px"><p style="font-size:12px;opacity:.6">测试成功，接口可用。</p>' : '没有拿到图片。';
                }).catch(function (e) { var b = document.getElementById('igTestBody'); if (b) b.innerHTML = '失败：' + esc(errText(e)) + (e && /^\d{3}$/.test(e.message) ? '<p style="font-size:12px;opacity:.6">常见原因：401/403 = Key 不对或没权限；404 = 地址或模型名不对；429 = 限流或余额不足。</p>' : ''); });
            };
            if (m0 === 'api' && typeof uiConfirm === 'function') uiConfirm('测试会真实调用一次生图接口，可能扣费一次，继续吗？').then(function (ok) { if (ok) run(); }); else run();
        });
        [['imgGenUrl', 'imgGenUrl'], ['imgGenKey', 'imgGenKey'], ['imgGenModel', 'imgGenModel'], ['imgGenSuf', 'imgGenSuf'], ['imgGenNeg', 'imgGenNeg']].forEach(function (p) {
            var el = document.getElementById(p[0]); if (!el) return;
            el.value = sget(p[1], ''); el.addEventListener('change', function () { sset(p[1], el.value.trim()); });
        });
    }

    window.ChatX = { consistTpl: CONSIST, request: request, reroll: reroll, cardHtml: cardHtml, rrBtn: rrBtn, stripActions: stripActions, voiceText: voiceText, playVoice: playVoice, splitQuote: splitQuote, imgTag: imgTag, isRecall: isRecall, live: live, recallLastAi: recallLastAi, addQuote: addQuote, takeQuote: takeQuote, clearQuote: clearQuote, genHtml: genHtml, imgFail: imgFail, recalledRow: recalledRow, sheet: sheet, hint: hint, askPhoto: askPhoto, afterReply: afterReply, briefOf: briefOf };
    window.chatxHint = hint;
    bar(); bindSettings();
})();
