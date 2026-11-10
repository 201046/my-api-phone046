/* bootcfg.js —— 「加载动画」的设置面板（动画本体在 index.html 里，由 #bootCover 负责）。
 * 默认开启，可以在「设置 → 加载动画」里关掉，或改标题 / 副标题 / 颜色 / 最短停留时间。
 * 配置存在 localStorage 的 xsj_bootcfg，页面一打开就能同步读到。 */
(function () {
    'use strict';
    var KEY = 'xsj_bootcfg', DEF_COLOR = '#e8a0b8';
    function cfg() { return window.__bcCfg ? window.__bcCfg() : { on: 1, title: 'Rinrin', sub: 'my little phone', color: '', tx: 1, min: 1.5, faces: [], font: 'chorus' }; }
    function save(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); return true; } catch (e) { return false; } }
    function g(i) { return document.getElementById(i); }

    // 预览：用启动时存下的原始模板，在小手机上盖一层，播完自动消失，点一下可以提前关掉
    function preview() {
        try {
            if (document.getElementById('bootCover') && !document.getElementById('bootCover').classList.contains('pv')) return;   // 正在启动，不用预览
            var old = document.getElementById('bootCover'); if (old) old.remove();
            if (!window.__bcHTML || !window.__bcApply || !window.__bcDrive) return;
            var host = document.querySelector('.phone') || document.body, w = document.createElement('div'); w.innerHTML = window.__bcHTML;
            var c = w.firstChild; c.classList.add('pv'); c.removeAttribute('aria-hidden');
            var G = cfg(); window.__bcApply(c, G); host.appendChild(c);
            var D = window.__bcDrive(c), t0 = Date.now(), dur = Math.max(1800, G.min * 1000), ti = null, gone = false;
            function close() { if (gone) return; gone = true; clearInterval(ti); c.classList.add('out'); setTimeout(function () { try { c.remove(); } catch (e) {} }, 520); }
            c.addEventListener('click', close);
            ti = setInterval(function () { var p = Math.min(1, (Date.now() - t0) / dur); if (p >= 1) { D.set(1); clearInterval(ti); setTimeout(close, 1100); } else D.set(p * .95); }, 100);
        } catch (e) {}
    }
    window.__bootPreview = preview;

    function injectSettings() {
        try {
            var app = document.getElementById('settingsApp'); if (!app) return; var area = app.querySelector('.scroll-area'); if (!area || document.getElementById('lcSet')) return;
            var box = document.createElement('div'); box.id = 'lcSet';
            box.innerHTML = '<p class="section-title">加载动画</p>'
                + '<div class="cell-group"><div class="cell-item"><span>打开小手机时显示加载动画</span><input type="checkbox" id="lcOn" class="ios-switch"></div>'
                + '<div class="cell-item"><span>显示进度文字</span><input type="checkbox" id="lcTx" class="ios-switch"></div></div>'
                + '<p class="hint-line">默认开启。关掉后，加载时只显示一块和主题同色的底色，不会露出没加载完的页面。下次打开生效。</p>'
                + '<div class="lc-lab">标题</div><input id="lcTitle" type="text" maxlength="12" placeholder="Rinrin" class="input-text">'
                + '<div class="lc-lab">标题字体</div><select id="lcFont" class="input-text"><option value="chorus">内置花体（离线，默认）</option><option value="pinyon">Pinyon Script（在线，接近正式花体）</option><option value="great">Great Vibes（在线）</option><option value="allura">Allura（在线）</option><option value="alex">Alex Brush（在线）</option><option value="pari">Parisienne（在线）</option><option value="saint">Mrs Saint Delafield（在线，签名体）</option><option value="sys">系统花体（苹果设备自带）</option></select>'
                + '<input id="lcSub" type="text" maxlength="24" placeholder="副标题，如：my little phone（可空）" class="input-text">'
                + '<div class="lc-row"><label>颜色<input type="color" id="lcColor"></label><label><input type="checkbox" id="lcFollow">跟随主题色</label></div>'
                + '<div class="lc-lab">颜文字（每行一个，依次是：睡醒 / 开机 / 布置 / 快好了 / 完成；留空用默认）</div><textarea id="lcFaces" rows="5" class="input-text" style="height:auto;font-family:inherit" placeholder="( ˘ω˘ ) ᶻᶻ&#10;(•ᴗ•)&#10;(˶ᵔ ᵕ ᵔ˶)&#10;(ง ˙ᴗ˙)ว&#10;つ ♡ ⊂"></textarea>'
                + '<div class="lc-lab">最短停留时间</div><div class="lc-chips" id="lcMin"><button data-v="0">不等待</button><button data-v="1.5">1.5 秒</button><button data-v="2.5">2.5 秒</button><button data-v="4">4 秒</button></div>'
                + '<div class="lc-row" style="margin-top:8px"><button class="btn-secondary" id="lcPrev" style="margin:0">预览</button><button class="btn-secondary" id="lcReset" style="margin:0">恢复默认</button></div>';
            var ref = area.querySelector('.section-title'); while (ref && ref.parentNode !== area) ref = ref.parentNode; area.insertBefore(box, ref || area.firstChild);
            var minV = null;
            function fill() {
                var c = cfg(); g('lcOn').checked = !!c.on; g('lcTx').checked = !!c.tx; g('lcTitle').value = c.title; g('lcFont').value = c.font || 'chorus'; g('lcSub').value = c.sub;
                g('lcColor').value = c.color || DEF_COLOR; g('lcFollow').checked = !c.color; minV = c.min; g('lcFaces').value = (c.faces || []).join('\n');
                g('lcMin').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', +b.dataset.v === c.min); });
            }
            function upd() {
                save({ on: g('lcOn').checked ? 1 : 0, tx: g('lcTx').checked ? 1 : 0, title: g('lcTitle').value.trim() || 'Rinrin', font: g('lcFont').value, sub: g('lcSub').value.trim(),
                    color: g('lcFollow').checked ? '' : g('lcColor').value, min: minV, faces: g('lcFaces').value.split('\n').slice(0, 5).map(function (x) { return x.trim().slice(0, 20); }) });
            }
            ['lcOn', 'lcTx', 'lcFont', 'lcTitle', 'lcSub', 'lcFollow', 'lcFaces'].forEach(function (i) { g(i).oninput = g(i).onchange = upd; });
            g('lcColor').oninput = g('lcColor').onchange = function () { g('lcFollow').checked = false; upd(); };
            g('lcMin').querySelectorAll('button').forEach(function (b) { b.onclick = function () { minV = +b.dataset.v; g('lcMin').querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); upd(); }; });
            g('lcPrev').onclick = function () { upd(); preview(); };
            g('lcReset').onclick = function () { try { localStorage.removeItem(KEY); } catch (e) {} fill(); };
            fill();
        } catch (e) {}
    }
    document.addEventListener('DOMContentLoaded', injectSettings); setTimeout(injectSettings, 1500); setTimeout(injectSettings, 4000);
})();
