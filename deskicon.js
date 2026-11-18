/* deskicon.js —— 自定义「添加到桌面」的图标和名字（iPhone / 安卓都管）
 * 设置 → 屏幕与桌面 →「桌面图标 / 名字」：选一张图 → 自动裁成正方形 → 生成 iOS（apple-touch-icon）和安卓（manifest）要的几种尺寸。
 * 注意：系统只在「添加到桌面」那一刻读取图标。已经在桌面上的旧图标不会自己变，需要删掉后重新添加一次。 */
(function () {
    'use strict';
    var K = 'deskIcon';
    var DEF_NAME = '凛凛机';
    var blobUrl = '';
    function get() { try { var j = JSON.parse((window.store || localStorage).getItem(K) || 'null'); return j && typeof j === 'object' ? j : null; } catch (e) { return null; } }
    function put(v) { try { var s = window.store || localStorage; if (v) s.setItem(K, JSON.stringify(v)); else s.removeItem(K); } catch (e) { } }

    function link(rel, sizes) {
        var q = 'link[rel="' + rel + '"]' + (sizes ? '[sizes="' + sizes + '"]' : ''), l = document.querySelector(q);
        if (!l) { l = document.createElement('link'); l.rel = rel; if (sizes) l.setAttribute('sizes', sizes); document.head.appendChild(l); }
        return l;
    }
    function meta(name) {
        var m = document.querySelector('meta[name="' + name + '"]');
        if (!m) { m = document.createElement('meta'); m.name = name; document.head.appendChild(m); }
        return m;
    }
    // 把当前设置写进页面：iOS 读 apple 标签，安卓读 manifest（用 blob 现场生成一份，起始地址写成绝对地址）
    function apply() {
        var c = get(), name = (c && c.name) || DEF_NAME;
        try { meta('apple-mobile-web-app-title').setAttribute('content', name); } catch (e) { }
        if (!c) { if (blobUrl) restoreDefault(); return; }
        try {
            if (c && c.a) { link('apple-touch-icon').setAttribute('href', c.a); link('icon', '192x192').setAttribute('href', c.i192 || c.a); }
            var base = new URL('./', location.href).href;
            var icons = (c && c.i512) ? [
                { src: c.i192, sizes: '192x192', type: 'image/png', purpose: 'any' },
                { src: c.i512, sizes: '512x512', type: 'image/png', purpose: 'any' },
                { src: c.m512, sizes: '512x512', type: 'image/png', purpose: 'maskable' }
            ] : [
                { src: new URL('icons/icon-192.png', base).href, sizes: '192x192', type: 'image/png', purpose: 'any' },
                { src: new URL('icons/icon-512.png', base).href, sizes: '512x512', type: 'image/png', purpose: 'any' },
                { src: new URL('icons/maskable-512.png', base).href, sizes: '512x512', type: 'image/png', purpose: 'maskable' }
            ];
            var mf = { name: name, short_name: name.slice(0, 12), description: '我的小手机', lang: 'zh-CN', start_url: base, scope: base, id: base, display: 'standalone', orientation: 'portrait', background_color: '#f7f2f4', theme_color: '#f7f2f4', icons: icons };
            var u = URL.createObjectURL(new Blob([JSON.stringify(mf)], { type: 'application/manifest+json' }));
            link('manifest').setAttribute('href', u);
            if (blobUrl) { try { URL.revokeObjectURL(blobUrl); } catch (e) { } }
            blobUrl = u;
        } catch (e) { }
    }
    function restoreDefault() {
        try {
            link('apple-touch-icon').setAttribute('href', 'icons/apple-touch-icon.png');
            link('icon', '192x192').setAttribute('href', 'icons/icon-192.png');
            link('manifest').setAttribute('href', 'manifest.webmanifest');
            if (blobUrl) { try { URL.revokeObjectURL(blobUrl); } catch (e) { } blobUrl = ''; }
            meta('apple-mobile-web-app-title').setAttribute('content', DEF_NAME);
        } catch (e) { }
    }

    // 图片 → 正方形 PNG（居中裁剪填满；pad=安卓「自适应图标」要留的安全边）
    function draw(img, size, pad, bg) {
        var cv = document.createElement('canvas'); cv.width = cv.height = size; var cx = cv.getContext('2d');
        cx.fillStyle = bg || '#ffffff'; cx.fillRect(0, 0, size, size);   // iOS 不认透明，透明处会变黑，所以垫白底
        var inner = size * (1 - pad * 2), s = Math.min(img.width, img.height), sx = (img.width - s) / 2, sy = (img.height - s) / 2;
        cx.imageSmoothingQuality = 'high';
        cx.drawImage(img, sx, sy, s, s, (size - inner) / 2, (size - inner) / 2, inner, inner);
        return cv.toDataURL('image/png');
    }
    function build(img, bg) {
        return { a: draw(img, 180, 0, bg), i192: draw(img, 192, 0, bg), i512: draw(img, 512, 0, bg), m512: draw(img, 512, 0.1, bg) };
    }
    function loadImg(file) {
        return new Promise(function (res, rej) {
            var u = URL.createObjectURL(file), im = new Image();
            im.onload = function () { URL.revokeObjectURL(u); res(im); };
            im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('bad')); };
            im.src = u;
        });
    }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }

    function open() {
        if (document.getElementById('xdiSheet')) return;
        var host = document.querySelector('.phone') || document.body, c = get() || {}, draft = { a: c.a, i192: c.i192, i512: c.i512, m512: c.m512 }, bg = c.bg || '#ffffff';
        var ov = document.createElement('div'); ov.className = 'xth-ov'; ov.id = 'xdiSheet';
        ov.innerHTML = '<div class="xth-sheet"><h3>桌面图标 / 名字</h3>'
            + '<div class="xdi-pv"><img id="xdiImg" alt="" src="' + esc(draft.i192 || 'icons/icon-192.png') + '"><div class="xdi-sub">预览（系统会自己加圆角）</div></div>'
            + '<div class="xth-row"><span>图标</span><div class="xth-seg"><button type="button" id="xdiPick">选一张图</button><button type="button" id="xdiDef">恢复默认</button></div></div>'
            + '<div class="xth-row"><span>透明部分垫的底色</span><input type="color" id="xdiBg" value="' + esc(bg) + '"></div>'
            + '<div class="xth-row"><span>桌面上显示的名字</span><input type="text" id="xdiName" maxlength="12" placeholder="' + DEF_NAME + '" value="' + esc(c.name || '') + '" style="flex:1 1 auto;min-width:0;max-width:56%;padding:7px 9px;border-radius:10px;border:.5px solid var(--border-color,#ccc);background:var(--bg-color,#fff);color:var(--text-main,#333);font-size:16px"></div>'
            + '<p class="xth-hint">选图后会居中裁成正方形，同时给 iPhone 和安卓各生成需要的尺寸。<b>系统只在「添加到桌面」的那一刻读取图标和名字</b>：保存后，如果桌面上已经有旧的，要先把旧的删掉，再重新「添加到桌面」一次才会变。iPhone 请用 Safari，安卓请用 Chrome；安卓个别浏览器可能仍然显示旧图标。</p>'
            + '<input type="file" id="xdiFile" accept="image/*" style="display:none">'
            + '<div class="xth-foot"><button type="button" class="ghost" id="xdiCancel">取消</button><button type="button" id="xdiOk">保存</button></div></div>';
        host.appendChild(ov);
        var $ = function (s) { return ov.querySelector(s); }, srcImg = null;
        function rebuild() { if (!srcImg) return; var o = build(srcImg, bg); draft = o; $('#xdiImg').src = o.i192; }
        $('#xdiPick').onclick = function () { $('#xdiFile').click(); };
        $('#xdiFile').onchange = function (e) {
            var f = e.target.files && e.target.files[0]; if (!f) return;
            loadImg(f).then(function (im) { srcImg = im; rebuild(); }, function () { try { uiAlert('这张图读不出来，换一张试试'); } catch (x) { } });
            e.target.value = '';
        };
        $('#xdiBg').oninput = function (e) { bg = e.target.value; rebuild(); };
        $('#xdiDef').onclick = function () { srcImg = null; draft = {}; $('#xdiImg').src = 'icons/icon-192.png'; };
        var close = function () { ov.remove(); };
        $('#xdiCancel').onclick = close; ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
        $('#xdiOk').onclick = function () {
            var name = $('#xdiName').value.trim().slice(0, 12), has = !!draft.a;
            if (!has && !name) { put(null); restoreDefault(); } else { put({ a: draft.a, i192: draft.i192, i512: draft.i512, m512: draft.m512, name: name, bg: bg }); apply(); }
            try { uiAlert('已保存。要在桌面上看到新图标：先删掉旧的，再重新「添加到桌面」。', 4500); } catch (x) { }
            close();
        };
    }
    window.openDeskIconSheet = open;
    window.xsjDeskIcon = { get: get, apply: apply, url: function () { var c = get(); return (c && c.i192) || 'icons/icon-192.png'; } };

    var st = document.createElement('style');
    st.textContent = '.xdi-pv{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 0 10px;margin-bottom:6px}.xdi-pv img{width:84px;height:84px;border-radius:19px;object-fit:cover;box-shadow:0 4px 14px rgba(0,0,0,.18)}.xdi-sub{font-size:12px;opacity:.6}';
    document.head.appendChild(st);

    function build_row() {
        var anchor = document.querySelector('.cell-item[onclick*="xsjInstall"]'); if (!anchor || document.getElementById('deskIconRow')) return;
        var d = document.createElement('div'); d.className = 'cell-item'; d.id = 'deskIconRow'; d.style.cursor = 'pointer';
        d.innerHTML = '<span>桌面图标 / 名字（自己换图）</span><span style="opacity:.5">›</span>'; d.onclick = open;
        anchor.insertAdjacentElement('afterend', d);
    }
    function boot() { apply(); build_row(); }
    if (window.storeReady && window.storeReady.then) window.storeReady.then(boot, boot); else boot();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build_row);
})();
