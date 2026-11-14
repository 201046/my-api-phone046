/* modelpick.js —— 拉取模型 + 分类选择（v138）
 * 点「拉取模型」→ 从接口 /models 拿到列表 → 自动按【用途】（聊天 / 能看图 / 生图 / 语音 / 视频 / 向量）和【厂商】（Claude / GPT / Gemini / DeepSeek / Qwen …）分好类，
 * 上面是用途标签、下面是厂商标签，再配搜索框，不用一路往下滑。聊天、识图、生图三处填模型名的地方都能用。
 * 分类是按模型名猜的（不是接口告诉的），所以「能看图」只是参考，选完建议点测试。 */
(function () {
    'use strict';
    var $ = function (i) { return document.getElementById(i); };
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function toast(m, ms) { try { uiAlert(m, ms || 2600); } catch (e) { try { alert(m); } catch (e2) { } } }

    // ---------- 分类规则 ----------
    var FUNC = [   // 先匹配到的用途优先；都不是就算「聊天」
        ['other', /embed|rerank|bge-|bce-|moderation|text-search|similarity/i],
        ['audio', /whisper|tts|speech|transcri|audio|voice|asr|cosyvoice|sensevoice|paraformer/i],
        ['video', /sora|video|veo[-\d]|kling|runway|hailuo|vidu|cogvideo|pika|luma|wan-?\d|seedance/i],
        ['img', /dall-?e|gpt-image|image|flux|stable-?diffusion|sdxl|sd3|midjourney|\bmj\b|seedream|jimeng|cogview|kolors|imagen|nano-?banana|recraft|ideogram|playground|firefly/i]
    ];
    var VISION = /vision|(^|[-_\/.])vl([-_.\d]|$)|\d-?vl|omni|4o|gpt-4\.[15]|gpt-4-turbo|gpt-5|chatgpt-4o|(^|[-\/])o[134]([-\d]|$)|gemini|claude-(3|4|5|opus|sonnet|haiku)|claude-\d|glm-4\.?\d*v|qvq|pixtral|llava|minicpm-v|internvl|step-1[o]?v|yi-vision|doubao.*(vision|1[-.]?[56]|seed)|grok-(2-vision|[345])|llama-?(3\.2|4)|kimi-(vl|k2\.5)|moonshot-v1-.*vision|mistral-(medium|small)-(3|latest)|deepseek-vl|ernie.*vl|hunyuan.*vision|llama.*vision/i;
    var THINK = /think|reason|(^|[-_\/])r1([-_.\d]|$)|(^|[-\/])o[134]([-\d]|$)|qwq|qvq|deep-?research|\bcot\b/i;
    var VENDORS = [
        ['Claude', /claude|anthropic/i], ['GPT / OpenAI', /gpt|chatgpt|openai|(^|[-\/])o[134]([-\d]|$)|codex|davinci|dall-?e|whisper|tts-1|sora/i],
        ['Gemini / Gemma', /gemini|gemma|palm|imagen|veo/i], ['DeepSeek', /deepseek/i], ['Qwen 通义', /qwen|qwq|qvq|tongyi|wan-?\d/i],
        ['GLM 智谱', /glm|chatglm|zhipu|cogview|cogvideo/i], ['Kimi / Moonshot', /kimi|moonshot/i], ['Grok', /grok/i],
        ['豆包 / 字节', /doubao|seed|skylark|ark-|jimeng/i], ['文心 / ERNIE', /ernie|wenxin/i], ['MiniMax', /minimax|abab|hailuo/i],
        ['Llama', /llama/i], ['Mistral', /mistral|mixtral|codestral|pixtral|ministral/i], ['Flux / SD / MJ', /flux|stable-?diffusion|sdxl|sd3|midjourney|\bmj\b/i],
        ['混元 / 讯飞 / 零一 / 其他国产', /hunyuan|spark|yi-|baichuan|step-|internlm|internvl|sensechat|360|kolors|kling|vidu/i]
    ];
    function funcOf(id) { for (var i = 0; i < FUNC.length; i++) if (FUNC[i][1].test(id)) return FUNC[i][0]; return 'chat'; }
    function vendorOf(id) { for (var i = 0; i < VENDORS.length; i++) if (VENDORS[i][1].test(id)) return VENDORS[i][0]; return '其他'; }
    var TABS = [['chat', '聊天'], ['vision', '能看图'], ['img', '生图'], ['audio', '语音'], ['video', '视频'], ['other', '向量 / 其他'], ['all', '全部']];
    function inTab(m, t) { return t === 'all' || (t === 'vision' ? (m.f === 'chat' && m.v) : m.f === t); }

    // ---------- 数据 ----------
    var cache = {};   // url|key → { t, list }
    function build(ids) {
        return ids.map(function (id) { return { id: id, f: funcOf(id), v: VISION.test(id), t: THINK.test(id), h: vendorOf(id) }; })
            .sort(function (a, b) { return b.id.localeCompare(a.id, undefined, { numeric: true }); });   // 版本号大的（一般更新）排前面
    }
    function recentKey(p) { return 'xsj_mp_recent_' + p; }
    function getRecent(p) { try { return JSON.parse(localStorage.getItem(recentKey(p)) || '[]') || []; } catch (e) { return []; } }
    function pushRecent(p, id) { try { var a = getRecent(p).filter(function (x) { return x !== id; }); a.unshift(id); localStorage.setItem(recentKey(p), JSON.stringify(a.slice(0, 6))); } catch (e) { } }

    // ---------- 面板 ----------
    function open(o) {
        o = o || {}; var purpose = o.purpose || 'chat', url = String(o.url || ''), key = String(o.key || '');
        if (!key) { toast('请先填好这一项的 API Key，再拉取模型。'); return; }
        var host = document.querySelector('.phone') || document.body, old = $('xmpMask'); if (old) old.remove();
        var st = { tab: purpose === 'vision' ? 'vision' : purpose === 'img' ? 'img' : 'chat', vendor: '', q: '', list: [], cur: String(o.current || '') };
        var m = document.createElement('div'); m.className = 'xmp-mask'; m.id = 'xmpMask';
        m.innerHTML = '<div class="xmp-sheet" role="dialog" aria-modal="true"><div class="xmp-top"><b>' + esc(o.title || '选择模型') + '</b><button type="button" class="xmp-x" aria-label="关闭">✕</button></div>' +
            '<input class="xmp-q input-text" type="search" placeholder="搜索，例如 claude / gpt-4o / flash" autocapitalize="off" autocorrect="off" spellcheck="false">' +
            '<div class="xmp-tabs"></div><div class="xmp-vend"></div><div class="xmp-meta"></div><div class="xmp-list"><div class="xmp-empty">正在向接口拉取模型列表…</div></div>' +
            '<div class="xmp-foot">分类是按模型名字猜的，仅供参考；选好后记得点「测试连接」确认能用。找不到的话，关掉这里直接手填也行。</div></div>';
        host.appendChild(m);
        var tabsEl = m.querySelector('.xmp-tabs'), vendEl = m.querySelector('.xmp-vend'), metaEl = m.querySelector('.xmp-meta'), listEl = m.querySelector('.xmp-list'), qEl = m.querySelector('.xmp-q');
        function close() { try { m.remove(); } catch (e) { } }
        m.addEventListener('click', function (e) { if (e.target === m) close(); });
        m.querySelector('.xmp-x').addEventListener('click', close);

        function paint() {
            var q = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
            var match = function (x) { return q.every(function (w) { return x.id.toLowerCase().indexOf(w) >= 0; }); };
            // 用途标签（带数量）；搜索时数量按搜索结果算
            tabsEl.innerHTML = TABS.map(function (t) {
                var n = st.list.filter(function (x) { return inTab(x, t[0]) && match(x); }).length;
                return (n || t[0] === st.tab) ? '<button type="button" class="xmp-chip' + (t[0] === st.tab ? ' on' : '') + '" data-t="' + t[0] + '">' + t[1] + ' <i>' + n + '</i></button>' : '';
            }).join('');
            var inT = st.list.filter(function (x) { return inTab(x, st.tab) && match(x); });
            var vc = {}; inT.forEach(function (x) { vc[x.h] = (vc[x.h] || 0) + 1; });
            var order = VENDORS.map(function (v) { return v[0]; }).concat(['其他']).filter(function (v) { return vc[v]; });
            if (st.vendor && !vc[st.vendor]) st.vendor = '';
            vendEl.innerHTML = order.length > 1 ? ('<button type="button" class="xmp-chip' + (st.vendor ? '' : ' on') + '" data-v="">全部厂商</button>' + order.map(function (v) {
                return '<button type="button" class="xmp-chip' + (st.vendor === v ? ' on' : '') + '" data-v="' + esc(v) + '">' + esc(v) + ' <i>' + vc[v] + '</i></button>';
            }).join('')) : '';
            var shown = inT.filter(function (x) { return !st.vendor || x.h === st.vendor; });
            metaEl.textContent = '共拉取到 ' + st.list.length + ' 个，当前显示 ' + shown.length + ' 个';
            if (!shown.length) { listEl.innerHTML = '<div class="xmp-empty">' + (st.list.length ? '这一类里没有匹配的模型，换个标签或清掉搜索词试试' : '没有模型') + '</div>'; return; }
            var rec = (!q.length && !st.vendor) ? getRecent(purpose).map(function (id) { return shown.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean) : [];
            var row = function (x) {
                return '<div class="xmp-item' + (x.id === st.cur ? ' on' : '') + '" data-id="' + esc(x.id) + '"><span class="xmp-name">' + esc(x.id) + '</span>' +
                    (x.t ? '<em class="xmp-pill th">思考</em>' : '') + (x.f === 'chat' && x.v ? '<em class="xmp-pill vs">可能能看图</em>' : '') + '</div>';
            };
            listEl.innerHTML = (rec.length ? '<div class="xmp-sec">最近用过</div>' + rec.map(row).join('') + '<div class="xmp-sec">全部</div>' : '') + shown.map(row).join('');
            if (!listEl.dataset.scrolled) { var on = listEl.querySelector('.xmp-item.on'); if (on) { listEl.dataset.scrolled = '1'; try { on.scrollIntoView({ block: 'center' }); } catch (e) { } } }
        }
        tabsEl.addEventListener('click', function (e) { var b = e.target.closest('[data-t]'); if (!b) return; st.tab = b.dataset.t; st.vendor = ''; paint(); });
        vendEl.addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (!b) return; st.vendor = b.dataset.v; paint(); });
        qEl.addEventListener('input', function () { st.q = qEl.value; paint(); });
        listEl.addEventListener('click', function (e) {
            var it = e.target.closest('.xmp-item'); if (!it) return; var id = it.dataset.id;
            pushRecent(purpose, id); close(); try { o.onPick && o.onPick(id); } catch (err) { console.warn('modelpick onPick', err); }
        });

        var ck = url + '|' + key, hit = cache[ck];
        function done(ids) {
            st.list = build(ids);
            // 当前模型属于哪一类，就默认落在哪一类，这样一打开就能看到它
            var c = st.list.filter(function (x) { return x.id === st.cur; })[0];
            if (c && !inTab(c, st.tab)) st.tab = c.f === 'chat' ? 'chat' : c.f;
            try { o.onLoaded && o.onLoaded(ids.length); } catch (e) { }
            paint();
        }
        if (hit && Date.now() - hit.t < 5 * 60000) { done(hit.ids); return; }
        Promise.resolve().then(function () { return fetchApiModels(url, key); }).then(function (ids) { cache[ck] = { t: Date.now(), ids: ids }; done(ids); })
            .catch(function (e) {
                var msg = (e && e.message) || String(e);
                listEl.innerHTML = '<div class="xmp-empty">拉取失败：' + esc(msg) + '<br>有些接口不提供模型列表，这种情况请直接手填模型名。</div>';
                try { o.onError && o.onError(msg); } catch (e2) { }
            });
    }

    // ---------- 给「识图 / 生图」的模型输入框加「拉取模型」按钮 ----------
    function mainCreds() {
        var u = '', k = '';
        try { var ur = normalizeChatUrl(($('inputApiUrl') && $('inputApiUrl').value) || API_URL); u = (!ur.error && ur.url) || API_URL; } catch (e) { u = (typeof API_URL !== 'undefined' && API_URL) || ''; }
        try { k = cleanApiKey(($('inputApiKey') && $('inputApiKey').value) || API_KEY).key || API_KEY; } catch (e) { k = (typeof API_KEY !== 'undefined' && API_KEY) || ''; }
        return { url: u, key: k };
    }
    function credsFor(kind) {
        var mc = mainCreds(), uEl = $(kind === 'vision' ? 'visionUrl' : 'imgGenUrl'), kEl = $(kind === 'vision' ? 'visionKey' : 'imgGenKey');
        var uv = uEl ? String(uEl.value || '').trim() : '', kv = kEl ? String(kEl.value || '').trim() : '', url = mc.url, key = mc.key;
        if (uv) { try { var r = normalizeChatUrl(uv.replace(/\/(images\/(generations|edits)|chat\/completions)\/?$/, '')); if (!r.error && r.url) url = r.url; } catch (e) { } }
        if (kv) { try { key = cleanApiKey(kv).key || key; } catch (e) { key = kv; } }
        return { url: url, key: key };
    }
    function attach(inputId, kind) {
        var inp = $(inputId); if (!inp || inp.dataset.xmp) return; inp.dataset.xmp = '1';
        var row = document.createElement('div'); row.className = 'xmp-attach';
        row.innerHTML = '<button type="button" class="btn-secondary xmp-pull">拉取模型（按用途 / 厂商分类，点选）</button>';
        var anchor = inp.closest('.cell-item') || inp; anchor.parentNode.insertBefore(row, anchor.nextSibling);
        row.querySelector('button').addEventListener('click', function () {
            var c = credsFor(kind);
            open({
                purpose: kind, title: kind === 'vision' ? '选择识图模型' : '选择生图模型', url: c.url, key: c.key, current: inp.value.trim(),
                onPick: function (id) { inp.value = id; ['input', 'change'].forEach(function (t) { try { inp.dispatchEvent(new Event(t, { bubbles: true })); } catch (e) { } }); toast('已选择：' + id, 1800); }
            });
        });
    }
    function init() { attach('visionModel', 'vision'); attach('imgGenModel', 'img'); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
    setTimeout(init, 1200);
    window.XSJ_MODELS = { open: open, attach: attach, funcOf: funcOf, vendorOf: vendorOf };
})();
