/* v48.js —— 「＋」面板浮在输入框正上方（按输入框实际位置算，键盘 / 安全区变化都不会错位） */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    function place() {
        const app = $('chatRoomApp'), p = $('attachPanel'), ia = app && app.querySelector('.input-area');
        if (!p || !ia || p.classList.contains('hidden')) return;
        const a = app.getBoundingClientRect(), i = ia.getBoundingClientRect();
        p.style.bottom = Math.max(8, Math.round(a.bottom - i.top + 8)) + 'px';
    }
    function init() {
        const p = $('attachPanel'); if (!p) return;
        new MutationObserver(() => { place(); setTimeout(place, 120); }).observe(p, { attributes: true, attributeFilter: ['class'] });
        window.addEventListener('resize', place);
        if (window.visualViewport) window.visualViewport.addEventListener('resize', place);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
