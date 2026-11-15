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
    function walk(s) {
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
                out += prelude + '{' + (/^(media|supports|layer|container|document)$/.test(nm) ? walk(body) : body) + '}';   // @keyframes / @font-face 等原样保留
            } else if (prelude) out += splitTop(prelude).map(scopeSel).join(',') + '{' + body + '}';
        }
        return out;
    }
    function scopeCss(text) { return walk(String(text || '').replace(/\/\*[\s\S]*?\*\//g, '')); }

    /* ---------------- 生效 ---------------- */
    function apply() {
        try {
            let st = $('wxCssStyle');
            if (!st) { st = document.createElement('style'); st.id = 'wxCssStyle'; }
            document.head.appendChild(st);   // 每次都挪到 <head> 最后，盖得过全局自定义 CSS
            const off = !on() || /[?&]nocss=1/.test(location.search); let txt = css();
            if (!off && txt && scoped()) { try { txt = scopeCss(txt); } catch (e) { } }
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
            + '<textarea id="wxTa" class="input-text wx-ta" spellcheck="false" placeholder="把微信美化的 CSS 粘贴到这里，会立刻生效。&#10;例如：&#10;.user-message .bubble{background:#ffd6e0}&#10;.ai-message .bubble{border-radius:18px}"></textarea>'
            + '<div class="wx-btns"><button id="wxImp" class="btn-secondary">导入 .css</button><button id="wxExp" class="btn-secondary">导出 .css</button><button id="wxCp" class="btn-secondary">复制全部</button><button id="wxClr" class="btn-secondary">清空</button></div>'
            + '<p class="wx-tip">常用选择器：<code>.user-message .bubble</code>（我的气泡）、<code>.ai-message .bubble</code>（TA 的气泡）、<code>.avatar-small</code>（聊天头像）、<code>#chatBox</code>（聊天区）、<code>#wechatTabs</code>（底部标签栏）、<code>#chatList</code>（聊天列表）。<br>写坏了界面乱掉：网址后面加 <code>?nocss=1</code> 打开，会暂时不加载。</p>'
            + '<input type="file" id="wxFile" accept=".css,.txt,.json,text/css,text/plain,application/json" hidden>'
            + '<div class="dd-btns" style="margin-top:12px"><button id="wxX" class="pri">完成</button></div>');
        const ta = m.querySelector('#wxTa'), swOn = m.querySelector('#wxOn'), swSc = m.querySelector('#wxSc'), file = m.querySelector('#wxFile');
        const fill = () => { ta.value = css(); swOn.checked = on(); swSc.checked = scoped(); };
        fill();
        let tm = null;
        ta.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { if (ta.value.length > MAX) { uiAlert('CSS 太大了（最多 ' + Math.round(MAX / 1000) + 'K）'); return; } if (!sset(K, ta.value)) uiAlert('保存失败：存储空间不够了'); apply(); }, 300); });
        swOn.onchange = () => { if (swOn.checked) sdel(KOFF); else sset(KOFF, '1'); apply(); };
        swSc.onchange = () => { if (swSc.checked) sdel(KSC); else sset(KSC, '0'); apply(); };
        m.querySelector('#wxX').onclick = () => { clearTimeout(tm); sset(K, ta.value); apply(); m.remove(); };
        m.querySelector('#wxClr').onclick = async () => { if (!ta.value.trim()) return; if (!(await uiConfirm('清空微信专用 CSS 吗？建议先导出备份。'))) return; sdel(K); fill(); apply(); };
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
                fill(); apply(); uiAlert('已导入 ' + f.name, 1500);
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
    window.WxCss = { open: open, apply: apply, scope: scopeCss, export: fileText };
})();
