/* v54.js —— 全局壁纸：给所有 App 页面（微信聊天列表下面那片空白、设置、角色卡……）铺一张背景图
 *
 * 只新增，不改原有数据结构：
 *   - 存储：gwpMode（off / desktop / custom）、gwpVeil（遮罩 0~85）、gwpData（上传的图），三个独立的 key，
 *     滑块只改 gwpVeil，不会反复重写那张大图；
 *   - 生效：只给 <html> 打 gwp-on 标记 + 设两个 CSS 变量（--gwp、--gwp-veil），样式全在 v53.css；
 *   - 聊天室（有自己的聊天背景）、塔罗 / 航班 / 游戏等自带配色的页面不受影响；
 *   - 出任何错只影响本功能（全部 try/catch 包住），关掉就和以前完全一样。 */
(function () {
    'use strict';
    if (window.__gwp) return; window.__gwp = 1;
    var $ = function (id) { return document.getElementById(id); };
    var K_MODE = 'gwpMode', K_VEIL = 'gwpVeil', K_DATA = 'gwpData', DEF_VEIL = 45;
    var rd = function (k) { try { return store.getItem(k); } catch (e) { return null; } };
    var wr = function (k, v) { try { if (v == null) store.removeItem(k); else store.setItem(k, String(v)); return true; } catch (e) { return false; } };

    function cfg() {
        var m = rd(K_MODE), d = rd(K_DATA), v = parseInt(rd(K_VEIL), 10);
        if (m !== 'desktop' && m !== 'custom') m = 'off';
        if (m === 'custom' && !d) m = 'off';   // 选了「自己的图」但图丢了 → 当作关闭，不会出现空白背景
        if (!isFinite(v)) v = DEF_VEIL;
        return { mode: m, data: d || null, veil: Math.max(0, Math.min(85, v)) };
    }
    function imgUrl(d) { try { return typeof blobUrlOf === 'function' ? blobUrlOf(d) : d; } catch (e) { return d; } }

    function apply() {
        var c = cfg(), h = document.documentElement, st = h.style, on = c.mode !== 'off';
        if (on) {
            st.setProperty('--gwp', c.mode === 'custom' ? 'url("' + imgUrl(c.data) + '")' : 'var(--wallpaper)');
            st.setProperty('--gwp-veil', c.veil + '%');
        } else { st.removeProperty('--gwp'); st.removeProperty('--gwp-veil'); }
        h.classList.toggle('gwp-on', on);
    }

    function paintUI() {
        var c = cfg(), seg = $('gwpMode'), pv = $('gwpPreview'), rg = $('gwpVeil'), vl = $('gwpVeilVal'), clr = $('gwpClear'), up = $('gwpUpload');
        if (seg) Array.prototype.forEach.call(seg.children, function (b) { b.classList.toggle('on', b.dataset.v === c.mode); });
        if (pv) {
            if (c.mode === 'custom') { pv.style.backgroundImage = 'url("' + c.data + '")'; pv.textContent = ''; }
            else if (c.mode === 'desktop') { pv.style.backgroundImage = 'var(--wallpaper)'; pv.textContent = ''; }
            else { pv.style.backgroundImage = 'none'; pv.textContent = '未设置（页面保持原来的纯色底）'; }
        }
        if (rg && document.activeElement !== rg) rg.value = c.veil;
        if (vl) vl.textContent = c.veil;
        if (clr) clr.style.display = (c.mode !== 'off' || rd(K_DATA)) ? '' : 'none';
        if (up) up.textContent = rd(K_DATA) ? '换一张全局壁纸' : '上传全局壁纸';
    }
    function refresh() { apply(); paintUI(); }

    function bind() {
        var seg = $('gwpMode'); if (!seg || seg.__gwp) return; seg.__gwp = 1;
        seg.addEventListener('click', function (e) {
            var b = e.target.closest('button[data-v]'); if (!b) return;
            var v = b.dataset.v;
            if (v === 'custom' && !rd(K_DATA)) { var f = $('gwpFile'); if (f) f.click(); return; }   // 还没传过图：先选图，选好了才切换
            wr(K_MODE, v); refresh();
        });
        var up = $('gwpUpload'), f = $('gwpFile');
        if (up && f) up.addEventListener('click', function () { f.click(); });
        if (f) f.addEventListener('change', function (e) {
            var file = e.target.files && e.target.files[0]; if (!file) return;
            var done = function (data) { if (!data) return; wr(K_DATA, data); wr(K_MODE, 'custom'); refresh(); };
            try { readImageCompressed(file, done, 1400); } catch (err) { try { uiAlert('这张图读取失败，换一张试试'); } catch (_) { } }
            e.target.value = '';
        });
        var rg = $('gwpVeil');
        if (rg) rg.addEventListener('input', function () { wr(K_VEIL, rg.value); apply(); var vl = $('gwpVeilVal'); if (vl) vl.textContent = rg.value; });
        var clr = $('gwpClear');
        if (clr) clr.addEventListener('click', async function () {
            var ok = true; try { ok = await uiConfirm('清除全局壁纸吗？（页面会恢复成原来的纯色底）'); } catch (_) { }
            if (!ok) return; wr(K_MODE, null); wr(K_DATA, null); refresh();
        });
    }

    /* 别的功能（换主题 / 导入主题包 / 恢复美化设置）会重新跑 applyUI：跟着再确认一次，防止变量被清掉 */
    try {
        var _a = window.applyUI;
        if (typeof _a === 'function' && !_a.__gwp) {
            var w = function () { var r = _a.apply(this, arguments); try { apply(); } catch (e) { } return r; };
            w.__gwp = 1; window.applyUI = w;
        }
    } catch (e) { }

    try { bind(); refresh(); } catch (e) { try { console.warn('v53 全局壁纸初始化失败：', e); } catch (_) { } }
})();
