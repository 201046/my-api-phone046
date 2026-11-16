/* v86.js —— TA 主动发「真正的表情包」（用户导入的图片 / GIF 表情包）
 *   1) 提示词：把你导入的表情包名字列给 TA，并按「发送频率」在这一轮提醒 TA 发一张（不再只靠模型自己想起来）
 *   2) 避免连续发同一张；名字写错一两个字也能对上（script.js 里的 stickerOf）
 *   3) 聊天详情里新增「TA 的专属表情包」：给这个角色单独上传，TA 优先从这里挑着发
 *   4) 聊天设置里新增「TA 主动发表情包的频率」：关 / 偶尔 / 适中 / 经常（默认适中）
 * 只新增；出错只影响各自功能。 */
(function () {
    'use strict';
    const K = 'stkFreq', P = { low: 0.15, mid: 0.32, high: 0.55 };
    const okF = (v) => v === 'off' || v === 'low' || v === 'mid' || v === 'high';
    const gFreq = () => { let v = null; try { v = store.getItem(K); } catch (e) { } return okF(v) ? v : 'mid'; };   // 全局默认
    const cFreq = (id) => { let v = null; try { v = id ? store.getItem('cstkf_' + id) : null; } catch (e) { } return okF(v) ? v : ''; };   // 这个角色单独设的（空 = 跟随默认）
    const freq = (id) => cFreq(id) || gFreq();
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
        let id = null; try { id = getActiveCharId(); } catch (e) { }
        const f = freq(id); if (f === 'off') return '';
        const all = getStickers(), own = charStkFor(), shared = all.filter((x) => !x.builtin && x.data), faces = all.filter((x) => x.builtin);
        const ownN = own.map((x) => x.name), ownD = own.slice(0, 70).map((x) => x.name + (x.desc ? '（画面：' + String(x.desc).slice(0, 36) + '）' : '')), shN = shared.filter((x) => ownN.indexOf(x.name) < 0).slice(0, 60).map((x) => x.name);
        const imgs = own.concat(shared);
        const names = ownN.concat(shN).concat(imgs.length ? [] : faces.slice(0, 12).map((x) => x.name));
        if (!names.length) return '';
        const last = recentStickers(id, 3);
        let t = '\n\n【表情包】我们聊天时会像真人一样发表情包。'
            + (ownN.length ? '这是我专门为你准备的、你专属的表情包（括号里是画面内容，帮你看懂每张图是什么样子）：' + ownD.join('、') + '。' + (shN.length ? '另外我们共用的还有：' + shN.join('、') + '。' : '') + '（优先用你专属的那些；只能从这里选，名字要一字不差）\n'
                : '你的表情包库（只能从这里选，名字要一字不差）：' + names.join('、') + '。\n')
            + '发法：单独一行写 [表情:名字]，不要自己编 [发送xx动图] 这种描述，库里没有合适的就不发。可以放在文字后面，也可以只发表情包不说话；按此刻的情绪选最贴的那张（开心、撒娇、无语、吃醋、嘴硬、委屈、晚安……）。我发的表情包会显示成 [表情包:名字]，请按名字理解它的意思。';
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
        st.textContent = '.v86-top{align-items:flex-start!important;padding-top:calc(env(safe-area-inset-top,0px) + 44px)}.v86-top .v85-sheet{border-radius:18px;width:calc(100% - 24px);max-height:52vh;overflow-y:auto;-webkit-overflow-scrolling:touch}.v86-top input,.v86-top textarea{font-size:16px!important}'
            + '.v86-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;overflow-y:auto;padding:4px 0 8px;max-height:48vh}'
            + '.v86-it{position:relative;text-align:center;font-size:11px;color:var(--text-sub,#999);cursor:pointer}.v86-it img{width:100%;aspect-ratio:1;object-fit:contain;border-radius:10px;background:rgba(120,120,128,.1)}'
            + '.v86-it i{display:block;font-style:normal;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
            + '.v86-chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;padding:10px 0 4px}.v86-chips button{border:none;border-radius:16px;padding:8px 14px;font-size:15px;background:rgba(120,120,128,.16);color:inherit;cursor:pointer}'
            + '.v86-empty{padding:26px 8px;text-align:center;font-size:13px;color:var(--text-sub,#999);line-height:1.6}'
            + '.v86-add{margin-top:6px;padding:13px 0;border:none;border-radius:12px;background:#07c160;color:#fff;font-size:16px;cursor:pointer}';
        document.head.appendChild(st);
    }
    // 自动识别：让识图模型给每张表情包起名字 + 写一句「画面是什么」，TA 就知道每张长什么样、什么时候用
    async function describeSticker(data) {
        const c = visionCfg(); if (!c.key) throw new Error('还没填 Key');
        const body = { model: c.model, temperature: 0.2, messages: [{ role: 'user', content: [{ type: 'text', text: '这是聊天用的表情包。请只输出一行 JSON，不要任何别的文字：{"name":"6个字以内，这张表情包表达的情绪或用途，例如 委屈巴巴 / 无语 / 晚安 / 撒娇 / 嘲讽","desc":"40字以内，客观描述画面：是什么角色或动物、在做什么动作和表情、图上写了什么字"}' }, { type: 'image_url', image_url: { url: data } }] }] };
        const r = await apiFetch(c.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.key }, body: JSON.stringify(body) });
        if (!r.ok) throw await apiFail(r, '识图接口');
        const t = replyTextOf(await r.json()), m = /\{[\s\S]*?\}/.exec(t); if (!m) throw new Error('没认出内容');
        const j = JSON.parse(m[0]); const name = String(j.name || '').replace(/[\s\[\]【】:：]/g, '').slice(0, 8), desc = String(j.desc || '').replace(/\s+/g, ' ').trim().slice(0, 60);
        if (!name) throw new Error('没有名字'); return { name: name, desc: desc };
    }
    const uniqName = (arr, base, selfId) => { let n = base, k = 2; while (arr.some((x) => x.name === n && x.id !== selfId)) n = base.slice(0, 7) + k++; return n; };
    const canSee = () => { try { return visionMode() !== 'off' && !!visionCfg().key; } catch (e) { return false; } };
    function openCharStk(cid) {
        const c = getChar(cid); if (!c) return; injectCss();
        const mask = document.createElement('div'); mask.className = 'v85-mask v86-top'; let status = '', busy = false, qn = null;   // qn：「快速命名」进行中 {ids, i}
        const close = () => { if (busy && !confirm('还在识别，退出后没识别完的会保留原名字。确定退出？')) return; try { mask.remove(); } catch (e) { } renderRow(); };
        const CHIPS = ['开心', '委屈', '生气', '害羞', '撒娇', '无语', '哭哭', '得意', '疑惑', '晚安', '早安', '比心', '抱抱', '嘲讽', '吃瓜', '震惊', '睡觉', '加油', '谢谢', '拒绝'];
        const untitled = () => charStk(cid).filter((x) => !x.desc && !x.named).map((x) => x.id);
        function paintQn() {
            const a = charStk(cid), id = qn.ids[qn.i], x = a.find((y) => y.id === id);
            if (!x) { qn.i++; return qn.i >= qn.ids.length ? endQn() : paintQn(); }
            mask.innerHTML = '<div class="v85-sheet"><div class="v85-st">快速命名 ' + (qn.i + 1) + ' / ' + qn.ids.length + '（点一个词就行，TA 靠名字理解这张表情包）</div>'
                + '<div style="text-align:center"><img src="' + x.data + '" alt="" referrerpolicy="no-referrer" style="max-width:50%;max-height:16vh;border-radius:12px;background:rgba(120,120,128,.1)"></div>'
                + '<div class="v86-chips">' + CHIPS.map((n) => '<button data-act="chip" data-v="' + n + '">' + n + '</button>').join('') + '</div>'
                + '<div style="display:flex;gap:8px;margin-top:8px"><input class="v86-in" maxlength="10" placeholder="都不像？自己写名字（10字内）" style="flex:1;min-width:0;border:none;border-radius:10px;padding:10px;font:inherit;font-size:15px;background:rgba(120,120,128,.14);color:inherit"><button class="v86-add" style="margin:0;padding:0 16px" data-act="qnok">确定</button></div>'
                + '<input class="v86-ds" maxlength="60" placeholder="画面描述（可选）：例如 小猫翻白眼，配字“？？？”" value="' + esc(x.desc || '') + '" style="width:100%;box-sizing:border-box;margin-top:8px;border:none;border-radius:10px;padding:10px;font:inherit;font-size:15px;background:rgba(120,120,128,.14);color:inherit">'
                + '<div style="display:flex;gap:8px"><button class="v85-cancel" style="flex:1" data-act="qnskip">跳过</button><button class="v85-cancel" style="flex:1;color:#fa5151" data-act="qndel">删除这张</button><button class="v85-cancel" style="flex:1" data-act="qnexit">先到这</button></div></div>';
        }
        function endQn() { qn = null; status = '命名完成'; paint(); }
        function startQn(ids) { ids = ids || untitled(); if (!ids.length) { status = '没有需要命名的了'; return paint(); } qn = { ids: ids, i: 0 }; paintQn(); }
        function qnNext() { qn.i++; if (qn.i >= qn.ids.length) endQn(); else paintQn(); }
        function paint() {
            if (qn) return paintQn();
            const a = charStk(cid), todo = a.filter((x) => !x.desc).length, nameTodo = untitled().length;
            mask.innerHTML = '<div class="v85-sheet"><div class="v85-st">' + esc(c.remark || c.name || 'TA') + ' 的专属表情包 · ' + a.length + ' 个</div>'
                + (status ? '<div class="v86-empty" style="padding:6px">' + esc(status) + '</div>' : '')
                + (a.length ? '<div class="v86-grid">' + a.map((x) => '<div class="v86-it" data-id="' + esc(x.id) + '"><img src="' + x.data + '" alt="" referrerpolicy="no-referrer"><i>' + esc(x.name) + '</i></div>').join('') + '</div>'
                    : '<div class="v86-empty">还没有。一次选很多张就行，不用起名字：<br>' + (canSee() ? '我会让识图模型自动看图，给每张起名字、记下画面内容，TA 就知道每张长什么样、什么时候发。' : '（识图没开或没填 Key，暂时只能用文件名当名字；到设置里打开识图后可以一键识别。）') + '</div>')
                + '<button class="v86-add" data-act="files"' + (busy ? ' disabled' : '') + '>＋ 批量导入图片（自动识别）</button>'
                + '<button class="v85-cancel" data-act="urls"' + (busy ? ' disabled' : '') + '>粘贴链接批量导入</button>'
                + (nameTodo ? '<button class="v85-cancel" data-act="qn"' + (busy ? ' disabled' : '') + '>快速命名 ' + nameTodo + ' 个没名字的（点标签，不用识图）</button>' : '')
                + (todo && canSee() ? '<button class="v85-cancel" data-act="scan"' + (busy ? ' disabled' : '') + '>识别 ' + todo + ' 个还没识别的</button>' : '')
                + '<button class="v85-cancel" data-act="done">完成</button></div>';
        }
        // 并发 3 张一起识别，进度显示在顶部；失败的保留原名字（点开可手动改 / 重新识别）
        async function recog(ids) {
            if (!ids.length) return; if (!canSee()) { status = '识图没开或没填 Key，改用快速命名：点一个词就行'; paint(); await new Promise((r) => setTimeout(r, 700)); if (document.body.contains(mask) && !qn) startQn(); return; }
            let done = 0, bad = 0, i = 0, noVision = false; busy = true;
            const worker = async () => {
                while (i < ids.length) {
                    const id = ids[i++]; const a = charStk(cid), x = a.find((y) => y.id === id); if (!x) { done++; continue; }
                    try { const r = await describeSticker(x.data); const a2 = charStk(cid), x2 = a2.find((y) => y.id === id); if (x2) { x2.name = uniqName(a2, r.name, id); x2.desc = r.desc; saveCharStk(cid, a2); } }
                    catch (e) { bad++; if (e && (e.status === 400 || e.status === 422 || e.status === 404)) { noVision = true; i = ids.length; } }   // 这个接口 / 模型不支持看图：不再白白浪费后面每一张的请求
                    done++; status = '正在识别 ' + done + ' / ' + ids.length; paint();
                }
            };
            status = '正在识别 0 / ' + ids.length; paint();
            await Promise.all([worker(), worker(), worker()]); busy = false;
            status = noVision ? '这个接口 / 模型不支持看图，已停止识别。可以在 设置 → 识图 里单独填一个支持看图的接口，或者用下面的「快速命名」。' : '识别完成' + (bad ? '，' + bad + ' 张没识别出来' : '');
            paint(); if (bad && untitled().length) { await new Promise((r) => setTimeout(r, 900)); if (document.body.contains(mask) && !qn) startQn(); }   // 没识别出来的，直接进入快速命名
        }
        async function addItems(items) {   // items: [{name, data}]
            let a = charStk(cid); const ids = [];
            for (const it of items) { const id = 'c_' + Date.now() + Math.random().toString(36).slice(2, 6); a.push({ id: id, name: uniqName(a, it.name, id), data: it.data }); ids.push(id); }
            if (!saveCharStk(cid, a)) return; paint(); await recog(ids);
        }
        paint();
        mask.addEventListener('click', async (e) => {
            if (e.target === mask) return close();
            const act = (e.target.closest('[data-act]') || {}).dataset; if (act && act.act) {
                if (act.act === 'done') return close();
                if (act.act === 'qn') return startQn();
                if (qn) {
                    const a = charStk(cid), id = qn.ids[qn.i], x = a.find((y) => y.id === id);
                    if (act.act === 'qnexit') return endQn();
                    if (act.act === 'qnskip') return qnNext();
                    if (act.act === 'qndel') { saveCharStk(cid, a.filter((y) => y.id !== id)); return qnNext(); }
                    if (act.act === 'chip' || act.act === 'qnok') {
                        const v = act.act === 'chip' ? act.v : String((mask.querySelector('.v86-in') || {}).value || '').trim().slice(0, 10);
                        const d = String((mask.querySelector('.v86-ds') || {}).value || '').trim().slice(0, 60);
                        if (!v && !d) return;   // 名字和描述都没填：不动
                        if (x) { if (v) x.name = uniqName(a, v, id); if (d) x.desc = d; x.named = 1; saveCharStk(cid, a); } return qnNext();
                    }
                }
                if (act.act === 'scan') return recog(charStk(cid).filter((x) => !x.desc).map((x) => x.id));
                if (act.act === 'files') {
                    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;'; document.body.appendChild(inp);
                    inp.onchange = async () => {
                        const files = Array.from(inp.files || []); try { inp.remove(); } catch (er) { } if (!files.length) return;
                        status = '正在读取 ' + files.length + ' 张图片…'; paint(); const items = [];
                        for (const f of files) { const data = await new Promise((res) => readStickerFile(f, res)); let nm = f.name.replace(/\.[^.]+$/, '').slice(0, 8); if (!nm || /^(img|image|photo|screenshot|wx|mmexport)?[_\-\s]*\d*$/i.test(nm)) nm = '表情'; items.push({ name: nm, data: data }); }
                        await addItems(items);
                    };
                    inp.click(); return;
                }
                if (act.act === 'urls') {
                    const ta = await askUrls(); if (!ta) return; const list = extractUrls(ta); if (!list.length) { status = '没找到链接。直接粘贴就行：一行一个，或者一整段文字里夹着链接都可以'; paint(); return; }
                    busy = true; const items = [], bad = []; let k = 0, fin = 0;
                    const upd = () => { status = '正在下载 ' + fin + ' / ' + list.length + '（成功 ' + items.length + '，失败 ' + bad.length + '）'; paint(); };
                    upd();
                    const worker = async () => { while (k < list.length) { const it = list[k++]; try { const r = await robustLoad(it.url); if (r && r.data) items.push({ name: it.name || '表情', data: r.data }); else bad.push(it.url); } catch (er) { bad.push(it.url); } fin++; upd(); } };
                    await Promise.all([worker(), worker(), worker(), worker()]); busy = false;
                    if (!items.length) { status = '一张都没下载成功：链接可能已失效、不是图片，或者是需要登录才能看的页面链接。可以先把图片存到手机相册，用「批量导入图片」选文件。'; paint(); return; }
                    if (bad.length) status = '有 ' + bad.length + ' 个没下载成功（失效 / 不是图片链接），其余继续识别…'; paint();
                    await addItems(items); return;
                }
            }
            const it = e.target.closest('.v86-it'); if (!it || busy) return;
            const a = charStk(cid), x = a.find((y) => y.id === it.dataset.id); if (!x) return;
            const v = await uiChoose('「' + x.name + '」' + (x.desc ? '\n画面：' + x.desc : ''), [{ label: '改名字', v: 'ren' }, { label: '改画面描述', v: 'desc' }].concat(canSee() ? [{ label: '重新识别', v: 'rec' }] : []).concat([{ label: '删除', v: 'del' }, { label: '取消', v: null }]));
            if (v === 'del') { saveCharStk(cid, a.filter((y) => y.id !== x.id)); paint(); }
            else if (v === 'ren') { const nm = await uiPrompt('新名字：', x.name); if (nm && nm.trim()) { x.name = uniqName(a, nm.trim().slice(0, 10), x.id); x.named = 1; saveCharStk(cid, a); paint(); } }
            else if (v === 'desc') { const d = await uiPrompt('这张图的画面内容（TA 靠这个理解它）：', x.desc || ''); if (d !== null) { x.desc = d.trim().slice(0, 60); saveCharStk(cid, a); paint(); } }
            else if (v === 'rec') { await recog([x.id]); }
        });
        document.body.appendChild(mask);
    }
    // ===== 链接导入：尽量什么格式的链接都能认、都能下 =====
    // 认得出：普通链接、Markdown ![](链接)、<img src=…>、[CQ:image,url=…]、//开头、没写 http 的 域名/xx.jpg、一行多个、逗号/空格/换行分隔；行首的「描述：」会当名字
    function extractUrls(text) {
        const out = [], seen = {};
        const add = (u, nm) => {
            u = String(u || '').trim().replace(/&amp;/g, '&').replace(/^[\s"'<(（【\[「]+|[\s"'>)）】\]」,;，；。]+$/g, '');
            const em = /(https?:\/\/.+)$/i.exec(u); if (em && em.index > 0 && !/^data:/i.test(u)) { nm = nm || u.slice(0, em.index).replace(/[:：=｜|\s]+$/, '').slice(0, 10); u = em[1]; }   // 「开心：https://…」黏在一起的
            if (/^\/\//.test(u)) u = 'https:' + u;
            else if (/^[a-z0-9][a-z0-9.\-]*\.[a-z]{2,}\/\S+/i.test(u) && !/^[a-z]+:/i.test(u)) u = 'https://' + u;
            if (!/^https?:\/\/[^\s]+\.[^\s]+/i.test(u) && !/^data:image\//i.test(u)) return;
            if (seen[u]) return; seen[u] = 1; out.push({ url: u, name: nm || '' });
        };
        String(text || '').split(/\r?\n/).forEach((line) => {
            line = line.trim(); if (!line) return;
            let found = 0, m, re;
            re = /!\[([^\]]*)\]\(\s*([^)\s]+)[^)]*\)/g; while ((m = re.exec(line))) { add(m[2], m[1]); found++; }
            re = /<img[^>]+src\s*=\s*["']?([^"'\s>]+)/gi; while ((m = re.exec(line))) { add(m[1]); found++; }
            re = /\[CQ:image[^\]]*?url=([^,\]\s]+)/gi; while ((m = re.exec(line))) { add(m[1]); found++; }
            if (found) return;
            const lead = /^(.{1,12}?)[:：=｜|]\s*(?=(?:https?:)?\/\/|data:image|[a-z0-9.\-]+\.[a-z]{2,}\/)/i.exec(line); const nm = lead && !/^(?:https?|data|ftp)$/i.test(lead[1].trim()) ? lead[1].replace(/[\s\-–—·.\[\]【】「」()（）]/g, '') : '';
            const body = lead && nm ? line.slice(lead[0].length) : line;
            if (/^data:image\//i.test(body.trim())) { add(body.trim(), nm); return; }
            const parts = body.split(/[\s,，;；、]+/).filter(Boolean);
            parts.forEach((u, k) => add(u, parts.length === 1 ? nm : ''));
        });
        return out.slice(0, 80);
    }
    // 下载一张：直接下载 → http 改 https → 不行就走公共图片中转（wsrv.nl，只在直连失败时才用，能绕过防盗链 / 跨域，并且转成本地数据，以后图床挂了也不丢）→ 最后能显示就直接存链接
    async function robustLoad(url) {
        if (/^data:image\//i.test(url)) return { data: url };
        const cands = [url]; if (/^http:\/\//i.test(url)) cands.unshift(url.replace(/^http:/i, 'https:'));
        let remote = null;
        for (const u of cands) { try { const r = await loadStickerUrl(u); if (r && !r.remote) return r; if (r && r.remote && !remote) remote = r; } catch (e) { } }
        for (const u of cands) {
            try { const r = await loadStickerUrl('https://wsrv.nl/?n=-1&w=360&url=' + encodeURIComponent(u)); if (r && !r.remote) return r; } catch (e) { }
        }
        return remote;   // 只能直接显示、没法转成本地数据：保存链接（图床以后失效就会打不开）
    }
    function askUrls() {
        return new Promise((res) => {
            const m = document.createElement('div'); m.className = 'v85-mask v86-top'; m.style.zIndex = 10000;
            m.innerHTML = '<div class="v85-sheet"><div class="v85-st">粘贴图片链接：一行一个，或一整段带链接的文字都行（各种常见格式会自动认；不用写描述，会自动识别）</div><textarea style="width:100%;height:110px;box-sizing:border-box;border-radius:10px;border:none;padding:10px;font:inherit;font-size:16px;background:rgba(120,120,128,.14);color:inherit" placeholder="https://…"></textarea><button class="v86-add" data-k="ok">导入</button><button class="v85-cancel" data-k="no">取消</button></div>';
            m.addEventListener('click', (e) => { const k = (e.target.closest('[data-k]') || {}).dataset; if (e.target === m || (k && k.k === 'no')) { m.remove(); res(null); } else if (k && k.k === 'ok') { const v = m.querySelector('textarea').value; m.remove(); res(v); } });
            document.body.appendChild(m);
        });
    }
    // ===== TA 换头像：同步到所有地方 / 恢复原头像 =====
    function avRows(cid) {
        const c = getChar(cid); if (!c) return '';
        let h = '';
        if (c.chatAv && c.chatAv !== c.avatarData) h += '<div class="cell-item" data-v86av="sync" style="cursor:pointer"><span>TA 换的头像只在聊天里生效 · 同步到所有地方</span><span class="cell-arrow">同步 ›</span></div>';
        if (c.avBak) h += '<div class="cell-item" data-v86av="restore" style="cursor:pointer"><span>恢复 TA 原来的头像（所有地方）</span><span class="cell-arrow">恢复 ›</span></div>';
        return h;
    }
    function avAction(cid, k) {
        const cs = getChars(), c = cs.find((x) => x.id === cid); if (!c) return;
        if (k === 'sync' && c.chatAv) { if (!c.avBak) c.avBak = { avatarData: c.avatarData || null, avatar: c.avatar || '' }; c.avatarData = c.chatAv; }
        else if (k === 'restore' && c.avBak) { if (c.avBak.avatarData) c.avatarData = c.avBak.avatarData; else delete c.avatarData; c.avatar = c.avBak.avatar; delete c.chatAv; delete c.avBak; }
        else return;
        if (!saveChars(cs)) return;
        try { if (typeof refreshChatIdentity === 'function') refreshChatIdentity(); } catch (e) { }
        try { renderChatList(); } catch (e) { }
        renderRow(); try { uiAlert(k === 'sync' ? '已同步到所有地方' : '已恢复原头像', 1600); } catch (e) { }
    }
    // 聊天详情里的入口
    function renderRow() {
        const app = document.getElementById('chatDetailApp'); if (!app || app.classList.contains('hidden')) return;
        const sa = app.querySelector('.scroll-area'); if (!sa) return;
        const cid = (typeof currentChatCharId !== 'undefined' && !(typeof currentGroupId !== 'undefined' && currentGroupId) && currentChatCharId) || null; if (!cid || !getChar(cid)) return;
        let box = document.getElementById('v86Stk');
        if (!box) { box = document.createElement('div'); box.id = 'v86Stk'; const g = document.getElementById('v85Gender'); sa.insertBefore(box, g ? g.nextSibling : sa.firstChild); box.addEventListener('click', (e) => { if (e.target.closest('[data-v86open]')) openCharStk(box._cid); else if (e.target.closest('[data-v86av]')) avAction(box._cid, e.target.closest('[data-v86av]').dataset.v86av); }); box.addEventListener('change', (e) => { const sel = e.target.closest('select[data-v86f]'); if (!sel) return; try { if (sel.value) store.setItem('cstkf_' + box._cid, sel.value); else store.removeItem('cstkf_' + box._cid); } catch (er) { } }); }
        box._cid = cid; const n = charStk(cid).length, cf = cFreq(cid), gl = { off: '不发', low: '偶尔', mid: '适中', high: '经常' }[gFreq()];
        const h = '<div class="cell-group"><div class="cell-item" data-v86open="1" style="cursor:pointer"><span>TA 的专属表情包（上传后 TA 会自己发）</span><span class="cell-arrow">' + (n ? n + ' 个' : '未添加') + ' ›</span></div>'
            + '<div class="cell-item"><span>TA 发表情包的频率</span><select data-v86f="1" style="border:none;background:transparent;color:inherit;font:inherit;text-align:right">'
            + [['', '跟随默认（' + gl + '）'], ['off', '不发'], ['low', '偶尔'], ['mid', '适中'], ['high', '经常']].map((o) => '<option value="' + o[0] + '"' + (o[0] === cf ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' + avRows(cid) + '</div>';
        if (box._h !== h) { box.innerHTML = h; box._h = h; }
    }
    const bootRow = () => { const app = document.getElementById('chatDetailApp'); if (app) { new MutationObserver(renderRow).observe(app, { attributes: true, attributeFilter: ['class'] }); renderRow(); } };

    // 聊天设置里的频率选择
    function build() {
        const anchor = document.getElementById('thoughtToggle') || document.getElementById('chatSplitToggle');
        if (!anchor || document.getElementById('stkFreqSel')) return;
        let row = anchor.closest('.cell-item'); if (!row) return;
        if (anchor.id === 'thoughtToggle' && row.nextElementSibling) row = row.nextElementSibling;   // 放在「心声外观」后面
        const d = document.createElement('div'); d.className = 'cell-item';
        d.innerHTML = '<span>表情包默认频率（每个聊天可在「聊天详情」单独改）</span><select id="stkFreqSel" style="border:none;background:transparent;color:inherit;font:inherit;text-align:right"><option value="off">不发</option><option value="low">偶尔</option><option value="mid">适中</option><option value="high">经常</option></select>';
        row.parentNode.insertBefore(d, row.nextSibling);
        const s = d.querySelector('select'); s.value = gFreq(); s.onchange = () => { try { store.setItem(K, s.value); } catch (e) { } };
    }
    const boot = () => { bootRow(); build(); const sa = document.getElementById('settingsApp'); if (sa) new MutationObserver(build).observe(sa, { attributes: true, attributeFilter: ['class'] }); };
    if (window.storeReady && window.storeReady.then) window.storeReady.then(boot, boot); else boot();
})();
