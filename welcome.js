/* welcome.js —— 首次进入的欢迎弹窗：App 加载完成后弹出一次，勾选确认才能进入；确认后写入标记，之后不再出现。
   想让大家重新确认（比如改了要求）：把下面 VER 改成 v2。
   想自己测试：地址后面加 ?welcome=1 就会再弹一次（不会清掉你的数据）。 */
(function () {
    'use strict';
    var VER = 'v1', KEY = 'xsj_welcome_' + VER;
    var FORCE = /[?&]welcome=1(&|$)/.test(location.search);

    function seen() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
    function mark() { try { localStorage.setItem(KEY, '1'); } catch (e) { } }

    if (!FORCE && seen()) return;

    var FEATS = ['微信聊天', '广场动态', '地图足迹', '外卖淘宝', '塔罗测一测', '飞行棋', '专属小窝', '经期记录', '相册', '同人小说', '自定义主题'];
    var HTML =
        '<div class="wl-card" role="dialog" aria-modal="true" aria-labelledby="wlTitle">' +
        '<div class="wl-scroll">' +
        '<i class="wl-cn wl-cn1" aria-hidden="true">✧</i><i class="wl-cn wl-cn2" aria-hidden="true">⋆</i>' +
        '<div class="wl-orn" aria-hidden="true">⋆ ˚ ♡ ˚ ⋆</div>' +
        '<div class="wl-script wl-brand" aria-hidden="true">Rinrin</div>' +
        '<h2 class="wl-title" id="wlTitle">使用须知</h2>' +
        '<div class="wl-face">( ˘ω˘ ) ᶻᶻ</div>' +

        '<div class="wl-req">' +
        '<p class="wl-req-h">使用要求<span class="wl-script">Notice</span></p>' +
        '<ul>' +
        '<li>需要具备自主接入 API 的能力<small>需自行准备并填写 API，凛凛机本身不提供</small></li>' +
        '<li>仅限成年女性使用<small>年满 18 周岁</small></li>' +
        '</ul>' +
        '</div>' +

        '<div class="wl-sec"><h3>关于凛凛机<span class="wl-script">About</span></h3>' +
        '<p>欢迎每一位宝宝 (˶ᵔ ᵕ ᵔ˶)<br>' +
        '凛凛机是一台纯前端的小手机，由 <b>HTML + CSS + JavaScript</b> 编写，不用安装，浏览器打开就能用，数据保存在你自己的设备里。</p></div>' +

        '<div class="wl-sec"><h3>小功能<span class="wl-script">Features</span></h3>' +
        '<p>' + FEATS.join('、') + '……还有更多等你慢慢发现</p></div>' +

        '<div class="wl-sec"><h3>添加到桌面<span class="wl-script">Install</span></h3>' +
        '<p>可以通过网站把凛凛机添加到手机桌面，像 App 一样全屏使用，更方便 ( •̀ᴗ•́ )<br>' +
        '<b>iPhone</b>：Safari 点「分享」→「添加到主屏幕」<br>' +
        '<b>安卓</b>：浏览器菜单 →「添加到主屏幕」或「安装应用」</p></div>' +

        '<div class="wl-sec"><h3>联系制作者<span class="wl-script">Contact</span></h3>' +
        '<p>有任何 bug 或建议，都可以随时联系 (ง ˙ᴗ˙)ว<br>' +
        '<span class="wl-qq">QQ：2178366051</span></p></div>' +

        '<div class="wl-sign wl-script" aria-hidden="true">with love, Rinrin</div>' +
        '<div class="wl-orn wl-orn-b" aria-hidden="true">˚ ⋆ ♡ ⋆ ˚</div>' +
        '</div>' +

        '<div class="wl-foot">' +
        '<label class="wl-check"><input type="checkbox" id="wlCk">' +
        '<span class="wl-box"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg></span>' +
        '<span class="wl-txt">我已阅读上述内容，并确认满足以上使用要求</span></label>' +
        '<button type="button" class="wl-btn" id="wlGo" aria-disabled="true">进入凛凛机</button>' +
        '<div class="wl-hint" id="wlHint"></div>' +
        '</div></div>';

    function show() {
        if (document.getElementById('wlMask')) return;
        var host = document.querySelector('.phone') || document.body;
        var m = document.createElement('div');
        m.className = 'wl-mask'; m.id = 'wlMask'; m.innerHTML = HTML;
        host.appendChild(m);

        var ck = m.querySelector('#wlCk'), go = m.querySelector('#wlGo'), hint = m.querySelector('#wlHint'), card = m.querySelector('.wl-card');
        function sync() {
            go.setAttribute('aria-disabled', ck.checked ? 'false' : 'true');
            hint.textContent = ck.checked ? '' : '勾选后才能进入哦 ˚ᵕ˚';
        }
        ck.addEventListener('change', sync);
        go.addEventListener('click', function () {
            if (!ck.checked) {
                hint.textContent = '请先勾选上方的确认框';
                card.classList.remove('wl-shake'); void card.offsetWidth; card.classList.add('wl-shake');
                return;
            }
            mark();
            try { document.dispatchEvent(new Event('xsj-welcome-done')); } catch (x) { }
            m.classList.add('wl-out');
            setTimeout(function () { if (m.parentNode) m.parentNode.removeChild(m); }, 450);
        });
        // 点遮罩、按 Esc 都不能关：必须勾选并点按钮
        m.addEventListener('click', function (e) { if (e.target === m) { card.classList.remove('wl-shake'); void card.offsetWidth; card.classList.add('wl-shake'); } });
        m.addEventListener('keydown', function (e) { if (e.key === 'Escape') e.preventDefault(); });
        sync();
        requestAnimationFrame(function () { requestAnimationFrame(function () { m.classList.add('wl-in'); }); });
    }

    // 等小手机加载完（启动遮罩揭开 = html 上出现 app-ready）再弹，稍等一下让桌面先露出来
    function ready() { return document.documentElement.classList.contains('app-ready'); }
    function arm() {
        if (ready()) { setTimeout(show, 500); return; }
        var mo = new MutationObserver(function () {
            if (ready()) { mo.disconnect(); setTimeout(show, 700); }
        });
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arm); else arm();
})();
