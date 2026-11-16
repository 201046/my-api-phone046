/* mehub.js —— 「我」页重整：大标题入口 + 二级页面，新增「钱包」和「收藏」
 *  · 「我」页只留头像卡 + 几个大标题：钱包 / 收藏 / 账号 / 我的人设 / 朋友圈权限 / 微信美化 CSS
 *    点进去才是原来的那些设置（个人信息、切换账号、小号资料、人设、权限、美化 CSS），原来的按钮和逻辑一个没动，只是搬进了二级页
 *    （别的文件以后再往「我」页里塞新板块，也会自动收进「更多」，不会又把页面弄乱）
 *  · 钱包：我自己的零钱（可充值 / 提现 / 直接改数）+ 角色给我的亲属卡（点进去就是原来的亲属卡页）+ 账单
 *    账单会自动记：我转账 / 发红包给 TA（扣零钱）、我收下 TA 的转账 / 红包（加零钱）、TA 退回（加零钱）、亲属卡消费
 *  · 收藏：聊天里长按任意一条消息 → 「收藏」。文字 / 语音 / 表情 / 图片 / 转账等都能收，按角色分开放，也能按类型筛选、搜索
 *  · 数据都在 store 里：xsjWallet（零钱 / 账单 / 开关）、xsjFavs（收藏）；亲属卡数据只读 xsjFamCard，不改它
 *  · 这个文件只新增、不改你原有的逻辑：对 pushHistory 只是「包一层」做记账 */
(function () {
    'use strict';
    if (window.MeHub) return;
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    const ld = (k, d) => { try { const v = JSON.parse(store.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    const sv = (k, v) => { try { store.setItem(k, JSON.stringify(v)); return true; } catch (e) { try { uiAlert('保存失败：存储空间不足'); } catch (_) { } return false; } };
    const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
    const uid = () => 'mh' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const yuan = (n) => '¥' + fmt(n);
    const p2 = (n) => (n < 10 ? '0' : '') + n;
    const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    const sameMonth = (ts, n) => { const d = new Date(ts); return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth(); };
    const hm = (ts) => { const d = new Date(ts); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
    const dayLabel = (ts) => { const d = new Date(ts), n = new Date(); if (sameDay(d, n)) return '今天'; if (sameDay(d, new Date(n.getTime() - 864e5))) return '昨天'; return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'; };
    const dateLabel = (ts) => { if (!ts) return ''; const d = new Date(ts); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hm(ts); };
    const num = (s, allowZero) => { const n = parseFloat(String(s == null ? '' : s).replace(/[,，¥￥\s元]/g, '')); if (!isFinite(n) || n < 0 || n >= 1e9) return NaN; if (n === 0 && !allowZero) return NaN; return r2(n); };
    const phoneEl = () => document.querySelector('.phone') || document.body;
    const charOf = (id) => { try { return getChar(id); } catch (e) { return null; } };
    const nameOfChar = (id) => { const c = charOf(id); if (!c) return 'TA'; try { return chatDispName(c) || c.name || 'TA'; } catch (e) { return c.remark || c.name || 'TA'; } };
    const groupOf = (id) => { try { return getGroup(id); } catch (e) { return null; } };
    const P = { billFilter: 'all', billN: 30, favSrc: 'all', favType: 'all', favGroup: 1, favQ: '' };

    /* ====================== 图标 ====================== */
    const IC = {
        wallet: '<path d="M4 8.500A2.500 2.500 0 0 1 6.500 6H17a1 1 0 0 1 1 1v2"/><path d="M4 8.500V17a2 2 0 0 0 2 2h12a1 1 0 0 0 1-1v-8H6.500A2.500 2.500 0 0 1 4 8.500z"/><circle cx="15.500" cy="14" r="1"/>',
        star: '<path d="M12 4l2.400 5 5.400.7-4 3.800 1 5.400L12 16.300 7.200 18.900l1-5.400-4-3.800 5.400-.7z"/>',
        swap: '<path d="M5 8.500h13l-3-3M19 15.500H6l3 3"/>',
        mask: '<circle cx="12" cy="8.500" r="3.700"/><path d="M4.500 20c.6-4 3.600-6 7.500-6s6.900 2 7.500 6"/>',
        eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
        brush: '<path d="M4 20c3 0 5-1.500 5-4 0-1.500-1-2.500-2.500-2.500S4 14.500 4 16.500V20z"/><path d="M8.500 13.500L19 3l2 2-10.500 10.500"/>',
        more: '<circle cx="6" cy="12" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="18" cy="12" r="1.300"/>',
        card: '<rect x="3.500" y="6" width="17" height="12" rx="2.500"/><path d="M3.500 10h17"/>',
        spark: '<path d="M12 4l1.800 4.600L18.500 10l-4.700 1.800L12 16.500l-1.800-4.700L5.500 10l4.700-1.400z"/><path d="M18.500 16.500v3M17 18h3"/>',
        arrowIn: '<path d="M12 5v13M6.500 12.500L12 18l5.500-5.500"/>',
        arrowOut: '<path d="M12 19V6M6.500 11.500L12 6l5.500 5.500"/>'
    };
    const svg = (p, s) => '<svg viewBox="0 0 24 24" width="' + (s || 20) + '" height="' + (s || 20) + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';

    /* ====================== 样式 ====================== */
    (function css() {
        if ($('mhStyle')) return;
        const s = document.createElement('style'); s.id = 'mhStyle';
        s.textContent = [
            '#mhHub{margin-bottom:6px}',
            '.mh-grp{background:var(--card-bg);border-radius:16px;overflow:hidden;margin-bottom:14px}',
            '.mh-row{display:flex;align-items:center;gap:12px;padding:13px 16px;border-bottom:.5px solid var(--border-color);cursor:pointer;-webkit-tap-highlight-color:transparent}',
            '.mh-row:last-child{border-bottom:none}.mh-row:active{background:color-mix(in srgb,var(--theme-color) 7%,transparent)}',
            '.mh-ic{width:30px;height:30px;border-radius:9px;display:flex;align-items:center;justify-content:center;color:#fff;flex-shrink:0}',
            '.mh-t{flex:1;font-size:16px;color:var(--theme-dark)}',
            '.mh-v{font-size:14px;color:var(--text-sub);display:flex;align-items:center;gap:6px}',
            '.mh-ar{color:var(--text-sub);font-size:18px;margin-left:2px}',
            '.mh-dot{width:8px;height:8px;border-radius:50%;background:var(--danger);display:inline-block}',
            '.me-card.mh-card{cursor:pointer}.me-card.mh-card .mh-ar{margin-left:auto}',
            '.mh-page .mh-back{min-width:60px;text-align:left}.mh-page .mh-hr{min-width:60px;text-align:right}',
            '.mh-page .mh-ttl{flex:1;text-align:center}',
            '.mh-body{padding:12px 16px 28px!important}',
            '.mh-sec{font-size:13px;color:var(--text-sub);margin:18px 4px 8px}',
            '.mh-hint{font-size:12px;line-height:1.6;color:var(--text-sub);margin:8px 4px}',
            '.mh-empty{background:var(--card-bg);border-radius:16px;padding:26px 16px;text-align:center;color:var(--text-sub);font-size:14px;line-height:1.9}',
            '.mh-empty small{font-size:12px;opacity:.85}',
            '.mh-wcard{border-radius:20px;padding:20px 20px 16px;color:var(--on-accent,#fff);background:linear-gradient(135deg,var(--theme-color),color-mix(in srgb,var(--theme-color) 60%,#3a2a3a));box-shadow:0 8px 22px color-mix(in srgb,var(--theme-color) 28%,transparent)}',
            '.mh-wl{font-size:13px;opacity:.85}.mh-wb{font-size:34px;font-weight:700;margin:4px 0 14px;letter-spacing:.5px;word-break:break-all}',
            '.mh-wbtns{display:flex;gap:8px}',
            '.mh-wbtns button{flex:1;border:none;border-radius:12px;padding:9px 0;font-size:14px;font-weight:600;color:inherit;background:rgba(255,255,255,.22);cursor:pointer}',
            '.mh-wbtns button:active{background:rgba(255,255,255,.36)}',
            '.mh-list{background:var(--card-bg);border-radius:16px;overflow:hidden}',
            '.mh-fam{display:flex;align-items:center;gap:12px;padding:13px 14px;border-bottom:.5px solid var(--border-color);cursor:pointer}',
            '.mh-fam:last-child{border-bottom:none}.mh-fam:active{background:color-mix(in srgb,var(--theme-color) 7%,transparent)}',
            '.mh-av{width:38px;height:38px;border-radius:50%;overflow:hidden;flex-shrink:0;background:color-mix(in srgb,var(--theme-color) 18%,#fff);color:var(--theme-color);display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:600}',
            '.mh-av.sm{width:22px;height:22px;font-size:11px}',
            '.mh-fm{flex:1;min-width:0}.mh-fm b{display:block;font-size:15px;font-weight:600;color:var(--theme-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
            '.mh-fm small{display:block;font-size:12px;color:var(--text-sub);margin-top:2px}',
            '.mh-meter{height:5px;border-radius:3px;background:color-mix(in srgb,var(--theme-color) 14%,transparent);margin-top:7px;overflow:hidden}.mh-meter i{display:block;height:100%;border-radius:3px;background:var(--theme-color)}',
            '.mh-chip{font-size:12px;padding:3px 9px;border-radius:10px;background:color-mix(in srgb,var(--theme-color) 14%,transparent);color:var(--theme-color);white-space:nowrap}',
            '.mh-chip.off{background:rgba(0,0,0,.06);color:var(--text-sub)}',
            '.mh-chips{display:flex;gap:8px;overflow-x:auto;padding:2px 0 8px;scrollbar-width:none}.mh-chips::-webkit-scrollbar{display:none}',
            '.mh-chips button{flex-shrink:0;display:flex;align-items:center;gap:6px;border:.5px solid var(--border-color);background:var(--card-bg);color:var(--theme-dark);border-radius:16px;padding:6px 12px;font-size:13px;cursor:pointer}',
            '.mh-chips button.on{background:var(--theme-color);border-color:var(--theme-color);color:var(--on-accent,#fff)}',
            '.mh-chips button em{font-style:normal;font-size:11px;opacity:.7}',
            '.mh-dayh{font-size:12px;color:var(--text-sub);margin:12px 4px 6px}',
            '.mh-bill{display:flex;align-items:center;gap:12px;padding:12px 14px;background:var(--card-bg);border-bottom:.5px solid var(--border-color)}',
            '.mh-bill:first-of-type{border-top-left-radius:16px;border-top-right-radius:16px}.mh-bill:last-child{border-bottom:none;border-bottom-left-radius:16px;border-bottom-right-radius:16px}',
            '.mh-bi{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;background:color-mix(in srgb,var(--theme-color) 12%,transparent);color:var(--theme-color)}',
            '.mh-bi.fam{background:rgba(0,0,0,.05);color:var(--text-sub)}',
            '.mh-bm{flex:1;min-width:0}.mh-bm b{display:block;font-size:14.5px;font-weight:500;color:var(--theme-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mh-bm small{display:block;font-size:12px;color:var(--text-sub);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
            '.mh-amt{font-size:16px;font-weight:600;color:var(--theme-dark);white-space:nowrap}.mh-amt.in{color:#d9822b}.mh-amt.fam{color:var(--text-sub);font-weight:500}',
            '.mh-morebtn,.mh-link{display:block;width:100%;border:none;background:none;color:var(--accent-text);font-size:14px;padding:12px;cursor:pointer}',
            '.mh-link.danger{color:var(--danger)}',
            '.mh-set{display:flex;align-items:center;justify-content:space-between;gap:12px;background:var(--card-bg);border-radius:16px;padding:14px 16px;font-size:14.5px}',
            '.mh-set small{display:block;font-size:12px;color:var(--text-sub);margin-top:3px;line-height:1.5}',
            '.mh-sw{position:relative;width:46px;height:28px;border-radius:14px;border:none;background:rgba(0,0,0,.16);flex-shrink:0;cursor:pointer;transition:background .18s}',
            '.mh-sw::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .18s}',
            '.mh-sw.on{background:var(--theme-color)}.mh-sw.on::after{transform:translateX(18px)}',
            '.mh-search input{width:100%;box-sizing:border-box;border:.5px solid var(--border-color);background:var(--card-bg);border-radius:14px;padding:10px 14px;font-size:14px;color:var(--theme-dark);outline:none;margin-bottom:10px}',
            '.mh-gh{display:flex;align-items:center;gap:8px;margin:14px 4px 8px;font-size:14px;color:var(--theme-dark)}.mh-gh small{color:var(--text-sub);font-size:12px}',
            '.mh-item{background:var(--card-bg);border-radius:16px;padding:13px 14px 10px;margin-bottom:10px}',
            '.mh-item .mh-who{font-size:12px;color:var(--text-sub);margin-bottom:7px;display:flex;align-items:center;gap:6px}',
            '.mh-txt{font-size:15px;line-height:1.6;color:var(--theme-dark);white-space:pre-wrap;word-break:break-word;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}.mh-txt.open{display:block}',
            '.mh-txt .mh-tag{color:var(--theme-color);font-weight:600}',
            '.mh-voice{display:inline-flex;align-items:center;gap:8px;padding:9px 16px;border-radius:16px;background:color-mix(in srgb,var(--theme-color) 14%,transparent);color:var(--theme-color);font-size:13px;cursor:pointer}',
            '.mh-voice i{display:inline-block;width:3px;border-radius:2px;background:currentColor}.mh-voice i:nth-child(1){height:8px}.mh-voice i:nth-child(2){height:14px}.mh-voice i:nth-child(3){height:10px}.mh-voice i:nth-child(4){height:16px}',
            '.mh-vtxt{display:none;margin-top:8px;font-size:14px;line-height:1.6;color:var(--theme-dark);white-space:pre-wrap;word-break:break-word}.mh-vtxt.on{display:block}',
            '.mh-face{font-size:32px;line-height:1.3;word-break:break-all}.mh-img{display:block;max-width:100%;max-height:220px;border-radius:12px}.mh-img.stk{max-width:130px;max-height:130px}',
            '.mh-cap{font-size:12px;color:var(--text-sub);margin-top:6px}',
            '.mh-foot{display:flex;align-items:center;justify-content:space-between;margin-top:8px;font-size:12px;color:var(--text-sub)}',
            '.mh-foot button{border:none;background:none;color:var(--text-sub);font-size:12px;padding:4px 6px;cursor:pointer}.mh-foot button.d{color:var(--danger)}',
            '#msgFavBtn.on{color:var(--theme-color)}'
        ].join('\n');
        document.head.appendChild(s);
    })();

    /* ====================== 二级页面（外壳 + 打开 / 关闭） ====================== */
    const pages = {};
    const DEFS = {
        wallet: { t: '钱包', render: renderWallet, onClick: walletClick },
        fav: { t: '收藏', render: renderFav, onClick: favClick, onInput: favInput },
        style: { t: '页面美化', render: renderStyle, onClick: styleClick, onInput: styleInput },
        profile: { t: '个人信息' }, acct: { t: '账号' }, persona: { t: '我的人设' },
        priv: { t: '朋友圈权限' }, css: { t: '微信美化 CSS' }, more: { t: '更多' }
    };
    function shell(key) {
        if (pages[key]) return pages[key];
        const d = DEFS[key]; const el = document.createElement('div');
        el.id = 'mhPg_' + key; el.className = 'app-screen mh-page hidden';
        el.innerHTML = '<div class="app-header"><button type="button" class="mh-back" data-a="back">‹ 返回</button><span class="mh-ttl">' + esc(d.t) + '</span><span class="mh-hr"></span></div><div class="scroll-area mh-body"></div>';
        phoneEl().appendChild(el);
        el.addEventListener('click', (e) => {
            const t = e.target.closest('[data-a]'); if (!t || !el.contains(t)) return;
            if (t.dataset.a === 'back') { closePage(key); return; }
            if (d.onClick) d.onClick(t.dataset.a, t, e);
        });
        if (d.onInput) el.addEventListener('input', (e) => d.onInput(e));
        return (pages[key] = { key: key, el: el, body: el.querySelector('.mh-body'), hr: el.querySelector('.mh-hr') });
    }
    function openPage(key) {
        if (!DEFS[key]) return;
        adopt();
        const p = shell(key);
        if (DEFS[key].render) DEFS[key].render(p);
        phoneEl().appendChild(p.el);          // 永远叠在最上面
        p.el.classList.remove('hidden'); p.body.scrollTop = 0;
    }
    function closePage(key) { const p = pages[key]; if (p) p.el.classList.add('hidden'); refreshHub(); }
    function closeAll() { Object.keys(pages).forEach((k) => pages[k].el.classList.add('hidden')); }

    /* ====================== 「我」页：大标题入口 ====================== */
    function row(key, color, icon, title) {
        return '<div class="mh-row" data-p="' + key + '"><span class="mh-ic" style="background:' + color + '">' + svg(icon, 18) + '</span><span class="mh-t">' + title + '</span><span class="mh-v" data-v="' + key + '"></span><span class="mh-ar">›</span></div>';
    }
    const grp = (a) => '<div class="mh-grp">' + a.join('') + '</div>';
    function buildHub() {
        const pane = document.querySelector('#wechatTabMe .scroll-area'); if (!pane) return false;
        if ($('mhHub')) return true;
        const hub = document.createElement('div'); hub.id = 'mhHub';
        hub.innerHTML = grp([row('wallet', '#f2b13c', IC.wallet, '钱包'), row('fav', '#f08f6a', IC.star, '收藏')])
            + grp([row('acct', '#78aee6', IC.swap, '账号'), row('persona', '#b995e0', IC.mask, '我的人设')])
            + grp([row('priv', '#6fcaa8', IC.eye, '朋友圈权限'), row('css', '#ef9db3', IC.brush, '微信美化 CSS'), row('style', '#9aa5c0', IC.spark, '钱包 / 收藏 / 我页 美化'), row('more', '#b3b3bc', IC.more, '更多')]);
        const card = pane.querySelector('.me-card');
        pane.insertBefore(hub, card ? card.nextSibling : pane.firstChild);
        hub.addEventListener('click', (e) => { const r = e.target.closest('[data-p]'); if (r) openPage(r.dataset.p); });
        if (card && !card.dataset.mh) {
            card.dataset.mh = '1'; card.classList.add('mh-card');
            card.insertAdjacentHTML('beforeend', '<span class="mh-ar">›</span>');
            card.addEventListener('click', () => openPage('profile'));
        }
        return true;
    }
    // 把原来「我」页里散着的板块，搬进各自的二级页（元素本身不重建，原来绑的按钮 / 事件都还在）
    function adopt() {
        const pane = document.querySelector('#wechatTabMe .scroll-area'); if (!pane) return;
        const sec = (id) => { const e = $(id); return e && e.closest('.me-section'); };
        const map = { profile: sec('editName'), priv: sec('privacySettings'), persona: $('personaSection'), acct: $('xhMe'), css: sec('wxCssMeBtn') };
        Object.keys(map).forEach((k) => { const el = map[k]; if (!el) return; const p = shell(k); if (el.parentNode !== p.body) p.body.appendChild(el); });
        Array.from(pane.children).forEach((ch) => { if (ch.classList && ch.classList.contains('me-section')) shell('more').body.appendChild(ch); });
        refreshHub();
    }
    function refreshHub() {
        const hub = $('mhHub'); if (!hub) return;
        const set = (k, v) => { const e = hub.querySelector('[data-v="' + k + '"]'); if (e) e.innerHTML = v; };
        set('wallet', yuan(wal().bal));
        const n = favs().length; set('fav', n ? n + ' 条' : '');
        let x = {}; try { x = JSON.parse(store.getItem('xhData') || '{}') || {}; } catch (e) { }
        set('acct', (x.mode === 'alt' ? '小号' : '主号') + (x.unseen ? '<i class="mh-dot"></i>' : ''));
        const pc = pages.persona ? pages.persona.body.querySelectorAll('.x28-prow').length : 0; set('persona', pc ? pc + ' 套' : '');
        const mr = hub.querySelector('[data-p="more"]'); if (mr) mr.style.display = pages.more && pages.more.body.children.length ? '' : 'none';
    }

    /* ====================== 钱包：数据 + 记账 ====================== */
    const KW = 'xsjWallet';
    const wal = () => Object.assign({ bal: 5200, bills: [], link: 1, set: 0 }, ld(KW, null) || {});
    function wmut(fn) { const w = wal(); fn(w); w.bal = r2(w.bal); if (w.bills.length > 400) w.bills.length = 400; sv(KW, w); return w; }
    const addBill = (w, b) => { w.bills.unshift(Object.assign({ id: uid(), ts: Date.now() }, b)); };
    let lastSig = '', lastAt = 0;
    function track(charId, msg) {
        if (!msg || !charId) return;
        const w0 = wal(); if (!w0.link) return;
        const c = String(msg.content || ''); let m, kind = null, amt = 0, title = '';
        const nm = nameOfChar(charId);
        if (msg.role === 'user' && !msg.urecv && !msg.recv) {
            if ((m = /^\[转账\]¥([\d.]+)/.exec(c))) { kind = 'out'; amt = parseFloat(m[1]); title = '转账给 ' + nm; }
            else if ((m = /^\[红包\][\s\S]* ¥([\d.]+)$/.exec(c))) { kind = 'out'; amt = parseFloat(m[1]); title = '红包给 ' + nm; }
        } else if (msg.role === 'user' && msg.urecv) {
            if ((m = /^\[已收款\]¥([\d.]+)/.exec(c))) { kind = 'in'; amt = parseFloat(m[1]); title = '收到 ' + nm + ' 的转账'; }
            else if ((m = /^\[已领取红包\]¥([\d.]+)/.exec(c))) { kind = 'in'; amt = parseFloat(m[1]); title = '领取 ' + nm + ' 的红包'; }
        } else if (msg.role === 'assistant' && msg.recv) {
            if ((m = /^\[已退还\]¥([\d.]+)/.exec(c))) { kind = 'in'; amt = parseFloat(m[1]); title = nm + ' 退还了转账'; }
            else if ((m = /^\[已退回红包\]¥([\d.]+)/.exec(c))) { kind = 'in'; amt = parseFloat(m[1]); title = nm + ' 退回了红包'; }
        }
        if (!kind || !(amt > 0)) return;
        const sig = charId + '|' + msg.role + '|' + c; if (sig === lastSig && Date.now() - lastAt < 1500) return; lastSig = sig; lastAt = Date.now();
        let short = false;
        wmut((w) => {
            if (kind === 'out') { if (w.bal < amt) short = true; w.bal = Math.max(0, w.bal - amt); }
            else w.bal += amt;
            addBill(w, { type: kind, amt: r2(amt), title: title, cid: charId, tag: 'chat', short: short ? 1 : 0 });
        });
        if (short) { try { uiAlert('零钱不够啦，余额已清零。到「我 → 钱包」可以充值', 2800); } catch (e) { } }
        const wp = pages.wallet; if (wp && !wp.el.classList.contains('hidden')) renderWallet(wp);
        refreshHub();
    }
    (function wrapPush() {
        const o = window.pushHistory; if (typeof o !== 'function' || o.__mh) return;
        window.pushHistory = function (charId, msg) { try { track(charId, msg); } catch (e) { } return o.apply(this, arguments); };
        window.pushHistory.__mh = 1;
    })();

    /* ====================== 钱包：亲属卡（只读 xsjFamCard） ====================== */
    function usedOf(e, dir) {
        const c = e[dir]; if (!c || c.st !== 'active') return 0; const n = new Date();
        return r2((e.rec || []).filter((r) => r.via === dir && r.ts >= (c.since || 0) && (c.per !== 'month' || sameMonth(r.ts, n))).reduce((s, r) => s + r.amt, 0));
    }
    const cardName = () => { try { return (window.XFC && XFC.style && XFC.style().name) || '亲属卡'; } catch (e) { return '亲属卡'; } };
    function famRows() {
        const all = ld('xsjFamCard', {}) || {}, rows = [];
        Object.keys(all).forEach((id) => {
            if (!charOf(id)) return;
            const e = Object.assign({ c2u: null, u2c: null, rec: [] }, all[id]);
            ['c2u', 'u2c'].forEach((dir) => {
                const cd = e[dir]; if (!cd || cd.st === 'declined' || cd.st === 'off') return;
                const u = usedOf(e, dir), left = Math.max(0, r2(cd.limit - u));
                rows.push({ id: id, dir: dir, cd: cd, used: u, left: left, pct: cd.limit > 0 ? Math.min(100, Math.round(u / cd.limit * 100)) : 0 });
            });
        });
        rows.sort((a, b) => (a.dir === b.dir ? 0 : a.dir === 'c2u' ? -1 : 1));
        return rows;
    }
    function avatarOf(id) {
        if (id === '__note') return '✎';
        const c = charOf(id);
        if (c) { try { const h = charAvatarInner(c); if (h) return h; } catch (e) { } return esc(String(nameOfChar(id)).slice(0, 1)); }
        const g = groupOf(id); return esc(String((g && g.name) || '群').slice(0, 1));
    }
    function allBills() {
        const a = wal().bills.map((b) => Object.assign({ src: 'wal' }, b));
        const fam = ld('xsjFamCard', {}) || {};
        Object.keys(fam).forEach((id) => {
            if (!charOf(id)) return; const nm = nameOfChar(id);
            (fam[id].rec || []).forEach((r) => {
                if (r.via === 'c2u' && r.who === 'u') a.push({ src: 'fam', type: 'out', amt: r.amt, ts: r.ts, title: r.shop || (cardName() + '消费'), sub: cardName() + ' · 花的是 ' + nm + ' 的钱', cid: id });
                else if (r.via === 'u2c' && r.who !== 'u') a.push({ src: 'fam', type: 'out', amt: r.amt, ts: r.ts, title: nm + ' · ' + (r.shop || '消费'), sub: nm + ' 刷了你给 TA 的' + cardName(), cid: id });
            });
        });
        a.sort((x, y) => y.ts - x.ts); return a;
    }

    /* ====================== 钱包：页面 ====================== */
    function renderWallet(p) {
        const w = wal(), fam = famRows(), cn = cardName();
        let bills = allBills(); if (P.billFilter === 'wal') bills = bills.filter((b) => b.src === 'wal'); else if (P.billFilter === 'fam') bills = bills.filter((b) => b.src === 'fam');
        const shown = bills.slice(0, P.billN);
        let h = '<div class="mh-wcard"><div class="mh-wl">零钱</div><div class="mh-wb">' + yuan(w.bal) + '</div><div class="mh-wbtns"><button type="button" data-a="topup">充值</button><button type="button" data-a="cash">提现</button><button type="button" data-a="adj">修改余额</button></div></div>';
        if (!w.set) h += '<p class="mh-hint">这是「你自己」的零钱，和 TA 们的零钱完全分开。默认放了 ¥5,200.00，点「修改余额」可以改成你想要的数。</p>';
        h += '<div class="mh-sec">' + esc(cn) + '</div>';
        if (fam.length) {
            h += '<div class="mh-list">' + fam.map((r) => {
                const nm = nameOfChar(r.id), c2u = r.dir === 'c2u', st = r.cd.st;
                const chip = st === 'pending' ? (c2u ? '待领取' : '待 TA 领取') : (c2u ? '可刷 TA 的钱' : '我出钱');
                const sub = st === 'active' ? ((r.cd.per === 'month' ? '每月 ' : '总共 ') + yuan(r.cd.limit) + ' · 已用 ' + yuan(r.used) + ' · 剩余 ' + yuan(r.left)) : ((r.cd.per === 'month' ? '每月额度 ' : '总额度 ') + yuan(r.cd.limit));
                return '<div class="mh-fam" data-a="fam" data-id="' + esc(r.id) + '"><span class="mh-av">' + avatarOf(r.id) + '</span><div class="mh-fm"><b>' + (c2u ? esc(nm) + ' 送我的' + esc(cn) : '我给 ' + esc(nm) + ' 的' + esc(cn)) + '</b><small>' + esc(sub) + '</small>'
                    + (st === 'active' ? '<div class="mh-meter"><i style="width:' + r.pct + '%"></i></div>' : '') + '</div><span class="mh-chip' + (st === 'pending' ? ' off' : '') + '">' + chip + '</span></div>';
            }).join('') + '</div>';
        } else h += '<div class="mh-empty">还没有' + esc(cn) + '<br><small>在和 TA 的聊天里点「＋ → 亲属卡」就能开通；TA 也可能主动送你一张</small></div>';
        h += '<div class="mh-sec">账单</div><div class="mh-chips">'
            + [['all', '全部'], ['wal', '零钱'], ['fam', cn]].map((x) => '<button type="button" data-a="bf" data-f="' + x[0] + '" class="' + (P.billFilter === x[0] ? 'on' : '') + '">' + esc(x[1]) + '</button>').join('') + '</div>';
        if (!shown.length) h += '<div class="mh-empty">这里还没有账单<br><small>转账 / 红包 / ' + esc(cn) + '消费都会自动记在这里</small></div>';
        else {
            let last = '';
            shown.forEach((b) => {
                const dl = dayLabel(b.ts); if (dl !== last) { if (last) h += '</div>'; h += '<div class="mh-dayh">' + dl + '</div><div>'; last = dl; }
                const fm = b.src === 'fam', inn = b.type === 'in';
                const sub = hm(b.ts) + ' · ' + (b.sub || (b.short ? '零钱不够，余额已清零' : b.tag === 'topup' ? '虚拟充值' : b.tag === 'cash' ? '虚拟提现' : b.tag === 'adj' ? '手动调整' : nameOfChar(b.cid)));
                h += '<div class="mh-bill"><span class="mh-bi' + (fm ? ' fam' : '') + '">' + svg(fm ? IC.card : (inn ? IC.arrowIn : IC.arrowOut), 18) + '</span><div class="mh-bm"><b>' + esc(b.title) + '</b><small>' + esc(sub) + '</small></div><span class="mh-amt ' + (fm ? 'fam' : inn ? 'in' : '') + '">' + (inn ? '+' : '-') + yuan(b.amt) + '</span></div>';
            });
            if (last) h += '</div>';
            if (bills.length > shown.length) h += '<button type="button" class="mh-morebtn" data-a="morebills">查看更多（还有 ' + (bills.length - shown.length) + ' 条）</button>';
        }
        h += '<div class="mh-sec">设置</div><div class="mh-set"><div>转账 / 红包联动零钱<small>开着：我给 TA 转账、发红包会从零钱里扣，收下 TA 的会加上，并自动记账</small></div><button type="button" class="mh-sw' + (w.link ? ' on' : '') + '" data-a="sw" aria-label="联动零钱"></button></div>'
            + '<button type="button" class="mh-link danger" data-a="clr">清空我的账单</button>';
        p.body.innerHTML = h;
    }
    async function walletClick(a, t) {
        const re = () => { const p = pages.wallet; if (p) renderWallet(p); refreshHub(); };
        if (a === 'topup') {
            const v = num(await uiPrompt('充值多少元？（只是记在小手机里的虚拟零钱）', '', { placeholder: '例如 520' })); if (!v) return;
            wmut((w) => { w.bal += v; addBill(w, { type: 'in', amt: v, title: '零钱充值', tag: 'topup' }); }); re();
        } else if (a === 'cash') {
            const w0 = wal(); const v = num(await uiPrompt('提现多少元？（当前零钱 ' + yuan(w0.bal) + '）', '', { placeholder: '例如 100' })); if (!v) return;
            if (v > w0.bal) { uiAlert('零钱不够哦'); return; }
            wmut((w) => { w.bal -= v; addBill(w, { type: 'out', amt: v, title: '零钱提现', tag: 'cash' }); }); re();
        } else if (a === 'adj') {
            const w0 = wal(); const raw = await uiPrompt('把我的零钱改成多少元？', String(w0.bal), { placeholder: '例如 5200' }); if (raw == null) return;
            const v = num(raw, true); if (isNaN(v)) { uiAlert('金额不对哦'); return; }
            const d = r2(v - w0.bal);
            wmut((w) => { w.bal = v; w.set = 1; if (d !== 0) addBill(w, { type: d > 0 ? 'in' : 'out', amt: Math.abs(d), title: '余额调整', tag: 'adj' }); }); re();
        } else if (a === 'sw') { wmut((w) => { w.link = w.link ? 0 : 1; }); re(); }
        else if (a === 'clr') { if (!(await uiConfirm('清空我的账单吗？（只清账单记录，零钱余额不变；' + cardName() + '里的消费记录也不受影响）'))) return; wmut((w) => { w.bills = []; }); re(); }
        else if (a === 'bf') { P.billFilter = t.dataset.f || 'all'; P.billN = 30; re(); }
        else if (a === 'morebills') { P.billN += 30; re(); }
        else if (a === 'fam') {
            try {
                if (!window.XFC || !XFC.open) { uiAlert('亲属卡功能还没加载好'); return; }
                XFC.open(t.dataset.id);
                const f = $('fcApp'); if (f) {
                    phoneEl().appendChild(f);   // 保证亲属卡页盖在钱包页上面
                    if (!f._mh) { f._mh = 1; new MutationObserver(() => { if (f.classList.contains('hidden')) { const p = pages.wallet; if (p && !p.el.classList.contains('hidden')) renderWallet(p); } }).observe(f, { attributes: true, attributeFilter: ['class'] }); }
                }
            } catch (e) { uiAlert('打不开：' + (e && e.message || e)); }
        }
    }

    /* ====================== 收藏：数据 ====================== */
    const KF = 'xsjFavs';
    const favs = () => { const a = ld(KF, []); return Array.isArray(a) ? a : []; };
    const favSig = (cid, m) => cid + '|' + (m.ts || '') + '|' + String(m.content == null ? '' : m.content).slice(0, 80) + '|' + (m.face || '');
    function buildFav(m) {
        const c = String(m.content == null ? '' : m.content); let kind = 'text', text = c, r;
        const face = m.face || '', img = m.img || '';
        if (/^\[(?:语音消息|语音)\]/.test(c)) { kind = 'voice'; text = c.replace(/^\[(?:语音消息|语音)\]/, ''); }
        else if (/^\[表情包:/.test(c) && (face || img)) { kind = 'sticker'; text = c.replace(/^\[表情包:([\s\S]*?)\]$/, '$1'); }
        else if (img && /^\[(图片|表情包)\]/.test(c)) { kind = /^\[表情包\]/.test(c) ? 'sticker' : 'image'; text = ''; }
        else if (m.photoDesc) { kind = 'image'; const d = m.photoDesc; text = typeof d === 'string' ? d : String(d.desc || d.text || d.description || ''); }
        else if (/^\[[^\]\n]{1,10}\]/.test(c) && !m.gen) { kind = 'other'; text = c.replace(/^\[([^\]]+)\]/, '【$1】'); }
        else if (m.gen) { kind = 'other'; text = c; }
        if (!text && !img && !face) return null;
        return { kind: kind, text: text.slice(0, 4000), face: face, img: img };
    }
    function shrink(url) {
        return new Promise((res) => {
            if (!url || url.length < 260000 || !/^data:image/.test(url)) { res(url); return; }
            const im = new Image();
            im.onload = () => { try { const k = Math.min(1, 720 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); res(cv.toDataURL('image/jpeg', 0.82)); } catch (e) { res(url); } };
            im.onerror = () => res(url); im.src = url;
        });
    }
    async function toggleFav(m, cid, isGroup) {
        if (!m || !cid) return;
        const sig = favSig(cid, m), a = favs(), i = a.findIndex((x) => x.sig === sig);
        if (i >= 0) { a.splice(i, 1); sv(KF, a); uiAlert('已取消收藏'); refreshHub(); return; }
        const f = buildFav(m); if (!f) { uiAlert('这条消息没有可以收藏的内容'); return; }
        if (f.img) f.img = await shrink(f.img);
        f.id = uid(); f.sig = sig; f.cid = cid; f.grp = isGroup ? 1 : 0;
        f.cname = isGroup ? ((groupOf(cid) || {}).name || '群聊') : nameOfChar(cid);
        f.who = m.role === 'user' ? 'me' : 'ta'; f.ts = m.ts || 0; f.fts = Date.now();
        if (isGroup && f.who === 'ta') f.spk = String(m.name || m.speaker || m.sender || '');
        a.unshift(f);
        if (!sv(KF, a)) return;
        uiAlert('已收藏 ✓ 可以在「我 → 收藏」里看到', 2200); refreshHub();
    }
    const srcName = (f) => f.cid === '__note' ? '我的笔记' : f.grp ? ((groupOf(f.cid) || {}).name || f.cname || '群聊') : (charOf(f.cid) ? nameOfChar(f.cid) : (f.cname || 'TA'));
    const TYPES = [['all', '全部'], ['text', '消息'], ['voice', '语音'], ['sticker', '表情'], ['image', '图片'], ['note', '笔记'], ['other', '其他']];

    /* ====================== 收藏：页面 ====================== */
    function renderFav(p) {
        const all = favs(), srcs = {};
        all.forEach((f) => { const s = srcs[f.cid] || (srcs[f.cid] = { cid: f.cid, n: 0, last: 0 }); s.n++; s.last = Math.max(s.last, f.fts || 0); });
        const sl = Object.keys(srcs).map((k) => srcs[k]).sort((a, b) => b.last - a.last);
        if (P.favSrc !== 'all' && !srcs[P.favSrc]) P.favSrc = 'all';
        p.hr.innerHTML = '<button type="button" data-a="addnote">＋笔记</button>' + (all.length ? '<button type="button" data-a="grp">' + (P.favGroup ? '按时间' : '按角色') + '</button>' : '');
        if (!all.length) { p.body.innerHTML = '<div class="mh-empty">还没有收藏<br><small>在聊天里长按一条消息，点「收藏」就会放到这里。<br>文字、语音、表情、图片都可以收，不同角色会分开放。<br>也可以点右上角「＋笔记」自己写一条。</small></div>'; return; }
        const nameFor = (cid) => { const f = all.find((x) => x.cid === cid); return srcName(f); };
        p.body.innerHTML = '<div class="mh-search"><input id="mhFavQ" type="text" placeholder="搜索收藏的内容" value="' + esc(P.favQ) + '" autocomplete="off"></div>'
            + '<div class="mh-chips"><button type="button" data-a="src" data-c="all" class="' + (P.favSrc === 'all' ? 'on' : '') + '">全部 <em>' + all.length + '</em></button>'
            + sl.map((s) => '<button type="button" data-a="src" data-c="' + esc(s.cid) + '" class="' + (P.favSrc === s.cid ? 'on' : '') + '"><span class="mh-av sm">' + avatarOf(s.cid) + '</span>' + esc(nameFor(s.cid)) + ' <em>' + s.n + '</em></button>').join('') + '</div>'
            + '<div class="mh-chips">' + TYPES.map((t) => '<button type="button" data-a="typ" data-t="' + t[0] + '" class="' + (P.favType === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div>'
            + '<div id="mhFavList"></div>';
        paintFavList();
    }
    function itemHtml(f, showSrc) {
        const who = f.kind === 'note' ? '笔记' : f.who === 'me' ? '我说' : (f.grp ? (f.spk || '群成员') : srcName(f)) + ' 说';
        let body;
        if (f.kind === 'voice') { const secs = Math.max(1, Math.min(60, Math.round((f.text || '').length / 3))); body = '<div class="mh-voice" data-a="play"><span style="display:inline-flex;align-items:center;gap:3px;height:16px"><i></i><i></i><i></i><i></i></span>' + secs + '"</div><div class="mh-vtxt">' + esc(f.text) + '</div>'; }
        else if (f.kind === 'sticker') body = (f.face ? '<div class="mh-face">' + esc(f.face) + '</div>' : (f.img ? '<img class="mh-img stk" src="' + f.img + '" alt="">' : '')) + (f.text ? '<div class="mh-cap">' + esc(f.text) + '</div>' : '');
        else if (f.kind === 'image') body = (f.img ? '<img class="mh-img" src="' + f.img + '" alt="">' : '') + (f.text ? '<div class="mh-cap">' + esc(f.text) + '</div>' : '');
        else if (f.kind === 'other') body = '<div class="mh-txt open">' + esc(f.text).replace(/^【([^】]+)】/, '<span class="mh-tag">【$1】</span>') + '</div>';
        else body = '<div class="mh-txt" data-a="exp">' + esc(f.text) + '</div>';
        const canCopy = !!f.text;
        return '<div class="mh-item" data-id="' + esc(f.id) + '">' + (showSrc ? '<div class="mh-who"><span class="mh-av sm">' + avatarOf(f.cid) + '</span>' + esc(srcName(f)) + (f.grp ? ' · 群聊' : '') + ' · ' + esc(who) + '</div>' : '<div class="mh-who">' + esc(who) + '</div>') + body
            + '<div class="mh-foot"><span>' + esc(dateLabel(f.ts || f.fts)) + '</span><span>' + (canCopy ? '<button type="button" data-a="copy">复制</button>' : '') + (f.kind === 'note' ? '<button type="button" data-a="editnote">编辑</button>' : '') + '<button type="button" class="d" data-a="del">' + (f.kind === 'note' ? '删除' : '取消收藏') + '</button></span></div></div>';
    }
    function paintFavList() {
        const box = $('mhFavList'); if (!box) return;
        const q = P.favQ.trim().toLowerCase();
        const list = favs().filter((f) => (P.favSrc === 'all' || f.cid === P.favSrc) && (P.favType === 'all' || f.kind === P.favType) && (!q || (f.text || '').toLowerCase().indexOf(q) >= 0 || srcName(f).toLowerCase().indexOf(q) >= 0));
        if (!list.length) { box.innerHTML = '<div class="mh-empty">没有符合的收藏</div>'; return; }
        const single = P.favSrc !== 'all';
        if (!single && P.favGroup) {
            const g = {}, order = [];
            list.forEach((f) => { if (!g[f.cid]) { g[f.cid] = []; order.push(f.cid); } g[f.cid].push(f); });
            box.innerHTML = order.map((cid) => '<div class="mh-gh"><span class="mh-av sm">' + avatarOf(cid) + '</span><b>' + esc(srcName(g[cid][0])) + (g[cid][0].grp ? ' · 群聊' : '') + '</b><small>' + g[cid].length + ' 条</small></div>' + g[cid].map((f) => itemHtml(f, false)).join('')).join('');
        } else box.innerHTML = list.map((f) => itemHtml(f, !single)).join('');
    }
    function favInput(e) { if (e.target && e.target.id === 'mhFavQ') { P.favQ = e.target.value; paintFavList(); } }
    async function favClick(a, t) {
        const p = pages.fav;
        const item = t.closest('.mh-item'), f = item ? favs().find((x) => x.id === item.dataset.id) : null;
        if (a === 'addnote') {
            const v = await uiPrompt('写一条笔记', '', { multi: true, placeholder: '想记下什么都可以' }); if (v == null || !String(v).trim()) return;
            const arr = favs(), id = uid(); arr.unshift({ id: id, sig: 'note|' + id, kind: 'note', text: String(v).trim().slice(0, 4000), face: '', img: '', cid: '__note', grp: 0, cname: '我的笔记', who: 'me', ts: Date.now(), fts: Date.now() });
            if (sv(KF, arr)) { P.favSrc = 'all'; P.favType = 'all'; renderFav(p); refreshHub(); }
        }
        else if (a === 'editnote' && f) {
            const v = await uiPrompt('修改笔记', f.text, { multi: true }); if (v == null || !String(v).trim()) return;
            const arr = favs(), x = arr.find((y) => y.id === f.id); if (x) { x.text = String(v).trim().slice(0, 4000); sv(KF, arr); renderFav(p); }
        }
        else if (a === 'src') { P.favSrc = t.dataset.c || 'all'; renderFav(p); }
        else if (a === 'typ') { P.favType = t.dataset.t || 'all'; renderFav(p); }
        else if (a === 'grp') { P.favGroup = P.favGroup ? 0 : 1; renderFav(p); }
        else if (a === 'exp') t.classList.toggle('open');
        else if (a === 'copy' && f) { try { copyText(f.text); uiAlert('已复制'); } catch (e) { try { navigator.clipboard.writeText(f.text); uiAlert('已复制'); } catch (_) { } } }
        else if (a === 'del' && f) { if (!(await uiConfirm('取消收藏这一条吗？'))) return; sv(KF, favs().filter((x) => x.id !== f.id)); renderFav(p); refreshHub(); }
        else if (a === 'play' && f) {
            try { if (f.who === 'ta' && !f.grp && window.ChatX && ChatX.playVoice) ChatX.playVoice(f.text, f.cid); } catch (e) { }
            const v = item.querySelector('.mh-vtxt'); if (v) v.classList.toggle('on');
        }
    }

    /* ====================== 聊天里长按消息 → 收藏 ====================== */
    function hookSheet() {
        const sheet = $('msgSheet'), acts = sheet && sheet.querySelector('.msg-actions'); if (!acts || $('msgFavBtn')) return;
        const cp = $('msgCopyBtn'), b = document.createElement('button'); b.className = 'btn-secondary'; b.id = 'msgFavBtn'; b.type = 'button'; b.textContent = '收藏';
        acts.insertBefore(b, cp ? cp.nextSibling : acts.firstChild);
        const cur = () => {
            try {
                if (typeof msgSel === 'undefined' || !msgSel) return null;
                const m = curHistory()[msgSel.idx]; if (!m) return null;
                const grp = !!currentGroupId, cid = grp ? currentGroupId : currentChatCharId; if (!cid) return null;
                return { m: m, cid: cid, grp: grp };
            } catch (e) { return null; }
        };
        new MutationObserver(() => {
            if (sheet.classList.contains('hidden')) return;
            const c = cur(); b.classList.toggle('hidden', !c);
            const on = !!c && favs().some((x) => x.sig === favSig(c.cid, c.m));
            b.textContent = on ? '取消收藏' : '收藏'; b.classList.toggle('on', on);
        }).observe(sheet, { attributes: true, attributeFilter: ['class'] });
        b.onclick = () => { const c = cur(); if (!c) return; try { closeMsgSheet(); } catch (e) { } toggleFav(c.m, c.cid, c.grp); };
    }

    /* ====================== 美化（钱包卡片 / 圆角 / 「我」页图标） ====================== */
    const KS = 'xsjMeHubStyle';
    const WP = {
        theme: { n: '主题色' },
        gold: { n: '暖金', a: '#f6d58a', b: '#d9a24a', fg: '#4a3410' },
        rose: { n: '雾粉', a: '#f8c4d2', b: '#d98aa0', fg: '#5a2433' },
        sky: { n: '雾蓝', a: '#a9cdf2', b: '#5f8fc4', fg: '#ffffff' },
        mint: { n: '薄荷', a: '#a8e3cb', b: '#4fa88a', fg: '#ffffff' },
        cream: { n: '奶油', a: '#fff4e3', b: '#e7d2b3', fg: '#6d5a45' },
        ink: { n: '墨金', a: '#3a3940', b: '#17161a', fg: '#ead3a0' },
        custom: { n: '自选' }
    };
    const sty = () => Object.assign({ wp: 'theme', ca: '#f4a9ba', cb: '#c98aa0', fg: 'auto', img: '', r: 16, ir: 9, im: 'pastel', ic: '#f4a9ba' }, ld(KS, null) || {});
    function lum(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 1; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
    function applyStyle() {
        let el = $('mhStyleUser'); if (!el) { el = document.createElement('style'); el.id = 'mhStyleUser'; document.head.appendChild(el); }
        const s = sty(), R = Math.max(0, Math.min(40, +s.r || 0)), IR = +s.ir >= 15 ? '50%' : Math.max(0, +s.ir || 0) + 'px';
        let c = '.mh-grp,.mh-list,.mh-item,.mh-set,.mh-empty{border-radius:' + R + 'px}.mh-bill:first-of-type{border-top-left-radius:' + R + 'px;border-top-right-radius:' + R + 'px}.mh-bill:last-child{border-bottom-left-radius:' + R + 'px;border-bottom-right-radius:' + R + 'px}.mh-wcard{border-radius:' + (R + 4) + 'px}.mh-ic{border-radius:' + IR + '}';
        if (s.im === 'theme') c += '.mh-ic{background:var(--theme-color)!important}'; else if (s.im === 'custom') c += '.mh-ic{background:' + s.ic + '!important}';
        let a = null, b = null, fg = null;
        if (s.wp === 'custom') { a = s.ca; b = s.cb; } else if (WP[s.wp] && WP[s.wp].a) { a = WP[s.wp].a; b = WP[s.wp].b; fg = WP[s.wp].fg; }
        if (s.fg === 'light') fg = '#ffffff'; else if (s.fg === 'dark') fg = '#2a2024'; else if (!fg && a) fg = (lum(a) + lum(b)) / 2 > 0.62 ? '#2a2024' : '#ffffff';
        if (a || s.img) {
            const base = a ? 'linear-gradient(135deg,' + a + ',' + b + ')' : 'linear-gradient(135deg,var(--theme-color),color-mix(in srgb,var(--theme-color) 60%,#3a2a3a))';
            c += '.mh-wcard{background:' + (s.img ? 'linear-gradient(rgba(0,0,0,.16),rgba(0,0,0,.16)),url("' + s.img + '") center/cover' : base) + '!important;' + (fg || s.img ? 'color:' + (s.img && !s.fg.match(/light|dark/) ? '#fff' : (fg || '#fff')) + '!important;' : '') + '}';
            const dark = fg === '#2a2024' && !s.img; c += '.mh-wbtns button{background:' + (dark ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.24)') + '!important}';
        }
        el.textContent = c;
    }
    function renderStyle(p) {
        const s = sty(), cn = ['<div class="mh-sec" style="margin-top:4px">预览</div><div class="mh-wcard"><div class="mh-wl">零钱</div><div class="mh-wb">¥5,200.00</div><div class="mh-wbtns"><button type="button">充值</button><button type="button">提现</button><button type="button">修改余额</button></div></div>',
            '<div class="mh-grp" style="margin-top:12px">' + row('x1', '#f2b13c', IC.wallet, '钱包') + row('x2', '#f08f6a', IC.star, '收藏') + '</div>'];
        cn.push('<div class="mh-sec">钱包卡片配色</div><div class="mh-chips">' + Object.keys(WP).map((k) => '<button type="button" data-a="wp" data-k="' + k + '" class="' + (s.wp === k ? 'on' : '') + '">' + WP[k].n + '</button>').join('') + '</div>');
        if (s.wp === 'custom') cn.push('<div class="mh-set"><span>渐变两端颜色</span><span style="display:flex;gap:8px"><input type="color" data-k="ca" value="' + s.ca + '"><input type="color" data-k="cb" value="' + s.cb + '"></span></div>');
        cn.push('<div class="mh-set" style="margin-top:8px"><span>卡片文字</span><span class="mh-chips" style="padding:0">' + [['auto', '自动'], ['light', '白字'], ['dark', '深字']].map((x) => '<button type="button" data-a="fg" data-k="' + x[0] + '" class="' + (s.fg === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</span></div>');
        cn.push('<div class="mh-set" style="margin-top:8px"><span>卡片背景图<small>' + (s.img ? '已设置（盖在配色上面）' : '不设置就用上面的配色') + '</small></span><span style="display:flex;gap:6px"><button type="button" class="mh-chip" style="border:none" data-a="pickimg">选图片</button>' + (s.img ? '<button type="button" class="mh-chip off" style="border:none" data-a="clrimg">去掉</button>' : '') + '</span><input type="file" id="mhStImg" accept="image/*" style="display:none"></div>');
        cn.push('<div class="mh-sec">圆角</div><div class="mh-set"><span>卡片圆角 <b data-o="r">' + s.r + '</b></span><input type="range" min="0" max="32" step="1" value="' + s.r + '" data-k="r" style="width:50%"></div>');
        cn.push('<div class="mh-sec">「我」页大标题图标</div><div class="mh-chips">' + [['pastel', '彩色'], ['theme', '主题色'], ['custom', '自选色']].map((x) => '<button type="button" data-a="im" data-k="' + x[0] + '" class="' + (s.im === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>');
        if (s.im === 'custom') cn.push('<div class="mh-set"><span>图标颜色</span><input type="color" data-k="ic" value="' + s.ic + '"></div>');
        cn.push('<div class="mh-set" style="margin-top:8px"><span>图标圆角 <b data-o="ir">' + (s.ir >= 15 ? '圆形' : s.ir) + '</b></span><input type="range" min="0" max="15" step="1" value="' + s.ir + '" data-k="ir" style="width:50%"></div>');
        cn.push('<button type="button" class="mh-link danger" data-a="reset">恢复默认</button><p class="mh-hint">改动会立刻生效并自动保存。更细的样式还可以用「微信美化 CSS」，钱包 / 收藏的样式名都以 mh- 开头。</p>');
        p.body.innerHTML = cn.join('');
    }
    function styleSave(k, v) { const s = sty(); s[k] = v; sv(KS, s); applyStyle(); }
    function styleClick(a, t) {
        const p = pages.style, k = t.dataset.k;
        if (a === 'wp') styleSave('wp', k); else if (a === 'fg') styleSave('fg', k); else if (a === 'im') styleSave('im', k);
        else if (a === 'pickimg') { const f = $('mhStImg'); if (f) f.click(); return; }
        else if (a === 'clrimg') styleSave('img', '');
        else if (a === 'reset') { sv(KS, {}); applyStyle(); }
        else return;
        renderStyle(p);
    }
    function styleInput(e) {
        const t = e.target; if (!t) return;
        if (t.id === 'mhStImg') {
            const f = t.files && t.files[0]; if (!f) return; const r = new FileReader();
            r.onload = async () => { const u = await shrink(String(r.result)); styleSave('img', u); renderStyle(pages.style); };
            r.readAsDataURL(f); return;
        }
        const k = t.dataset && t.dataset.k; if (!k) return;
        if (t.type === 'range') { const v = +t.value; styleSave(k, v); const o = t.parentNode.querySelector('[data-o="' + k + '"]'); if (o) o.textContent = (k === 'ir' && v >= 15) ? '圆形' : v; }
        else if (t.type === 'color') styleSave(k, t.value);
    }

    /* ====================== 启动 ====================== */
    function init() {
        applyStyle(); const ok = buildHub(); hookSheet();
        if (!ok) return false;
        adopt();
        const pane = document.querySelector('#wechatTabMe .scroll-area');
        let t = null; new MutationObserver(() => { clearTimeout(t); t = setTimeout(adopt, 30); }).observe(pane, { childList: true });
        const tabs = $('wechatTabs'); if (tabs) tabs.addEventListener('click', () => setTimeout(refreshHub, 40));
        const me = $('wechatTabMe'); if (me) new MutationObserver(refreshHub).observe(me, { attributes: true, attributeFilter: ['class'] });
        const app = $('wechatApp'); if (app) new MutationObserver(() => { if (app.classList.contains('hidden')) closeAll(); }).observe(app, { attributes: true, attributeFilter: ['class'] });
        return true;
    }
    if (!init()) { let n = 0; const iv = setInterval(() => { if (init() || ++n > 40) clearInterval(iv); }, 250); }
    setTimeout(adopt, 1800); setTimeout(adopt, 4000);   // 有些板块是别的文件晚一点才塞进来的
    window.MeHub = { open: openPage, close: closePage, adopt: adopt, wallet: wal, favs: favs, toggleFav: toggleFav, refresh: refreshHub, style: sty, applyStyle: applyStyle };
})();
