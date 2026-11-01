/* i18n.js —— 整个小手机的界面语言：简体中文 / 繁體中文 / English / 日本語 / 한국어；并可指定「角色回复语言」 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const LANGS = [['zh-CN', '简体中文'], ['zh-TW', '繁體中文'], ['en', 'English'], ['ja', '日本語'], ['ko', '한국어']];
    const IDX = { en: 0, ja: 1, ko: 2 };
    const REPLY_NAME = { 'zh-CN': '简体中文', 'zh-TW': '繁體中文（台灣用語）', 'en': 'English', 'ja': '日本語（自然的口语）', 'ko': '한국어（자연스러운 구어체）' };
    const CJK = /[㐀-鿿]/, CJKG = /[㐀-鿿]/g;
    let lang = 'zh-CN';
    try { const v = store.getItem('uiLang'); if (v && LANGS.some(x => x[0] === v)) lang = v; } catch (e) { }

    // ---------- 词典 ----------
    const DICT = Object.assign({}, window.I18N_DICT || {}, window.I18N_EXTRA || {});
    let MAXLEN = 2; Object.keys(DICT).forEach(k => { if (k.length > MAXLEN) MAXLEN = Math.min(k.length, 80); });
    const PAT = [
        [/^(\d+)分钟前$/, ['$1 min ago', '$1分前', '$1분 전']], [/^(\d+)小时前$/, ['$1 h ago', '$1時間前', '$1시간 전']], [/^(\d+)天前$/, ['$1 d ago', '$1日前', '$1일 전']],
        [/^(\d+)月(\d+)日$/, ['$1/$2', '$1月$2日', '$1월 $2일']], [/^(\d+)年(\d+)月$/, ['$1/$2', '$1年$2月', '$1년 $2월']], [/^(\d+)年(\d+)月(\d+)日$/, ['$1/$2/$3', '$1年$2月$3日', '$1년 $2월 $3일']],
        [/^第(\d+)天$/, ['Day $1', '$1日目', '$1일째']], [/^(\d+)条$/, ['$1', '$1件', '$1개']], [/^(\d+)个$/, ['$1', '$1個', '$1개']], [/^(\d+)笔$/, ['$1', '$1件', '$1건']], [/^(\d+)天$/, ['$1 d', '$1日', '$1일']],
        [/^(\d+)分钟$/, ['$1 min', '$1分', '$1분']], [/^(\d+)小时$/, ['$1 h', '$1時間', '$1시간']], [/^(\d+)秒$/, ['$1 s', '$1秒', '$1초']], [/^(\d+)岁$/, ['$1', '$1歳', '$1살']],
        [/^周([日一二三四五六])$/, null], [/^星期([日一二三四五六天])$/, null]
    ];
    (window.I18N_PAT || []).forEach(p => PAT.push(p));
    const WK = { '日': 0, '天': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6 };
    const WKN = [['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], ['日', '月', '火', '水', '木', '金', '土'], ['일', '월', '화', '수', '목', '금', '토']];
    function pattern(core, i) {
        let dm = /^(\d+)月(\d+)日\s*(?:周|星期)([日一二三四五六天])$/.exec(core);
        if (dm) { const w = WKN[i][WK[dm[1 + 2]]]; return i === 0 ? dm[1] + '/' + dm[2] + ' ' + w : i === 1 ? dm[1] + '月' + dm[2] + '日 ' + w + '曜日' : dm[1] + '월 ' + dm[2] + '일 ' + w + '요일'; }
        for (const p of PAT) {
            const m = p[0].exec(core); if (!m) continue;
            if (!p[1]) { const w = WKN[i][WK[m[1]]]; return i === 0 ? w : (i === 1 ? w + '曜日' : w + '요일'); }
            return core.replace(p[0], p[1][i]);
        }
        return null;
    }
    // 繁体：先按词，再按字（一遍扫完，词表里写成原样的词用来保护不被转字）
    const TWC = window.TW_CHARS || {}, TWP = new Map(); let TWMAX = 1; (window.TW_PHRASES || []).forEach(p => { TWP.set(p[0], p[1]); if (p[0].length > TWMAX) TWMAX = p[0].length; });
    function tw(s) {
        let out = '', i = 0; const n = s.length;
        while (i < n) {
            let hit = false;
            for (let L = Math.min(TWMAX, n - i); L >= 2; L--) { const r = TWP.get(s.substr(i, L)); if (r != null) { out += r; i += L; hit = true; break; } }
            if (hit) continue;
            const ch = s[i], r1 = TWP.get(ch); out += r1 != null ? r1 : (TWC[ch] || ch); i++;
        }
        return out;
    }
    // 词典里整条没有时：按已知片段逐段替换（只有大半内容都认得才替换，避免弄坏用户自己写的文字）
    function segment(core, i) {
        if (core.length > 80) return core;
        const total = (core.match(CJKG) || []).length; if (total < 1) return core;
        let out = '', cov = 0, pos = 0; const n = core.length;
        while (pos < n) {
            let hit = null;
            for (let L = Math.min(MAXLEN, n - pos); L >= 2; L--) { const sub = core.substr(pos, L); if (!CJK.test(sub)) continue; const e = DICT[sub]; if (e && e[i]) { hit = [L, e[i]]; break; } }
            if (hit) {
                if (i !== 1 && out && /[A-Za-z0-9가-힣]$/.test(out)) out += ' ';
                out += hit[1]; cov += (core.substr(pos, hit[0]).match(CJKG) || []).length; pos += hit[0];
                if (i !== 1 && /[A-Za-z0-9]/.test(core[pos] || '')) out += ' ';
            } else { out += core[pos]; pos++; }
        }
        return cov / total >= 0.5 ? out : core;
    }
    const cache = {};
    function trText(raw) {
        if (lang === 'zh-CN') return raw;
        const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw), core = m[2]; if (!core || !CJK.test(core)) return raw;
        const c = cache[lang] || (cache[lang] = new Map()); let out = c.get(core);
        if (out === undefined) {
            if (lang === 'zh-TW') out = tw(core);
            else { const i = IDX[lang], e = DICT[core]; out = (e && e[i]) || pattern(core, i) || segment(core, i); }
            c.set(core, out);
        }
        return m[1] + out + m[3];
    }

    // ---------- DOM ----------
    const SKIP = 'script,style,textarea,input,[contenteditable="true"],.bubble,.tr-line,.msg-preview,.x-notrans,[data-notrans],code,pre,#xfPrev';
    const ATTR = ['placeholder', 'title', 'aria-label', 'alt'];
    const orig = new WeakMap(), last = new WeakMap();
    function doText(node) {
        const cur = node.data, known = orig.has(node) && last.get(node) === cur, o = known ? orig.get(node) : cur, t = trText(o);
        if (t !== cur) { orig.set(node, o); last.set(node, t); node.data = t; }
        else if (t === o) { orig.delete(node); last.delete(node); } else { orig.set(node, o); last.set(node, t); }
    }
    function doAttrs(el) {
        for (const a of ATTR) {
            const v = el.getAttribute && el.getAttribute(a); if (v == null) continue;
            const xo = el.__xo || (el.__xo = {}), k = xo[a], known = k && k.t === v, o = known ? k.o : v, t = trText(o);
            if (t !== v) { xo[a] = { o: o, t: t }; el.setAttribute(a, t); } else if (t === o) delete xo[a]; else xo[a] = { o: o, t: t };
        }
    }
    function walk(root) {
        if (!root) return;
        if (root.nodeType === 3) { const p = root.parentElement; if (p && !p.closest(SKIP)) doText(root); return; }
        if (root.nodeType !== 1) return;
        if (root.closest(SKIP)) return;
        doAttrs(root);
        const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode(n) { if (n.nodeType === 1) { if (n.matches(SKIP)) return NodeFilter.FILTER_REJECT; doAttrs(n); return NodeFilter.FILTER_SKIP; } return NodeFilter.FILTER_ACCEPT; } });
        let n; const list = []; while ((n = w.nextNode())) list.push(n); list.forEach(doText);
    }
    let pend = new Set(), raf = 0, obs = null;
    function flush() { raf = 0; const p = pend; pend = new Set(); p.forEach(n => { try { if (n.isConnected) walk(n); } catch (e) { } }); }
    function queue(n) { pend.add(n); if (!raf) raf = requestAnimationFrame(flush); }
    function connect() {
        if (obs || !document.body) return;
        obs = new MutationObserver((ms) => { ms.forEach(m => { if (m.type === 'childList') m.addedNodes.forEach(queue); else if (m.type === 'characterData') queue(m.target); else if (m.type === 'attributes') queue(m.target); }); });
        obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
    }
    function disconnect() { if (obs) { obs.disconnect(); obs = null; } }
    const HTML_LANG = { 'zh-CN': 'zh-CN', 'zh-TW': 'zh-TW', en: 'en', ja: 'ja', ko: 'ko' };
    function set(l, silent) {
        if (!LANGS.some(x => x[0] === l)) return;
        lang = l; try { store.setItem('uiLang', l); } catch (e) { }
        document.documentElement.setAttribute('lang', HTML_LANG[l]); document.documentElement.setAttribute('data-ui-lang', l);
        if (obs) { obs.disconnect(); }
        walk(document.body);
        const t = document.querySelector('title'); if (t) { if (!t.__o) t.__o = t.textContent; t.textContent = trText(t.__o); }
        if (l === 'zh-CN') { obs = null; } else { obs = null; connect(); }
        if (!silent) { try { document.dispatchEvent(new CustomEvent('xlangchange', { detail: l })); } catch (e) { } }
    }
    // ---------- 角色回复语言 ----------
    const replyPref = () => { try { return store.getItem('replyLang') || 'auto'; } catch (e) { return 'auto'; } };
    function replyLang() { const p = replyPref(); return p === 'auto' ? lang : p; }
    window.langRule = function () {
        const p = replyPref(), r = p === 'auto' ? lang : p;
        if (p === 'auto' && r === 'zh-CN') return '';
        const nm = REPLY_NAME[r]; if (!nm) return '';
        return '\n\n【回复语言（最高优先级）】从现在起，你在聊天里全程使用「' + nm + '」回复我；我用别的语言和你说话时，你也用' + nm + '回应。颜文字、名字和专有名词照旧，保持你原本的性格、口吻和说话习惯，不要因为换了语言就变得生硬或书面；不要在回复里附带翻译或解释，除非我主动要求。';
    };
    window.XLang = { get: () => lang, set: set, list: LANGS, replyLang: replyLang, tr: (s) => trText(s) };

    // ---------- 设置面板 ----------
    function panel() {
        const area = document.querySelector('#settingsApp .scroll-area'); if (!area || $('langPanel')) return;
        const box = document.createElement('div'); box.id = 'langPanel';
        box.innerHTML = '<p class="section-title">语言 / Language</p><div class="cell-group">'
            + '<div class="cell-item"><span>界面语言</span><select id="uiLangSel" class="input-text" style="width:auto;margin:0">' + LANGS.map(x => '<option value="' + x[0] + '">' + x[1] + '</option>').join('') + '</select></div>'
            + '<div class="cell-item"><span>角色回复语言</span><select id="replyLangSel" class="input-text" style="width:auto;margin:0"><option value="auto">跟随界面语言</option>' + LANGS.map(x => '<option value="' + x[0] + '">' + x[1] + '</option>').join('') + '</select></div></div>'
            + '<p class="hint-line">界面语言会把整个小手机的菜单、按钮、提示换成对应语言（聊天内容、你写的日记和角色设定不会被改动）；个别没收录的文字会保持中文。「角色回复语言」决定 TA 用什么语言和你聊天，可以和界面语言不一样，比如界面用中文、让 TA 用日语陪你练习，再在「聊天翻译」里打开自动翻译。</p>';
        const first = area.querySelector('p.section-title'); if (first && first.parentNode) first.parentNode.insertBefore(box, first); else area.appendChild(box);
        $('uiLangSel').value = lang; $('replyLangSel').value = replyPref();
        $('uiLangSel').onchange = () => { set($('uiLangSel').value); };
        $('replyLangSel').onchange = () => { try { store.setItem('replyLang', $('replyLangSel').value); } catch (e) { } uiAlert('TA 之后会用「' + (LANGS.find(x => x[0] === replyLang()) || [0, ''])[1] + '」回复你', 1800); };
    }
    const sa = $('settingsApp'); if (sa) new MutationObserver(() => { if (!sa.classList.contains('hidden')) { const o = $('langPanel'); if (o) o.remove(); panel(); } }).observe(sa, { attributes: true, attributeFilter: ['class'] });
    panel();
    document.documentElement.setAttribute('lang', HTML_LANG[lang]);
    if (lang !== 'zh-CN') set(lang, true);
    // 其它应用晚一点才渲染：加载完再扫一遍
    window.addEventListener('load', () => { if (lang !== 'zh-CN') setTimeout(() => walk(document.body), 800); });
})();
