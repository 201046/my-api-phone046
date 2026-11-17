/* hart.js —— 白黑粉主页：5 款可以自己改图、改字、改装饰的桌面小组件 + 一键套用模板（v113：卡片变小、图标四个一组垫底板）
 *   art_title  花体标题        art_div    颜文字分割线
 *   art_post   明信片卡        art_glass  毛玻璃信息卡
 * 数据存在桌面布局里：{ t:'w', kind:'art_*', data:{…} }，所以「我的主题」会连组件一起存、一起导出。
 * 文字里可以写：{date} 11月11日  {weekday} 周三  {time} 07:55  {ymd} 2026-11-11  {name} 角色名  {days} 在一起第几天  {weather} 天气 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const esc = (s) => escapeHtml(String(s == null ? '' : s));
    const isArt = (k) => /^art_/.test(k || '');
    const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    /* ---------- 分割线（素材来自你发的那张图，标题是我自己写的英 / 韩 / 日文；想加自己的：在编辑框里直接粘贴就行） ---------- */
    const DIVS = [
        '♡♡♡ little moments ♡♡ ♡♡',
        '☆"◦•✞˚✧ sweet nothings ✧˚✞•◦"☆',
        '•----+.°♡✢ 좋아해 ✢♡°.+----•',
        '.⁺˳◦₊✧———꒰ good morning ꒱———✧₊◦˳⁺.',
        '*☆♫•*¨*•.¸ ときめき ¸.•*¨*•♫☆*',
        '✳*•.✩.•*˚ moonlit rest ˚*•.✩.•*✳',
        '.✶ ･+✶ ･+✶ dear diary ✶+･ ✶+･ ✶.',
        '✁---- ✁---- sleepy honey ----✁ ----✁',
        '⛧*ˎˊ˗ ⛧*ˎˊ˗ daydream ˗ˋˏ*⛧ ˗ˋˏ*⛧',
        '.✞♡✞♡✞ おやすみ ✞♡✞♡✞.',
        '°.☆---···୨୧···---☆.° butterfly °.☆---···୨୧···---☆.°',
        '⇝⇝❤⇜⇜ memory lane ⇝⇝❤⇜⇜',
        '⋆｡°✩ ☾ ⋆⁺₊⋆ blossom hours ⋆⁺₊⋆ ☾ ✩°｡⋆',
        '♡ ⋆⁺₊⋆ ♏︎ ⋆⁺₊⋆ ♡ starry charm ♡ ⋆⁺₊⋆ ♏︎ ⋆⁺₊⋆ ♡',
        '⋈♡⋈ °.+.°. cream magic .°.+.° ⋈♡⋈',
        '•┈┈┈ ʚ•ᴗ•ɞ ┈┈┈•',
        '˚„•⌣•„˚ ┈┈┈ ˚„•⌣•„˚',
        '＝＝ ◍>ᴗ<◍ ＝＝'
    ];

    /* 小气泡 / 脸（素材来自你发的两张颜文字图） */
    const FACES = [
        '◍>ᴗ<◍', 'ʚ•ᴗ•ɞ', '˚„•⌣•„˚', '=ᗜωᗜ=', 'ᗢ꒰๑>ᵕ<๑꒱ᗢ', '⬮ω⬮', '๑\'ᗜ\'๑', '◍°ᴖ°◍',
        '≡\'ᴗ\'≡', 'ʕᴗ.ᴗʔᶻ', '„>ᴗ<„', '(ᵔ_ ᴗ _ᵔ)°˚', 'ᶻz(^_ ᴗ _^)', '0v0', '๑\'~\'๑', 'ᗜ ᴧ ᗜ',
        '(ง ˙o˙)ว', 'つ♡⊂', '≥ᗜ≤', 'ᗢ•▿•ᗢ'
    ];

    const DEF = {
        art_title: { text: 'softly, for you', sub: '{date} · {weekday}', font: 'script', align: 'left', sz: 'm' },
        art_div: { text: DIVS[2], sz: 'm', color: 'sub' },
        art_post: {
            tone: 'light', metaL: '', metaR: '', pillL: FACES[0], pillR: FACES[1], name: '{name}',
            tag: 'AIRMAIL · 별빛 한 장', title: '별이 지는 밤에도, 너였어', quote: '夜明けの前に、ひとつだけ願いごと',
            sig: 'yours, always', sig2: 'goodnight', avL: '', avR: '',
            bgImg: '', bgMask: '0', bgColor: '', txtColor: '', font: ''
        },
        art_wall: {
            tone: 'light', bg: 'none', frame: 'auto', tilt: 'nat', str: 'on', deco: 'on', title: 'memories', sub: '{date} · little moments', face: FACES[0],
            c1: 'us', c2: 'daydream', c3: 'sweet', c4: 'kept', c5: 'always',
            p1: '', p2: '', p3: '', p4: '', p5: ''
        },
        art_glass: {
            tone: 'light', av: '', time: '', say: 'stay a little longer, the night is soft ♡', date: '',
            div: DIVS[1], face: FACES[0], p1: '', p2: '', p3: '', foot: 'almost tomorrow, almost you', pct: '{daypct}',
            bgImg: '', bgMask: '0', bgColor: '', txtColor: '', font: ''
        }
    };
    const SLOTS = { art_wall: ['p1', 'p2', 'p3', 'p4', 'p5'], art_post: ['avL', 'avR'], art_glass: ['av', 'p1', 'p2', 'p3'] };
    const TITLES = { art_title: '花体标题', art_div: '颜文字分割线', art_post: '明信片卡', art_glass: '毛玻璃信息卡', art_wall: '挂夹拍立得墙' };

    const TONE = ['tone', '底色', 'pick', [['light', '白'], ['ink', '黑'], ['pink', '粉']]];
    const SIZE = ['sz', '大小', 'pick', [['s', '小'], ['m', '中'], ['l', '大']]];
    // v140：两张名片卡（明信片 / 毛玻璃）可以自己换背景图、背景色、文字颜色、字体
    const LOOK = [
        ['_sep', '背景与字体', 'sep'],
        ['bgImg', '自定义背景图（自己上传一张当卡片背景）', 'img'],
        ['bgMask', '背景图上盖一层纸（图太花、字看不清，就往右拉）', 'range', [0, 90, 5]],
        ['bgColor', '背景颜色（不选就跟着上面的「底色」；和背景图一起用时，当作盖在图上的那层纸的颜色）', 'color'],
        ['txtColor', '文字颜色（不选就跟着底色）', 'color'],
        ['font', '字体（不选就用全局字体）', 'font']
    ];
    const SCHEMA = {
        art_title: [
            ['text', '标题', 'text'],
            ['sub', '小字（可以用 {date} {weekday} {time} {name} {days}）', 'text'],
            ['font', '字体', 'pick', [['song', '宋体'], ['script', '花体'], ['sign', '签名体'], ['serif', '衬线']]],
            ['align', '位置', 'pick', [['left', '靠左'], ['center', '居中']]],
            SIZE
        ],
        art_div: [
            ['text', '分割线（点下面的预设，或者自己粘贴颜文字）', 'text', true],
            SIZE,
            ['color', '颜色', 'pick', [['sub', '灰'], ['pink', '粉'], ['ink', '黑']]]
        ],
        art_post: [
            TONE,
            ['metaL', '左上角小字', 'text'], ['metaR', '右上角小字', 'text'],
            ['avL', '左边头像（不选 = 默认头像；换成自己的图点「换图」，点「清除」回到默认，点「不显示」就整个藏起来）', 'img'], ['avR', '右边头像（不选 = 默认头像；换成自己的图点「换图」，点「清除」回到默认，点「不显示」就整个藏起来）', 'img'],
            ['pillL', '左边小气泡（点下面的颜文字，或自己粘贴）', 'text', 'face'], ['pillR', '右边小气泡', 'text', 'face'],
            ['name', '@ 后面的名字（可以写 {name}）', 'text'], ['tag', '邮戳标签', 'text'],
            ['title', '标题', 'text'], ['quote', '引用的话', 'area'],
            ['sig', '落款', 'text'], ['sig2', '落款右边', 'text']
        ].concat(LOOK),
        art_wall: [
            TONE,
            ['bg', '背景', 'pick', [['none', '透明（直接挂在壁纸上）'], ['card', '加一块底板']]],
            ['frame', '相纸颜色（选了白 / 黑 / 粉就固定了；想让相纸跟着上面的「底色」变，点「跟着底色」）', 'pick', [['auto', '跟着底色'], ['white', '白'], ['black', '黑'], ['pink', '粉']]],
            ['tilt', '歪歪的程度', 'pick', [['neat', '整齐'], ['nat', '自然'], ['wild', '夸张']]],
            ['str', '挂绳', 'pick', [['on', '有'], ['off', '没有']]],
            ['deco', '小星星点缀', 'pick', [['on', '有'], ['off', '没有']]],
            ['title', '花体标题（留空不显示）', 'text'],
            ['sub', '小字（可以用 {date} {weekday} {time} {name} {days}）', 'text'],
            ['face', '右下角小颜文字（点下面的，或自己粘贴；不想要就留空）', 'text', 'face'],
            ['p1', '照片 1（也可以直接点桌面上的相纸换图）', 'img'], ['c1', '照片 1 的花体小字', 'text'],
            ['p2', '照片 2', 'img'], ['c2', '照片 2 的花体小字', 'text'],
            ['p3', '照片 3', 'img'], ['c3', '照片 3 的花体小字', 'text'],
            ['p4', '照片 4', 'img'], ['c4', '照片 4 的花体小字', 'text'],
            ['p5', '照片 5', 'img'], ['c5', '照片 5 的花体小字', 'text']
        ],
        art_glass: [
            TONE,
            ['av', '头像（不选 = 默认头像；换成自己的图点「换图」，点「清除」回到默认，点「不显示」就整个藏起来）', 'img'],
            ['time', '时间', 'text'], ['say', '一句话', 'area'], ['date', '日期', 'text'],
            ['div', '分割线', 'text', true],
            ['p1', '照片 1', 'img'], ['p2', '照片 2', 'img'], ['p3', '照片 3', 'img'],
            ['face', '底部小颜文字（点下面的，或自己粘贴）', 'text', 'face'],
            ['foot', '底部小字', 'text'], ['pct', '进度条（0–100；写 {daypct} = 今天已经过去了百分之几；留空就不显示）', 'text']
        ].concat(LOOK)
    };

    /* ---------- 文字里的占位符 ---------- */
    function ctx() {
        const d = new Date(); let c = null, days = '', wx = null;
        try { const id = getActiveCharId(); c = id ? getChar(id) : null; } catch (e) { }
        try { wx = getWeather(); } catch (e) { }
        if (c) { try { const x = lifeOf(c).days.find(v => /在一起/.test(v.name)); if (x) days = Math.max(1, dayNum(todayStr()) - dayNum(x.date) + 1); } catch (e) { } }
        return {
            date: pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()), weekday: WD[d.getDay()],
            time: pad2(d.getHours()) + ':' + pad2(d.getMinutes()), ymd: todayStr(), daypct: Math.round((d.getHours() * 60 + d.getMinutes()) / 14.4),
            name: c ? (c.name || 'TA') : 'TA', days: days === '' ? '—' : days, weather: (wx && wx.name) ? wx.name : 'today', _c: c
        };
    }
    const fill = (s, X) => String(s == null ? '' : s).replace(/\{(\w+)\}/g, (m, k) => (k !== '_c' && k in X) ? X[k] : m);
    /* v140：背景图 / 背景色 / 文字颜色 / 字体 → 内联样式（变量写在整张卡上，背景图写在「卡片本体」上） */
    const hex6 = (v) => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '';
    const FLD = {};
    function fontCss(id) {
        if (!id) return '';
        let f = null; try { f = window.XFonts && window.XFonts.find(id); } catch (e) { }
        if (!f) return '';
        const now = Date.now();
        if (!(FLD[f.family] && (f.type === 'file' || now - FLD[f.family] < 20000))) { FLD[f.family] = now; try { window.XFonts.load(f); } catch (e) { } }
        return '"' + f.family + '", -apple-system, "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
    }
    function look(d) {
        let v = '', bg = '';
        const fam = fontCss(d.font), tc = hex6(d.txtColor), bc = hex6(d.bgColor);
        if (fam) v += 'font-family:' + fam + ';--card-font:' + fam + ';';
        if (tc) v += '--k-ink:' + tc + ';--k-sub:color-mix(in srgb,' + tc + ' 68%,transparent);';
        if (bc) v += '--k-bg:' + bc + ';--k-bg2:' + bc + ';';
        if (d.bgImg && d.bgImg !== 'none') {
            const m = Math.max(0, Math.min(90, parseInt(d.bgMask, 10) || 0)), u = String(avSrc(d.bgImg)).replace(/'/g, '%27');
            const paper = 'color-mix(in srgb,var(--k-bg2) ' + m + '%,transparent)';
            bg = 'background-image:' + (m > 0 ? 'linear-gradient(' + paper + ',' + paper + '),' : '') + 'url(\'' + u + '\');background-size:cover;background-position:center;-webkit-backdrop-filter:none;backdrop-filter:none;';
        }
        return { v: v, bg: bg, cf: fam ? ' data-cf="1"' : '' };
    }
    const bgOf = (img) => 'background-image:url(\'' + String(avSrc(img)).replace(/'/g, '%27') + '\')';

    /* ---------- 渲染 ---------- */
    function html(w) {
        const k = w.kind, d = Object.assign({}, DEF[k] || {}, w.data || {}), X = ctx(), f = (s) => esc(fill(s, X));
        const root = (cls, inner) => '<div class="hw hw-art art wide ' + cls + (w.wpx ? ' aw-fit' : '') + '" data-w="' + w.id + '"' + (w.wpx ? ' style="--wpx:' + (+w.wpx || 0) + 'px"' : '') + '>' + inner + '</div>';
        const sz = ['s', 'm', 'l'].indexOf(d.sz) >= 0 ? d.sz : 'm';
        if (k === 'art_title') {
            const fam = d.font === 'sign' ? 'sign' : d.font === 'serif' ? 'serif' : d.font === 'script' ? 'script' : 'song';
            return root('at al-' + (d.align === 'center' ? 'c' : 'l') + ' sz-' + sz,
                '<div class="at-t ff-' + fam + '">' + f(d.text) + '</div>' + (d.sub ? '<div class="at-s">' + f(d.sub) + '</div>' : ''));
        }
        if (k === 'art_div') {
            return root('ad sz-' + sz + ' co-' + (['sub', 'pink', 'ink'].indexOf(d.color) >= 0 ? d.color : 'sub'), '<div class="ad-t">' + f(d.text) + '</div>');
        }
        const tone = ['light', 'ink', 'pink'].indexOf(d.tone) >= 0 ? d.tone : 'light';
        const star0 = () => { try { return DEFAV(); } catch (e) { return ''; } };
        const av = (img, fallback, slot, cls) => { const has = img && img !== 'none', off = img === 'none'; return '<span class="' + cls + (off ? ' av-off' : '') + '" data-slot="' + slot + '"' + (has ? ' style="' + bgOf(img) + '"' : '') + '>' + (has || off ? '' : fallback) + '</span>'; };   // v140：「不显示」真的不显示（以前会塞一个默认头像，所以怎么清都清不掉）
        const lk = (k === 'art_post' || k === 'art_glass') ? look(d) : { v: '', bg: '', cf: '' };
        if (k === 'art_post') {
            const me = star0(), ta = star0();   // v141：头像永远是固定的默认头像（星星），不再自己跟着主号 / 最近打开的聊天换；想换就点编辑里的「换图」，不想要点「清除」
            const noAv = d.avL === 'none' && d.avR === 'none';
            return root('ap-w', '<div class="art-c t-' + tone + ' ap"' + lk.cf + (lk.v ? ' style="' + esc(lk.v) + '"' : '') + '>' +
                ((d.metaL || d.metaR) ? '<div class="ap-top"><span>' + f(d.metaL) + '</span><span>' + f(d.metaR) + '</span></div>' : '') +
                '<div class="ap-card' + (noAv ? ' noav' : '') + '"' + (lk.bg ? ' style="' + esc(lk.bg) + '"' : '') + '><i class="ap-n l"></i><i class="ap-n r"></i>' +
                '<div class="ap-avs">' + (d.pillL ? '<b class="ap-pill l">' + f(d.pillL) + '</b>' : '') +
                av(d.avL, me, 'avL', 'ap-av') + av(d.avR, ta, 'avR', 'ap-av') +
                (d.pillR ? '<b class="ap-pill r">' + f(d.pillR) + '</b>' : '') + '</div>' +
                (d.name ? '<div class="ap-name"><span>@</span>' + f(d.name) + '</div>' : '') +
                (d.tag ? '<div class="ap-tag">' + f(d.tag) + '</div>' : '') +
                (d.title ? '<div class="ap-title">' + f(d.title) + '</div>' : '') +
                (d.quote ? '<div class="ap-quote">“' + f(d.quote).replace(/\n/g, '<br>') + '”</div>' : '') +
                ((d.sig || d.sig2) ? '<div class="ap-sig">' + (d.sig ? '<span>—— ' + f(d.sig) + '</span>' : '') + (d.sig2 ? '<em>' + f(d.sig2) + '</em>' : '') + '</div>' : '') +
                '</div></div>');
        }
        if (k === 'art_wall') {
            const TL = { neat: .35, nat: 1, wild: 1.7 }, tm = TL[d.tilt] != null ? TL[d.tilt] : 1;
            const fr = ['white', 'black', 'pink'].indexOf(d.frame) >= 0 ? d.frame : 'auto';
            // v133：两根细线横着拉过去，相纸用夹子夹在线上（上面一排 3 张、下面一排 2 张错开夹在缝里，更紧凑）。
            // 坐标全是「占整块宽度」的 cqw：PW 相纸宽；y 是线的高度；xs 是每张相纸的左边；线是下垂的弧，夹子夹在弧线上
            const PW = 25.5, SAG = 2.6, SH = 69, XA = 2, XB = 98;
            const ROWS = [{ y: 2.2, xs: [4.5, 37, 69.5] }, { y: 32, xs: [20.75, 53.25] }];
            const HG = [{ r: 0, i: 0, rot: -2.4 }, { r: 0, i: 1, rot: 1.6 }, { r: 0, i: 2, rot: 2.6 }, { r: 1, i: 0, rot: 2 }, { r: 1, i: 1, rot: -2.2 }];
            const sp = '<svg class="aw-sp" viewBox="0 0 40 40"><path d="M20 3c1.4 9 3.7 15.6 17 17-13.3 1.4-15.6 8-17 17-1.4-9-3.7-15.6-17-17C16.3 18.6 18.6 12 20 3z"/></svg>';
            const lines = d.str === 'off' ? '' : '<svg class="aw-lines" viewBox="0 0 100 ' + SH + '" preserveAspectRatio="none">' +
                ROWS.map(r => '<path d="M' + XA + ' ' + r.y + ' Q' + (XA + XB) / 2 + ' ' + (r.y + 2 * SAG) + ' ' + XB + ' ' + r.y + '"/><circle cx="' + XA + '" cy="' + r.y + '" r=".95"/><circle cx="' + XB + '" cy="' + r.y + '" r=".95"/>').join('') + '</svg>';
            const hang = HG.map((g, i) => {
                const n = i + 1, ph = d['p' + n], cp = f(d['c' + n]), row = ROWS[g.r], x = row.xs[g.i];
                const t = (x + PW / 2 - XA) / (XB - XA), top = row.y + 4 * SAG * t * (1 - t) + 3.6;      // 夹子正好夹在线上
                return '<div class="aw-h h' + n + '" style="left:' + x + '%;top:' + top.toFixed(2) + 'cqw;width:' + PW + '%;z-index:' + (2 + g.r) + ';--rot:' + (g.rot * tm).toFixed(1) + 'deg">' +
                    '<div class="aw-piv"><i class="aw-clip"></i><div class="aw-fr">' +
                    '<span class="aw-ph' + (ph ? '' : ' e') + '" data-slot="p' + n + '"' + (ph ? ' style="' + bgOf(ph) + '"' : '') + '>' + (ph ? '' : sp) + '</span>' +
                    '<b class="aw-cap ff-script">' + cp + '</b></div></div></div>';
            }).join('');
            const star = (x, y, s, o) => '<i class="aw-star" style="left:' + x + '%;top:' + y + 'cqw;width:' + s + 'cqw;opacity:' + o + '">' + sp + '</i>';
            const deco = d.deco === 'off' ? '' : star(7, 53, 5, .9) + star(90, 56, 3.8, .7) + star(50, 62, 3.2, .55) + star(13, 64, 3, .6);
            return root('aw-w', '<div class="art-c t-' + tone + ' aw bg-' + (d.bg === 'card' ? 'card' : 'none') + ' fr-' + fr + '">' +
                '<div class="aw-stage">' + lines + deco + hang + '</div>' +
                ((d.title || d.sub || d.face) ? '<div class="aw-foot"><div class="aw-ft">' + (d.title ? '<div class="aw-title ff-script">' + f(d.title) + '</div>' : '') +
                (d.sub ? '<div class="aw-sub">' + f(d.sub) + '</div>' : '') + '</div>' + (d.face ? '<span class="aw-face">' + f(d.face) + '</span>' : '') + '</div>' : '') +
                '</div>');
        }
        if (k === 'art_glass') {
            const ta = star0();   // v141：固定默认头像，不再跟着最近打开的聊天换
            const pic = (slot) => d[slot] ? '<span class="ag-p" data-slot="' + slot + '" style="' + bgOf(d[slot]) + '"></span>' : '<span class="ag-p e" data-slot="' + slot + '"><i>✧</i></span>';
            const ps = String(fill(d.pct, X)).trim(), pct = parseFloat(ps), hasP = ps !== '' && isFinite(pct), pv = Math.max(0, Math.min(100, pct));
            return root('ag-w', '<div class="art-c t-' + tone + ' ag"' + lk.cf + (lk.v || lk.bg ? ' style="' + esc(lk.v + lk.bg) + '"' : '') + '>' +
                '<div class="ag-head">' + av(d.av, ta, 'av', 'ag-av') +
                '<div class="ag-txt">' + (d.time ? '<div class="ag-time">' + f(d.time) + '</div>' : '') + '<div class="ag-say">' + f(d.say).replace(/\n/g, '<br>') + '</div></div>' +
                (d.date ? '<div class="ag-date">' + f(d.date) + '</div>' : '') + '</div>' +
                (d.div ? '<div class="ag-div">' + f(d.div) + '</div>' : '') +
                '<div class="ag-pics">' + pic('p1') + pic('p2') + pic('p3') + '</div>' +
                ((d.face || d.foot || hasP) ? '<div class="ag-foot">' + (d.face ? '<span class="ag-face">' + f(d.face) + '</span>' : '') + '<b>' + f(d.foot) + '</b>' + (hasP ? '<em>' + Math.round(pv) + '%</em>' : '') + '</div>' : '') +
                (hasP ? '<div class="ag-prog" style="--p:' + pv + '%"><i></i></div>' : '') +
                '</div>');
        }
        return root('', '');
    }

    /* ---------- 点击：点图片直接换图，点别处打开编辑 ---------- */
    function itemOf(id) { const h = getHome(); return { h: h, it: h.items.find(x => x.id === id) }; }
    function pickSlot(id, slot) {
        homePickImage((data) => {
            const r = itemOf(id); if (!r.it) return;
            r.it.data = r.it.data || {}; r.it.data[slot] = data; saveHome(r.h); renderHome();
        }, slot[0] === 'p' ? 640 : 360);
    }
    // v141：头像换过之后再点它，直接问「换图 / 清除 / 不显示」；还是默认头像时点一下就是选图
    async function avSlot(id, slot) {
        const r = itemOf(id), cur = (r.it && r.it.data && r.it.data[slot]) || '';
        if (!cur) { pickSlot(id, slot); return; }
        let v = null;
        try { v = await uiChoose('这个头像要怎么处理？', [{ label: '换一张图', v: 'pick', primary: true }, { label: '清除（回到默认头像）', v: 'clear' }, { label: '不显示头像', v: 'none' }, { label: '取消', v: null }]); } catch (e) { }
        if (v === 'pick') { pickSlot(id, slot); return; }
        if (v !== 'clear' && v !== 'none') return;
        const r2 = itemOf(id); if (!r2.it) return;
        r2.it.data = r2.it.data || {};
        if (v === 'clear') delete r2.it.data[slot]; else r2.it.data[slot] = 'none';
        saveHome(r2.h); renderHome();
    }
    function click(it, e) {
        const s = e && e.target && e.target.closest ? e.target.closest('[data-slot]') : null;
        if (s && SLOTS[it.kind] && SLOTS[it.kind].indexOf(s.dataset.slot) >= 0) { if (/^av/.test(s.dataset.slot)) avSlot(it.id, s.dataset.slot); else pickSlot(it.id, s.dataset.slot); return; }
        edit(it.id);
    }

    /* ---------- 编辑面板 ---------- */
    function mask(inner) {
        const m = document.createElement('div'); m.className = 'dd-mask'; m.innerHTML = '<div class="dd-sheet hart-sheet">' + inner + '</div>';
        m.addEventListener('mousedown', (e) => { if (e.target === m) m.remove(); });
        (document.querySelector('.phone') || document.body).appendChild(m); return m;
    }
    const avStatus = (v) => v === 'none' ? '当前：不显示' : v ? '当前：自己上传的图' : '当前：默认头像';
    function fontSelect(k, v) {
        const X = window.XFonts; if (!X) return '<p class="hart-tip">字体模块还没加载好，稍后再打开试试</p>';
        let h = '<select class="hart-sel" data-fk="' + k + '"><option value="">跟随全局字体（默认）</option>';
        X.groups.forEach(g => { h += '<optgroup label="' + esc(g[0]) + '">' + g[1].map(f => '<option value="' + esc(f[0]) + '"' + (v === f[0] ? ' selected' : '') + '>' + esc(f[1]) + '</option>').join('') + '</optgroup>'; });
        const cu = X.customs(); if (cu.length) h += '<optgroup label="我导入的字体">' + cu.map(f => '<option value="' + esc(f.id) + '"' + (v === f.id ? ' selected' : '') + '>' + esc(f.name) + '</option>').join('') + '</optgroup>';
        return h + '</select>';
    }
    function fieldHtml(fd, cur) {
        const k = fd[0], label = fd[1], type = fd[2], v = cur[k] == null ? '' : cur[k];
        if (type === 'sep') return '<div class="hart-sep">' + esc(label) + '</div>';
        let o = '<label>' + esc(label) + '</label>';
        if (type === 'text') {
            o += '<input type="text" data-k="' + k + '" value="' + esc(v) + '" autocomplete="off">';
            if (fd[3]) { const L = fd[3] === 'face' ? FACES : DIVS; o += '<div class="hart-chips">' + L.map((x, i) => '<button type="button" data-chip="' + i + '" data-set="' + (fd[3] === 'face' ? 'face' : 'div') + '" data-for="' + k + '">' + esc(x) + '</button>').join('') + '</div>'; }
        } else if (type === 'area') o += '<textarea data-k="' + k + '" rows="3">' + esc(v) + '</textarea>';
        else if (type === 'pick') o += '<div class="hart-pick" data-k="' + k + '">' + fd[3].map(p => '<button type="button" data-pk="' + p[0] + '" class="' + (String(v) === p[0] ? 'on' : '') + '">' + p[1] + '</button>').join('') + '</div>';
        else if (type === 'img') o += '<div class="hart-img" data-k="' + k + '"><span class="hi-pv"' + (v && v !== 'none' ? ' style="' + bgOf(v) + '"' : '') + '></span><button type="button" data-a="pick" data-k="' + k + '">换图</button>' + (/^av/.test(k) ? '<button type="button" data-a="clear" data-k="' + k + '">清除</button><button type="button" data-a="none" data-k="' + k + '">不显示</button><em class="hi-st">' + avStatus(v) + '</em>' : '<button type="button" data-a="clear" data-k="' + k + '">清除</button>') + '</div>';
        else if (type === 'color') { const ok = !!hex6(v); o += '<div class="hart-clr" data-k="' + k + '"><input type="color" data-ck="' + k + '" value="' + (ok ? v : '#ffffff') + '"><span class="hc-st">' + (ok ? v : '跟随默认') + '</span><button type="button" data-a="cclear" data-k="' + k + '">恢复默认</button></div>'; }
        else if (type === 'range') { const n = parseInt(v, 10) || 0; o += '<div class="hart-rng"><input type="range" data-rk="' + k + '" min="' + fd[3][0] + '" max="' + fd[3][1] + '" step="' + fd[3][2] + '" value="' + n + '"><b>' + n + '%</b></div>'; }
        else if (type === 'font') o += '<div class="hart-fsel" data-k="' + k + '">' + fontSelect(k, v) + '</div><div class="hart-fprev" data-fp="' + k + '"' + (fontCss(v) ? ' style="font-family:' + esc(fontCss(v)) + '"' : '') + '>你好呀，今天也要开心～ Hello 0123</div><div class="hart-chips"><button type="button" data-a="fontfile" data-k="' + k + '">＋ 导入我自己的字体文件（ttf / otf / woff）</button></div>';
        return o;
    }
    function edit(id) {
        const r = itemOf(id), it = r.it; if (!it || !SCHEMA[it.kind]) return;
        const base = DEF[it.kind], cur = Object.assign({}, base, it.data || {});
        const m = mask('<h3 class="dd-h">' + TITLES[it.kind] + '</h3>' +
            '<p class="dd-tip hart-tip">文字想改就改，留空就不显示。可以写 {date}（11.11）{weekday}（Wed）{time} {name} {days}，会自动换成真的日期、时间和天数。</p>' +
            '<div class="hart-form">' + SCHEMA[it.kind].map(fd => fieldHtml(fd, cur)).join('') + '</div>' +
            '<div class="dd-btns"><button data-a="reset">恢复默认</button><button data-a="cancel">取消</button><button data-a="ok" class="pri">保存</button></div>');
        const refreshPv = (k) => { const pv = m.querySelector('.hart-img[data-k="' + k + '"] .hi-pv'); if (pv) pv.setAttribute('style', cur[k] && cur[k] !== 'none' ? bgOf(cur[k]) : ''); const st = m.querySelector('.hart-img[data-k="' + k + '"] .hi-st'); if (st) st.textContent = avStatus(cur[k]); };
        const setFp = (k) => { const fp = m.querySelector('[data-fp="' + k + '"]'), ff = fontCss(cur[k]); if (fp) fp.style.fontFamily = ff; };
        m.addEventListener('input', (e) => {
            const t = e.target;
            if (t.dataset.ck) { cur[t.dataset.ck] = t.value; const st = t.parentNode.querySelector('.hc-st'); if (st) st.textContent = t.value; }
            else if (t.dataset.rk) { cur[t.dataset.rk] = String(t.value); const b = t.parentNode.querySelector('b'); if (b) b.textContent = t.value + '%'; }
        });
        m.addEventListener('change', (e) => { const t = e.target; if (t.dataset && t.dataset.fk) { cur[t.dataset.fk] = t.value; setFp(t.dataset.fk); } });
        const done = () => { m.remove(); try { renderHome(); } catch (e) { } try { const ed = $('homeEditApp'); if (ed && !ed.classList.contains('hidden')) renderHomeEdit(); } catch (e) { } };
        m.addEventListener('click', async (e) => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.pk != null) {
                const row = b.parentNode; cur[row.dataset.k] = b.dataset.pk; row.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
                if (row.dataset.k === 'tone' && it.kind === 'art_wall') {      // v140：换底色时，相纸也跟着底色变（以前相纸颜色一旦点过「黑」就固定死了，再换底色看起来像「换不了颜色」）
                    cur.frame = 'auto'; const fr = m.querySelector('.hart-pick[data-k="frame"]'); if (fr) fr.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.pk === 'auto'));
                }
                return;
            }
            if (b.dataset.chip != null) { const inp = m.querySelector('input[data-k="' + b.dataset['for'] + '"]'); if (inp) inp.value = (b.dataset.set === 'face' ? FACES : DIVS)[+b.dataset.chip]; return; }
            const a = b.dataset.a, k = b.dataset.k;
            if (a === 'cclear') { cur[k] = ''; const ci = m.querySelector('input[data-ck="' + k + '"]'); if (ci) { ci.value = '#ffffff'; const st = ci.parentNode.querySelector('.hc-st'); if (st) st.textContent = '跟随默认'; } return; }
            if (a === 'fontfile') {
                const fi = document.createElement('input'); fi.type = 'file'; fi.accept = '.ttf,.otf,.woff,.woff2,font/*'; fi.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;'; document.body.appendChild(fi);
                fi.onchange = async () => { const f = fi.files && fi.files[0]; try { fi.remove(); } catch (x) { } if (!f || !window.XFonts) return; const nf = await window.XFonts.importFile(f); if (!nf) return; cur[k] = nf.id; const box = m.querySelector('.hart-fsel[data-k="' + k + '"]'); if (box) box.innerHTML = fontSelect(k, nf.id); setFp(k); };
                fi.click(); return;
            }
            if (a === 'pick') { homePickImage((data) => { cur[k] = data; refreshPv(k); }, /^bg/.test(k) ? 900 : k[0] === 'p' ? 640 : 360); }
            else if (a === 'clear') { cur[k] = ''; refreshPv(k); }
            else if (a === 'none') { cur[k] = 'none'; refreshPv(k); }
            else if (a === 'cancel') m.remove();
            else if (a === 'reset') {
                if (!(await uiConfirm('这一块恢复成默认的文字和样子吗？（图片也会清掉）'))) return;
                const r2 = itemOf(id); if (r2.it) { r2.it.data = {}; saveHome(r2.h); } done();
            } else if (a === 'ok') {
                m.querySelectorAll('input[data-k],textarea[data-k]').forEach(el => { cur[el.dataset.k] = el.value; });
                const r2 = itemOf(id); if (!r2.it) { m.remove(); return; }
                const out = {}; Object.keys(cur).forEach(x => { if (cur[x] !== base[x]) out[x] = cur[x]; });
                r2.it.data = out; saveHome(r2.h); done();
            }
        });
    }

    /* ---------- 添加 / 模板 ---------- */
    const wipe = (x) => { delete x.gr; delete x.gc; delete x.fx; delete x.fy; delete x.chk; };
    function add(kind) {
        const h = getHome(), pg = window.homePage || 0;
        const w = { t: 'w', id: 'w_' + kind.slice(4) + Date.now().toString(36), kind: kind, size: 'wide', data: {}, page: pg };
        let at = h.items.findIndex(x => (x.page || 0) === pg); if (at < 0) at = h.items.length;
        h.items.forEach(x => { if ((x.page || 0) === pg) wipe(x); });
        h.items.splice(at, 0, w); h.hartFix = 1; saveHome(h); renderHomeEdit(); renderHome();
        uiAlert('已放到第 ' + (pg + 1) + ' 页最上面，点它就能改图改字，也可以用 ↑↓ 调整位置');
    }
    /* ---------- 排版（v113）：卡片变矮，图标「四个一组」垫一块圆角底板，像拼贴 ----------
       每一页最多 1 张卡片；图标分成两种小组：
         Q = 左右两块 2×2（一行 8 个），S = 一整条 4 个横着排。
       第 1 页：毛玻璃卡 + Q + S；第 2 页：明信片 + S + Q；后面的页：Q + S + Q……
       底板（.hart-plate）是画上去的，不占位置、不挡点击；把某个图标拖走，底板会自己消失。
       手机屏幕矮、放不下时，会自动把最后一行挪到下一页。 */
    const mk = (id, kind) => ({ t: 'w', id: id, kind: kind, size: 'wide', data: {}, page: 0 });
    const REF_H = 624;                                       // 标准屏高（桌面内容区）：窗口比它矮时，按它排
    const GAP_MIN = 14, GAP_MAX = 40, ROWG = 10, TOP = 10;
    const PLATE = { x: 10, top: 9, bottom: 6 };            // 底板比图标多出来的边（要和 plates() 里一致）
    function probeH(kind, data, cw) {   // 在屏幕外量一下组件真实高度（跟字多字少有关）
        const fb = kind === 'art_post' ? 272 : kind === 'art_glass' ? 246 : kind === 'art_wall' ? 285 : 60, d = $('desktop'); if (!d) return fb;
        const box = document.createElement('div');
        box.style.cssText = 'position:absolute;left:-9999px;top:0;width:' + cw + 'px;visibility:hidden;pointer-events:none';
        try { box.innerHTML = html({ id: 'probe', kind: kind, data: data || {} }); d.appendChild(box); const hh = box.firstElementChild ? box.firstElementChild.offsetHeight : 0; box.remove(); return hh > 40 ? hh : fb; }
        catch (e) { try { box.remove(); } catch (x) { } return fb; }
    }
    function arrange(h) {
        const g = $('desktopGrid'), cs = g ? getComputedStyle(g) : null, num = (v) => parseFloat(v) || 0;
        const cw = g && g.clientWidth ? g.clientWidth - num(cs.paddingLeft) - num(cs.paddingRight) : 350;
        const H = Math.max((g && g.clientHeight ? g.clientHeight - num(cs.paddingTop) - num(cs.paddingBottom) : 634) - 10, REF_H);   // v160：窗口矮（浏览器工具栏占地方）也按标准高度排，矮了就让这一页能往下滑，不再把图标挤到新的一页、也不再把墙缩小
        const ai = g && g.querySelector('.app-icon'), Ih = ai && ai.offsetHeight > 40 ? ai.offsetHeight : 81, Iw = ai && ai.offsetWidth > 40 ? ai.offsetWidth : Math.floor((cw - 24) / 4);
        const dock = h.dock || [], hid = h.hidden || [];
        const isIcon = (x) => x.t === 'a' || x.t === 'f';
        const icons = h.items.filter(x => isIcon(x) && dock.indexOf(x.id) < 0 && hid.indexOf(x.id) < 0);
        const fixed = h.items.filter(x => isIcon(x) && !(dock.indexOf(x.id) < 0 && hid.indexOf(x.id) < 0));      // Dock 里的、隐藏的：不动
        const others = h.items.filter(x => x.t === 'w' && !isArt(x.kind) && x.kind !== 'us');                      // 你自己放的别的组件：挪到最后一页
        const glass = h.items.find(x => x.kind === 'art_glass') || mk('w_aglass', 'art_glass');
        const post = h.items.find(x => x.kind === 'art_post') || mk('w_apost', 'art_post');
        const wall = h.items.find(x => x.kind === 'art_wall') || mk('w_awall', 'art_wall');
        const gH = probeH('art_glass', glass.data, cw), pH = probeH('art_post', post.data, cw) + 30, wH = probeH('art_wall', wall.data, cw);
        // 每种行的高度 / 每个图标的位置（x 是像素，y 是行内偏移）
        const gx = Math.max(6, Math.min(ROWG, cw - 4 * Iw - 14));
        const SPOT = {
            Q: [[0, 0], [Iw + gx, 0], [0, Ih + ROWG], [Iw + gx, Ih + ROWG], [cw - 2 * Iw - gx, 0], [cw - Iw, 0], [cw - 2 * Iw - gx, Ih + ROWG], [cw - Iw, Ih + ROWG]],
            S: [0, 1, 2, 3].map(i => [Math.round(i * (cw - Iw) / 3), 0])
        };
        const rowH = (k, wH) => k === 'W' ? wH : k === 'Q' ? 2 * Ih + ROWG : Ih;
        const need = (rr, wH) => rr.reduce((t, k) => t + rowH(k, wH), 0) + GAP_MIN * (rr.length - 1) + TOP;
        const fit = (pat, wH) => { const r = pat.slice(); while (r.length > 1 && need(r, wH) > H) r.pop(); return r; };
        const q = icons.slice(), pages = [];
        const build = (w, wH, pat, nofit) => {
            const rows = nofit ? pat : fit(pat, wH), out = [], pi = pages.length;
            rows.forEach((kind, ri) => {
                if (kind === 'W') { out.push({ kind: 'W' }); return; }
                const take = q.splice(0, kind === 'Q' ? 8 : 4); if (!take.length) return;
                out.push({ kind: kind, list: take, gid: 'g' + pi + '_' + ri });
            });
            pages.push({ w: w, wH: wH, rows: out });
        };
        // v130：固定三页（毛玻璃卡 / 明信片 / 挂夹拍立得墙），图标平均分到三页，每页 7~8 个，不会一页很满一页很空
        const total = q.length, cnt = [0, 1, 2].map(i => Math.floor(total / 3) + (i < total % 3 ? 1 : 0));
        // v137：先算每页最多放得下几个（屏幕矮的手机放得少），放不下的挪到还有空的页，不再多出一页只放两三个
        const WSTEP = Ih + PLATE.top + PLATE.bottom + 6, hs3 = [gH, pH, wH];
        const capOf = (i) => {
            if (i === 2) return 4 * Math.max(1, Math.floor((H - (4 + hs3[2] + 12) + 6) / WSTEP));
            let rr = ['W'], c = 0;
            if (i % 2 === 0 && need(['W', 'Q'], hs3[i]) <= H) { rr = ['W', 'Q']; c = 8; }
            while (need(rr.concat('S'), hs3[i]) <= H && c < 16) { rr.push('S'); c += 4; }
            return c;
        }, cap = [0, 1, 2].map(capOf);
        for (let pass = 0; pass < 40; pass++) {
            let moved = false;
            for (let i = 0; i < 3; i++) {
                if (cnt[i] <= cap[i]) continue;
                const js = [0, 1, 2].filter(x => x !== i && cnt[x] < cap[x]).sort((a, b) => cnt[a] - cnt[b]);
                if (js.length) { cnt[i]--; cnt[js[0]]++; moved = true; }
            }
            if (!moved) break;
        }
        const rowsFor = (i, c) => {
            if (c <= 0) return ['W'];
            if (i % 2 === 0 && c >= 8 && need(['W', 'Q'], hs3[i]) <= H) return ['W', 'Q'].concat(Array(Math.ceil((c - 8) / 4)).fill('S'));   // 第 1 页：左右两块 2×2
            return ['W'].concat(Array(Math.ceil(c / 4)).fill('S'));                                          // 其余页：一整条一整条横着排
        };
        [[glass, gH], [post, pH], [wall, wH]].forEach((sp, i) => build(sp[0], sp[1], rowsFor(i, cnt[i]), i === 2));
        while (q.length) build(null, 0, ['Q', 'S', 'Q']);                                                    // 屏幕太矮放不下时，多出来的才会去第 4 页
        h.items.forEach(x => { delete x.pg; });
        pages.forEach((p, i) => {
            const rows = p.rows, hs = rows.map(r => rowH(r.kind, p.wH)), total = hs.reduce((a, b) => a + b, 0), n = rows.length;
            const gap = n > 1 ? Math.min(GAP_MAX, Math.max(GAP_MIN, (H - TOP - total) / (n - 1 + .5))) : 0;
            let y = TOP + Math.max(0, Math.min(34, (H - TOP - total - gap * (n - 1)) / 2));
            rows.forEach((r, ri) => {
                if (r.kind === 'W') { p.w.fx = 0; p.w.fy = Math.round(y); }
                else r.list.forEach((it, k) => {
                    const L = r.list.length, sp = (r.kind === 'S' && L < 4)
                        ? [Math.round(L === 1 ? (cw - Iw) / 2 : L === 2 ? (cw - Iw) * (1 + k) / 3 : k * (cw - Iw) / 2), 0]   // 一行不满 4 个：均匀摆开，别全挤在左边
                        : SPOT[r.kind][k]; it.fx = +(sp[0] / cw).toFixed(4); it.fy = Math.round(y + (r.kind === 'Q' ? sp[1] : 0));
                    it.pg = r.gid + (r.kind === 'Q' ? (k < 4 ? 'a' : 'b') : '');
                });
                y += hs[ri] + gap;
            });
            p.list = [].concat.apply([], rows.map(r => r.list || []));
            [p.w].concat(p.list).forEach(x => { if (!x) return; x.page = i; delete x.chk; delete x.gr; delete x.gc; });
        });
        const last = pages.length - 1;
        others.forEach(x => { wipe(x); x.page = Math.min(last, 2); });
        fixed.forEach(x => { if ((x.page || 0) > last) x.page = last; });
        h.items = [].concat.apply([], pages.map(p => (p.w ? [p.w] : []).concat(p.list))).concat(others, fixed);
        h.pages = pages.length; h.hartFix = 1; h.hartLay = 3;
        h.art = h.art || {}; for (let i = 0; i <= last; i++) h.art[i] = 1;      // 告诉「错落排版」这几页已经排好了，别再自动重排盖掉
        arrangeWall(h);                                                          // 拍立得墙那一页：墙在最上面，图标紧挨着往下排
    }

    /* v159：在 at 位置插一张空页（原来 >= at 的页往后挪一页） */
    function insertPageAt(h, at) {
        h.items.forEach(x => { if ((x.page || 0) >= at) x.page = (x.page || 0) + 1; });
        const art = h.art || {}, na = {}; Object.keys(art).forEach(k => { k = +k; na[k >= at ? k + 1 : k] = art[k]; });
        na[at] = 1; h.art = na; h.pages = (h.pages || 1) + 1;
    }
    /* v159：删掉墙后面完全空着的页（后面的页往前挪） */
    function dropEmptyAfter(h, pg) {
        for (let i = (h.pages || 1) - 1; i > pg; i--) {
            if (h.pages <= 1 || h.items.some(x => (x.page || 0) === i)) continue;
            h.items.forEach(x => { if ((x.page || 0) > i) x.page--; });
            const art = h.art || {}, na = {}; Object.keys(art).forEach(k => { k = +k; if (k < i) na[k] = art[k]; else if (k > i) na[k - 1] = art[k]; });
            h.art = na; h.pages--;
        }
    }
    /* v133：拍立得墙那一页（第 3 页）只放：顶部挂绳拍立得 + 下面一行 4 个图标往下排。
       不放手账卡 / 倒数日卡（旧的会被拿掉）；这一页放不下的图标会去后面新的一页。别的页不动。 */
    function arrangeWall(h, keep) {
        const g = $('desktopGrid'), cs = g ? getComputedStyle(g) : null, num = (v) => parseFloat(v) || 0;
        const cw = g && g.clientWidth ? g.clientWidth - num(cs.paddingLeft) - num(cs.paddingRight) : 0;
        if (!(cw > 100)) return false;
        const wall = h.items.find(x => x.t === 'w' && x.kind === 'art_wall'); if (!wall) return false;
        const H = Math.max((g.clientHeight ? g.clientHeight - num(cs.paddingTop) - num(cs.paddingBottom) : 634) - 10, REF_H);      // v160：同上，按标准高度排
        const ai = g.querySelector('.app-icon'), Ih = ai && ai.offsetHeight > 40 ? ai.offsetHeight : 81, Iw = ai && ai.offsetWidth > 40 ? ai.offsetWidth : Math.floor((cw - 24) / 4);
        const pg = wall.page || 0, dock = h.dock || [], hid = h.hidden || [], STEP = Ih + PLATE.top + PLATE.bottom + 6, WTOP = 4;
        h.items = h.items.filter(x => !(x.t === 'w' && /^fx_/.test(x.kind)));      // 手账卡 / 倒数日卡：拿掉
        const icons = h.items.filter(x => (x.t === 'a' || x.t === 'f') && (x.page || 0) === pg && dock.indexOf(x.id) < 0 && hid.indexOf(x.id) < 0);
        // 这一页的图标比别的页少：从最多的那一页，把最后几个挪过来，让每页数量差不多（密一点）
        const isI = (x) => (x.t === 'a' || x.t === 'f') && dock.indexOf(x.id) < 0 && hid.indexOf(x.id) < 0;
        const np = Math.max(h.pages || 1, pg + 1), cnt = (p) => h.items.filter(x => isI(x) && (x.page || 0) === p).length;
        const tot = h.items.filter(isI).length, base = Math.floor(tot / np);
        const wcap = 4 * Math.max(1, Math.floor((H - (WTOP + probeH('art_wall', wall.data, cw) + 12) + 6) / STEP));
        for (let n = 0; !keep && n < 12 && cnt(pg) < base && cnt(pg) < wcap; n++) {
            let best = -1, bc = 0; for (let p = 0; p < np; p++) { if (p !== pg && cnt(p) > bc) { bc = cnt(p); best = p; } }
            if (best < 0 || bc <= cnt(pg) + 1) break;
            const mv = h.items.filter(x => isI(x) && (x.page || 0) === best).pop(); if (!mv) break;
            mv.page = pg; icons.push(mv);
        }
        // v153：墙不够高就等比缩小（最小 50%，居中），保证这一页的图标都放得下、不挤到后面新的一页
        const need = Math.max(1, Math.ceil(icons.length / 4));
        let sc = 1, wH = probeH('art_wall', wall.data, cw);
        while (sc > 0.5 && Math.floor((H - (WTOP + wH + 12) + 6) / STEP) < need) { sc = Math.round((sc - 0.05) * 100) / 100; wH = probeH('art_wall', wall.data, Math.round(cw * sc)); }
        ['gr', 'gc', 'chk', 'pg', 'sw', 'sh'].forEach(k => { delete wall[k]; });
        if (sc < 1) { wall.wpx = Math.round(cw * sc); wall.fx = +((1 - sc) / 2).toFixed(4); } else { delete wall.wpx; wall.fx = 0; }
        wall.fy = WTOP;
        const y0 = WTOP + wH + 12, fit1 = Math.max(1, Math.floor((H - y0 + 6) / STEP)), fitN = Math.max(1, Math.floor((H - TOP + 6) / STEP));
        const putRow = (list, p, y, tag) => list.forEach((it, k) => {
            const x = k * (cw - Iw) / 3;      // 一行最多 4 个，不满的靠左，和上面的格子对齐
            ['gr', 'gc', 'chk', 'sw', 'sh'].forEach(c => { delete it[c]; });
            it.page = p; it.fx = +(x / cw).toFixed(4); it.fy = Math.round(y); it.pg = tag;
        });
        let q = icons.slice(), p = pg, ri = 0, y = y0, cap = fit1;
        while (q.length) {
            if (ri >= cap) { p = p + 1; insertPageAt(h, p); ri = 0; y = TOP; cap = fitN; }      // v159：溢出的图标放到墙后面紧挨着的新页，不再留空页
            putRow(q.splice(0, 4), p, y, 'w' + p + '_' + ri); ri++; y += STEP;
        }
        h.art = h.art || {}; h.art[pg] = 1; h.fxAuto2 = 1; h.hartLay = 4;
        return true;
    }

    /* ---------- 底板：同一小组的图标后面垫一块圆角毛玻璃 ---------- */
    function plates() {
        const g = $('desktopGrid'), dk = $('desktop'); if (!g || !dk || dk.classList.contains('hidden')) return;
        Array.from(g.querySelectorAll('.hart-plate')).forEach(n => n.remove());
        try { if (store.getItem('hartPlate') === '0') return; } catch (e) { }
        let h; try { h = getHome(); } catch (e) { return; }
        const pg = window.homePage || 0, by = {};
        h.items.forEach(i => { if ((i.page || 0) === pg && i.pg) (by[i.pg] = by[i.pg] || []).push(i); });
        Object.keys(by).forEach(key => {
            const els = by[key].map(it => g.querySelector('[data-app="' + it.id + '"],[data-fo="' + it.id + '"]')).filter(n => n && n.offsetWidth && n.style.position === 'absolute');
            if (els.length < 2 || els.length !== by[key].length) return;
            let l = 1e9, t = 1e9, r = -1e9, b = -1e9, sum = 0;
            els.forEach(n => {
                const bg = n.querySelector('.icon-bg'), x0 = n.offsetLeft + (bg ? bg.offsetLeft : 0), x1 = x0 + (bg ? bg.offsetWidth : n.offsetWidth);
                l = Math.min(l, x0); r = Math.max(r, x1); t = Math.min(t, n.offsetTop); b = Math.max(b, n.offsetTop + n.offsetHeight); sum += n.offsetWidth * n.offsetHeight;
            });
            if ((r - l + 2 * PLATE.x) * (b - t) > sum * 2.1) return;      // 被拖开了：不画
            const p = document.createElement('i'); p.className = 'hart-plate';
            p.style.cssText = 'left:' + Math.round(l - PLATE.x) + 'px;top:' + Math.round(t - PLATE.top) + 'px;width:' + Math.round(r - l + 2 * PLATE.x) + 'px;height:' + Math.round(b - t + PLATE.top + PLATE.bottom) + 'px';
            g.appendChild(p);
        });
    }
    function fitDivs() {   // 分割线太长：自动缩小字号，保证一整条都看得见
        Array.from(document.querySelectorAll('#desktopGrid .ad-t, #desktopGrid .ag-div')).forEach(el => {
            el.style.fontSize = ''; const cw = el.clientWidth, sw = el.scrollWidth; if (!(cw > 0) || sw <= cw + 1) return;
            const fs = parseFloat(getComputedStyle(el).fontSize) || 13; el.style.fontSize = Math.max(8, Math.floor(fs * cw / sw * 10 * .98) / 10) + 'px';
        });
    }
    const baseRender = window.renderHome;
    if (typeof baseRender === 'function' && !baseRender.__hart) {
        window.renderHome = function () { const r = baseRender.apply(this, arguments); try { plates(); fitDivs(); } catch (e) { } return r; };
        window.renderHome.__hart = 1;
    }
    const KEYS = ['homeLayout', 'themeMode', 'themeColor', 'homeIconStyle', 'homeWidgetStyle', 'uiSettings'];
    async function applyPreset() {
        if (!(await uiConfirm('把桌面换成「白黑粉」新版面吗？\n每一页放一张小卡片（第 1 页毛玻璃卡、第 2 页明信片），图标四个一组垫上圆角底板，页面不用上下滑。你自己放的别的小组件会挪到最后一页。不喜欢可以点「恢复套用前的样子」。'))) return;
        try { const b = {}; KEYS.forEach(k => { b[k] = store.getItem(k); }); store.setItem('homeLayoutBackup', JSON.stringify(b)); } catch (e) { }
        try { setTheme('mpb'); } catch (e) { }
        settle();
        uiAlert('换好啦～左右滑动看每一页，点组件就能改图改字');
    }
    function undo() {
        let b = null; try { b = JSON.parse(store.getItem('homeLayoutBackup') || 'null'); } catch (e) { }
        if (!b) { uiAlert('还没有可以恢复的旧样子（要先点过「一键套用」）'); return; }
        KEYS.forEach(k => { try { if (b[k] == null) store.removeItem(k); else store.setItem(k, b[k]); } catch (e) { } });
        try { applyMode(store.getItem('themeMode') || 'cream'); setAccent(store.getItem('themeColor') || THEMES.cream); } catch (e) { }
        try { applyUI(); } catch (e) { } try { renderUIControls(); } catch (e) { }
        try { store.removeItem('homeLayoutBackup'); } catch (e) { }
        renderHome(); try { renderHomeEdit(); } catch (e) { } try { markStyle(); } catch (e) { }
        uiAlert('已经恢复到套用之前的样子');
    }
    document.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('#hartApply,#hartUndo,#hartPlateBtn'); if (!b) return;
        if (b.id === 'hartPlateBtn') { const off = store.getItem('hartPlate') === '0'; store.setItem('hartPlate', off ? '1' : '0'); syncPlateBtn(); renderHome(); return; }
        if (b.id === 'hartApply') applyPreset(); else undo();
    });

    function syncPlateBtn() { const b = $('hartPlateBtn'); if (b) b.textContent = store.getItem('hartPlate') === '0' ? '▢ 图标底板：已关（点我打开）' : '▣ 图标底板：已开（点我关掉）'; }
    setTimeout(syncPlateBtn, 800);
    function settle() {
        try {
            const h = getHome(); arrange(h); saveHome(h);
            window.homePage = 0; renderHome(); try { renderHomeEdit(); } catch (e) { }
        } catch (e) { console.warn('hart settle', e); }
    }

    function fixShellPositions() {
        try {
            const h = getHome();
            if (h.hartFix || !h.items.some(x => x.t === 'w' && isArt(x.kind))) return false;
            h.hartFix = 1; h.items.forEach(wipe); saveHome(h); return true;
        } catch (e) { return false; }
    }

    // v113 新排版：以前套用过 / 默认就是白黑粉桌面的人，第一次打开自动换成新排版一次（旧样子会备份在 homeLayoutBeforeBento）
    function needBento() {
        try { const h = getHome(); return !(h.hartLay >= 3) && h.items.some(x => x.t === 'w' && isArt(x.kind)); } catch (e) { return false; }
    }
    function whenVisible(fn, tries) {
        const g = $('desktopGrid'), dk = $('desktop');
        if (g && dk && !dk.classList.contains('hidden') && g.clientWidth > 100 && g.clientHeight > 200) { fn(); return; }
        if (tries > 150) return; setTimeout(() => whenVisible(fn, (tries || 0) + 1), 700);
    }

    window.HART = { arrange: arrange, arrangeWall: arrangeWall, settle: settle, html: html, click: click, edit: edit, add: add, applyPreset: applyPreset, undo: undo, DIVS: DIVS, FACES: FACES, plates: plates };
    // 默认桌面里的新组件在这个文件加载之前画的是空壳，加载完补画一次
    const fresh = fixShellPositions();
    const mig = !fresh && needBento();
    setTimeout(() => { try { renderHome(); } catch (e) { } if (fresh) setTimeout(settle, 200); }, 0);
    if (mig) whenVisible(() => {
        try {
            const h = getHome(); if (h.hartLay >= 3) return;
            store.setItem('homeLayoutBeforeWall', JSON.stringify(h));                               // 旧桌面先备份一份，想找回照片堆叠可以从这里找
            h.items = h.items.filter(x => !(x.t === 'w' && x.kind === 'stack')); saveHome(h);       // 第三页旧的拍立得堆叠换成新的挂夹拍立得墙
        } catch (e) { }
        settle();
    }, 0);
    // v133：已经是 v130~v132 排版的桌面（hartLay 3）：第一次打开，把第 3 页重排成「顶部拍立得 + 下面图标」，旧样子备份在 homeLayoutBeforeP3
    if (!fresh && !mig) whenVisible(() => {
        try {
            const h = getHome(); if (h.hartLay !== 3 || !h.items.some(x => x.t === 'w' && x.kind === 'art_wall')) return;
            store.setItem('homeLayoutBeforeP3', JSON.stringify(h));
            if (arrangeWall(h)) saveHome(h);
            renderHome(); try { renderHomeEdit(); } catch (e) { }
        } catch (e) { console.warn('hart wall page', e); }
    }, 0);
    // v153：以前在窗口较矮的地方（App 内置浏览器等）打开过，图标被挤到后面新的一页：这里一次性搬回墙那一页，墙自动缩小让它们放得下。旧样子备份在 homeLayoutBeforeFit
    if (!fresh && !mig) whenVisible(() => {
        try {
            const h = getHome(), wall = h.items.find(x => x.t === 'w' && x.kind === 'art_wall');
            if (h.hartLay !== 4 || h.hartFit || !wall) return;
            h.hartFit = 1; const pg = wall.page || 0;
            const back = h.items.filter(x => (x.t === 'a' || x.t === 'f') && (x.page || 0) > pg && /^w\d+_\d+$/.test(x.pg || ''));
            if (!back.length) { saveHome(h); return; }
            store.setItem('homeLayoutBeforeFit', JSON.stringify(h));
            back.forEach(x => { x.page = pg; });
            if (arrangeWall(h, true)) { while (h.pages > pg + 1 && !h.items.some(x => (x.page || 0) === h.pages - 1)) h.pages--; saveHome(h); }
            renderHome(); try { renderHomeEdit(); } catch (e) { }
        } catch (e) { console.warn('hart fit', e); }
    }, 0);
    // v158/v159：第 4 页的图标并回第 3 页（拍立得墙那一页），墙恢复成整行宽（以前被缩成一半），第 4 页空了就删掉。
    // 只做一次（h.p3m158）；旧样子备份在 homeLayoutBeforeP4。等窗口大小稳定、字体到位后再量，不会按「还没长好」的尺寸排。
    function stable(fn, tries) {
        tries = tries || 0; const g = $('desktopGrid'), dk = $('desktop');
        if (!(g && dk && !dk.classList.contains('hidden') && g.clientWidth > 100 && g.clientHeight > 200)) { if (tries < 200) setTimeout(() => stable(fn, tries + 1), 600); return; }
        const sig = g.clientWidth + 'x' + g.clientHeight;
        setTimeout(() => {
            if (g.clientWidth + 'x' + g.clientHeight !== sig && tries < 200) { stable(fn, tries + 1); return; }
            if (g.clientHeight < 560 && tries < 40) { stable(fn, tries + 1); return; }      // 窗口还很矮（浏览器工具栏没收起来）：再等等，别按矮窗口排
            const go = () => setTimeout(fn, 150);
            if (document.fonts && document.fonts.ready) document.fonts.ready.then(go, go); else go();
        }, 500);
    }
    /* v159：把「多出来的页」里的图标并回墙那一页。可以重复执行（没东西可搬就什么也不做），所以不会再像 v158 那样一次不满足就永远放弃。
       搬谁：墙后面任意一页上、被排版排出去的图标（pg 标记是 w数字_数字），再加上紧挨着墙的下一页里只有几个图标的情况。
       墙：每次都按现在的窗口重新算，放得下就是整行宽。 */
    function mergeP4(manual) {
        const h = getHome(), wall = h.items.find(x => x.t === 'w' && x.kind === 'art_wall');
        if (!wall) return manual ? '这个桌面里没有「挂夹拍立得墙」，没有可以并的页' : '';
        const pg = wall.page || 0, dock = h.dock || [], hid = h.hidden || [];
        const isI = (x) => (x.t === 'a' || x.t === 'f') && dock.indexOf(x.id) < 0 && hid.indexOf(x.id) < 0;
        const nxt = h.items.filter(x => (x.page || 0) === pg + 1), nxtIcons = nxt.filter(isI);
        const nxtSmall = nxt.length > 0 && nxt.every(isI) && nxtIcons.length <= 4;
        const mv = h.items.filter(x => isI(x) && (x.page || 0) > pg && (/^w\d+_\d+$/.test(x.pg || '') || (nxtSmall && (x.page || 0) === pg + 1)));
        if (!mv.length) { const n = h.pages; dropEmptyAfter(h, pg); if (h.pages !== n) { saveHome(h); renderHome(); try { renderHomeEdit(); } catch (e) { } } return manual ? '没有找到需要并回来的图标' : ''; }
        try { store.setItem('homeLayoutBeforeP4', JSON.stringify(h)); } catch (e) { }
        h.items = h.items.filter(x => mv.indexOf(x) < 0);
        let at = -1; h.items.forEach((x, i) => { if ((x.page || 0) === pg) at = i; });
        mv.forEach(x => { x.page = pg; ['fx', 'fy', 'gr', 'gc', 'chk', 'sw', 'sh', 'pg'].forEach(k => { delete x[k]; }); });
        h.items.splice(at + 1, 0, ...mv);
        delete wall.wpx; delete wall.sk; h.hartFit = 1; h.hartLay = 4;
        if (!arrangeWall(h, true)) { h.items = h.items.slice(); return manual ? '现在量不到桌面尺寸，等桌面显示出来再试一次' : ''; }
        dropEmptyAfter(h, pg);
        h.art = h.art || {}; h.art[pg] = 1;
        if ((window.homePage || 0) >= h.pages) window.homePage = h.pages - 1;
        saveHome(h); renderHome(); try { renderHomeEdit(); } catch (e) { }
        return '已经把 ' + mv.length + ' 个图标并回第 ' + (pg + 1) + ' 页';
    }
    /* v160：墙那一页按标准高度重排一次（清掉以前在矮窗口里存下的「缩小的墙」和被挤出去的图标位置） */
    function relayWall() {
        const h = getHome(), wall = h.items.find(x => x.t === 'w' && x.kind === 'art_wall'); if (!wall) return false;
        const pg = wall.page || 0;
        try { store.setItem('homeLayoutBeforeP160', JSON.stringify(h)); } catch (e) { }
        h.items.forEach(x => { if ((x.t === 'a' || x.t === 'f') && (x.page || 0) === pg) { ['fx', 'fy', 'gr', 'gc', 'chk', 'sw', 'sh', 'pg'].forEach(k => { delete x[k]; }); } });
        delete wall.wpx; delete wall.sk; h.hartLay = 4; h.hartFit = 1;
        if (!arrangeWall(h, true)) return false;
        dropEmptyAfter(h, pg); h.art = h.art || {}; h.art[pg] = 1;
        if ((window.homePage || 0) >= h.pages) window.homePage = h.pages - 1;
        saveHome(h); renderHome(); try { renderHomeEdit(); } catch (e) { }
        return true;
    }
    /* v159：第一页修复。旧版本把几个图标记在了同一个位置（叠在一起，看上去只剩一个），把叠住的清掉位置，让它们重新排进空格子 */
    function fixStack0() {
        const h = getHome(), dock = h.dock || [], hid = h.hidden || [];
        const ic = h.items.filter(x => (x.t === 'a' || x.t === 'f') && (x.page || 0) === 0 && dock.indexOf(x.id) < 0 && hid.indexOf(x.id) < 0 && x.fx != null && x.fy != null);
        const bad = []; ic.forEach((a, i) => { for (let j = 0; j < i; j++) { const b = ic[j]; if (Math.abs(a.fx - b.fx) < 0.05 && Math.abs(a.fy - b.fy) < 30) { bad.push(a); break; } } });
        if (!bad.length) return 0;
        try { store.setItem('homeLayoutBeforeStack', JSON.stringify(h)); } catch (e) { }
        bad.forEach(x => { ['fx', 'fy', 'chk', 'pg'].forEach(k => { delete x[k]; }); });
        saveHome(h); renderHome(); return bad.length;
    }
    window.HART.mergeNow = function () { try { const m = mergeP4(true); relayWall(); fixStack0(); uiAlert(m && !/^没有/.test(m) ? m : '第 3 页已经重新排好了'); } catch (e) { uiAlert('没成功：' + e.message); } };
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#hartMerge')) window.HART.mergeNow(); });
    if (!fresh && !mig) stable(() => {
        try { const h = getHome(); if (!h.p3m160) { h.p3m160 = 1; h.p3m159 = 1; saveHome(h); mergeP4(false); relayWall(); } } catch (e) { console.warn('hart mergeP4', e); }
        try { if (!getHome().p1m159) { const h = getHome(); h.p1m159 = 1; saveHome(h); fixStack0(); } } catch (e) { console.warn('hart fixStack0', e); }
    });
})();
