/* fxw.js —— 第三页的 2 个实用小组件 + 一键排版
 *   fx_plan  今日手账：日期 + 今天的待办（读「日程提醒」）+ 今日 / 本月支出（读 iCost），点哪块进哪个 App
 *   fx_days  倒数日卡：最近的一个倒数日，圆环显示一年里走到哪了
 * 数据都是现读现画，不另存；组件本身存在桌面布局里：{ t:'w', kind:'fx_*' }。
 * 排版：FXW.arrange(页码) 把这一页重排成「手账卡 + 两块 2×2 图标底板 + 倒数日卡」；FXW.undo() 恢复排版前。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), desk = $('desktop'); if (!desk) return;
    const esc = (s) => escapeHtml(String(s == null ? '' : s));
    const KINDS = { fx_plan: '今日手账', fx_days: '倒数日卡' };
    const isFx = (k) => /^fx_/.test(k || '');
    const jraw = (k) => { try { return JSON.parse(store.getItem(k) || 'null'); } catch (e) { return null; } };
    const pad = (n) => String(n).padStart(2, '0');
    const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    const dnum = (s) => { const p = String(s).split('-').map(Number); return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 864e5); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'], DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const money = (n) => '¥' + (Math.round(n * 100) / 100).toLocaleString('zh-CN', { maximumFractionDigits: 2 });

    /* ---------- 今日手账：日期 + 今天的待办（日程提醒）+ 今日 / 本月支出（iCost） ---------- */
    function agendaToday() {
        const d = jraw('agendaData'); if (!d || !Array.isArray(d.items)) return { list: [], total: 0, next: null };
        const t = today(), col = {}; (d.lists || []).forEach(l => { col[l.id] = l.color; });
        const cmp = (a, b) => (a.date || '9999').localeCompare(b.date || '9999') || (a.time || '99:99').localeCompare(b.time || '99:99') || (b.pri || 0) - (a.pri || 0);
        const todo = d.items.filter(i => !i.done && i.date && i.date <= t).sort(cmp);
        const plan = d.items.filter(i => !i.done && i.date && i.date > t).sort(cmp);
        const mk = (i) => ({ title: i.title, time: i.time || '', color: col[i.list] || '#ff6b8b', late: i.date < t });
        return { list: todo.slice(0, 3).map(mk), total: todo.length, next: plan[0] ? Object.assign(mk(plan[0]), { n: dnum(plan[0].date) - dnum(t) }) : null };
    }
    function spend() {
        const d = jraw('icostData'); if (!d || !Array.isArray(d.tx)) return null;
        const t = today(), ym = t.slice(0, 7); let a = 0, b = 0;
        d.tx.forEach(x => { if (x.lg !== d.cur || x.type !== 'out') return; const v = +x.amt || 0; if (x.date === t) a += v; if (String(x.date || '').slice(0, 7) === ym) b += v; });
        return { day: a, mon: b };
    }
    function planHtml(w) {
        const n = new Date(), ag = agendaToday(), sp = spend();
        let rows = ag.list.map(i => '<li><u style="background:' + esc(i.color) + '"></u><time>' + (i.late ? '逾期' : (i.time || '全天')) + '</time><span>' + esc(i.title) + '</span></li>').join('');
        if (!rows) rows = '<li class="fxp-empty"><span class="fx-script">all clear</span><span>今天没有待办' + (ag.next ? '，' + (ag.next.n === 1 ? '明天' : ag.next.n + ' 天后') + '有「' + esc(ag.next.title) + '」' : ' ✧') + '</span></li>';
        const foot = sp ? '<span>今日支出</span><b>' + money(sp.day) + '</b><i></i><span>本月</span><b>' + money(sp.mon) + '</b>' : '<span>记一笔账，这里会显示今日支出</span>';
        return '<div class="hw hw-fx fx-plan wide" data-w="' + w.id + '">'
            + '<div class="fxp-date" data-go="agenda"><small>' + MON[n.getMonth()] + '</small><b>' + n.getDate() + '</b><em>' + DOW[n.getDay()] + '</em></div>'
            + '<div class="fxp-main"><div class="fxp-hd" data-go="agenda"><span class="fx-script">today</span><i>' + (ag.total ? ag.total + ' 件待办' : '清爽') + '</i></div>'
            + '<ul class="fxp-list" data-go="agenda">' + rows + '</ul><div class="fxp-ft" data-go="icost">' + foot + '</div></div></div>';
    }

    /* ---------- 倒数日卡：最近的一个倒数日，圆环显示一年里走到哪了 ---------- */
    function nextOcc(date, rep) {
        const t = today(); if (rep === 'none' || !rep || date >= t) return date;
        const p = date.split('-').map(Number), mk = (y, m) => y + '-' + pad(m) + '-' + pad(Math.min(p[2], new Date(y, m, 0).getDate())), ty = +t.slice(0, 4), tm = +t.slice(5, 7);
        if (rep === 'week') { const k = Math.ceil((dnum(t) - dnum(date)) / 7), d = new Date((dnum(date) + k * 7) * 864e5); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
        if (rep === 'year') { let c = mk(ty, p[1]); if (c < t) c = mk(ty + 1, p[1]); return c; }
        let c = mk(ty, tm); if (c < t) c = tm === 12 ? mk(ty + 1, 1) : mk(ty, tm + 1); return c;
    }
    function pickDay() {
        const d = jraw('countdownData'); if (!d || !Array.isArray(d.items)) return null; const t = today(); let best = null;
        d.items.forEach(it => { if (!it.date || it.mode === 'up') return; const g = nextOcc(it.date, it.repeat), n = dnum(g) - dnum(t); if (n >= 0 && (!best || n < best.n)) best = { n: n, title: it.title, date: g }; });
        if (best) return best;
        const up = d.items.filter(i => i.mode === 'up' && i.date && i.date <= t).sort((a, b) => b.date.localeCompare(a.date))[0];
        return up ? { up: true, n: dnum(t) - dnum(up.date) + 1, title: up.title, date: up.date } : null;
    }
    function daysHtml(w) {
        const x = pickDay(); let body;
        if (!x) body = '<div class="fxd-ring"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27"/></svg><b>＋</b></div><div class="fxd-tx"><em class="fx-script">countdown</em><span>还没有倒数日<br>点我去添加</span></div>';
        else {
            const frac = x.up ? 1 : clamp(1 - x.n / 365, .04, 1), C = 2 * Math.PI * 27;
            body = '<div class="fxd-ring"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27"/><circle class="v" cx="32" cy="32" r="27" stroke-dasharray="' + (C * frac).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 32 32)"/></svg><b>' + (x.n === 0 && !x.up ? '♡' : x.n) + '</b></div>'
                + '<div class="fxd-tx"><em class="fx-script">' + (x.up ? 'day' : x.n === 0 ? 'today' : 'days to') + '</em><strong>' + esc(x.title) + '</strong><span>' + x.date.replace(/-/g, '.') + '</span></div>';
        }
        return '<div class="hw hw-fx fx-days half" data-w="' + w.id + '" data-go="countdown">' + body + '</div>';
    }

    function html(w) { return w.kind === 'fx_plan' ? planHtml(w) : w.kind === 'fx_days' ? daysHtml(w) : ''; }
    function click(it, e) {
        const g = (e.target.closest && e.target.closest('[data-go]')); const id = it.kind === 'fx_days' ? 'countdown' : (g ? g.dataset.go : 'agenda');
        try { const a = appBy(id); if (a) a.go(); } catch (err) { }
    }
    function after() { }

    /* =====================================================================
     *  排版：把一页重排成「组件 + 四个一组的图标底板」的拼贴
     *    第 1 行  月亮（左）+ 4 个图标（右）
     *    第 2 行  4 个图标（左）+ 呼吸球（右）
     *    第 3 行  剩下的图标（左）+ 小水塘（右）
     * ===================================================================== */
    const ORDER = ['agenda', 'countdown', 'icost', 'notice', 'fanfic', 'drama', 'study', 'match', 'album', 'mcphub'];
    const PLATE = { x: 10, top: 9, bottom: 6 }, ROWG = 10, TOP = 14, PLAN_H = 150;
    function metrics() {
        const g = $('desktopGrid'), cs = g ? getComputedStyle(g) : null, num = (v) => parseFloat(v) || 0;
        const cw = g && g.clientWidth ? g.clientWidth - num(cs.paddingLeft) - num(cs.paddingRight) : 330;
        const H = (g && g.clientHeight ? g.clientHeight - num(cs.paddingTop) - num(cs.paddingBottom) : 560) - 6;
        const ai = g && g.querySelector('.app-icon'), Ih = ai && ai.offsetHeight > 40 ? ai.offsetHeight : 81, Iw = ai && ai.offsetWidth > 40 ? ai.offsetWidth : Math.floor((cw - 24) / 4);
        return { cw: cw, H: H, Ih: Ih, Iw: Iw };
    }
    function arrange(pg, opts) {
        opts = opts || {}; const M = metrics(); if (!(M.cw > 100)) return false;
        const h = getHome(); if (pg == null) pg = window.homePage || 0; if (pg < 0 || pg >= h.pages) return false;
        const dock = h.dock || [], hid = h.hidden || [];
        const onPg = (x) => (x.page || 0) === pg;
        const isIcon = (x) => (x.t === 'a' || x.t === 'f') && dock.indexOf(x.id) < 0 && hid.indexOf(x.id) < 0;
        let icons = h.items.filter(x => onPg(x) && isIcon(x));
        if (!icons.length) return false;
        if (!opts.silent) { try { store.setItem('homeLayoutBeforeFx', JSON.stringify(h)); } catch (e) { } }
        h.items = h.items.filter(x => !(x.t === 'w' && /^fx_(moon|orb|pond)$/.test(x.kind)));      // 上一版的月亮 / 呼吸球 / 水塘：拿掉
        const rank = (x) => { const i = ORDER.indexOf(x.id); return i < 0 ? 99 : i; };
        icons = icons.map((x, i) => ({ x: x, i: i })).sort((a, b) => (rank(a.x) - rank(b.x)) || (a.i - b.i)).map(o => o.x);
        const mkW = (id, kind, size) => { let w = h.items.find(x => x.t === 'w' && x.kind === kind); if (!w) w = { t: 'w', id: id, kind: kind, size: size, data: {} }; w.page = pg; return w; };
        const plan = mkW('w_fxplan', 'fx_plan', 'wide'), days = mkW('w_fxdays', 'fx_days', 'half'), fxs = [plan, days];
        const gA = icons.slice(0, 4), gB = icons.slice(4, 8), gC = icons.slice(8, 10), rest = icons.slice(10);
        const { cw, H, Ih, Iw } = M, gx = Math.max(6, Math.min(ROWG, cw - 4 * Iw - 14)), gw = 2 * Iw + gx;
        const Qh = 2 * Ih + ROWG, pt = PLATE.top, ph = PLATE.top + PLATE.bottom, ww = Math.max(90, cw - gw - PLATE.x - 8 - 6);
        const rows = [PLAN_H, Qh + ph, Ih + ph];
        const gap = clamp((H - TOP - rows.reduce((a, b) => a + b, 0)) / 2, 12, 34);
        const ys = [TOP]; for (let i = 1; i < 3; i++) ys.push(ys[i - 1] + rows[i - 1] + gap);
        const put = (it, x, y, tag) => { it.page = pg; it.fx = +(x / cw).toFixed(4); it.fy = Math.round(y); it.pg = tag; ['gr', 'gc', 'chk', 'sw', 'sh'].forEach(k => delete it[k]); };
        const sq = (list, x0, y0, tag) => list.forEach((it, k) => put(it, x0 + (k % 2) * (Iw + gx), y0 + Math.floor(k / 2) * (Ih + ROWG), tag + (list.length > 1 ? '' : 'x')));
        h.items.forEach(x => { if (onPg(x)) delete x.pg; });
        sq(gA, 0, ys[1] + pt, 'fxA'); sq(gB, cw - gw, ys[1] + pt, 'fxB');
        gC.forEach((it, k) => put(it, k * (Iw + gx), ys[2] + pt, 'fxC'));
        rest.forEach(it => { ['fx', 'fy', 'gr', 'gc', 'chk', 'pg'].forEach(k => delete it[k]); });
        const wput = (w, x, y, ww_, hh) => { w.fx = +(x / cw).toFixed(4); w.fy = Math.round(y); w.sw = +(ww_ / cw).toFixed(4); w.sh = Math.round(hh); ['gr', 'gc', 'chk', 'pg'].forEach(k => delete w[k]); };
        wput(plan, 0, ys[0], cw, rows[0]); wput(days, cw - ww, ys[2], ww, rows[2]);
        h.items.forEach(x => { if (x.t === 'w' && onPg(x) && fxs.indexOf(x) < 0 && !/^art_/.test(x.kind)) ['fx', 'fy', 'gr', 'gc', 'chk', 'sw', 'sh'].forEach(k => delete x[k]); });
        const first = h.items.findIndex(onPg), out = [];
        h.items.forEach((x, i) => { if (i === first) { gA.concat(gB, gC, rest).forEach(y => out.push(y)); fxs.forEach(y => out.push(y)); } if (onPg(x) && isIcon(x)) return; if (fxs.indexOf(x) >= 0) return; out.push(x); });
        if (first < 0) { gA.concat(gB, gC, rest, fxs).forEach(y => out.push(y)); }
        h.items = out; h.art = h.art || {}; h.art[pg] = 1; if (opts.mark) h.fxAuto2 = 1;
        saveHome(h); window.renderHome(); try { if (typeof renderHomeEdit === 'function') renderHomeEdit(); } catch (e) { }
        return true;
    }
    function undo() {
        let b = null; try { b = JSON.parse(store.getItem('homeLayoutBeforeFx') || 'null'); } catch (e) { }
        if (!b) { uiAlert('还没有可以恢复的旧排版（要先用过「第三页排版」）'); return; }
        saveHome(b); try { store.removeItem('homeLayoutBeforeFx'); } catch (e) { } window.renderHome(); try { renderHomeEdit(); } catch (e) { }
        uiAlert('已经恢复到排版之前的样子');
    }
    document.addEventListener('click', async (e) => {
        const b = e.target.closest && e.target.closest('#fxApply,#fxUndo'); if (!b) return;
        if (b.id === 'fxUndo') { undo(); return; }
        const pg = window.homePage || 0;
        if (!(await uiConfirm('把第 ' + (pg + 1) + ' 页重排成「今日手账 + 倒数日卡」拼贴吗？\n这一页的图标会重新分组、垫上底板，并放进 2 个小组件（今日手账、倒数日卡）。不喜欢可以点「恢复排版前」。'))) return;
        if (arrange(pg)) uiAlert('排好啦～点手账卡进日程 / 记账，点倒数日卡进倒数日'); else uiAlert('这一页没有可以排的图标');
    });

    // 第一次更新到这个版本：自动给第 3 页排一次（只排一次；之后你怎么拖都不会被改回去）
    function autoOnce(tries) {
        return;   // v133：第三页不再放手账卡 / 倒数日卡，不再自动排版
        try {
            const h = getHome(); if (h.fxAuto2 || h.pages < 3) return;
            const g = $('desktopGrid'); if (!g || desk.classList.contains('hidden') || !g.clientWidth || !g.querySelector('.app-icon')) { if ((tries || 0) < 40) setTimeout(() => autoOnce((tries || 0) + 1), 400); return; }
            arrange(2, { mark: true });
        } catch (e) { }
    }
    const boot = () => setTimeout(() => autoOnce(0), 900);
    if (window.storeReady && window.storeReady.then) window.storeReady.then(boot, boot); else boot();

    window.FXW = { html: html, click: click, arrange: arrange, undo: undo, KINDS: KINDS, isFx: isFx };
})();
