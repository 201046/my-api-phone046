/* wxcss.js —— 微信专用美化 CSS（v141）
 *  · 单独一份 CSS，只管微信（聊天列表 / 聊天页 / 通讯录 / 发现 / 我 / 群聊 / 聊天详情），不会碰桌面和别的 App
 *  · 可以单独导入（.css / .txt / .json）、单独导出（.css 文件，也可以直接复制），和「我的主题」「全局自定义 CSS」互不影响
 *  · 默认「只作用在微信里」：会自动给每条规则加上微信的范围，别人分享的 CSS 不用改选择器；关掉这个开关就是原样生效
 *  · 存储：wxCss（内容）、wxCssOff（=1 暂停）、wxCssScope（=0 关闭自动范围）
 *  · 写坏了界面乱掉：网址后面加 ?nocss=1 打开，会暂时不加载它 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const K = 'wxCss', KOFF = 'wxCssOff', KSC = 'wxCssScope', MAX = 600000;
    const ROOTS = ['#chatApp', '#chatRoomApp', '#chatDetailApp', '#chatSearchApp', '#groupPickApp', '#groupDetailApp'];
    const sget = (k) => { try { return store.getItem(k); } catch (e) { return null; } };
    const sset = (k, v) => { try { store.setItem(k, v); return true; } catch (e) { return false; } };
    const sdel = (k) => { try { store.removeItem(k); } catch (e) { } };
    const css = () => sget(K) || '';
    const on = () => sget(KOFF) !== '1';
    const scoped = () => sget(KSC) !== '0';

    /* ---------------- 给每条规则加「只在微信里」的范围 ---------------- */
    function splitTop(s) {   // 按最外层逗号拆选择器（括号 / 引号里的逗号不算）
        const out = []; let cur = '', d = 0, q = '';
        for (let i = 0; i < s.length; i++) {
            const ch = s[i];
            if (q) { cur += ch; if (ch === '\\') { cur += s[++i] || ''; continue; } if (ch === q) q = ''; continue; }
            if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
            if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--;
            if (ch === ',' && d === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
        }
        if (cur.trim()) out.push(cur.trim());
        return out;
    }
    const OWN = new RegExp('^(?:' + ROOTS.join('|') + ')(?![\\w-])');
    const ROOTRE = /^((?:html|body|:root|\.phone)(?:\[[^\]]*\]|\.[\w-]+|:[\w-]+(?:\([^)]*\))?)*)\s*([\s\S]*)$/;
    function scopeSel(sel) {
        sel = sel.trim(); if (!sel) return '';
        if (OWN.test(sel)) return sel;                                  // 本来就写了 #chatApp 之类：原样
        if (/^(?:html|body|:root|\.phone)(?![\w-])/.test(sel)) {
            let root = '', rest = sel, bare = true, m;                  // 连着的 html body :root 这类「根」一起认出来
            while ((m = ROOTRE.exec(rest)) && /^(?:html|body|:root|\.phone)(?![\w-])/.test(rest)) {
                if (!/^(?:html|body|:root|\.phone)$/.test(m[1])) bare = false;
                root += (root ? ' ' : '') + m[1]; rest = m[2].trim();
                if (!rest) break;
            }
            if (!rest) return bare ? ROOTS.join(',') : ROOTS.map((c) => root + ' ' + c).join(',');   // :root{--x:1} → 变量定义在微信各页面上
            return ROOTS.map((c) => root + ' ' + c + ' ' + rest).join(',');
        }
        return ROOTS.map((c) => c + ' ' + sel).join(',');
    }
    function walk(s, fn) {
        fn = fn || ((p) => splitTop(p).map(scopeSel).join(','));
        let out = '', i = 0; const n = s.length;
        const scan = (from, stopAtSemi) => {   // 从 from 开始找最外层的 { ; }，跳过引号和括号（url(data:...) 里可能有 { ; ）
            let q = '', p = 0;
            for (let j = from; j < n; j++) {
                const ch = s[j];
                if (q) { if (ch === '\\') { j++; continue; } if (ch === q) q = ''; continue; }
                if (ch === '"' || ch === "'") { q = ch; continue; }
                if (ch === '(') { p++; continue; } if (ch === ')') { p--; continue; }
                if (p <= 0 && (ch === '{' || ch === '}' || (stopAtSemi && ch === ';'))) return j;
            }
            return -1;
        };
        while (i < n) {
            const j = scan(i, true);
            if (j < 0) { out += s.slice(i); break; }
            const prelude = s.slice(i, j).trim();
            if (s[j] === ';') { if (prelude) out += prelude + ';'; i = j + 1; continue; }
            if (s[j] === '}') { i = j + 1; continue; }
            // s[j] === '{'：找配对的 }
            let k = j + 1, d = 1, q = '', p = 0;
            for (; k < n; k++) {
                const ch = s[k];
                if (q) { if (ch === '\\') { k++; continue; } if (ch === q) q = ''; continue; }
                if (ch === '"' || ch === "'") { q = ch; continue; }
                if (ch === '(') { p++; continue; } if (ch === ')') { p--; continue; }
                if (p > 0) continue;
                if (ch === '{') d++; else if (ch === '}') { d--; if (!d) break; }
            }
            const body = s.slice(j + 1, k); i = k + 1;
            if (prelude[0] === '@') {
                const nm = ((/^@([\w-]+)/.exec(prelude) || [])[1] || '').toLowerCase();
                out += prelude + '{' + (/^(media|supports|layer|container|document)$/.test(nm) ? walk(body, fn) : body) + '}';   // @keyframes / @font-face 等原样保留
            } else if (prelude) out += fn(prelude) + '{' + body + '}';
        }
        return out;
    }

    /* ---------------- 兼容层：把别的项目 / 别人分享的 CSS 翻译成小手机真正的写法 ----------------
     * ① 选择器：.chat-detail-screen / .bubble-me-custom / .timestamp-custom 这类别处的类名 → 小手机聊天页里对应的元素
     * ② 变量：--bubble-me-bg / --avatar-size / --input-box-bg 这类别处的变量 → 生成对应的真实规则（不用你自己改）
     * 对不上的（比如语音键、表情键，小手机里没有）会原样留着，不会报错，只是不生效 */
    const SM = [
        [/\.chat-detail-screen(?![\w-])/g, '#chatRoomApp'],
        [/\.(?:bubble-me-custom|msg-bubble-me|bubble-me)(?![\w-])/g, '.user-message .bubble'],
        [/\.(?:bubble-them-custom|msg-bubble-them|bubble-them)(?![\w-])/g, '.ai-message .bubble'],
        [/\.(?:timestamp-custom|msg-time-marker-pill|date-divider)(?![\w-])/g, '.time-sep'],
        [/\.msg-avatar-custom(?![\w-])/g, '.avatar-small'],
        [/\.msg-redpacket-card(?![\w-])/g, '.msg-card.card-redpacket'],
        [/\.msg-transfer-card(?![\w-])/g, '.msg-card.card-transfer'],
        [/\.msg-transfer-(?:label|amount)(?![\w-])/g, '.mc-t1'],
        [/\.msg-transfer-(?:subtitle|status-text)(?![\w-])/g, '.mc-t2'],
        [/\.msg-(?:transfer|redpacket)-icon(?![\w-])/g, '.mc-ic'],
        [/\.input-area-custom(?![\w-])/g, '.input-area'],
        [/\.input-btn-plus(?![\w-])/g, '.attach-btn'],
        [/\.input-action-bar-custom(?![\w-])/g, '#userInput'],
        [/\.chat-header-title(?![\w-])/g, '#chatTitle'],
        [/\.header-avatar-container(?![\w-])/g, '#chatAvatar']
    ];
    const R = '#chatRoomApp ', ME = R + '.user-message .bubble', TH = R + '.ai-message .bubble', TS = R + '.time-sep', IN = R + '#userInput', TR = R + '.msg-card.card-transfer';
    const VM = [   // [别处的变量, 小手机里的选择器, 属性]
        ['--chat-bg-color', R + '#chatBox', 'background-color'], ['--chat-bg-image', R + '#chatBox', 'background-image'],
        ['--chat-messages-padding', R + '#chatBox', 'padding'], ['--chat-messages-gap', R + '#chatBox', 'gap'], ['--chat-message-max-width', R + '.bubble-wrapper', 'max-width'],
        ['--chat-header-bg', R + '.app-header', 'background'], ['--chat-header-title-color', R + '.app-header #chatTitle', 'color'],
        ['--chat-header-title-size', R + '.app-header #chatTitle', 'font-size'], ['--chat-header-title-weight', R + '.app-header #chatTitle', 'font-weight'],
        ['--chat-header-icon-color', R + '.app-header button', 'color'],
        ['--bubble-me-bg', ME, 'background'], ['--bubble-me-bg-gradient', ME, 'background-image'], ['--bubble-me-color', ME, 'color'], ['--bubble-me-font-size', ME, 'font-size'],
        ['--bubble-me-line-height', ME, 'line-height'], ['--bubble-me-padding', ME, 'padding'], ['--bubble-me-radius', ME, 'border-radius'], ['--bubble-me-shadow', ME, 'box-shadow'], ['--bubble-me-border', ME, 'border'],
        ['--bubble-them-bg', TH, 'background'], ['--bubble-them-bg-gradient', TH, 'background-image'], ['--bubble-them-color', TH, 'color'], ['--bubble-them-font-size', TH, 'font-size'],
        ['--bubble-them-line-height', TH, 'line-height'], ['--bubble-them-padding', TH, 'padding'], ['--bubble-them-radius', TH, 'border-radius'], ['--bubble-them-shadow', TH, 'box-shadow'], ['--bubble-them-border', TH, 'border'],
        ['--avatar-size', R + '.message .avatar-small', 'width'], ['--avatar-size', R + '.message .avatar-small', 'height'], ['--avatar-radius', R + '.message .avatar-small', 'border-radius'],
        ['--avatar-border', R + '.message .avatar-small', 'border'], ['--avatar-shadow', R + '.message .avatar-small', 'box-shadow'],
        ['--timestamp-color', TS, 'color'], ['--timestamp-size', TS, 'font-size'], ['--timestamp-weight', TS, 'font-weight'],
        ['--date-divider-bg', TS, 'background'], ['--date-divider-color', TS, 'color'], ['--date-divider-size', TS, 'font-size'], ['--date-divider-weight', TS, 'font-weight'],
        ['--date-divider-padding', TS, 'padding'], ['--date-divider-radius', TS, 'border-radius'],
        ['--system-msg-bg', R + '.sys-msg', 'background'], ['--system-msg-color', R + '.sys-msg', 'color'],
        ['--transfer-card-bg', TR, 'background'], ['--transfer-card-radius', TR, 'border-radius'], ['--transfer-card-shadow', TR, 'box-shadow'], ['--transfer-card-border', TR, 'border'],
        ['--input-area-bg', R + '.input-area', 'background'], ['--input-area-border-top', R + '.input-area', 'border-top'], ['--input-area-padding', R + '.input-area', 'padding'],
        ['--input-box-bg', IN, 'background'], ['--input-box-color', IN, 'color'], ['--input-box-radius', IN, 'border-radius'], ['--input-box-padding', IN, 'padding'],
        ['--input-box-font-size', IN, 'font-size'], ['--input-box-border', IN, 'border'], ['--input-box-shadow', IN, 'box-shadow'], ['--input-caret-color', IN, 'caret-color'],
        ['--input-box-placeholder', IN + '::placeholder', 'color'],
        ['--send-btn-bg', R + '#sendBtn', 'background'], ['--send-btn-color', R + '#sendBtn', 'color'], ['--send-btn-radius', R + '#sendBtn', 'border-radius'], ['--send-btn-shadow', R + '#sendBtn', 'box-shadow'],
        ['--plus-btn-color', R + '.attach-btn', 'color'], ['--plus-btn-bg', R + '.attach-btn', 'background']
    ];
    function remapSel(sel) { let t = sel; SM.forEach((r) => { t = t.replace(r[0], r[1]); }); return t; }
    function varRules(text) {   // 读出文字里所有「--变量: 值」，生成真正生效的规则
        const vars = {}, re = /(--[\w-]+)\s*:\s*((?:[^;}'"(]|\([^)]*\)|"[^"]*"|'[^']*')+)/g; let m;
        while ((m = re.exec(text))) vars[m[1]] = m[2].trim();
        const by = {};
        VM.forEach((x) => {
            const v = vars[x[0]]; if (v == null || v === '' || /^(initial|inherit|unset)$/i.test(v)) return;
            if (/-gradient$/.test(x[0]) && /^none$/i.test(v)) return;
            (by[x[1]] = by[x[1]] || []).push(x[2] + ':' + v + ' !important');
        });
        let out = Object.keys(by).map((k) => k + '{' + by[k].join(';') + '}').join('');
        if (/\.chat-detail-screen|--chat-bg-/.test(text)) out += R + '#chatBox{background:transparent !important}';   // 聊天区自己有底色，会盖住整页背景，这里放开让背景透出来
        return out;
    }
    function compat(text) {
        const src = String(text || '').replace(/\/\*[\s\S]*?\*\//g, '');
        let mapped = src; try { mapped = walk(src, (p) => splitTop(p).map(remapSel).join(',')); } catch (e) { }
        let extra = ''; try { extra = varRules(src); } catch (e) { }
        return extra + mapped;   // 翻译出来的规则放前面：你自己写的规则在后面，同样的地方以你写的为准
    }
    function scopeCss(text) { return walk(String(text || '').replace(/\/\*[\s\S]*?\*\//g, '')); }

    /* ---------------- 生效 ---------------- */
    function apply() {
        try {
            let st = $('wxCssStyle');
            if (!st) { st = document.createElement('style'); st.id = 'wxCssStyle'; }
            document.head.appendChild(st);   // 每次都挪到 <head> 最后，盖得过全局自定义 CSS
            const off = !on() || /[?&]nocss=1/.test(location.search); let txt = css();
            if (!off && txt) { txt = compat(txt); if (scoped()) { try { txt = scopeCss(txt); } catch (e) { } } }
            st.textContent = off ? '' : txt;
        } catch (e) { }
        try { window.dispatchEvent(new Event('themechange')); } catch (e) { }   // 让主题页里的聊天预览跟着刷新
    }
    // 全局自定义 CSS 每次生效都会把自己挪到最后：这里跟在它后面再挪一次，保证微信专用的在最上面
    (function wrap() {
        const o = window.applyCustomCss; if (typeof o !== 'function' || o.__wx) return;
        const w = function () { const r = o.apply(this, arguments); try { const st = $('wxCssStyle'); if (st) document.head.appendChild(st); } catch (e) { } return r; };
        w.__wx = 1; window.applyCustomCss = w;
    })();


    /* ---------------- 多套方案 + 检查「为什么没生效」 ---------------- */
    const KP = 'wxCssPresets', KA = 'wxCssActive', MAXP = 30;
    const presets = () => { try { const a = JSON.parse(sget(KP) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
    const savePresets = (a) => sset(KP, JSON.stringify(a));
    const activeId = () => sget(KA) || '';
    const escH = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    function chunks(src) {   // 按最外层拆成一条一条规则：{ t: 原文, unclosed: 是否没写完 }
        const s = String(src || '').replace(/\/\*[\s\S]*?\*\//g, ''), n = s.length, out = []; let i = 0;
        while (i < n) {
            while (i < n && /\s/.test(s[i])) i++; if (i >= n) break;
            let q = '', p = 0, hit = -1;
            for (let j = i; j < n; j++) {
                const ch = s[j];
                if (q) { if (ch === '\\') { j++; continue; } if (ch === q) q = ''; continue; }
                if (ch === '"' || ch === "'") { q = ch; continue; }
                if (ch === '(') { p++; continue; } if (ch === ')') { p--; continue; }
                if (p <= 0 && (ch === '{' || ch === ';' || ch === '}')) { hit = j; break; }
            }
            if (hit < 0) { out.push({ t: s.slice(i).trim(), unclosed: 1 }); break; }
            if (s[hit] === '}') { i = hit + 1; continue; }
            if (s[hit] === ';') { out.push({ t: s.slice(i, hit + 1) }); i = hit + 1; continue; }
            let d = 1, k = hit + 1; q = ''; p = 0;
            for (; k < n; k++) {
                const ch = s[k];
                if (q) { if (ch === '\\') { k++; continue; } if (ch === q) q = ''; continue; }
                if (ch === '"' || ch === "'") { q = ch; continue; }
                if (ch === '(') { p++; continue; } if (ch === ')') { p--; continue; }
                if (p > 0) continue;
                if (ch === '{') d++; else if (ch === '}') { d--; if (!d) break; }
            }
            if (d > 0) { out.push({ t: s.slice(i).trim(), unclosed: 1 }); break; }
            out.push({ t: s.slice(i, k + 1) }); i = k + 1;
        }
        return out;
    }
    // 返回 { fatal, rules, bad:[{snip,why}], unmatched:[snip] }；fatal = 这份 CSS 根本没法用
    function diagnose(raw) {
        const res = { fatal: '', rules: 0, bad: [], unmatched: [] }, txt = String(raw || '');
        if (!txt.trim()) { res.fatal = '内容是空的'; return res; }
        if (txt.length > MAX) { res.fatal = '太大了（' + Math.round(txt.length / 1000) + 'K，最多 ' + Math.round(MAX / 1000) + 'K）'; return res; }
        const plain = txt.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
        const o = (plain.match(/\{/g) || []).length, c = (plain.match(/\}/g) || []).length;
        if (o !== c) res.bad.push({ snip: '', why: '花括号不配对：{ 有 ' + o + ' 个，} 有 ' + c + ' 个，多半是漏写或多写了一个' });
        if (/\/\*/.test(txt.replace(/\/\*[\s\S]*?\*\//g, ''))) res.bad.push({ snip: '', why: '有一段 /* 注释没有用 */ 结尾，它后面的内容会被浏览器整个吞掉' });
        const list = chunks(compat(txt));
        if (!list.some((x) => /\{/.test(x.t))) { res.fatal = '没认出任何样式规则，需要写成「选择器{属性:值;}」的样子'; return res; }
        const tmp = document.createElement('style'); tmp.media = 'not all'; document.head.appendChild(tmp);
        try {
            list.slice(0, 600).forEach((ch) => {
                const snip = ch.t.replace(/\s+/g, ' ').slice(0, 36);
                if (ch.unclosed) { res.bad.push({ snip, why: '这条规则没写完（少了 }）' }); return; }
                if (!/\{/.test(ch.t)) return;
                tmp.textContent = ch.t; const sh = tmp.sheet, n = sh ? sh.cssRules.length : 0;
                if (!n) { res.bad.push({ snip, why: '浏览器没认出这条规则，多半是选择器或写法有误' }); return; }
                res.rules += n;
                const r = sh.cssRules[0];
                if (r.type === 1) {
                    if (!r.style.length && /\{\s*[^}\s]/.test(ch.t)) res.bad.push({ snip, why: '里面的属性浏览器都不认识，检查属性名、冒号和分号' });
                    else { try { const sel = r.selectorText.replace(/::?[\w-]+(\([^)]*\))?/g, ''); if (sel.trim() && !document.querySelector(sel)) res.unmatched.push(snip); } catch (e) { } }
                }
            });
        } finally { tmp.remove(); }
        return res;
    }
    // 把「现在用的这份」的状态说成人话：{ ok, text }
    function statusNow() {
        if (/[?&]nocss=1/.test(location.search)) return { ok: false, text: '没生效：网址里带着 ?nocss=1，微信 CSS 被临时关掉了，去掉它重新打开就行' };
        if (!on()) return { ok: false, text: '没生效：「启用微信专用 CSS」开关是关着的' };
        const d = diagnose(css()); if (d.fatal) return { ok: false, text: '没生效：' + d.fatal };
        const lines = ['✓ 已生效，共 ' + d.rules + ' 条规则' + (scoped() ? '（只作用在微信里）' : '')];
        d.bad.slice(0, 4).forEach((b) => lines.push('⚠ ' + (b.snip ? '「' + b.snip + '…」' : '') + b.why));
        if (d.bad.length > 4) lines.push('⚠ 还有 ' + (d.bad.length - 4) + ' 处类似问题');
        if (d.unmatched.length) lines.push('ℹ ' + d.unmatched.length + ' 条规则现在没匹配到元素（可能对应的页面还没打开过，或选择器写错了）：「' + d.unmatched.slice(0, 2).join('」「') + '…」');
        return { ok: true, warn: d.bad.length > 0, text: lines.join('\n') };
    }
    function toast(st, okMsg) {
        if (!st.ok) uiAlert(st.text, 5000);
        else if (st.warn) uiAlert((okMsg || '已应用') + '，但有部分没生效：\n' + st.text.split('\n').slice(1).join('\n'), 5500);
        else uiAlert((okMsg || '已应用') + '，' + st.text.replace(/^✓ /, ''), 2200);
    }
    function usePreset(id) {
        const p = presets().find((x) => x.id === id);
        if (!p) { uiAlert('没有用上：找不到这个方案，可能已经被删除了'); return false; }
        const d = diagnose(p.css);
        if (d.fatal) { uiAlert('没有用上「' + p.name + '」：' + d.fatal + '。界面保持原来的样子'); return false; }
        if (!sset(K, p.css)) { uiAlert('没有用上「' + p.name + '」：手机存储空间不够，写不进去了。可以先删掉几个不用的方案再试'); return false; }
        if (p.scope === 'off') sset(KSC, '0'); else sdel(KSC);
        sdel(KOFF); sset(KA, p.id); apply();
        toast(statusNow(), '已使用「' + p.name + '」'); return true;
    }

    /* ---------------- 导出 / 导入 ---------------- */
    const HEAD = '/* 小手机 · 微信专用美化 CSS */\n';
    function fileText() { return HEAD + '/* @wx-scope: ' + (scoped() ? 'on' : 'off') + ' */\n' + css() + (css().endsWith('\n') ? '' : '\n'); }
    function download(name, text) {
        try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/css;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); return true; }
        catch (e) { return false; }
    }
    const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()); };
    function parseImport(txt) {   // 返回 { css, scope } 或 null
        txt = String(txt || '').replace(/^\uFEFF/, '');
        let j = null; try { j = JSON.parse(txt); } catch (e) { }
        if (j && typeof j === 'object') {
            const c = typeof j.css === 'string' ? j.css : (typeof j.wxCss === 'string' ? j.wxCss : '');
            if (!c.trim()) return null;
            return { css: c, scope: j.scope === 'off' || j.scope === false ? 'off' : (j.scope === 'on' || j.scope === true ? 'on' : null) };
        }
        if (!/[{}]/.test(txt) || !txt.trim()) return null;
        let scope = null; const m = /\/\*\s*@wx-scope:\s*(on|off)\s*\*\//i.exec(txt);
        if (m) { scope = m[1].toLowerCase(); txt = txt.replace(m[0], ''); }
        txt = txt.replace(/^\s*\/\*\s*小手机 · 微信专用美化 CSS\s*\*\/\s*\n?/, '').replace(/^\s*\n/, '');
        return { css: txt, scope: scope };
    }

    /* ---------------- 界面（弹出一张面板） ---------------- */
    function injectStyle() {
        if ($('wxCssUiStyle')) return;
        const s = document.createElement('style'); s.id = 'wxCssUiStyle';
        s.textContent = '.wx-ta{width:100%;box-sizing:border-box;min-height:170px;font-family:Consolas,Menlo,monospace;font-size:12px;line-height:1.5;resize:vertical}'
            + '.wx-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 2px;font-size:14px}.wx-row small{display:block;font-size:11px;opacity:.6;margin-top:2px;font-weight:400}'
            + '.wx-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.wx-btns button{flex:1 1 40%}'
            + '.wx-pl{max-height:170px;overflow:auto;border:1px solid rgba(128,128,128,.25);border-radius:10px;margin-bottom:8px}.wx-pe{padding:12px;font-size:12px;opacity:.6;text-align:center}.wx-pi{display:flex;align-items:center;gap:5px;padding:7px 10px;border-bottom:1px solid rgba(128,128,128,.15);font-size:13px}.wx-pi:last-child{border:0}.wx-pi b{flex:1;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.wx-pi.on b{color:var(--primary,#07c160)}.wx-pi button{border:0;background:rgba(128,128,128,.15);color:inherit;border-radius:8px;padding:3px 9px;font-size:12px;flex:none}.wx-pi button.pri{background:var(--primary,#07c160);color:#fff}'
            + '.wx-st{font-size:12px;line-height:1.6;margin:6px 2px 0;white-space:pre-wrap}.wx-st.bad{color:#e5484d}.wx-st.warn{color:#d9822b}.wx-st.ok{color:#2e9e5b}'
            + '.wx-tip{font-size:12px;opacity:.7;line-height:1.7;margin:8px 2px 0}.wx-tip code{font-family:Consolas,Menlo,monospace;font-size:11px;background:rgba(128,128,128,.14);border-radius:4px;padding:0 4px}';
        document.head.appendChild(s);
    }
    function mask(html) {
        const m = document.createElement('div'); m.className = 'dd-mask'; m.id = 'wxCssMask'; m.innerHTML = '<div class="dd-sheet">' + html + '</div>';
        m.addEventListener('mousedown', (e) => { if (e.target === m) m.remove(); });
        (document.querySelector('.phone') || document.body).appendChild(m); return m;
    }
    function open() {
        if ($('wxCssMask')) return;
        injectStyle();
        const m = mask('<h3 class="dd-h">微信专用美化 CSS</h3>'
            + '<p class="dd-tip" style="margin:-4px 0 8px">只管微信里的样子（聊天列表、聊天页、通讯录、发现、我、群聊、聊天详情），不会改到桌面和别的 App。可以单独导出分享，也可以导入别人的。</p>'
            + '<div class="wx-row"><span>启用微信专用 CSS</span><input type="checkbox" class="ios-switch" id="wxOn"></div>'
            + '<div class="wx-row"><span>只作用在微信里<small>开着：别人分享的 CSS 不用改选择器，自动只在微信里生效；关掉：原样生效，可能影响别处</small></span><input type="checkbox" class="ios-switch" id="wxSc"></div>'
            + '<div class="wx-row"><span style="flex:1;min-width:0">我的方案<small id="wxPCnt"></small></span><button id="wxPNew" class="btn-secondary" style="flex:none;width:auto;white-space:nowrap;padding:6px 12px;font-size:13px">＋ 把现在的存为新方案</button></div><div id="wxPl" class="wx-pl"></div>'
            + '<textarea id="wxTa" class="input-text wx-ta" spellcheck="false" placeholder="把微信美化的 CSS 粘贴到这里，会立刻生效。&#10;例如：&#10;.user-message .bubble{background:#ffd6e0}&#10;.ai-message .bubble{border-radius:18px}"></textarea>'
            + '<div id="wxSt" class="wx-st"></div>'
            + '<div class="wx-btns"><button id="wxImp" class="btn-secondary">导入 .css</button><button id="wxExp" class="btn-secondary">导出 .css</button><button id="wxCp" class="btn-secondary">复制全部</button><button id="wxClr" class="btn-secondary">清空</button></div>'
            + '<p class="wx-tip">常用选择器：<code>.user-message .bubble</code>（我的气泡）、<code>.ai-message .bubble</code>（TA 的气泡）、<code>.avatar-small</code>（聊天头像）、<code>#chatBox</code>（聊天区）、<code>#wechatTabs</code>（底部标签栏）、<code>#chatList</code>（聊天列表）。<br>写坏了界面乱掉：网址后面加 <code>?nocss=1</code> 打开，会暂时不加载。</p>'
            + '<input type="file" id="wxFile" accept=".css,.txt,.json,text/css,text/plain,application/json" hidden>'
            + '<div class="dd-btns" style="margin-top:12px"><button id="wxX" class="pri">完成</button></div>');
        const ta = m.querySelector('#wxTa'), swOn = m.querySelector('#wxOn'), swSc = m.querySelector('#wxSc'), file = m.querySelector('#wxFile');
        const fill = () => { ta.value = css(); swOn.checked = on(); swSc.checked = scoped(); };
        fill();
        const st = m.querySelector('#wxSt'), pl = m.querySelector('#wxPl');
        const paintSt = () => { const r = statusNow(); st.className = 'wx-st ' + (!r.ok ? 'bad' : r.warn ? 'warn' : 'ok'); st.textContent = r.text; };
        const renderList = () => {
            const a = presets(), act = activeId(); m.querySelector('#wxPCnt').textContent = a.length ? '共 ' + a.length + ' 套，点「使用」切换' : '还没有，先写好 CSS 再存一套';
            pl.innerHTML = a.length ? a.map((p) => '<div class="wx-pi' + (p.id === act ? ' on' : '') + '" data-id="' + escH(p.id) + '"><b>' + escH(p.name) + (p.id === act ? (ta.value === p.css ? ' · 使用中' : ' · 使用中（有未保存修改）') : '') + '</b>'
                + (p.id === act ? '<button data-a="upd">更新</button>' : '<button class="pri" data-a="use">使用</button>') + '<button data-a="ren">改名</button><button data-a="del">删除</button></div>').join('') : '<div class="wx-pe">还没有保存过方案</div>';
        };
        pl.onclick = async (e) => {
            const b = e.target.closest('button[data-a]'); if (!b) return; const id = b.parentNode.dataset.id, a = presets(), p = a.find((x) => x.id === id); if (!p) return;
            if (b.dataset.a === 'use') { clearTimeout(tm); if (usePreset(id)) fill(); renderList(); paintSt(); }
            else if (b.dataset.a === 'upd') {
                if (!ta.value.trim()) { uiAlert('没更新：现在的 CSS 是空的，不能覆盖掉方案「' + p.name + '」'); return; }
                p.css = ta.value; p.scope = scoped() ? 'on' : 'off'; p.ts = Date.now();
                if (!savePresets(a)) { uiAlert('没更新：手机存储空间不够了'); return; }
                sset(K, ta.value); apply(); renderList(); paintSt(); uiAlert('已把当前修改存进「' + p.name + '」', 1500);
            } else if (b.dataset.a === 'ren') {
                const nm = await uiPrompt('新的名字：', p.name); if (nm === null) return; const t = nm.trim().slice(0, 20); if (!t) { uiAlert('没改：名字不能是空的'); return; }
                p.name = t; if (!savePresets(a)) { uiAlert('没改成：手机存储空间不够了'); return; } renderList();
            } else if (b.dataset.a === 'del') {
                if (!(await uiConfirm('删除方案「' + p.name + '」吗？（现在界面上用着的样子不会变）'))) return;
                if (!savePresets(a.filter((x) => x.id !== id))) { uiAlert('没删掉：存储写入失败'); return; }
                if (activeId() === id) sdel(KA); renderList();
            }
        };
        m.querySelector('#wxPNew').onclick = async () => {
            if (!ta.value.trim()) { uiAlert('没保存：现在的 CSS 是空的，先粘贴或写一点再存'); return; }
            const a = presets(); if (a.length >= MAXP) { uiAlert('没保存：最多存 ' + MAXP + ' 套，先删掉几套不用的'); return; }
            const nm = await uiPrompt('给这套方案起个名字：', '方案 ' + (a.length + 1)); if (nm === null) return;
            const p = { id: 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: nm.trim().slice(0, 20) || '方案 ' + (a.length + 1), css: ta.value, scope: scoped() ? 'on' : 'off', ts: Date.now() };
            a.push(p); if (!savePresets(a)) { uiAlert('没保存：手机存储空间不够了，可以先删掉不用的方案'); return; }
            clearTimeout(tm); sset(K, ta.value); sset(KA, p.id); apply(); renderList(); paintSt(); uiAlert('已存为「' + p.name + '」，现在用的就是它', 1800);
        };
        renderList(); paintSt();
        let tm = null;
        ta.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { if (ta.value.length > MAX) { uiAlert('CSS 太大了（最多 ' + Math.round(MAX / 1000) + 'K）'); return; } if (!sset(K, ta.value)) uiAlert('保存失败：手机存储空间不够了，改动没有存上'); apply(); paintSt(); renderList(); }, 300); });
        swOn.onchange = () => { if (swOn.checked) sdel(KOFF); else sset(KOFF, '1'); apply(); paintSt(); };
        swSc.onchange = () => { if (swSc.checked) sdel(KSC); else sset(KSC, '0'); apply(); paintSt(); };
        m.querySelector('#wxX').onclick = () => { clearTimeout(tm); if (!sset(K, ta.value)) { uiAlert('没保存成功：手机存储空间不够了'); return; } apply(); const r = statusNow(); m.remove(); if (ta.value.trim() || !r.ok) toast(r, '已保存'); };
        m.querySelector('#wxClr').onclick = async () => { if (!ta.value.trim()) return; if (!(await uiConfirm('清空微信专用 CSS 吗？建议先导出备份。'))) return; sdel(K); sdel(KA); fill(); apply(); renderList(); paintSt(); };
        m.querySelector('#wxCp').onclick = async () => { const t = fileText(); let ok = false; try { ok = await copyText(t); } catch (e) { } uiAlert(ok === false ? '复制失败，可以用「导出 .css」' : '已复制', 1400); };
        m.querySelector('#wxExp').onclick = () => {
            if (!css().trim()) { uiAlert('现在还没有内容可以导出'); return; }
            if (!download('微信美化-' + stamp() + '.css', fileText())) uiAlert('这个浏览器不让直接下载，可以点「复制全部」再自己存成 .css 文件', 3200);
        };
        m.querySelector('#wxImp').onclick = () => file.click();
        file.onchange = () => {
            const f = file.files && file.files[0]; file.value = ''; if (!f) return;
            const r = new FileReader();
            r.onload = async () => {
                const got = parseImport(r.result);
                if (!got) { uiAlert('导入失败：没认出 CSS（支持 .css / .txt，或导出的 .json）'); return; }
                let mode = 'replace';
                if (ta.value.trim()) {
                    mode = await uiChoose('现在已经有一份微信 CSS 了，导入的要怎么放？', [{ label: '替换成导入的', v: 'replace', primary: true }, { label: '接在现有的后面', v: 'append' }, { label: '取消', v: null }]);
                    if (!mode) return;
                }
                const next = mode === 'append' ? (ta.value.replace(/\s+$/, '') + '\n\n' + got.css.trim() + '\n') : got.css.trim() + '\n';
                if (next.length > MAX) { uiAlert('这份 CSS 太大了，放不下'); return; }
                if (!sset(K, next)) { uiAlert('保存失败：存储空间不够了'); return; }
                sdel(KOFF); if (got.scope === 'off') sset(KSC, '0'); else if (got.scope === 'on') sdel(KSC);
                sdel(KA); fill(); apply(); renderList(); paintSt(); toast(statusNow(), '已导入 ' + f.name + '（还没存成方案，需要的话点上面「存为新方案」）');
            };
            r.onerror = () => uiAlert('文件读取失败'); r.readAsText(f);
        };
    }

    /* ---------------- 入口：「我」页面里一块 + 主题页（theme-nav 会把它收进「高级」） ---------------- */
    function hook() {
        const me = $('wechatTabMe'), sa = me && me.querySelector('.scroll-area');
        if (sa && !$('wxCssMeBtn')) {
            const box = document.createElement('div'); box.className = 'me-section';
            box.innerHTML = '<p class="section-title">微信美化 CSS</p><button type="button" id="wxCssMeBtn" class="btn-secondary" style="width:100%">打开（可单独导入 / 导出）</button>';
            sa.appendChild(box); box.querySelector('button').onclick = open;
        }
        const th = $('themeApp'), ts = th && th.querySelector('.scroll-area');
        if (ts && !$('wxCssThemeBtn')) {
            const b = document.createElement('button'); b.type = 'button'; b.id = 'wxCssThemeBtn'; b.className = 'btn-secondary'; b.textContent = '微信专用 CSS（只改微信，可单独导入 / 导出）'; b.onclick = open;
            ts.appendChild(b);
        }
    }
    hook(); setTimeout(hook, 1500);
    apply();
    window.WxCss = { diagnose: diagnose, status: statusNow, use: usePreset, presets: presets, open: open, apply: apply, scope: scopeCss, export: fileText };
})();
