/* reset-look.js —— 恢复初始装扮（v125）
   位置：主题 App 最底部「恢复初始 / 对齐图标」。
   ① 恢复初始装扮：把美化（主题色 / 壁纸 / 桌面布局 / 聊天外观 / 字体 / 自定义 CSS）一键还原成刚装好时的样子。
      只动「美化」，不会动：聊天记录、角色、世界书、接口设置、日程 / 回忆 等数据，也不会删「我的主题」里存过的主题。
      清之前会先把现在的装扮自动存一份到「我的主题」，后悔了点「使用」就能换回来。
   ② 一键对齐图标：把所有页的图标和组件位置清掉，重新排成整齐的格子（修图标错位用）。 */
(function () {
    'use strict';
    var $ = function (id) { return document.getElementById(id); };
    var esc = function (s) { return (typeof escapeHtml === 'function') ? escapeHtml(String(s)) : String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var J = function (k, d) { try { var v = JSON.parse(store.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };

    // 每一组里是哪些存储项（只有「美化」，没有任何聊天 / 角色 / 接口数据）
    var GROUPS = [
        { id: 'theme', label: '主题与配色', sub: '整体风格、主题色、桌面壁纸、锁屏样式、图标风格',
            keys: ['themeMode', 'themeColor', 'themeVer', 'uiSettings', 'homeIconStyle', 'homeWidgetStyle', 'themeKeepPref'] },
        { id: 'home', label: '桌面布局与图标', sub: '图标 / 组件位置、自定义图标、文件夹、桌面花体',
            keys: ['homeLayout', 'homeLayoutBackup', 'homeLayoutBeforeBento', 'hartPlate', 'deskFont'] },
        { id: 'chat', label: '聊天外观', sub: '聊天风格、背景、气泡装饰、卡片美化、头像显示方式',
            keys: ['chatStyle', 'chatBgAll', 'chatBgDim', 'chatLook', 'chatAvMode', 'bubbleDeco', 'cardStyles'] },
        { id: 'font', label: '字体', sub: '恢复成系统默认字体（导入过的字体文件还在，随时能再选）',
            keys: ['appFont', 'xsj_font', 'xsj_fontsrc', 'xsj_fontpend', 'xsj_font_bad'] },
        { id: 'css', label: '自定义 CSS', sub: '粘贴的 CSS、CSS 片段、自定义变量',
            keys: ['customCss', 'customCssOff', 'cssSnippets', 'cssVars'] }
    ];

    function mask(html) {
        var m = document.createElement('div'); m.className = 'dd-mask';
        m.innerHTML = '<div class="dd-sheet">' + html + '</div>';
        m.addEventListener('mousedown', function (e) { if (e.target === m) m.remove(); });
        (document.querySelector('.phone') || document.body).appendChild(m); return m;
    }

    // 清之前先把现在的装扮存进「我的主题」；存不下就不动，免得丢东西
    function backup() {
        try {
            var snap = (window.MyThemes && MyThemes.snapshot) ? MyThemes.snapshot() : null;
            if (!snap) return true;     // 没有「我的主题」模块就跳过备份
            var a = J('myThemes', []); if (!Array.isArray(a)) a = [];
            var d = new Date(), t = ('恢复初始前备份 ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0')).slice(0, 16);
            a.unshift({ id: 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: t, ts: Date.now(), snap: snap });
            store.setItem('myThemes', JSON.stringify(a.slice(0, 30)));
            return true;
        } catch (e) { return false; }
    }

    function wipe(keys) {
        keys.forEach(function (k) {
            try { store.removeItem(k); } catch (e) { }
            try { localStorage.removeItem(k); } catch (e) { }
        });
    }

    function openReset() {
        var rows = GROUPS.map(function (g) {
            return '<label style="display:flex;align-items:flex-start;gap:10px;padding:10px 2px;border-bottom:1px solid rgba(128,128,128,.15)">' +
                '<input type="checkbox" data-g="' + g.id + '" checked style="width:18px;height:18px;flex:none;margin-top:2px">' +
                '<span style="flex:1;font-size:14px;line-height:1.4">' + esc(g.label) + '<br><small style="opacity:.6;font-size:12px">' + esc(g.sub) + '</small></span></label>';
        }).join('');
        var m = mask('<h3 class="dd-h">恢复初始装扮</h3>' +
            '<p class="dd-tip" style="margin:-4px 0 8px">打勾的部分会恢复成刚装好时的样子。聊天记录、角色、世界书、接口设置都不会动，「我的主题」里存的主题也还在。恢复前会先把现在的装扮自动存一份到「我的主题」，后悔了随时能换回来。</p>' +
            '<div id="rsList">' + rows + '</div>' +
            '<div class="dd-btns" style="margin-top:10px"><button id="rsNo">取消</button><button id="rsOk" class="pri">恢复初始</button></div>');
        var boxes = function () { return Array.prototype.slice.call(m.querySelectorAll('#rsList input[type=checkbox]')); };
        m.querySelector('#rsNo').onclick = function () { m.remove(); };
        m.querySelector('#rsOk').onclick = function () {
            var pick = boxes().filter(function (b) { return b.checked; }).map(function (b) { return b.dataset.g; });
            if (!pick.length) { uiAlert('还没有勾选要恢复的内容', 1400); return; }
            if (!backup()) { uiAlert('存储空间不够，没法先备份，所以什么都没动。可以先到「我的主题」删掉几套不用的再试', 3200); return; }
            var keys = []; GROUPS.forEach(function (g) { if (pick.indexOf(g.id) >= 0) keys = keys.concat(g.keys); });
            wipe(keys);
            try { store.flush && store.flush(); } catch (e) { }
            m.remove();
            uiAlert('已恢复，正在重新载入…', 1600);
            setTimeout(function () { location.reload(); }, 700);   // 重新载入最干净：所有样式、壁纸、字体都按初始状态重新生成
        };
    }

    // 一键对齐：所有页的图标和组件位置清掉，按顺序重新排成整齐的格子
    function alignAll() {
        Promise.resolve(uiConfirm('把所有页的图标和组件重新排成整齐的格子吗？（会清掉你手动摆过的位置，图标和组件本身不会少）')).then(function (ok) {
            if (!ok) return;
            var h = getHome();
            h.items.forEach(function (i) { delete i.gr; delete i.gc; delete i.fx; delete i.fy; delete i.chk; });
            h.mcpFix = 1;
            saveHome(h); try { store.flush && store.flush(); } catch (e) { }
            renderHome();
            uiAlert('已对齐', 1200);
        });
    }

    function hook() {
        var app = $('themeApp'); if (!app || $('rsBox')) return;
        var sa = app.querySelector('.scroll-area'); if (!sa) return;
        var box = document.createElement('div'); box.id = 'rsBox'; box.style.cssText = 'margin:18px 0 26px';
        box.innerHTML = '<p class="dd-tip" style="margin:0 0 8px;opacity:.7;font-size:12px">美化弄乱了？图标错位了？</p>' +
            '<button id="rsAlignBtn" class="btn-secondary" style="width:100%;margin-bottom:8px">图标错位 · 一键对齐</button>' +
            '<button id="rsLookBtn" class="btn-secondary" style="width:100%">恢复初始装扮（美化重置）</button>';
        sa.appendChild(box);
        $('rsAlignBtn').onclick = alignAll; $('rsLookBtn').onclick = openReset;
    }

    window.XsjReset = { open: openReset, alignAll: alignAll };
    hook(); [800, 2500, 5000].forEach(function (t) { setTimeout(hook, t); });
    // 主题页如果被重新搭建，按钮丢了就补回来
    try { var app = $('themeApp'); if (app) new MutationObserver(function () { if (!$('rsBox')) hook(); }).observe(app, { childList: true, subtree: false }); } catch (e) { }
})();
