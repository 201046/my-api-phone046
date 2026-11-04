/* cwidget.js —— ① 自定义小组件（形状 / 颜色 / 渐变 / 透明度 / 模糊 / 边框 / 阴影 / 文字 / 图片 / CSS / HTML / 导入导出）
 *               ② 主题工坊（CSS 片段 / 变量覆盖 / 网址·文件·粘贴导入主题包 / 导出 / 速查表）
 *
 * 组件数据存在桌面布局（homeLayout）里：{ t:'w', kind:'custom', data:{…} }，所以「我的主题」会连组件一起存、一起导出。
 * 写 CSS 时用 & 代表这个组件本身，例如：  & .cw-fill{animation:glow 3s infinite}   或者直接写  color:red;  */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const num = (v, a, b, d) => { v = parseFloat(v); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
    const hex6 = (v, d) => /^#[0-9a-f]{6}$/i.test(v || '') ? v : d;
    const rgba = (hex, a) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex || 'transparent'; const n = parseInt(m[1], 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + Math.max(0, Math.min(1, a)) + ')'; };
    const attr = (s) => esc(s);
    const WD = ['日', '一', '二', '三', '四', '五', '六'];
    const jget = (k, def) => { try { const v = JSON.parse(store.getItem(k) || 'null'); return v == null ? def : v; } catch (e) { return def; } };
    const jset = (k, v) => { try { store.setItem(k, JSON.stringify(v)); return true; } catch (e) { uiAlert('保存失败：存储空间不够了'); return false; } };

    /* =====================================================================
     *  形状
     * ===================================================================== */
    const poly = (n, f) => { let d = ''; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2, r = f(a, i); d += (i ? 'L' : 'M') + (50 + r * Math.cos(a)).toFixed(1) + ' ' + (50 + r * Math.sin(a)).toFixed(1); } return d + 'Z'; };
    const SVG_SHAPES = {
        heart: 'M50 93C10 66 3 38 19 19c13-14 28-6 31 9 3-15 18-23 31-9 16 19 9 47-31 74z',
        star: 'M50 4l14 30 33 4-24 23 6 33-29-16-29 16 6-33L3 37l33-4z',
        cloud: 'M27 84C11 84 2 73 3 61c1-10 8-17 17-18 1-13 12-22 25-20 10 1 18 8 21 17 12-1 24 7 24 20 0 11-9 24-22 24z',
        flower: poly(180, (a) => 37 + 11 * Math.cos(8 * (a + Math.PI / 2))),
        burst: poly(40, (a, i) => i % 2 ? 36 : 48),
        bubble: 'M12 6h76a8 8 0 0 1 8 8v52a8 8 0 0 1-8 8H40L22 94V74H12a8 8 0 0 1-8-8V14a8 8 0 0 1 8-8z',
        ticket: 'M5 10h90v30a10 10 0 0 0 0 20v30H5V60a10 10 0 0 0 0-20z',
        arch: 'M5 96V50a45 45 0 0 1 90 0v46z',
        diamond: 'M50 3L97 50 50 97 3 50z',
        hex: 'M26 5h48l24 45-24 45H26L2 50z',
        cat: 'M6 34L17 4l24 17h18L83 4l11 30v46a14 14 0 0 1-14 14H20A14 14 0 0 1 6 80z'
    };
    const SHAPE_OPTS = [['round', '圆角'], ['sharp', '直角'], ['pill', '胶囊'], ['circle', '圆 / 椭圆'], ['heart', '爱心'], ['star', '星星'], ['cloud', '云朵'], ['flower', '花朵'], ['burst', '爆炸星'], ['bubble', '对话气泡'], ['ticket', '票券'], ['arch', '拱门'], ['diamond', '菱形'], ['hex', '六边形'], ['cat', '猫耳'], ['blob', '不规则'], ['custom', '自己画（SVG）']];
    const BLOB0 = 'M52 5C76 2 97 24 94 50c-1 22-14 42-38 45C30 98 5 80 6 52 7 28 28 8 52 5z';
    function randBlob() {
        const n = 8, pts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = 33 + Math.random() * 15; pts.push([50 + r * Math.cos(a), 50 + r * Math.sin(a)]); }
        let d = 'M' + ((pts[0][0] + pts[n - 1][0]) / 2).toFixed(1) + ' ' + ((pts[0][1] + pts[n - 1][1]) / 2).toFixed(1);
        for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; d += 'Q' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ' ' + ((p[0] + q[0]) / 2).toFixed(1) + ' ' + ((p[1] + q[1]) / 2).toFixed(1); }
        return d + 'z';
    }
    const cleanPath = (s) => String(s || '').replace(/[^MmLlHhVvCcSsQqTtAaZz0-9eE.,\s\-+]/g, '').slice(0, 2000);
    const shapePath = (d) => d.shape === 'blob' ? (d.blob || BLOB0) : d.shape === 'custom' ? cleanPath(d.path) : (SVG_SHAPES[d.shape] || '');
    const maskUrl = (p) => "url('data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="' + p + '"/></svg>').replace(/'/g, '%27') + "') center/100% 100% no-repeat";

    /* =====================================================================
     *  默认值 / 整理
     * ===================================================================== */
    const DEF = {
        name: '自定义组件', cols: 2, h: 110, shape: 'round', radius: 22, blob: '', path: '',
        bgType: 'glass', c1: '#ffffff', c2: '#ffb6cc', angle: 135, bgA: 30, blur: 14, img: '', imgFit: 'cover', imgDim: 0,
        bw: 0, bc: '#ffffff', bs: 'solid', bA: 60,
        sh: 'soft', shc: '#000000', shA: 22,
        op: 100, rot: 0,
        mode: 'text', text: '{time}\n{date} {weekday}',
        tc: '#ffffff', fs: 20, fw: 500, ta: 'center', va: 'center', lh: 1.3, ls: 0, ff: '', ffc: '', tsh: 0, pad: 12,
        act: 'none', actv: '',
        css: ''
    };
    const pick = (v, arr, d) => arr.indexOf(v) >= 0 ? v : d;
    const imgOk = (v) => typeof v === 'string' && /^(data:image\/|https?:\/\/|blob:)/i.test(v) && v.length < 4000000;
    function norm(src) {
        const s = Object.assign({}, DEF, src || {});
        return {
            name: String(s.name || '自定义组件').slice(0, 20), cols: Math.round(num(s.cols, 1, 4, 2)), h: Math.round(num(s.h, 40, 420, 110)),
            shape: SHAPE_OPTS.some(x => x[0] === s.shape) ? s.shape : 'round', radius: num(s.radius, 0, 80, 22), blob: cleanPath(s.blob), path: cleanPath(s.path),
            bgType: pick(s.bgType, ['color', 'gradient', 'image', 'glass', 'none'], 'glass'), c1: hex6(s.c1, '#ffffff'), c2: hex6(s.c2, '#ffb6cc'), angle: num(s.angle, 0, 360, 135),
            bgA: num(s.bgA, 0, 100, 30), blur: num(s.blur, 0, 40, 0), img: imgOk(s.img) ? s.img : '', imgFit: pick(s.imgFit, ['cover', 'contain', '100% 100%'], 'cover'), imgDim: num(s.imgDim, 0, 90, 0),
            bw: num(s.bw, 0, 12, 0), bc: hex6(s.bc, '#ffffff'), bs: pick(s.bs, ['solid', 'dashed', 'dotted', 'double'], 'solid'), bA: num(s.bA, 0, 100, 60),
            sh: pick(s.sh, ['none', 'soft', 'hard', 'glow', 'float'], 'soft'), shc: hex6(s.shc, '#000000'), shA: num(s.shA, 0, 100, 22),
            op: num(s.op, 5, 100, 100), rot: num(s.rot, -45, 45, 0),
            mode: s.mode === 'html' ? 'html' : 'text', text: String(s.text == null ? '' : s.text).slice(0, 6000),
            tc: hex6(s.tc, '#ffffff'), fs: num(s.fs, 8, 140, 20), fw: pick(+s.fw, [100, 200, 300, 400, 500, 600, 700, 800, 900], 500), ta: pick(s.ta, ['left', 'center', 'right'], 'center'), va: pick(s.va, ['top', 'center', 'bottom'], 'center'),
            lh: num(s.lh, 0.9, 3, 1.3), ls: num(s.ls, -3, 20, 0), ff: pick(s.ff, ['', 'serif', 'hand', 'mono', 'round', 'custom'], ''), ffc: String(s.ffc || '').replace(/[^\w一-龥 ,"'\-]/g, '').slice(0, 60), tsh: pick(+s.tsh, [0, 1, 2, 3], 0), pad: num(s.pad, 0, 60, 12),
            act: pick(s.act, ['none', 'app', 'url', 'note', 'toast'], 'none'), actv: String(s.actv || '').slice(0, 300),
            css: String(s.css || '').slice(0, 20000)
        };
    }
    const FONTS = { serif: 'Georgia,"Songti SC","Noto Serif SC",serif', hand: 'var(--hand,"Kaiti SC","STKaiti","Comic Sans MS",cursive)', mono: 'ui-monospace,Menlo,Consolas,monospace', round: '"Yuanti SC","PingFang SC","Hiragino Maru Gothic ProN",sans-serif' };
    const SHD = { soft: [0, 8, 24, 0], hard: [5, 6, 0, 0], glow: [0, 0, 22, 2], float: [0, 18, 28, -10] };

    /* =====================================================================
     *  文字里的变量
     * ===================================================================== */
    const dnum = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 86400000);
    function parseDate(str) {
        const m = /^(?:(\d{4})-)?(\d{1,2})-(\d{1,2})$/.exec(String(str || '').trim()); if (!m) return null;
        return { y: m[1] ? +m[1] : 0, m: +m[2], d: +m[3] };
    }
    function vars() {
        const now = new Date(), V = {}, p2 = (n) => ('0' + n).slice(-2); let c = null;
        try { const id = getActiveCharId(); c = id ? getChar(id) : null; } catch (e) { }
        V.time = p2(now.getHours()) + ':' + p2(now.getMinutes()); V.hour = p2(now.getHours()); V.minute = p2(now.getMinutes());
        V.date = (now.getMonth() + 1) + '月' + now.getDate() + '日'; V.year = String(now.getFullYear()); V.month = String(now.getMonth() + 1); V.day = String(now.getDate());
        V.weekday = '周' + WD[now.getDay()]; V.week = WD[now.getDay()];
        const h = now.getHours(); V.greeting = h < 5 ? '夜深啦，早点睡觉' : h < 11 ? '早安，今天也要元气满满' : h < 14 ? '午安～记得好好吃饭' : h < 18 ? '下午好，来杯热茶吧' : h < 23 ? '晚上好，今天辛苦啦' : '该睡觉啦，晚安';
        V.name = c ? c.name : 'TA'; try { V.me = store.getItem('myName') || '我'; } catch (e) { V.me = '我'; }
        V.days = '0'; V.mood = ''; V.act = '';
        if (c) {
            try { const L = lifeOf(c), x = L.days.find(q => /在一起/.test(q.name)); if (x) { const p = parseDate(x.date); if (p && p.y) V.days = String(Math.max(1, dnum(now.getFullYear(), now.getMonth() + 1, now.getDate()) - dnum(p.y, p.m, p.d) + 1)); } } catch (e) { }
            try { V.mood = moodLabel(getMood(c)); } catch (e) { }
            try { const L = lifeOf(c); if (L.plan && L.plan.date === todayStr()) { const cur = currentPlanItem(L.plan); if (cur) V.act = cur.e; } if (!V.act) V.act = timeSlot().hint; } catch (e) { }
        }
        try { const wx = getWeather(); if (wx) { V.city = wx.name; V.temp = wx.temp + '°'; V.wx = wxInfo(wx.code)[0]; V.wxemoji = wxInfo(wx.code)[1]; V.tmin = wx.min + '°'; V.tmax = wx.max + '°'; } } catch (e) { }
        try { const b = window.batteryNow && window.batteryNow(); if (b) V.battery = Math.round(b.level) + '%'; } catch (e) { }
        return V;
    }
    function fillVars(text, isHtml, V) {
        const today = dnum(new Date().getFullYear(), new Date().getMonth() + 1, new Date().getDate());
        return String(text).replace(/\{(\w+)(?::([^{}\s]*))?\}/g, (all, k, arg) => {
            let v;
            if (k === 'since' || k === 'until' || k === 'dayn') {
                const p = parseDate(arg); if (!p) return all; const now = new Date();
                if (k === 'until') { const y = p.y || now.getFullYear(); let t = dnum(y, p.m, p.d); if (!p.y && t < today) t = dnum(y + 1, p.m, p.d); v = String(Math.max(0, t - today)); }
                else { if (!p.y) return all; const diff = today - dnum(p.y, p.m, p.d); v = String(k === 'dayn' ? diff + 1 : Math.max(0, diff)); }
            } else if (Object.prototype.hasOwnProperty.call(V, k)) v = V[k]; else return all;
            return isHtml ? esc(v) : v;
        });
    }

    /* =====================================================================
     *  安全：HTML 清洗 / CSS 限定在组件内
     * ===================================================================== */
    function cleanHtml(src) {
        try {
            const doc = new DOMParser().parseFromString('<body>' + src + '</body>', 'text/html');
            doc.body.querySelectorAll('script,iframe,object,embed,link,meta,base,form,style,frame,frameset,applet,noscript,template,input,button,textarea,select').forEach(n => n.remove());
            doc.body.querySelectorAll('*').forEach(el => {
                Array.from(el.attributes).forEach(a => {
                    const n = a.name.toLowerCase(), v = a.value;
                    if (n.indexOf('on') === 0 || n === 'srcdoc' || n === 'formaction' || n === 'ping') el.removeAttribute(a.name);
                    else if (/^(href|src|xlink:href|action|poster|data)$/.test(n) && /^\s*(javascript|vbscript|data:text\/html)/i.test(v)) el.removeAttribute(a.name);
                    else if (n === 'style' && /expression\(|javascript:|-moz-binding|position\s*:\s*fixed/i.test(v)) el.removeAttribute('style');
                });
                if (el.tagName === 'A') { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
            });
            return doc.body.innerHTML;
        } catch (e) { return esc(src); }
    }
    function cssSafe(s) {
        return String(s).replace(/<\/?style/gi, '').replace(/@import[^;]*;?/gi, '').replace(/expression\s*\(/gi, '(').replace(/javascript\s*:/gi, '').replace(/-moz-binding\s*:[^;}]*/gi, '').replace(/behavior\s*:[^;}]*/gi, '').replace(/position\s*:\s*fixed/gi, 'position:absolute');
    }
    // 把一段 CSS 拆成「零散声明」和「规则块」，括号 / 引号里的 ; { } 不会被误切
    function splitCss(text) {
        const decls = [], rules = []; let i = 0; const n = text.length;
        while (i < n) {
            let j = i, par = 0, q = null;
            for (; j < n; j++) { const c = text[j]; if (q) { if (c === q && text[j - 1] !== '\\') q = null; continue; } if (c === '"' || c === "'") { q = c; continue; } if (c === '(') par++; else if (c === ')') par--; else if (par <= 0 && (c === ';' || c === '{' || c === '}')) break; }
            const head = text.slice(i, j).trim();
            if (j >= n || text[j] === ';' || text[j] === '}') { if (head) decls.push(head); i = j + 1; continue; }
            let k = j + 1, dep = 1; q = null;
            for (; k < n && dep > 0; k++) { const c = text[k]; if (q) { if (c === q && text[k - 1] !== '\\') q = null; continue; } if (c === '"' || c === "'") { q = c; continue; } if (c === '{') dep++; else if (c === '}') dep--; }
            rules.push({ head, body: text.slice(j + 1, k - 1) }); i = k;
        }
        return { decls, rules };
    }
    function splitSel(s) { const out = []; let cur = '', par = 0, br = 0; for (const c of s) { if (c === '(') par++; else if (c === ')') par--; else if (c === '[') br++; else if (c === ']') br--; if (c === ',' && !par && !br) { out.push(cur.trim()); cur = ''; } else cur += c; } if (cur.trim()) out.push(cur.trim()); return out; }
    function scopeCss(src, id) {
        const root = ':is(#desktop,#cwPrev,.cw-cardprev) .hw.hw-custom[data-w="' + String(id).replace(/[^\w-]/g, '') + '"]';
        let out = '', hoist = '';
        const run = (text, sels) => {
            const { decls, rules } = splitCss(text);
            if (decls.length) out += sels.join(',') + '{' + decls.join(';') + '}\n';
            rules.forEach(r => {
                if (r.head[0] === '@') {
                    if (/^@(-\w+-)?keyframes|^@font-face|^@property/i.test(r.head)) hoist += r.head + '{' + r.body + '}\n';
                    else if (/^@(media|supports|container)/i.test(r.head)) { const keep = out; out = ''; run(r.body, sels); const inner = out; out = keep + r.head + '{' + inner + '}\n'; }
                    return;
                }
                const next = []; splitSel(r.head).forEach(part => sels.forEach(ps => next.push(part.indexOf('&') >= 0 ? part.replace(/&/g, ps) : ps + ' ' + part)));
                run(r.body, next);
            });
        };
        try { run(cssSafe(src).replace(/\/\*[\s\S]*?\*\//g, ''), [root]); } catch (e) { return ''; }
        return hoist + out;
    }

    /* =====================================================================
     *  渲染
     * ===================================================================== */
    function html(w) {
        const d = norm(w.data), id = w.id || 'x', V = vars();
        const path = ['round', 'sharp', 'pill', 'circle'].indexOf(d.shape) >= 0 ? '' : shapePath(d), svg = !!path;
        const rad = d.shape === 'pill' ? '999px' : d.shape === 'circle' ? '50%' : d.shape === 'sharp' ? '0px' : svg ? '0px' : d.radius + 'px';
        const a = d.bgA / 100; let bg = 'transparent', fillop = 1;
        if (d.bgType === 'color' || d.bgType === 'glass') bg = rgba(d.c1, a);
        else if (d.bgType === 'gradient') bg = 'linear-gradient(' + Math.round(d.angle) + 'deg,' + rgba(d.c1, a) + ',' + rgba(d.c2, a) + ')';
        else if (d.bgType === 'image') { fillop = a; const u = d.img.replace(/'/g, '%27').replace(/"/g, '%22').replace(/\\/g, '%5C').replace(/[\r\n]/g, ''); bg = d.img ? (d.imgDim ? 'linear-gradient(rgba(0,0,0,' + d.imgDim / 100 + '),rgba(0,0,0,' + d.imgDim / 100 + ')),' : '') + "url('" + u + "') center/" + d.imgFit + ' no-repeat' : 'rgba(128,128,128,.18)'; }
        const S = SHD[d.sh], sc = rgba(d.shc, d.shA / 100);
        const st = {
            'grid-column': 'span ' + d.cols, 'height': d.h + 'px',
            '--cw-bg': bg, '--cw-fillop': fillop, '--cw-bf': d.blur > 0 ? 'blur(' + d.blur + 'px)' : 'none', '--cw-radius': rad, '--cw-op': d.op / 100, '--cw-rot': d.rot + 'deg',
            '--cw-bw': d.bw + 'px', '--cw-bs': d.bs, '--cw-bc': rgba(d.bc, d.bA / 100),
            '--cw-shadow': (!svg && S) ? S[0] + 'px ' + S[1] + 'px ' + S[2] + 'px ' + S[3] + 'px ' + sc : 'none',
            '--cw-tc': d.tc, '--cw-fs': d.fs + 'px', '--cw-fw': d.fw, '--cw-lh': d.lh, '--cw-ls': d.ls + 'px', '--cw-pad': d.pad + 'px', '--cw-ta': d.ta,
            '--cw-al': d.ta === 'left' ? 'flex-start' : d.ta === 'right' ? 'flex-end' : 'center', '--cw-va': d.va === 'top' ? 'flex-start' : d.va === 'bottom' ? 'flex-end' : 'center',
            '--cw-ff': d.ff === 'custom' ? (d.ffc ? d.ffc + ',inherit' : 'inherit') : (FONTS[d.ff] || 'inherit'),
            '--cw-tsh': d.tsh === 1 ? '0 1px 8px rgba(0,0,0,.35)' : d.tsh === 2 ? '0 0 4px rgba(0,0,0,.9),0 0 1px rgba(0,0,0,.9)' : d.tsh === 3 ? '2px 2px 0 rgba(0,0,0,.25)' : 'none'
        };
        if (svg) { st['--cw-mask'] = maskUrl(path); st['--cw-shx'] = (S ? S[0] : 0) + 'px'; st['--cw-shy'] = (S ? S[1] : 0) + 'px'; st['--cw-shb'] = (S ? Math.max(0, S[2] / 2) : 0) + 'px'; st['--cw-shc'] = sc; }
        const style = Object.keys(st).map(k => k + ':' + st[k]).join(';');
        let line = '';
        if (d.bw > 0) {
            if (svg) { const dash = d.bs === 'dashed' ? ' stroke-dasharray="8 6"' : d.bs === 'dotted' ? ' stroke-dasharray="0.1 7" stroke-linecap="round"' : ''; line = '<svg class="cw-linesvg" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="' + path + '" fill="none" stroke="' + rgba(d.bc, d.bA / 100) + '" stroke-width="' + d.bw + '" vector-effect="non-scaling-stroke" stroke-linejoin="round"' + dash + '/></svg>'; }
            else line = '<div class="cw-line"></div>';
        }
        const body = d.text ? (d.mode === 'html' ? cleanHtml(fillVars(d.text, true, V)) : esc(fillVars(d.text, false, V)).replace(/\n/g, '<br>')) : '';
        const css = d.css.trim() ? '<style>' + scopeCss(d.css, id) + '</style>' : '';
        return '<div class="hw hw-custom cw-s-' + d.shape + (d.blur > 0 && d.bgType !== 'none' && d.op < 100 ? ' cw-lay' : '') + '" data-w="' + attr(id) + '" style="' + attr(style) + '"><div class="cw-rot">' + (svg && d.sh !== 'none' && d.shA > 0 ? '<div class="cw-sh"><i></i></div>' : '') + '<div class="cw-fill"></div>' + line + '<div class="cw-body"><div class="cw-text">' + body + '</div></div></div>' + css + '</div>';
    }

    function click(it) {
        const d = norm(it.data);
        if (d.act === 'app') { const a = typeof appBy === 'function' ? appBy(d.actv) : null; if (a) a.go(); }
        else if (d.act === 'url') { if (/^https?:\/\//i.test(d.actv)) { try { window.open(d.actv, '_blank', 'noopener'); } catch (e) { } } else uiAlert('网址要以 http:// 或 https:// 开头'); }
        else if (d.act === 'toast') uiAlert(d.actv || '♡');
        else if (d.act === 'note') uiPrompt('组件文字（支持 {time} {days} 等变量）：', d.text).then(v => { if (v === null) return; const h = getHome(), x = h.items.find(q => q.id === it.id); if (x) { x.data = Object.assign({}, x.data, { text: v }); saveHome(h); renderHome(); } });
    }

    /* =====================================================================
     *  模板
     * ===================================================================== */
    const PRESETS = [
        { name: '毛玻璃时钟', d: { cols: 2, h: 112, shape: 'round', radius: 26, bgType: 'glass', c1: '#ffffff', bgA: 26, blur: 16, bw: 1, bc: '#ffffff', bA: 55, sh: 'soft', shA: 16, mode: 'html', text: '<div style="font-size:40px;font-weight:300;line-height:1">{time}</div><div style="font-size:12px;opacity:.85;margin-top:6px">{date} {weekday}</div>' } },
        { name: '爱心 · 在一起', d: { cols: 2, h: 150, shape: 'heart', bgType: 'gradient', c1: '#ff9aae', c2: '#ff6f91', angle: 160, bgA: 100, blur: 0, sh: 'soft', shc: '#ff6f91', shA: 38, pad: 22, mode: 'html', text: '<div style="font-size:11px;opacity:.9">在一起</div><div style="font-size:36px;font-weight:700;line-height:1.1">{days}</div><div style="font-size:11px;opacity:.9">天</div>' } },
        { name: '便签纸', d: { cols: 2, h: 120, shape: 'sharp', bgType: 'color', c1: '#fff3a8', bgA: 100, blur: 0, rot: -3, sh: 'soft', shA: 22, tc: '#6b5b2a', fs: 16, ff: 'hand', ta: 'left', va: 'top', pad: 14, text: '今天也要\n好好吃饭呀～', act: 'note' } },
        { name: '云朵问候', d: { cols: 2, h: 112, shape: 'cloud', bgType: 'gradient', c1: '#ffffff', c2: '#cfe6ff', angle: 180, bgA: 100, blur: 0, sh: 'soft', shc: '#6c9bd1', shA: 28, tc: '#4a6b8f', fs: 14, pad: 22, text: '{greeting}' } },
        { name: '星星加油', d: { cols: 1, h: 90, shape: 'star', bgType: 'gradient', c1: '#ffe27a', c2: '#ffb347', angle: 160, bgA: 100, blur: 0, sh: 'glow', shc: '#ffb347', shA: 45, tc: '#ffffff', fs: 13, fw: 800, pad: 4, text: '加油' } },
        { name: '名牌 我 ♡ TA', d: { cols: 4, h: 56, shape: 'pill', bgType: 'gradient', c1: '#ffd1dc', c2: '#d9c9ff', angle: 90, bgA: 100, blur: 0, sh: 'soft', shA: 14, tc: '#5a4560', fs: 17, fw: 600, text: '{me}  ♡  {name}' } },
        { name: '生日倒数', d: { cols: 2, h: 122, shape: 'round', radius: 24, bgType: 'gradient', c1: '#a1c4fd', c2: '#c2e9fb', angle: 135, bgA: 100, blur: 0, tc: '#27486b', mode: 'html', text: '<div style="font-size:12px;opacity:.85">距离下个生日</div><div style="font-size:38px;font-weight:700;line-height:1.15">{until:08-15}</div><div style="font-size:12px">天（日期在文字里改：月-日）</div>' } },
        { name: '约会票券', d: { cols: 4, h: 84, shape: 'ticket', bgType: 'color', c1: '#fff7ec', bgA: 100, blur: 0, bw: 2, bc: '#e8b4a0', bA: 100, bs: 'dashed', sh: 'soft', shA: 16, tc: '#9a5a45', mode: 'html', text: '<div style="font-size:10px;letter-spacing:3px">ADMIT TWO</div><div style="font-size:18px;font-weight:700;margin-top:4px">{date} · 约会券</div>' } },
        { name: '拱门相框', d: { cols: 2, h: 176, shape: 'arch', bgType: 'image', bgA: 100, blur: 0, bw: 3, bc: '#ffffff', bA: 100, sh: 'soft', shA: 26, text: '' } },
        { name: '桌面大字时钟', d: { cols: 4, h: 92, shape: 'round', bgType: 'none', blur: 0, sh: 'none', fs: 58, fw: 200, ls: 2, tsh: 1, text: '{time}' } },
        { name: '猫耳卡片', d: { cols: 2, h: 128, shape: 'cat', bgType: 'color', c1: '#ffffff', bgA: 94, blur: 0, bw: 2, bc: '#2b2b2b', bA: 90, sh: 'hard', shc: '#2b2b2b', shA: 18, tc: '#2b2b2b', fs: 14, pad: 14, text: '喵～\n{name} 在想你' } },
        { name: '此刻气泡', d: { cols: 4, h: 86, shape: 'bubble', bgType: 'color', c1: '#ffffff', bgA: 92, blur: 0, sh: 'soft', shA: 16, tc: '#4a4452', fs: 14, pad: 14, ta: 'left', mode: 'html', text: '<b>{name}</b> 此刻<br><span style="opacity:.8">{act}</span>' } },
        { name: 'CSS 示范 · 呼吸灯', d: { cols: 2, h: 104, shape: 'round', radius: 30, bgType: 'gradient', c1: '#ff9a9e', c2: '#fad0c4', angle: 120, bgA: 100, blur: 0, sh: 'glow', shc: '#ff9a9e', shA: 50, tc: '#ffffff', fs: 18, fw: 700, text: '呼吸中…', css: '/* 用 & 代表组件本身；.cw-fill 是背景层，.cw-body 是文字层 */\n& .cw-fill{animation:cwBreath 3.2s ease-in-out infinite}\n& .cw-text{letter-spacing:2px}\n@keyframes cwBreath{0%,100%{filter:brightness(1);transform:scale(1)}50%{filter:brightness(1.12);transform:scale(.97)}}' } }
    ];

    /* =====================================================================
     *  编辑面板
     * ===================================================================== */
    const findItem = (h, id) => h.items.find(x => x.id === id && x.t === 'w' && x.kind === 'custom');
    const chips = (k, opts) => ({ k, t: 'chips', opts });
    const TABS = [['look', '外观'], ['text', '文字'], ['code', 'CSS'], ['more', '更多']];
    const APPS = () => (typeof HOME_APPS !== 'undefined' ? HOME_APPS : []).map(a => [a.id, a.name]);
    const CTRL = {
        look: [
            { sec: '大小' },
            { k: 'cols', t: 'range', l: '宽度（占几列）', min: 1, max: 4, step: 1, fmt: v => v + ' 列' },
            { k: 'h', t: 'range', l: '高度', min: 40, max: 420, step: 2, fmt: v => v + 'px' },
            { sec: '形状' },
            chips('shape', SHAPE_OPTS),
            { k: 'radius', t: 'range', l: '圆角', min: 0, max: 60, step: 1, fmt: v => v + 'px', when: d => d.shape === 'round' },
            { t: 'btn', id: 'blob', l: '🎲 换一个不规则形状', when: d => d.shape === 'blob' },
            { k: 'path', t: 'text', l: 'SVG 路径', ph: '例：M50 5L95 95L5 95Z（画布是 0~100）', when: d => d.shape === 'custom' },
            { sec: '背景' },
            chips('bgType', [['color', '纯色'], ['gradient', '渐变'], ['image', '图片'], ['glass', '毛玻璃'], ['none', '透明']]),
            { k: 'c1', t: 'color', l: '颜色', when: d => d.bgType === 'color' || d.bgType === 'glass' },
            { k: 'c1', t: 'color', l: '起始颜色', when: d => d.bgType === 'gradient' },
            { k: 'c2', t: 'color', l: '结束颜色', when: d => d.bgType === 'gradient' },
            { k: 'angle', t: 'range', l: '渐变角度', min: 0, max: 360, step: 5, fmt: v => v + '°', when: d => d.bgType === 'gradient' },
            { k: 'bgA', t: 'range', l: '不透明度', min: 0, max: 100, step: 1, fmt: v => v + '%', when: d => d.bgType !== 'none' },
            { k: 'blur', t: 'range', l: '背后模糊', min: 0, max: 40, step: 1, fmt: v => v + 'px', when: d => d.bgType !== 'none' },
            { t: 'img', when: d => d.bgType === 'image' },
            chips('imgFit', [['cover', '铺满裁切'], ['contain', '完整显示'], ['100% 100%', '拉伸']]),
            { k: 'imgDim', t: 'range', l: '图片压暗', min: 0, max: 90, step: 1, fmt: v => v + '%', when: d => d.bgType === 'image' },
            { sec: '边框' },
            { k: 'bw', t: 'range', l: '粗细', min: 0, max: 12, step: 0.5, fmt: v => v + 'px' },
            { k: 'bc', t: 'color', l: '颜色', when: d => d.bw > 0 },
            { k: 'bA', t: 'range', l: '不透明度', min: 0, max: 100, step: 1, fmt: v => v + '%', when: d => d.bw > 0 },
            chips('bs', [['solid', '实线'], ['dashed', '虚线'], ['dotted', '点线'], ['double', '双线']]),
            { sec: '阴影' },
            chips('sh', [['none', '无'], ['soft', '柔和'], ['hard', '硬边'], ['glow', '发光'], ['float', '悬浮']]),
            { k: 'shc', t: 'color', l: '阴影颜色', when: d => d.sh !== 'none' },
            { k: 'shA', t: 'range', l: '阴影浓度', min: 0, max: 100, step: 1, fmt: v => v + '%', when: d => d.sh !== 'none' },
            { sec: '整体' },
            { k: 'op', t: 'range', l: '整体透明度', min: 5, max: 100, step: 1, fmt: v => v + '%' },
            { k: 'rot', t: 'range', l: '旋转', min: -45, max: 45, step: 1, fmt: v => v + '°' }
        ],
        text: [
            chips('mode', [['text', '普通文字'], ['html', 'HTML（可以自己排版）']]),
            { k: 'text', t: 'area', rows: 5, ph: '想写什么都行，可以用下面的变量；留空就只显示背景' },
            { t: 'vars' },
            { sec: '样式' },
            { k: 'fs', t: 'range', l: '字号', min: 8, max: 140, step: 1, fmt: v => v + 'px' },
            { k: 'tc', t: 'color', l: '文字颜色' },
            chips('fw', [[200, '极细'], [400, '常规'], [500, '中等'], [700, '粗'], [900, '特粗']]),
            chips('ta', [['left', '靠左'], ['center', '居中'], ['right', '靠右']]),
            chips('va', [['top', '靠上'], ['center', '垂直居中'], ['bottom', '靠下']]),
            { k: 'lh', t: 'range', l: '行高', min: 0.9, max: 2.6, step: 0.05, fmt: v => v },
            { k: 'ls', t: 'range', l: '字间距', min: -3, max: 20, step: 0.5, fmt: v => v + 'px' },
            { k: 'pad', t: 'range', l: '内边距', min: 0, max: 60, step: 1, fmt: v => v + 'px' },
            chips('ff', [['', '跟随全局'], ['serif', '衬线'], ['hand', '手写'], ['mono', '等宽'], ['round', '圆体'], ['custom', '自己填']]),
            { k: 'ffc', t: 'text', l: '字体名', ph: '例：KaiTi, "My Font"（可先在「字体」里导入）', when: d => d.ff === 'custom' },
            chips('tsh', [[0, '无阴影'], [1, '柔光'], [2, '描边'], [3, '投影']])
        ],
        code: [{ t: 'code' }],
        more: [{ t: 'more' }]
    };
    const VAR_CHIPS = [['{time}', '时间'], ['{date}', '日期'], ['{weekday}', '星期'], ['{greeting}', '问候'], ['{days}', '在一起天数'], ['{name}', 'TA 名字'], ['{me}', '我的名字'], ['{mood}', 'TA 心情'], ['{act}', 'TA 此刻'], ['{temp}', '气温'], ['{wx}', '天气'], ['{city}', '城市'], ['{battery}', '电量'], ['{until:08-15}', '倒数到某天'], ['{since:2025-02-14}', '已经过了几天'], ['{dayn:2025-02-14}', '第几天']];

    function ctlHtml(c, d, i) {
        const when = c.when ? ' data-when="' + i + '"' : '';
        if (c.sec) return '<div class="cd-lab cw-sec">' + c.sec + '</div>';
        if (c.t === 'range') return '<label class="cw-r"' + when + '><span>' + c.l + '</span><input type="range" data-k="' + c.k + '" data-t="n" min="' + c.min + '" max="' + c.max + '" step="' + c.step + '" value="' + d[c.k] + '"><em data-em="' + c.k + '">' + c.fmt(d[c.k]) + '</em></label>';
        if (c.t === 'color') return '<label class="cw-r"' + when + '><span>' + c.l + '</span><input type="color" data-k="' + c.k + '" data-t="s" value="' + d[c.k] + '"><em>' + d[c.k] + '</em></label>';
        if (c.t === 'chips') return '<div class="xa-chips cw-chips" data-k="' + c.k + '"' + when + '>' + c.opts.map(o => '<button data-v="' + o[0] + '" class="' + (String(d[c.k]) === String(o[0]) ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div>';
        if (c.t === 'text') return '<label class="cw-r col"' + when + '><span>' + c.l + '</span><input type="text" data-k="' + c.k + '" data-t="s" placeholder="' + attr(c.ph || '') + '" value="' + attr(d[c.k]) + '"></label>';
        if (c.t === 'area') return '<textarea class="cw-ta" data-k="' + c.k + '" data-t="s" rows="' + (c.rows || 4) + '" spellcheck="false" placeholder="' + attr(c.ph || '') + '"' + when + '>' + esc(d[c.k]) + '</textarea>';
        if (c.t === 'btn') return '<div class="cd-chip"' + when + '><button data-btn="' + c.id + '">' + c.l + '</button></div>';
        if (c.t === 'img') return '<div class="cw-imgrow"' + when + '><button data-btn="img">' + (d.img ? '更换图片' : '上传图片') + '</button>' + (d.img ? '<button data-btn="imgx">去掉</button>' : '') + '<input type="text" data-k="img" data-t="url" placeholder="或粘贴图片网址 https://…" value="' + attr(/^data:/i.test(d.img) ? '' : d.img) + '"></div>';
        if (c.t === 'vars') return '<div class="cd-lab">点一下插入变量（会自动更新）</div><div class="xa-chips cw-vars">' + VAR_CHIPS.map(v => '<button data-ins="' + attr(v[0]) + '">' + v[1] + '</button>').join('') + '</div><p class="st-note">倒数 / 已过天数的日期可以改：<code>{until:08-15}</code> 每年自动算下一个 8月15日，<code>{since:2025-02-14}</code> 是已经过了几天。</p>';
        if (c.t === 'code') return '<div class="cd-lab">CSS（只对这个组件生效）</div><textarea class="cw-ta cw-code" data-k="css" data-t="s" rows="12" spellcheck="false" placeholder="直接写样式：  color:#fff;  font-size:30px;&#10;或者带选择器：  & .cw-fill{ background:linear-gradient(red,blue) }&#10;&amp; 就是这个组件。@keyframes / @media 也可以用。">' + esc(d.css) + '</textarea>'
            + '<div class="cd-chip"><button data-btn="cssfile">导入 .css 文件</button><button data-btn="cssclr">清空 CSS</button></div>'
            + '<p class="st-note"><b>可以改的部件：</b><br><code>&amp;</code> 组件整体　<code>.cw-fill</code> 背景层　<code>.cw-line</code> 边框层　<code>.cw-body</code> 文字层　<code>.cw-text</code> 文字<br>也可以用变量：<code>--cw-tc</code> 文字色、<code>--cw-fs</code> 字号、<code>--cw-radius</code> 圆角。<br>想完全自己排版：到「文字」页切成 <b>HTML</b>，里面的 script / 事件属性会被自动删掉。</p>';
        if (c.t === 'more') return '<div class="cd-lab">点一下这个组件会…</div>'
            + '<div class="xa-chips cw-chips" data-k="act">' + [['none', '什么都不做'], ['app', '打开应用'], ['url', '打开网址'], ['note', '改文字'], ['toast', '弹一句话']].map(o => '<button data-v="' + o[0] + '" class="' + (d.act === o[0] ? 'on' : '') + '">' + o[1] + '</button>').join('') + '</div>'
            + '<label class="cw-r" data-when="app"><span>选择应用</span><select data-k="actv" data-t="s">' + APPS().map(a => '<option value="' + a[0] + '"' + (d.actv === a[0] ? ' selected' : '') + '>' + esc(a[1]) + '</option>').join('') + '</select></label>'
            + '<label class="cw-r col" data-when="txt"><span>网址 / 要弹出的话</span><input type="text" data-k="actv" data-t="s" placeholder="https://…" value="' + attr(d.actv) + '"></label>'
            + '<div class="cd-lab">名字（桌面编辑列表里显示）</div><label class="cw-r col"><input type="text" data-k="name" data-t="s" maxlength="20" value="' + attr(d.name) + '"></label>'
            + '<div class="cd-lab">模板 · 分享 · 导入</div><div class="cd-chip"><button data-btn="tpl">套用模板</button><button data-btn="copy">复制组件代码</button><button data-btn="export">导出文件</button><button data-btn="import">导入…</button><button data-btn="dup">复制一份</button></div>'
            + '<p class="st-note">「组件代码」是一小段 JSON，发给别人，对方在「导入…」里粘贴就能得到一模一样的组件（图片也会一起带上）。</p>';
        return '';
    }

    function download(name, text, type) { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); } catch (e) { uiAlert('导出失败'); } }
    function copyText(t) { try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(() => true, () => fb()); } catch (e) { } return Promise.resolve(fb()); function fb() { try { const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; } } }
    function pickFile(accept, cb, asText) { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = accept; inp.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0'; document.body.appendChild(inp); inp.onchange = () => { const f = inp.files && inp.files[0]; if (f) { const r = new FileReader(); r.onload = () => cb(String(r.result || ''), f); r.readAsText(f); } try { inp.remove(); } catch (e) { } }; inp.click(); setTimeout(() => { try { inp.remove(); } catch (e) { } }, 60000); }
    async function fetchText(url) {
        if (!/^https?:\/\//i.test(url)) throw new Error('网址要以 http:// 或 https:// 开头');
        const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('下载失败（' + r.status + '）');
        const t = await r.text(); if (t.length > 3000000) throw new Error('文件太大了'); return t;
    }
    const FETCH_HINT = '下载失败：对方网站不允许直接读取（跨域限制）。可以改成：① 把内容复制下来粘贴；② 先下载成文件再导入；③ GitHub 的文件请用 raw.githubusercontent.com 开头的链接。';

    const mount = () => document.querySelector('.phone') || document.body;
    function makeMask(inner, cls) { const m = document.createElement('div'); m.className = 'xa-mask'; m.style.zIndex = '880'; m.innerHTML = '<div class="xa-sheet tall ' + (cls || '') + '">' + inner + '</div>'; mount().appendChild(m); m.addEventListener('mousedown', (e) => { if (e.target === m && m._closable !== false) m.remove(); }); return m; }

    function newItem(data, pg) {
        const d = Object.assign({}, data || {}); return { t: 'w', id: 'w_cw' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), kind: 'custom', size: 'custom', data: d, page: pg == null ? (window.homePage || 0) : pg };
    }
    function insertItem(h, it) { let at = 0; h.items.forEach((x, i) => { if (x.t === 'w' && x.kind === 'us' && (x.page || 0) === it.page) at = i + 1; }); h.items.splice(at, 0, it); }
    function addCustom(data) {
        const h = getHome(), it = newItem(norm(data || DEF)); insertItem(h, it); saveHome(h); try { renderHome(); } catch (e) { } return it.id;
    }

    function edit(id) {
        const h0 = getHome(), it0 = findItem(h0, id); if (!it0) return;
        let d = norm(it0.data), tab = 'look', prevBg = 'wall';
        const m = makeMask('<div class="cw-head"><b>自定义组件</b><span class="cw-pb" id="cwPb"><button data-pb="wall" class="on">壁纸</button><button data-pb="light">浅</button><button data-pb="dark">深</button></span></div><div class="cw-prevwrap"><div id="cwPrev" class="cw-prevgrid"></div></div><div class="dd-tabs cw-tabs" id="cwTabs"></div><div id="cwBody"></div><div class="xa-btns"><button class="dan" id="cwDel">删除</button><button class="pri" id="cwDone">完成</button></div>', 'cw-sheet');
        const body = m.querySelector('#cwBody');
        const q = (s) => m.querySelector(s);
        let tmr = null;
        const sized = (h, x) => { const o = norm(x.data); if (o.h !== d.h || o.cols !== d.cols) x.chk = 1; };   // 宽 / 高改了：压到别的图标就自动挪开
        const persist = () => { clearTimeout(tmr); tmr = setTimeout(() => { const h = getHome(), x = findItem(h, id); if (!x) return; sized(h, x); x.data = Object.assign({}, d); saveHome(h); try { renderHome(); } catch (e) { } }, 200); };
        const flush = () => { clearTimeout(tmr); const h = getHome(), x = findItem(h, id); if (!x) return; sized(h, x); x.data = Object.assign({}, d); saveHome(h); try { renderHome(); } catch (e) { } };
        const paintPrev = () => {
            d = norm(d);
            q('#cwPrev').innerHTML = html({ id: 'cwprev', kind: 'custom', data: d });
            const pv = q('#cwPrev'); pv.className = 'cw-prevgrid bg-' + prevBg;
        };
        const whenOk = (c, key) => { if (!c.when) return true; return c.when(d); };
        const refreshWhen = () => {
            CTRL[tab].forEach((c, i) => { const el = body.querySelector('[data-when="' + i + '"]'); if (el) el.style.display = whenOk(c) ? '' : 'none'; });
            const ac = body.querySelector('[data-when="app"]'), tx = body.querySelector('[data-when="txt"]'); if (ac) ac.style.display = d.act === 'app' ? '' : 'none'; if (tx) tx.style.display = (d.act === 'url' || d.act === 'toast') ? '' : 'none';
        };
        const drawTabs = () => { q('#cwTabs').innerHTML = TABS.map(t => '<button data-tab="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</button>').join(''); };
        const drawBody = () => { body.innerHTML = CTRL[tab].map((c, i) => ctlHtml(c, d, i)).join(''); refreshWhen(); };
        const changed = () => { paintPrev(); refreshWhen(); persist(); };
        const set = (k, v) => { d[k] = v; };
        function applyImport(obj) { d = norm(Object.assign({}, d, obj)); drawBody(); paintPrev(); flush(); }
        drawTabs(); drawBody(); paintPrev();

        m.addEventListener('click', (e) => {
            const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; drawTabs(); drawBody(); return; }
            const pb = e.target.closest('[data-pb]'); if (pb) { prevBg = pb.dataset.pb; q('#cwPb').querySelectorAll('button').forEach(b => b.classList.toggle('on', b === pb)); paintPrev(); return; }
            const ch = e.target.closest('.cw-chips button'); if (ch) {
                const k = ch.parentNode.dataset.k, raw = ch.dataset.v; let v = raw; if (k === 'fw' || k === 'tsh') v = +raw;
                if (k === 'bgType' && v === 'glass' && d.blur < 4) d.blur = 14;
                if (k === 'bgType' && v === 'image' && d.bgA < 40) d.bgA = 100;
                if (k === 'shape' && v === 'blob' && !d.blob) d.blob = randBlob();
                set(k, v); ch.parentNode.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === ch));
                if (k === 'bgType' || k === 'shape') drawBody(); if (k === 'act') { drawBody(); } changed(); return;
            }
            const ins = e.target.closest('[data-ins]'); if (ins) { const ta = body.querySelector('textarea[data-k="text"]'); if (!ta) return; const s = ta.selectionStart == null ? ta.value.length : ta.selectionStart, e2 = ta.selectionEnd == null ? s : ta.selectionEnd; ta.value = ta.value.slice(0, s) + ins.dataset.ins + ta.value.slice(e2); ta.focus(); try { ta.selectionStart = ta.selectionEnd = s + ins.dataset.ins.length; } catch (er) { } set('text', ta.value); changed(); return; }
            const b = e.target.closest('[data-btn]'); if (!b) return; const act = b.dataset.btn;
            if (act === 'blob') { d.blob = randBlob(); changed(); }
            else if (act === 'img') homePickImage((data) => { d.img = data; drawBody(); changed(); }, 900);
            else if (act === 'imgx') { d.img = ''; drawBody(); changed(); }
            else if (act === 'cssfile') pickFile('.css,text/css,.txt', (txt) => { d.css = txt.slice(0, 20000); drawBody(); changed(); uiAlert('CSS 已导入到这个组件'); });
            else if (act === 'cssclr') { d.css = ''; drawBody(); changed(); }
            else if (act === 'tpl') openTemplates((p) => { applyImport(Object.assign({}, DEF, p.d, { name: p.name })); uiAlert('已套用「' + p.name + '」'); });
            else if (act === 'copy') copyText(exportJson(d)).then(ok => uiAlert(ok ? '组件代码已复制，可以发给朋友啦' : '复制失败，请用「导出文件」'));
            else if (act === 'export') download('组件-' + d.name + '.json', exportJson(d));
            else if (act === 'import') openImport({ widget: true, onWidget: (data) => { applyImport(data); uiAlert('已导入到这个组件'); }, onCss: (css) => { d.css = css; drawBody(); changed(); uiAlert('CSS 已放进这个组件'); } });
            else if (act === 'dup') { flush(); const h = getHome(), x = findItem(h, id); if (!x) return; const c = newItem(Object.assign({}, d, { name: d.name + ' 副本' }), x.page); h.items.splice(h.items.indexOf(x) + 1, 0, c); saveHome(h); try { renderHome(); } catch (er) { } uiAlert('已复制一份'); }
        });
        const onIn = (e) => {
            const el = e.target.closest('[data-k]'); if (!el || el.classList.contains('cw-chips')) return; const k = el.dataset.k, t = el.dataset.t; if (!t) return;
            if (t === 'n') { d[k] = parseFloat(el.value); const c = CTRL[tab].find(x => x.k === k && x.t === 'range'), em = el.parentNode.querySelector('em'); if (c && em) em.textContent = c.fmt(d[k]); }
            else if (t === 'url') { d.img = el.value.trim(); }
            else { d[k] = el.value; const em = el.parentNode && el.parentNode.querySelector && el.type === 'color' ? el.parentNode.querySelector('em') : null; if (em) em.textContent = el.value; }
            if (k === 'actv' || k === 'name') { persist(); return; }
            changed();
        };
        m.addEventListener('input', onIn); m.addEventListener('change', onIn);
        q('#cwDone').onclick = () => { flush(); m.remove(); };
        q('#cwDel').onclick = async () => { if (!(await uiConfirm('删除这个组件吗？'))) return; clearTimeout(tmr); const h = getHome(); h.items = h.items.filter(x => x.id !== id); saveHome(h); m.remove(); try { renderHome(); renderHomeEdit(); } catch (e) { } };
    }

    function exportJson(d) { return JSON.stringify({ xsj: 'widget', v: 1, name: d.name, data: norm(d) }, null, 1); }

    /* ---- 模板选择 ---- */
    function openTemplates(onPick) {
        const m = makeMask('<h3>选一个模板开始</h3><div class="cw-gal" id="cwGal"></div><div class="xa-btns"><button id="cwTx">关闭</button></div>', 'cw-sheet');
        const gal = m.querySelector('#cwGal');
        gal.innerHTML = PRESETS.map((p, i) => '<div class="cw-card" data-i="' + i + '"><div class="cw-cardprev bg-wall">' + html({ id: 'cwtpl' + i, kind: 'custom', data: Object.assign({}, DEF, p.d, { cols: 4, h: Math.min(p.d.h || 100, 128) }) }) + '</div><b>' + esc(p.name) + '</b></div>').join('');
        gal.addEventListener('click', (e) => { const c = e.target.closest('.cw-card'); if (!c) return; const p = PRESETS[+c.dataset.i]; m.remove(); onPick(p); });
        m.querySelector('#cwTx').onclick = () => m.remove();
    }

    /* ---- 添加组件（桌面「＋组件」 / 编辑主屏里的「＋ 自定义组件」） ---- */
    function openAdd() {
        const sys = Object.keys(HOME_WIDGETS).filter(k => k !== 'custom' && k !== 'stack');
        const m = makeMask('<h3>添加到桌面</h3><div class="cd-lab">自定义组件（形状 / 颜色 / 透明度 / 文字 / CSS 都能改）</div><div class="cw-gal" id="cwGal"></div>'
            + '<div class="cd-chip" style="margin-top:6px"><button id="cwImp">导入别人的组件 / 主题…</button></div>'
            + '<div class="cd-lab">系统组件</div><div class="xa-chips" id="cwSys">' + sys.map(k => '<button data-k="' + k + '">＋ ' + HOME_WIDGETS[k] + '</button>').join('') + '<button data-k="stack">＋ ' + HOME_WIDGETS.stack + '</button></div><div class="xa-btns"><button id="cwAx">关闭</button></div>', 'cw-sheet');
        const gal = m.querySelector('#cwGal');
        gal.innerHTML = '<div class="cw-card blank" data-i="-1"><div class="cw-cardprev"><span>＋</span></div><b>空白组件</b></div>' + PRESETS.map((p, i) => '<div class="cw-card" data-i="' + i + '"><div class="cw-cardprev bg-wall">' + html({ id: 'cwadd' + i, kind: 'custom', data: Object.assign({}, DEF, p.d, { cols: 4, h: Math.min(p.d.h || 100, 128) }) }) + '</div><b>' + esc(p.name) + '</b></div>').join('');
        gal.addEventListener('click', (e) => {
            const c = e.target.closest('.cw-card'); if (!c) return; const i = +c.dataset.i, p = PRESETS[i];
            const id = addCustom(i < 0 ? DEF : Object.assign({}, DEF, p.d, { name: p.name })); m.remove(); edit(id);
        });
        m.querySelector('#cwSys').addEventListener('click', (e) => {
            const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k, h = getHome(), pg = window.homePage || 0;
            const w = { t: 'w', id: 'w_' + k + Date.now().toString(36), kind: k, size: (k === 'clock' || k === 'photo' || k === 'cal') ? 'wide' : 'half', data: {}, page: pg }; insertItem(h, w); saveHome(h); try { renderHome(); renderHomeEdit(); } catch (er) { } m.remove(); uiAlert('已添加到第 ' + (pg + 1) + ' 页');
            if (k === 'stack' && window.PSTACK) setTimeout(() => window.PSTACK.edit(w.id), 200);
        });
        m.querySelector('#cwImp').onclick = () => { m.remove(); openImport({ widget: true, onWidget: (data) => { const id = addCustom(data); uiAlert('已添加到桌面'); setTimeout(() => edit(id), 100); }, onCss: (css) => { const id = addCustom(Object.assign({}, DEF, { css: css, text: '', bgType: 'color', bgA: 80 })); setTimeout(() => edit(id), 100); } }); };
        m.querySelector('#cwAx').onclick = () => m.remove();
    }

    /* ---- 导入：粘贴 / 文件 / 网址 ---- */
    // 识别内容：组件 JSON / 组件数组 / 主题包 JSON / 纯 CSS
    function sniff(text) {
        text = String(text || '').trim(); if (!text) return null;
        if (/^[\[{]/.test(text)) {
            try {
                const o = JSON.parse(text);
                if (Array.isArray(o)) return { type: 'widgets', list: o.map(x => (x && x.data) ? x.data : x).filter(x => x && typeof x === 'object') };
                if (o && o.xsj === 'widget' && o.data) return { type: 'widget', data: o.data, name: o.name };
                if (o && o.xsj === 'theme-pack') return { type: 'pack', pack: o };
                if (o && o.xsj === 'widgets' && Array.isArray(o.list)) return { type: 'widgets', list: o.list.map(x => x.data || x) };
                if (o && o.snap && typeof o.snap === 'object') return { type: 'mytheme', theme: o };
                if (o && (o.shape || o.bgType || o.text != null)) return { type: 'widget', data: o };
            } catch (e) { }
        }
        if (/[{}]/.test(text) || /^[\w\-\s]+:[^;]+;?/.test(text)) return { type: 'css', css: text };
        return null;
    }
    function openImport(opt) {
        opt = opt || {};
        const m = makeMask('<h3>导入</h3><p class="st-note" style="margin-top:-6px">可以导入：别人分享的<b>组件代码</b>、<b>主题包</b>（.json）、<b>CSS</b>（.css）。三种方式任选。</p>'
            + '<textarea class="cw-ta" id="cwImpTx" rows="6" spellcheck="false" placeholder="把代码粘贴到这里，然后点「导入」"></textarea>'
            + '<div class="cd-chip"><button id="cwImpGo" class="pri-b">导入这段代码</button><button id="cwImpFile">选择文件</button></div>'
            + '<div class="cd-lab">从网址导入</div><div class="cw-imgrow"><input type="text" id="cwImpUrl" placeholder="https://…/xxx.json 或 .css"><button id="cwImpUrlGo">下载</button></div>'
            + '<div class="xa-btns"><button id="cwImpX">关闭</button></div>', 'cw-sheet');
        const done = (text) => {
            const r = sniff(text); if (!r) { uiAlert('没看懂这段内容：需要是组件代码（JSON）、主题包或 CSS'); return; }
            if (r.type === 'widget' && opt.onWidget) { m.remove(); opt.onWidget(r.data); return; }
            if (r.type === 'widgets' && r.list.length) { m.remove(); if (opt.onWidget && r.list.length === 1) { opt.onWidget(r.list[0]); return; } r.list.forEach(x => addCustom(x)); uiAlert('已导入 ' + r.list.length + ' 个组件到桌面'); return; }
            if (r.type === 'css' && opt.onCss) { m.remove(); opt.onCss(r.css); return; }
            if (r.type === 'css') { m.remove(); addSnippet('导入的 CSS', r.css); uiAlert('已作为新的 CSS 片段启用'); return; }
            if (r.type === 'pack') { m.remove(); applyPack(r.pack); return; }
            if (r.type === 'mytheme') { uiAlert('这是「我的主题」导出的文件，请在 主题 → 我的主题 → 导入 里使用'); return; }
            uiAlert('这里不能导入这种内容');
        };
        m.querySelector('#cwImpGo').onclick = () => done(m.querySelector('#cwImpTx').value);
        m.querySelector('#cwImpFile').onclick = () => pickFile('.json,.css,.txt,application/json,text/css,text/plain', (txt) => done(txt));
        m.querySelector('#cwImpUrlGo').onclick = async () => { const u = m.querySelector('#cwImpUrl').value.trim(); try { done(await fetchText(u)); } catch (e) { uiAlert(/跨域|Failed to fetch|NetworkError|Load failed/i.test(e.message) ? FETCH_HINT : e.message, 5200); } };
        m.querySelector('#cwImpX').onclick = () => m.remove();
    }

    /* =====================================================================
     *  主题工坊：CSS 片段 / 变量 / 主题包
     * ===================================================================== */
    const SNIP = 'cssSnippets', VARS = 'cssVars';
    const snippets = () => { const a = jget(SNIP, []); return Array.isArray(a) ? a : []; };
    const saveSnippets = (a) => { const ok = jset(SNIP, a); applyExtras(); return ok; };
    const getVars = () => { const o = jget(VARS, {}); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; };
    const sid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
    function addSnippet(name, css, on) { const a = snippets(); a.push({ id: sid(), name: String(name || '片段').slice(0, 24), css: String(css || ''), on: on !== false }); saveSnippets(a); }
    const varOk = (k) => /^--[\w-]{1,40}$/.test(k);
    const varVal = (v) => String(v == null ? '' : v).replace(/[;{}<>!]/g, '').slice(0, 200).trim();
    function applyExtras() {
        try {
            const off = store.getItem('customCssOff') === '1' || /[?&]nocss=1/.test(location.search);
            let st = $('cwSnipStyle'); if (!st) { st = document.createElement('style'); st.id = 'cwSnipStyle'; } document.head.appendChild(st);
            const vs = getVars(), vcss = Object.keys(vs).filter(k => varOk(k) && varVal(vs[k])).map(k => k + ':' + varVal(vs[k]) + ' !important').join(';');
            const A = snippets();
            st.textContent = off ? '' : (vcss ? ':root{' + vcss + '}\n' : '') + A.filter(s => s.on && s.type !== 'link').map(s => cssSafe(s.css)).join('\n');
            document.querySelectorAll('link[data-cwlink]').forEach(l => l.remove());
            if (!off) A.filter(s => s.on && s.type === 'link' && /^https:\/\//i.test(s.url || '')).forEach(s => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = s.url; l.setAttribute('data-cwlink', s.id); document.head.appendChild(l); });
        } catch (e) { }
    }
    const _apply = window.applyCustomCss;
    window.applyCustomCss = function () { try { if (_apply) _apply.apply(this, arguments); } catch (e) { } applyExtras(); };

    // 主题包
    function currentPack(withWidgets) {
        const ui = (() => { try { return JSON.parse(store.getItem('uiSettings') || '{}'); } catch (e) { return {}; } })();
        const keep = {}; ['myBubble', 'aiBubble', 'chatBg', 'bubbleRadius', 'fontSize', 'avatarSize', 'avatarShape', 'iconRadius', 'lockColor', 'lockFont', 'lockTimeSize', 'wallpaper', 'wallpaperData'].forEach(k => { if (ui[k] != null) keep[k] = ui[k]; });
        const pack = { xsj: 'theme-pack', v: 1, name: '我的主题包', css: store.getItem('customCss') || '', snippets: snippets(), vars: getVars(), themeMode: store.getItem('themeMode') || '', themeColor: store.getItem('themeColor') || '', ui: keep };
        if (withWidgets) pack.widgets = getHome().items.filter(x => x.t === 'w' && x.kind === 'custom').map(x => ({ page: x.page || 0, data: norm(x.data) }));
        return pack;
    }
    async function applyPack(p) {
        const parts = []; if (p.css) parts.push('全局 CSS'); if (p.snippets && p.snippets.length) parts.push(p.snippets.length + ' 个 CSS 片段'); if (p.vars && Object.keys(p.vars).length) parts.push('变量覆盖'); if (p.themeMode || p.themeColor) parts.push('主题色'); if (p.ui && Object.keys(p.ui).length) parts.push('气泡 / 锁屏 / 壁纸设置'); if (p.widgets && p.widgets.length) parts.push(p.widgets.length + ' 个桌面组件');
        if (!parts.length) { uiAlert('这个主题包是空的'); return; }
        if (!(await uiConfirm('导入主题包「' + String(p.name || '未命名').slice(0, 20) + '」？\n包含：' + parts.join('、') + '。\n会覆盖现有的同类设置（导入前建议先到「我的主题」存一份当前装扮）。'))) return;
        try {
            if (typeof p.css === 'string' && p.css) { store.setItem('customCss', p.css.slice(0, 600000)); store.removeItem('customCssOff'); }
            if (Array.isArray(p.snippets)) { const old = snippets(); p.snippets.slice(0, 60).forEach(s => { if (s && (s.css || s.url)) old.push({ id: sid(), name: String(s.name || '片段').slice(0, 24), css: String(s.css || '').slice(0, 300000), type: s.type === 'link' ? 'link' : undefined, url: s.type === 'link' ? String(s.url || '') : undefined, on: s.on !== false }); }); jset(SNIP, old); }
            if (p.vars && typeof p.vars === 'object') { const v = Object.assign({}, getVars()); Object.keys(p.vars).forEach(k => { if (varOk(k) && varVal(p.vars[k])) v[k] = varVal(p.vars[k]); }); jset(VARS, v); }
            if (p.themeMode && typeof applyMode === 'function') { store.setItem('themeMode', String(p.themeMode)); try { applyMode(p.themeMode); } catch (e) { } }
            if (p.themeColor && typeof setAccent === 'function') { store.setItem('themeColor', String(p.themeColor)); try { setAccent(p.themeColor); } catch (e) { } }
            if (p.ui && typeof p.ui === 'object') { const u = getUI(); Object.keys(p.ui).forEach(k => { u[k] = p.ui[k]; }); saveUI(u); try { applyUI(); } catch (e) { } }
            if (Array.isArray(p.widgets)) { const h = getHome(); p.widgets.slice(0, 20).forEach(w => { const it = newItem(norm(w.data || w), Math.min(Math.max(0, +w.page || 0), h.pages - 1)); insertItem(h, it); }); saveHome(h); }
        } catch (e) { uiAlert('导入时出错：' + e.message); }
        try { applyCustomCss(); renderUIControls(); renderHome(); } catch (e) { }
        uiAlert('主题包已导入 ✓');
    }

    const VAR_LIST = [['--theme-color', '主题色', 'color'], ['--bg-color', '页面底色', 'color'], ['--card-bg', '卡片底色', 'color'], ['--border-color', '边框颜色', 'color'], ['--text-main', '主要文字', 'color'], ['--text-sub', '次要文字', 'color'], ['--my-bubble', '我的气泡', 'color'], ['--my-bubble-text', '我的气泡文字', 'color'], ['--ai-bubble', '对方气泡', 'color'], ['--ai-bubble-text', '对方气泡文字', 'color'], ['--icon-radius', '图标圆角', 'px:0:40'], ['--bubble-radius', '气泡圆角', 'px:0:30'], ['--avatar-size', '头像大小', 'px:28:72'], ['--chat-font', '聊天字号', 'px:12:22']];
    const CHEAT = [
        ['锁屏时间变大', '.lock-time{font-size:96px;font-weight:200;letter-spacing:2px}'],
        ['桌面图标全部变圆', '#desktop .app-icon .icon-bg,#desktop .dock-icon .icon-bg{border-radius:50%!important}'],
        ['图标名字加粗放大', '#desktop .app-icon span{font-size:12px;font-weight:600}'],
        ['Dock 完全透明', '#desktop .dock{background:transparent!important;border-color:transparent!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}'],
        ['情侣卡片换成渐变', '#desktop .hw-us{background:linear-gradient(135deg,#ffd6e0,#e3d4ff)!important;border-radius:28px!important}'],
        ['我的聊天气泡渐变', '.message.user-message .bubble{background:linear-gradient(135deg,#ff9aae,#ffc3a0)!important;color:#fff!important}'],
        ['顶部栏毛玻璃', '.app-header{background:rgba(255,255,255,.55)!important;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}'],
        ['图标轻轻漂浮', '@keyframes cwFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}\n#desktop .app-icon .icon-bg{animation:cwFloat 4s ease-in-out infinite}'],
        ['隐藏电量数字', '.sb-pct{display:none}']
    ];

    function openWorkshop(startTab) {
        let tab = startTab || 'snip', editing = null;
        const m = makeMask('<h3>🎨 主题工坊</h3><div class="dd-tabs cw-tabs" id="cwwTabs"></div><div id="cwwBody"></div><div class="xa-btns"><button id="cwwX" class="pri">完成</button></div>', 'cw-sheet');
        const body = m.querySelector('#cwwBody');
        const tabs = [['snip', 'CSS 片段'], ['vars', '变量'], ['pack', '导入 / 导出'], ['cheat', '速查表']];
        const drawTabs = () => { m.querySelector('#cwwTabs').innerHTML = tabs.map(t => '<button data-t="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</button>').join(''); };
        function drawSnip() {
            if (editing) {
                const s = snippets().find(x => x.id === editing) || { name: '', css: '' };
                body.innerHTML = '<label class="cw-r col"><span>名字</span><input type="text" id="cwsName" maxlength="24" value="' + attr(s.name) + '"></label>' + (s.type === 'link' ? '<label class="cw-r col"><span>CSS 网址（https）</span><input type="text" id="cwsUrl" value="' + attr(s.url || '') + '"></label>' : '<textarea class="cw-ta cw-code" id="cwsCss" rows="13" spellcheck="false" placeholder="写 CSS，保存后立刻生效">' + esc(s.css) + '</textarea>') + '<div class="cd-chip"><button id="cwsSave" class="pri-b">保存</button><button id="cwsBack">返回</button></div>';
                const sv = () => { const a = snippets(), x = a.find(q => q.id === editing); if (!x) return; x.name = body.querySelector('#cwsName').value.trim() || '片段'; const ta = body.querySelector('#cwsCss'), ur = body.querySelector('#cwsUrl'); if (ta) x.css = ta.value; if (ur) x.url = ur.value.trim(); saveSnippets(a); };
                body.querySelector('#cwsSave').onclick = () => { sv(); editing = null; drawSnip(); };
                body.querySelector('#cwsBack').onclick = () => { editing = null; drawSnip(); };
                const ta = body.querySelector('#cwsCss'); if (ta) { let t; ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(sv, 400); }); }
                return;
            }
            const A = snippets();
            body.innerHTML = '<p class="st-note">把美化拆成一个个小片段，想开就开、想关就关，互不影响。后面的片段会盖过前面的；它们都在「⑤ 自定义 CSS」之后生效。</p>'
                + '<div id="cwsList">' + (A.length ? A.map(s => '<div class="cw-snip" data-id="' + s.id + '"><label class="sw"><input type="checkbox" data-on' + (s.on ? ' checked' : '') + '></label><div class="nm"><b>' + esc(s.name) + '</b><small>' + (s.type === 'link' ? '在线引用 · ' + esc((s.url || '').slice(0, 36)) : (s.css || '').length + ' 字符') + '</small></div><button data-ed>编辑</button><button data-up>↑</button><button data-del>删</button></div>').join('') : '<p class="dd-empty" style="text-align:center">还没有片段。点下面新建，或者从「速查表」里挑现成的。</p>') + '</div>'
                + '<div class="cd-chip"><button id="cwsNew" class="pri-b">＋ 新建片段</button><button id="cwsFile">导入 .css 文件</button><button id="cwsUrl">从网址导入</button></div>';
            const list = body.querySelector('#cwsList');
            list.onclick = (e) => {
                const row = e.target.closest('.cw-snip'); if (!row) return; const a = snippets(), i = a.findIndex(x => x.id === row.dataset.id); if (i < 0) return;
                if (e.target.closest('[data-ed]')) { editing = a[i].id; drawSnip(); }
                else if (e.target.closest('[data-del]')) { uiConfirm('删除片段「' + a[i].name + '」？').then(ok => { if (!ok) return; const b = snippets().filter(x => x.id !== row.dataset.id); saveSnippets(b); drawSnip(); }); }
                else if (e.target.closest('[data-up]') && i > 0) { a.splice(i - 1, 0, a.splice(i, 1)[0]); saveSnippets(a); drawSnip(); }
            };
            list.onchange = (e) => { const row = e.target.closest('.cw-snip'); if (!row || !e.target.matches('[data-on]')) return; const a = snippets(), x = a.find(q => q.id === row.dataset.id); if (x) { x.on = e.target.checked; saveSnippets(a); } };
            body.querySelector('#cwsNew').onclick = () => { addSnippet('新片段', '/* 在这里写 CSS */\n'); const a = snippets(); editing = a[a.length - 1].id; drawSnip(); };
            body.querySelector('#cwsFile').onclick = () => pickFile('.css,text/css,.txt', (txt, f) => { addSnippet((f && f.name || '导入').replace(/\.\w+$/, ''), txt.slice(0, 300000)); drawSnip(); uiAlert('已导入并启用'); });
            body.querySelector('#cwsUrl').onclick = async () => {
                const u = await uiPrompt('CSS 文件的网址（https://…）：', '', { placeholder: 'https://…/theme.css' }); if (!u || !u.trim()) return; const url = u.trim();
                if (!/^https:\/\//i.test(url)) { uiAlert('请用 https:// 开头的网址'); return; }
                try { const t = await fetchText(url); addSnippet(url.split('/').pop().replace(/\.\w+(\?.*)?$/, '') || '网址导入', t.slice(0, 300000)); drawSnip(); uiAlert('已下载并保存到本机，之后离线也能用'); }
                catch (er) { if (/跨域|Failed to fetch|NetworkError|Load failed/i.test(er.message) && await uiConfirm('这个网站不允许直接下载（跨域限制）。\n改成「在线引用」吗？每次打开小手机时由浏览器从该网址加载样式（需要联网，对方改了样式你这边也会跟着变）。')) { const a = snippets(); a.push({ id: sid(), name: url.split('/').pop().slice(0, 24) || '在线样式', type: 'link', url: url, css: '', on: true }); saveSnippets(a); drawSnip(); } else if (!/跨域|Failed to fetch|NetworkError|Load failed/i.test(er.message)) uiAlert(er.message, 4200); }
            };
        }
        function drawVars() {
            const vs = getVars(); const cur = (k) => { try { return getComputedStyle(document.documentElement).getPropertyValue(k).trim(); } catch (e) { return ''; } };
            const toHex = (c) => { c = String(c || '').trim(); if (/^#[0-9a-f]{6}$/i.test(c)) return c; if (/^#[0-9a-f]{3}$/i.test(c)) return '#' + c.slice(1).split('').map(x => x + x).join(''); const r = /rgba?\((\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(c); return r ? '#' + [r[1], r[2], r[3]].map(x => (+x).toString(16).padStart(2, '0')).join('') : '#888888'; };
            body.innerHTML = '<p class="st-note">直接改界面用到的「颜色 / 圆角 / 字号」变量，整个小手机一起变。改过的会显示「已改」，点 ↺ 恢复。</p>'
                + VAR_LIST.map(v => { const set = Object.prototype.hasOwnProperty.call(vs, v[0]); const val = set ? vs[v[0]] : cur(v[0]); let ctl; if (v[2] === 'color') ctl = '<input type="color" data-var="' + v[0] + '" value="' + toHex(val) + '">'; else { const p = v[2].split(':'); ctl = '<input type="range" data-var="' + v[0] + '" min="' + p[1] + '" max="' + p[2] + '" value="' + (parseFloat(val) || p[1]) + '"><em>' + (parseFloat(val) || p[1]) + 'px</em>'; } return '<div class="cw-var" data-k="' + v[0] + '"><span>' + v[1] + '<small>' + v[0] + '</small></span>' + ctl + '<i class="' + (set ? 'on' : '') + '">' + (set ? '已改' : '') + '</i><button data-rs title="恢复">↺</button></div>'; }).join('')
                + '<div class="cd-lab">自己加变量（高级）</div><div class="cw-imgrow"><input type="text" id="cwvK" placeholder="--变量名"><input type="text" id="cwvV" placeholder="值，如 #fff 或 12px"><button id="cwvAdd">加入</button></div>'
                + Object.keys(vs).filter(k => !VAR_LIST.some(v => v[0] === k)).map(k => '<div class="cw-var" data-k="' + attr(k) + '"><span>' + esc(k) + '</span><code>' + esc(vs[k]) + '</code><i class="on">已改</i><button data-rs title="删除">↺</button></div>').join('')
                + '<div class="cd-chip"><button id="cwvClr">全部恢复默认</button></div>';
            body.oninput = (e) => { const el = e.target.closest('[data-var]'); if (!el) return; const k = el.dataset.var, v = el.type === 'range' ? el.value + 'px' : el.value; const o = getVars(); o[k] = v; jset(VARS, o); applyExtras(); const row = el.closest('.cw-var'); const em = row.querySelector('em'); if (em) em.textContent = v; const t = row.querySelector('i'); t.className = 'on'; t.textContent = '已改'; };
            body.onclick = (e) => {
                const rs = e.target.closest('[data-rs]'); if (rs) { const k = rs.closest('.cw-var').dataset.k, o = getVars(); delete o[k]; jset(VARS, o); applyExtras(); drawVars(); return; }
                if (e.target.id === 'cwvAdd') { const k = body.querySelector('#cwvK').value.trim(); const v = body.querySelector('#cwvV').value.trim(); if (!varOk(k)) { uiAlert('变量名要以 -- 开头，例如 --my-color'); return; } if (!varVal(v)) { uiAlert('请填写值'); return; } const o = getVars(); o[k] = varVal(v); jset(VARS, o); applyExtras(); drawVars(); return; }
                if (e.target.id === 'cwvClr') { uiConfirm('把所有变量恢复默认？').then(ok => { if (!ok) return; store.removeItem(VARS); applyExtras(); drawVars(); }); }
            };
        }
        function drawPack() {
            body.innerHTML = '<p class="st-note">「主题包」是一个 .json 文件：里面可以有全局 CSS、CSS 片段、变量、主题色、气泡 / 锁屏 / 壁纸设置，还能带上你的自定义桌面组件。发给朋友，对方导入就是同一套装扮。</p>'
                + '<div class="cd-lab">导出我现在的装扮</div><div class="cd-chip"><label class="cw-chk"><input type="checkbox" id="cwpW" checked> 带上自定义桌面组件</label></div><div class="cd-chip"><button id="cwpCopy">复制主题包代码</button><button id="cwpFile">导出为文件</button></div>'
                + '<div class="cd-lab">导入</div><div class="cd-chip"><button id="cwpImp" class="pri-b">粘贴 / 文件 / 网址导入…</button></div>'
                + '<p class="st-note">想把整套装扮（含壁纸、桌面布局）存成「可一键切换」的多套，用 主题 页面里的「我的主题」。</p>';
            const get = () => JSON.stringify(currentPack(body.querySelector('#cwpW').checked), null, 1);
            body.querySelector('#cwpCopy').onclick = () => copyText(get()).then(ok => uiAlert(ok ? '主题包代码已复制' : '复制失败，请用「导出为文件」'));
            body.querySelector('#cwpFile').onclick = () => download('主题包-' + new Date().toISOString().slice(0, 10) + '.json', get());
            body.querySelector('#cwpImp').onclick = () => openImport({ widget: false });
        }
        function drawCheat() {
            body.innerHTML = '<p class="st-note">点「加入片段」就会新建一个已启用的 CSS 片段，之后可以在「CSS 片段」里改。看不懂也没关系，试一个看效果，不喜欢关掉就行。</p>' + CHEAT.map((c, i) => '<div class="cw-ch"><div><b>' + c[0] + '</b><pre>' + esc(c[1]) + '</pre></div><button data-i="' + i + '">加入片段</button></div>').join('')
                + '<p class="st-note"><b>常用部件：</b><code>.lock-time</code> 锁屏时间　<code>.lock-date</code> 锁屏日期　<code>#desktop .app-icon .icon-bg</code> 桌面图标　<code>#desktop .dock</code> Dock　<code>#desktop .hw-us</code> 情侣卡片　<code>.status-bar</code> 状态栏　<code>.app-header</code> 页面顶栏　<code>.bubble</code> 聊天气泡　<code>.message.user-message</code> 我发的消息。<br>写坏了界面乱掉：网址后面加 <code>?nocss=1</code> 打开就能暂时关掉所有自定义 CSS。<br>自定义字体：在「设置 → 字体」里导入。</p>';
            body.onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; const c = CHEAT[+b.dataset.i]; addSnippet(c[0], c[1]); uiAlert('已加入并启用：' + c[0]); };
        }
        const draw = () => { drawTabs(); body.onclick = body.oninput = null; if (tab === 'snip') drawSnip(); else if (tab === 'vars') drawVars(); else if (tab === 'pack') drawPack(); else drawCheat(); };
        m.addEventListener('click', (e) => { const t = e.target.closest('#cwwTabs [data-t]'); if (t) { tab = t.dataset.t; editing = null; draw(); } });
        m.querySelector('#cwwX').onclick = () => m.remove();
        draw();
    }

    // 在主题页的「⑤ 自定义 CSS」下面放入口，顺便把乱掉的小标题序号理顺
    function hookThemePage() {
        const clr = $('uiCssClearBtn'); if (clr && !$('cwOpenWs')) {
            const b = document.createElement('button'); b.id = 'cwOpenWs'; b.className = 'btn-secondary'; b.textContent = '🎨 主题工坊：CSS 片段 · 变量 · 导入 / 导出主题包';
            clr.insertAdjacentElement('afterend', b); b.addEventListener('click', () => openWorkshop());
            const b2 = document.createElement('button'); b2.id = 'cwOpenAdd'; b2.className = 'btn-secondary'; b2.textContent = '＋ 添加自定义桌面组件';
            b.insertAdjacentElement('afterend', b2); b2.addEventListener('click', () => { if (typeof goHome === 'function') goHome(); setTimeout(() => openAdd(), 120); });
        }
    }

    window.CW = { html, click, edit, openAdd, openImport, openWorkshop, norm, scopeCss, addCustom, PRESETS };
    hookThemePage(); applyExtras();
    try { if (window.renderHome) window.renderHome(); } catch (e) { }
})();
