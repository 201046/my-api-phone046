/* storage-info.js —— 设置 → 通用 → 「储存空间」（v125）
   看小手机占了多少、浏览器还给它留了多少，以及哪些数据最占地方。
   数字来自浏览器自己的估算（navigator.storage.estimate），不是精确值；iOS 上「可用」是浏览器给这个网站划的额度，不等于手机剩余容量。 */
(function () {
    'use strict';
    var $ = function (id) { return document.getElementById(id); };
    var esc = function (s) { return (typeof escapeHtml === 'function') ? escapeHtml(String(s)) : String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

    var NAMES = {
        cfiles: '文件记录（聊天里发的文件）',
        characters: '角色与聊天记录', allMoments: '朋友圈', worldbook: '世界书', worldbooks: '世界书', worldbookData: '世界书', worldbookGlobal: '世界书',
        uiSettings: '壁纸与界面设置', homeLayout: '桌面布局与自定义图标', myThemes: '我的主题', stickers: '表情包', myAvatarData: '我的头像',
        contacts: '通讯录', groups: '群聊', customFonts: '导入字体清单', cardStyles: '卡片美化', bubbleDeco: '气泡装饰', homelandChar: '小家园',
        forumHotList: '广场热帖', xhData: '小红书数据', mapCityCache: '地图缓存', weatherCache: '天气缓存', swTrCache: '翻译缓存', customCss: '自定义 CSS', wxCss: '微信专用 CSS', wxCssPresets: '微信 CSS 多套方案'
    };

    function fmt(b) {
        if (b == null || isNaN(b)) return '—';
        if (b < 1024) return Math.round(b) + ' B';
        if (b < 1048576) return (b / 1024).toFixed(b < 10240 ? 1 : 0) + ' KB';
        if (b < 1073741824) return (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' MB';
        return (b / 1073741824).toFixed(2) + ' GB';
    }
    function sizeOf(s) { try { return new Blob([s]).size; } catch (e) { return String(s).length * 2; } }

    // 小手机自己存的数据（store 里的键值）：按键统计
    function kvStats() {
        var rows = [], total = 0;
        try {
            for (var i = 0; i < store.length; i++) {
                var k = store.key(i); if (k == null || k === '__migrated') continue;
                var v = store.getItem(k); if (v == null) continue;
                var n = sizeOf(k) + sizeOf(v); total += n;
                rows.push({ k: k, n: n });
            }
        } catch (e) { }
        // 同名（比如几个世界书键）合并显示
        var by = {};
        rows.forEach(function (r) {
            var nm = NAMES[r.k] || (/^cfile_/.test(r.k) ? '聊天里发的文件内容' : /^tg_|^cstkf_/.test(r.k) ? '一起听 / 其他记录' : r.k);
            by[nm] = (by[nm] || 0) + r.n;
        });
        var list = Object.keys(by).map(function (k) { return { name: k, n: by[k] }; }).sort(function (a, b) { return b.n - a.n; });
        return { total: total, list: list };
    }

    function bar(pct, warn) {
        return '<div style="height:10px;border-radius:6px;background:rgba(128,128,128,.18);overflow:hidden;margin:8px 0 6px">' +
            '<div style="height:100%;width:' + Math.max(1, Math.min(100, pct)).toFixed(1) + '%;border-radius:6px;background:' + (warn ? '#e0607e' : 'var(--theme-color,#ff8fab)') + '"></div></div>';
    }

    function paint() {
        var box = $('stoBody'); if (!box) return;
        box.innerHTML = '<p class="hint-line" style="margin:6px 2px">正在计算…</p>';
        var est = (navigator.storage && navigator.storage.estimate) ? navigator.storage.estimate() : Promise.resolve(null);
        var per = (navigator.storage && navigator.storage.persisted) ? navigator.storage.persisted().catch(function () { return null; }) : Promise.resolve(null);
        Promise.all([est.catch(function () { return null; }), per]).then(function (r) {
            var e = r[0], persisted = r[1], kv = kvStats(), h = '';
            if (e && e.usage != null) {
                var used = e.usage, quota = e.quota || 0, left = quota ? Math.max(0, quota - used) : null, pct = quota ? used / quota * 100 : 0;
                h += '<div style="display:flex;justify-content:space-between;align-items:baseline;margin:6px 2px 0"><b style="font-size:20px">' + fmt(used) + '</b><span style="font-size:12px;opacity:.65">' + (quota ? '共约 ' + fmt(quota) : '') + '</span></div>';
                if (quota) h += bar(pct, pct > 80);
                h += '<div style="display:flex;justify-content:space-between;font-size:12.5px;margin:0 2px 4px"><span>已用 ' + pct.toFixed(pct < 10 ? 1 : 0) + '%</span><span>还剩约 ' + fmt(left) + '</span></div>';
                if (quota && pct > 80) h += '<p class="hint-line" style="color:#e0607e;margin:4px 2px">空间快满了：建议先到「数据备份」导出一份，再清理不用的数据（语音收藏、壁纸、不用的主题）。</p>';
                var other = Math.max(0, used - kv.total);
                h += '<div class="bs-lab" style="font-size:12px;color:var(--text-sub);margin:12px 2px 4px">都用在哪了（估算）</div>';
                var rows = kv.list.slice(0, 8).map(function (x) { return [x.name, x.n]; });
                var rest = kv.list.slice(8).reduce(function (a, x) { return a + x.n; }, 0); if (rest > 0) rows.push(['其他小数据', rest]);
                if (other > 0) rows.push(['语音 / 字体 / 图片 / 离线缓存等', other]);
                var mx = rows.reduce(function (a, x) { return Math.max(a, x[1]); }, 1);
                h += rows.map(function (x) {
                    return '<div style="margin:6px 2px"><div style="display:flex;justify-content:space-between;font-size:13px"><span>' + esc(x[0]) + '</span><span style="opacity:.7">' + fmt(x[1]) + '</span></div>' +
                        '<div style="height:4px;border-radius:3px;background:rgba(128,128,128,.14);margin-top:3px"><div style="height:100%;width:' + Math.max(2, x[1] / mx * 100).toFixed(1) + '%;border-radius:3px;background:var(--theme-color,#ff8fab);opacity:.7"></div></div></div>';
                }).join('');
                if (persisted != null) h += '<p class="hint-line" style="margin:10px 2px 0">' + (persisted ? '已向浏览器申请「持久保存」，一般不会被系统自动清掉。' : '浏览器还没批准「持久保存」，空间紧张时系统有可能清掉数据，建议定期导出备份。') + '</p>';
            } else {
                h += '<p class="hint-line" style="margin:6px 2px">这个浏览器不支持查询剩余空间。小手机自己存的数据约 <b>' + fmt(kv.total) + '</b>。</p>';
                h += kv.list.slice(0, 8).map(function (x) { return '<div style="display:flex;justify-content:space-between;font-size:13px;margin:5px 2px"><span>' + esc(x.name) + '</span><span style="opacity:.7">' + fmt(x.n) + '</span></div>'; }).join('');
            }
            box.innerHTML = h;
        });
    }

    // 只清「离线缓存」（页面文件的副本），不碰聊天数据；下次联网打开会自动重新下载
    function clearCache() {
        Promise.resolve(uiConfirm('清理离线缓存吗？只会删掉页面文件的副本，聊天、角色、设置都不受影响。下次打开需要联网重新下载。')).then(function (ok) {
            if (!ok) return;
            var p = (window.caches && caches.keys) ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }) : Promise.resolve();
            p.then(function () { uiAlert('已清理', 1200); paint(); }, function () { uiAlert('清理失败', 1400); });
        });
    }

    function inject() {
        try {
            var app = $('settingsApp'); if (!app || $('stoSet')) return;
            var area = app.querySelector('.scroll-area'); if (!area) return;
            var box = document.createElement('div'); box.id = 'stoSet';
            box.innerHTML = '<p class="section-title">储存空间</p><div id="stoBody"></div>' +
                '<div class="bk-row" style="margin-top:10px"><button class="btn-secondary" id="stoRef" style="margin:0">重新计算</button><button class="btn-secondary" id="stoClr" style="margin:0">清理离线缓存</button></div>' +
                '<p class="hint-line">数字是浏览器的估算，不是精确值。「还剩」是浏览器分给小手机的额度，不等于手机的剩余容量。</p>';
            var ref = area.querySelector('.section-title'); while (ref && ref.parentNode !== area) ref = ref.parentNode;
            area.insertBefore(box, ref || area.firstChild);
            $('stoRef').onclick = paint; $('stoClr').onclick = clearCache;
            paint();
        } catch (e) { }
    }

    // 每次打开设置都刷新一次数字
    try {
        var obs = new MutationObserver(function () { var a = $('settingsApp'); if (a && !a.classList.contains('hidden')) paint(); });
        var a0 = $('settingsApp'); if (a0) obs.observe(a0, { attributes: true, attributeFilter: ['class'] });
    } catch (e) { }
    window.XsjStorage = { paint: paint };
    inject(); setTimeout(inject, 1500); setTimeout(inject, 4000);
})();
