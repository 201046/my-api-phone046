/* mythemes.js —— 我的主题：把当前整套装扮（主题色/壁纸/气泡/气泡装饰/桌面布局…）存成多套，想用哪套点一下就换 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const KEYS = ['themeMode', 'themeColor', 'homeWidgetStyle', 'homeIconStyle', 'uiSettings', 'chatStyle', 'chatBgAll', 'chatBgDim', 'bubbleDeco', 'homeLayout', 'customCss', 'customCssOff', 'cssSnippets', 'cssVars'];
    const LS = 'myThemes';
    const list = () => { try { const a = JSON.parse(store.getItem(LS) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
    const put = (a) => { try { store.setItem(LS, JSON.stringify(a)); return true; } catch (e) { uiAlert('保存失败：存储空间不够了（壁纸/素材太大的话可以先删掉几套不用的主题）'); return false; } };
    const snapNow = () => { const s = {}; KEYS.forEach(k => { const v = store.getItem(k); if (v != null) s[k] = v; }); return s; };
    const same = (a, b) => KEYS.every(k => (a[k] == null ? null : a[k]) === (b[k] == null ? null : b[k]));
    const uid = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    function applySnap(s) {
        KEYS.forEach(k => { if (s[k] == null) store.removeItem(k); else store.setItem(k, s[k]); });
        try { store.setItem('themeVer', '4'); } catch (e) { }
        try { applyMode(store.getItem('themeMode') || 'cream'); setAccent(store.getItem('themeColor') || THEMES.cream); } catch (e) { }
        [() => applyUI(), () => applyCustomCss(), () => renderUIControls(), () => applyChatBg(), () => window.Doodle && Doodle.applyBubbles(), () => renderHome(), () => markStyle()].forEach(f => { try { f(); } catch (e) { } });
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
            + '<div class="dd-btns"><button id="mtNew" class="pri">＋ 把现在的装扮存为新主题</button></div><div class="dd-btns" style="margin-top:8px"><button id="mtImp">导入主题文件</button><button id="mtX">关闭</button></div><input type="file" id="mtFile" accept=".json,application/json" hidden>');
        const box = m.querySelector('#mtList');
        const draw = () => {
            const a = list(), now = snapNow();
            box.innerHTML = a.length ? a.map(t => '<div class="mt-card' + (same(t.snap, now) ? ' on' : '') + '" data-id="' + t.id + '">' + swatch(t.snap)
                + '<div class="mt-info"><b>' + esc(t.name) + (same(t.snap, now) ? '<em>使用中</em>' : '') + '</b><small>' + new Date(t.ts).toLocaleDateString() + ' 保存</small>'
                + '<div class="mt-ops"><button data-a="use" class="pri">使用</button><button data-a="upd">用现在的覆盖</button><button data-a="ren">改名</button><button data-a="exp">导出</button><button data-a="del" class="del">删除</button></div></div></div>').join('')
                : '<p class="dd-empty" style="padding:14px 4px">还没有存过主题。先去把美化调成喜欢的样子，再点下面的按钮存起来～</p>';
        };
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
        f.onchange = () => {
            const file = f.files && f.files[0]; if (!file) return; const r = new FileReader();
            r.onload = () => { try { const j = JSON.parse(r.result); const snap = j.snap || j; if (!snap || typeof snap !== 'object' || !KEYS.some(k => snap[k] != null)) throw new Error('不是主题文件'); const s = {}; KEYS.forEach(k => { if (snap[k] != null) s[k] = String(snap[k]); }); const a = list(); a.unshift({ id: uid(), name: String(j.name || file.name.replace(/\.json$/i, '')).slice(0, 16), ts: Date.now(), snap: s }); if (put(a)) uiAlert('已导入', 1200); draw(); } catch (e) { uiAlert('导入失败：' + e.message); } f.value = ''; };
            r.readAsText(file);
        };
        m.querySelector('#mtX').onclick = () => m.remove();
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
    function overrides() {
        const o = [];
        try { if ((store.getItem('customCss') || '').trim() && store.getItem('customCssOff') !== '1') o.push('自定义 CSS'); } catch (e) { }
        try { const v = JSON.parse(store.getItem('cssVars') || '{}'); if (v && Object.keys(v).length) o.push('自定义变量'); } catch (e) { }
        try { const a = JSON.parse(store.getItem('cssSnippets') || '[]'); if (Array.isArray(a) && a.some(x => x && x.on !== false && x.css)) o.push('CSS 片段'); } catch (e) { }
        try { const u = getUI(); if (u.myBubble || u.aiBubble) o.push('气泡颜色'); if (u.lockColor) o.push('锁屏文字颜色'); } catch (e) { }
        return o;
    }
    function clearOverrides() {
        const a = list(); a.unshift({ id: uid(), name: ('套用前自动备份 ' + (d => d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'))(new Date())).slice(0, 16), ts: Date.now(), snap: snapNow() }); put(a.slice(0, 30));
        store.removeItem('customCss'); store.removeItem('cssVars');
        try { const sn = JSON.parse(store.getItem('cssSnippets') || '[]'); if (Array.isArray(sn)) store.setItem('cssSnippets', JSON.stringify(sn.map(x => Object.assign({}, x, { on: false })))); } catch (e) { }
        try { const u = getUI(); u.myBubble = null; u.aiBubble = null; u.lockColor = null; saveUI(u); } catch (e) { }
    }
    document.addEventListener('click', async (e) => {
        const el = e.target.closest && e.target.closest('.sty-card, .theme-dot'); if (!el) return;
        const m = (el.getAttribute('onclick') || '').match(/setTheme\('(\w+)'\)/); if (!m) return;
        const o = overrides(); if (!o.length) return;
        e.stopPropagation(); e.preventDefault();
        const pick = await uiChoose('你现在开着：' + o.join('、') + '。\n这些会盖住内置主题，所以点了看起来「没反应」。要先清掉再套用吗？（会先自动存一份到「我的主题」，随时能换回来）', [{ label: '清掉并套用', v: 'clear', primary: true }, { label: '保留，只改主题色', v: 'keep' }, { label: '取消', v: 'no' }]);
        if (pick === 'no' || !pick) return;
        if (pick === 'clear') clearOverrides();
        try { setTheme(m[1]); } catch (er) { }
        [() => applyCustomCss(), () => applyUI(), () => renderUIControls(), () => applyChatBg()].forEach(f => { try { f(); } catch (er) { } });
        if (pick === 'clear') uiAlert('已套用，之前的自定义存在「我的主题」里了', 1800);
    }, true);
    window.MyThemes = { open: open, snapshot: snapNow, apply: applySnap };
    hook(); setTimeout(hook, 1500);
})();
