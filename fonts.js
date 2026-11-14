/* fonts.js —— 小手机字体：内置简约 / Q版 / 日系 / 韩系 / 手写字体（在线加载），也能导入自己的字体文件或链接 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const G = (fam) => 'https://fonts.googleapis.com/css2?family=' + fam.replace(/ /g, '+') + '&display=swap';
    // [id, 显示名, family, css 地址, 备注]
    const GROUPS = [
        // 手机系统自带的字体：不用联网，点了马上生效（iPhone / iPad / Mac 上有；安卓或电脑上没有的会自动用默认字体）
        ['系统自带（不用联网）', [
            ['sys-kai', '楷体', 'Kaiti SC", "STKaiti", "KaiTi', '', '系统楷体'],
            ['sys-song', '宋体', 'Songti SC", "STSong", "SimSun', '', '系统宋体'],
            ['sys-yuan', '圆体', 'Yuanti SC", "Hiragino Maru Gothic ProN', '', '系统圆体'],
            ['sys-xing', '行楷', 'Xingkai SC", "STXingkai', '', '系统行楷'],
            ['sys-wawa', '娃娃体', 'Wawati SC', '', '系统娃娃体'],
            ['sys-hanna', '手札体', 'Hannotate SC', '', '系统手札体'],
            ['sys-yuppy', '雅痞', 'Yuppy SC', '', '系统雅痞'],
            ['sys-libian', '隶变', 'Libian SC', '', '系统隶变'],
            ['sys-weibei', '魏碑', 'Weibei SC', '', '系统魏碑']]],
        ['简约', [
            ['noto-sans', '思源黑体', 'Noto Sans SC', G('Noto Sans SC'), '干净百搭'],
            ['noto-serif', '思源宋体', 'Noto Serif SC', G('Noto Serif SC'), '文艺书卷气'],
            ['lxgw', '霞鹜文楷', 'LXGW WenKai', 'https://cdn.jsdelivr.net/npm/lxgw-wenkai-webfont@1.7.0/style.css', '温柔楷体'],
            ['zen-maru', 'Zen 圆体', 'Zen Maru Gothic', G('Zen Maru Gothic'), '日系简约圆体'],
            ['mplus-r', 'M+ 圆体', 'M PLUS Rounded 1c', G('M PLUS Rounded 1c'), '圆润清爽'],
            ['kosugi', 'Kosugi 圆体', 'Kosugi Maru', G('Kosugi Maru'), '软软的圆角']]],
        ['Q版 / 可爱', [
            ['zcool-kl', '站酷快乐体', 'ZCOOL KuaiLe', G('ZCOOL KuaiLe'), '圆滚滚Q版'],
            ['zcool-qk', '站酷庆科黄油体', 'ZCOOL QingKe HuangYou', G('ZCOOL QingKe HuangYou'), '胖胖粗圆'],
            ['zcool-xw', '站酷小薇', 'ZCOOL XiaoWei', G('ZCOOL XiaoWei'), '秀气小体'],
            ['mochiy', 'Mochiy 糯糯体', 'Mochiy Pop One', G('Mochiy Pop One'), '日系软糯'],
            ['hachi', 'Hachi 手写圆', 'Hachi Maru Pop', G('Hachi Maru Pop'), '日系手写圆']]],
        ['日系', [
            ['yomogi', 'Yomogi 手帐体', 'Yomogi', G('Yomogi'), '手帐感'],
            ['klee', 'Klee 文具体', 'Klee One', G('Klee One'), '像钢笔写的'],
            ['kiwi', 'Kiwi 圆体', 'Kiwi Maru', G('Kiwi Maru'), '圆润有书卷味'],
            ['potta', 'Potta 糖果体', 'Potta One', G('Potta One'), '粗粗的糖果'],
            ['yusei', 'Yusei 马克笔', 'Yusei Magic', G('Yusei Magic'), '马克笔手写'],
            ['rocknroll', 'RocknRoll', 'RocknRoll One', G('RocknRoll One'), '活泼有力'],
            ['kurenaido', 'Zen 紅藍', 'Zen Kurenaido', G('Zen Kurenaido'), '蜡笔手写'],
            ['dotgothic', 'DotGothic 像素', 'DotGothic16', G('DotGothic16'), '复古像素']]],
        ['韩系', [
            ['jua', 'Jua', 'Jua', G('Jua'), '圆润粗体'],
            ['gaegu', 'Gaegu', 'Gaegu', G('Gaegu'), '手写小可爱'],
            ['cutefont', 'Cute Font', 'Cute Font', G('Cute Font'), '软萌'],
            ['himelody', 'Hi Melody', 'Hi Melody', G('Hi Melody'), '少女手写'],
            ['singleday', 'Single Day', 'Single Day', G('Single Day'), '随性手写'],
            ['gamja', 'Gamja Flower', 'Gamja Flower', G('Gamja Flower'), '土豆花'],
            ['poorstory', 'Poor Story', 'Poor Story', G('Poor Story'), '日记体'],
            ['yeonsung', 'Yeon Sung', 'Yeon Sung', G('Yeon Sung'), '连笔手写']]],
        ['手写 / 毛笔', [
            ['mashan', '马善政楷书', 'Ma Shan Zheng', G('Ma Shan Zheng'), '毛笔楷书'],
            ['longcang', '龙藏体', 'Long Cang', G('Long Cang'), '潇洒行书'],
            ['zhimang', '志莽行书', 'Zhi Mang Xing', G('Zhi Mang Xing'), '行书'],
            ['liujian', '流江毛草', 'Liu Jian Mao Cao', G('Liu Jian Mao Cao'), '草书']]],
        ['繁体 / 台湾', [
            ['iansui', '芫荽', 'Iansui', G('Iansui'), '台湾手写感'],
            ['lxgw-tc', '霞鹜文楷 TC', 'LXGW WenKai TC', G('LXGW WenKai TC'), '繁体楷体']]]
    ];
    const ALL = []; GROUPS.forEach(g => g[1].forEach(f => ALL.push({ id: f[0], name: f[1], family: f[2], css: f[3], note: f[4] })));
    const SYS = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
    const jget = (k, d) => { try { const v = JSON.parse(store.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
    const cfg = () => Object.assign({ id: 'sys', scope: 'all' }, jget('appFont', {}));
    const customs = () => { const a = jget('customFonts', []); return Array.isArray(a) ? a : []; };
    const saveCustoms = (a) => { try { store.setItem('customFonts', JSON.stringify(a)); } catch (e) { } };

    // ---- 自己导入的字体文件放在单独的 IndexedDB 里（体积大）----
    let fdb = null;
    function openDB() { return fdb ? Promise.resolve(fdb) : new Promise((res, rej) => { const r = indexedDB.open('xsj-fonts', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => { fdb = r.result; res(fdb); }; r.onerror = () => rej(r.error); }); }
    const dbPut = (k, v) => openDB().then(db => new Promise((res, rej) => { const t = db.transaction('f', 'readwrite'); t.objectStore('f').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }));
    const dbGet = (k) => openDB().then(db => new Promise((res, rej) => { const q = db.transaction('f').objectStore('f').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }));
    const dbDel = (k) => openDB().then(db => new Promise((res) => { const t = db.transaction('f', 'readwrite'); t.objectStore('f').delete(k); t.oncomplete = res; t.onerror = res; }));

    const loaded = {};
    function linkCss(url, ms) {
        return new Promise((res) => {
            if (loaded[url]) { res(true); return; }
            const ex = Array.prototype.find.call(document.querySelectorAll('link[data-xfont]'), (x) => x.getAttribute('href') === url); if (ex) { loaded[url] = 1; res(true); return; }
            const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; l.setAttribute('data-xfont', '1');
            l.onload = () => { loaded[url] = 1; res(true); }; l.onerror = () => { l.remove(); res(false); };
            document.head.appendChild(l); setTimeout(() => { if (!loaded[url]) { try { l.remove(); } catch (e) { } } res(!!loaded[url]); }, ms || 9000);
        });
    }
    // 字体样式表的候选来源：Google Fonts 在国内经常打不开，所以同时准备 jsDelivr / unpkg 上的 fontsource 镜像（同一个字体名，内容一样），一个不行换下一个
    const SLUG = { 'LXGW WenKai TC': 'lxgw-wen-kai-tc' };
    function sources(f) {
        if (!f.css) return [];
        const out = [], m = /fonts\.googleapis\.com\/css2?\?family=([^&:]+)/.exec(f.css);
        if (m) {
            const fam = decodeURIComponent(m[1]).replace(/\+/g, ' '), slug = SLUG[fam] || fam.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
            ['cdn.jsdelivr.net', 'fastly.jsdelivr.net', 'gcore.jsdelivr.net'].forEach((h) => out.push('https://' + h + '/npm/@fontsource/' + slug + '/index.css'));
            out.push('https://unpkg.com/@fontsource/' + slug + '/index.css');
            out.push(f.css); out.push(f.css.replace('fonts.googleapis.com', 'fonts.loli.net'));
        } else {
            out.push(f.css);
            const j = /^https:\/\/cdn\.jsdelivr\.net(\/.*)$/.exec(f.css); if (j) { out.push('https://fastly.jsdelivr.net' + j[1]); out.push('https://gcore.jsdelivr.net' + j[1]); }
        }
        let first = null; try { first = localStorage.getItem('xsj_fontsrc'); } catch (e) { }   // 上次哪个域名能用，就先试哪个
        if (first) out.sort((a, b) => (a.indexOf(first) >= 0 ? 0 : 1) - (b.indexOf(first) >= 0 ? 0 : 1));
        return out;
    }
    function rememberSrc(url) { try { const h = /^https:\/\/([^/]+)/.exec(url); if (h) localStorage.setItem('xsj_fontsrc', h[1]); } catch (e) { } }
    async function loadFont(f) {
        // f: {family, css?, type?, id?, url?}
        try {
            if (f.type === 'file') {
                if (f.__face) return true;
                const rec = await dbGet(f.id); if (!rec) return false;
                const face = new FontFace(f.family, rec.buf); await face.load(); document.fonts.add(face); f.__face = 1; return true;
            }
            if (f.type === 'font') { const face = new FontFace(f.family, 'url(' + f.url + ')'); await face.load(); document.fonts.add(face); return true; }
            if (f.css) {
                const t0 = Date.now(), list = sources(f); if (f.__okcss) list.unshift(f.__okcss);
                for (const url of list) {
                    if (Date.now() - t0 > 36000) break;
                    if (!(await linkCss(url, 7000))) continue;
                    let got = [];
                    try { got = await Promise.race([document.fonts.load('16px "' + f.family + '"', 'Aa你好あ한'), new Promise(r => setTimeout(() => r(null), 8000))]); } catch (e) { got = null; }
                    if (got && got.length) { f.__okcss = url; rememberSrc(url); return true; }   // 字体文件真的下载到了才算成功（只拿到样式表、字体文件被墙的不算）
                    document.querySelectorAll('link[data-xfont]').forEach((l) => { if (l.getAttribute('href') === url) { delete loaded[url]; l.remove(); } });
                }
                return false;
            }
            return true;
        } catch (e) { return false; }
    }
    const findFont = (id) => ALL.find(f => f.id === id) || customs().find(f => f.id === id) || null;
    async function apply() {
        const c = cfg(), root = document.documentElement;
        root.classList.remove('font-all', 'font-chat');
        if (!c.id || c.id === 'sys') { document.querySelectorAll('link[data-xfont]').forEach((l) => { delete loaded[l.getAttribute('href')]; l.remove(); }); try { localStorage.removeItem('xsj_fontpend'); } catch (e) { } root.style.removeProperty('--app-font'); try { localStorage.removeItem('xsj_font'); } catch (e) { } return true; }
        const f = findFont(c.id); if (!f) return false;
        // 先把别的字体的样式表卸掉，省内存（一次挂太多中文字体，手机浏览器会撑爆变黑屏）
        document.querySelectorAll('link[data-xfont]').forEach((l) => { if (!f.css || l.getAttribute('href') !== f.css) { delete loaded[l.getAttribute('href')]; l.remove(); } });
        try { if (!localStorage.getItem('xsj_fontpend')) localStorage.setItem('xsj_fontpend', '1'); } catch (e) { }
        root.style.setProperty('--app-font', '"' + f.family + '", ' + SYS);
        root.classList.add(c.scope === 'chat' ? 'font-chat' : 'font-all');
        try { localStorage.setItem('xsj_font', JSON.stringify({ family: f.family, css: f.css || '', scope: c.scope, sys: SYS })); } catch (e) { }
        const okf = await loadFont(f); if (okf && f.__okcss) { try { localStorage.setItem('xsj_font', JSON.stringify({ family: f.family, css: f.__okcss, scope: c.scope, sys: SYS })); } catch (e) { } } setTimeout(() => { try { localStorage.removeItem('xsj_fontpend'); } catch (e) { } }, 3000); return okf;
    }
    // v140：名片小组件也能选字体：开放「找字体 / 加载字体 / 分组列表 / 导入字体文件」给 hart.js 用
    async function importFile(file, nm) {
        if (!file) return null;
        if (file.size > 30 * 1024 * 1024) { uiAlert('这个字体文件太大了（超过 30MB），换个小一点的或先裁剪'); return null; }
        if (nm == null) nm = await uiPrompt('给这个字体起个名字', file.name.replace(/\.[^.]+$/, '').slice(0, 20));
        if (!nm) return null;
        try {
            const buf = await file.arrayBuffer(), id = 'cf' + Date.now().toString(36), family = 'XSJ-' + id;
            const face = new FontFace(family, buf.slice(0)); await face.load(); document.fonts.add(face);
            await dbPut(id, { buf: buf, name: nm });
            const f = { id: id, name: String(nm).trim().slice(0, 20), family: family, type: 'file', note: file.name };
            const a = customs(); a.push(f); saveCustoms(a); try { rebuild(); } catch (e) { }
            return f;
        } catch (err) { uiAlert('导入失败：这个文件可能不是有效的字体（支持 ttf / otf / woff / woff2）'); return null; }
    }
    window.XFonts = { apply: apply, list: () => ALL.concat(customs()), sources: sources, find: findFont, load: loadFont, groups: GROUPS, customs: customs, importFile: importFile };

    // ---------- 面板 ----------
    const SAMPLE = '你好呀，今天也要开心～ ご機嫌いかが？ 안녕하세요 Hello 0123';
    let msgEl = null;
    const say = (t) => { if (msgEl) msgEl.textContent = t; };
    function panel() {
        const area = document.querySelector('#themeApp .scroll-area'); if (!area || $('fontPanel')) return;
        const c = cfg(), cu = customs(), box = document.createElement('div'); box.id = 'fontPanel';
        const chip = (f, custom) => '<button type="button" class="xf-chip' + (c.id === f.id ? ' on' : '') + '" data-f="' + esc(f.id) + '" title="' + esc(f.note || '') + '">' + esc(f.name) + (custom ? '<i data-del="' + esc(f.id) + '">×</i>' : '') + '</button>';
        box.innerHTML = '<p class="section-title">字体</p><div class="xf-card">'
            + '<div class="xf-prev" id="xfPrev">' + SAMPLE + '</div><p class="hint-line" id="xfMsg" style="min-height:18px;margin:6px 2px 4px"></p>'
            + '<div class="xf-grp"><b>默认</b><div class="xf-chips"><button type="button" class="xf-chip' + (c.id === 'sys' ? ' on' : '') + '" data-f="sys">系统默认</button></div></div>'
            + GROUPS.map(g => '<div class="xf-grp"><b>' + g[0] + '</b><div class="xf-chips">' + g[1].map(f => chip({ id: f[0], name: f[1], note: f[4] })).join('') + '</div></div>').join('')
            + '<div class="xf-grp"><b>我导入的字体</b><div class="xf-chips" id="xfCustom">' + (cu.length ? cu.map(f => chip(f, true)).join('') : '<span class="hint-line" style="margin:0">还没有，点下面导入</span>') + '</div></div>'
            + '<div class="xf-btns"><button type="button" class="btn-small" id="xfFile">导入字体文件</button><button type="button" class="btn-small" id="xfUrl">导入字体链接</button><input type="file" id="xfFileIn" accept=".ttf,.otf,.woff,.woff2,font/*" style="display:none"></div>'
            + '<div class="cell-item" style="padding:10px 0"><span>只用在聊天页面</span><input type="checkbox" id="xfScope" class="ios-switch"></div>'
            + '<p class="hint-line">内置字体需要联网加载（第一次选用时下载，之后浏览器会缓存）。日系 / 韩系字体对简体字覆盖不全，缺的字会自动用系统字体补上。导入的字体文件只保存在本机浏览器里，不在备份文件里。</p></div>';
        const host = document.querySelector('#themeApp .tn-card[data-k="font"] .tn-in'), first = area.querySelector('p.section-title');   // 主题页整理后，字体面板要放回「字体与字距」板块里（以前插到别的板块里，导入字体后那一栏就空了）
        if (host) host.appendChild(box); else if (first && first.parentNode) first.parentNode.insertBefore(box, first); else area.appendChild(box);
        window.dispatchEvent(new Event('xsj-fontpanel'));
        msgEl = box.querySelector('#xfMsg'); $('xfScope').checked = c.scope === 'chat';
        const prev = $('xfPrev');
        const showPrev = () => { const f = findFont(cfg().id); prev.style.fontFamily = f ? '"' + f.family + '", ' + SYS : ''; };
        showPrev();
        const mark = () => box.querySelectorAll('.xf-chip').forEach(b => b.classList.toggle('on', b.dataset.f === cfg().id));
        // 连续点好几个字体：只处理最后一个，一个一个加载，不会同时发起多个下载把页面卡死
        let busy = false, want = null;
        async function pick(id) {
            want = id; if (busy) { say('上一个字体还在加载，稍等一下，会接着加载你最后点的这个…'); return; }
            busy = true; box.classList.add('xf-busy');
            try { while (want !== null) { const cur = want; want = null; await doPick(cur); } } finally { busy = false; box.classList.remove('xf-busy'); }
        }
        async function doPick(id) {
            const old = cfg(); store.setItem('appFont', JSON.stringify({ id: id, scope: $('xfScope').checked ? 'chat' : 'all' })); mark();
            if (id === 'sys') { await apply(); showPrev(); say('已恢复系统默认字体'); return; }
            const f0 = findFont(id), local = f0 && !f0.css && f0.type !== 'file' && f0.type !== 'font';
            say(local ? '正在应用…' : '字体加载中…（第一次要联网下载，慢的话最多等 40 秒）');
            const ok = await apply(); showPrev();
            if (!ok) {
                store.setItem('appFont', JSON.stringify(old)); await apply(); mark(); showPrev();
                const tip = '这个字体没能加载出来：多半是当前网络连不上字体服务器（在国内很常见）。可以试试：① 换成 Wi-Fi / 开关一下代理再点一次；② 选最上面「系统自带（不用联网）」里的字体；③ 用「导入字体文件」，选手机里下载好的 .ttf / .otf / .woff2 文件。已退回原来的字体。';
                say('加载失败，已退回原来的字体（原因和解决办法见弹窗）'); try { uiAlert(tip, 9000); } catch (e) { }
            }
            else say('已应用：' + (findFont(id) || {}).name);
        }
        box.addEventListener('click', async (e) => {
            const d = e.target.closest('[data-del]');
            if (d) { e.stopPropagation(); const id = d.dataset.del, f = customs().find(x => x.id === id); if (!f || !(await uiConfirm('删除导入的字体「' + f.name + '」？', { ok: '删除' }))) return; saveCustoms(customs().filter(x => x.id !== id)); await dbDel(id); if (cfg().id === id) { store.setItem('appFont', JSON.stringify({ id: 'sys', scope: cfg().scope })); await apply(); } rebuild(); return; }
            const b = e.target.closest('[data-f]'); if (b) pick(b.dataset.f);
        });
        $('xfScope').onchange = async () => { const c2 = cfg(); store.setItem('appFont', JSON.stringify({ id: c2.id, scope: $('xfScope').checked ? 'chat' : 'all' })); await apply(); };
        $('xfFile').onclick = () => $('xfFileIn').click();
        $('xfFileIn').onchange = async (e) => {
            const file = e.target.files[0]; e.target.value = ''; if (!file) return;
            if (file.size > 30 * 1024 * 1024) { uiAlert('这个字体文件太大了（超过 30MB），换个小一点的或先裁剪'); return; }
            const nm = await uiPrompt('给这个字体起个名字', file.name.replace(/\.[^.]+$/, '').slice(0, 20)); if (!nm) return;
            say('正在导入…');
            try {
                const buf = await file.arrayBuffer(), id = 'cf' + Date.now().toString(36), family = 'XSJ-' + id;
                const face = new FontFace(family, buf.slice(0)); await face.load(); document.fonts.add(face);
                await dbPut(id, { buf: buf, name: nm }); const a = customs(); a.push({ id: id, name: nm.trim().slice(0, 20), family: family, type: 'file', note: file.name }); saveCustoms(a);
                rebuild(); setTimeout(() => pick(id), 50);
            } catch (err) { say('导入失败：这个文件可能不是有效的字体（支持 ttf / otf / woff / woff2）'); }
        };
        $('xfUrl').onclick = async () => {
            const u = await uiPrompt('粘贴字体链接：Google Fonts 的 css 链接、任意 @font-face 的 css 链接，或 .ttf/.otf/.woff2 文件的直链', '', { placeholder: 'https://…' }); if (!u || !/^https?:\/\//i.test(u.trim())) { if (u) uiAlert('链接要以 http(s):// 开头'); return; }
            const url = u.trim(), isFile = /\.(ttf|otf|woff2?)(\?|#|$)/i.test(url);
            let fam = ''; const m = /[?&]family=([^&:]+)/.exec(url); if (m) fam = decodeURIComponent(m[1]).replace(/\+/g, ' ');
            fam = await uiPrompt(isFile ? '给这个字体起个名字（会作为字体名）' : 'css 里的字体名（font-family）', fam, { placeholder: '例如 Zen Maru Gothic' }); if (!fam || !fam.trim()) return; fam = fam.trim();
            say('正在加载…');
            const id = 'cf' + Date.now().toString(36), f = isFile ? { id: id, name: fam, family: 'XSJ-' + id, type: 'font', url: url, note: url } : { id: id, name: fam, family: fam, css: url, note: url };
            const ok = await loadFont(f); if (!ok) { say('加载失败了：链接打不开，或者字体名写得不对'); return; }
            const a = customs(); a.push(f); saveCustoms(a); rebuild(); setTimeout(() => pick(id), 50);
        };
    }
    function rebuild() { const o = $('fontPanel'); if (o) o.remove(); panel(); }
    const ta = $('themeApp'); if (ta) new MutationObserver(() => { if (!ta.classList.contains('hidden')) panel(); }).observe(ta, { attributes: true, attributeFilter: ['class'] });
    // 上次因为字体加载把页面卡死 / 黑屏：自动退回系统默认字体，并提醒一次
    let bad = null; try { bad = localStorage.getItem('xsj_font_bad'); } catch (e) { }
    if (bad) { try { localStorage.removeItem('xsj_font_bad'); localStorage.removeItem('xsj_fontpend'); } catch (e) { } store.setItem('appFont', JSON.stringify({ id: 'sys', scope: 'all' })); setTimeout(() => { try { uiAlert('上次换字体时页面加载失败了，已经自动恢复成系统默认字体。字体太大或太多时手机浏览器会撑不住，建议一次只换一个，等它加载完。'); } catch (e) { } }, 1800); }
    apply().then(() => { try { panel(); } catch (e) { } });
})();
