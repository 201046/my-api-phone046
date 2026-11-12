/* v30.js —— 设置页：① 接口预设（存起来一键切换）② 卡片美化（转账 / 红包 / 位置 / 语音条）③ TA 买东西的通知方式 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => escapeHtml(String(s == null ? '' : s));
    function ld(k, d) { try { const v = JSON.parse(store.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
    function sv(k, v) { try { store.setItem(k, JSON.stringify(v)); return true; } catch (e) { uiAlert('保存失败：存储空间不足'); return false; } }

    // ================= 1. 接口预设 =================
    const KP = 'apiPresets';
    const presets = () => { const a = ld(KP, []); return Array.isArray(a) ? a.filter((p) => p && p.url && p.key) : []; };
    const same = (p) => p.url === API_URL && p.key === API_KEY && (p.model || 'deepseek-chat') === API_MODEL;
    function hostOf(u) { try { return new URL(u).host; } catch (e) { return String(u || ''); } }
    function applyPreset(p) {
        const model = p.model || 'deepseek-chat';
        store.setItem('customApiUrl', p.url); store.setItem('customApiKey', p.key); store.setItem('customModel', model);
        API_URL = p.url; API_KEY = p.key; API_MODEL = model;
        [['inputApiUrl', p.url], ['inputApiKey', p.key], ['inputModel', p.model || '']].forEach((x) => { const el = $(x[0]); if (el) { el.value = x[1]; try { el.dispatchEvent(new Event('input')); } catch (e) { } } });
        renderPresets();
    }
    function setHtml(el, html) { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } }
    function renderPresets() {
        const arr = presets(), list = $('apiPresetList'), sel = $('chatPresetSel');
        setHtml(list, arr.length ? arr.map((p, i) => '<div class="cell-item"><span>' + esc(p.name) + '<small class="pr-sub">' + esc((p.model || '默认模型') + ' · ' + hostOf(p.url)) + (same(p) ? ' · 使用中' : '') + '</small></span><span class="pr-ops"><button type="button" class="btn-small" data-use="' + i + '">使用</button><button type="button" class="btn-small" data-del="' + i + '">删除</button></span></div>').join('')
            : '<div class="cell-item"><span style="color:var(--text-sub)">还没有预设</span></div>');
        if (sel) {
            const cur = arr.findIndex(same);
            setHtml(sel, (cur < 0 ? '<option value="-1">当前设置（未存为预设）</option>' : '') + arr.map((p, i) => '<option value="' + i + '">' + esc(p.name) + '</option>').join(''));
            sel.value = String(cur < 0 ? -1 : cur);
        }
        try { document.dispatchEvent(new Event('xsj-presets-changed')); } catch (e) { }   // v4.1 悬浮窗跟着刷新
    }
    // v4.1：悬浮窗要用同一套预设和同一个切换函数，所以对外露出来（不改原有逻辑）
    window.xsjPresets = presets; window.xsjApplyPreset = applyPreset; window.xsjPresetSame = same;
    function bindPresets() {
        const list = $('apiPresetList'), sel = $('chatPresetSel'), btn = $('apiPresetSave');
        if (list) list.addEventListener('click', async (e) => {
            const u = e.target.closest('[data-use]'), d = e.target.closest('[data-del]'), arr = presets();
            if (u) { const p = arr[+u.getAttribute('data-use')]; if (p) { applyPreset(p); uiAlert('已切换到「' + p.name + '」'); } return; }
            if (d) {
                const i = +d.getAttribute('data-del'), p = arr[i]; if (!p) return;
                if (!(await uiConfirm('删除预设「' + p.name + '」吗？（不影响当前正在用的接口）'))) return;
                arr.splice(i, 1); if (sv(KP, arr)) renderPresets();
            }
        });
        if (sel) sel.addEventListener('change', () => {
            const p = presets()[+sel.value]; if (!p) { renderPresets(); return; }
            applyPreset(p); uiAlert('已切换到「' + p.name + '」，从下一条回复开始用它');
        });
        if (btn) btn.addEventListener('click', async () => {
            if (!API_KEY) { uiAlert('先在上面填好 API Key 并点「保存」'); return; }
            const def = API_MODEL || '默认模型';
            const name = await uiPrompt('给这个接口预设起个名字：', def); if (name == null) return;
            const nm = String(name).trim().slice(0, 20) || def, arr = presets(), item = { name: nm, url: API_URL, key: API_KEY, model: API_MODEL };
            const i = arr.findIndex((p) => p.name === nm); if (i >= 0) arr[i] = item; else arr.push(item);
            if (sv(KP, arr)) { renderPresets(); uiAlert(i >= 0 ? '已更新预设「' + nm + '」' : '已存为预设「' + nm + '」'); }
        });
        const sa = $('settingsApp');
        if (sa) sa.addEventListener('click', (e) => { if (e.target.closest('#saveApiBtn, #mpList')) setTimeout(renderPresets, 80); });
    }

    // ================= 2. TA 买东西 / 点外卖的通知方式 =================
    function bindBuyMode() {
        const s = $('taBuyModeSel'); if (!s) return;
        s.value = store.getItem('taBuyMode') === 'chat' ? 'chat' : 'card';
        s.addEventListener('change', () => store.setItem('taBuyMode', s.value));
    }

    // ================= 3. 卡片美化 =================
    const CT = {
        transfer: { name: '转账', sel: '.msg-card.card-transfer', c1: '#ffb27a', c2: '#ff9052', tx: '#ffffff', ic: true },
        redpacket: { name: '红包', sel: '.msg-card.card-redpacket', c1: '#ff6b6b', c2: '#ee5253', tx: '#ffffff', ic: true },
        location: { name: '位置', sel: '.msg-card.card-location', c1: '#ffffff', c2: '#ffe3ee', tx: '#5b3a4a', ic: true },
        voice: { name: '语音条', sel: '.card-voice, html .ai-message .card-voice', c1: '#ffb6c8', c2: '#ff8fb1', tx: '#ffffff', ic: false }
    };
    const STYLES = ['gradient', 'solid', 'outline', 'glass'];
    const okColor = (c) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) ? c : null;
    const cssStr = (s) => String(s).replace(/[\\"]/g, '\\$&').replace(/[\r\n]/g, ' ');
    // 卡片美化的选择器要"压得过"主题 / 自定义 CSS / 气泡美化里写的 .bubble{...!important}：
    // 自定义 CSS 每次都会被挪到 <head> 最后，光靠写在后面不够，所以这里用 :not(#id) 把优先级抬高（不改变匹配范围）
    const BOOST = ':not(#xsjCs1):not(#xsjCs2)';
    const boost = (sel, suffix) => String(sel).split(',').map((x) => x.trim() + BOOST + (suffix || '')).join(',');
    function genCss() {
        const all = ld('cardStyles', {}); let out = '';
        Object.keys(CT).forEach((k) => {
            const o = all && all[k]; if (!o || STYLES.indexOf(o.style) < 0) return;
            const t = CT[k], c1 = okColor(o.c1) || t.c1, c2 = okColor(o.c2) || t.c2, tx = okColor(o.tx) || t.tx;
            const r = (o.r == null || !isFinite(+o.r)) ? null : Math.max(4, Math.min(28, Math.round(+o.r)));
            const reset = 'border-image:none !important;';   // 主题给气泡套的"边框图"一并去掉；背景图会被下面的 background 简写清掉
            let bg;
            if (o.style === 'gradient') bg = 'background:linear-gradient(135deg,' + c1 + ',' + c2 + ') !important;border:none !important;';
            else if (o.style === 'solid') bg = 'background:' + c1 + ' !important;border:none !important;';
            else if (o.style === 'outline') bg = 'background:color-mix(in srgb,' + c1 + ' 12%,transparent) !important;border:2px solid ' + c1 + ' !important;box-shadow:none !important;';
            else bg = 'background:color-mix(in srgb,' + c1 + ' 55%,transparent) !important;-webkit-backdrop-filter:blur(12px) !important;backdrop-filter:blur(12px) !important;border:1px solid rgba(255,255,255,.55) !important;';
            out += boost(t.sel) + '{' + reset + bg + 'color:' + tx + ' !important;' + (r != null ? 'border-radius:' + r + 'px !important;' : '') + '}\n';
            if (t.ic) {
                out += boost(t.sel, ' .mc-ic') + '{background:color-mix(in srgb,' + tx + ' 16%,transparent) !important;}\n';
                const ic = (k === 'location') ? Array.from(String(o.ic || '')).slice(0, 3).join('') : '';
                if (ic) out += boost(t.sel, ' .mc-ic') + '{font-size:0 !important;}\n' + boost(t.sel, ' .mc-ic::before') + '{content:"' + cssStr(ic) + '";font-size:19px;line-height:1;color:' + tx + ';}\n';
            }
        });
        return out;
    }
    function applyCss() {
        let st = $('csCss'); if (!st) { st = document.createElement('style'); st.id = 'csCss'; document.head.appendChild(st); }
        st.textContent = genCss();
    }
    window.XsjCardCss = applyCss;
    const SWATCH = [['糖果粉', '#ffb6c8', '#ff8fb1', '#ffffff'], ['樱桃红', '#ff7a8a', '#e83a5f', '#ffffff'], ['奶油黄', '#ffe9a8', '#ffd166', '#6b4a00'], ['薄荷绿', '#b9f0d6', '#6fd3a8', '#14513a'], ['天空蓝', '#b9dcff', '#7ab8ff', '#143a66'], ['葡萄紫', '#d9c2ff', '#a98bff', '#3b1d7a'], ['黑金', '#2b2b2b', '#4a4036', '#f5d98a'], ['奶白', '#ffffff', '#f4ecef', '#5b3a4a']];
    let curT = 'transfer';
    const getO = () => { const a = ld('cardStyles', {}); return (a && a[curT]) || {}; };
    function setO(o) {
        const a = ld('cardStyles', {}) || {};
        if (!o || STYLES.indexOf(o.style) < 0) delete a[curT]; else a[curT] = o;
        sv('cardStyles', a); applyCss();
    }
    function preview() {
        const box = $('csPreview'); if (!box) return;
        // 图标一律走 LI()（带 class="ln" 的线条样式）：以前这里手写 <svg class="li">，线条图标没套上「只描边不填充」的样式，预览里会变成一团黑色实心
        const ic = (n) => '<span class="mc-ic">' + (window.LI ? LI(n) : '') + '</span>';
        const h = { transfer: '<div class="msg-card card-transfer">' + ic('transfer') + '<div class="mc-body"><div class="mc-t1">¥88.00</div><div class="mc-t2">转账</div></div></div>',
            redpacket: '<div class="msg-card card-redpacket">' + ic('redpacket') + '<div class="mc-body"><div class="mc-t1">恭喜发财，大吉大利</div><div class="mc-t2">领取红包</div></div></div>',
            location: '<div class="msg-card card-location">' + ic('pin') + '<div class="mc-body"><div class="mc-t1">我的位置</div><div class="mc-t2">星光广场 3 号街</div></div></div>',
            voice: '<div class="user-message" style="display:flex;justify-content:flex-end"><div class="bubble card-voice"><span class="voice-wave"><i></i><i></i><i></i><i></i></span> 5"</div></div>' };
        box.innerHTML = h[curT];
    }
    function fill() {
        const t = CT[curT], o = getO();
        const set = (id, v) => { const el = $(id); if (el) el.value = v; };
        set('csType', curT); set('csStyle', STYLES.indexOf(o.style) >= 0 ? o.style : 'default');
        set('csC1', okColor(o.c1) || t.c1); set('csC2', okColor(o.c2) || t.c2); set('csTx', okColor(o.tx) || t.tx);
        set('csIc', o.ic || ''); const r = (o.r == null || !isFinite(+o.r)) ? 14 : +o.r; set('csR', r); const rv = $('csRV'); if (rv) rv.textContent = r;
        const icRow = $('csIcRow'); if (icRow) icRow.style.display = (curT === 'location') ? '' : 'none';
        try { document.dispatchEvent(new CustomEvent('cs-filled', { detail: curT })); } catch (e) { }
        preview();
    }
    function readForm(forceStyle) {
        let style = $('csStyle').value; if (STYLES.indexOf(style) < 0) style = forceStyle || 'gradient';
        $('csStyle').value = style;
        return { style: style, c1: $('csC1').value, c2: $('csC2').value, tx: $('csTx').value, ic: ($('csIc').value || '').trim(), r: +$('csR').value };
    }
    function bindCards() {
        if (!$('csType')) return;
        const sw = $('csSw');
        if (sw) { sw.innerHTML = SWATCH.map((s, i) => '<button type="button" class="cs-sw" data-i="' + i + '" style="background:linear-gradient(135deg,' + s[1] + ',' + s[2] + ');color:' + s[3] + '">' + s[0] + '</button>').join(''); }
        $('csType').addEventListener('change', () => { curT = $('csType').value; fill(); });
        $('csStyle').addEventListener('change', () => {
            if ($('csStyle').value === 'default') { setO(null); fill(); } else { setO(readForm()); preview(); }
        });
        ['csC1', 'csC2', 'csTx', 'csIc', 'csR'].forEach((id) => $(id).addEventListener('input', () => { const rv = $('csRV'); if (rv) rv.textContent = $('csR').value; setO(readForm('gradient')); }));
        if (sw) sw.addEventListener('click', (e) => {
            const b = e.target.closest('.cs-sw'); if (!b) return; const s = SWATCH[+b.getAttribute('data-i')]; if (!s) return;
            $('csC1').value = s[1]; $('csC2').value = s[2]; $('csTx').value = s[3]; setO(readForm('gradient'));
        });
        $('csReset').addEventListener('click', () => { setO(null); fill(); uiAlert('已恢复「' + CT[curT].name + '」的默认样式'); });
        fill();
    }

    function init() {
        applyCss(); bindPresets(); bindBuyMode(); bindCards(); renderPresets();
        const sa = $('settingsApp');
        if (sa) new MutationObserver(() => { if (!sa.classList.contains('hidden')) { renderPresets(); const t = $('taBuyModeSel'); if (t) t.value = store.getItem('taBuyMode') === 'chat' ? 'chat' : 'card'; fill(); } }).observe(sa, { attributes: true, attributeFilter: ['class'] });
    }
    init();
    window.xsjCardPreview = preview;
})();
