/* v88.js —— 亲属卡（双向开卡 + TA 的零钱 + 双方消费记录 + 自定义美化）
 *  · 聊天里「＋」面板新增「亲属卡」入口，和转账 / 红包并列；点聊天里的亲属卡卡片也会打开同一个页面
 *  · 我可以给 TA 开卡（TA 按性格决定收不收，和转账一样）；TA 也可以主动给我开：回复里单独一行 [亲属卡:额度|一句话]
 *  · 页面里：TA 的零钱余额（只有我看得到，可手动改 / 让 TA 按人设估算）、两张卡的额度与已用、我和 TA 的消费记录
 *  · TA 的消费：打开页面时按人设自动生成（也可手动刷新）；我的消费：点「记一笔消费」，TA 会看到并回应
 *  · TA 的提示词里会带上零钱余额、两张卡的状态和最近的消费记录，所以 TA 说的话和记录对得上
 *  · 零钱联动：TA 给我转账 / 发红包会扣零钱，我转给 TA 会加零钱（设置在页面右上「设置」里可关）
 *  · 美化：19 套配色 + 「自定义」+ 我的配色（可存可删）；11 项颜色每项都能点色块 / 调色盘 / 输色号；圆角 · 渐变角度 · 边框 · 阴影 · 字号字重 · 图标（14 个线条图标 / 自定义符号 / 上传图）· 图标形状 · 卡底小字 · 背景图及遮罩 · 装饰浓淡，右上「美化」里改，所有亲属卡实时跟着变
 *  · 这个文件只新增、不改你原有的逻辑：对 pushHistory / histCardHtml / stampHistory / XMoney / ChatX 做的都是「包一层」
 *  · 数据都在 store 里：xsjFamCard（每个角色的卡 / 记录 / 零钱）、xsjFamCardStyle（外观）、xsjFamCardOpt（开关）
 */
(function () {
    'use strict';
    if (window.XFC) return;
    const $ = (id) => document.getElementById(id);
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    const ld = (k, d) => { try { const v = JSON.parse(store.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    const sv = (k, v) => { try { store.setItem(k, JSON.stringify(v)); return true; } catch (e) { try { uiAlert('保存失败：存储空间不足'); } catch (_) { } return false; } };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const rnd = (a, b) => a + Math.random() * (b - a);
    const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
    const uid = () => 'fc' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const KD = 'xsjFamCard', KS = 'xsjFamCardStyle', KO = 'xsjFamCardOpt';
    const curId = () => { try { return typeof currentChatCharId !== 'undefined' ? currentChatCharId : null; } catch (e) { return null; } };
    const inGroup = () => { try { return typeof currentGroupId !== 'undefined' && !!currentGroupId; } catch (e) { return false; } };
    const hasKey = () => { try { return !!API_KEY; } catch (e) { return false; } };
    const fmt = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const yuan = (n) => '¥' + fmt(n);
    const p2 = (n) => (n < 10 ? '0' : '') + n;
    const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    const sameMonth = (ts, n) => { const d = new Date(ts); return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth(); };
    const hm = (ts) => { const d = new Date(ts); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
    const dayLabel = (ts) => { const d = new Date(ts), n = new Date(); if (sameDay(d, n)) return '今天'; if (sameDay(d, new Date(n.getTime() - 864e5))) return '昨天'; return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'; };
    const fullNow = () => { const d = new Date(), wk = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']; return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + wk[d.getDay()] + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); };

    /* ====================== 开关 ====================== */
    const OPT0 = { give: 1, wal: 1, react: 1, auto: 1, freq: 1 };   // freq：TA 主动开卡的积极程度 0 少 / 1 适中 / 2 多
    const freq = () => { const o = ld(KO, {}) || {}; const v = Number(o.freq); return v >= 0 && v <= 2 ? v : 1; };   // give: TA 可以主动给我开卡；wal: 零钱联动；react: 我记消费后 TA 回应；auto: 打开页面时自动生成 TA 的消费
    const opt = (k) => { const o = ld(KO, {}); return (o && o[k] !== undefined ? o[k] : OPT0[k]) ? 1 : 0; };
    const setOpt = (k, v) => { const o = ld(KO, {}) || {}; o[k] = v ? 1 : 0; sv(KO, o); };

    /* ====================== 数据 ====================== */
    const EMPTY = () => ({ c2u: null, u2c: null, rec: [], wal: null, gen: 0 });   // c2u：TA 给我的卡（花 TA 的钱）；u2c：我给 TA 的卡（花我的钱）
    const allData = () => { const d = ld(KD, {}); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; };
    const ent = (id) => Object.assign(EMPTY(), allData()[id] || {});
    function mut(id, fn) { const d = allData(); const e = Object.assign(EMPTY(), d[id] || {}); fn(e); d[id] = e; sv(KD, d); return e; }
    function used(e, dir) {
        const c = e[dir]; if (!c || c.st !== 'active') return 0;
        const n = new Date();
        return r2(e.rec.filter((r) => r.via === dir && r.ts >= (c.since || 0) && (c.per !== 'month' || sameMonth(r.ts, n))).reduce((s, r) => s + r.amt, 0));
    }
    const left = (e, dir) => (e[dir] ? Math.max(0, r2(e[dir].limit - used(e, dir))) : 0);
    const charOf = (id) => { try { return getChar(id); } catch (e) { return null; } };
    const nameOf = (id) => { const c = charOf(id); return (c && (c.remark || c.name)) || 'TA'; };

    // 零钱：第一次用到时先随手给一个数，再让 TA 按人设估一个更合适的（我自己改过就不覆盖）
    function ensureWal(id) {
        const e = ent(id); if (e.wal && typeof e.wal.bal === 'number') return e.wal.bal;
        const bal = r2(Math.exp(rnd(Math.log(1500), Math.log(40000))));
        mut(id, (x) => { x.wal = { bal: bal, auto: 1, ts: Date.now() }; });
        estimateWal(id, true);
        return bal;
    }
    async function estimateWal(id, soft) {
        if (!hasKey() || typeof callPersona !== 'function') { if (!soft) uiAlert('还没填 API Key，先用随机的数目'); return false; }
        try {
            const raw = await callPersona(id, '请按你的人设（职业、收入、经济状况、花钱习惯），估计你现在微信零钱 / 可随手花的钱大概有多少（人民币）。量级要符合你这个人：学生党几百到几千，上班族几千到几万，很有钱的人可以更多。只输出 JSON：{"balance":数字}', 0.8);
            const j = parseJSONLoose(String(raw)); const v = j && Number(j.balance);
            if (!(v >= 0) || v > 1e8) return false;
            const e = ent(id); if (soft && e.wal && !e.wal.auto) return false;
            mut(id, (x) => { x.wal = { bal: r2(v), auto: 1, ts: Date.now() }; });
            if (P.id === id && !$('fcApp').classList.contains('hidden')) renderPage();
            return true;
        } catch (e) { return false; }
    }

    // 记一笔：卡片消费要在额度内；TA 的零钱会随之扣掉
    // 写进 TA 的「最近发生的事」（你原来的 logActivity，21 天内、每个软件保底留 3 条），TA 才会真的记得这些事
    function mem(id, text) { try { if (typeof logActivity === 'function') logActivity(id, 'fcard', text); } catch (e) { } }
    function memRec(id, r) {
        const t = '¥' + r2(r.amt).toFixed(2), s = r.shop;
        if (r.who === 'u') mem(id, '【亲属卡消费】我（用户）刷了你给我的亲属卡：' + s + ' ' + t + '。花的是你的钱，你能在记录里看到。');
        else if (r.via === 'u2c') mem(id, '【亲属卡消费】你刷了我给你的亲属卡：' + s + ' ' + t + '。花的是我的钱，我能在记录里看到。');
        else mem(id, '【零钱消费】你用自己的零钱花了 ' + t + '：' + s + '。');
    }
    function addRec(id, r, quiet) {
        let ok = false;
        mut(id, (e) => {
            if (r.via === 'c2u' || r.via === 'u2c') { if (!e[r.via] || e[r.via].st !== 'active' || r.amt > left(e, r.via) + 1e-9) return; }
            if (!(r.amt > 0)) return;
            e.rec.unshift(Object.assign({ id: uid(), ts: Date.now() }, r, { amt: r2(r.amt) }));
            e.rec.sort((a, b) => b.ts - a.ts); if (e.rec.length > 300) e.rec.length = 300;
            if ((r.via === 'c2u' || r.via === 'self') && e.wal && opt('wal')) e.wal.bal = Math.max(0, r2(e.wal.bal - r.amt));
            ok = true;
        });
        if (ok && !quiet) memRec(id, r);
        return ok;
    }

    /* ====================== 外观 ====================== */
    const PRESETS = {
        gold: { n: '暖金', a: '#ffffff', b: '#fff9ea', fg: '#b98a58', sub: '#c9a780', icbg: '#f3c845', icfg: '#ffffff', deco: '#fff0bf' },
        rose: { n: '雾粉', a: '#ffffff', b: '#fff1f4', fg: '#b86a7e', sub: '#cf98a7', icbg: '#f4a9ba', icfg: '#ffffff', deco: '#ffe1e8' },
        cream: { n: '奶油', a: '#fffdf8', b: '#f6efe4', fg: '#8a7560', sub: '#ab9a88', icbg: '#d9c3a5', icfg: '#ffffff', deco: '#efe4d2' },
        mint: { n: '薄荷', a: '#ffffff', b: '#eefaf4', fg: '#4f8f78', sub: '#82b3a1', icbg: '#7fcfb0', icfg: '#ffffff', deco: '#d9f2e6' },
        sky: { n: '雾蓝', a: '#ffffff', b: '#eef5fc', fg: '#58799c', sub: '#8ba5c0', icbg: '#8fb8e3', icfg: '#ffffff', deco: '#dce9f7' },
        ink: { n: '墨金', a: '#2d2c31', b: '#1b1a1e', fg: '#ead3a0', sub: '#a8956f', icbg: '#d9b86a', icfg: '#1b1a1e', deco: '#3b3742' },
        theme: { n: '主题色', a: '#ffffff', b: 'color-mix(in srgb, var(--theme-color) 12%, #fff)', fg: 'color-mix(in srgb, var(--theme-color) 55%, #3a2a2a)', sub: 'color-mix(in srgb, var(--theme-color) 45%, #8a7a7a)', icbg: 'var(--theme-color)', icfg: 'var(--on-accent, #fff)', deco: 'color-mix(in srgb, var(--theme-color) 18%, #fff)' },
        peach: { n: '蜜桃', a: '#fffaf6', b: '#ffe9dc', fg: '#c0715a', sub: '#d9a18f', icbg: '#ff9f80', icfg: '#ffffff', deco: '#ffd9c7' },
        lilac: { n: '薰衣草', a: '#fcfaff', b: '#f0eaff', fg: '#7a63b8', sub: '#a898d3', icbg: '#a58be0', icfg: '#ffffff', deco: '#e2d8fa' },
        lemon: { n: '柠檬', a: '#fffef5', b: '#fff8cf', fg: '#a08a1e', sub: '#c4b25a', icbg: '#f2d43d', icfg: '#ffffff', deco: '#fff1a8' },
        matcha: { n: '抹茶', a: '#fbfff6', b: '#e8f3d8', fg: '#66803f', sub: '#97ad76', icbg: '#9cc267', icfg: '#ffffff', deco: '#d7e9bc' },
        cherry: { n: '樱桃', a: '#fff7f8', b: '#ffe0e5', fg: '#b03a50', sub: '#d07f90', icbg: '#e8506b', icfg: '#ffffff', deco: '#ffc9d2' },
        ocean: { n: '海盐', a: '#f7fcff', b: '#dff1fa', fg: '#2f7a9c', sub: '#76aac3', icbg: '#4aaed6', icfg: '#ffffff', deco: '#c4e6f4' },
        mono: { n: '黑白', a: '#ffffff', b: '#f1f1f1', fg: '#1b1a1e', sub: '#8a8a90', icbg: '#1b1a1e', icfg: '#ffffff', deco: '#e4e4e7' },
        night: { n: '午夜蓝', a: '#25304d', b: '#141b30', fg: '#cfd9ff', sub: '#8e9bc9', icbg: '#7d92f0', icfg: '#ffffff', deco: '#323f66' },
        rosegold: { n: '玫瑰金', a: '#fff8f5', b: '#f6ddd6', fg: '#a8645a', sub: '#c99a92', icbg: '#d9968a', icfg: '#ffffff', deco: '#f1cdc5' },
        smoke: { n: '烟紫', a: '#f6f3f8', b: '#e3dce9', fg: '#6d5a80', sub: '#9a8bab', icbg: '#9b86b3', icfg: '#ffffff', deco: '#d4c9de' },
        coral: { n: '珊瑚', a: '#fff9f7', b: '#ffe3dc', fg: '#c4574a', sub: '#de9288', icbg: '#ff7f6e', icfg: '#ffffff', deco: '#ffcdc4' },
        caramel: { n: '焦糖', a: '#fff9f0', b: '#f1dcc0', fg: '#8f5a2c', sub: '#b88a5e', icbg: '#c98a4b', icfg: '#ffffff', deco: '#e8cba3' }
    };
    const DEFS = Object.assign({ preset: 'gold', r: 16, name: '亲属卡', icon: 'orbit', iconImg: '', bgImg: '', decoOn: 1, ang: 160, borw: .5, sh: 35, dop: 80, ov: 60, tsz: 16, tw: 600, icShape: 'circle', icTxt: '', ftText: '', bor: '', bar: '', chipbg: '', chipfg: '' }, PRESETS.gold);
    const style = () => Object.assign({}, DEFS, ld(KS, {}));
    const ICONS = {
        orbit: '<rect x="15" y="9" width="18" height="27" rx="4" transform="rotate(28 24 24)"/><path d="M8 30c-3.500-5.500 2-14 14-18.500M40 18c3.500 5.500-2 14-14 18.500"/>',
        heart: '<path d="M24 37s-13-8-13-17.500a7.500 7.500 0 0 1 13-5 7.500 7.500 0 0 1 13 5C37 29 24 37 24 37z"/>',
        star: '<path d="M24 9l4.600 9.500 10.400 1.400-7.600 7.200 1.900 10.300L24 32.500l-9.300 4.900 1.900-10.300L9 19.900l10.400-1.400z"/>',
        leaf: '<path d="M11 37c0-14 9-23 27-23 0 17-9 26-23 26"/><path d="M11 37c4-8 10-13 19-17"/>',
        key: '<circle cx="15" cy="24" r="7"/><path d="M22 24h18M34 24v7M40 24v5"/>',
        moon: '<path d="M37 29A14.500 14.500 0 0 1 19 11a14.500 14.500 0 1 0 18 18z"/>',
        sparkle: '<path d="M24 8c1 9 5 13 14 14-9 1-13 5-14 14-1-9-5-13-14-14 9-1 13-5 14-14z"/>',
        flower: '<circle cx="24" cy="24" r="4"/><path d="M24 20c-4-6-3-11 0-12 3 1 4 6 0 12zM24 28c4 6 3 11 0 12-3-1-4-6 0-12zM20 24c-6-4-11-3-12 0 1 3 6 4 12 0zM28 24c6 4 11 3 12 0-1-3-6-4-12 0z"/>',
        cloud: '<path d="M14 35h18a8 8 0 0 0 1.500-15.900A11 11 0 0 0 12.500 22 6.500 6.500 0 0 0 14 35z"/>',
        sun: '<circle cx="24" cy="24" r="7"/><path d="M24 8v4M24 36v4M8 24h4M36 24h4M12.700 12.700l2.800 2.800M32.500 32.500l2.800 2.800M12.700 35.300l2.800-2.800M32.500 15.500l2.800-2.800"/>',
        gift: '<rect x="9" y="20" width="30" height="19" rx="3"/><path d="M7 14h34v6H7zM24 14v25M24 14c-3-6-11-6-9-1.500 1 2 5 1.500 9 1.500zM24 14c3-6 11-6 9-1.500-1 2-5 1.500-9 1.500z"/>',
        crown: '<path d="M9 34l-2-16 10 8 7-12 7 12 10-8-2 16z"/><path d="M10 40h28"/>',
        paw: '<circle cx="13" cy="22" r="3.500"/><circle cx="21" cy="14" r="3.500"/><circle cx="30" cy="14" r="3.500"/><circle cx="38" cy="22" r="3.500"/><path d="M25.500 24c-6 0-11 6-9 11 1.500 3.500 6 2.500 9 2.500s7.500 1 9-2.500c2-5-3-11-9-11z"/>',
        bow: '<path d="M24 24c-6-8-14-9-15-3-1 5 6 9 15 3zM24 24c6-8 14-9 15-3 1 5-6 9-15 3zM24 24l-5 14M24 24l5 14"/>'
    };
    const ICON_NAMES = { orbit: '星环', heart: '爱心', star: '星星', leaf: '叶子', key: '钥匙', moon: '月亮', sparkle: '闪光', flower: '花', cloud: '云', sun: '太阳', gift: '礼物', crown: '皇冠', paw: '爪印', bow: '蝴蝶结' };
    const iconHtml = (s) => {
        let inner;
        if (s.iconImg) inner = '<img src="' + s.iconImg + '" alt="">';
        else if (s.icTxt) { const n = Array.from(String(s.icTxt)).length; inner = '<span class="fc-tt" style="font-size:' + (n <= 1 ? 24 : n <= 3 ? 16 : 11) + 'px">' + esc(s.icTxt) + '</span>'; }
        else inner = '<svg viewBox="0 0 48 48" aria-hidden="true">' + (ICONS[s.icon] || ICONS.orbit) + '</svg>';
        return '<span class="fc-ic">' + inner + '</span>';
    };
    function applyStyle() {
        const s = style();
        let st = $('fcVars'); if (!st) { st = document.createElement('style'); st.id = 'fcVars'; document.head.appendChild(st); }
        const num = (v, d) => (isFinite(parseFloat(v)) ? parseFloat(v) : d);
        const icr = s.icShape === 'round' ? '14px' : s.icShape === 'none' ? '0' : '50%';
        const vars = {
            a: s.a, b: s.b, fg: s.fg, sub: s.sub, icbg: s.icShape === 'none' && !s.iconImg ? 'transparent' : s.icbg, icfg: s.icShape === 'none' && !s.iconImg ? s.icbg : s.icfg, deco: s.deco,
            r: num(s.r, 16) + 'px', ang: num(s.ang, 160) + 'deg', borw: num(s.borw, .5) + 'px', sh: num(s.sh, 35), dop: num(s.dop, 80) / 100, ov: num(s.ov, 60),
            tsz: num(s.tsz, 16) + 'px', tw: num(s.tw, 600), icr: icr,
            bor: s.bor || 'color-mix(in srgb,' + s.sub + ' 22%,transparent)', bar: s.bar || s.icbg,
            chipbg: s.chipbg || 'color-mix(in srgb,' + s.icbg + ' 22%,transparent)', chipfg: s.chipfg || s.fg,
            bgimg: s.bgImg ? 'url("' + s.bgImg + '")' : 'none'
        };
        st.textContent = ':root{' + Object.keys(vars).map((k) => '--fc-' + k + ':' + vars[k]).join(';') + '}';
        const h = document.documentElement; h.classList.toggle('fc-nodeco', !s.decoOn); h.classList.toggle('fc-hasbg', !!s.bgImg);
    }

    /* ====================== 聊天里的卡片 ====================== */
    const OFFER = /^\[亲属卡\]¥([\d.]+)(?: 说明：([\s\S]*))?$/, RECV = /^\[亲属卡(已领取|已拒绝|已解除)\]¥([\d.]+)$/;
    function cardHtml(o) {   // o: {t1, t2, ft, cls, id}
        const s = style();
        return '<div class="fc-card ' + (o.cls || '') + '" data-fc="1"><i class="fc-orb"></i><div class="fc-main">' + iconHtml(s) + '<div class="fc-tx"><div class="fc-t1">' + esc(o.t1) + '</div><div class="fc-t2">' + esc(o.t2) + '</div></div></div><div class="fc-ft"><span>' + esc(s.ftText || o.ft || s.name) + '</span></div></div>';
    }
    function cardOf(m) {
        const c = String(m.content == null ? '' : m.content), s = style(); let r;
        if ((r = RECV.exec(c)) && m.fcr) {
            const mine = m.role === 'user', dir = m.fcdir || (mine ? 'c2u' : 'u2c'), act = r[1], L = parseFloat(r[2]).toFixed(2);
            const t1 = act === '已领取' ? '已领取' + s.name : act === '已拒绝' ? '已拒绝' + s.name : '已解除' + s.name;
            return cardHtml({ t1: t1, t2: '额度' + L + '元', cls: 'fc-mini' + (act === '已领取' ? '' : ' fc-done') });
        }
        if ((r = OFFER.exec(c)) && (m.fcid || m.cmoney === 'fc')) {
            const mine = m.role === 'user', L = parseFloat(r[1]).toFixed(2), st = m.fcst || 'pending';
            let t2;
            if (st === 'accepted') t2 = mine ? '对方已领取，额度' + L + '元' : '已领取，额度' + L + '元';
            else if (st === 'declined') t2 = mine ? '对方已拒绝' : '已拒绝';
            else if (st === 'off') t2 = '已解除';
            else t2 = mine ? '额度' + L + '元，等待对方领取' : '额度' + L + '元，立即领取';
            const per = (function () { try { const e = ent(curId() || ''), cd = e[mine ? 'u2c' : 'c2u']; return cd && cd.id === m.fcid ? cd.per : 'month'; } catch (x) { return 'month'; } })();
            return cardHtml({ t1: '送你一张' + s.name, t2: t2, ft: s.name + (per === 'month' ? ' · 每月额度' : ' · 总额度'), cls: st === 'pending' ? 'fc-pending' : 'fc-done' });
        }
        return null;
    }
    (function wrapHist() {
        const o = window.histCardHtml; if (typeof o !== 'function' || o.__fc) return;
        window.histCardHtml = function (m) { try { const h = cardOf(m); if (h) return h; } catch (e) { } return o.apply(this, arguments); };
        window.histCardHtml.__fc = 1;
    })();

    // 给 TA 看的聊天记录：卡片消息转成一句话，TA 才知道发生了什么
    function promptText(m) {
        const c = String(m.content == null ? '' : m.content); let r;
        if ((r = RECV.exec(c)) && m.fcr) {
            const L = '¥' + parseFloat(r[2]).toFixed(2), me = m.role === 'user', dir = m.fcdir || (me ? 'c2u' : 'u2c');
            if (r[1] === '已领取') return me ? '（我领取了你送我的亲属卡，额度 ' + L + '）' : '（你领取了我送你的亲属卡，额度 ' + L + '）';
            if (r[1] === '已拒绝') return me ? '（我没有收你送我的亲属卡）' : '（你没有收我送你的亲属卡）';
            return dir === 'c2u' ? '（我把你给我的亲属卡解除了，我不再使用）' : '（我把我给你的亲属卡解除了，你不能再用了）';
        }
        if ((r = OFFER.exec(c)) && m.fcid) {
            const L = '¥' + parseFloat(r[1]).toFixed(2), me = m.role === 'user', st = m.fcst || 'pending';
            const n = r[2] ? '，说明「' + r[2] + '」' : '';
            if (me) return '（我送了你一张亲属卡，额度 ' + L + n + '；' + (st === 'accepted' ? '你已经领取了' : st === 'declined' ? '你没有收' : st === 'off' ? '后来我解除了' : '你还没处理') + '）';
            return '（你送了我一张亲属卡，额度 ' + L + n + '；' + (st === 'accepted' ? '我已经领取了' : st === 'declined' ? '我没有收' : st === 'off' ? '已解除' : '我还没处理') + '）';
        }
        return null;
    }
    (function wrapStamp() {
        const o = window.stampHistory; if (typeof o !== 'function' || o.__fc) return;
        window.stampHistory = function (hist) {
            const out = o.apply(this, arguments);
            try { hist.forEach((m, i) => { if (!m || !out[i]) return; const t = promptText(m); if (t) out[i].content = t; }); } catch (e) { }
            return out;
        };
        window.stampHistory.__fc = 1;
    })();

    function refreshChat(id) {
        try {
            if (id !== curId() || inGroup() || typeof chatRoomOpen !== 'function' || !chatRoomOpen() || typeof renderChatMessages !== 'function') return;
            if (typeof currentAbort !== 'undefined' && currentAbort) { setTimeout(() => refreshChat(id), 1500); return; }
            renderChatMessages();
        } catch (e) { }
    }
    function setOfferState(id, fcid, st) {
        try {
            const chars = getChars(), c = chars.find((x) => x.id === id); if (!c) return;
            (c.chatHistory || []).forEach((m) => { if (m.fcid === fcid && !m.fcr) m.fcst = st; });
            saveChars(chars);
        } catch (e) { }
    }
    function pushReceipt(id, role, word, amt, dir, fcid) {
        pushHistory(id, { role: role, content: '[亲属卡' + word + ']¥' + Number(amt).toFixed(2), fcr: 1, fcdir: dir, fcid: fcid, recv: role === 'assistant' ? 1 : undefined });
    }

    /* ====================== 给 TA 开卡 ====================== */
    async function decide(id, limit, per, note) {
        const fb = { accept: true, delay: 2 + Math.random() * 3, reason: '' };
        if (!hasKey() || typeof callPersona !== 'function') return fb;
        try {
            const ask = '（我刚刚送了你一张亲属卡，' + (per === 'month' ? '每月额度' : '总额度') + ' ¥' + limit.toFixed(2) + (note ? '，说明是「' + note + '」' : '') + '。亲属卡的意思是：你可以刷我的钱买东西，我能在记录里看到你每一笔消费。）\n现在轮到你决定收不收。请完全按你的性格、你和我现在的关系、你的经济状况和自尊心来决定：可以开心收下，也可以因为不愿占便宜、觉得还没到这一步、嘴硬别扭而婉拒。不要每次都收，也不要为了拒绝而拒绝。\n只输出 JSON，不要别的：{"accept":true或false,"delay":你过多少秒才看到并处理（整数 2~30）,"reason":"一句话原因（只给系统看）"}';
            const j = parseJSONLoose(String(await callPersona(id, ask, 0.9)));
            if (j && typeof j === 'object') {
                const a = j.accept, acc = !(a === false || a === 'false' || a === 0 || /^(拒|退|不收|no)/i.test(String(a)));
                return { accept: acc, delay: Math.max(2, Math.min(30, Number(j.delay) || 4)), reason: String(j.reason || '').slice(0, 80) };
            }
        } catch (e) { }
        return fb;
    }
    async function giveCard(id, limit, per, note) {
        const fcid = uid(), L = r2(limit);
        mut(id, (e) => { e.u2c = { id: fcid, limit: L, per: per, st: 'pending', ts: Date.now(), note: note, since: 0 }; });
        const msg = { role: 'user', content: '[亲属卡]¥' + L.toFixed(2) + (note ? ' 说明：' + note : ''), fcid: fcid, fcst: 'pending', fcdir: 'u2c' };
        pushHistory(id, msg);
        if (id === curId() && !inGroup() && typeof appendCardMessage === 'function') {
            const el = appendCardMessage('user-message', cardOf(getHistory(id)[getHistory(id).length - 1]), true, Date.now(), undefined, false);
            if (el) el.dataset.idx = getHistory(id).length - 1;
        }
        const d = await decide(id, L, per, note);
        await sleep(d.delay * 1000);
        const e1 = ent(id); if (!e1.u2c || e1.u2c.id !== fcid || e1.u2c.st !== 'pending') return;   // 这期间我已经撤了
        if (d.accept) {
            mut(id, (e) => { e.u2c.st = 'active'; e.u2c.since = Date.now(); });
            setOfferState(id, fcid, 'accepted'); pushReceipt(id, 'assistant', '已领取', L, 'u2c', fcid);
            mem(id, '【亲属卡】我（用户）给你开了一张亲属卡（' + (per === 'month' ? '每月' : '总共') + '额度 ¥' + L.toFixed(2) + '），你收下了。你刷这张卡花的是我的钱，我能看到你每一笔消费。');
            try { bumpMood(id, 6); } catch (e) { }
            refreshChat(id);
            aiRespondTo('（我送你的亲属卡，' + (per === 'month' ? '每月额度' : '总额度') + ' ¥' + L.toFixed(2) + '，你已经领取了。以后你刷这张卡，我能看到你的消费记录）请以角色身份按你的性格自然回应，说说收到的心情，或者打算怎么用；不要重复解释亲属卡是什么。', id);
        } else {
            mut(id, (e) => { e.u2c.st = 'declined'; });
            setOfferState(id, fcid, 'declined'); pushReceipt(id, 'assistant', '已拒绝', L, 'u2c', fcid);
            mem(id, '【亲属卡】我（用户）想给你开一张亲属卡（额度 ¥' + L.toFixed(2) + '），你没有收。');
            try { bumpMood(id, -1); } catch (e) { }
            refreshChat(id);
            aiRespondTo('（我送你的亲属卡 ¥' + L.toFixed(2) + (d.reason ? '，你自己的考虑：' + d.reason : '') + '，但你决定不收）请以角色身份按你的性格自然地说说为什么不收、或者别的态度，不要生硬，不要说教，也别说成是系统自动的。', id);
        }
        if (P.id === id) renderPage();
    }

    /* ====================== TA 给我开卡（点聊天里的卡片处理） ====================== */
    async function acceptFlow(id, m) {
        if (P.busy) return; P.busy = 1; let pick = null;
        try {
            const L = parseFloat((OFFER.exec(String(m.content)) || [0, 0])[1]) || 0;
            pick = await uiChoose(nameOf(id) + ' 送你一张' + style().name + '，额度 ¥' + L.toFixed(2) + '。领取后你花的钱从 TA 的零钱里出，TA 能看到你的消费记录。', [{ label: '领取', v: 'ok', primary: true }, { label: '拒绝', v: 'no' }, { label: '先放着', v: null }]);
        } finally { P.busy = 0; }
        if (!pick) return;
        const e0 = ent(id), cd = e0.c2u; if (!cd || cd.id !== m.fcid || cd.st !== 'pending') { refreshChat(id); return; }
        const ok = pick === 'ok';
        mut(id, (e) => { e.c2u.st = ok ? 'active' : 'declined'; if (ok) e.c2u.since = Date.now(); });
        if (ok) ensureWal(id);
        setOfferState(id, cd.id, ok ? 'accepted' : 'declined'); pushReceipt(id, 'user', ok ? '已领取' : '已拒绝', cd.limit, 'c2u', cd.id);
        mem(id, ok ? '【亲属卡】你给我（用户）开的亲属卡（' + (cd.per === 'month' ? '每月' : '总共') + '额度 ¥' + cd.limit.toFixed(2) + '），我收下了。我刷这张卡花的是你的钱，你能看到我每一笔消费。' : '【亲属卡】你想给我（用户）开一张亲属卡（额度 ¥' + cd.limit.toFixed(2) + '），我没有收。');
        if (ok) { try { bumpMood(id, 4); } catch (e) { } }
        refreshChat(id);
        aiRespondTo(ok ? '（我领取了你送我的亲属卡，额度 ¥' + cd.limit.toFixed(2) + '）请以角色身份按你的性格自然回应，不要重复解释，也不要再发一张。'
            : '（我没有收你送我的亲属卡，已经拒绝了）请以角色身份按你的性格自然回应，比如关心我为什么不收，或者尊重我的决定；不要强迫、不要说教，也别马上再发。', id);
        if (P.id === id) renderPage();
    }

    /* ====================== 解除 / 修改额度 ====================== */
    async function closeCard(id, dir) {
        const e = ent(id), cd = e[dir]; if (!cd || cd.st === 'off') return;
        const ok = await uiConfirm(dir === 'c2u' ? '要解除 TA 给你的这张' + style().name + '吗？解除后你就不能再刷 TA 的钱了。' : '要解除你给 TA 的这张' + style().name + '吗？解除后 TA 就不能再刷你的钱了。');
        if (!ok) return;
        mut(id, (x) => { x[dir].st = 'off'; });
        setOfferState(id, cd.id, 'off'); pushReceipt(id, 'user', '已解除', cd.limit, dir, cd.id);
        mem(id, dir === 'c2u' ? '【亲属卡】我（用户）把你给我的亲属卡解除了，我不再刷你的钱。' : '【亲属卡】我（用户）把给你的亲属卡解除了，你不能再刷我的钱了。');
        refreshChat(id); renderPage();
        aiRespondTo(dir === 'c2u' ? '（我把你给我的亲属卡解除了，以后不再使用）请以角色身份按你的性格自然回应，不要纠缠，也不要说教。' : '（我把我给你的亲属卡解除了，你不能再用了）请以角色身份按你的性格自然回应，不要纠缠，也不要说教。', id);
    }

    /* ====================== TA 的消费（按人设生成） ====================== */
    const CATS = [['餐饮', '<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M9 4c-1 1 1 2 0 3.200M13 4c-1 1 1 2 0 3.200"/>'], ['购物', '<path d="M6 8h12l1 12H5L6 8z"/><path d="M9 8V6.500a3 3 0 0 1 6 0V8"/>'], ['出行', '<path d="M5 16l1.500-5h11L19 16"/><path d="M4 16h16v3H4zM7.500 19v1.500M16.500 19v1.500"/>'], ['娱乐', '<path d="M12 4l2.400 5 5.400.7-4 3.800 1 5.400L12 16.200 7.200 19l1-5.400-4-3.800 5.400-.7z"/>'], ['日用', '<path d="M4 11l8-6 8 6"/><path d="M6 10v9h12v-9"/>'], ['其他', '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="2.800"/>']];
    const catSvg = (c) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + ((CATS.find((x) => x[0] === c) || CATS[5])[1]) + '</svg>';
    let genBusy = {};
    async function genSpend(id, manual) {
        if (genBusy[id]) return 0;
        if (!hasKey() || typeof callPersona !== 'function') { if (manual) uiAlert('还没填 API Key，没法让 TA 生成消费记录'); return 0; }
        genBusy[id] = 1;
        try {
            ensureWal(id);
            const e = ent(id), bal = e.wal.bal, cardLeft = e.u2c && e.u2c.st === 'active' ? left(e, 'u2c') : 0;
            const ask = '（现在是 ' + fullNow() + '。我想看看你最近的消费记录。）\n请完全按你的人设（职业、作息、经济状况、花钱习惯、爱好），想象你这一天（或最近一两天）里真实花过的钱，写 0~3 笔；确实没花过就写空数组。\n要求：商户或物品名要具体自然（例如「楼下便利店」「地铁」「某某咖啡」），金额量级符合你这个人；minsAgo 是多少分钟前（0~1440），要落在你醒着的时间；你的零钱余额是 ¥' + bal.toFixed(2) + '，合计不能超过它' +
                (cardLeft > 0 ? '；我给了你一张亲属卡，还剩 ¥' + cardLeft.toFixed(2) + ' 额度，你可以用它付款（pay 写 "card"），也可以用自己的零钱（pay 写 "self"），按你的性格定，别总是花我的钱，也别一笔都不用显得生分。' : '；所有消费都用自己的零钱（pay 写 "self"）。') +
                '\n只输出 JSON 数组，不要别的：[{"shop":"商户或物品","amt":金额数字,"cat":"餐饮|购物|出行|娱乐|日用|其他","minsAgo":整数,"pay":"self或card"}]';
            const arr = parseJSONLoose(String(await callPersona(id, ask, 0.95)));
            mut(id, (x) => { x.gen = Date.now(); });
            if (!Array.isArray(arr)) return 0;
            let n = 0;
            arr.slice(0, 3).forEach((it) => {
                const amt = r2(it && it.amt), shop = String((it && it.shop) || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 20);
                if (!(amt > 0) || amt > 50000 || !shop) return;
                const cat = CATS.some((c) => c[0] === it.cat) ? it.cat : '其他', ts = Date.now() - Math.max(0, Math.min(1440, Math.round(Number(it.minsAgo) || 0))) * 60000;
                const cur = ent(id), card = it.pay === 'card' && cur.u2c && cur.u2c.st === 'active' && amt <= left(cur, 'u2c') + 1e-9;
                if (cur.rec.some((r) => r.who === 'c' && r.shop === shop && Math.abs(r.amt - amt) < 0.01 && Date.now() - r.ts < 864e5)) return;
                if (!card && amt > cur.wal.bal) return;
                if (addRec(id, { who: 'c', amt: amt, shop: shop, cat: cat, via: card ? 'u2c' : 'self', ts: ts })) n++;
            });
            return n;
        } catch (err) { if (manual) uiAlert('生成失败了，稍后再试一次'); return 0; }
        finally { delete genBusy[id]; }
    }

    /* ====================== 提示词：零钱 / 卡 / 记录 ====================== */
    const TAG = '[\\[［【]\\s*亲属卡\\s*[:：]\\s*[¥￥]?\\s*([0-9０-９][0-9０-９.．,，]*)\\s*元?\\s*(?:[|｜:：,，]\\s*([^\\]］】\\n]*?))?\\s*[\\]］】]';
    const num = (s) => { const t = String(s).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[．]/g, '.').replace(/[,，]/g, ''); const v = parseFloat(t); return isFinite(v) ? v : NaN; };
    const cleanNote = (n) => String(n || '').replace(/[\r\n]+/g, ' ').replace(/[\[\]［］【】]/g, '').trim().slice(0, 30);
    const MAXL = 200000;
    function askedFc(id) {
        try {
            const h = (typeof getHistory === 'function' ? getHistory(id) : []) || [];
            for (let i = h.length - 1; i >= 0; i--) { const m = h[i]; if (!m || m.role !== 'user' || m.fcr || m.fcid) continue; return !!m.ts && Date.now() - m.ts < 10 * 60e3 && /亲属卡/.test(String(m.content || '')); }
        } catch (e) { }
        return false;
    }
    function stText(e, dir) {
        const c = e[dir]; if (!c) return '还没有';
        if (c.st === 'pending') return '已经发出，等对方处理';
        if (c.st === 'declined') return '被拒绝了';
        if (c.st === 'off') return '已解除';
        return '已开通，' + (c.per === 'month' ? '每月' : '总共') + '额度 ¥' + c.limit.toFixed(2) + '，' + (c.per === 'month' ? '本月' : '') + '已用 ¥' + used(e, dir).toFixed(2) + '，剩余 ¥' + left(e, dir).toFixed(2);
    }
    function ctxBlock(id) {
        const e = ent(id), now = Date.now();
        const hasAny = e.wal || e.c2u || e.u2c;
        const fq = freq(), cool = [48, 12, 5][fq] * 3600e3;
        const canOffer = opt('give') && !(e.c2u && (e.c2u.st === 'pending' || e.c2u.st === 'active')) && !(e.c2u && now - (e.c2u.ts || 0) < cool);
        const asked = askedFc(id) && !(e.c2u && (e.c2u.st === 'pending' || e.c2u.st === 'active'));
        if (!hasAny && !canOffer && !asked) return '';
        let t = '\n\n【亲属卡与零钱】（这些数字只有我和你知道，按你的人设自然对待，不要每次都提）\n';
        if (e.wal) t += '你现在的零钱余额：¥' + e.wal.bal.toFixed(2) + '。\n';
        if (e.c2u || e.u2c) t += '你给我的亲属卡（我刷你的钱）：' + stText(e, 'c2u') + '。\n我给你的亲属卡（你刷我的钱）：' + stText(e, 'u2c') + '。\n';
        const mon = e.rec.filter((r) => sameMonth(r.ts, new Date(now))), sm = (f) => r2(mon.filter(f).reduce((s, r) => s + r.amt, 0)), cnt = (f) => mon.filter(f).length;
        if (mon.length) t += '这个月的累计：我刷你的亲属卡共 ¥' + sm((r) => r.via === 'c2u').toFixed(2) + '（' + cnt((r) => r.via === 'c2u') + ' 笔），你刷我的亲属卡共 ¥' + sm((r) => r.via === 'u2c').toFixed(2) + '（' + cnt((r) => r.via === 'u2c') + ' 笔），你自己的零钱花了 ¥' + sm((r) => r.via === 'self').toFixed(2) + '。\n';
        const rs = e.rec.slice(0, 8);
        if (rs.length) t += '最近的消费记录（我和你都能互相看到）：\n' + rs.map((r) => '- ' + dayLabel(r.ts) + ' ' + hm(r.ts) + ' ' + (r.who === 'u' ? '我' : '你') + '用' + (r.via === 'self' ? '自己的零钱' : r.via === 'c2u' ? '你给我的亲属卡' : '我给你的亲属卡') + '，' + r.shop + ' ¥' + r.amt.toFixed(2)).join('\n') + '\n你可以自然地提起、调侃、关心这些消费，但别逐条念。\n';
        if (canOffer || asked) {
            t += (asked ? '我刚刚提到了亲属卡：你愿意送我一张的话，' : '你也可以主动送我一张亲属卡（你出钱，我能刷），想送的时候，') + '在回复里单独占一行写 [亲属卡:额度|一句话]（这是唯一允许出现的这类方括号标记，不算旁白）。额度用阿拉伯数字，按你的身份、经济状况和对我的在乎来定，比如 520、1314、2000、5000、9999；一次回复最多一个；说明要短、用你自己的口吻。' + (asked ? '不愿意的话就用话说出来，不要写标记。' : [ '这件事比转账更郑重，非常少用，只在特别的日子或你真的非常想表达心意时才用。', '这件事比转账更郑重，只在你真的想这样表达心意时用（纪念日、我手头紧、你想宠我），平时很少用。', '你对我够宠、心情好、感情升温、我提到想要什么或手头紧的时候，都可以顺势主动送，不用等特别的日子；但要符合你的性格，别生硬。' ][fq]) + '\n';
        }
        return t;
    }

    (function wrapMoney() {
        const M = window.XMoney = window.XMoney || {};
        const oRule = M.rule, oIso = M.isolate, oHas = M.has, oParse = M.parse;
        M.rule = function (charId) {
            let t = ''; try { t = oRule ? oRule.apply(this, arguments) || '' : ''; } catch (e) { }
            try { if (charId && !inGroup()) t += ctxBlock(charId); } catch (e) { }
            return t;
        };
        // 标记单独成行；已经有一张在手 / 开关关了 / 金额不对 → 直接丢掉，免得露成文字
        M.isolate = function (x) {
            let s = String(x == null ? '' : x), kept = 0;
            if (/亲属卡/.test(s)) {
                let ok = opt('give'); try { const e = ent(curId() || ''); if (e.c2u && (e.c2u.st === 'pending' || e.c2u.st === 'active')) ok = false; } catch (e) { }
                s = s.replace(new RegExp(TAG, 'g'), function (m, a, n) { const v = num(a); if (!ok || !(v > 0) || kept >= 1) return ''; kept++; return '\n[亲属卡:' + a + (n ? '|' + n : '') + ']\n'; });
            }
            return oIso ? oIso.call(this, s) : s;
        };
        M.has = function (x) { return (oHas ? oHas.apply(this, arguments) : false) || new RegExp(TAG).test(String(x == null ? '' : x)); };
        M.parse = function (seg) {
            const o = oParse ? oParse.apply(this, arguments) : null; if (o) return o;
            const m = new RegExp('^\\s*' + TAG + '\\s*$').exec(String(seg == null ? '' : seg)); if (!m) return null;
            let amt = num(m[1]); if (!(amt > 0)) return null; amt = Math.round(Math.min(amt, MAXL) * 100) / 100; if (amt < 0.01) return null;
            const note = cleanNote(m[2]);
            return { kind: 'fc', amt: amt, note: note, content: '[亲属卡]¥' + amt.toFixed(2) + (note ? ' 说明：' + note : '') };
        };
    })();
    // 流式显示时别把标记原样露出来；「去掉动作描写」那一步也别把它当旁白删掉
    (function wrapChatX() {
        const X = window.ChatX; if (!X) return;
        if (typeof X.live === 'function' && !X.live.__fc) { const o = X.live; X.live = function (t) { if (/^\s*[\[［【]\s*亲属卡\s*[:：]/.test(String(t))) return '…'; return o.apply(this, arguments); }; X.live.__fc = 1; }
        if (typeof X.stripActions === 'function' && !X.stripActions.__fc) {
            const o = X.stripActions;
            X.stripActions = function (t) {
                const keep = []; let s = String(t == null ? '' : t);
                s = s.replace(new RegExp(TAG, 'g'), (m) => { keep.push(m); return '\u0001' + (keep.length - 1) + '\u0002'; });
                const out = o.apply(this, [s].concat([].slice.call(arguments, 1)));
                return String(out).replace(/\u0001(\d+)\u0002/g, (m, i) => keep[+i] || '');
            };
            X.stripActions.__fc = 1;
        }
    })();

    // 登记聊天记录：TA 开的卡（给它挂上卡号和状态）+ 零钱联动
    (function wrapPush() {
        const o = window.pushHistory; if (typeof o !== 'function' || o.__fc) return;
        window.pushHistory = function (charId, msg) {
            try {
                const c = String((msg && msg.content) || '');
                if (msg && msg.role === 'assistant' && !msg.fcid && !msg.recv) {
                    const m = OFFER.exec(c);
                    if (m) {
                        const e = ent(charId), ok = !e.c2u || e.c2u.st === 'declined' || e.c2u.st === 'off';
                        const id = uid(); msg.fcid = id; msg.cmoney = msg.cmoney || 'fc'; msg.fcdir = 'c2u';
                        if (ok) { mut(charId, (x) => { x.c2u = { id: id, limit: r2(parseFloat(m[1])), per: 'month', st: 'pending', ts: Date.now(), note: m[2] || '', since: 0 }; }); msg.fcst = 'pending'; }
                        else msg.fcst = 'off';
                    }
                }
                if (msg && opt('wal')) {
                    const e = ent(charId); let m;
                    if (e.wal) {
                        if (msg.role === 'assistant' && !msg.recv && ((m = /^\[转账\]¥([\d.]+)/.exec(c)) || (m = /^\[红包\][\s\S]* ¥([\d.]+)$/.exec(c)))) mut(charId, (x) => { x.wal.bal = Math.max(0, r2(x.wal.bal - parseFloat(m[1]))); });
                        else if (msg.role === 'assistant' && msg.recv && (m = /^\[(?:已收款|已领取红包)\]¥([\d.]+)/.exec(c))) mut(charId, (x) => { x.wal.bal = r2(x.wal.bal + parseFloat(m[1])); });
                        else if (msg.role === 'user' && msg.urecv && (m = /^\[(?:已退还|已退回红包)\]¥([\d.]+)/.exec(c))) mut(charId, (x) => { x.wal.bal = r2(x.wal.bal + parseFloat(m[1])); });
                    }
                }
            } catch (err) { }
            return o.apply(this, arguments);
        };
        window.pushHistory.__fc = 1;
    })();

    /* ====================== 页面 ====================== */
    const P = { id: null, tab: 'c2u', filter: 'all', busy: 0 };
    const IC = {
        back: '<path d="M15 5l-7 7 7 7"/>', brush: '<path d="M4 20c3 0 5-1.500 5-4 0-1.500-1-2.500-2.500-2.500S4 14.500 4 16.500V20z"/><path d="M8.500 13.500L19 3l2 2-10.500 10.500"/>',
        gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M18.400 5.600l-1.800 1.800M7.400 16.600l-1.800 1.800"/>',
        plus: '<path d="M12 5v14M5 12h14"/>', refresh: '<path d="M20 12a8 8 0 1 1-2.500-5.800"/><path d="M20 4v4.500h-4.500"/>', pen: '<path d="M5 19l1-4L17 4l3 3L9 18z"/>',
        wallet: '<path d="M4 8.500A2.500 2.500 0 0 1 6.500 6H17a1 1 0 0 1 1 1v2"/><path d="M4 8.500V17a2 2 0 0 0 2 2h12a1 1 0 0 0 1-1v-8H6.500A2.500 2.500 0 0 1 4 8.500z"/><circle cx="15.500" cy="14" r="1"/>'
    };
    const ln = (p, s) => '<svg class="fc-ln" viewBox="0 0 24 24" aria-hidden="true"' + (s ? ' width="' + s + '" height="' + s + '"' : '') + '>' + p + '</svg>';
    function ensureShell() {
        let el = $('fcApp'); if (el) return el;
        const phone = document.querySelector('.phone') || document.body;
        el = document.createElement('div'); el.id = 'fcApp'; el.className = 'app-screen fc-page hidden';
        el.innerHTML = '<div class="app-header"><button type="button" data-act="back" aria-label="返回">' + ln(IC.back, 20) + '</button><span id="fcTitle">亲属卡</span><span class="fc-hbtns"><button type="button" data-act="style">美化</button><button type="button" data-act="opts">设置</button></span></div><div class="scroll-area fc-scroll" id="fcBody"></div>';
        phone.appendChild(el);
        el.addEventListener('click', onPageClick);
        return el;
    }
    function openPage(id) {
        id = id || curId();
        if (!id || inGroup()) { uiAlert('亲属卡只能在和单个角色的聊天里用哦'); return; }
        try { if (typeof closeAttachPanel === 'function') closeAttachPanel(); } catch (e) { }
        P.id = id; ensureShell().classList.remove('hidden'); ensureWal(id); renderPage();
        const e = ent(id);
        if (opt('auto') && hasKey() && (e.wal || e.c2u || e.u2c) && Date.now() - (e.gen || 0) > 8 * 3600e3) genSpend(id, false).then((n) => { if (n && P.id === id && !$('fcApp').classList.contains('hidden')) renderPage(); });
    }
    const closePage = () => { const el = $('fcApp'); if (el) el.classList.add('hidden'); P.id = null; };

    function faceHtml(e, dir) {
        const c = e[dir], s = style();
        if (!c) return '<div class="fc-empty">' + (dir === 'c2u' ? 'TA 还没有给你开' + esc(s.name) : '你还没有给 TA 开' + esc(s.name)) + '</div>';
        const u = used(e, dir), pct = c.limit > 0 ? Math.min(100, Math.round(u / c.limit * 100)) : 0;
        const stMap = { pending: dir === 'c2u' ? '等你领取' : '等 TA 领取', active: '使用中', declined: '已被拒绝', off: '已解除' };
        const dim = c.st === 'active' ? '' : ' fc-done';
        return '<div class="fc-card fc-big' + dim + '" data-fc="1"><i class="fc-orb"></i><div class="fc-main">' + iconHtml(s) + '<div class="fc-tx"><div class="fc-t1">' + esc(s.name) + '</div><div class="fc-t2">' + (c.per === 'month' ? '每月额度 ' : '总额度 ') + yuan(c.limit) + '</div></div><span class="fc-chip">' + stMap[c.st] + '</span></div>' +
            (c.st === 'active' ? '<div class="fc-meter"><i style="width:' + pct + '%"></i></div><div class="fc-ft"><span>' + (c.per === 'month' ? '本月已用 ' : '已用 ') + yuan(u) + '</span><span>剩余 ' + yuan(left(e, dir)) + '</span></div>' : '<div class="fc-ft"><span>' + (c.note ? esc(c.note) : esc(s.name)) + '</span></div>') + '</div>';
    }
    function actionsHtml(e, dir) {
        const c = e[dir], b = (a, t, cls) => '<button type="button" class="fc-btn ' + (cls || '') + '" data-act="' + a + '" data-dir="' + dir + '">' + t + '</button>';
        if (dir === 'c2u') {
            if (!c || c.st === 'declined' || c.st === 'off') return b('ask', '向 TA 申请一张', 'main');
            if (c.st === 'pending') return '<div class="fc-hint">TA 发来了一张卡，回到聊天里点卡片就能领取或拒绝。</div>';
            return b('spend', '记一笔消费', 'main') + b('close', '解除');
        }
        if (!c || c.st === 'declined' || c.st === 'off') return b('give', '为 TA 开通', 'main');
        if (c.st === 'pending') return b('close', '撤回');
        return b('edit', '修改额度', 'main') + b('close', '解除');
    }
    function recHtml(e) {
        let rs = e.rec.slice(); if (P.filter !== 'all') rs = rs.filter((r) => r.who === P.filter);
        const now = new Date(), mon = e.rec.filter((r) => sameMonth(r.ts, now));
        const su = r2(mon.filter((r) => r.who === 'u').reduce((s, r) => s + r.amt, 0)), sc = r2(mon.filter((r) => r.who === 'c').reduce((s, r) => s + r.amt, 0));
        let h = '<div class="fc-sec"><b>消费记录</b><small>本月 我 ' + yuan(su) + ' · TA ' + yuan(sc) + '</small></div><div class="fc-chips">' + [['all', '全部'], ['u', '我'], ['c', 'TA']].map((x) => '<button type="button" class="' + (P.filter === x[0] ? 'on' : '') + '" data-act="filter" data-v="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
        if (!rs.length) h += '<div class="fc-empty fc-empty-s">还没有记录。你记一笔消费，或者让 TA 的消费自己生成。</div>';
        else {
            let day = '', dayTotal = {}; rs.forEach((r) => { const k = dayLabel(r.ts); dayTotal[k] = r2((dayTotal[k] || 0) + r.amt); });
            h += '<div class="fc-list">';
            rs.slice(0, 80).forEach((r) => {
                const k = dayLabel(r.ts); if (k !== day) { day = k; h += '<div class="fc-day"><span>' + k + '</span><span>' + yuan(dayTotal[k]) + '</span></div>'; }
                const via = r.via === 'self' ? '零钱' : s0().name;
                h += '<div class="fc-row" data-act="rec" data-id="' + r.id + '"><span class="fc-ci ' + (r.who === 'u' ? 'me' : 'ta') + '">' + catSvg(r.cat) + '</span><div class="fc-rm"><b>' + esc(r.shop) + '</b><small>' + (r.who === 'u' ? '我' : esc(nameOf(P.id))) + ' · ' + esc(via) + ' · ' + hm(r.ts) + '</small></div><span class="fc-amt">-' + fmt(r.amt) + '</span></div>';
            });
            h += '</div>';
        }
        return h + '<div class="fc-btnrow"><button type="button" class="fc-btn" data-act="spend" data-dir="c2u">记一笔消费</button><button type="button" class="fc-btn" data-act="gen">刷新 TA 的消费</button></div>';
    }
    const s0 = style;
    function renderPage() {
        const id = P.id; if (!id || !$('fcApp')) return;
        const e = ent(id), nm = nameOf(id);
        $('fcTitle').textContent = style().name + ' · ' + nm;
        const hint = P.tab === 'c2u' ? '我花的钱从 TA 的零钱里出，TA 能看到我的消费。' : 'TA 花的钱算在我头上，我能看到 TA 的消费。';
        $('fcBody').innerHTML =
            '<div class="fc-wal"><span class="fc-wi">' + ln(IC.wallet, 22) + '</span><div class="fc-wm"><small>' + esc(nm) + ' 的零钱 · 仅我可见</small><b>' + (e.wal ? yuan(e.wal.bal) : '估算中…') + '</b></div><button type="button" class="fc-mini-btn" data-act="wal">调整</button></div>' +
            '<div class="fc-seg"><button type="button" class="' + (P.tab === 'c2u' ? 'on' : '') + '" data-act="tab" data-v="c2u">TA 给我的</button><button type="button" class="' + (P.tab === 'u2c' ? 'on' : '') + '" data-act="tab" data-v="u2c">我给 TA 的</button></div>' +
            '<div class="fc-hint">' + hint + '</div>' + faceHtml(e, P.tab) + '<div class="fc-btnrow">' + actionsHtml(e, P.tab) + '</div>' + recHtml(e);
    }

    /* ---- 小弹层 ---- */
    function sheet(title, body, okText, onOk, extra) {
        const old = $('fcMask'); if (old) old.remove();
        const m = document.createElement('div'); m.id = 'fcMask'; m.className = 'fc-mask';
        m.innerHTML = '<div class="fc-sheet"><div class="fc-grab"></div><h3>' + esc(title) + '</h3><div class="fc-sb">' + body + '</div><div class="fc-sf">' + (extra || '') + '<button type="button" class="fc-btn" data-s="x">' + (okText ? '取消' : '完成') + '</button>' + (okText ? '<button type="button" class="fc-btn main" data-s="ok">' + okText + '</button>' : '') + '</div></div>';
        (document.querySelector('.phone') || document.body).appendChild(m);
        const close = () => m.remove();
        m.addEventListener('click', (ev) => {
            const t = ev.target; if (t === m || (t.dataset && t.dataset.s === 'x')) return close();
            if (t.dataset && t.dataset.s === 'ok') { const r = onOk && onOk(m); if (r !== false) close(); }
        });
        return m;
    }
    const val = (m, k) => { const el = m.querySelector('[data-k="' + k + '"]'); return el ? el.value : ''; };
    const catChips = () => '<div class="fc-chips fc-cc">' + CATS.map((c, i) => '<button type="button" data-cat="' + c[0] + '" class="' + (i === 0 ? 'on' : '') + '">' + c[0] + '</button>').join('') + '</div>';
    function bindChips(m, sel, attr) { m.querySelectorAll(sel).forEach((b) => b.addEventListener('click', () => { m.querySelectorAll(sel).forEach((x) => x.classList.remove('on')); b.classList.add('on'); })); }

    function giveSheet(edit) {
        const id = P.id, e = ent(id), cd = e.u2c, s = style();
        const m = sheet(edit ? '修改额度' : '为 TA 开通' + s.name,
            '<label>额度（元）</label><input data-k="lim" type="number" inputmode="decimal" min="1" step="1" class="fc-in" value="' + (edit && cd ? cd.limit : 520) + '">' +
            '<label>额度周期</label><div class="fc-chips fc-pc"><button type="button" data-per="month" class="' + (!edit || !cd || cd.per === 'month' ? 'on' : '') + '">每月额度</button><button type="button" data-per="total" class="' + (edit && cd && cd.per === 'total' ? 'on' : '') + '">总额度</button></div>' +
            (edit ? '' : '<label>说明（可不填）</label><input data-k="note" type="text" maxlength="30" class="fc-in" placeholder="比如：想吃什么自己买">') +
            '<div class="fc-hint">开通后 TA 花的钱算在你头上，你能在记录里看到 TA 的每一笔消费。TA 会按性格决定收不收。</div>', edit ? '保存' : '送出', (mm) => {
                const v = parseFloat(val(mm, 'lim')); if (!(v >= 1) || v > MAXL) { uiAlert('额度请填 1 ~ ' + MAXL + ' 之间的数'); return false; }
                const per = (mm.querySelector('.fc-pc .on') || {}).dataset ? mm.querySelector('.fc-pc .on').dataset.per : 'month';
                if (edit) { mut(id, (x) => { if (x.u2c) { x.u2c.limit = r2(v); x.u2c.per = per; } }); renderPage(); return; }
                giveCard(id, v, per, val(mm, 'note').trim().slice(0, 30)); renderPage();
            });
        bindChips(m, '.fc-pc button');
    }
    function spendSheet() {
        const id = P.id, e = ent(id);
        if (!e.c2u || e.c2u.st !== 'active') { uiAlert('TA 还没有给你开' + style().name + '，没法记消费。可以先向 TA 申请一张。'); return; }
        const m = sheet('记一笔消费', '<div class="fc-hint">用 TA 给你的卡，剩余额度 ' + yuan(left(e, 'c2u')) + '。</div><label>买了什么 / 在哪花的</label><input data-k="shop" type="text" maxlength="20" class="fc-in" placeholder="比如：奶茶、打车、电影票"><label>金额（元）</label><input data-k="amt" type="number" inputmode="decimal" step="0.01" class="fc-in" placeholder="0.00"><label>分类</label>' + catChips() +
            '<label class="fc-chk"><input data-k="react" type="checkbox" class="ios-switch"' + (opt('react') ? ' checked' : '') + '><span>TA 看到后回应我</span></label>', '记下', (mm) => {
                const shop = val(mm, 'shop').trim(), amt = parseFloat(val(mm, 'amt')), cat = (mm.querySelector('.fc-cc .on') || {}).dataset ? mm.querySelector('.fc-cc .on').dataset.cat : '其他';
                if (!shop) { uiAlert('写一下买了什么'); return false; } if (!(amt > 0)) { uiAlert('请输入金额'); return false; }
                if (amt > left(ent(id), 'c2u')) { uiAlert('超过剩余额度了'); return false; }
                if (!addRec(id, { who: 'u', amt: amt, shop: shop, cat: cat, via: 'c2u' })) { uiAlert('记录失败'); return false; }
                const react = mm.querySelector('[data-k="react"]').checked; setOpt('react', react); renderPage();
                if (react && hasKey()) aiRespondTo('（我刚用你给我的' + style().name + '买了「' + shop + '」，花了 ¥' + amt.toFixed(2) + '，你能在消费记录里看到）请以角色身份按你的性格自然回应一两句（调侃、关心、大方或心疼，看你的性格和你们的关系），不要说教，也别说成是系统通知。', id);
            });
        bindChips(m, '.fc-cc button');
    }
    function walSheet() {
        const id = P.id, e = ent(id);
        const m = sheet(nameOf(id) + ' 的零钱', '<div class="fc-hint">只有你看得到这个数，TA 会知道自己有多少钱。' + (opt('wal') ? 'TA 转账 / 发红包会自动扣，你转给 TA 会自动加。' : '') + '</div><label>余额（元）</label><input data-k="bal" type="number" inputmode="decimal" step="0.01" class="fc-in" value="' + (e.wal ? e.wal.bal : 0) + '">', '保存', (mm) => {
            const v = parseFloat(val(mm, 'bal')); if (!(v >= 0) || v > 1e8) { uiAlert('请输入正确的金额'); return false; }
            mut(id, (x) => { x.wal = { bal: r2(v), auto: 0, ts: Date.now() }; }); renderPage();
        }, '<button type="button" class="fc-btn" data-s="est">让 TA 按人设估算</button>');
        m.querySelector('[data-s="est"]').addEventListener('click', async (ev) => { ev.stopPropagation(); ev.target.textContent = '估算中…'; const ok = await estimateWal(id, false); if (ok) { m.remove(); } else ev.target.textContent = '让 TA 按人设估算'; });
    }
    function recSheet(rid) {
        const id = P.id, e = ent(id), r = e.rec.find((x) => x.id === rid); if (!r) return;
        const m = sheet('消费详情', '<div class="fc-det"><b>' + esc(r.shop) + '</b><span>-' + yuan(r.amt) + '</span></div><div class="fc-hint">' + (r.who === 'u' ? '我' : esc(nameOf(id))) + ' · ' + (r.via === 'self' ? '零钱' : style().name) + ' · ' + dayLabel(r.ts) + ' ' + hm(r.ts) + ' · ' + esc(r.cat) + '</div>', '', null, '<button type="button" class="fc-btn danger" data-s="del">删除这条</button>');
        m.querySelector('[data-s="del"]').addEventListener('click', async (ev) => { ev.stopPropagation(); if (!(await uiConfirm('删除这条消费记录？（不会退回零钱）'))) return; mut(id, (x) => { x.rec = x.rec.filter((q) => q.id !== rid); }); m.remove(); renderPage(); });
    }
    function optsSheet() {
        const row = (k, t) => '<label class="fc-chk"><input data-k="' + k + '" type="checkbox" class="ios-switch"' + (opt(k) ? ' checked' : '') + '><span>' + t + '</span></label>';
        sheet('亲属卡设置', row('give', 'TA 可以主动给我开' + style().name) + '<label>TA 主动开卡的频率</label><div class="fc-chips fc-fq">' + ['很少', '适中', '积极'].map((n, i) => '<button type="button" data-fq="' + i + '" class="' + (freq() === i ? 'on' : '') + '">' + n + '</button>').join('') + '</div>' + row('wal', '零钱联动（转账 / 红包会增减 TA 的零钱）') + row('auto', '打开页面时自动生成 TA 的消费（隔 8 小时以上）') + '<div class="fc-hint">以上都只影响这个功能，关掉不会动你的聊天记录。</div>', '保存', (mm) => { ['give', 'wal', 'auto'].forEach((k) => setOpt(k, mm.querySelector('[data-k="' + k + '"]').checked)); const on = mm.querySelector('.fc-fq .on'); if (on) { const o = ld(KO, {}) || {}; o.freq = +on.dataset.fq; sv(KO, o); } });
        bindChips($('fcMask'), '.fc-fq button');
    }

    /* ---- 美化 ---- */
    const toHex = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : '#cccccc');
    function readImg(file, max, q) {
        return new Promise((res, rej) => {
            const fr = new FileReader(); fr.onerror = rej;
            fr.onload = () => { const im = new Image(); im.onerror = rej; im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); res(cv.toDataURL('image/jpeg', q)); }; im.src = fr.result; };
            fr.readAsDataURL(file);
        });
    }
    const KM = 'xsjFamCardMine';
    const PAL = {
        bg: ['#ffffff', '#fffdf8', '#fff9ea', '#fff1f4', '#fdeef7', '#f3edff', '#eaf3ff', '#eefaf4', '#f6efe4', '#f2f2f4', '#ffe1e8', '#fff0bf', '#dce9f7', '#d9f2e6', '#e6dcf7', '#3b3742', '#2d2c31', '#1b1a1e', '#141a2b'],
        tx: ['#1b1a1e', '#4a3f3a', '#8a7560', '#b98a58', '#b86a7e', '#c0504d', '#4f8f78', '#58799c', '#7a63b8', '#a8956f', '#cf98a7', '#82b3a1', '#8ba5c0', '#b9a8dc', '#ead3a0', '#ffffff'],
        ac: ['#f3c845', '#ff9a62', '#ff7a8a', '#f4a9ba', '#e87fb7', '#a58be0', '#5b6ee1', '#8fb8e3', '#7fcfb0', '#9cc267', '#d9b86a', '#d9c3a5', '#c98a4b', '#2f2f35', '#1b1a1e', '#ffffff']
    };
    const COLS = [
        ['a', '底色（上）', 'bg'], ['b', '底色（下）', 'bg'], ['fg', '标题色', 'tx'], ['sub', '副文字色', 'tx'],
        ['icbg', '图标底色', 'ac'], ['icfg', '图标线色', 'ac'], ['deco', '装饰色', 'bg'],
        ['bor', '边框色', 'tx', 1], ['bar', '额度进度条', 'ac', 1], ['chipbg', '状态标签底色', 'bg', 1], ['chipfg', '状态标签字色', 'tx', 1]
    ];
    const MINE_KEYS = ['a', 'b', 'fg', 'sub', 'icbg', 'icfg', 'deco', 'bor', 'bar', 'chipbg', 'chipfg', 'ang', 'borw', 'sh', 'dop'];
    const SLIDERS = [
        ['r', '圆角', 4, 30, 1, 'px'], ['ang', '渐变角度', 0, 360, 5, '°'], ['borw', '边框粗细', 0, 4, .5, 'px'], ['sh', '阴影浓淡', 0, 100, 5, ''],
        ['tsz', '标题字号', 13, 22, 1, 'px'], ['dop', '装饰浓淡', 0, 100, 5, '']
    ];
    const hexOk = (v) => /^#[0-9a-f]{6}$/i.test(v || '');
    const mineList = () => { const l = ld(KM, []); return Array.isArray(l) ? l : []; };
    function colorRow(s, c) {
        const k = c[0], cur = s[k] || '', isAuto = !!c[3] && !cur;
        const sw = PAL[c[2]].map((h) => '<button type="button" class="fc-sw' + (cur.toLowerCase() === h ? ' on' : '') + '" data-sw="' + k + '" data-h="' + h + '" style="background:' + h + '" aria-label="' + h + '"></button>').join('');
        const inPal = PAL[c[2]].indexOf(cur.toLowerCase()) >= 0;
        return '<div class="fc-cr" data-ck="' + k + '"><div class="fc-crh"><span>' + c[1] + '</span>' + (c[3] ? '<button type="button" class="fc-au' + (isAuto ? ' on' : '') + '" data-auto="' + k + '">跟随配色</button>' : '') + '</div>' +
            '<div class="fc-sws">' + sw + '<label class="fc-sw fc-sw-c' + (hexOk(cur) && !inPal ? ' on' : '') + '" title="自定义颜色"' + (hexOk(cur) && !inPal ? ' style="background:' + cur + '"' : '') + '><input type="color" data-c="' + k + '" value="' + toHex(cur) + '"></label></div>' +
            '<div class="fc-hx"><input type="text" class="fc-in fc-hex" data-hx="' + k + '" maxlength="7" placeholder="#rrggbb" value="' + (hexOk(cur) ? cur : '') + '"><small>也可以直接输入色号</small></div></div>';
    }
    function styleSheet() {
        const pv = () => { const s = style(); return cardHtml({ t1: '送你一张' + s.name, t2: '额度520.00元，立即领取', ft: s.name + ' · 每月额度' }); };
        const seg = (key, opts, cur) => '<div class="fc-chips fc-sg" data-sg="' + key + '">' + opts.map((o) => '<button type="button" data-sgv="' + o[0] + '" class="' + (String(cur) === String(o[0]) ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div>';
        const body = () => {
            const s = style(), mine = mineList();
            const tt = s.icTxt || '';
            return '<div class="fc-pv">' + pv() + '</div>' +
                '<div class="fc-gt">配色</div><div class="fc-chips fc-ps">' + Object.keys(PRESETS).map((k) => '<button type="button" data-p="' + k + '" class="' + (s.preset === k ? 'on' : '') + '">' + PRESETS[k].n + '</button>').join('') + '<button type="button" data-p="custom" class="' + (s.preset === 'custom' ? 'on' : '') + '">自定义</button></div>' +
                '<div class="fc-gt">我的配色 <small>把调好的存下来，下次一点就用</small></div><div class="fc-chips fc-mn">' + mine.map((m) => '<button type="button" data-m="' + m.id + '" class="' + (s.preset === 'm:' + m.id ? 'on' : '') + '">' + esc(m.n) + '<i data-md="' + m.id + '">×</i></button>').join('') + '<button type="button" data-s="savemine" class="fc-addm">＋ 存为我的配色</button></div>' +
                '<div class="fc-gt">颜色 <small>每一项都能点色块、点「＋」调色盘，或直接输色号</small></div>' + COLS.map((c) => colorRow(s, c)).join('') +
                '<div class="fc-gt">形状与质感</div>' + SLIDERS.map((x) => '<label class="fc-sl">' + x[1] + ' <small data-rv="' + x[0] + '">' + s[x[0]] + x[5] + '</small></label><input type="range" data-n="' + x[0] + '" min="' + x[2] + '" max="' + x[3] + '" step="' + x[4] + '" value="' + s[x[0]] + '" class="fc-range">').join('') +
                '<label class="fc-sl">标题粗细</label>' + seg('tw', [[400, '常规'], [500, '中等'], [700, '加粗']], s.tw) +
                '<label class="fc-chk"><span>显示星环装饰</span><input data-n="decoOn" type="checkbox" class="ios-switch"' + (s.decoOn ? ' checked' : '') + '></label>' +
                '<div class="fc-gt">文字</div><label class="fc-sl">卡片名称</label><input type="text" data-n="name" maxlength="8" class="fc-in" value="' + esc(s.name) + '">' +
                '<label class="fc-sl">卡底小字 <small>留空 = 自动（如「亲属卡 · 每月额度」）</small></label><input type="text" data-n="ftText" maxlength="16" class="fc-in" placeholder="比如：只给你一个人" value="' + esc(s.ftText || '') + '">' +
                '<div class="fc-gt">图标</div><div class="fc-chips fc-is">' + Object.keys(ICONS).map((k) => '<button type="button" data-i="' + k + '" title="' + ICON_NAMES[k] + '" class="' + (!s.iconImg && !tt && s.icon === k ? 'on' : '') + '"><svg viewBox="0 0 48 48" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + ICONS[k] + '</svg></button>').join('') + '</div>' +
                '<label class="fc-sl">自定义符号 <small>填一个字、符号或颜文字，会代替上面的图标</small></label><input type="text" data-n="icTxt" maxlength="8" class="fc-in" placeholder="比如 ♡ 或 (｡•ᴗ•｡)" value="' + esc(tt) + '">' +
                '<label class="fc-sl">图标形状</label>' + seg('icShape', [['circle', '圆形'], ['round', '圆角方'], ['none', '无底']], s.icShape) +
                '<div class="fc-up"><label class="fc-btn">上传图标图片<input type="file" accept="image/*" data-u="icon" hidden></label>' + (s.iconImg ? '<button type="button" class="fc-btn" data-x="icon">移除图标图</button>' : '') + '</div>' +
                '<div class="fc-gt">背景图</div><div class="fc-up"><label class="fc-btn">上传卡片背景<input type="file" accept="image/*" data-u="bg" hidden></label>' + (s.bgImg ? '<button type="button" class="fc-btn" data-x="bg">移除背景</button>' : '') + '</div>' +
                (s.bgImg ? '<label class="fc-sl">背景图遮罩 <small data-rv="ov">' + s.ov + '%</small></label><input type="range" data-n="ov" min="0" max="90" step="5" value="' + s.ov + '" class="fc-range">' : '');
        };
        const m = sheet('美化' + style().name, '<div id="fcSt">' + body() + '</div>', '', null, '<button type="button" class="fc-btn" data-s="reset">恢复默认</button>');
        const sb = m.querySelector('.fc-sb');
        const redraw = () => { const y = sb.scrollTop; $('fcSt').innerHTML = body(); sb.scrollTop = y; };
        const refreshPv = () => { const p = m.querySelector('.fc-pv'); if (p) p.innerHTML = pv(); };
        const save = (patch, full) => {
            const o = Object.assign({}, ld(KS, {}), patch); sv(KS, o); applyStyle();
            if (full) redraw(); else refreshPv();
            if (P.id) renderPage(); refreshChat(curId());
        };
        const syncRow = (k) => {
            const row = m.querySelector('.fc-cr[data-ck="' + k + '"]'); if (!row) return; const cur = String(style()[k] || '').toLowerCase(), c = COLS.find((x) => x[0] === k), pal = PAL[c[2]];
            row.querySelectorAll('.fc-sw[data-sw]').forEach((b) => b.classList.toggle('on', b.dataset.h === cur));
            const cb = row.querySelector('.fc-sw-c'), inPal = pal.indexOf(cur) >= 0;
            cb.classList.toggle('on', hexOk(cur) && !inPal); cb.style.background = hexOk(cur) && !inPal ? cur : '';
            const au = row.querySelector('.fc-au'); if (au) au.classList.toggle('on', !cur);
            const ci = row.querySelector('input[type=color]'); if (ci && hexOk(cur)) ci.value = cur;
            const hx = row.querySelector('.fc-hex'); if (hx && document.activeElement !== hx) hx.value = hexOk(cur) ? cur : '';
        };
        const colorPatch = (k, v) => ({ [k]: v, preset: String(style().preset || '').indexOf('m:') === 0 ? 'custom' : 'custom' });
        const applyBundle = (src, extra) => {
            const o = Object.assign({}, extra || {});
            ['a', 'b', 'fg', 'sub', 'icbg', 'icfg', 'deco'].forEach((k) => { o[k] = src[k]; });
            ['bor', 'bar', 'chipbg', 'chipfg'].forEach((k) => { o[k] = src[k] || ''; });
            ['ang', 'borw', 'sh', 'dop'].forEach((k) => { o[k] = src[k] != null ? src[k] : DEFS[k]; });
            return o;
        };
        m.addEventListener('click', async (ev) => {
            const t = ev.target.closest('button,i'); if (!t) return; const d = t.dataset;
            if (d.md) { ev.stopPropagation(); const l = mineList().filter((x) => x.id !== d.md); sv(KM, l); if (style().preset === 'm:' + d.md) save({ preset: 'custom' }, true); else redraw(); return; }
            if (d.sw) { const v = d.h; save(colorPatch(d.sw, v)); syncRow(d.sw); m.querySelectorAll('.fc-ps button,.fc-mn button').forEach((b) => b.classList.remove('on')); const cu = m.querySelector('.fc-ps [data-p="custom"]'); if (cu) cu.classList.add('on'); return; }
            if (d.auto) { save({ [d.auto]: '' }); syncRow(d.auto); return; }
            if (d.p) {
                if (d.p === 'custom') { save({ preset: 'custom' }, true); return; }
                const p = PRESETS[d.p]; save(applyBundle(p, { preset: d.p }), true); return;
            }
            if (d.m) { const x = mineList().find((q) => q.id === d.m); if (x) save(applyBundle(x, { preset: 'm:' + x.id }), true); return; }
            if (d.i) { save({ icon: d.i, iconImg: '', icTxt: '' }, true); return; }
            if (d.sgv !== undefined) { const key = t.parentNode.dataset.sg; save({ [key]: key === 'tw' ? +d.sgv : d.sgv }); t.parentNode.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === t)); return; }
            if (d.x === 'icon') { save({ iconImg: '' }, true); return; }
            if (d.x === 'bg') { save({ bgImg: '' }, true); return; }
            if (d.s === 'savemine') {
                const nm = await uiPrompt('给这套配色起个名字（最多 6 个字）', '', {}); if (nm == null) return; const n = String(nm).trim().slice(0, 6); if (!n) return;
                const s = style(), o = { id: uid(), n: n }; MINE_KEYS.forEach((k) => { o[k] = s[k]; });
                const l = mineList(); l.push(o); if (sv(KM, l)) save({ preset: 'm:' + o.id }, true); return;
            }
            if (d.s === 'reset') { const o = Object.assign({}, DEFS, { iconImg: '', bgImg: '', icTxt: '', ftText: '' }); delete o.n; save(o, true); }
        });
        m.addEventListener('input', (ev) => {
            const t = ev.target, d = t.dataset;
            if (d.c) { save(colorPatch(d.c, t.value.toLowerCase())); syncRow(d.c); }
            else if (d.hx) { let v = t.value.trim(); if (v && v[0] !== '#') v = '#' + v; if (hexOk(v)) { save(colorPatch(d.hx, v.toLowerCase())); syncRow(d.hx); } }
            else if (d.n === 'name') save({ name: t.value.trim() || '亲属卡' });
            else if (d.n === 'ftText') save({ ftText: t.value.trim() });
            else if (d.n === 'icTxt') save({ icTxt: t.value.trim(), iconImg: '' });
            else if (d.n && t.type === 'range') {
                const sl = SLIDERS.find((x) => x[0] === d.n), rv = m.querySelector('[data-rv="' + d.n + '"]');
                if (rv) rv.textContent = t.value + (sl ? sl[5] : '%'); save({ [d.n]: +t.value });
            }
        });
        m.addEventListener('change', async (ev) => {
            const t = ev.target, d = t.dataset;
            if (d.n === 'decoOn') save({ decoOn: t.checked ? 1 : 0 });
            else if (d.u && t.files && t.files[0]) { try { const url = d.u === 'icon' ? await readImg(t.files[0], 120, .85) : await readImg(t.files[0], 560, .78); save(d.u === 'icon' ? { iconImg: url } : { bgImg: url }, true); } catch (e) { uiAlert('图片读取失败'); } }
        });
    }

    /* ---- 点击分发 ---- */
    function onPageClick(ev) {
        const t = ev.target.closest('[data-act]'); if (!t) return; const a = t.dataset.act, d = t.dataset.dir;
        if (a === 'back') closePage();
        else if (a === 'style') styleSheet(); else if (a === 'opts') optsSheet();
        else if (a === 'tab') { P.tab = t.dataset.v; renderPage(); }
        else if (a === 'filter') { P.filter = t.dataset.v; renderPage(); }
        else if (a === 'wal') walSheet();
        else if (a === 'give') giveSheet(false); else if (a === 'edit') giveSheet(true);
        else if (a === 'spend') spendSheet();
        else if (a === 'close') closeCard(P.id, d);
        else if (a === 'rec') recSheet(t.dataset.id);
        else if (a === 'gen') { t.disabled = true; t.textContent = '生成中…'; genSpend(P.id, true).then((n) => { renderPage(); if (!n) uiAlert('TA 最近没有新的消费'); }); }
        else if (a === 'ask') {
            const id = P.id; closePage();
            pushHistory(id, { role: 'user', content: '想要一张你的' + style().name + '，可以吗？' }); refreshChat(id);
            aiRespondTo('（我想让你送我一张' + style().name + '，你可以自己决定给不给、给多少。）', id);
        }
    }
    document.addEventListener('click', (ev) => {
        const el = ev.target && ev.target.closest ? ev.target.closest('.fc-card[data-fc]') : null;
        if (!el || el.closest('#fcApp') || el.closest('.fc-sheet')) return;
        const id = curId(); if (!id || inGroup()) return;
        const row = el.closest('.message'), idx = row && row.dataset.idx !== undefined ? parseInt(row.dataset.idx, 10) : -1, m = (getHistory(id) || [])[idx];
        if (m && m.fcid && !m.fcr && m.role === 'assistant' && m.fcst === 'pending') acceptFlow(id, m); else openPage(id);
    });

    /* ====================== 接入外卖 / 商城 ====================== */
    // 我给自己点外卖 / 买东西时：TA 给我开了卡、额度够，就问一句「怎么付款」，选亲属卡就记一笔我的消费（花 TA 的钱），
    // 并且告诉 TA「这笔是刷你的卡付的」（TA 的反应、最近发生的事里都会带上）。给 TA 点外卖 / 买礼物是我自己掏钱，不走卡。
    let PAY = null;
    (function wrapShop() {
        const wrap = (name, kind) => {
            const o = window[name]; if (typeof o !== 'function' || o.__fc) return;
            window[name] = async function (item, price) {
                const args = arguments, p = Number(price) || 0; let id = null;
                try { id = getActiveCharId(); } catch (e) { }
                if (kind === 'takeout' && ((document.getElementById('takeoutTarget') || {}).value || 'self') === 'ta') return o.apply(this, args);
                const e = id ? ent(id) : null;
                if (!e || !(p > 0) || !e.c2u || e.c2u.st !== 'active' || left(e, 'c2u') < p - 1e-9) return o.apply(this, args);
                const v = await uiChoose('怎么付款？这张卡还剩 ¥' + left(e, 'c2u').toFixed(2) + ' 额度。', [{ label: '刷 ' + nameOf(id) + ' 的' + style().name + '（花 TA 的钱）', v: 'card', primary: true }, { label: '自己付', v: 'self' }, { label: '先不买了', v: null }]);
                if (!v) return;
                if (v === 'card') {
                    const shop = (kind === 'takeout' && window.__tkMerchant ? window.__tkMerchant + '·' : '') + String(item);
                    if (addRec(id, { who: 'u', amt: p, shop: shop, cat: kind === 'takeout' ? '餐饮' : '购物', via: 'c2u' }, true)) { PAY = { shop: shop, price: p }; try { if (P.id === id) renderPage(); } catch (x) { } }
                }
                try { return o.apply(this, args); } finally { PAY = null; }   // 原函数的同步部分（写事件 / 发给 TA 的提示）都在这一步里跑完
            };
            window[name].__fc = 1;
        };
        wrap('placeOrder', 'takeout'); wrap('buyProduct', 'shop');
        const ou = window.userEvent;
        if (typeof ou === 'function' && !ou.__fc) { window.userEvent = function (type, detail, opts) { if (PAY && (type === 'takeout' || type === 'shop') && typeof detail === 'string') detail += '（这笔是刷你给我的亲属卡付的，花的是你的钱，你能在消费记录里看到。）'; return ou.call(this, type, detail, opts); }; window.userEvent.__fc = 1; }
        const oa = window.askAI;
        if (typeof oa === 'function' && !oa.__fc) { window.askAI = function (msg) { if (PAY && typeof msg === 'string') arguments[0] = msg + '\n（补充：这笔钱是刷你给我的亲属卡付的，花的是你的钱，不是我自己的。请按你的性格自然带一句，比如大方、调侃、心疼或「别刷太狠」之类，别说教。）'; return oa.apply(this, arguments); }; window.askAI.__fc = 1; }
        // TA 主动给我点外卖 / 买东西（买单的是 TA）：记进 TA 的消费，并从 TA 的零钱里扣
        const ol = window.logActivity;
        if (typeof ol === 'function' && !ol.__fc) {
            window.logActivity = function (charId, type, text) {
                const r = ol.apply(this, arguments);
                try {
                    if (type === 'taBuy') {
                        const m = /你主动给我(点了外卖|下单买了)「([^」]+)」¥([\d.]+)/.exec(String(text));
                        if (m && parseFloat(m[3]) > 0) { ensureWal(charId); addRec(charId, { who: 'c', amt: parseFloat(m[3]), shop: m[2], cat: m[1] === '点了外卖' ? '餐饮' : '购物', via: 'self' }, true); }
                    }
                } catch (e) { }
                return r;
            };
            window.logActivity.__fc = 1;
        }
    })();

    /* ====================== 入口：「＋」面板 ====================== */
    function addEntry() {
        const p = $('attachPanel'); if (!p || $('fcAttach')) return;
        const it = document.createElement('div'); it.className = 'attach-item'; it.id = 'fcAttach';
        it.innerHTML = '<div class="attach-icon"><svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="4" width="10" height="15" rx="2.500" transform="rotate(24 12 12)"/><path d="M4.500 15c-2-3 .5-7.500 7-9.500M19.500 9c2 3-.5 7.500-7 9.500"/></svg></div><span>亲属卡</span>';
        it.addEventListener('click', () => openPage(curId()));
        const rp = [].find.call(p.querySelectorAll('.attach-item'), (x) => /openRedPacket/.test(x.getAttribute('onclick') || ''));
        if (rp && rp.nextSibling) p.insertBefore(it, rp.nextSibling); else p.appendChild(it);
    }
    addEntry(); setTimeout(addEntry, 600); setTimeout(addEntry, 1600);
    document.addEventListener('DOMContentLoaded', addEntry);

    /* ====================== 样式 ====================== */
    const css = document.createElement('style');
    css.textContent = `
.fc-card{position:relative;overflow:hidden;width:262px;max-width:100%;box-sizing:border-box;padding:16px 16px 10px;border-radius:var(--fc-r,16px);background:var(--fc-bgimg,none) center/cover,linear-gradient(var(--fc-ang,160deg),var(--fc-a,#fff),var(--fc-b,#fff9ea));color:var(--fc-fg,#b98a58);text-align:left;cursor:pointer;box-shadow:0 calc(1px + var(--fc-sh,35)*.08px) calc(8px + var(--fc-sh,35)*.2px) rgba(0,0,0,calc(var(--fc-sh,35)/500));border:var(--fc-borw,.5px) solid var(--fc-bor,rgba(201,167,128,.22));user-select:none;-webkit-user-select:none}
.fc-hasbg .fc-card::before{content:'';position:absolute;inset:0;background:linear-gradient(var(--fc-ang,160deg),color-mix(in srgb,var(--fc-a) calc(var(--fc-ov,60)*1%),transparent),color-mix(in srgb,var(--fc-b) calc(var(--fc-ov,60)*.65%),transparent));pointer-events:none}
.fc-card .fc-orb{position:absolute;right:-38px;top:-34px;width:136px;height:136px;border-radius:50%;background:var(--fc-deco);opacity:var(--fc-dop,.8);pointer-events:none}
.fc-card .fc-orb::after{content:'';position:absolute;left:-64px;top:70px;width:176px;height:54px;border:2px solid var(--fc-deco);border-radius:50%;transform:rotate(-20deg)}
.fc-nodeco .fc-card .fc-orb{display:none}
.fc-main{position:relative;display:flex;align-items:center;gap:13px}
.fc-ic{flex:0 0 50px;width:50px;height:50px;border-radius:var(--fc-icr,50%);background:var(--fc-icbg,#f3c845);color:var(--fc-icfg,#fff);display:flex;align-items:center;justify-content:center;overflow:hidden}
.fc-ic .fc-tt{font-weight:600;line-height:1;white-space:nowrap}
.fc-ic svg{width:30px;height:30px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.fc-ic img{width:100%;height:100%;object-fit:cover;display:block}
.fc-tx{min-width:0;flex:1}
.fc-t1{font-size:var(--fc-tsz,16px);font-weight:var(--fc-tw,600);letter-spacing:.6px;line-height:1.3}
.fc-t2{font-size:12.5px;margin-top:4px;color:var(--fc-sub,#c9a780);line-height:1.35}
.fc-ft{position:relative;display:flex;justify-content:space-between;gap:8px;margin-top:14px;padding-top:7px;border-top:.5px solid color-mix(in srgb,var(--fc-sub,#c9a780) 30%,transparent);font-size:11px;color:var(--fc-sub,#c9a780)}
.fc-card.fc-done{opacity:.74;filter:saturate(.55)}
.fc-card.fc-mini{padding:12px 14px 8px}.fc-card.fc-mini .fc-ic{flex-basis:38px;width:38px;height:38px}.fc-card.fc-mini .fc-ic svg{width:23px;height:23px}.fc-card.fc-mini .fc-ft{margin-top:9px}
.fc-card.fc-big{width:100%;padding:18px 18px 12px}
.fc-card.fc-big .fc-t1{font-size:calc(var(--fc-tsz,16px) + 2px)}.fc-card.fc-big .fc-t2{font-size:13px}
.fc-chip{position:relative;flex:none;font-size:11px;padding:3px 9px;border-radius:99px;background:var(--fc-chipbg,color-mix(in srgb,var(--fc-icbg) 22%,transparent));color:var(--fc-chipfg,var(--fc-fg))}
.fc-meter{position:relative;height:5px;border-radius:3px;background:color-mix(in srgb,var(--fc-sub) 22%,transparent);margin-top:16px;overflow:hidden}.fc-meter i{display:block;height:100%;border-radius:3px;background:var(--fc-bar,var(--fc-icbg))}
.fc-meter+.fc-ft{margin-top:9px;border-top:0;padding-top:0}
.bubble-wrapper>.fc-card{align-self:flex-start}.user-message .bubble-wrapper>.fc-card{align-self:flex-end}
/* 页面 */
.fc-page{z-index:60}
.fc-hbtns{display:flex;justify-content:flex-end;gap:2px;flex:none!important;text-align:right!important}.fc-hbtns button{font-size:14px!important}
.fc-page .app-header>button{display:flex;align-items:center}
.fc-ln{fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.fc-scroll{flex:1;overflow-y:auto;padding:14px 14px 40px;-webkit-overflow-scrolling:touch}
.fc-wal{display:flex;align-items:center;gap:12px;padding:14px;border-radius:16px;background:var(--card-bg);border:.5px solid var(--border-color);margin-bottom:14px}
.fc-wi{width:40px;height:40px;border-radius:13px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--theme-color) 14%,var(--card-bg));color:var(--theme-color)}
.fc-wm{flex:1;min-width:0}.fc-wm small{display:block;font-size:11.5px;color:var(--text-sub)}.fc-wm b{display:block;font-size:22px;font-weight:600;margin-top:2px;color:var(--theme-dark);font-variant-numeric:tabular-nums}
.fc-mini-btn{border:.5px solid var(--border-color);background:transparent;color:var(--accent-text,var(--theme-color));border-radius:99px;padding:5px 12px;font-size:12.5px;cursor:pointer}
.fc-seg{display:flex;padding:3px;border-radius:12px;background:color-mix(in srgb,var(--text-sub) 14%,transparent);margin-bottom:10px}
.fc-seg button{flex:1;border:0;background:transparent;padding:8px 0;border-radius:10px;font-size:14px;color:var(--text-sub);cursor:pointer}.fc-seg button.on{background:var(--card-bg);color:var(--theme-dark);font-weight:600;box-shadow:0 1px 4px rgba(0,0,0,.08)}
.fc-hint{font-size:12px;line-height:1.55;color:var(--text-sub);margin:2px 2px 10px}
.fc-empty{border:1.5px dashed var(--border-color);border-radius:16px;padding:34px 14px;text-align:center;color:var(--text-sub);font-size:13.5px}.fc-empty-s{padding:20px 14px;font-size:12.5px}
.fc-btnrow{display:flex;gap:10px;flex-wrap:wrap;margin:12px 0 4px}
.fc-btn{flex:1;min-width:110px;border:.5px solid var(--border-color);background:var(--card-bg);color:var(--theme-dark);padding:11px 14px;border-radius:13px;font-size:14px;cursor:pointer;text-align:center;font-family:inherit}
.fc-btn.main{background:var(--theme-color);color:var(--on-accent,#fff);border-color:transparent}.fc-btn.danger{color:var(--danger,#ff4d6d)}.fc-btn:disabled{opacity:.6}
.fc-sec{display:flex;justify-content:space-between;align-items:baseline;margin:22px 2px 8px}.fc-sec b{font-size:16px;color:var(--theme-dark)}.fc-sec small{font-size:12px;color:var(--text-sub)}
.fc-chips{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}.fc-chips button{border:.5px solid var(--border-color);background:var(--card-bg);color:var(--text-sub);border-radius:99px;padding:5px 14px;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.fc-chips button.on{background:var(--theme-color);color:var(--on-accent,#fff);border-color:transparent}
.fc-list{background:var(--card-bg);border-radius:16px;overflow:hidden;border:.5px solid var(--border-color)}
.fc-day{display:flex;justify-content:space-between;padding:8px 14px;font-size:12px;color:var(--text-sub);background:color-mix(in srgb,var(--text-sub) 7%,var(--card-bg))}
.fc-row{display:flex;align-items:center;gap:12px;padding:11px 14px;border-top:.5px solid var(--border-color);cursor:pointer}.fc-day+.fc-row{border-top:0}
.fc-ci{flex:none;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center}.fc-ci svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.fc-ci.me{background:color-mix(in srgb,var(--theme-color) 14%,var(--card-bg));color:var(--theme-color)}.fc-ci.ta{background:color-mix(in srgb,#e0a84a 17%,var(--card-bg));color:#c08a2e}
.fc-rm{flex:1;min-width:0}.fc-rm b{display:block;font-size:14.5px;font-weight:500;color:var(--theme-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fc-rm small{display:block;font-size:11.5px;color:var(--text-sub);margin-top:2px}
.fc-amt{font-size:15px;font-weight:600;color:var(--theme-dark);font-variant-numeric:tabular-nums}
/* 弹层 */
.fc-mask{position:absolute;inset:0;z-index:300;background:rgba(0,0,0,.35);display:flex;align-items:flex-end}
.fc-sheet{width:100%;max-height:86%;display:flex;flex-direction:column;background:var(--bg-color);border-radius:22px 22px 0 0;padding:8px 16px 18px;animation:fcUp .22s ease-out}
@keyframes fcUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
.fc-grab{width:38px;height:4px;border-radius:2px;background:var(--border-color);margin:4px auto 10px}
.fc-sheet h3{font-size:17px;font-weight:600;text-align:center;margin-bottom:12px;color:var(--theme-dark)}
.fc-sb{overflow-y:auto;padding-bottom:6px;-webkit-overflow-scrolling:touch}.fc-sb label{display:block;font-size:12.5px;color:var(--text-sub);margin:12px 2px 6px}
.fc-in{width:100%;border:.5px solid var(--border-color);background:var(--card-bg);color:var(--theme-dark);border-radius:12px;padding:11px 13px;font-size:15px;outline:none;font-family:inherit}
.fc-sf{display:flex;gap:10px;margin-top:12px;flex-wrap:wrap}.fc-sf .fc-btn{min-width:90px}
label.fc-chk{display:flex;align-items:center;justify-content:space-between;gap:12px;color:var(--theme-dark);font-size:14px;margin:12px 2px 0}
.fc-det{display:flex;justify-content:space-between;align-items:baseline;padding:6px 2px;font-size:17px}.fc-det b{font-weight:600;color:var(--theme-dark)}
.fc-pv{display:flex;justify-content:center;padding:6px 0 4px}.fc-pv .fc-card{cursor:default}
.fc-cols{display:grid;grid-template-columns:repeat(4,1fr);gap:10px 6px}.fc-cols span{display:flex;flex-direction:column;align-items:center;gap:4px}.fc-cols input{width:38px;height:38px;border:.5px solid var(--border-color);border-radius:50%;padding:0;background:none;overflow:hidden;cursor:pointer}.fc-cols small{font-size:11px;color:var(--text-sub);text-align:center}
.fc-range{width:100%;accent-color:var(--theme-color)}.fc-up{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.fc-up .fc-btn{flex:1 1 40%;padding:9px 8px;font-size:13px}
.fc-is button{width:42px;height:38px;padding:0!important}
.fc-sb .fc-gt{font-size:13px;font-weight:600;color:var(--theme-dark);margin:22px 2px 8px;display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.fc-sb .fc-gt small{font-weight:400;font-size:11px;color:var(--text-sub)}
.fc-sb .fc-pv{position:sticky;top:-1px;z-index:6;background:var(--bg-color);padding:8px 0 10px;border-bottom:.5px solid var(--border-color)}
.fc-cr{margin:0 0 10px;padding:10px 10px 9px;border-radius:14px;background:var(--card-bg);border:.5px solid var(--border-color)}
.fc-crh{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:var(--theme-dark);margin-bottom:8px}
.fc-au{border:.5px solid var(--border-color);background:transparent;color:var(--text-sub);border-radius:99px;padding:3px 10px;font-size:11.5px;cursor:pointer;font-family:inherit}.fc-au.on{background:var(--theme-color);color:var(--on-accent,#fff);border-color:transparent}
.fc-sws{display:flex;flex-wrap:wrap;gap:9px}
.fc-sb .fc-sw{width:26px;height:26px;padding:0;margin:0;border-radius:50%;border:.5px solid rgba(0,0,0,.16);cursor:pointer;display:inline-block;box-sizing:border-box;position:relative;flex:none}
.fc-sb .fc-sw.on{box-shadow:0 0 0 2px var(--card-bg),0 0 0 3.5px var(--theme-color)}
.fc-sb .fc-sw-c{background:conic-gradient(#ff6b6b,#ffd93d,#6bcb77,#4d96ff,#c77dff,#ff6b6b);overflow:hidden}
.fc-sw-c input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;padding:0;border:0}
.fc-sw-c::after{content:'+';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:17px;font-weight:600;text-shadow:0 0 3px rgba(0,0,0,.5);pointer-events:none}
.fc-hx{display:flex;align-items:center;gap:8px;margin-top:9px}.fc-hx .fc-in{width:106px;padding:7px 10px;font-size:13px;font-family:ui-monospace,Menlo,monospace}.fc-hx small{font-size:11px;color:var(--text-sub)}
.fc-sb .fc-sl{display:flex;justify-content:space-between;align-items:baseline;gap:8px}.fc-sl small{font-size:11.5px;color:var(--text-sub);text-align:right}
.fc-mn button{padding-right:10px!important}.fc-mn button i{font-style:normal;margin-left:7px;padding:0 3px;opacity:.55;font-size:14px;line-height:1}
.fc-mn .fc-addm{border-style:dashed!important}
.fc-sg{margin:0 0 4px}
`;
    document.head.appendChild(css);
    applyStyle();

    window.XFC = { open: openPage, rule: ctxBlock, cardOf: cardOf, ent: ent, genSpend: genSpend, applyStyle: applyStyle, style: style };
})();
