/* mythemes.js —— 我的主题：把当前整套装扮（主题色/壁纸/气泡/气泡装饰/桌面布局…）存成多套，想用哪套点一下就换 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const KEYS = ['themeMode', 'themeColor', 'homeWidgetStyle', 'homeIconStyle', 'uiSettings', 'chatStyle', 'chatBgAll', 'chatBgDim', 'bubbleDeco', 'homeLayout', 'customCss', 'customCssOff', 'cssSnippets', 'cssVars', 'cardStyles'];
    const LS = 'myThemes';
    const list = () => { try { const a = JSON.parse(store.getItem(LS) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
    const put = (a) => { try { store.setItem(LS, JSON.stringify(a)); return true; } catch (e) { uiAlert('保存失败：存储空间不够了（壁纸/素材太大的话可以先删掉几套不用的主题）'); return false; } };
    const snapNow = () => { const s = {}; KEYS.forEach(k => { const v = store.getItem(k); if (v != null) s[k] = v; }); return s; };
    const same = (a, b) => KEYS.every(k => (a[k] == null ? null : a[k]) === (b[k] == null ? null : b[k]));
    const uid = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    function refreshAll() {
        [() => applyUI(), () => applyCustomCss(), () => renderUIControls(), () => applyChatBg(), () => window.Doodle && Doodle.applyBubbles(), () => window.XsjCardCss && XsjCardCss(), () => renderHome(), () => markStyle(), () => window.dispatchEvent(new Event('themechange'))].forEach(f => { try { f(); } catch (e) { } });
    }
    function applySnap(s) {
        KEYS.forEach(k => { if (s[k] == null) store.removeItem(k); else store.setItem(k, s[k]); });
        try { store.setItem('themeVer', '4'); } catch (e) { }
        try { applyMode(store.getItem('themeMode') || 'cream'); setAccent(store.getItem('themeColor') || THEMES.cream); } catch (e) { }
        refreshAll();
    }
    function swatch(s) {
        let ui = {}; try { ui = JSON.parse(s.uiSettings || '{}'); } catch (e) { }
        let wp = 'linear-gradient(160deg,#ddd,#bbb)';
        if (ui.wallpaper === 'custom' && ui.wallpaperData) wp = 'url("' + ui.wallpaperData + '") center/cover';
        else { try { const w = WALLPAPERS.find(x => x.id === (ui.wallpaper || 'wp0')); if (w) wp = w.css; if ((ui.wallpaper || 'wp0') === 'wp0') { if (s.themeMode === 'cream') wp = CREAM_WP; else if (s.themeMode === 'mono') wp = MONO_WP; else if (s.themeMode === 'monodark') wp = RAIN_WP; } } catch (e) { } }
        const acc = s.themeColor || '#ff8fab', my = ui.myBubble || acc, ai = ui.aiBubble || '#ffffff';
        return '<div class="mt-sw" style="background:' + wp + '"><i style="background:' + esc(my) + '"></i><i class="ai" style="background:' + esc(ai) + '"></i><b style="background:' + esc(acc) + '"></b></div>';
    }
    function mask(html) {
        const m = document.createElement('div'); m.className = 'dd-mask'; m.innerHTML = '<div class="dd-sheet">' + html + '</div>';
        m.addEventListener('mousedown', (e) => { if (e.target === m) m.remove(); }); (document.querySelector('.phone') || document.body).appendChild(m); return m;
    }
    function download(name, text) {
        try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); } catch (e) { uiAlert('导出失败'); }
    }
    function open() {
        const m = mask('<h3 class="dd-h">我的主题</h3><p class="dd-tip" style="margin:-4px 0 10px">把现在的整套装扮存下来：主题色、壁纸、气泡颜色/装饰、头像图标、桌面布局都会一起保存。想换哪套，点「使用」就行。</p><div id="mtList"></div>'
            + '<div class="dd-btns"><button id="mtNew" class="pri">＋ 把现在的装扮存为新主题</button></div><div class="dd-btns" style="margin-top:8px"><button id="mtImp">导入主题（json / css）</button><button id="mtX">关闭</button></div><div class="dd-btns" style="margin-top:8px"><button id="mtPref">重置「换主题保留哪些」的记忆</button></div><input type="file" id="mtFile" accept=".json,.css,.txt,text/css,text/plain,application/json" multiple hidden>');
        const box = m.querySelector('#mtList');
        const draw = () => {
            const a = list(), now = snapNow();
            box.innerHTML = a.length ? a.map(t => '<div class="mt-card' + (same(t.snap, now) ? ' on' : '') + '" data-id="' + t.id + '">' + swatch(t.snap)
                + '<div class="mt-info"><b>' + esc(t.name) + (same(t.snap, now) ? '<em>使用中</em>' : '') + '</b><small>' + new Date(t.ts).toLocaleDateString() + ' 保存</small>'
                + '<div class="mt-ops"><button data-a="use" class="pri">使用</button><button data-a="upd">用现在的覆盖</button><button data-a="ren">改名</button><button data-a="exp">导出</button><button data-a="del" class="del">删除</button></div></div></div>').join('')
                : '<p class="dd-empty" style="padding:14px 4px">还没有存过主题。先去把美化调成喜欢的样子，再点下面的按钮存起来～</p>';
        };
        try { draw(); } catch (e) { }
        box.onclick = async (e) => {
            const b = e.target.closest('[data-a]'); if (!b) return; const id = b.closest('.mt-card').dataset.id, a = list(), t = a.find(x => x.id === id); if (!t) return; const act = b.dataset.a;
            if (act === 'use') { applySnap(t.snap); uiAlert('已换上「' + t.name + '」', 1400); }
            else if (act === 'upd') { if (!(await uiConfirm('用现在的装扮覆盖「' + t.name + '」吗？'))) return; t.snap = snapNow(); t.ts = Date.now(); put(a); }
            else if (act === 'ren') { const n = await uiPrompt('新名字', t.name); if (n && n.trim()) { t.name = n.trim().slice(0, 16); put(a); } }
            else if (act === 'exp') { download('我的主题-' + t.name + '.json', JSON.stringify({ app: 'xsj-theme', name: t.name, snap: t.snap })); }
            else if (act === 'del') { if (!(await uiConfirm('删除主题「' + t.name + '」吗？（不会影响现在正在用的装扮）'))) return; put(a.filter(x => x.id !== id)); }
            draw();
        };
        m.querySelector('#mtNew').onclick = async () => {
            const a = list(); const n = await uiPrompt('给这套主题起个名字', '我的主题 ' + (a.length + 1)); if (n == null) return;
            a.unshift({ id: uid(), name: (n.trim() || '我的主题 ' + (a.length + 1)).slice(0, 16), ts: Date.now(), snap: snapNow() }); if (put(a)) uiAlert('已保存', 1200); draw();
        };
        const f = m.querySelector('#mtFile');
        m.querySelector('#mtImp').onclick = () => f.click();
        const impOne = (file) => new Promise((res) => {
            const r = new FileReader();
            r.onload = () => {
                const txt = String(r.result || ''), base = file.name.replace(/\.[^.]+$/, '').slice(0, 16) || '导入的主题';
                let s = null, name = base, j = null;
                try { j = JSON.parse(txt); } catch (e) { }
                if (j && typeof j === 'object') {
                    const snap = j.snap || j; s = {};
                    KEYS.forEach(k => { if (snap[k] != null) s[k] = typeof snap[k] === 'string' ? snap[k] : JSON.stringify(snap[k]); });
                    if (!Object.keys(s).length) s = null; else if (j.name) name = String(j.name).slice(0, 16);
                } else if (/[{}]/.test(txt) && txt.trim()) {
                    s = snapNow(); s.customCss = txt; delete s.customCssOff;   // 纯 CSS：在现在的装扮上换成这份样式
                }
                res(s ? { id: uid(), name: name, ts: Date.now(), snap: s } : null);
            };
            r.onerror = () => res(null); r.readAsText(file);
        });
        f.onchange = async () => {
            const files = Array.from(f.files || []); f.value = ''; if (!files.length) return;
            const got = []; for (const fl of files) { const t = await impOne(fl); if (t) got.push(t); }
            if (!got.length) { uiAlert('导入失败：没认出主题（支持主题 .json，或写了样式的 .css / .txt）'); return; }
            const a = list(); got.reverse().forEach(t => a.unshift(t));
            if (put(a)) uiAlert('已导入 ' + got.length + ' 套，点「使用」就能换上', 1600); draw();
        };
        m.querySelector('#mtX').onclick = () => m.remove();
        const pb = m.querySelector('#mtPref'); if (pb) pb.onclick = () => { try { store.removeItem(PREF); } catch (e) { } uiAlert('好了，下次换主题会重新问你要保留哪些', 1800); };
        draw();
    }
    function hook() {
        const app = $('themeApp'); if (!app || $('myThemesBtn')) return;
        const first = app.querySelector('.scroll-area .btn-secondary'); if (!first) return;
        const b = document.createElement('button'); b.id = 'myThemesBtn'; b.className = 'btn-primary'; b.style.cssText = 'margin-bottom:10px;width:100%'; b.textContent = '✦ 我的主题（保存 / 切换多套装扮）'; b.onclick = open;
        first.parentNode.insertBefore(b, first);
    }

    // ---- v116：自定义过美化之后，点内置主题「没反应」的原因：自定义 CSS / 自定义变量 / CSS 片段 / 气泡色 / 锁屏字色 都比内置主题优先级高，一直把它盖住。
    //      现在点内置主题时，如果发现这些还开着，就问一句要不要清掉；清之前会自动存一份到「我的主题」，随时能换回来。
    // v118：点内置主题时弹出勾选面板，自己选「保留哪些 / 清掉哪些」，还能记住选择、以后不再问。
    const PREF = 'themeKeepPref';
    const J = (k, d) => { try { const v = JSON.parse(store.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    const edUI = (fn) => { try { const u = getUI(); fn(u); saveUI(u); } catch (e) { } };
    const ITEMS = [
        { id: 'css', label: '自定义 CSS / 变量 / CSS 片段', has: () => { const sn = J('cssSnippets', []); return !!((store.getItem('customCss') || '').trim() && store.getItem('customCssOff') !== '1') || Object.keys(J('cssVars', {}) || {}).length > 0 || (Array.isArray(sn) && sn.some(x => x && x.on !== false && x.css)); },
            clear: () => { store.removeItem('customCss'); store.removeItem('cssVars'); const sn = J('cssSnippets', []); if (Array.isArray(sn)) store.setItem('cssSnippets', JSON.stringify(sn.map(x => Object.assign({}, x, { on: false })))); } },
        { id: 'bubble', label: '气泡颜色（我的 / TA 的）', has: () => { const u = getUI(); return !!(u.myBubble || u.aiBubble); }, clear: () => edUI(u => { u.myBubble = null; u.aiBubble = null; }) },
        { id: 'lock', label: '锁屏文字颜色', has: () => !!getUI().lockColor, clear: () => edUI(u => { u.lockColor = null; }) },
        { id: 'wall', label: '自定义桌面壁纸', reload: 1, has: () => { const u = getUI(); return u.wallpaper === 'custom' && !!u.wallpaperData; }, clear: () => edUI(u => { u.wallpaper = 'wp0'; }) },
        { id: 'icons', label: '自定义桌面图标', reload: 1, has: () => { const h = J('homeLayout', {}); return !!(h && h.icons && Object.keys(h.icons).some(k => h.icons[k] && (h.icons[k].img || h.icons[k].text))); },
            clear: () => { const h = J('homeLayout', {}); if (h && h.icons) { Object.keys(h.icons).forEach(k => { const c = h.icons[k]; if (!c) return; delete c.img; delete c.text; if (!Object.keys(c).length) delete h.icons[k]; }); store.setItem('homeLayout', JSON.stringify(h)); } } },
        { id: 'deco', label: '气泡装饰', reload: 1, has: () => { const d = J('bubbleDeco', null); return !!(d && ((d.me && d.me.items && d.me.items.length) || (d.ai && d.ai.items && d.ai.items.length))); }, clear: () => store.removeItem('bubbleDeco') },
        { id: 'card', label: '卡片美化（转账 / 红包等）', reload: 1, has: () => Object.keys(J('cardStyles', {}) || {}).length > 0, clear: () => store.removeItem('cardStyles') },
        { id: 'chatbg', label: '聊天背景（颜色 / 图片）', reload: 1, has: () => !!(getUI().chatBg || store.getItem('chatBgAll')), clear: () => { edUI(u => { u.chatBg = null; }); store.removeItem('chatBgAll'); } }
    ];
    function backup() {
        const a = list(); a.unshift({ id: uid(), name: ('套用前自动备份 ' + (d => d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'))(new Date())).slice(0, 16), ts: Date.now(), snap: snapNow() });
        return put(a.slice(0, 30));
    }
    // 返回 null = 取消；否则 { keep: [id...], remember: bool }
    function askKeep(items, pref) {
        return new Promise((resolve) => {
            const kept = new Set((pref && pref.keep) || []);
            const rows = items.map(it => '<label class="mk-row" style="display:flex;align-items:center;gap:10px;padding:9px 2px;border-bottom:1px solid rgba(128,128,128,.15)"><input type="checkbox" data-id="' + it.id + '"' + (kept.has(it.id) ? ' checked' : '') + ' style="width:18px;height:18px;flex:none"><span style="flex:1;font-size:14px">' + esc(it.label) + '</span></label>').join('');
            const m = mask('<h3 class="dd-h">换主题：保留哪些？</h3><p class="dd-tip" style="margin:-4px 0 8px">打勾 = 保留你现在的；不打勾 = 恢复成新主题的默认。清掉之前会自动存一份到「我的主题」，随时能换回来。</p>'
                + '<div id="mkList">' + rows + '</div>'
                + '<label style="display:flex;align-items:center;gap:10px;padding:12px 2px 4px;font-size:13px"><input type="checkbox" id="mkRem" style="width:18px;height:18px;flex:none"' + (pref && pref.remember ? ' checked' : '') + '><span>记住这次的选择，以后换主题不再问（可在「我的主题」里改回来）</span></label>'
                + '<div class="dd-btns" style="margin-top:10px"><button id="mkAllKeep">全保留</button><button id="mkAllClear">全清掉</button></div>'
                + '<div class="dd-btns" style="margin-top:8px"><button id="mkNo">取消</button><button id="mkOk" class="pri">套用主题</button></div>');
            const boxes = () => Array.from(m.querySelectorAll('#mkList input[type=checkbox]'));
            let done = false; const fin = (v) => { if (done) return; done = true; m.remove(); resolve(v); };
            m.addEventListener('mousedown', (e) => { if (e.target === m) fin(null); });
            m.querySelector('#mkAllKeep').onclick = () => boxes().forEach(b => { b.checked = true; });
            m.querySelector('#mkAllClear').onclick = () => boxes().forEach(b => { b.checked = false; });
            m.querySelector('#mkNo').onclick = () => fin(null);
            m.querySelector('#mkOk').onclick = () => fin({ keep: boxes().filter(b => b.checked).map(b => b.dataset.id), remember: m.querySelector('#mkRem').checked });
        });
    }
    // 按选择清掉没打勾的；返回 { ok, cleared:[items] }
    function clearUnkept(items, keep) {
        const todo = items.filter(it => keep.indexOf(it.id) < 0);
        if (!todo.length) return { ok: true, cleared: [] };
        if (!backup()) return { ok: false, cleared: [] };   // 备份失败（空间不够）就不动，免得丢东西
        todo.forEach(it => { try { it.clear(); } catch (e) { } });
        return { ok: true, cleared: todo };
    }
    document.addEventListener('click', async (e) => {
        const el = e.target.closest && e.target.closest('.sty-card, .theme-dot'); if (!el) return;
        const m = (el.getAttribute('onclick') || '').match(/setTheme\('(\w+)'\)/); if (!m) return;
        let items = []; try { items = ITEMS.filter(it => { try { return it.has(); } catch (er) { return false; } }); } catch (er) { }
        if (!items.length) return;
        e.stopPropagation(); e.preventDefault();
        let pref = J(PREF, null), keep;
        if (pref && pref.remember && Array.isArray(pref.keep)) keep = pref.keep;
        else {
            const r = await askKeep(items, pref); if (!r) return;
            keep = r.keep; try { store.setItem(PREF, JSON.stringify({ keep: r.keep, remember: r.remember })); } catch (er) { }
        }
        const res = clearUnkept(items, keep); if (!res.ok) return;
        try { setTheme(m[1]); } catch (er) { }
        refreshAll();
        if (res.cleared.length) uiAlert('已套用，之前的装扮存在「我的主题」里了', 1800);
    }, true);
    window.MyThemes = { _items: ITEMS, _clear: clearUnkept, open: open, snapshot: snapNow, apply: applySnap };
    hook(); setTimeout(hook, 1500);
})();
