/* v86.js —— TA 主动发「真正的表情包」（用户导入的图片 / GIF 表情包）
 *   1) 提示词：把你导入的表情包名字列给 TA，并按「发送频率」在这一轮提醒 TA 发一张（不再只靠模型自己想起来）
 *   2) 避免连续发同一张；名字写错一两个字也能对上（script.js 里的 stickerOf）
 *   3) 聊天详情里新增「TA 的专属表情包」：给这个角色单独上传，TA 优先从这里挑着发
 *   4) 聊天设置里新增「TA 主动发表情包的频率」：关 / 偶尔 / 适中 / 经常（默认适中）
 * 只新增；出错只影响各自功能。 */
(function () {
    'use strict';
    const K = 'stkFreq', P = { low: 0.15, mid: 0.32, high: 0.55 };
    const freq = () => { let v = null; try { v = store.getItem(K); } catch (e) { } return v === 'off' || v === 'low' || v === 'high' ? v : 'mid'; };
    function setG(name, f) { window[name] = f; try { (0, eval)(name + ' = window.' + name); } catch (e) { } }

    function recentStickers(charId, n) {
        const out = []; try {
            const h = (getChar(charId) || {}).chatHistory || [];
            for (let i = h.length - 1; i >= 0 && i > h.length - 14 && out.length < n; i--) {
                const m = /^\[表情包:([^\]]+)\]/.exec(String(h[i].content || '')); if (m && h[i].role === 'assistant' && out.indexOf(m[1]) < 0) out.push(m[1]);
            }
        } catch (e) { } return out;
    }
    function hint() {
        const f = freq(); if (f === 'off') return '';
        const all = getStickers(), own = charStkFor(), shared = all.filter((x) => !x.builtin && x.data), faces = all.filter((x) => x.builtin);
        const ownN = own.map((x) => x.name), shN = shared.filter((x) => ownN.indexOf(x.name) < 0).slice(0, 60).map((x) => x.name);
        const imgs = own.concat(shared);
        const names = ownN.concat(shN).concat(imgs.length ? [] : faces.slice(0, 12).map((x) => x.name));
        if (!names.length) return '';
        let id = null; try { id = getActiveCharId(); } catch (e) { }
        const last = recentStickers(id, 3);
        let t = '\n\n【表情包】我们聊天时会像真人一样发表情包。'
            + (ownN.length ? '这是我专门为你准备的、你专属的表情包：' + ownN.join('、') + '。' + (shN.length ? '另外我们共用的还有：' + shN.join('、') + '。' : '') + '（优先用你专属的那些；只能从这里选，名字要一字不差）\n'
                : '你的表情包库（只能从这里选，名字要一字不差）：' + names.join('、') + '。\n')
            + '发法：单独一行写 [表情:名字]。可以放在文字后面，也可以只发表情包不说话；按此刻的情绪选最贴的那张（开心、撒娇、无语、吃醋、嘴硬、委屈、晚安……）。我发的表情包会显示成 [表情包:名字]，请按名字理解它的意思。';
        if (last.length) t += '\n你最近刚发过：' + last.join('、') + '，这次换一张，别连着发同一张。';
        if (imgs.length && Math.random() < (P[f] || P.mid)) t += '\n这一轮请你主动发一张表情包（挑最贴合你此刻心情的那张，单独一行 [表情:名字]）。';
        else t += '\n这一轮没有特别情绪就不用发，别硬凑。';
        return t;
    }
    setG('stickerHint', hint);

    // ===== 角色专属表情包：存在单独的 key（cstk_角色id），不放进角色数据里，免得每次读角色都把一堆图片重新解析 =====
    const KEYC = (id) => 'cstk_' + id;
    function charStk(id) { try { const a = JSON.parse(store.getItem(KEYC(id)) || '[]'); return Array.isArray(a) ? a.filter((x) => x && x.name && x.data) : []; } catch (e) { return []; } }
    function saveCharStk(id, arr) { try { store.setItem(KEYC(id), JSON.stringify(arr)); return true; } catch (e) { try { uiAlert('保存失败：存储空间不足（可以先删掉一些表情包）'); } catch (_) { } return false; } }
    function charStkFor(id) { try { id = id || getActiveCharId(); return id ? charStk(id) : []; } catch (e) { return []; } }
    window.charStkFor = charStkFor;

    const esc = (s) => escapeHtml(String(s == null ? '' : s));
    function injectCss() {
        if (document.getElementById('v86css')) return; const st = document.createElement('style'); st.id = 'v86css';
        st.textContent = '.v86-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;overflow-y:auto;padding:4px 0 8px;max-height:48vh}'
            + '.v86-it{position:relative;text-align:center;font-size:11px;color:var(--text-sub,#999);cursor:pointer}.v86-it img{width:100%;aspect-ratio:1;object-fit:contain;border-radius:10px;background:rgba(120,120,128,.1)}'
            + '.v86-it i{display:block;font-style:normal;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
            + '.v86-empty{padding:26px 8px;text-align:center;font-size:13px;color:var(--text-sub,#999);line-height:1.6}'
            + '.v86-add{margin-top:6px;padding:13px 0;border:none;border-radius:12px;background:#07c160;color:#fff;font-size:16px;cursor:pointer}';
        document.head.appendChild(st);
    }
    function openCharStk(cid) {
        const c = getChar(cid); if (!c) return; injectCss();
        const mask = document.createElement('div'); mask.className = 'v85-mask';
        const close = () => { try { mask.remove(); } catch (e) { } renderRow(); };
        function paint() {
            const a = charStk(cid);
            mask.innerHTML = '<div class="v85-sheet"><div class="v85-st">' + esc(c.remark || c.name || 'TA') + ' 的专属表情包 · ' + a.length + ' 个</div>'
                + (a.length ? '<div class="v86-grid">' + a.map((x) => '<div class="v86-it" data-id="' + esc(x.id) + '"><img src="' + x.data + '" alt=""><i>' + esc(x.name) + '</i></div>').join('') + '</div>'
                    : '<div class="v86-empty">还没有。导入几张表情包，TA 聊天时会自己挑着发。<br>名字起得像情绪（委屈巴巴 / 无语 / 晚安），TA 选得更准。</div>')
                + '<button class="v86-add">＋ 导入表情包</button><button class="v85-cancel">完成</button></div>';
        }
        paint();
        mask.addEventListener('click', async (e) => {
            if (e.target === mask || e.target.closest('.v85-cancel')) return close();
            if (e.target.closest('.v86-add')) {
                const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;'; document.body.appendChild(inp);
                inp.onchange = async () => {
                    const files = Array.from(inp.files || []); try { inp.remove(); } catch (er) { }
                    for (const f of files) {
                        const data = await new Promise((res) => readStickerFile(f, res));
                        const nm = await uiPrompt('给这个表情包起个名字（TA 按名字理解它的意思）：', f.name.replace(/\.[^.]+$/, '').slice(0, 8), { placeholder: '例如：委屈巴巴' });
                        if (nm === null) continue; const name = nm.trim().slice(0, 10); if (!name) continue;
                        const a = charStk(cid).filter((x) => x.name !== name); a.push({ id: 'c_' + Date.now() + Math.random().toString(36).slice(2, 5), name: name, data: data });
                        if (!saveCharStk(cid, a)) break; paint();
                    }
                    paint();
                };
                inp.click(); return;
            }
            const it = e.target.closest('.v86-it'); if (!it) return;
            const a = charStk(cid), x = a.find((y) => y.id === it.dataset.id); if (!x) return;
            const v = await uiChoose('表情包「' + x.name + '」', [{ label: '改名字', v: 'ren' }, { label: '删除', v: 'del' }, { label: '取消', v: null }]);
            if (v === 'del') { saveCharStk(cid, a.filter((y) => y.id !== x.id)); paint(); }
            else if (v === 'ren') { const nm = await uiPrompt('新名字：', x.name); if (nm && nm.trim()) { x.name = nm.trim().slice(0, 10); saveCharStk(cid, a); paint(); } }
        });
        document.body.appendChild(mask);
    }
    // 聊天详情里的入口
    function renderRow() {
        const app = document.getElementById('chatDetailApp'); if (!app || app.classList.contains('hidden')) return;
        const sa = app.querySelector('.scroll-area'); if (!sa) return;
        const cid = (typeof currentChatCharId !== 'undefined' && !(typeof currentGroupId !== 'undefined' && currentGroupId) && currentChatCharId) || null; if (!cid || !getChar(cid)) return;
        let box = document.getElementById('v86Stk');
        if (!box) { box = document.createElement('div'); box.id = 'v86Stk'; const g = document.getElementById('v85Gender'); sa.insertBefore(box, g ? g.nextSibling : sa.firstChild); box.addEventListener('click', () => openCharStk(box._cid)); }
        box._cid = cid; const n = charStk(cid).length;
        box.innerHTML = '<div class="cell-group"><div class="cell-item" style="cursor:pointer"><span>TA 的专属表情包（上传后 TA 会自己发）</span><span class="cell-arrow">' + (n ? n + ' 个' : '未添加') + ' ›</span></div></div>';
    }
    const bootRow = () => { const app = document.getElementById('chatDetailApp'); if (app) { new MutationObserver(renderRow).observe(app, { attributes: true, attributeFilter: ['class'] }); renderRow(); } };

    // 聊天设置里的频率选择
    function build() {
        const anchor = document.getElementById('thoughtToggle') || document.getElementById('chatSplitToggle');
        if (!anchor || document.getElementById('stkFreqSel')) return;
        let row = anchor.closest('.cell-item'); if (!row) return;
        if (anchor.id === 'thoughtToggle' && row.nextElementSibling) row = row.nextElementSibling;   // 放在「心声外观」后面
        const d = document.createElement('div'); d.className = 'cell-item';
        d.innerHTML = '<span>TA 主动发表情包的频率（用你导入的表情包）</span><select id="stkFreqSel" style="border:none;background:transparent;color:inherit;font:inherit;text-align:right"><option value="off">不发</option><option value="low">偶尔</option><option value="mid">适中</option><option value="high">经常</option></select>';
        row.parentNode.insertBefore(d, row.nextSibling);
        const s = d.querySelector('select'); s.value = freq(); s.onchange = () => { try { store.setItem(K, s.value); } catch (e) { } };
    }
    const boot = () => { bootRow(); build(); const sa = document.getElementById('settingsApp'); if (sa) new MutationObserver(build).observe(sa, { attributes: true, attributeFilter: ['class'] }); };
    if (window.storeReady && window.storeReady.then) window.storeReady.then(boot, boot); else boot();
})();
