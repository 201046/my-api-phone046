/* svg-guard.js —— 兜底：任何地方如果把图标的 SVG 代码当成「文字」显示出来了（例如 <svg ...><path .../></svg>），
   自动把它换回真正的图标。只处理「整段文字就是 SVG 代码」的情况，聊天气泡 / 输入框 / 代码块里的文字一律不动。 */
(function () {
    'use strict';
    if (window.__svgGuard) return; window.__svgGuard = 1;
    const SKIP = 'textarea,input,pre,code,script,style,[contenteditable="true"],[data-no-svg-guard],.message,.chat-message,.msg,.bubble';
    const FULL = /^\s*(?:<svg[\s>][\s\S]*?<\/svg>\s*)+$/i;
    function clean(svg) {
        svg.querySelectorAll('script,foreignObject,iframe,object,embed').forEach((n) => n.remove());
        [svg].concat(Array.from(svg.querySelectorAll('*'))).forEach((n) => {
            Array.from(n.attributes).forEach((a) => { if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) n.removeAttribute(a.name); });
        });
    }
    function fix(tn) {
        try {
            const d = tn.nodeValue; if (!d || d.length < 12 || d.indexOf('<svg') < 0 || !FULL.test(d)) return;
            const p = tn.parentNode; if (!p || (p.closest && p.closest(SKIP))) return;
            const t = document.createElement('template'); t.innerHTML = d.trim();
            const nodes = Array.from(t.content.childNodes).filter((n) => n.nodeType === 1 && n.tagName.toLowerCase() === 'svg');
            if (!nodes.length) return;
            nodes.forEach(clean);
            const frag = document.createDocumentFragment(); nodes.forEach((n) => frag.appendChild(n));
            p.replaceChild(frag, tn);
        } catch (e) { }
    }
    function scan(root) {
        if (!root) return;
        if (root.nodeType === 3) { fix(root); return; }
        if (root.nodeType !== 1 && root.nodeType !== 11) return;
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), list = [];
        while (w.nextNode()) { const n = w.currentNode; if (n.nodeValue && n.nodeValue.indexOf('<svg') >= 0) list.push(n); }
        list.forEach(fix);
    }
    let q = [], sched = false;
    function flush() { sched = false; const a = q; q = []; a.forEach(scan); }
    function push(n) { q.push(n); if (!sched) { sched = true; (window.requestAnimationFrame || setTimeout)(flush); } }
    function start() {
        const root = document.body || document.documentElement; if (!root) return;
        scan(root);
        new MutationObserver((ms) => {
            ms.forEach((m) => {
                if (m.type === 'characterData') push(m.target);
                else m.addedNodes.forEach((n) => { if (n.nodeType === 3 || n.nodeType === 1) push(n); });
            });
        }).observe(root, { childList: true, subtree: true, characterData: true });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
