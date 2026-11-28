/* notice.js —— 更新公告：主页「更新公告」图标（往期记录）+ 有新公告时打开小手机弹一次。
   公告内容在 changelog-data.js 里写。想自己测试弹窗：网址后面加 ?notice=1（不会清掉数据）。 */
(function () {
    'use strict';
    var SEEN = 'xsj_notice_seen', FORCE = /[?&]notice=1(&|$)/.test(location.search);
    var $ = function (id) { return document.getElementById(id); };
    var esc = function (s) { return (typeof escapeHtml === 'function') ? escapeHtml(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

    function list() {
        var a = window.XSJ_CHANGELOG;
        if (!Array.isArray(a)) return [];
        return a.filter(function (e) { return e && typeof e === 'object'; }).map(function (e) { var o = Object.assign({}, e); o.id = String(e.id || e.date || ''); return o; });
    }
    function rd(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function wr(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }

    var GROUPS = [['fix', '修复', 'Fixed'], ['add', '新增', 'New'], ['tweak', '优化', 'Polish']];
    function arr(v) { return Array.isArray(v) ? v.filter(function (x) { return String(x || '').trim(); }) : (v ? [String(v)] : []); }
    function sections(e) {
        return GROUPS.map(function (g) {
            var items = arr(e[g[0]]); if (!items.length) return '';
            return '<div class="nt-sec"><h4>' + g[1] + '<span class="nt-script">' + g[2] + '</span></h4><ul>' + items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>';
        }).join('');
    }

    // ---------- 桌面图标 + 公告页 ----------
    try {
        if (typeof allApps !== 'undefined' && allApps.indexOf('notice') < 0) allApps.push('notice');
        if (typeof HOME_APPS !== 'undefined' && !HOME_APPS.some(function (a) { return a.id === 'notice'; })) HOME_APPS.push({ id: 'notice', name: '更新公告', cls: 'notice-icon', face: '(•ᴗ•)', go: function () { openApp('notice'); } });
        if (typeof GLYPH !== 'undefined') GLYPH.notice = '<path d="M12 4.5a5 5 0 0 0-5 5v3.2L5.5 15.5h13L17 12.7V9.5a5 5 0 0 0-5-5z"/><path d="M10 18.5a2 2 0 0 0 4 0"/><path d="M18.5 4v2.5M17.25 5.25h2.5"/>';
    } catch (e) { }

    function ensure() {
        if ($('noticeApp')) return;
        var el = document.createElement('div'); el.id = 'noticeApp'; el.className = 'app-screen hidden'; el.style.position = 'absolute';
        el.innerHTML = '<div class="app-header"><button onclick="goHome()">‹ 返回</button><span>更新公告</span><span style="width:48px"></span></div><div class="scroll-area nt-body" id="ntBody"></div>';
        ($('callScreen') ? $('callScreen').parentElement : (document.querySelector('.phone') || document.body)).appendChild(el);
        new MutationObserver(function () { if (!el.classList.contains('hidden')) render(); }).observe(el, { attributes: true, attributeFilter: ['class'] });
    }
    function render() {
        var b = $('ntBody'); if (!b) return;
        var L0 = list(), latest = L0[0], L = L0.filter(function (e) { return e.pin; }).concat(L0.filter(function (e) { return !e.pin; })), h = '<div class="nt-head"><div class="nt-orn" aria-hidden="true">⋆ ˚ ♡ ˚ ⋆</div><div class="nt-script">Update Notes</div><div class="nt-face">( ˘ω˘ ) ᶻᶻ</div></div>';
        if (!L.length) h += '<div class="nt-empty">还没有更新公告 ( •̥́ ˍ •̀ )</div>';
        L.forEach(function (e, i) {
            h += '<div class="nt-entry' + (e === latest || (latest && e.id === latest.id) ? ' nt-latest' : '') + '"><div class="nt-meta"><span class="nt-date">' + esc(e.date || e.id) + '</span>' + (e.pin ? '<span class="nt-tag">置顶</span>' : '') + (latest && e.id === latest.id ? '<span class="nt-tag">最新</span>' : '') + '</div>' +
                (e.title ? '<h3 class="nt-title">' + esc(e.title) + '</h3>' : '') + sections(e) + (e.note ? '<div class="nt-note">' + esc(e.note) + '</div>' : '') + '</div>';
        });
        if (L.length) h += '<div class="nt-end nt-script" aria-hidden="true">with love, Rinrin</div>';
        h += '<div style="text-align:center;font-size:11px;opacity:.45;margin:10px 0 18px">当前版本 ' + esc(window.XSJ_VER || '') + '</div>';
        b.innerHTML = h;
        if (latest) wr(SEEN, latest.id);   // 进公告页 = 看过最新一条了
    }
    function mount() { try { ensure(); } catch (e) { } }
    mount(); setTimeout(mount, 800);

    // ---------- 更新弹窗 ----------
    function popup(e) {
        if ($('ntPop')) return;
        var host = document.querySelector('.phone') || document.body, L = list();
        var m = document.createElement('div'); m.className = 'nt-pop'; m.id = 'ntPop';
        m.innerHTML = '<div class="nt-card" role="dialog" aria-modal="true"><div class="nt-scroll">' +
            '<div class="nt-orn" aria-hidden="true">⋆ ˚ ♡ ˚ ⋆</div><div class="nt-script nt-big" aria-hidden="true">Update Notes</div>' +
            '<h2 class="nt-ptitle">' + esc(e.title || '更新公告') + '</h2><div class="nt-pdate">' + esc(e.date || e.id) + '</div>' +
            sections(e) + (e.note ? '<div class="nt-note">' + esc(e.note) + '</div>' : '') +
            (L.length > 1 ? '<div class="nt-more">往期更新都在主页的「更新公告」里 (˶ᵔ ᵕ ᵔ˶)</div>' : '') +
            '</div><div class="nt-foot"><button type="button" class="nt-btn" id="ntOk">知道啦</button>' +
            (L.length > 1 ? '<button type="button" class="nt-link" id="ntHist">查看往期更新</button>' : '') + '</div></div>';
        host.appendChild(m);
        function close(cb) { wr(SEEN, e.id); m.classList.add('nt-out'); setTimeout(function () { if (m.parentNode) m.parentNode.removeChild(m); if (cb) cb(); }, 350); }
        m.querySelector('#ntOk').onclick = function () { close(); };
        var hb = m.querySelector('#ntHist'); if (hb) hb.onclick = function () { close(function () { try { openApp('notice'); } catch (x) { } }); };
        requestAnimationFrame(function () { requestAnimationFrame(function () { m.classList.add('nt-in'); }); });
    }

    function decide() {
        var L = list(); if (!L.length) return;
        var latest = L[0];
        if (!FORCE && rd(SEEN) === latest.id) return;
        // 全新用户（还没用过、也没有角色）：只看使用须知，不弹公告，直接把当前这条记成已读
        var fresh = false; try { fresh = !FORCE && rd(SEEN) == null && rd('xsj_welcome_v1') !== '1' && typeof getChars === 'function' && getChars().length === 0; } catch (x) { }
        if (fresh) { wr(SEEN, latest.id); return; }
        function go() { setTimeout(function () { if (!document.getElementById('wlMask')) popup(latest); else document.addEventListener('xsj-welcome-done', function () { setTimeout(function () { popup(latest); }, 500); }, { once: true }); }, 900); }
        // 使用须知还没确认的老用户：先看须知，确认后再看公告
        if (rd('xsj_welcome_v1') !== '1' && !FORCE) document.addEventListener('xsj-welcome-done', function () { setTimeout(function () { popup(latest); }, 600); }, { once: true });
        else go();
    }
    function ready() { return document.documentElement.classList.contains('app-ready'); }
    if (ready()) decide();
    else { var mo = new MutationObserver(function () { if (ready()) { mo.disconnect(); decide(); } }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); }
})();
