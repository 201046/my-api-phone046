/* v2.9：设置页的「状态栏 / 屏幕适配 / 添加到桌面」+ 注册离线缓存 */
(function () {
    'use strict';
    var $ = function (i) { return document.getElementById(i); };
    function g(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function s(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
    function apply() { try { if (window.xsjApplyView) window.xsjApplyView(); } catch (e) { } }

    // ---- 设置项 ----
    function init() {
        var t = $('sbToggle');
        if (t) { t.checked = g('xsj_sb') !== 'off'; t.addEventListener('change', function () { s('xsj_sb', t.checked ? 'on' : 'off'); apply(); }); }
        var v = $('viewModeSel');
        if (v) { v.value = g('xsj_view') || 'auto'; v.addEventListener('change', function () { s('xsj_view', v.value); apply(); }); }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

    // ---- 添加到桌面 ----
    var deferred = null;
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
    window.addEventListener('appinstalled', function () { deferred = null; });

    function standalone() {
        try { return !!(navigator.standalone || window.matchMedia('(display-mode: standalone)').matches); } catch (e) { return false; }
    }
    function sheet(title, html) {
        var phone = document.querySelector('.phone'); if (!phone) return;
        var old = phone.querySelector('.pwa-mask'); if (old) old.remove();
        var m = document.createElement('div'); m.className = 'pwa-mask';
        m.innerHTML = '<div class="pwa-sheet"><img class="pwa-ic" src="' + (window.xsjDeskIcon ? xsjDeskIcon.url() : 'icons/icon-192.png') + '" alt=""><h3>' + title + '</h3>' + html + '<button type="button">知道了</button></div>';
        m.addEventListener('click', function (ev) { if (ev.target === m || ev.target.tagName === 'BUTTON') m.remove(); });
        phone.appendChild(m);
    }
    window.xsjInstall = function () {
        var ua = navigator.userAgent || '';
        var ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
        var inApp = /MicroMessenger|QQ\/|Weibo|DingTalk|Alipay|Line\//i.test(ua);
        if (standalone()) { sheet('已经在桌面里打开啦', '<p>现在就是从桌面图标进来的，全屏使用中～</p>'); return; }
        if (!/^https?:$/.test(location.protocol)) { sheet('需要用网址打开', '<p>现在是直接打开的本地文件，浏览器不允许添加到桌面。把小手机放到网页上（比如 GitHub Pages），再用手机浏览器打开那个网址，就可以添加了。</p>'); return; }
        if (deferred) {
            var d = deferred; deferred = null;
            try { d.prompt(); } catch (e) { }
            return;
        }
        if (inApp) { sheet('先用浏览器打开', '<p>微信 / QQ 等软件里打开的页面不能添加到桌面。</p><p>请点右上角「…」→「在浏览器打开」（iPhone 用 Safari，安卓用 Chrome / 系统浏览器），再回到这里点一次「添加到桌面」。</p>'); return; }
        if (ios) { sheet('添加到桌面（iPhone / iPad）', '<p>1. 用 <b>Safari</b> 打开小手机（其他浏览器请点它的分享 / 菜单按钮）</p><p>2. 点底部的 <b>分享按钮</b>（方框加向上箭头）</p><p>3. 往下找到 <b>「添加到主屏幕」</b>，点右上角「添加」</p><p>之后从桌面图标打开，就是没有地址栏的全屏小手机。</p>'); return; }
        sheet('添加到桌面（安卓）', '<p>点浏览器右上角的 <b>「⋮」菜单</b> → <b>「添加到主屏幕」</b>或<b>「安装应用」</b>。</p><p>如果菜单里没有，请换成 Chrome / Edge / 系统浏览器再试，并确认是用 https 网址打开的。</p>');
    };

    // ---- 离线兜底缓存（网络优先，不会拿到旧版本） ----
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
        window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { }); });
    }
})();

// ---- 键盘弹出：输入框被键盘盖住 / 打字看不到 ----
// 新版 Chrome / Edge 会自己缩小页面（index.html 里已声明）；iOS、各种内置浏览器不会，这里按"可视区域"手动对齐。
(function () {
    'use strict';
    var vv = window.visualViewport, root = document.documentElement;
    var inp = document.getElementById('userInput');
    function hint() { var i = document.getElementById('userInput'); if (i && !i.getAttribute('enterkeyhint')) i.setAttribute('enterkeyhint', 'send'); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hint); else hint();
    if (!vv) return;
    var raf = 0, wasKb = false;
    function toBottom() {
        var app = document.getElementById('chatRoomApp'), box = document.getElementById('chatBox');
        if (app && box && !app.classList.contains('hidden')) box.scrollTop = box.scrollHeight;
    }
    // iOS 26 起，键盘上方那条「∧ ∨ ✓」是浮在页面上的玻璃条，不算进 visualViewport 的高度，
    // 结果输入栏正好被它盖住（看得到聊天、看不到输入框）。检测到 iOS 26+ 就把手机再往上抬一条的高度。
    // 想手动调：在浏览器控制台执行 localStorage.setItem('xsj_kblift','0') 关闭 / '60' 改成 60px（改完重新打开页面）。
    var isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    function kbLift() {
        try { var o = localStorage.getItem('xsj_kblift'); if (o !== null && o !== '' && !isNaN(+o)) return Math.max(0, Math.min(120, +o)); } catch (e) { }
        if (!isIOS) return 0;
        try { return window.CSS && CSS.supports && CSS.supports('anchor-name', '--a') ? 56 : 0; } catch (e) { return 0; }   // 支持 CSS 锚点定位 = Safari 26+
    }
    function fit() {
        raf = 0;
        var kb = root.classList.contains('xfull') && (window.innerHeight - vv.height) > 120;
        if (kb) {
            root.style.setProperty('--vvh', Math.round(vv.height) + 'px');
            root.style.setProperty('--vvt', Math.round(vv.offsetTop) + 'px');
            root.style.setProperty('--kb-acc', kbLift() + 'px');
        }
        if (kb !== wasKb) { wasKb = kb; root.classList.toggle('kb', kb); if (kb) { toBottom(); setTimeout(toBottom, 120); } }
    }
    function sched() { if (!raf) raf = requestAnimationFrame(fit); }
    vv.addEventListener('resize', sched);
    vv.addEventListener('scroll', sched);
    window.addEventListener('orientationchange', function () { setTimeout(sched, 250); });
})();

// ---- 世界书导入：选不到文件时的备用办法 ----
(function () {
    'use strict';
    var $ = function (i) { return document.getElementById(i); };
    function init() {
        var f = $('wbImportFile'), any = $('wbImportAnyBtn'), pb = $('wbPasteBtn'), box = $('wbPasteBox'), go = $('wbPasteGo');
        if (any && f) any.addEventListener('click', function () {
            // 部分手机（如 ColorOS）在「只选文档」时选择器异常；临时放开成任意类型再弹出选择器
            var old = f.getAttribute('accept'); f.setAttribute('accept', '*/*'); f.click(); f.setAttribute('accept', old);
        });
        if (pb && box) pb.addEventListener('click', function () { box.classList.toggle('hidden'); });
        if (go) go.addEventListener('click', async function () {
            var text = $('wbPasteText'), nm = $('wbPasteName');
            var t = (text.value || '').trim(); if (!t) { uiAlert('先把文字粘贴进来'); return; }
            var name = (nm.value || '').trim() || '粘贴的世界书';
            go.disabled = true;
            try {
                var books = await parseWorldFile(new File([t], name.replace(/[\\/:*?"<>|]/g, '_') + '.txt', { type: 'text/plain' }));
                if (!books.length) return;
                var ws = getWorlds(), last = null;
                books.forEach(function (b) { last = { id: 'world_' + Date.now() + Math.random().toString(36).slice(2, 5), name: String(b.name || name).slice(0, 20), data: b.data }; ws.push(last); });
                if (!saveWorlds(ws)) return;
                renderWBList(); text.value = ''; nm.value = ''; box.classList.add('hidden');
                if (books.length === 1) openWorldEdit(last.id);
                uiAlert('已导入 ' + books.length + ' 本世界书' + (books.length === 1 ? '，共 ' + ((last.data.entries || []).length) + ' 条词条，可以检查后再绑定角色。' : '。') + (window.wbSkipNote ? wbSkipNote() : ''));
            } catch (err) { uiAlert('导入失败：' + (err && err.message || err)); }
            finally { go.disabled = false; }
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

// ---- 键盘弹出时收起微信底栏（v83）：不依赖 visualViewport 的高度差（resizes-content 下它恒为 0），
//      直接看「触屏设备上有没有输入框在聚焦」 ----
(function () {
    'use strict';
    var root = document.documentElement, t = 0;
    var touch = false;
    try { touch = window.matchMedia('(pointer:coarse)').matches || ('ontouchstart' in window); } catch (e) { }
    if (!touch) return;
    function isText(el) {
        if (!el || !el.tagName) return false;
        if (el.isContentEditable) return true;
        if (el.tagName === 'TEXTAREA') return true;
        if (el.tagName !== 'INPUT') return false;
        return !/^(checkbox|radio|range|color|button|submit|file|image|reset)$/i.test(el.type || 'text');
    }
    function sync() { root.classList.toggle('tkb', isText(document.activeElement)); }
    document.addEventListener('focusin', function () { clearTimeout(t); sync(); }, true);
    document.addEventListener('focusout', function () { clearTimeout(t); t = setTimeout(sync, 200); }, true);
    window.addEventListener('pagehide', function () { root.classList.remove('tkb'); });
})();
