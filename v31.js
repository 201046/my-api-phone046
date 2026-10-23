/* v31.js —— 每个角色可以单独选「接口预设」：聊天详情（•••）里直接换，不用去设置里切全局。
 * 做法：不改原来的聊天函数，只在它们外面套一层——这个角色选了预设，这一次请求就用预设里的地址 / Key / 模型；没选就和以前完全一样（跟随设置里的全局接口）。
 * 预设本身还是 v3.0 的「接口预设」（设置 → API 设置）；角色只记预设的名字，不存 Key，所以不会进备份。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const presets = () => { try { const a = JSON.parse(store.getItem('apiPresets') || '[]'); return Array.isArray(a) ? a.filter((p) => p && p.url && p.key && p.name) : []; } catch (e) { return []; } };
    function presetFor(charId) {
        if (!charId) return null; let c = null; try { c = getChar(charId); } catch (e) { }
        const n = c && c.apiPreset; if (!n) return null;
        const p = presets().find((x) => x.name === n); return p ? { url: p.url, key: p.key, model: p.model || 'deepseek-chat' } : null;
    }
    // 聊天请求（含「内容不兼容就压平重试」）：被套了预设时，两次尝试都用同一套接口
    const origFetchChat = window.fetchChat;
    if (typeof origFetchChat === 'function' && !origFetchChat._v31) {
        const nf = async function (messages, stream, signal) {
            const P = window.__chatPreset || null; window.__chatPreset = null;
            if (!P) return origFetchChat.apply(this, arguments);
            const go = (msgs) => apiFetch(P.url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + P.key }, body: JSON.stringify({ model: P.model, messages: msgs, stream: stream, temperature: chatTemp() }), signal: signal });
            let r = await go(messages);
            if (!r.ok && (r.status === 400 || r.status === 422) && messages.some((m, i) => i > 0 && m.role === 'system')) r = await go(flattenMidSystem(messages));
            return r;
        };
        nf._v31 = 1; window.fetchChat = nf;
    }
    // 套一层：只在「同步发出请求」的那一瞬间换上预设（马上还原），所以并发的别的请求不会串
    function wrap(name, idx) {
        const f = window[name]; if (typeof f !== 'function' || f._v31) return;
        const w = function () {
            const P = presetFor(arguments[idx]); if (!P) return f.apply(this, arguments);
            const s = [API_URL, API_KEY, API_MODEL];
            API_URL = P.url; API_KEY = P.key; API_MODEL = P.model; window.__chatPreset = P;
            try { return f.apply(this, arguments); } finally { API_URL = s[0]; API_KEY = s[1]; API_MODEL = s[2]; window.__chatPreset = null; }
        };
        w._v31 = 1; window[name] = w;
    }
    wrap('askAI', 2); wrap('askAIStream', 2); wrap('callPersona', 0);

    // ---------- 聊天详情里的选择框 ----------
    function paint() {
        const app = $('chatDetailApp'); if (!app) return;
        const c = (typeof currentChatCharId !== 'undefined' && currentChatCharId && !(typeof currentGroupId !== 'undefined' && currentGroupId)) ? getChar(currentChatCharId) : null;
        let box = $('cdApiBox');
        if (!c) { if (box) box.style.display = 'none'; return; }
        if (!box) {
            box = document.createElement('div'); box.id = 'cdApiBox';
            box.innerHTML = '<p class="section-title">这个角色用的接口</p><div class="cell-group"><div class="cell-item"><span>聊天接口预设</span><select id="cdApiSel" class="input-text" style="width:auto;max-width:58%;margin:0"></select></div></div><p class="hint-line" id="cdApiHint"></p>';
            const area = app.querySelector('.scroll-area'); if (!area) return;
            // v4.2.10：以前是「插到第一个含『长期记忆』的标题前」，结果插进了「线下的长期记忆（独立模式）」的隐藏容器里，
            //          同步模式下整栏看不见。现在插到「线上 / 线下的记忆」前面，找不到就退到「长期记忆」前，再不行放最后；而且绝不放进隐藏容器。
            const ts = Array.from(area.querySelectorAll('.section-title')).filter((e) => !e.closest('#msOffWrap'));
            const ref = ts.find((e) => /^\s*线上\s*\/\s*线下的记忆/.test(e.textContent)) || ts.find((e) => /^\s*长期记忆\s*$/.test(e.textContent));
            if (ref) ref.parentNode.insertBefore(box, ref); else area.appendChild(box);
            $('cdApiSel').addEventListener('change', () => {
                const cs = getChars(), ch = cs.find((x) => x.id === currentChatCharId); if (!ch) return;
                const v = $('cdApiSel').value; if (v) ch.apiPreset = v; else delete ch.apiPreset;
                if (saveChars(cs)) { uiAlert(v ? '这个角色从下一条回复起用「' + v + '」' : '已改回跟随设置里的接口'); paint(); }
            });
        }
        box.style.display = '';
        const ps = presets(), cur = c.apiPreset || '', gone = cur && !ps.some((p) => p.name === cur), sel = $('cdApiSel');
        sel.innerHTML = '<option value="">跟随设置里的接口</option>' + ps.map((p) => '<option value="' + esc(p.name) + '">' + esc(p.name) + (p.model ? '（' + esc(p.model) + '）' : '') + '</option>').join('') + (gone ? '<option value="' + esc(cur) + '">' + esc(cur) + '（已删除）</option>' : '');
        sel.value = cur;
        $('cdApiHint').textContent = ps.length ? (gone ? '这个预设已经被删除，现在实际用的是设置里的接口。' : '只影响这个角色（聊天、TA 的生活、朋友圈等），其他角色不变。') : '还没有预设：先到 设置 → API 设置，填好接口后点「把当前接口存为预设」。';
    }
    const app = $('chatDetailApp'); if (app) new MutationObserver(() => { if (!app.classList.contains('hidden')) paint(); }).observe(app, { attributes: true, attributeFilter: ['class'] });
})();
