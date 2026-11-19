/* csstpl.js —— CSS 模板片段（v167）
   · 主题 → 高级 → 自定义 CSS：「📋 模板片段」，点一块加一块，已经去掉注释、可以直接改数值
   · 微信专用 CSS 弹窗里也有同样的按钮（微信那边会自动只作用在微信里）
   · 每条规则都带 !important：主题（奶油 / 暗色等）的选择器更具体，不加会被盖住
   · 想加新片段：在下面 GLOBAL / WX 数组里照着写一条就行 */
(function () {
    'use strict';
    var $ = function (id) { return document.getElementById(id); };
    var I = '!important';

    // [名字, 一句话说明, CSS]
    var GLOBAL = [
        ['主题色 / 背景色（全站）', '改这里，全站一起变', ':root{--theme-color:#ff8fab ' + I + ';--bg-color:#f7f4f5 ' + I + ';--card-bg:#ffffff ' + I + ';--text-sub:#9a9aa2 ' + I + '}'],
        ['聊天气泡颜色 / 圆角 / 字号', '我的、对方的气泡一次改', ':root{--my-bubble:#ff8fab ' + I + ';--my-bubble-text:#ffffff ' + I + ';--ai-bubble:#ffffff ' + I + ';--ai-bubble-text:#1a1a1e ' + I + ';--bubble-radius:18px ' + I + ';--chat-font:15px ' + I + '}'],
        ['锁屏时间', '字号、粗细、颜色', '.lock-time{font-size:90px ' + I + ';font-weight:200 ' + I + ';color:#ffffff ' + I + '}'],
        ['锁屏日期', '字号、颜色', '.lock-date{font-size:16px ' + I + ';color:#ffffff ' + I + ';opacity:.9}'],
        ['锁屏小组件', '毛玻璃 + 圆角', '.lock-widget{background:rgba(255,255,255,.25) ' + I + ';border-radius:22px ' + I + ';backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}'],
        ['状态栏', '文字颜色；想藏电量数字就把下一行打开', '.status-bar{color:#ffffff ' + I + '}\n/* .sb-pct{display:none ' + I + '} */'],
        ['页面顶栏毛玻璃', '各个 App 顶部那条', '.app-header{background:rgba(255,255,255,.55) ' + I + ';backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}'],
        ['桌面图标', '圆角 + 阴影', '#desktop .app-icon .icon-bg{border-radius:22px ' + I + ';box-shadow:0 4px 12px rgba(0,0,0,.15) ' + I + '}'],
        ['桌面图标文字', '字号、粗细、颜色', '#desktop .app-icon span{font-size:12px ' + I + ';font-weight:600 ' + I + ';color:#ffffff ' + I + '}'],
        ['Dock 栏', '半透明毛玻璃', '#desktop .dock{background:rgba(255,255,255,.25) ' + I + ';border-radius:28px ' + I + ';backdrop-filter:blur(14px) ' + I + ';-webkit-backdrop-filter:blur(14px) ' + I + '}'],
        ['情侣卡片', '渐变背景', '#desktop .hw-us{background:linear-gradient(135deg,#ffd6e0,#e3d4ff) ' + I + ';border-radius:28px ' + I + '}'],
        ['我发的气泡', '渐变色', '.message.user-message .bubble{background:linear-gradient(135deg,#ff9aae,#ffc3a0) ' + I + ';color:#ffffff ' + I + ';border-radius:18px ' + I + '}'],
        ['TA 的气泡', '颜色、圆角', '.message.ai-message .bubble{background:#ffffff ' + I + ';color:#1a1a1e ' + I + ';border-radius:18px ' + I + '}'],
        ['气泡下面的时间', '字号、淡一点', '.bubble-time{font-size:10px ' + I + ';opacity:.6 ' + I + '}'],
        ['聊天输入栏', '半透明底', '.input-area{background:rgba(255,255,255,.7) ' + I + '}']
    ];

    // 微信专用 CSS 会自动加上「只在微信里」的范围，这里直接写普通选择器
    var WX = [
        ['我的气泡', '渐变色', '.user-message .bubble{background:linear-gradient(135deg,#ff9aae,#ffc3a0) ' + I + ';color:#ffffff ' + I + ';border-radius:18px ' + I + '}'],
        ['TA 的气泡', '颜色、圆角', '.ai-message .bubble{background:#ffffff ' + I + ';color:#1a1a1e ' + I + ';border-radius:18px ' + I + '}'],
        ['聊天头像', '圆角（50% 是圆形）', '.avatar-small{border-radius:50% ' + I + '}'],
        ['聊天区背景', '纯色背景', '#chatBox{background:#f6f3f5 ' + I + '}'],
        ['底部标签栏', '半透明毛玻璃', '#wechatTabs{background:rgba(255,255,255,.8) ' + I + ';backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}'],
        ['聊天列表', '背景色', '#chatList{background:#ffffff ' + I + '}'],
        ['顶栏', '毛玻璃', '.app-header{background:rgba(255,255,255,.55) ' + I + ';backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}']
    ];

    function mark(name) { return '/* ▼ ' + name + ' */'; }
    function block(b) { return mark(b[0]) + '\n' + b[2] + '\n'; }

    // 完整注释模板：每块都包在注释里，插入后界面不会变；想用哪块，去掉那一行的注释符号
    function fullTemplate(list) {
        var h = '/* 默认 CSS 模板：每一块都先注释掉了，所以插入后界面不会变。\n   想用哪一块：把那一行开头和结尾的注释符号删掉，再改里面的颜色 / 数字，会立刻生效。\n   写坏了界面乱掉：网址后面加 ?nocss=1 打开，就会临时关掉。 */\n';
        return h + '\n' + list.map(function (b) {
            return mark(b[0]) + '\n' + b[2].split('\n').map(function (l) { return /^\s*\/\*/.test(l) ? l : '/* ' + l + ' */'; }).join('\n');
        }).join('\n\n') + '\n';
    }

    function store() { try { return window.store || localStorage; } catch (e) { return null; } }
    function tipOnce(key, msg) {
        var s = store(); try { if (s && s.getItem(key)) return; if (s) s.setItem(key, '1'); } catch (e) { }
        if (window.uiAlert) window.uiAlert(msg, 2600);
    }

    function addTo(ta, text, label) {
        if (!ta) return false;
        if (ta.value.indexOf(mark(label)) >= 0) { if (window.uiAlert) window.uiAlert('「' + label + '」已经加过了，往下翻就能找到', 1800); return false; }
        ta.value = (ta.value.trim() ? ta.value.replace(/\s+$/, '') + '\n\n' : '') + text.replace(/\s+$/, '') + '\n';
        ta.dispatchEvent(new Event('input', { bubbles: true }));   // 走原来的保存 + 生效
        try { ta.scrollTop = ta.scrollHeight; } catch (e) { }
        return true;
    }

    function injectStyle() {
        if ($('cssTplStyle')) return;
        var st = document.createElement('style'); st.id = 'cssTplStyle';
        st.textContent = '.ctp-mask{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.4);display:flex;align-items:flex-end;justify-content:center}'
            + '.ctp-sheet{width:100%;max-width:520px;max-height:78%;display:flex;flex-direction:column;background:var(--card-bg,#fff);color:var(--theme-dark,#1a1a1e);border-radius:20px 20px 0 0;padding:14px 14px calc(14px + env(safe-area-inset-bottom,0px));box-sizing:border-box}'
            + '.ctp-sheet h3{font-size:16px;margin:0 0 4px}.ctp-sheet p{font-size:12px;opacity:.65;margin:0 0 10px;line-height:1.5}'
            + '.ctp-list{overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1}'
            + '.ctp-row{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--border-color,#ececf0)}'
            + '.ctp-row div{flex:1;min-width:0}.ctp-row b{display:block;font-size:14px}.ctp-row small{display:block;font-size:11px;opacity:.6;margin-top:2px}'
            + '.ctp-row button,.ctp-foot button{border:0;border-radius:14px;padding:7px 14px;font-size:13px;background:var(--theme-color,#ff8fab);color:#fff;flex:none}'
            + '.ctp-row button.done{opacity:.45}'
            + '.ctp-foot{display:flex;gap:8px;margin-top:10px}.ctp-foot button{flex:1;padding:10px}.ctp-foot button.sec{background:rgba(128,128,128,.18);color:inherit}';
        document.head.appendChild(st);
    }

    function openPicker(opts) {   // opts: {title, list, ta(), full}
        injectStyle();
        var old = $('ctpMask'); if (old) old.remove();
        var m = document.createElement('div'); m.id = 'ctpMask'; m.className = 'ctp-mask';
        m.innerHTML = '<div class="ctp-sheet"><h3>' + opts.title + '</h3><p>点「加入」，这一块就会放到输入框最后面，已经生效，直接改里面的颜色 / 数字就行。</p><div class="ctp-list">'
            + opts.list.map(function (b, i) { return '<div class="ctp-row"><div><b>' + b[0] + '</b><small>' + b[1] + '</small></div><button data-i="' + i + '">加入</button></div>'; }).join('')
            + '</div><div class="ctp-foot"><button class="sec" id="ctpFull">放一份带注释的完整模板</button><button id="ctpOk">完成</button></div></div>';
        (document.querySelector('.phone') || document.body).appendChild(m);
        m.addEventListener('click', function (e) {
            if (e.target === m || e.target.id === 'ctpOk') { m.remove(); return; }
            if (e.target.id === 'ctpFull') {
                var ta = opts.ta(); if (!ta) return;
                if (ta.value.indexOf('默认 CSS 模板') >= 0) { window.uiAlert && window.uiAlert('完整模板已经放过了', 1600); return; }
                addTo(ta, fullTemplate(opts.list), '完整模板'); tipOnce('cssTplTip2', '已放好～想用哪一块，删掉那一行开头和结尾的注释符号再改数值'); return;
            }
            var b = e.target.closest('[data-i]'); if (!b) return;
            var it = opts.list[+b.dataset.i]; if (addTo(opts.ta(), block(it), it[0])) { b.textContent = '已加入'; b.classList.add('done'); tipOnce('cssTplTip1', '已加入～直接改里面的颜色 / 数字就行，写坏了网址后面加 ?nocss=1 能临时关掉'); }
        });
    }

    // 全局自定义 CSS 按钮（事件委托，不怕按钮被主题页重新摆放）
    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('#uiCssTplBtn'); if (!b) return;
        openPicker({ title: '📋 自定义 CSS 模板片段', list: GLOBAL, ta: function () { return $('uiCssText'); } });
    });

    // 微信专用 CSS 弹窗：出现时在输入框上面放一个入口
    function hookWx() {
        var ta = $('wxTa'); if (!ta || $('wxTplBtn')) return;
        var b = document.createElement('button'); b.type = 'button'; b.id = 'wxTplBtn'; b.className = 'btn-secondary';
        b.textContent = '📋 模板片段（点一块加一块）'; b.style.cssText = 'width:100%;margin:6px 0';
        b.onclick = function () { openPicker({ title: '📋 微信专用 CSS 模板片段', list: WX, ta: function () { return $('wxTa'); } }); };
        ta.parentNode.insertBefore(b, ta);
    }
    try { new MutationObserver(hookWx).observe(document.body, { childList: true, subtree: true }); } catch (e) { }
    hookWx();

    window.CssTpl = { global: GLOBAL, wx: WX, fullTemplate: fullTemplate, openPicker: openPicker };
})();
