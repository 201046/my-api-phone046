/* drama.js —— 「剧场」：独立的线下剧情 app（v1）
 *
 * 和聊天里的「线下」开关互不影响：
 *   聊天里的线下 = 聊着聊着在同一条时间线上「见个面」，轻量；
 *   剧场         = 一场一场独立的戏：有场景、事件、版式美化、前情提要、章节、历史记录。
 *
 * 记忆三选一（每场戏开始时选，进行中也能改）：
 *   rw   连接聊天记忆，结束本章时把小结写回 TA 的「近期记忆册」（标【线下】）
 *   ro   连接聊天记忆，但只读，不改动聊天记忆
 *   none 完全独立（平行时空）：只带角色卡 + 世界书 + 我的人设，不知道聊过什么
 *
 * 数据：drmForm 开场草稿｜drmCfg 外观与行为｜drmLib 自定义素材｜drmIdx 历史索引｜drmS:<id> 每一场的完整内容｜drmQuotes 摘录
 * 依赖主程序里已有的：store / getChar / getChars / saveChars / mainChars / buildCharacterCard / chatCompletion /
 *   uiAlert / uiConfirm / uiPrompt / escapeHtml / copyText / openApp / goHome / HOME_APPS / allApps / GLYPH
 *   可选：Mind.memBlock / Mind.clean / userCard / userFor / myGenderInfo / charGenderInfo / timeContext
 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id), esc = (s) => escapeHtml(String(s == null ? '' : s));
    const KP = 'drmFxImgs', KB = 'drmBgImg', KF = 'drmForm', KC = 'drmCfg', KI = 'drmIdx', KL = 'drmLib', KQ = 'drmQuotes', KS = 'drmS:';
    const uid = (p) => (p || 'd') + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const p2 = (n) => String(n).padStart(2, '0');
    function jget(k, d) { try { const v = JSON.parse(store.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
    function jset(k, v) { try { store.setItem(k, JSON.stringify(v)); return true; } catch (e) { uiAlert('保存失败，空间不够了'); return false; } }
    const clone = (o) => JSON.parse(JSON.stringify(o));
    const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
    function fmtT(ts) { const d = new Date(ts), n = new Date(); return (d.toDateString() === n.toDateString() ? '今天 ' : (d.getMonth() + 1) + '月' + d.getDate() + '日 ') + p2(d.getHours()) + ':' + p2(d.getMinutes()); }

    /* ================= 素材库（内置） ================= */
    // [id, 名称, 印章字, 场景描述, 三色渐变, 特效]
    const SCENES = [
        ['cafe', '咖啡店', '咖', '午后的咖啡店，磨豆声、奶泡，和靠窗的位置', ['#f4e3cf', '#d9b48f', '#8a5a3c'], 'dust'],
        ['bus', '雨天站台', '雨', '雨幕里的公交站台，伞不够大，灯光湿漉漉的', ['#c9d6df', '#8fa6b8', '#4f6577'], 'rain'],
        ['sea', '海边', '海', '傍晚的海边，风里有盐味，浪一遍遍漫上来', ['#cfe8f5', '#7fb7da', '#3f7fae'], 'bubble'],
        ['store', '深夜便利店', '夜', '凌晨的便利店，冷柜嗡嗡响，玻璃上映着人影', ['#2a3358', '#3d4c8a', '#6c7fd1'], 'star'],
        ['lib', '图书馆', '书', '安静的阅览室，翻页声和阳光里浮动的灰尘', ['#f3ecd8', '#d8c9a3', '#a58f5f'], 'dust'],
        ['roof', '天台', '台', '晚霞快烧完的天台，风很大，城市在脚下一盏盏亮起来', ['#ffd6b8', '#f09aa5', '#7a6bb5'], 'star'],
        ['park', '游乐园', '乐', '摩天轮、棉花糖和排不完的队', ['#ffe0f0', '#ffb3d4', '#9fd4ff'], 'bubble'],
        ['home', 'TA 的家', '家', 'TA 家里：拖鞋、暖灯，和属于 TA 的气味', ['#ffe7cc', '#f7c08a', '#c98550'], 'dust'],
        ['snow', '雪夜街头', '雪', '落雪的夜路，路灯下的雪花一粒一粒', ['#e5ecf7', '#b7c8e6', '#6f86b8'], 'snow'],
        ['sakura', '樱花道', '樱', '满树的樱，风一吹就是一场粉色的雪', ['#ffe4ec', '#ffb7cb', '#e98aa9'], 'petal'],
        ['fest', '夏夜祭', '祭', '灯笼、金鱼、烟火前的人群，萤火在草丛里', ['#2b2147', '#5a3a7a', '#e4857a'], 'firefly'],
        ['school', '黄昏教室', '校', '放学后的教室，粉笔灰和夕阳斜在课桌上', ['#ffe8b8', '#f5b97a', '#b8704c'], 'leaf'],
        ['alley', '老城旧巷', '巷', '青石板、旧招牌，和不知谁家飘出来的饭香', ['#e8dccb', '#bfa88a', '#7d6a55'], 'leaf'],
        ['cabin', '山间小屋', '山', '山里的木屋，壁炉噼啪响，窗外是雾', ['#dfe8d6', '#a3bd91', '#5d7b4f'], 'firefly'],
        ['ward', '病房', '医', '消毒水味很淡，窗帘拉了一半，输液管滴答', ['#e6f2ef', '#b5d8d0', '#78aaa0'], 'dust'],
        ['train', '夜行列车', '途', '车轮声、窗外掠过的灯火，和对面的座位', ['#1f2a44', '#3a4f7a', '#c98a6a'], 'star'],
        ['court', '古风庭院', '庭', '回廊、池塘、檐角的风铃，落花浮在水面', ['#e9efe0', '#b8cfa8', '#6b8f6a'], 'petal'],
        ['blank', '不指定', '白', '没有预设的场景，由 TA 按人设自然安排', ['#f1f1f3', '#d7d7de', '#a4a4b4'], 'none']
    ].map((a) => ({ id: a[0], name: a[1], seal: a[2], desc: a[3], pal: a[4], fx: a[5] }));
    const FXS = [['none', '无'], ['dust', '微尘'], ['rain', '雨'], ['snow', '雪'], ['petal', '花瓣'], ['star', '星'], ['firefly', '萤火'], ['leaf', '落叶'], ['bubble', '气泡']];
    const EVENTS = [
        ['日常', ['偶然遇见', '一起吃饭', '一起做饭', '陪我逛街', '一起看电影', '一起熬夜', '雨天没带伞', '迷路了', '突然停电', '帮我搬家']],
        ['心动', ['约会', '生日惊喜', '告白前夜', '久别重逢', '送我回家', '一起看日出', '一起数星星', '借我靠一下']],
        ['冲突', ['吵架后和好', '误会解开', '我生气了', 'TA 吃醋了', '冷战之后']],
        ['照顾', ['我生病了', 'TA 生病了', '我受伤了', '我喝醉了', '我心情不好']],
        ['特别', ['第一次见面', '旅行', '纪念日', '等一个人', '送别', '意外的消息']]
    ];
    const WEATHER = ['晴', '多云', '小雨', '暴雨', '下雪', '大雾', '大风', '闷热', '微凉'];
    const SEASON = ['春', '夏', '秋', '冬'];
    const REL = ['按聊天里的关系', '初识', '朋友', '暧昧', '恋人', '热恋', '同居', '老夫老妻', '冷战中', '和好之后'];
    const STYLES = [['小说细腻', '细腻的中文小说笔触：动作、神态、语气、环境与内心交织'], ['轻小说', '日系轻小说风格：节奏轻快，内心吐槽和灵动的对白多一些'], ['电影分镜', '电影分镜式：像镜头一样描写，画面感强，克制抒情'], ['剧本式', '剧本式：用（舞台提示）加台词呈现，但要写清谁在说、在做什么'], ['散文诗意', '散文诗意：意象丰富，语句有韵律，情绪含蓄'], ['口语白描', '口语白描：像朋友讲故事，短句多，不堆砌辞藻']];
    const POVS = [['first', '第一人称（TA 的「我」）'], ['third_ta', '第三人称·跟着 TA'], ['omni', '第三人称·旁白']];
    const TONES = ['温柔', '甜', '克制', '热烈', '搞笑', '治愈', '暧昧拉扯', '心酸', '悬疑', '浪漫', '轻松', '安静'];
    const LENS = [['s', '短', '约 80~160 字'], ['m', '中', '约 150~350 字'], ['l', '长', '约 350~700 字'], ['x', '超长', '约 700~1200 字'], ['c', '自定义', '']];
    const LV = { low: '少', mid: '适中', high: '多' };
    const INTIM = [['清水', '只有友情与关心，没有任何亲密接触'], ['暧昧', '心动、脸红、不经意的肢体小接触（碰手、靠近、对视）'], ['亲昵', '可以有拥抱、牵手、轻吻等含蓄的亲昵，更进一步用留白或转场带过'], ['自定义', '你自己写：想要什么样的亲密氛围、写到哪一步为止']];
    const QUOTES = ['「」', '“”', '『』'];
    const FIELDS = ['时间', '地点', '天气', 'TA 在做什么', 'TA 的心情', 'TA 的心跳', '好感度', '气氛', 'TA 的穿着', 'TA 手里拿着', 'TA 的小心思'];
    const SKINS = [['mist', '韩系素净'], ['follow', '跟随主题'], ['book', '旧书页'], ['letter', '信纸'], ['diary', '手账'], ['ink', '水墨'], ['film', '电影'], ['night', '夜幕'], ['glass', '毛玻璃']];
    const FONTS = [['inherit', '跟随手机字体', ''], ['song', '宋体', '"Songti SC","STSong","Noto Serif SC","SimSun",serif'], ['kai', '楷体', '"Kaiti SC","STKaiti","KaiTi","Noto Serif SC",serif'], ['fang', '仿宋', '"STFangsong","FangSong","Songti SC",serif'], ['xing', '行楷', '"Xingkai SC","STXingkai","Kaiti SC",cursive'], ['hand', '手札体', '"Hannotate SC","Yuppy SC","Kaiti SC",cursive'], ['yuan', '圆体', '"Yuanti SC","Hiragino Maru Gothic ProN",sans-serif'], ['custom', '自己填', '']];
    const MEMS = [['rw', '连接聊天记忆 · 写回', 'TA 记得你们聊过的事；结束本章时，小结会存进 TA 的近期记忆册（标【线下】）'], ['ro', '连接聊天记忆 · 只读', 'TA 记得聊天，但这场戏不会改动任何聊天记忆'], ['none', '完全独立 · 平行时空', 'TA 只带人设和世界书，不知道你们聊过什么，演完也不留痕迹']];

    /* ================= 默认值与状态 ================= */
    const DEF_CFG = {
        v: 6, skin: 'mist', frame: 'auto', rad: 8, fw: 0.5, fo: 55, nm: 'tag', me: 'right', pw: 100, uframe: 'bubble', unm: 'top', ufw: 1, urad: 10, ufo: 55, uink: '', uml: 14, ual: 'left', kbl: 0, ps: 0.75, ls: 0, dqs: 'auto',
        font: 'inherit', fontCustom: '', size: 15, lh: 1.95, indent: true, drop: false, fade: true,
        bgm: 'solid', bgc: '#ebe8e4', bgc2: '#dcd8d3', bga: 160, bgblur: 0, bgLum: 0.3, dim: 0, dimc: 'dark', sat: 0.5, empty: 'mini', fx: false, fxm: 'scene', fxd: 16, fxs: 1, fxz: 1, fxo: 0.7, fxw: 0, fxc: '', fxsym: '♡ ✧ ⋆ ˚', fxv: 'fall', fdt: 0.32, card: 'chip', ins: 22,
        ink: '', dq: '', act: '', paper: '', align: 'justify', temp: 1, keep: 16, autoSum: true, optSend: false, optOpen: false,
        deco: { on: true, pack: 'heart', mode: 'rand', wrap: 'none', head: true, tail: false, brk: true, corner: false, busy: true, pool: [] },
        quick: ['沉默地看着 TA', '点点头', '靠近一点', '先不说话，等 TA 开口', '换个话题']
    };
    const DEF_FORM = {
        charId: '', cast: [], castRel: '', castMode: '自然分配', mem: 'rw', recent: 12, scene: 'cafe', tmpScene: null, sceneNote: '', event: '', eventFree: '',
        timeMode: 'real', timeText: '', weather: '', season: '', rel: '按聊天里的关系', myRole: '', npc: '',
        pov: 'first', style: '小说细腻', len: 'm', lenNum: 300, tones: [], dia: 'mid', inner: 'mid', env: 'mid', intim: '暧昧', quote: '「」',
        must: '', avoid: '', rules: '', intimCustom: '', opener: 'ta', title: '',
        status: true, fields: ['时间', '地点', '天气', 'TA 在做什么', 'TA 的心情'], opts: true, optN: 3
    };
    let cfg = (function () {
        const o = jget(KC, {}), d = clone(DEF_CFG);
        if ((o.v || 0) < 2) { ['font', 'fontCustom', 'size', 'lh', 'indent', 'quick', 'keep', 'temp', 'autoSum', 'optSend'].forEach((k) => { if (o[k] !== undefined) d[k] = o[k]; }); return d; }
        const c = Object.assign(d, o); c.deco = Object.assign({}, DEF_CFG.deco, o.deco || {}); if ((o.v || 0) < 3) c.fx = false; if ((o.v || 0) < 4 && (!o.card || o.card === 'soft')) c.card = 'chip';
        if ((o.v || 0) < 5) { c.pw = (+o.pw || 640) <= 520 ? 78 : 100; if (+c.fw === 1.5) c.fw = 2; c.ufw = Math.max(0.5, +c.fw || 1); c.urad = c.rad; c.ufo = c.fo; c.unm = o.nm === 'none' ? 'none' : 'top'; }
        if ((o.v || 0) < 6) { c.align = 'justify'; if (!o.uframe || o.uframe === 'auto') c.uframe = 'bubble'; }
        if ((o.v || 0) < 7) c.align = 'justify';   // v103：正文自动对齐（两端对齐），整块是方的
        c.v = 7; return c;
    })();
    let bgImg = jget(KB, ''), fxImgs = jget(KP, []); if (!Array.isArray(fxImgs)) fxImgs = [];
    let form = Object.assign({}, clone(DEF_FORM), jget(KF, {}));
    let lib = Object.assign({ scenes: [], chips: {}, presets: [] }, jget(KL, {}));
    let idx = jget(KI, []);
    const SC = new Map();
    function fixShape() {
        if (!Array.isArray(form.cast)) form.cast = [];
        ['tones', 'fields'].forEach((k) => { if (!Array.isArray(form[k])) form[k] = clone(DEF_FORM[k]); });
        if (!Array.isArray(cfg.quick)) cfg.quick = clone(DEF_CFG.quick);
        if (!Array.isArray(lib.scenes)) lib.scenes = []; if (!Array.isArray(lib.evGroups)) lib.evGroups = []; if (!Array.isArray(lib.themes)) lib.themes = []; if (!cfg.deco || typeof cfg.deco !== 'object') cfg.deco = clone(DEF_CFG.deco); if (!Array.isArray(cfg.deco.pool)) cfg.deco.pool = []; if (!lib.chips || typeof lib.chips !== 'object') lib.chips = {}; if (!Array.isArray(lib.presets)) lib.presets = [];
        if (!Array.isArray(idx)) idx = [];
    }
    fixShape();
    const saveForm = () => jset(KF, form), saveCfg = () => jset(KC, cfg), saveLib = () => jset(KL, lib), saveIdx = () => jset(KI, idx);
    let view = 'new', cur = null, busy = 0, token = 0, busyS = null;

    /* ================= 场景 / 会话 ================= */
    const allScenes = () => SCENES.concat(lib.scenes || []);
    function sceneOf(f) {
        let sc = f.scene === 'tmp' && f.tmpScene ? f.tmpScene : allScenes().find((x) => x.id === f.scene);
        sc = Object.assign({}, sc || SCENES[0]);
        if (f.sceneNote && String(f.sceneNote).trim()) sc.note = String(f.sceneNote).trim();
        if (!Array.isArray(sc.pal) || sc.pal.length < 3) sc.pal = SCENES[0].pal;
        return sc;
    }
    const evText = (f) => f.event || clip(f.eventFree, 10);
    function metaOf(s) { return { id: s.id, title: s.title, charId: s.charId, charName: s.charName, scene: s.scene.name, seal: s.scene.seal, pal: s.scene.pal, mem: s.setup.mem, n: s.turns.length, upd: s.upd, created: s.created, pin: !!s.pin, ch: (s.chapters || []).length }; }
    function loadS(id) { if (SC.has(id)) return SC.get(id); const s = jget(KS + id, null); if (s) { s.turns = s.turns || []; s.chapters = s.chapters || []; SC.set(id, s); } return s; }
    function saveS(s) {
        s.upd = Date.now(); SC.set(s.id, s); jset(KS + s.id, s);
        const m = metaOf(s), i = idx.findIndex((x) => x.id === s.id); if (i >= 0) idx[i] = m; else idx.unshift(m); saveIdx();
    }
    function delS(id) { try { store.removeItem(KS + id); } catch (e) { } SC.delete(id); idx = idx.filter((x) => x.id !== id); saveIdx(); }
    function newSession(f) {
        const c = getChar(f.charId), sc = sceneOf(f); f = clone(f); f.cast = (f.cast || []).filter((id) => id !== f.charId && getChar(id)).slice(0, 3);
        const nm = [c.name].concat(f.cast.map((id) => getChar(id).name)).join('、');
        return { id: uid('s'), title: String(f.title || '').trim() || (sc.name + (evText(f) ? ' · ' + evText(f) : '')), charId: c.id, charName: nm, created: Date.now(), upd: Date.now(), setup: clone(f), scene: sc, turns: [], summary: '', sumUpTo: 0, chStart: 0, chapters: [], pin: false };
    }

    /* ================= 外观 ================= */
    const lumOf = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); if (!m) return 0.8; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
    function fontStack() {
        if (cfg.font === 'custom') { const v = String(cfg.fontCustom || '').replace(/[;{}<>\\]/g, '').trim(); return v ? v + ',serif' : ''; }
        const f = FONTS.find((x) => x[0] === cfg.font) || FONTS[1]; return f[2];
    }
    const effFrame = () => cfg.frame === 'auto' ? (cfg.skin === 'mist' ? 'plain' : 'auto') : cfg.frame;
    function applyBg(el) {
        if (!el) return; const d = el.dataset, set = (k, v) => { if (v === '' || v == null) el.style.removeProperty(k); else el.style.setProperty(k, v); };
        d.bgm = cfg.bgm; set('--bgc', cfg.bgc); set('--bgc2', cfg.bgc2); set('--bga', String(cfg.bga)); set('--blur', cfg.bgblur + 'px'); set('--dim', String(cfg.dim / 100)); set('--dimc', cfg.dimc === 'light' ? '255,255,255' : '0,0,0'); set('--sat', String(cfg.sat));
        set('--bgimg', cfg.bgm === 'image' && bgImg ? 'url("' + bgImg + '")' : '');
        const l = cfg.bgm === 'solid' ? lumOf(cfg.bgc) : cfg.bgm === 'grad' ? (lumOf(cfg.bgc) + lumOf(cfg.bgc2)) / 2 : cfg.bgm === 'none' ? 0.9 : cfg.bgm === 'image' ? (cfg.dimc === 'light' ? (+cfg.bgLum || 0.3) + (1 - (+cfg.bgLum || 0.3)) * cfg.dim / 100 : (+cfg.bgLum || 0.3) * (1 - cfg.dim / 100)) : 0.6;
        d.lum = l > 0.55 ? 'l' : 'd';
    }
    function applyLook(el) {
        if (!el) return; const set = (k, v) => { if (v === '' || v == null) el.style.removeProperty(k); else el.style.setProperty(k, v); }, d = el.dataset;
        d.skin = cfg.skin; d.frame = effFrame(); d.nm = cfg.nm; d.me = cfg.me; d.dqs = cfg.dqs === 'auto' ? '' : cfg.dqs;
        if (cfg.uframe && cfg.uframe !== 'auto') d.uframe = cfg.uframe; else delete d.uframe;
        d.unm = cfg.unm; d.uml = '1'; if (cfg.ual === 'right') d.ual = 'right'; else delete d.ual; if (cfg.uink) d.uink = '1'; else delete d.uink;
        d.indent = cfg.indent ? '1' : '0'; d.drop = cfg.drop ? '1' : '0'; d.fade = cfg.fade ? '1' : '0'; d.align = cfg.align;
        set('--fs', cfg.size + 'px'); set('--lh', String(cfg.lh)); set('--ff', fontStack()); el.classList.toggle('ownfont', !!fontStack());
        set('--ink', cfg.ink); set('--dq', cfg.dq); set('--act', cfg.act); set('--paper', cfg.paper);
        set('--fdt', cfg.fdt + 's'); set('--rad', cfg.rad + 'px'); set('--fw', cfg.fw + 'px'); set('--fop', cfg.fo + '%'); set('--ls', cfg.ls + 'em'); set('--pw', (Math.min(100, Math.max(50, +cfg.pw || 100))) + '%');
        set('--ufw', cfg.ufw + 'px'); set('--urad', cfg.urad + 'px'); set('--ufo', cfg.ufo + '%'); set('--ufp', (cfg.ufo * 0.2).toFixed(1) + '%'); set('--ufq', (cfg.ufo * 0.38).toFixed(1) + '%'); set('--uml', cfg.uml + '%'); set('--uink', cfg.uink); set('--ins', (parseFloat(cfg.ins) || 0) + 'px'); set('--ps', cfg.ps + 'em');
        applyBg(el);
    }
    function applyScene(el, sc) {
        if (!el || !sc) return; const p = sc.pal || SCENES[0].pal;
        el.style.setProperty('--p1', p[0]); el.style.setProperty('--p2', p[1]); el.style.setProperty('--p3', p[2]); applyBg(el);
        if (cfg.bgm === 'scene') el.dataset.lum = (lumOf(p[1]) * 0.7 + 0.3 * 0.95) > 0.55 ? 'l' : 'd';
    }
    function applyApp() { document.documentElement.style.setProperty('--drm-lift', (Math.max(0, Math.min(120, +cfg.kbl || 0))) + 'px'); const a = $('dramaApp'); if (!a) return; a.style.setProperty('--sat', String(cfg.sat)); a.dataset.card = cfg.card; }
    const normKind = (k) => (k === 'img' && !fxImgs.length ? 'sym' : k);
    function fxHtml(kind) {
        kind = normKind(kind); if (!kind || kind === 'none') return '';
        const base = kind === 'rain' ? 26 : kind === 'star' ? 30 : 16, n = Math.max(2, Math.min(70, Math.round(base * (+cfg.fxd || 16) / 16))), sp = Math.max(0.2, +cfg.fxs || 1), z = +cfg.fxz || 1;
        const raw = String(cfg.fxsym || ''), syms = (raw.indexOf('\n') >= 0 ? raw.split('\n') : raw.split(/\s+/)).map((x) => x.trim()).filter(Boolean); let h = '';
        for (let i = 0; i < n; i++) {
            const dur = (kind === 'rain' ? 0.9 + Math.random() * 0.9 : 7 + Math.random() * 9) / sp, g = kind === 'sym' ? esc(syms.length ? syms[Math.floor(Math.random() * syms.length)] : '♡') : kind === 'img' ? '<img alt="" draggable="false" src="' + fxImgs[Math.floor(Math.random() * fxImgs.length)].url + '">' : '';
            h += '<i style="--x:' + (Math.random() * 100).toFixed(1) + '%;--y:' + (Math.random() * 100).toFixed(1) + '%;--d:' + dur.toFixed(1) + 's;--dl:-' + (Math.random() * 12 / sp).toFixed(1) + 's;--s:' + ((0.55 + Math.random() * 0.9) * z).toFixed(2) + '">' + g + '</i>';
        }
        return h;
    }
    function paintFx(el, kind) {
        if (!el) return; kind = normKind(kind); const sig = [kind, cfg.fxd, cfg.fxs, cfg.fxz, cfg.fxsym, fxImgs.map((x) => x.id).join(',')].join('|');
        if (el.dataset.sig !== sig) { el.innerHTML = fxHtml(kind); el.dataset.sig = sig; }
        el.dataset.fx = kind; el.dataset.mv = cfg.fxv; el.classList.toggle('has-c', !!cfg.fxc);
        el.style.setProperty('--fxo', String(cfg.fxo)); el.style.setProperty('--wx', (+cfg.fxw || 0) + 'px');
        if (cfg.fxc) el.style.setProperty('--fxc', cfg.fxc); else el.style.removeProperty('--fxc');
    }
    function fxKind(sc) { if (!cfg.fx) return 'none'; return !cfg.fxm || cfg.fxm === 'scene' ? (sc && sc.fx) || 'none' : cfg.fxm; }

    /* ================= 颜文字 / 符号装饰 ================= */
    const DECOS = {
        heart: ['⁺˚.♡', '˖°♡', '♡·˖˚', '♡*.+˚', '˚₊·♡', '₊˚⊹♡', '⋆｡°♡', '♡ ˖ ࣪', '𐙚 ♡', '·˚ ༘♡'],
        star: ['✧˖°', '⋆˚✿˖°', '✦ ₊ ˚', '₊˚✧', '˖ ݁✧', '⋆｡˚✩', '⁺₊✧', '✶ ‧₊˚', '˚₊‧✦', '·✧ ₊'],
        pet: ['ᐢ..ᐢ', '₍ᐢ.ˬ.ᐢ₎', '૮ ˶ᵔ ᵕ ᵔ˶ ა', '₍˄·͈༝·͈˄₎', 'ᓚᘏᗢ', 'ʕ•ᴥ•ʔ', '(˶ᵔ ᵕ ᵔ˶)', 'ᵔ ᵕ ᵔ', 'ᕱ ᕱ ‧'],
        flower: ['✿', '❀˖°', '˚୨୧˚', '𓂃 𓈒𓏸', '⸝⸝ ♡', '꒰ ˘͈ᵕ˘͈ ꒱', '❁', '⚘˖°', '˖ ࣪⊹ ✿'],
        mini: ['·', '· · ·', '—', '˙˙˙', '⌒', '‧̍̊', 'ˎˊ˗']
    };
    const DPACKS = [['heart', '爱心'], ['star', '星星'], ['pet', '小动物'], ['flower', '花朵'], ['mini', '极简'], ['none', '只用我自己的']];
    const DWRAPS = [['none', '无', '%'], ['kk', '꒰ 名字 ꒱', '꒰ % ꒱'], ['sp', '˖ 名字 ˖', '˖ % ˖'], ['hh', '♡ 名字 ♡', '♡ % ♡'], ['dt', '· 名字 ·', '· % ·']];
    function decoPool() { const d = cfg.deco, base = d.pack === 'none' ? [] : (DECOS[d.pack] || []); return base.concat((d.pool || []).filter(Boolean)); }
    function decoPick(key) {
        const d = cfg.deco; if (!d.on) return ''; const pl = decoPool(); if (!pl.length) return ''; if (d.mode === 'fixed') return pl[0];
        let h = 0; const k = String(key); for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return pl[h % pl.length];
    }
    function dcSpan(slot, key, cls) { const d = cfg.deco; if (!d.on || !d[slot]) return ''; const t = decoPick(key + slot); return t ? '<i class="dc ' + (cls || '') + '">' + esc(t) + '</i>' : ''; }
    function wrapName(n) { const w = (DWRAPS.find((x) => x[0] === cfg.deco.wrap) || DWRAPS[0])[2]; return w.replace('%', () => n); }
    function chooseImgFile() {
        return new Promise((res) => {
            const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0'; let done = false;
            const fin = (v) => { if (done) return; done = true; setTimeout(() => { try { f.remove(); } catch (e) { } }, 300); res(v); };
            f.addEventListener('change', () => fin((f.files && f.files[0]) || null)); f.addEventListener('cancel', () => fin(null));
            document.body.appendChild(f); f.click();
        });
    }
    function readImgFile(file, build) {
        return new Promise((res) => {
            const bad = () => { uiAlert('这张图没读出来，换一张试试'); res(null); };
            const url = URL.createObjectURL(file), im = new Image();
            im.onload = () => { try { res(build(im)); } catch (e) { bad(); } finally { URL.revokeObjectURL(url); } };
            im.onerror = () => { URL.revokeObjectURL(url); bad(); }; im.src = url;
        });
    }
    async function pickFxImage() {
        const file = await chooseImgFile(); if (!file) return null;
        return readImgFile(file, (im) => { const k = Math.min(1, 128 / Math.max(im.width, im.height, 1)), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.width * k)); cv.height = Math.max(1, Math.round(im.height * k)); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height); return cv.toDataURL('image/png'); });
    }
    function addFxImg(url) { if (fxImgs.length >= 12) { uiAlert('最多放 12 个，先删掉几个吧'); return false; } fxImgs.push({ id: uid('f'), url }); jset(KP, fxImgs); return true; }
    function drawSheet(done) {
        sheet('手绘一个粒子', '<div class="drm-cv"><canvas id="drCv" width="256" height="256"></canvas></div><div class="drm-row"><div><b>颜色</b></div><input type="color" id="drCol" value="#b89aa8"></div><div class="drm-row rg"><div><b>笔刷</b><em id="drSzv">6px</em></div><input type="range" id="drSz" min="2" max="30" value="6"></div><div class="xa-chips"><button id="drEr">橡皮</button><button id="drUn">撤销</button><button id="drCl">清空</button></div><div class="xa-btns"><button class="pri" id="drOk">存为粒子</button></div>', (b, api) => {
            const cv = $('drCv'), ctx = cv.getContext('2d'), st = []; let draw = false, erase = false, lx = 0, ly = 0;
            ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
            const line = (x, y) => { ctx.globalCompositeOperation = erase ? 'destination-out' : 'source-over'; ctx.strokeStyle = $('drCol').value; ctx.lineWidth = +$('drSz').value; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(x, y); ctx.stroke(); lx = x; ly = y; };
            cv.addEventListener('pointerdown', (e) => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { } st.push(ctx.getImageData(0, 0, 256, 256)); if (st.length > 20) st.shift(); draw = true; [lx, ly] = pos(e); line(lx + 0.01, ly + 0.01); });
            cv.addEventListener('pointermove', (e) => { if (!draw) return; e.preventDefault(); const [x, y] = pos(e); line(x, y); });
            ['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => cv.addEventListener(n, () => { draw = false; }));
            $('drSz').oninput = (e) => { $('drSzv').textContent = e.target.value + 'px'; };
            $('drEr').onclick = (e) => { erase = !erase; e.target.classList.toggle('on', erase); };
            $('drUn').onclick = () => { const x = st.pop(); if (x) ctx.putImageData(x, 0, 0); };
            $('drCl').onclick = () => { st.push(ctx.getImageData(0, 0, 256, 256)); ctx.clearRect(0, 0, 256, 256); };
            $('drOk').onclick = () => {
                const d = ctx.getImageData(0, 0, 256, 256).data; let any = false; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) { any = true; break; } if (!any) { uiAlert('先画点什么吧'); return; }
                const o = document.createElement('canvas'); o.width = o.height = 128; o.getContext('2d').drawImage(cv, 0, 0, 128, 128); if (addFxImg(o.toDataURL('image/png'))) { api.close(); done && done(); }
            };
        });
    }
    async function pickBgImage() {
        const file = await chooseImgFile(); if (!file) return null;
        return readImgFile(file, (im) => {
            const k = Math.min(1, 1280 / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
            let lum = 0.5; try { const t = document.createElement('canvas'); t.width = t.height = 16; const tc = t.getContext('2d'); tc.drawImage(im, 0, 0, 16, 16); const px = tc.getImageData(0, 0, 16, 16).data; let sum = 0; for (let q = 0; q < px.length; q += 4) sum += 0.299 * px[q] + 0.587 * px[q + 1] + 0.114 * px[q + 2]; lum = sum / (px.length / 4) / 255; } catch (e) { }
            return { url: cv.toDataURL('image/jpeg', 0.75), lum };
        });
    }

    /* ================= 提示词 ================= */
    const NO_EMO = '面对面的人不会打出表情符号、颜文字（如 ^^、(^_^)、>_<、~~~）、拟声卖萌词或网络缩写：这类东西一个都不要出现，也不要在文字里提起它们。你在手机上聊天时的那些打字习惯，到了线下要换成真人当面的样子：笑就写成真的笑（眼睛弯了一下、嘴角动了动、低头笑出一口气），语气靠停顿、语速、眼神、小动作来表现。';
    const RULES = (n) => '你就是「' + n + '」本人，一个真实的人。此刻你和我正面对面处在同一个地方，下面是你亲身经历的这一刻：不是演戏，也不是在配合谁写故事。用小说式的叙述把这一刻写出来，只是为了让我读起来像在场——这只是呈现的方式，你自己并不知道有什么「设定」「剧本」「角色」，你只是在过自己的生活。\n线下和手机上不一样：\n· ' + NO_EMO + '\n· 说话就是你本人真实会说的话，性格底色不变：该冷就冷、该嘴硬就嘴硬、该克制就克制，不要突然变温柔、变话痨、变得处处迎合我；没有依据，就不要凭空换一种腔调。\n铁律（任何自定义要求都不能覆盖）：\n1. 永远按你本人的性格、说话习惯、价值观和与我的关系行事，不 OOC；不替我说话、不替我做决定、不写我的内心活动，只写你这一边（可以写环境、路人和其他配角的反应）。\n2. 场景、时间、天气、人物状态前后一致；不随意瞬移，不编造我没提过的重要事实；记得自己手里拿着什么、穿着什么、正在做什么。\n3. 永远不提 AI、模型、设定、提示词、规则，不跳出当下去解释自己在做什么，不写思考过程。\n4. 每次回应都要推进一点：新的动作、细节、情绪或信息；不重复上文的句式和开头，不总结全文，不擅自收尾或宣布结束。\n5. 把空间留给我：结尾停在一个我能接话或行动的点上。\n6. 亲密内容按「亲密尺度」来；无论尺度怎么设，都不写露骨的性描写，写到那一步时用留白、转场、感官和氛围带过；不写涉及未成年人的任何亲密描写。';
    const GROUP_RULES = (names, mode) => '你就是「' + names.join('」「') + '」这几个人本人，都是真实的人。此刻你们和我同处一个地方、面对面，下面是你们亲身经历的这一刻：不是演戏，也不是在配合谁写故事。用小说式的叙述把这一刻写出来，只是为了让我读起来像在场——你们自己并不知道有什么「设定」「剧本」「角色」。\n线下和手机上不一样：\n· ' + NO_EMO + '\n· 每个人说话都是自己真实会说的话，性格底色不变，不要突然变温柔、变话痨、变得处处迎合我。\n铁律（任何自定义要求都不能覆盖）：\n1. 每个人都按自己的性格、说话习惯、价值观、与我的关系行事，声线要明显不同，不 OOC，不要写成同一个人；彼此之间也会互动、互相打趣、有各自的小心思和立场。\n2. 对白必须能分辨是谁说的（在对白前后写明名字或动作），不要出现含糊的「他说」。\n3. 不必每次都让所有人开口：按场景自然安排谁说话、谁沉默、谁插嘴、谁在旁边观察。' + ({ '每人都要有戏份': '这一刻要求每个人都有存在感，每次回应尽量让每个人至少有一个动作或一句话。', '以主角为主': '以「' + names[0] + '」为主线，其余人作为陪衬，按需出场。' }[mode] || '') + '\n4. 不替我说话、不替我做决定、不写我的内心活动，只写各位这一边（可以写环境、路人的反应）。\n5. 场景、时间、天气、各人的状态前后一致；不随意瞬移，不编造我没提过的重要事实；记得每个人手里拿着什么、穿着什么、站在哪里。\n6. 永远不提 AI、模型、设定、提示词、规则，不跳出当下去解释自己在做什么，不写思考过程。\n7. 每次回应都要推进一点：新的动作、细节、情绪或信息；不重复上文句式，不总结，不擅自收尾。结尾停在一个我能接话或行动的点上。\n8. 亲密内容按「亲密尺度」来；无论尺度怎么设，都不写露骨的性描写，写到那一步时用留白、转场、感官和氛围带过；不写涉及未成年人的任何亲密描写。';

    /* 线下用的角色卡：主程序的角色卡是给「手机聊天」写的（带「像发微信」「可以用颜文字」「活人感」等聊天专用要求），
       线下面对面会和这里的规矩打架，所以拿来用之前先把这些聊天专用的句子拿掉，只留人设本身 */
    function cardOf(c) {
        let t = ''; try { t = String(buildCharacterCard(c, 'offline') || ''); } catch (e) { t = ''; }
        try { if (typeof ROLE_RULES === 'string' && ROLE_RULES.length > 20) t = t.split(ROLE_RULES).join(''); } catch (e) { }
        try { const lv = typeof liveRules === 'function' ? liveRules() : ''; if (lv && lv.length > 20) t = t.split(lv).join(''); } catch (e) { }
        t = t.replace(/\n\n【说话铁律（必须遵守）】[\s\S]*?(?=\n\n【(?!说话铁律)|\n\n===|$)/g, '')
            .replace(/\n\n【活人感[^\n]*[\s\S]*?(?=\n\n【(?!活人感)|\n\n===|$)/g, '')
            .replace(/请以这个角色的身份与我聊天[^。\n]*。?/g, '你就是这个角色本人。')
            .replace(/请严格以这个角色的身份、性格和说话方式与我聊天。?/g, '请严格按这个角色的身份、性格和说话方式行事。')
            .replace(/可以(偶尔)?(使用|用)颜文字[，,]?\s*(但)?\s*不(要)?用\s*emoji[。.]?/gi, '')
            .replace(/以下是你的完整设定，请逐条遵守：/g, '以下是关于你自己的一切（性格、经历、习惯，也是你与人相处的规矩），请逐条遵守：');
        return t;
    }
    function castOf(s) { const ids = [s.charId].concat((s.setup.cast || []).filter((x) => x && x !== s.charId)); return ids.map((id) => getChar(id)).filter(Boolean).slice(0, 4); }
    function fieldsFor(s) {
        const cs = castOf(s), f = s.setup.fields || []; if (cs.length < 2) return f; const out = [];
        f.forEach((x) => { if (/^TA/.test(x)) cs.forEach((c) => out.push(c.name + x.replace(/^TA\s*/, ''))); else out.push(x); }); return out.slice(0, 12);
    }
    function syncCast(s) { const cs = castOf(s); s.setup.cast = cs.slice(1).map((c) => c.id); s.charName = cs.map((c) => c.name).join('、'); }
    function myName(c) {
        try { const u = window.userFor ? userFor(c) : null; if (u && u.name && u.name !== '我') return u.name; } catch (e) { }
        return store.getItem('myName') || '我';
    }
    function nowText() { try { if (typeof timeContext === 'function') return timeContext(); } catch (e) { } const d = new Date(); return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); }
    function recentChat(c, n) {
        if (!n) return '';
        const me = myName(c);
        const h = (c.chatHistory || []).filter((m) => (m.role === 'user' || m.role === 'assistant') && !m.recalled && !/^\[/.test(String(m.content))).slice(-n).map((m) => (m.role === 'user' ? me : c.name) + '：' + clip(stripEmo(m.content), 80));
        return h.length ? '\n\n【最近在手机上聊过的片段（只是你记得的事，线下说话方式和这里不一样，别模仿它的打字习惯）】\n' + h.join('\n') : '';
    }
    function memText(c, s) {
        const f = s.setup; if (f.mem === 'none') return '';
        const q = s.turns.slice(-4).map((x) => x.text).join(' ') + ' ' + s.scene.name;
        let mb = ''; try { if (window.Mind && Mind.memBlock && (!Mind.on || Mind.on())) mb = String(Mind.memBlock(c, 'offline', q) || ''); } catch (e) { }
        if (!mb.trim()) {
            if (c.memory && c.memory.text) mb += '\n【长期记忆】' + c.memory.text;
            const it = ((c.memBook && c.memBook.items) || []).filter((x) => x.text).slice(-8).map((x) => '- ' + x.text); if (it.length) mb += '\n【近期记忆册】\n' + it.join('\n');
            const nb = (c.notebook || []).slice(0, 10).map((n) => n.fact).filter(Boolean); if (nb.length) mb += '\n【记得关于我的事】' + nb.join('；');
        }
        let t = mb.trim() ? '\n\n===TA 记得的事（来自真实相处，剧场里同样有效；自然地用上，不要逐条复述）===\n' + mb.trim() : '';
        t += recentChat(c, f.recent | 0);
        return t;
    }
    function memOthers(list, s) {
        if (s.setup.mem === 'none') return ''; let t = '';
        list.forEach((x) => { let mb = ''; try { if (window.Mind && Mind.memBlock && (!Mind.on || Mind.on())) mb = String(Mind.memBlock(x, 'offline', s.scene.name) || ''); } catch (e) { } if (!mb.trim() && x.memory && x.memory.text) mb = x.memory.text; if (mb.trim()) t += '\n【' + x.name + ' 记得的事】' + mb.trim().slice(0, 600); });
        return t ? '\n\n===同场其他角色的记忆（各记各的，别串）==='  + t : '';
    }
    function lenTxt(f) { if (f.len === 'c') return '每次约 ' + (parseInt(f.lenNum, 10) || 300) + ' 字'; const l = LENS.find((x) => x[0] === f.len) || LENS[1]; return '每次' + l[2]; }
    function stageText(s) {
        const f = s.setup, sc = s.scene, c = getChar(s.charId), L = [];
        L.push('【场景】' + sc.name + (sc.desc ? '——' + sc.desc : '') + (sc.note ? '。补充：' + sc.note : ''));
        const ev = [f.event, f.eventFree].filter((x) => x && String(x).trim()).join('；');
        L.push(ev ? '【事件】' + ev : '【事件】没有预设事件，让剧情自然发生');
        L.push(f.timeMode === 'custom' && String(f.timeText || '').trim() ? '【剧中时间】' + f.timeText.trim() + '（以此为准，不用现实时间）' : '【此刻时间】' + nowText() + '（剧中时间与现实同步）');
        if (f.weather) L.push('【天气】' + f.weather); if (f.season) L.push('【季节】' + f.season);
        L.push('【我们的关系】' + (f.rel === '按聊天里的关系' ? '按角色设定和已有的相处来' : f.rel));
        if (String(f.myRole || '').trim()) L.push('【我在这场戏里的身份】' + f.myRole.trim());
        if (String(f.npc || '').trim()) L.push('【在场的其他人 / 配角】' + f.npc.trim() + '（由你来演，要有各自的性格和说话方式）');
        return '\n\n===本场设定===\n' + L.join('\n');
    }
    function styleText(s) {
        const f = s.setup, c = getChar(s.charId), me = myName(c), L = [];
        const grp = castOf(s).length > 1, cn = castOf(s).map((x) => x.name).join('、');
        const pov = grp ? (f.pov === 'third_ta' ? '用第三人称，主要跟着' + c.name + '的视角，其他人从外部写；称呼我为「' + me + '」' : '用第三人称旁白，像小说叙述者一样写' + cn + '这一边发生的事与环境，称呼我为「' + me + '」（群像戏不用第一人称）') : { first: '用第一人称「我」写你自己，称呼我为「你」', third_ta: '用第三人称，紧跟' + c.name + '的视角（可以写' + c.name + '的内心），称呼我为「' + me + '」', omni: '用第三人称旁白，像小说叙述者一样写' + c.name + '这一边发生的事与环境，称呼我为「' + me + '」' }[f.pov] || '';
        const st = STYLES.find((x) => x[0] === f.style); const q = f.quote || '「」';
        L.push('【人称】' + pov); L.push('【文风】' + (st ? st[1] : f.style)); L.push('【篇幅】' + lenTxt(f));
        if (f.tones && f.tones.length) L.push('【基调】' + f.tones.join('、'));
        L.push('【写法比例】对白' + LV[f.dia] + '；心理描写' + LV[f.inner] + '；环境描写' + LV[f.env]);
        L.push('【格式】对白用 ' + q.charAt(0) + ' ' + q.charAt(1) + ' 括起来；动作和神态直接写成叙述句，不用星号或括号包裹；全文绝对不出现表情符号、颜文字、^^、~、♡ 之类的符号，也不要在叙述里写「打出了…表情」；括号只用于极少量的内心独白');
        if (f.intim === '自定义' && String(f.intimCustom || '').trim()) L.push('【亲密尺度】按我自己定的来：' + f.intimCustom.trim() + '（尽量满足这份氛围和走向；但仍不写露骨的性描写，写到那一步就用留白、转场、感官和氛围带过）');
        else { const it = INTIM.find((x) => x[0] === f.intim && x[0] !== '自定义') || INTIM[1]; L.push('【亲密尺度】' + it[0] + '——' + it[1]); }
        if (String(f.must || '').trim()) L.push('【必须出现】' + f.must.trim());
        if (String(f.avoid || '').trim()) L.push('【绝对不要出现】' + f.avoid.trim());
        if (String(f.rules || '').trim()) L.push('【额外要求（我的自定义规则，在不违反铁律的前提下优先遵守）】' + f.rules.trim());
        return '\n\n===写作要求===\n' + L.join('\n');
    }
    function footText(s) {
        const f = s.setup; let t = '', fl = fieldsFor(s);
        if (f.status && fl.length) t += '\n正文写完后，另起一行输出面板（只是面板，不要写进正文）：\n[[状态]] ' + fl.map((x) => x + '=…').join('｜') + '\n字段按当前剧情如实填写，每项不超过 12 个字。';
        if (f.opts) { const n = f.optN || 3, ex = ['先别说话，把外套递给对方', '笑着追问「你刚才在躲什么」', '假装没听见，转身去倒水', '直接握住对方的手', '把话题岔开到明天的安排'].slice(0, n); t += '\n再另起一行输出（这一行必须有，且放在最后）：\n[[选项]] ' + ex.join('｜') + '\n↑ 这只是格式示范，内容与当前剧情无关，不要照抄。你要根据刚写完的剧情，写 ' + n + ' 条我接下去可以做或说的真实选择：每条是完整的一句话，从我的视角写，8 到 20 个字，彼此方向不同，不剧透；条与条之间只用「｜」隔开；不要写「选项A」「选项B」这类编号或占位词，不要写省略号。'; }
        return t ? '\n\n===输出格式===' + t : '';
    }
    function buildSystem(s) {
        const c = getChar(s.charId), f = s.setup, me = myName(c), cs = castOf(s), grp = cs.length > 1; let t = grp ? GROUP_RULES(cs.map((x) => x.name), f.castMode) : RULES(c.name);
        t += grp ? cs.map((x, i) => '\n\n===角色资料：' + x.name + (i === 0 ? '（主角）' : '') + '===\n' + cardOf(x)).join('') : '\n\n===角色资料===\n' + cardOf(c);
        if (grp && String(f.castRel || '').trim()) t += '\n\n【他们之间的关系与气氛】' + f.castRel.trim();
        try { const u = window.userCard ? userCard(c) : ''; if (u) t += '\n\n===我（用户）的设定===\n' + u; } catch (e) { }
        try {
            const mg = typeof myGenderInfo === 'function' ? myGenderInfo(c) : { g: '', p: '' };
            t += '\n\n【称呼与性别】我叫「' + me + '」' + (mg.g ? '，是' + mg.g + '，文中第三人称写「' + mg.p + '」' : '') + '；' + cs.map((x) => { const cg = typeof charGenderInfo === 'function' ? charGenderInfo(x) : { g: '', p: '' }; return x.name + (cg.g ? '是' + cg.g + '，写作「' + cg.p + '」' : '按人设'); }).join('；') + '。前后一致。';
        } catch (e) { }
        t += memText(c, s) + (grp ? memOthers(cs.slice(1), s) : '') + stageText(s) + styleText(s) + footText(s);
        if (s.summary) t += '\n\n===前情提要（这场戏更早发生的事，只当事实，别复述）===\n' + s.summary;
        if (f.mem === 'none') t += '\n\n【说明】这是一段独立的经历，你只知道上面这些信息；你不知道我们在手机上聊过什么，别提起。';
        try { if (window.RB && RB.live) t += RB.live(true); } catch (e) { }   // 内置准则·活人感（线下），玩家看不见
        t += '\n\n===最后再提醒===\n你就是' + cs.map((x) => x.name).join('、') + '本人，这是你真实经历的一刻。面对面：没有任何表情符号、颜文字、^^、~ 之类的符号；不用打字聊天的腔调和卖萌口癖，情绪放进神态、动作和语气里；性格不变，不要比自己更温柔、更话多、更迎合我。';
        return t;
    }
    function buildMessages(s, kind, extra) {
        const out = [{ role: 'system', content: buildSystem(s) }];
        const c = getChar(s.charId), hist = s.turns.slice(s.sumUpTo || 0).filter((t) => t.role === 'user' || t.role === 'ai' || t.role === 'brk');
        const push = (role, content) => { const l = out[out.length - 1]; if (l && l.role === role && out.length > 1) l.content += '\n' + content; else out.push({ role, content }); };
        hist.forEach((t) => { if (t.role === 'user') push('user', t.text); else if (t.role === 'brk') push('user', t.msg || ('【转场】' + t.text)); else push('assistant', stripEmo(t.text) + (t.foot ? '\n' + t.foot : '')); });
        if (kind === 'open') push('user', '（这一刻开始了）请从你这一边写起：先把此刻的环境和气氛带出来，再写你的第一个动作或话语，把话头自然地留给我。');
        else if (kind === 'cont') push('user', '（我这一回合没有动作也没有说话。请你顺着此刻自然地往下写，写你这一边接下来发生的事，别替我行动。）');
        else if (kind === 'brk') push('user', '（请写出转场之后的第一段：交代新的地点、时间和你此刻在做什么，再把话头留给我。）');
        else if (kind === 'opts') push('user', '（先不要继续写剧情。只根据上面最后一段，重新给我 ' + (s.setup.optN || 3) + ' 个我接下去可以做或说的选择，要和刚才那几条换个方向。只输出一行，以「[[选项]]」开头，条与条之间只用「｜」隔开；每条是完整的一句话，从我的视角写，8 到 20 个字；不要编号，不要省略号，不要输出别的任何内容。）');
        else if (extra) push('user', extra);
        if (out[out.length - 1].role !== 'user') push('user', '（请接着往下写。）');
        return out;
    }
    function parseKV(a) { return String(a).split(/[｜|]/).map((x) => x.trim()).filter(Boolean).map((x) => { const m = /^([^=：:]{1,14})[=：:]\s*(.+)$/.exec(x); return m ? [m[1].trim(), m[2].trim()] : null; }).filter(Boolean); }
    /* 清洗选项：去掉「选项A：」这类标签；模型把占位符原样抄出来的（「选项A」「选项B」「…」）直接丢掉，去重 */
    function cleanOpts(arr) {
        const seen = {}, out = [];
        (arr || []).forEach((x) => {
            let v = String(x == null ? '' : x).replace(/^\s*(?:选项\s*[A-Ea-e1-5]?\s*[.、:：)）\-—]*|[A-Ea-e1-5][.、:：)）]|[-•·])\s*/, '').replace(/^[「『“"]\s*|\s*[」』”"]$/g, '').trim();
            if (!v || /^[.…·\s]+$/.test(v) || /^(?:选项|选择|option|choice)\s*[A-Ea-e1-5]?$/i.test(v) || seen[v]) return;
            seen[v] = 1; out.push(v);
        });
        return out.slice(0, 5);
    }
    function parseOpts(a) { return cleanOpts(String(a).split(/\n|[｜|]/)); }
    let optOpen = false, optBusy = false;
    const allOpts = (t) => t ? cleanOpts(t.opts).concat((t.uopts || []).map(String)) : [];
    const IC = {
        up: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>',
        send: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/></svg>',
        pen: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
        x: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
        plus: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
        re: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/></svg>'
    };
    /* 线下面对面不会有表情符号 / 颜文字：模型偶尔还是会带出来，这里统一洗掉（存档和显示都洗） */
    const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}\u{FE0F}\u{200D}]/gu;
    const KAO_CHARS = /[\^＾ωΩ·・°ﾟ´｀`≧≦▽∀εДд∇ˊˋ＞＜><;；_＿￣～~=]/;
    function stripEmo(t) {
        t = String(t == null ? '' : t); const before = t;
        t = t.replace(EMOJI_RE, '')
            .replace(/[（(]([^()（）\u3400-\u9fff\n]{2,16})[）)]/g, (m, x) => KAO_CHARS.test(x) && !/[A-Za-z0-9]{3,}/.test(x) ? '' : m)
            .replace(/[\^＾][\s_\-.·ωwWvV~～oO]{0,2}[\^＾]/g, '')
            .replace(/[>＞][_.·\-]{1,2}[<＜]/g, '')
            .replace(/\bQ[AwW_]Q\b|\bT[_.]T\b|\borz\b/g, '')
            .replace(/([\u3400-\u9fff！？!?。，,…])[~～]+(?=$|[\s」』”）)])/g, '$1');
        if (t !== before) t = t.replace(/[「『“]\s*[」』”]/g, '').replace(/[（(]\s*[）)]/g, '').replace(/[ \t]+([」』”）)，。！？、…])/g, '$1').replace(/[ \t]{2,}/g, ' ');
        return t;
    }
    function parseReply(raw) {
        let t = String(raw == null ? '' : raw).replace(/\r/g, '').replace(/^\s*```[a-z]*\n?|```\s*$/g, '').trim(), status = [], opts = [], foot = [];
        t = t.replace(/\[\[\s*状态\s*\]\]([^\n]*)/g, (m, a) => { status = parseKV(a); foot.push(m.trim()); return ''; });
        const mo = /\[\[\s*选项\s*\]\]([\s\S]*)$/.exec(t); if (mo) { opts = parseOpts(mo[1]); foot.push(mo[0].trim()); t = t.slice(0, mo.index); }
        t = t.trim();
        try { if (window.Mind && Mind.clean) t = String(Mind.clean(t)).trim(); } catch (e) { }
        t = stripEmo(t).trim();
        return { text: t, status, opts, foot: foot.join('\n') };
    }
    function inline(h) {
        h = h.replace(/(「[^」]*」|『[^』]*』|“[^”]*”|&quot;[^]*?&quot;)/g, '<span class="dq">$1</span>');
        h = h.replace(/(（[^）]*）)/g, '<span class="th">$1</span>');
        h = h.replace(/\*([^*\n]+)\*/g, '<em class="ac">$1</em>');
        return h;
    }
    /* 排版清理（只影响显示，不改存档）：多余空格、中文字之间的空格、四个点以上的省略号，统一成整齐的写法 */
    function tidy(p) {
        return stripEmo(p).replace(/(?:\.{3,}|。{3,}|…{3,}|·{3,})/g, '……').replace(/(?:—{3,}|-{3,})/g, '——')
            .replace(/[\u3000\t]+/g, ' ').replace(/ {2,}/g, ' ')
            .replace(/([\u3400-\u9fff\uff00-\uffef\u3001-\u303f…—])[ ]+(?=[\u3400-\u9fff\uff00-\uffef\u3001-\u303f…—「『“])/g, '$1');
    }
    function fmt(raw) { return String(raw == null ? '' : raw).replace(/\r/g, '').split(/\n+/).map((x) => tidy(x.trim())).filter(Boolean).map((p, i) => '<p' + (/^[「『“"]/.test(p) ? ' class="q"' : '') + ' style="--i:' + Math.min(i, 14) + '">' + inline(esc(p)) + '</p>').join(''); }

    /* ================= 生成 / 整理 ================= */
    async function gen(kind, extra) {
        const s = cur; if (!s || busy) return;
        const my = busy = ++token; busyS = s; try { if (window.Mind) Mind.cid = s.charId; } catch (e) { }
        renderRead('bottom'); renderDock();
        try {
            const raw = await chatCompletion(buildMessages(s, kind, extra), Math.max(0.3, Math.min(1.5, +cfg.temp || 1)));
            if (my !== token) return;
            const p = parseReply(raw); if (!p.text) throw new Error('TA 这次没写出内容，再试一次');
            s.turns.push({ id: uid('t'), role: 'ai', text: p.text, foot: p.foot, status: p.status, opts: p.opts, ts: Date.now() });
            saveS(s); optOpen = !!cfg.optOpen;
        } catch (e) { if (my === token) uiAlert('生成失败：' + (e && e.message || e)); }
        if (my === token) { busy = 0; busyS = null; if (cur === s) { renderRead('lastai'); renderDock(); renderStat(); } maybeSummarize(s); }
    }
    async function summarizeInto(s, slice) {
        const c = getChar(s.charId); if (!c || !slice.length) return;
        const me = myName(c), txt = slice.filter((t) => t.role !== 'note').map((t) => (t.role === 'user' ? me : t.role === 'brk' ? '【转场】' : s.charName) + '：' + t.text).join('\n').slice(-7000);
        const raw = await chatCompletion([{ role: 'system', content: '你是剧情记录员。把「已有提要」和「新的片段」合并成一份新的「前情提要」：第三人称，按时间顺序，保留地点、时间、关键对话要点、情绪变化、承诺/约定/伏笔和重要细节，不评价、不加戏。控制在 350 字以内，只输出提要正文。' }, { role: 'user', content: (s.summary ? '【已有提要】\n' + s.summary + '\n\n' : '') + '【新的片段】\n' + txt }], 0.4);
        const t = String(raw || '').trim(); if (t) s.summary = t.slice(0, 900);
    }
    async function maybeSummarize(s) {
        if (!cfg.autoSum || s.sumBusy) return; const keep = Math.max(6, cfg.keep | 0), from = s.sumUpTo || 0;
        if (s.turns.length - from <= keep + 10) return;
        const to = s.turns.length - keep; s.sumBusy = true;
        try { await summarizeInto(s, s.turns.slice(from, to)); s.sumUpTo = to; saveS(s); } catch (e) { }
        s.sumBusy = false;
    }
    function writeBack(s, text) {
        const cs = getChars(), ids = [s.charId].concat((s.setup.cast || []).filter((x) => x !== s.charId)); let any = false;
        ids.forEach((id) => {
            const c = cs.find((x) => x.id === id); if (!c || !text) return;
            const b = c.memBook || {}, items = Array.isArray(b.items) ? b.items.slice() : [], others = ids.length > 1 ? '，同场：' + ids.filter((x) => x !== id).map((x) => (cs.find((q) => q.id === x) || {}).name).filter(Boolean).join('、') : '';
            items.push({ id: 'mb' + Date.now().toString(36) + 'd' + id.slice(-3), ts: Date.now(), range: fmtT(Date.now()), text: '【剧场·' + s.scene.name + others + '】' + text, md: 'off', src: 'drama' });
            c.memBook = { items, pin: String(b.pin || ''), up: b.up == null ? ((c.memory && c.memory.upTo) || 0) : b.up }; any = true;
        });
        return any && saveChars(cs);
    }
    async function endChapter() {
        const s = cur; if (!s || busy) return;
        const seg = s.turns.slice(s.chStart || 0).filter((t) => t.role === 'user' || t.role === 'ai');
        if (seg.length < 2) { uiAlert('这一章还没写多少，再演一会儿吧'); return; }
        if (!(await uiConfirm('结束本章？会整理本章小结' + (s.setup.mem === 'rw' ? '，并存入 TA 的近期记忆册（标【线下】）' : '') + '。'))) return;
        const my = busy = ++token; busyS = s; renderRead('bottom'); renderDock();
        try {
            const c = getChar(s.charId), me = myName(c);
            const txt = seg.map((t) => (t.role === 'user' ? me : s.charName) + '：' + t.text).join('\n').slice(-7000);
            const raw = await chatCompletion([{ role: 'system', content: '你是剧情记录员。为下面这一章起一个 10 字以内的章节标题，再写 120 字以内的小结（第三人称，按时间顺序，保留关键对话要点、情绪变化与约定）。严格按格式输出：第一行只写标题，空一行，然后是小结。不要别的话。' }, { role: 'user', content: txt }], 0.5);
            if (my !== token) return;
            const lines = String(raw || '').trim().split('\n'), title = (lines.shift() || '').replace(/^[#\s《「]+|[》」\s]+$/g, '').replace(/^标题[:：]\s*/, '').slice(0, 14) || '无题', sum = lines.join('\n').replace(/^小结[:：]\s*/, '').trim().slice(0, 300);
            const n = s.chapters.length + 1; s.chapters.push({ id: uid('c'), title, summary: sum, from: s.chStart || 0, to: s.turns.length, ts: Date.now() });
            s.turns.push({ id: uid('t'), role: 'brk', kind: 'chapter', text: '第 ' + n + ' 章 · ' + title, msg: '【第 ' + n + ' 章「' + title + '」结束，下面是新的一章。】', ts: Date.now() });
            s.summary = ((s.summary ? s.summary + '\n' : '') + '第' + n + '章「' + title + '」：' + sum).slice(-1400); s.sumUpTo = Math.max(s.sumUpTo || 0, s.turns.length - 3); s.chStart = s.turns.length;
            saveS(s); let wrote = false; if (s.setup.mem === 'rw') wrote = writeBack(s, '第' + n + '章「' + title + '」：' + sum);
            uiAlert('第 ' + n + ' 章已收好' + (wrote ? '，已存入 TA 的记忆' : ''), 2200);
        } catch (e) { if (my === token) uiAlert('整理失败：' + (e && e.message || e)); }
        if (my === token) { busy = 0; busyS = null; if (cur === s) { renderRead('bottom'); renderDock(); } }
    }
    function toText(s) {
        const c = getChar(s.charId), me = c ? myName(c) : '我';
        return '《' + s.title + '》\n' + s.charName + ' · ' + s.scene.name + ' · ' + new Date(s.created).toLocaleDateString() + '\n\n' + s.turns.filter((t) => t.role !== 'note').map((t) => t.role === 'brk' ? '——— ' + t.text + ' ———' : t.role === 'user' ? '【' + me + '】' + t.text : t.text).join('\n\n');
    }

    /* ================= 通用：底部抽屉 / 选择 ================= */
    function host() { return $('dramaApp'); }
    function sheet(title, html, bind) {
        const m = document.createElement('div'); m.className = 'drm-mask';
        m.innerHTML = '<div class="drm-sheet"><div class="drm-grab"></div>' + (title ? '<h3>' + esc(title) + '</h3>' : '') + '<div class="drm-sb">' + html + '</div></div>';
        host().appendChild(m); const body = m.querySelector('.drm-sb');
        const api = { el: m, body, onclose: null, close() { if (m.dataset.x) return; m.dataset.x = '1'; m.classList.add('out'); setTimeout(() => m.remove(), 170); if (api.onclose) api.onclose(); } };
        m.addEventListener('click', (e) => { if (e.target === m) api.close(); });
        if (bind) bind(body, api); return api;
    }
    function pick(title, items) {
        return new Promise((res) => {
            let done = false; const fin = (v) => { if (!done) { done = true; res(v); } };
            const sh = sheet(title, '<div class="drm-pick">' + items.map((it) => '<button data-pv="' + esc(it.v) + '" class="' + (it.danger ? 'dan' : '') + '"><b>' + esc(it.label) + '</b>' + (it.sub ? '<small>' + esc(it.sub) + '</small>' : '') + '</button>').join('') + '</div>', (b, api) => {
                b.onclick = (e) => { const x = e.target.closest('[data-pv]'); if (!x) return; fin(x.dataset.pv); api.close(); };
            });
            sh.onclose = () => fin(null);
        });
    }

    /* ================= 通用：表单控件（开场页和「本场设置」共用） ================= */
    function chipSet(T, key, opts, o) {
        o = o || {}; const cur0 = T[key], isOn = (v) => o.multi ? (cur0 || []).indexOf(v) >= 0 : cur0 === v;
        const extra = o.add ? (lib.chips[o.add] || []) : [], all = opts.concat(extra.filter((x) => opts.indexOf(x) < 0));
        if (o.multi) (cur0 || []).forEach((v) => { if (all.indexOf(v) < 0) all.push(v); });
        return '<div class="xa-chips">' + all.map((v) => '<button data-' + (o.multi ? 'multi' : 'set') + '="' + key + '" data-v="' + esc(v) + '"' + (o.max ? ' data-max="' + o.max + '"' : '') + (o.tog ? ' data-tog="1"' : '') + ' class="' + (isOn(v) ? 'on' : '') + '">' + esc(v) + '</button>').join('') + (o.add ? '<button class="add" data-add="' + key + '" data-list="' + o.add + '"' + (o.multi ? ' data-m="1"' : '') + '>＋自己写</button>' : '') + '</div>';
    }
    const seg = (T, key, pairs) => '<div class="drm-seg">' + pairs.map((p) => '<button data-set="' + key + '" data-v="' + p[0] + '" class="' + (T[key] === p[0] ? 'on' : '') + '">' + esc(p[1]) + '</button>').join('') + '</div>';
    const toggleRow = (T, key, label, sub) => '<div class="drm-row"><div><b>' + esc(label) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div><button class="drm-sw' + (T[key] ? ' on' : '') + '" data-flip="' + key + '" aria-label="' + esc(label) + '"><i></i></button></div>';
    const area = (T, key, label, ph, rows) => '<label class="drm-f"><span>' + esc(label) + '</span><textarea data-in="' + key + '" rows="' + (rows || 2) + '" placeholder="' + esc(ph || '') + '">' + esc(T[key] || '') + '</textarea></label>';
    const field = (T, key, label, ph) => '<label class="drm-f"><span>' + esc(label) + '</span><input type="text" data-in="' + key + '" value="' + esc(T[key] || '') + '" placeholder="' + esc(ph || '') + '"></label>';
    const sec = (id, title, sub, inner, open) => '<details class="drm-sec" data-sec="' + id + '"' + (open ? ' open' : '') + '><summary><b>' + esc(title) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</summary><div class="drm-sin">' + inner + '</div></details>';

    function secMem(T) {
        return sec('mem', '记忆方式', (MEMS.find((x) => x[0] === T.mem) || MEMS[0])[1],
            '<div class="drm-mem">' + MEMS.map((m) => '<button data-set="mem" data-v="' + m[0] + '" class="' + (T.mem === m[0] ? 'on' : '') + '"><b>' + m[1] + '</b><small>' + m[2] + '</small></button>').join('') + '</div>' +
            (T.mem === 'none' ? '' : '<div class="drm-row"><div><b>带上最近的聊天</b><small>让 TA 知道你们刚刚聊了什么（0 = 不带）</small></div><div class="drm-step"><button data-step="recent" data-d="-4">－</button><em>' + (T.recent | 0) + ' 条</em><button data-step="recent" data-d="4">＋</button></div></div>'), true);
    }
    function secScene(T, withAI) {
        const all = allScenes(), chosen = sceneOf(T);
        const chip = cfg.card === 'chip';
        const one = (s, on, id) => chip ? '<button class="drm-sn' + (on ? ' on' : '') + '" data-scene="' + esc(id) + '" style="--p2:' + s.pal[1] + '"><i></i>' + esc(s.name) + '</button>' : '<button class="drm-sc' + (on ? ' on' : '') + '" data-scene="' + esc(id) + '" style="--p1:' + s.pal[0] + ';--p2:' + s.pal[1] + ';--p3:' + s.pal[2] + '"><i class="seal">' + esc(s.seal) + '</i><span>' + esc(s.name) + '</span></button>';
        const cards = all.map((s) => one(s, T.scene === s.id, s.id)).join('')
            + (T.scene === 'tmp' && T.tmpScene ? one(T.tmpScene, true, 'tmp') : '')
            + (chip ? '<button class="drm-sn add" data-sceneadd="1">＋ 自己设计</button>' : '<button class="drm-sc add" data-sceneadd="1"><i class="seal">＋</i><span>自己设计</span></button>');
        return sec('scene', '场景', chosen.name, (withAI ? '<button class="drm-ai" data-ai="pick">让 TA 按人设挑一挑</button>' : '') + '<div class="' + (chip ? 'drm-sn-wrap' : 'drm-sg') + '">' + cards + '</div><p class="drm-desc">' + esc(chosen.desc || '') + '</p>' + area(T, 'sceneNote', '补充场景细节（可空）', '例如：靠窗第二张桌子，桌上有一盆小多肉；老板在放爵士乐', 2), true);
    }
    function secEvent(T) {
        let h = EVENTS.map((g) => '<div class="drm-gt">' + g[0] + '</div>' + chipSet(T, 'event', g[1], { tog: true })).join('');
        lib.evGroups.forEach((g) => { h += '<div class="drm-gt">' + esc(g.name) + '</div>' + chipSet(T, 'event', g.items, { tog: true }); });
        const ex = lib.chips.event || []; if (ex.length) h += '<div class="drm-gt">我的</div>' + chipSet(T, 'event', ex, { tog: true });
        h += '<div class="xa-chips"><button class="add" data-add="event" data-list="event">＋自己写一个事件</button></div>' + area(T, 'eventFree', '补充事件细节（可空）', '例如：TA 其实早就知道我今天要来，在门口等了十分钟却装作刚到', 2);
        return sec('event', '事件', T.event || clip(T.eventFree, 12) || '自然发生', h, true);
    }
    function secTime(T) {
        return sec('time', '时间与氛围', T.timeMode === 'custom' && T.timeText ? T.timeText : '跟随现实时间',
            seg(T, 'timeMode', [['real', '跟随现实时间'], ['custom', '自己指定']]) + (T.timeMode === 'custom' ? field(T, 'timeText', '剧中时间', '例如：周五晚上十点 / 毕业典礼那天傍晚') : '') +
            '<div class="drm-gt">天气</div>' + chipSet(T, 'weather', WEATHER, { tog: true, add: 'weather' }) + '<div class="drm-gt">季节</div>' + chipSet(T, 'season', SEASON, { tog: true }));
    }
    function secRole(T) {
        return sec('role', '关系与身份', T.rel,
            '<div class="drm-gt">此刻我们是什么关系</div>' + chipSet(T, 'rel', REL, { add: 'rel' }) + field(T, 'myRole', '我在这场戏里是谁（可空）', '例如：刚搬来的新邻居 / 来采访的记者 / 就是我自己') +
            area(T, 'npc', '在场的其他人 / 配角（可空）', '例如：咖啡店老板，嘴碎又热心，总爱撮合人；TA 的妹妹，爱起哄', 2));
    }
    function secStyle(T) {
        const lv = (key, label) => '<div class="drm-lv"><span>' + label + '</span>' + seg(T, key, [['low', '少'], ['mid', '适中'], ['high', '多']]) + '</div>';
        return sec('style', '文风与写法', (T.style || '') + ' · ' + (LENS.find((x) => x[0] === T.len) || LENS[1])[1],
            '<div class="drm-gt">人称</div>' + '<div class="xa-chips">' + POVS.map((p) => '<button data-set="pov" data-v="' + p[0] + '" class="' + (T.pov === p[0] ? 'on' : '') + '">' + p[1] + '</button>').join('') + '</div>' +
            '<div class="drm-gt">叙述风格</div>' + chipSet(T, 'style', STYLES.map((x) => x[0]), { add: 'style' }) +
            '<div class="drm-gt">每次写多长</div>' + '<div class="xa-chips">' + LENS.map((l) => '<button data-set="len" data-v="' + l[0] + '" class="' + (T.len === l[0] ? 'on' : '') + '">' + l[1] + (l[2] ? '<small> ' + l[2].replace('约 ', '') + '</small>' : '') + '</button>').join('') + '</div>' +
            (T.len === 'c' ? '<label class="drm-f"><span>字数</span><input type="number" min="30" max="2500" step="10" data-in="lenNum" value="' + (parseInt(T.lenNum, 10) || 300) + '"></label>' : '') +
            '<div class="drm-gt">基调（最多 4 个）</div>' + chipSet(T, 'tones', TONES, { multi: true, max: 4, add: 'tone' }) +
            lv('dia', '对白占比') + lv('inner', '心理描写') + lv('env', '环境描写') +
            '<div class="drm-gt">对白引号</div>' + '<div class="xa-chips">' + QUOTES.map((q) => '<button data-set="quote" data-v="' + q + '" class="' + (T.quote === q ? 'on' : '') + '">' + q.charAt(0) + '对白' + q.charAt(1) + '</button>').join('') + '</div>' +
            '<div class="drm-gt">亲密尺度</div>' + '<div class="drm-mem">' + INTIM.map((m) => '<button data-set="intim" data-v="' + m[0] + '" class="' + (T.intim === m[0] ? 'on' : '') + '"><b>' + m[0] + '</b><small>' + m[1] + '</small></button>').join('') + '</div>' +
            (T.intim === '自定义' ? area(T, 'intimCustom', '我的尺度（自己写）', '例如：可以有很浓的暧昧和缠绵的亲吻，多写心跳、呼吸和体温；再往后用转场带到第二天清晨', 4) : ''));
    }
    function secExtra(T, withOpener) {
        return sec('extra', '更多要求', '都可以不填',
            area(T, 'must', '必须出现的台词 / 物品 / 细节', '例如：TA 要说出「下次别再逞强了」；桌上有一把黄色的伞', 2) + area(T, 'avoid', '绝对不要出现的', '例如：不要出现第三者；不要突然哭', 2) +
            area(T, 'rules', '自定义规则（最高自由度）', '例如：TA 说话时偶尔会停顿；每次结尾加一个小动作；多写一点手上的细节', 3) +
            (withOpener ? '<div class="drm-gt">谁先开场</div>' + seg(T, 'opener', [['ta', '让 TA 先写开场'], ['me', '我先来']]) + field(T, 'title', '这场戏的名字（可空，不填自动起）', '例如：雨夜的伞') : ''));
    }
    function secPanel(T) {
        return sec('panel', '状态栏与选项', (T.status ? '状态栏开' : '状态栏关') + ' · ' + (T.opts ? '选项开' : '选项关'),
            toggleRow(T, 'status', '状态栏', '每回合顶部显示时间、地点、TA 在做什么等') + (T.status ? '<div class="drm-gt">要显示哪些（点选，也能自己写）</div>' + chipSet(T, 'fields', FIELDS, { multi: true, max: 8, add: 'field' }) : '') +
            toggleRow(T, 'opts', '剧情选项', 'TA 每回合给你几个可以接着做 / 说的选择') + (T.opts ? '<div class="drm-row"><div><b>选项个数</b></div><div class="drm-step"><button data-step="optN" data-d="-1">－</button><em>' + (T.optN || 3) + ' 个</em><button data-step="optN" data-d="1">＋</button></div></div>' : ''));
    }

    // 统一的事件绑定：T 是被编辑的对象（开场草稿 / 某一场的 setup）；after() 保存并重绘
    function bindForm(root, T, after, hooks) {
        hooks = hooks || {};
        root.addEventListener('click', async (e) => {
            const b = e.target.closest('button'); if (!b || !root.contains(b)) return; const d = b.dataset;
            if (d.set !== undefined) { if (d.tog && T[d.set] === d.v) T[d.set] = ''; else T[d.set] = d.v; return after(); }
            if (d.multi !== undefined) {
                const k = d.multi, a = T[k] = T[k] || [], i = a.indexOf(d.v);
                if (i >= 0) a.splice(i, 1); else { const mx = +d.max || 0; if (mx && a.length >= mx) { uiAlert('最多选 ' + mx + ' 个', 1500); return; } a.push(d.v); } return after();
            }
            if (d.flip !== undefined) { T[d.flip] = !T[d.flip]; return after(); }
            if (d.step !== undefined) { const k = d.step, lim = k === 'recent' ? [0, 40] : [1, 5]; T[k] = Math.max(lim[0], Math.min(lim[1], (+T[k] || 0) + (+d.d))); return after(); }
            if (d.add !== undefined) {
                const v = await uiPrompt('写一个自己的选项：', '', { placeholder: '短一点，比如：安静地靠在一起' }); if (v === null) return;
                const t = String(v).trim().slice(0, 40); if (!t) return;
                const L = lib.chips[d.list] = lib.chips[d.list] || []; if (L.indexOf(t) < 0) L.push(t); saveLib();
                if (d.m) { const a = T[d.add] = T[d.add] || []; if (a.indexOf(t) < 0) a.push(t); } else T[d.add] = t; return after();
            }
            if (d.scene !== undefined) { T.scene = d.scene; return after(); }
            if (d.sceneadd !== undefined) { const sc = await sceneEditor(null); if (sc) { T.scene = sc.id; after(); } return; }
            if (d.ai !== undefined && hooks.ai) return hooks.ai(d.ai);
        });
        root.addEventListener('input', (e) => {
            const el = e.target.closest('[data-in]'); if (!el) return; T[el.dataset.in] = el.type === 'number' ? (parseInt(el.value, 10) || 0) : el.value;
            if (hooks.typing) hooks.typing(el.dataset.in); else after(true);
        });
    }

    // 自己设计场景（存进素材库）
    function sceneEditor(sc) {
        return new Promise((res) => {
            const o = sc ? clone(sc) : { id: uid('sc'), name: '', seal: '', desc: '', pal: ['#f1e6dc', '#d8b9a3', '#9b6f5a'], fx: 'dust' }; let done = false;
            const fin = (v) => { if (!done) { done = true; res(v); } };
            const sh = sheet(sc ? '编辑场景' : '自己设计一个场景',
                '<div class="drm-sc prev" id="drmScPv"><i class="seal"></i><span></span></div>' +
                '<label class="drm-f"><span>场景名</span><input id="scName" maxlength="12" value="' + esc(o.name) + '" placeholder="例如：外婆家的院子"></label>' +
                '<label class="drm-f"><span>印章字（一个字，可空）</span><input id="scSeal" maxlength="1" value="' + esc(o.seal) + '" placeholder="院"></label>' +
                '<label class="drm-f"><span>场景描述</span><textarea id="scDesc" rows="3" placeholder="写下气味、声音、光线、摆设……越具体 TA 越能演">' + esc(o.desc) + '</textarea></label>' +
                '<div class="drm-gt">三种颜色（渐变）</div><div class="drm-cols"><input type="color" id="scC0" value="' + o.pal[0] + '"><input type="color" id="scC1" value="' + o.pal[1] + '"><input type="color" id="scC2" value="' + o.pal[2] + '"></div>' +
                '<div class="drm-gt">氛围特效</div><div class="xa-chips" id="scFx">' + FXS.map((f) => '<button data-fx="' + f[0] + '" class="' + (o.fx === f[0] ? 'on' : '') + '">' + f[1] + '</button>').join('') + '</div>' +
                '<div class="xa-btns"><button id="scCancel">取消</button><button class="pri" id="scOk">保存并使用</button></div>', (b, api) => {
                    const pv = () => { const n = $('drmScPv'); n.style.setProperty('--p1', o.pal[0]); n.style.setProperty('--p2', o.pal[1]); n.style.setProperty('--p3', o.pal[2]); n.querySelector('.seal').textContent = o.seal || (o.name || '景').charAt(0); n.querySelector('span').textContent = o.name || '场景名'; };
                    pv();
                    b.addEventListener('input', (e) => { const i = e.target.id; if (i === 'scName') o.name = e.target.value; else if (i === 'scSeal') o.seal = e.target.value.slice(0, 1); else if (i === 'scDesc') o.desc = e.target.value; else if (/^scC\d$/.test(i)) o.pal[+i.slice(3)] = e.target.value; pv(); });
                    $('scFx').onclick = (e) => { const x = e.target.closest('[data-fx]'); if (!x) return; o.fx = x.dataset.fx; $('scFx').querySelectorAll('button').forEach((y) => y.classList.toggle('on', y === x)); };
                    $('scCancel').onclick = () => api.close();
                    $('scOk').onclick = () => { if (!String(o.name).trim()) { uiAlert('给场景起个名字吧'); return; } o.name = o.name.trim(); o.seal = o.seal || o.name.charAt(0); const i = lib.scenes.findIndex((x) => x.id === o.id); if (i >= 0) lib.scenes[i] = o; else lib.scenes.push(o); saveLib(); fin(o); api.close(); };
                });
            sh.onclose = () => fin(null);
        });
    }

    /* ================= 壳 ================= */
    try {
        if (allApps.indexOf('drama') < 0) allApps.push('drama');
        if (!HOME_APPS.some((a) => a.id === 'drama')) HOME_APPS.push({ id: 'drama', name: '剧场', cls: 'drama-icon', face: '(◍•ᴗ•◍)', go: () => openApp('drama') });
        GLYPH.drama = '<path d="M4 6.5c3-1.3 5.5-1 8 .8 2.5-1.8 5-2.1 8-.8V18c-3-1.3-5.5-1-8 .8-2.5-1.8-5-2.1-8-.8z"/><path d="M12 7.3v11.5"/><path d="M7 10.5c1-.2 2-.1 3 .3M14 10.8c1-.4 2-.5 3-.3"/>';
    } catch (e) { }
    const TABS = [['new', '开场'], ['hist', '历史'], ['quote', '摘录'], ['lib', '素材']];
    function ensure() {
        if ($('dramaApp')) return;
        const el = document.createElement('div'); el.id = 'dramaApp'; el.className = 'app-screen hidden'; el.style.position = 'absolute';
        el.innerHTML = '<div class="app-header"><button id="drmBack">‹ 返回</button><span>剧场</span><button class="hdr-btn" id="drmLook">美化</button></div><div class="drm-tabs" id="drmTabs"></div><div class="scroll-area xa-body drm-body" id="drmBody"></div><div class="drm-bar" id="drmBar"></div>';
        ($('callScreen') ? $('callScreen').parentElement : document.body).appendChild(el);
        applyApp(); $('drmBack').onclick = () => goHome();
        $('drmLook').onclick = () => lookSheet();
        $('drmTabs').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; view = b.dataset.tab; render(); };
        new MutationObserver(() => { if (!el.classList.contains('hidden') && !cur) render(); }).observe(el, { attributes: true, attributeFilter: ['class'] });
    }
    function chars() { try { return mainChars(); } catch (e) { return getChars(); } }
    function render() {
        const body = $('drmBody'), bar = $('drmBar'); if (!body) return;
        $('drmTabs').innerHTML = TABS.map((t) => '<button data-tab="' + t[0] + '" class="' + (view === t[0] ? 'on' : '') + '">' + t[1] + (t[0] === 'hist' && idx.length ? '<i>' + idx.length + '</i>' : '') + '</button>').join('');
        const keep = { top: body.scrollTop };
        if (view === 'hist') renderHist(body, bar); else if (view === 'quote') renderQuote(body, bar); else if (view === 'lib') renderLib(body, bar); else renderNew(body, bar);
        body.scrollTop = keep.top;
    }

    /* ================= 开场 ================= */
    function charPicker() {
        const cs = chars(); if (!cs.length) return '<p class="drm-desc">还没有角色，先去「微信」里创建一个角色吧～</p>';
        if (!form.charId || !cs.some((c) => c.id === form.charId)) form.charId = cs[0].id;
        return '<div class="xa-chips">' + cs.map((c) => '<button data-set="charId" data-v="' + esc(c.id) + '" class="' + (form.charId === c.id ? 'on' : '') + '">' + esc(c.name) + '</button>').join('') + '</div>';
    }
    function secCast(T) {
        const cs = chars().filter((c) => c.id !== T.charId); T.cast = (T.cast || []).filter((id) => cs.some((c) => c.id === id)).slice(0, 3);
        if (!cs.length) return sec('cast', '群像', '没有别的角色', '<p class="drm-desc">想演群像，先去「微信」里再创建几位角色～</p>');
        const names = T.cast.map((id) => (getChar(id) || {}).name).filter(Boolean);
        return sec('cast', '群像出场', names.length ? '加上 ' + names.join('、') : '只有主角', '<p class="drm-desc">再请最多 3 位一起出场。每个人都按自己的人设说话，彼此也会互动；主角的记忆会被用上并写回，其他人各记各的。</p><div class="xa-chips">' +
            cs.map((c) => '<button data-multi="cast" data-max="3" data-v="' + esc(c.id) + '" class="' + (T.cast.indexOf(c.id) >= 0 ? 'on' : '') + '">' + esc(c.name) + '</button>').join('') + '</div>' +
            (T.cast.length ? '<div class="drm-gt">戏份怎么分</div>' + chipSet(T, 'castMode', ['自然分配', '每人都要有戏份', '以主角为主']) + area(T, 'castRel', '他们之间的关系 / 气氛（可空）', '例如：小A和小B是多年死党，一见面就拌嘴；小C是新来的，有点拘谨', 3) : ''), T.cast.length > 0);
    }
    function renderNew(body, bar) {
        { const cs0 = chars(); if (cs0.length && (!form.charId || !cs0.some((c) => c.id === form.charId))) form.charId = cs0[0].id; }
        body.onclick = null; const open = {}; body.querySelectorAll('details[data-sec]').forEach((d) => { open[d.dataset.sec] = d.open; });
        const sc = sceneOf(form), c = getChar(form.charId);
        body.innerHTML = '<div class="drm-hero" style="--p1:' + sc.pal[0] + ';--p2:' + sc.pal[1] + ';--p3:' + sc.pal[2] + '"><i class="seal">' + esc(sc.seal) + '</i><div><b>' + esc(sc.name) + (evText(form) ? ' · ' + esc(evText(form)) : '') + '</b><small>' + esc(c ? c.name + (form.cast.length ? ' 等 ' + (form.cast.length + 1) + ' 人' : '') : '还没选角色') + ' × 我 · ' + (MEMS.find((x) => x[0] === form.mem) || MEMS[0])[1].split(' · ')[0] + '</small></div></div>' +
            '<div class="drm-row top"><div><b>主角</b></div><button class="drm-mini" id="drmPreset">开场模板</button></div>' + charPicker() +
            secMem(form) + secCast(form) + secScene(form, true) + secEvent(form) + secTime(form) + secRole(form) + secStyle(form) + secExtra(form, true) + secPanel(form) + '<div class="drm-gap"></div>';
        body.querySelectorAll('details[data-sec]').forEach((d) => { if (open[d.dataset.sec] !== undefined) d.open = open[d.dataset.sec]; });
        bar.innerHTML = '<span>' + esc(c ? c.name + (form.cast.length ? ' 等 ' + (form.cast.length + 1) + ' 人' : '') : '未选角色') + ' · ' + esc(sc.name) + '</span><button class="drm-mini" id="drmSave">存为模板</button><button class="pri" id="drmGo">开演</button>';
        bar.className = 'drm-bar';
        $('drmGo').onclick = start; $('drmSave').onclick = savePreset; $('drmPreset').onclick = presetSheet;
        if (!body._bound) { body._bound = true; bindForm(body, form, (typing) => { saveForm(); if (!typing) renderNew(body, bar); }, { ai: suggest }); }
    }
    async function suggest() {
        const c = getChar(form.charId); if (!c) { uiAlert('先选一个角色～'); return; } if (busy) return;
        const me = myName(c); busy = ++token; const my = busy; const btn = document.querySelector('[data-ai="pick"]'); if (btn) { btn.textContent = 'TA 正在想…'; btn.disabled = true; }
        let list = [];
        try {
            const fake = { setup: form, turns: [], scene: sceneOf(form), charId: c.id };
            const cs0 = castOf(fake), grp0 = cs0.length > 1;
            const sys = (grp0 ? '你们是「' + cs0.map((x) => x.name).join('」「') + '」几位角色，要一起和我演一场戏。请站在整个群体的角度，根据每个人的人设和彼此、与我的关系，挑出 4 个「最适合你们几位同时出现的场景 + 事件」，要让每个人都有发挥的空间。\n只输出 JSON 数组，不要任何别的文字：[{"scene":"场景名(8字内)","desc":"一句话场景描述(40字内)","event":"事件(16字内)","why":"为什么适合你们(24字内)"}]\n\n' + cs0.map((x) => '===角色资料：' + x.name + '===\n' + String(cardOf(x)).slice(0, 1200)).join('\n\n') : '你是「' + c.name + '」本人。请根据你的人设（性格、爱好、生活习惯、与我的关系）和你对我的了解，挑出 4 个「最像你会和我一起出现的场景 + 事件」。必须贴合人设、各有不同，不要千篇一律。\n只输出 JSON 数组，不要任何别的文字：[{"scene":"场景名(8字内)","desc":"一句话场景描述(40字内)","event":"事件(16字内)","why":"为什么这么贴合你(24字内)"}]\n\n===角色资料===\n' + cardOf(c) + memText(c, fake));
            const raw = await chatCompletion([{ role: 'system', content: sys }, { role: 'user', content: '我是「' + me + '」。给我 4 个选择吧。' }], 1.0);
            if (my !== token) return; const m = /\[[\s\S]*\]/.exec(String(raw)); list = JSON.parse(m ? m[0] : '[]').filter((x) => x && x.scene).slice(0, 4);
        } catch (e) { uiAlert('没挑成：' + (e && e.message || '格式不对，再试一次')); }
        if (my === token) busy = 0; render();
        if (!list.length) return;
        const sh = sheet('TA 觉得这些很适合我们', '<div class="drm-pick">' + list.map((x, i) => '<button data-i="' + i + '"><b>' + esc(x.scene) + ' · ' + esc(x.event || '自然发生') + '</b><small>' + esc(x.desc || '') + (x.why ? '（' + esc(x.why) + '）' : '') + '</small></button>').join('') + '</div>', (b, api) => {
            b.onclick = (e) => { const x = e.target.closest('[data-i]'); if (!x) return; const it = list[+x.dataset.i]; form.tmpScene = guessScene(it.scene, it.desc); form.scene = 'tmp'; form.event = ''; form.eventFree = String(it.event || ''); saveForm(); api.close(); render(); };
        });
    }
    function guessScene(name, desc) {
        const k = String(name) + String(desc), map = [[/雨/, 'bus'], [/海|湖|河|水|泳/, 'sea'], [/书|图书|书店/, 'lib'], [/雪/, 'snow'], [/樱|花/, 'sakura'], [/家|厨房|客厅|卧室|阳台/, 'home'], [/咖啡|茶|甜品|店/, 'cafe'], [/山|林|野|露营/, 'cabin'], [/天台|屋顶|晚霞/, 'roof'], [/车|站|机场|路/, 'train'], [/教室|学校|操场/, 'school'], [/夜|凌晨/, 'store'], [/庭|园|古/, 'court'], [/祭|烟火|夏夜/, 'fest'], [/乐园|游乐/, 'park']];
        let base = null; map.some((m) => { if (m[0].test(k)) { base = SCENES.find((s) => s.id === m[1]); return true; } return false; });
        if (!base) { let h = 0; for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; base = SCENES[h % (SCENES.length - 1)]; }
        return { id: 'tmp', name: String(name).slice(0, 10), seal: String(name).charAt(0), desc: String(desc || '').slice(0, 60), pal: base.pal.slice(), fx: base.fx };
    }
    function savePreset() {
        uiPrompt('给这套开场起个名字：', '', { placeholder: '例如：雨天咖啡店·慢热' }).then((v) => {
            if (v === null) return; const n = String(v).trim().slice(0, 20); if (!n) return;
            lib.presets.unshift({ id: uid('p'), name: n, form: clone(form), ts: Date.now() }); lib.presets = lib.presets.slice(0, 40); saveLib(); uiAlert('已存为模板', 1400); if (view === 'lib') render();
        });
    }
    function presetSheet() {
        if (!lib.presets.length) { uiAlert('还没有模板：设置好一套开场后，点底部「存为模板」', 2600); return; }
        sheet('开场模板', '<div class="drm-pick">' + lib.presets.map((p) => '<button data-p="' + p.id + '"><b>' + esc(p.name) + '</b><small>' + esc((sceneOf(p.form).name) + (evText(p.form) ? ' · ' + evText(p.form) : '')) + '</small></button>').join('') + '</div>', (b, api) => {
            b.onclick = (e) => { const x = e.target.closest('[data-p]'); if (!x) return; const p = lib.presets.find((q) => q.id === x.dataset.p); if (!p) return; const keepChar = form.charId; form = Object.assign({}, clone(DEF_FORM), clone(p.form)); if (keepChar && getChar(keepChar)) form.charId = keepChar; fixShape(); saveForm(); api.close(); render(); };
        });
    }
    function start() {
        const c = getChar(form.charId); if (!c) { uiAlert('先选一个角色～'); return; }
        const s = newSession(form); cur = s; saveS(s); saveForm(); openPlay(true);
        if (form.opener !== 'me') gen('open');
    }

    /* ================= 历史 / 摘录 / 素材 ================= */
    function renderHist(body, bar) {
        bar.className = 'drm-bar hidden'; bar.innerHTML = '';
        const list = idx.slice().sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.upd - a.upd);
        body.onclick = null;
        if (!list.length) { body.innerHTML = '<div class="xa-empty">还没有演过的戏<br>在「开场」里选好角色和场景，点「开演」<br>每一回合都会自动存在这里</div>'; return; }
        body.innerHTML = '<div class="drm-search"><input id="drmQ" placeholder="搜索标题、角色、场景"></div><div id="drmHL">' + histRows(list, '') + '</div>';
        $('drmQ').oninput = (e) => { $('drmHL').innerHTML = histRows(list, e.target.value.trim()); };
        body.onclick = async (e) => {
            const r = e.target.closest('[data-s]'); if (!r) return; const id = r.dataset.s;
            if (e.target.closest('[data-more]')) {
                const m = idx.find((x) => x.id === id); const v = await pick(m.title, [{ v: 'ren', label: '重命名' }, { v: 'pin', label: m.pin ? '取消置顶' : '置顶' }, { v: 'cp', label: '复制全文' }, { v: 'dl', label: '保存为文本文件' }, { v: 'del', label: '删除这场戏', danger: 1 }]); if (!v) return;
                const s = loadS(id); if (!s) return;
                if (v === 'ren') { const n = await uiPrompt('新的名字：', s.title); if (n && String(n).trim()) { s.title = String(n).trim().slice(0, 30); saveS(s); render(); } }
                else if (v === 'pin') { s.pin = !s.pin; saveS(s); render(); } else if (v === 'cp') { copyText(toText(s)); uiAlert('已复制', 1200); } else if (v === 'dl') download(s);
                else if (v === 'del') { if (await uiConfirm('删除这场戏吗？删除后无法恢复。')) { delS(id); render(); } }
                return;
            }
            const s = loadS(id); if (!s) { uiAlert('这场戏的数据找不到了'); delS(id); render(); return; } if (!getChar(s.charId)) { uiAlert('这场戏的角色已被删除，只能查看不能继续演'); }
            cur = s; openPlay(false);
        };
    }
    function histRows(list, q) {
        const f = list.filter((m) => !q || (m.title + m.charName + m.scene).indexOf(q) >= 0);
        return f.length ? f.map((m) => '<div class="drm-hr" data-s="' + m.id + '"><i class="seal" style="--p1:' + m.pal[0] + ';--p2:' + m.pal[1] + ';--p3:' + m.pal[2] + '">' + esc(m.seal) + '</i><div class="l"><b>' + (m.pin ? '<em>置顶</em>' : '') + esc(m.title) + '</b><span>' + esc(m.charName) + ' · ' + esc(m.scene) + ' · ' + m.n + ' 段' + (m.ch ? ' · ' + m.ch + ' 章' : '') + '</span><small>' + ({ rw: '记忆读写', ro: '记忆只读', none: '独立' }[m.mem] || '') + ' · ' + fmtT(m.upd) + '</small></div><button class="drm-mini" data-more="1">更多</button></div>').join('') : '<div class="xa-empty">没有找到</div>';
    }
    function download(s) {
        try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toText(s)], { type: 'text/plain;charset=utf-8' })); a.download = (s.title || '剧场') + '.txt'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); } catch (e) { copyText(toText(s)); uiAlert('已复制到剪贴板'); }
    }
    function renderQuote(body, bar) {
        bar.className = 'drm-bar hidden'; bar.innerHTML = ''; const q = jget(KQ, []);
        if (!q.length) { body.innerHTML = '<div class="xa-empty">还没有摘录<br>演戏时点一段文字，选「摘录」，喜欢的句子会收在这里</div>'; body.onclick = null; return; }
        body.innerHTML = q.map((x) => '<div class="drm-q" data-q="' + x.id + '"><p>' + inline(esc(x.text)).replace(/\n/g, '<br>') + '</p><div><span>' + esc(x.who) + ' · ' + esc(x.scene) + ' · ' + new Date(x.ts).toLocaleDateString() + '</span><button class="drm-mini" data-cp="1">复制</button><button class="drm-mini dan" data-rm="1">删除</button></div></div>').join('');
        body.onclick = async (e) => { const r = e.target.closest('[data-q]'); if (!r) return; const id = r.dataset.q; if (e.target.closest('[data-cp]')) { copyText((q.find((x) => x.id === id) || {}).text || ''); uiAlert('已复制', 1200); } else if (e.target.closest('[data-rm]')) { if (await uiConfirm('删除这条摘录吗？')) { jset(KQ, jget(KQ, []).filter((x) => x.id !== id)); render(); } } };
    }
    function renderLib(body, bar) {
        bar.className = 'drm-bar hidden'; bar.innerHTML = '';
        const chipsAll = []; Object.keys(lib.chips).forEach((k) => (lib.chips[k] || []).forEach((v) => chipsAll.push([k, v])));
        const LN = { event: '事件', weather: '天气', rel: '关系', style: '文风', tone: '基调', field: '状态栏字段' };
        body.innerHTML = '<div class="xa-title">我的场景</div>' + (lib.scenes.length ? '<div class="drm-sg">' + lib.scenes.map((s) => '<button class="drm-sc" data-esc="' + s.id + '" style="--p1:' + s.pal[0] + ';--p2:' + s.pal[1] + ';--p3:' + s.pal[2] + '"><i class="seal">' + esc(s.seal) + '</i><span>' + esc(s.name) + '</span></button>').join('') + '</div>' : '<p class="drm-desc">还没有自己设计的场景。</p>') + '<div class="xa-btns"><button data-new="1">＋设计一个场景</button></div>' +
            '<div class="xa-title">我的开场模板</div>' + (lib.presets.length ? lib.presets.map((p) => '<div class="drm-hr" data-p="' + p.id + '"><div class="l"><b>' + esc(p.name) + '</b><span>' + esc(sceneOf(p.form).name + (evText(p.form) ? ' · ' + evText(p.form) : '')) + '</span></div><button class="drm-mini" data-use="1">载入</button><button class="drm-mini dan" data-rmp="1">删除</button></div>').join('') : '<p class="drm-desc">在「开场」页底部点「存为模板」。</p>') +
            '<div class="xa-title">我的事件分组</div>' + (lib.evGroups.length ? lib.evGroups.map((g) => '<div class="drm-hr" data-eg="' + g.id + '"><div class="l"><b>' + esc(g.name) + '</b><span>' + esc(g.items.join('、')) + '</span></div><button class="drm-mini" data-ege="1">编辑</button><button class="drm-mini dan" data-egd="1">删除</button></div>').join('') : '<p class="drm-desc">把常用事件按类别收成一组，开场页会单独显示这一组。</p>') + '<div class="xa-btns"><button data-egn="1">＋新建事件分组</button></div>' +
            '<div class="xa-title">我加的选项词</div>' + (chipsAll.length ? '<div class="xa-chips">' + chipsAll.map((c) => '<button data-rmc="' + c[0] + '|' + esc(c[1]) + '">' + (LN[c[0]] || c[0]) + '：' + esc(c[1]) + ' ×</button>').join('') + '</div>' : '<p class="drm-desc">在开场页点「＋自己写」加的词会收在这里，点一下可删除。</p>') +
            '<div class="xa-title">数据</div><div class="xa-btns"><button data-exp="1">导出素材（复制）</button><button data-imp="1">导入素材</button></div><div class="drm-gap"></div>';
        body.onclick = async (e) => {
            const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
            if (d.egn !== undefined || d.ege !== undefined) {
                const g = d.ege !== undefined ? lib.evGroups.find((x) => x.id === b.closest('[data-eg]').dataset.eg) : null;
                const name = await uiPrompt('分组名字：', g ? g.name : '', { placeholder: '例如：我们的小日常' }); if (!name || !String(name).trim()) return;
                const items = await uiPrompt('这一组有哪些事件？一行一个：', g ? g.items.join('\n') : '', { multiline: true }); if (items === null) return;
                const arr = String(items).split(/[\n，,、]/).map((x) => x.trim()).filter(Boolean).slice(0, 30); if (!arr.length) { uiAlert('至少写一个事件'); return; }
                if (g) { g.name = String(name).trim().slice(0, 12); g.items = arr; } else lib.evGroups.push({ id: uid('eg'), name: String(name).trim().slice(0, 12), items: arr });
                saveLib(); render(); return;
            }
            if (d.egd !== undefined) { if (await uiConfirm('删除这个分组吗？')) { lib.evGroups = lib.evGroups.filter((x) => x.id !== b.closest('[data-eg]').dataset.eg); saveLib(); render(); } return; }
            if (d.esc) { const s = lib.scenes.find((x) => x.id === d.esc); const r = await sceneEditor(s); if (r) render(); else if (s && await uiConfirm('要删除场景「' + s.name + '」吗？')) { lib.scenes = lib.scenes.filter((x) => x.id !== s.id); saveLib(); render(); } return; }
            if (d.new) { await sceneEditor(null); render(); return; }
            if (d.use) { const p = lib.presets.find((q) => q.id === b.closest('[data-p]').dataset.p); if (p) { form = Object.assign({}, clone(DEF_FORM), clone(p.form)); fixShape(); saveForm(); view = 'new'; render(); } return; }
            if (d.rmp) { if (await uiConfirm('删除这个模板吗？')) { lib.presets = lib.presets.filter((q) => q.id !== b.closest('[data-p]').dataset.p); saveLib(); render(); } return; }
            if (d.rmc) { const i = d.rmc.indexOf('|'), k = d.rmc.slice(0, i), v = d.rmc.slice(i + 1); lib.chips[k] = (lib.chips[k] || []).filter((x) => x !== v); saveLib(); render(); return; }
            if (d.exp) { copyText(JSON.stringify({ drama: 1, scenes: lib.scenes, chips: lib.chips, presets: lib.presets })); uiAlert('已复制，粘贴到别处保存即可', 1800); return; }
            if (d.imp) { const v = await uiPrompt('把导出的素材文字粘贴到这里：', '', { multiline: true }); if (!v) return; try { const o = JSON.parse(v); if (!o || !o.drama) throw 0; (o.scenes || []).forEach((s) => { if (s && s.name && !lib.scenes.some((x) => x.id === s.id)) lib.scenes.push(s); }); Object.keys(o.chips || {}).forEach((k) => { lib.chips[k] = Array.from(new Set((lib.chips[k] || []).concat(o.chips[k] || []))); }); (o.presets || []).forEach((p) => { if (p && p.form && !lib.presets.some((x) => x.id === p.id)) lib.presets.push(p); }); saveLib(); render(); uiAlert('导入好了', 1500); } catch (er) { uiAlert('这段文字不是剧场素材'); } }
        };
    }

    /* ================= 演出页（阅读 + 输入） ================= */
    const memLabel = (s) => ({ rw: '记忆读写', ro: '记忆只读', none: '独立' }[s.setup.mem] || '');
    function openPlay() {
        const app = $('dramaApp'), s = cur; if (!app || !s) return; const old = $('drmPlay'); if (old) old.remove();
        optOpen = !!cfg.optOpen; optBusy = false; const p = document.createElement('div'); p.id = 'drmPlay'; p.className = 'drm-play';
        p.innerHTML = '<div class="drm-bg"></div><div class="drm-fx"></div>' +
            '<div class="drm-top"><button id="drmPb" aria-label="返回">‹</button><div class="drm-tt"><b id="drmTitle"></b><small id="drmSub"></small></div><button id="drmPm">更多</button></div>' +
            '<div class="drm-stat drm-h" id="drmStat"></div>' +
            '<div class="drm-scroll" id="drmScroll"><div class="drm-read" id="drmRead"></div></div>' +
            '<div class="drm-dock"><div class="drm-optp drm-h" id="drmOptP"></div><div class="drm-opts drm-h" id="drmOpts"></div><div class="drm-quick drm-h" id="drmQuick"></div>' +
            '<div class="drm-in"><textarea id="drmInput" rows="1" placeholder="写下你的动作或对白…"></textarea></div>' +
            '<div class="drm-btns"><button data-ins="q">「」</button><button data-ins="p">（）</button><button id="drmQk">快捷</button><i></i><button id="drmCont">让 TA 继续</button><button class="pri" id="drmSend">发送</button></div></div>';
        p.style.setProperty('--drm-st', getComputedStyle(app).paddingTop || '48px'); app.appendChild(p); app.classList.add('playing');
        applyLook(p); applyScene(p, s.scene); p.dataset.fx = s.scene.fx; refreshFx();
        $('drmPb').onclick = closePlay; $('drmPm').onclick = moreMenu;
        $('drmRead').onclick = (e) => { if (e.target.closest('[data-cancel]')) { token++; busy = 0; busyS = null; renderRead(); renderDock(); return; } const t = e.target.closest('.drm-t'); if (t) turnActs(+t.dataset.i); };
        const inp = $('drmInput'); const grow = () => { inp.style.height = 'auto'; inp.style.height = Math.min(inp.scrollHeight, 150) + 'px'; };
        inp.oninput = grow; inp.onkeydown = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); send(); } };
        p.querySelectorAll('[data-ins]').forEach((b) => b.onclick = () => { const q = (cur.setup.quote || '「」'), a = b.dataset.ins === 'q' ? q.charAt(0) : '（', z = b.dataset.ins === 'q' ? q.charAt(1) : '）', i = inp.selectionStart || 0, j = inp.selectionEnd || 0; inp.value = inp.value.slice(0, i) + a + inp.value.slice(i, j) + z + inp.value.slice(j); inp.focus(); inp.selectionStart = inp.selectionEnd = i + 1 + (j - i); grow(); });
        $('drmQk').onclick = () => { const q = $('drmQuick'); if (q.classList.contains('drm-h')) { q.innerHTML = (cfg.quick.length ? cfg.quick.map((x, i) => '<button data-qi="' + i + '">' + esc(x) + '</button>').join('') : '<span>在「美化」里添加快捷短语</span>'); q.classList.remove('drm-h'); } else q.classList.add('drm-h'); };
        $('drmQuick').onclick = (e) => { const b = e.target.closest('[data-qi]'); if (!b) return; const v = cfg.quick[+b.dataset.qi]; inp.value = inp.value ? inp.value + v : v; $('drmQuick').classList.add('drm-h'); inp.focus(); grow(); };
        const pick = (i, mode) => { const v = allOpts(cur.turns[cur.turns.length - 1])[i]; if (!v || busy) return; optOpen = false; if (mode === 'send') { inp.value = v; renderDock(); send(); } else { inp.value = v; renderDock(); inp.focus(); try { inp.setSelectionRange(v.length, v.length); } catch (e) { } grow(); } };
        $('drmOpts').onclick = (e) => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.optt) { optOpen = !optOpen; renderDock(); }
            else if (b.dataset.retry) gen(kindAfter(cur)); else if (b.dataset.open) gen('open');
        };
        $('drmOptP').onclick = async (e) => {
            const b = e.target.closest('button'); if (!b || !cur) return; const last = cur.turns[cur.turns.length - 1];
            if (b.dataset.opt !== undefined) pick(+b.dataset.opt, cfg.optSend ? 'send' : 'fill');
            else if (b.dataset.alt !== undefined) pick(+b.dataset.alt, cfg.optSend ? 'fill' : 'send');
            else if (b.dataset.udel !== undefined) { if (last && last.uopts) { last.uopts.splice(+b.dataset.udel, 1); saveS(cur); renderDock(); } }
            else if (b.dataset.uadd) { const v = await uiPrompt('写一个自己的选项：', '', { placeholder: '短一点，比如：安静地靠在一起' }); const t = v && String(v).trim(); if (!t || !last || last.role !== 'ai') return; last.uopts = (last.uopts || []).concat(t.slice(0, 80)).slice(-5); saveS(cur); renderDock(); }
            else if (b.dataset.regen) regenOpts();
        };
        inp.addEventListener('input', () => { if (optOpen) { optOpen = false; renderDock(); } });
        async function regenOpts() {
            const s = cur; if (!s || busy || optBusy) return; const last = s.turns[s.turns.length - 1]; if (!last || last.role !== 'ai') return;
            optBusy = true; renderDock();
            try {
                const raw = String(await chatCompletion(buildMessages(s, 'opts'), Math.max(0.3, Math.min(1.5, +cfg.temp || 1))) || ''), mo = /\[\[\s*选项\s*\]\]([\s\S]*)$/.exec(raw), o = parseOpts(mo ? mo[1] : raw);
                if (!o.length) throw new Error('这次没生成出选项，再试一次');
                if (s.turns[s.turns.length - 1] === last) { last.opts = o; saveS(s); }
            } catch (e) { uiAlert('换选项失败：' + (e && e.message || e)); }
            optBusy = false; if (cur === s) renderDock();
        }
        $('drmCont').onclick = () => { if (!busy) gen('cont'); }; $('drmSend').onclick = send;
        // 键盘弹出 / 收起、不同机型可视高度不同：阅读区高度一变，原本贴在底部的就继续贴着底部
        const sc0 = $('drmScroll'); let stick = true;
        sc0.addEventListener('scroll', () => { stick = sc0.scrollHeight - sc0.scrollTop - sc0.clientHeight < 90; }, { passive: true });
        if (window.ResizeObserver) new ResizeObserver(() => { if (stick) sc0.scrollTop = sc0.scrollHeight; }).observe(sc0);
        applyApp();
        renderHead(); renderRead('bottom'); renderDock(); renderStat();
    }
    function refreshFx() { const p = $('drmPlay'); if (!p || !cur) return; paintFx(p.querySelector('.drm-fx'), fxKind(cur.scene)); applyScene(p, cur.scene); }
    function closePlay() { const p = $('drmPlay'); if (p) p.remove(); const app = $('dramaApp'); if (app) app.classList.remove('playing'); cur = null; render(); }
    function renderHead() { const s = cur; if (!s || !$('drmTitle')) return; $('drmTitle').textContent = s.title; $('drmSub').textContent = s.charName + ' · ' + s.scene.name + ' · ' + memLabel(s); }
    function kindAfter(s) { const l = s.turns[s.turns.length - 1]; if (!l) return 'open'; return l.role === 'brk' && l.ask ? 'brk' : 'reroll'; }
    function turnHtml(t, i, s, me, c) {
        const key = t.id || ('i' + i);
        if (t.role === 'brk') return '<div class="drm-brk' + (t.kind === 'chapter' ? ' ch' : '') + '" data-i="' + i + '"><i class="orn"></i><span>' + dcSpan('brk', key) + esc(t.text) + dcSpan('brk', key + 'b') + '</span><i class="orn"></i></div>';
        const isMe = t.role === 'user', label = s.setup && s.setup.cast && s.setup.cast.length ? String(s.charName).replace(/、/g, ' · ') : (c ? c.name : s.charName);
        return '<section class="drm-t ' + (isMe ? 'me' : 'ai') + '" data-i="' + i + '"><header data-seal="' + esc(s.scene.seal) + '"><em>' + esc(isMe ? me : wrapName(label)) + '</em>' + (isMe ? '' : dcSpan('head', key)) + '</header>' + (isMe ? '' : dcSpan('corner', key, 'corner')) + '<div class="drm-tx">' + fmt(t.text) + '</div>' + (isMe ? '' : dcSpan('tail', key, 'tail')) + '</section>';
    }
    function renderRead(mode) {
        const p = $('drmPlay'), s = cur; if (!p || !s) return; const rd = $('drmRead'), sc = $('drmScroll'), c = getChar(s.charId), me = c ? myName(c) : '我';
        let h = s.turns.map((t, i) => turnHtml(t, i, s, me, c)).join('');
        if (!s.turns.length && !(busy && busyS === s) && cfg.empty !== 'none') {
            const hint = s.setup.opener === 'me' ? '由你先开场：写下第一个动作或对白吧' : '点下面的按钮，让 TA 写开场';
            h = cfg.empty === 'full' ? '<div class="drm-empty">' + dcSpan('busy', 'e') + '<i class="seal">' + esc(s.scene.seal) + '</i><b>' + esc(s.scene.name) + '</b><p>' + esc(s.scene.desc || '') + '</p><small>' + hint + '</small></div>'
                : '<div class="drm-empty mini">' + dcSpan('busy', 'e') + '<b>' + esc(s.scene.name) + '</b><span>' + esc(s.scene.desc || '') + '</span><small>' + hint + '</small></div>';
        }
        if (busy && busyS === s) h += '<div class="drm-busy">' + dcSpan('busy', 'b' + busy) + '<span><i></i><i></i><i></i></span><em>' + esc(s.charName) + ' 正在写…</em><button data-cancel="1">取消</button></div>';
        rd.innerHTML = h; rd.classList.toggle('empty', !s.turns.length);
        if (mode === 'bottom') sc.scrollTop = sc.scrollHeight;
        else if (mode === 'lastai') { const els = rd.querySelectorAll('.drm-t.ai'), el = els[els.length - 1]; if (el) el.classList.add('fresh'); if (el) sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 12; }
    }
    function renderDock() {
        const p = $('drmPlay'), s = cur; if (!p || !s) return; const last = s.turns[s.turns.length - 1], mine = busy && busyS === s; let h = '', ph = '';
        if (!mine) {
            if (!last && s.setup.opener !== 'me') h = '<button class="retry" data-open="1">让 TA 写开场</button>';
            else if (last && last.role === 'ai' && s.setup.opts) {
                const ai = cleanOpts(last.opts), us = last.uopts || [], tot = ai.length + us.length, sendMode = !!cfg.optSend;
                h = '<button class="drm-optt' + (optOpen ? ' on' : '') + '" data-optt="1">选项' + (tot ? ' ' + tot : '') + IC.up + '</button>';
                const row = (x, i, u, j) => '<div class="drm-opp-row' + (u ? ' u' : '') + '"><button class="t" data-opt="' + i + '"><i class="n">' + (i + 1) + '</i><span class="x">' + esc(x) + '</span>' + (u ? '<em class="mine">我写的</em>' : '') + '</button><button class="s" data-alt="' + i + '" aria-label="' + (sendMode ? '填入输入框' : '直接发送') + '">' + (sendMode ? IC.pen : IC.send) + '</button>' + (u ? '<button class="s del" data-udel="' + j + '" aria-label="删除这个选项">' + IC.x + '</button>' : '') + '</div>';
                ph = '<div class="drm-opp-hd"><b>选项</b><span>' + (sendMode ? '点文字直接发送，点笔先填入输入框' : '点文字填入输入框，可改；点右边箭头直接发送') + '</span></div><div class="drm-opp-list">' +
                    (tot ? ai.map((x, i) => row(x, i, 0)).join('') + us.map((x, j) => row(x, ai.length + j, 1, j)).join('') : '<p class="drm-opp-none">这一回合没有可用的选项，可以换一批，或者自己写一个。</p>') +
                    '</div><div class="drm-opp-foot"><button data-uadd="1">' + IC.plus + '自己写一个</button><button data-regen="1"' + (optBusy ? ' disabled' : '') + '>' + IC.re + (optBusy ? '生成中…' : '换一批') + '</button></div>';
            }
            else if (last && (last.role === 'user' || (last.role === 'brk' && last.ask))) h = '<button class="retry" data-retry="1">TA 还没回应，点这里重试</button>';
        }
        const o = $('drmOpts'); o.innerHTML = h; o.classList.toggle('drm-h', !h);
        const pp = $('drmOptP'); if (pp) { pp.innerHTML = ph; pp.classList.toggle('drm-h', !ph || !optOpen); }
        $('drmSend').disabled = !!busy; $('drmCont').disabled = !!busy;
    }
    function renderStat() {
        const p = $('drmPlay'), s = cur; if (!p || !s) return; let list = null;
        for (let i = s.turns.length - 1; i >= 0; i--) { const t = s.turns[i]; if (t.role === 'ai' && t.status && t.status.length) { list = t.status; break; } }
        const st = $('drmStat'); st.innerHTML = s.setup.status && list ? list.map((x) => '<span><b>' + esc(x[0]) + '</b>' + esc(x[1]) + '</span>').join('') : ''; st.classList.toggle('drm-h', !st.innerHTML);
    }
    function send() {
        const s = cur, inp = $('drmInput'); if (!s || busy || !inp) return; const v = inp.value.trim(); if (!v) return;
        optOpen = false; s.turns.push({ id: uid('t'), role: 'user', text: v, ts: Date.now() }); inp.value = ''; inp.style.height = 'auto'; saveS(s); renderStat(); gen('send');
    }

    /* —— 对某一段的操作 —— */
    async function turnActs(i) {
        const s = cur; if (!s || busy) return; const t = s.turns[i]; if (!t) return; const isLast = i === s.turns.length - 1, items = [];
        if (t.role === 'ai') { items.push({ v: 'quote', label: '摘录这段' }); items.push({ v: 'redo', label: isLast ? '重写这一段' : '从这里重写', sub: isLast ? '换一种写法，不满意可以多次重写' : '删掉这段和之后的内容，重新写' }); }
        if (t.role === 'user' && !isLast) items.push({ v: 'again', label: '从这里让 TA 重新回应', sub: '删掉这句之后的内容' });
        if (t.role !== 'brk') items.push({ v: 'edit', label: '编辑文字' });
        if (!isLast) items.push({ v: 'back', label: '回到这里', sub: '删掉这一段之后的所有内容' });
        items.push({ v: 'del', label: '删除这一段', danger: 1 });
        const v = await pick(t.role === 'ai' ? s.charName : t.role === 'user' ? '我的这一段' : '转场', items); if (!v) return;
        const fix = () => { s.sumUpTo = Math.min(s.sumUpTo || 0, s.turns.length); s.chStart = Math.min(s.chStart || 0, s.turns.length); };
        if (v === 'quote') { const x = await uiPrompt('摘录（可以裁剪成喜欢的那几句）：', t.text, { multiline: true }); if (x && String(x).trim()) { const q = jget(KQ, []); q.unshift({ id: uid('q'), text: String(x).trim(), who: s.charName, scene: s.scene.name, ts: Date.now(), sid: s.id }); jset(KQ, q.slice(0, 300)); uiAlert('已收进「摘录」', 1400); } }
        else if (v === 'edit') { const x = await uiPrompt('编辑：', t.text, { multiline: true }); if (x !== null && String(x).trim()) { t.text = String(x).trim(); saveS(s); renderRead(); } }
        else if (v === 'redo' || v === 'again') {
            if (!isLast && !(await uiConfirm('会删掉这里之后的内容，继续吗？'))) return;
            s.turns.splice(v === 'redo' ? i : i + 1); fix(); saveS(s); renderStat(); gen(kindAfter(s));
        }
        else if (v === 'back') { if (!(await uiConfirm('会删掉这一段之后的所有内容，继续吗？'))) return; s.turns.splice(i + 1); fix(); saveS(s); renderRead('bottom'); renderDock(); renderStat(); }
        else if (v === 'del') { if (!(await uiConfirm('删除这一段吗？'))) return; s.turns.splice(i, 1); fix(); saveS(s); renderRead(); renderDock(); renderStat(); }
    }

    /* —— 更多菜单 —— */
    async function moreMenu() {
        const s = cur; if (!s) return;
        const v = await pick(s.title, [
            { v: 'brk', label: '转场 / 换场景', sub: '时间流逝，或者去另一个地方' }, { v: 'set', label: '本场设置', sub: '记忆方式、文风、篇幅、状态栏……随时可改' },
            { v: 'look', label: '美化', sub: '版式、字体、颜色、特效' }, { v: 'sum', label: '前情提要与章节' },
            { v: 'end', label: '结束本章', sub: s.setup.mem === 'rw' ? '整理小结，并存入 TA 的记忆' : '整理这一章的小结' },
            { v: 'cp', label: '复制全文' }, { v: 'dl', label: '保存为文本文件' }, { v: 'ren', label: '重命名' }]);
        if (v === 'brk') breakSheet(); else if (v === 'set') settingSheet(); else if (v === 'look') lookSheet(); else if (v === 'sum') summarySheet(); else if (v === 'end') endChapter();
        else if (v === 'cp') { copyText(toText(s)); uiAlert('已复制', 1200); } else if (v === 'dl') download(s);
        else if (v === 'ren') { const n = await uiPrompt('新的名字：', s.title); if (n && String(n).trim()) { s.title = String(n).trim().slice(0, 30); saveS(s); renderHead(); } }
    }
    function resheet(box, T, htmlFn, save) {
        return (typing) => {
            save(); if (typing) return; const open = {}; box.querySelectorAll('details[data-sec]').forEach((d) => { open[d.dataset.sec] = d.open; });
            box.innerHTML = htmlFn(); box.querySelectorAll('details[data-sec]').forEach((d) => { if (open[d.dataset.sec] !== undefined) d.open = open[d.dataset.sec]; });
            renderHead(); renderDock(); renderStat();
        };
    }
    function settingSheet() {
        const s = cur, T = s.setup, html = () => secMem(T) + secCast(T) + secStyle(T) + secExtra(T, false) + secPanel(T);
        sheet('本场设置', '<div id="drmSet">' + html() + '</div><p class="drm-desc">改动从下一回合开始生效。</p>', (b) => { const box = b.querySelector('#drmSet'); bindForm(box, T, resheet(box, T, html, () => { syncCast(s); saveS(s); })); });
    }
    function breakSheet() {
        const s = cur, o = { sel: 'keep', time: '', ask: true };
        const html = () => '<div class="drm-gt">去哪里</div><div class="drm-sg"><button class="drm-sc' + (o.sel === 'keep' ? ' on' : '') + '" data-bs="keep" style="--p1:' + s.scene.pal[0] + ';--p2:' + s.scene.pal[1] + ';--p3:' + s.scene.pal[2] + '"><i class="seal">' + esc(s.scene.seal) + '</i><span>留在原地</span></button>' +
            allScenes().filter((x) => x.id !== s.scene.id).map((x) => '<button class="drm-sc' + (o.sel === x.id ? ' on' : '') + '" data-bs="' + esc(x.id) + '" style="--p1:' + x.pal[0] + ';--p2:' + x.pal[1] + ';--p3:' + x.pal[2] + '"><i class="seal">' + esc(x.seal) + '</i><span>' + esc(x.name) + '</span></button>').join('') + '<button class="drm-sc add" data-bs="+"><i class="seal">＋</i><span>自己设计</span></button></div>' +
            '<label class="drm-f"><span>过了多久 / 现在是什么时候（可空）</span><input id="bsTime" value="' + esc(o.time) + '" placeholder="例如：三个小时后 / 第二天清晨 / 一周以后"></label>' +
            '<div class="drm-row"><div><b>让 TA 写转场的第一段</b><small>关掉的话，由你自己写第一句</small></div><button class="drm-sw' + (o.ask ? ' on' : '') + '" data-bf="1"><i></i></button></div><div class="xa-btns"><button id="bsGo" class="pri">转场</button></div>';
        sheet('转场', '<div id="drmBs">' + html() + '</div>', (b, api) => {
            const box = b.querySelector('#drmBs'); const draw = () => { box.innerHTML = html(); };
            box.addEventListener('input', (e) => { if (e.target.id === 'bsTime') o.time = e.target.value; });
            box.addEventListener('click', async (e) => {
                const x = e.target.closest('button'); if (!x) return;
                if (x.dataset.bs !== undefined) { if (x.dataset.bs === '+') { const sc = await sceneEditor(null); if (sc) { o.sel = sc.id; draw(); } } else { o.sel = x.dataset.bs; draw(); } }
                else if (x.dataset.bf) { o.ask = !o.ask; draw(); }
                else if (x.id === 'bsGo') {
                    const sc = o.sel === 'keep' ? s.scene : Object.assign({}, allScenes().find((q) => q.id === o.sel)), t = o.time.trim();
                    const label = (t ? t + ' · ' : '') + (o.sel === 'keep' ? '时间流逝' : sc.name);
                    const msg = '【转场】' + (t ? '时间来到「' + t + '」。' : '') + (o.sel === 'keep' ? '我们仍在原地，时间向前流逝。' : '我们来到了「' + sc.name + '」——' + (sc.desc || '') + '。');
                    s.scene = sc; if (t) { s.setup.timeMode = 'custom'; s.setup.timeText = t; }
                    s.turns.push({ id: uid('t'), role: 'brk', text: label, msg, ask: o.ask, ts: Date.now() }); saveS(s); api.close();
                    applyScene($('drmPlay'), s.scene); refreshFx(); renderHead(); renderRead('bottom'); renderDock(); if (o.ask) gen('brk');
                }
            });
        });
    }
    function summarySheet() {
        const s = cur;
        sheet('前情提要与章节', '<p class="drm-desc">TA 每回合都会读到这份提要，用来记住更早发生的事。可以手动改。</p><textarea id="drmSum" class="drm-ta" rows="7" placeholder="还没有提要。演得够长时会自动整理，也可以点下面的按钮现在整理。">' + esc(s.summary || '') + '</textarea><div class="xa-btns"><button id="smAI">让 TA 现在整理</button><button class="pri" id="smSave">保存</button></div>' +
            '<div class="xa-title">章节（' + s.chapters.length + '）</div>' + (s.chapters.length ? s.chapters.map((c, i) => '<div class="drm-ch"><b>第 ' + (i + 1) + ' 章 · ' + esc(c.title) + '</b><p>' + esc(c.summary) + '</p></div>').join('') : '<p class="drm-desc">还没有章节。演到一个段落时，在「更多」里点「结束本章」。</p>'), (b, api) => {
                $('smSave').onclick = () => { s.summary = $('drmSum').value.trim().slice(0, 1400); saveS(s); api.close(); uiAlert('已保存', 1200); };
                $('smAI').onclick = async () => { if (busy) return; const btn = $('smAI'); btn.textContent = '整理中…'; btn.disabled = true; try { await summarizeInto(s, s.turns.slice(s.sumUpTo || 0)); s.sumUpTo = Math.max(s.sumUpTo || 0, s.turns.length - 2); saveS(s); $('drmSum').value = s.summary || ''; } catch (e) { uiAlert('整理失败：' + (e && e.message || e)); } btn.textContent = '让 TA 现在整理'; btn.disabled = false; };
            });
    }

    /* ================= 美化面板（分页） ================= */
    const SAMPLE = '雨还没停。TA 把伞往你这边偏了偏，自己的肩膀湿了一半也不说。\n「走吧，再站下去你要感冒了。」\n（其实，是我自己想多待一会儿。）';
    const SAMPLE_S = '雨还没停。TA 把伞往你这边偏了偏。';
    const SAMPLE_SC = { pal: ['#e6e1da', '#cfc7bd', '#a89f95'], seal: '雨', fx: 'none' };
    const THEMES = [
        ['奶茶', { skin: 'mist', bgm: 'solid', bgc: '#ebe5dd' }],
        ['雾灰', { skin: 'mist', bgm: 'solid', bgc: '#e7e9eb', ink: '#454a4f', paper: '#f7f8f9' }],
        ['豆沙', { skin: 'mist', bgm: 'solid', bgc: '#eadfdf', ink: '#52464b', paper: '#faf6f6' }],
        ['抹茶', { skin: 'mist', bgm: 'solid', bgc: '#e1e6dc', ink: '#444b42', paper: '#f7f9f4' }],
        ['雾蓝', { skin: 'mist', bgm: 'solid', bgc: '#dfe5ec', ink: '#414852', paper: '#f6f8fb' }],
        ['燕麦渐变', { skin: 'mist', bgm: 'grad', bgc: '#efe9df', bgc2: '#dcd3c7', bga: 170 }],
        ['夜读', { skin: 'mist', bgm: 'solid', bgc: '#2a292d', ink: '#d8d4cf', paper: '#38363b', dq: '#f2ede7', act: '#9a958f' }],
        ['旧书页', { skin: 'book', frame: 'auto', bgm: 'solid', bgc: '#e4dccd' }],
        ['玻璃', { skin: 'glass', frame: 'auto', bgm: 'scene' }]
    ];
    const SWATCH = ['#ebe5dd', '#e7e9eb', '#eadfdf', '#e1e6dc', '#dfe5ec', '#e6e0ea', '#f1ece3', '#d9d4cf', '#2a292d', '#1f2430'];
    const THEME_KEYS = ['skin', 'frame', 'rad', 'fw', 'fo', 'nm', 'me', 'uframe', 'unm', 'ufw', 'urad', 'ufo', 'uink', 'uml', 'ual', 'dqs', 'bgm', 'bgc', 'bgc2', 'bga', 'bgblur', 'dim', 'dimc', 'sat', 'ink', 'dq', 'act', 'paper'];
    const MY_KEYS = THEME_KEYS.concat(['bgLum', 'font', 'fontCustom', 'size', 'lh', 'ls', 'ps', 'pw', 'align', 'indent', 'drop', 'fade', 'card', 'fx', 'fxm', 'fxd', 'fxs', 'fxz', 'fxo', 'fxw', 'fxc', 'fxsym', 'fxv', 'fdt']);
    let lt = 'theme';
    const LTABS = [['theme', '主题'], ['fta', 'TA 的框'], ['fme', '我的框'], ['flay', '版面'], ['bg', '背景'], ['fx', '动效'], ['deco', '装饰'], ['text', '文字'], ['more', '行为']];
    function lookSheet() {
        const num = (v) => (/^-?\d+(\.\d+)?$/.test(v) ? parseFloat(v) : v);
        const chipC = (k, pairs) => '<div class="xa-chips">' + pairs.map((p) => '<button data-c="' + k + '" data-v="' + p[0] + '" class="' + (String(cfg[k]) === String(p[0]) ? 'on' : '') + '">' + p[1] + '</button>').join('') + '</div>';
        const tg = (k, l, sub) => '<div class="drm-row"><div><b>' + l + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><button class="drm-sw' + (cfg[k] ? ' on' : '') + '" data-t="' + k + '"><i></i></button></div>';
        const dt = (k, l, sub) => '<div class="drm-row"><div><b>' + l + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><button class="drm-sw' + (cfg.deco[k] ? ' on' : '') + '" data-dt="' + k + '"><i></i></button></div>';
        const rg = (k, l, mn, mx, st, unit) => '<div class="drm-row rg"><div><b>' + l + '</b><em id="rv_' + k + '">' + cfg[k] + (unit || '') + '</em></div><input type="range" data-r="' + k + '" min="' + mn + '" max="' + mx + '" step="' + st + '" value="' + cfg[k] + '" data-u="' + (unit || '') + '"></div>';
        const colr = (k, l) => '<div class="drm-row"><div><b>' + l + '</b></div><div class="drm-colr"><input type="color" data-col="' + k + '" value="' + (cfg[k] || '#888888') + '"><button class="drm-mini" data-clr="' + k + '">' + (cfg[k] ? '还原' : '默认') + '</button></div></div>';
        const tabs = {
            theme: () => '<div class="drm-gt">低饱和主题（点一下套用）</div><div class="xa-chips">' + THEMES.map((t, i) => '<button data-th="a" data-i="' + i + '">' + t[0] + '</button>').join('') + '</div>' +
                '<div class="drm-gt">我的主题</div>' + (lib.themes.length ? lib.themes.map((t) => '<div class="drm-row"><div><b>' + esc(t.name) + '</b></div><div class="drm-colr"><button class="drm-mini" data-th="m" data-id="' + t.id + '">套用</button><button class="drm-mini dan" data-th="x" data-id="' + t.id + '">删除</button></div></div>').join('') : '<p class="drm-desc">把调好的外观整套存下来，下次一键套用。</p>') +
                '<div class="xa-btns"><button data-th="s">把当前外观存为我的主题</button></div>' +
                '<div class="drm-gt">版式</div>' + chipC('skin', SKINS) + '<div class="drm-gt">场景卡片样式（开场页）</div>' + chipC('card', [['chip', '简洁标签'], ['soft', '柔和渐变'], ['flat', '纯色'], ['line', '线框']]) + (cur ? '<p class="drm-desc">这个只影响「开场页」的场景选择，退回开场页才看得到。</p>' : '') + rg('sat', '场景色彩饱和度', 0, 1.2, 0.05, ''),
            fta: () => {
                const f = effFrame(), FN = { line: '细线框', soft: '柔雾块', plain: '无框分隔线', card: '大卡片', auto: '版式自带样式' };
                const showFw = f === 'line' || f === 'plain', showRad = f === 'line' || f === 'soft' || f === 'card', showFo = f === 'line' || f === 'soft';
                const nmOn = (v) => cfg.nm === v || (v === 'top' && cfg.nm === 'tag' && f !== 'line');
                const nmChips = '<div class="xa-chips">' + [['tag', '压在边框上的小标签'], ['top', '上方小字'], ['none', '不显示']].filter((p) => p[0] !== 'tag' || f === 'line').map((p) => '<button data-c="nm" data-v="' + p[0] + '" class="' + (nmOn(p[0]) ? 'on' : '') + '">' + p[1] + '</button>').join('') + '</div>';
                return '<p class="drm-desc">这一页只改 <b>TA 说的话</b>；你自己说的话在「我的框」。上面的预览会把正在调的那一边提亮。</p><div class="drm-gt">TA 的对话框样式</div>' + chipC('frame', [['auto', '跟随版式'], ['line', '细线框'], ['soft', '柔雾块'], ['plain', '无框分隔线'], ['card', '大卡片']]) +
                    (cfg.frame === 'auto' ? '<p class="drm-desc">现在「跟随版式」= ' + FN[f] + '。</p>' : '') +
                    '<div class="drm-gt">名字怎么显示</div>' + nmChips +
                    (showFw ? '<div class="drm-gt">' + (f === 'plain' ? '分隔线粗细' : '线条粗细') + '</div>' + chipC('fw', [['0.5', '极细'], ['1', '细'], ['2', '中'], ['3', '粗']]) : '') +
                    (showRad ? rg('rad', '圆角', 0, 28, 1, 'px') : '') + (showFo ? rg('fo', '框内底色浓度', 0, 100, 5, '%') : '') +
                    (!showFw && !showRad && !showFo ? '<p class="drm-desc">「版式自带样式」没有可调的线条和圆角。选上面一种框，就能调线条、圆角和底色了。</p>' : '') +
                    (f === 'soft' || f === 'card' ? '<p class="drm-desc">这个样式没有线条，所以没有「线条粗细」。想要线条请选「细线框」或「无框分隔线」。</p>' : '');
            },
            fme: () => {
                const u = cfg.uframe, hasU = u && u !== 'auto';
                const showFw = u === 'bar' || u === 'line', showRad = u === 'block' || u === 'line' || u === 'bubble', showFo = showRad;
                const nmOn = (v) => cfg.unm === v || (v === 'top' && cfg.unm === 'tag' && u !== 'line');
                const nmChips = '<div class="xa-chips">' + [['tag', '压在边框上的小标签'], ['top', '上方小字'], ['none', '不显示']].filter((p) => p[0] !== 'tag' || u === 'line').map((p) => '<button data-c="unm" data-v="' + p[0] + '" class="' + (nmOn(p[0]) ? 'on' : '') + '">' + p[1] + '</button>').join('') + '</div>';
                return '<p class="drm-desc">这一页只改 <b>你说的话</b>；TA 说的话在「TA 的框」。</p><div class="drm-gt">我的对话框样式</div>' + chipC('uframe', [['auto', '跟随 TA 的框'], ['bar', '左侧竖线'], ['block', '淡色块'], ['line', '细线框'], ['bubble', '气泡'], ['none', '纯文字']]) +
                    (!hasU ? '<p class="drm-desc">现在跟随 TA 的框，线条、圆角、底色都和 TA 用同一套。想单独调，就选一种样式。</p>' : '') +
                    '<div class="drm-gt">名字怎么显示</div>' + nmChips +
                    '<div class="drm-gt">我说的话放哪边</div>' + chipC('me', [['right', '靠右'], ['left', '靠左']]) + (cfg.me === 'right' ? rg('uml', '左边留白（越大越窄）', 0, 40, 2, '%') : '') +
                    '<div class="drm-gt">我的文字在框里怎么排</div>' + chipC('ual', [['left', '靠左'], ['right', '靠右（贴着我这一侧）']]) +
                    (hasU && showFw ? '<div class="drm-gt">线条粗细</div>' + chipC('ufw', [['0.5', '极细'], ['1', '细'], ['2', '中'], ['3', '粗']]) : '') +
                    (hasU && showRad ? rg('urad', '圆角', 0, 28, 1, 'px') : '') + (hasU && showFo ? rg('ufo', u === 'bubble' ? '气泡底色浓度' : '框内底色浓度', 0, 100, 5, '%') : '') +
                    colr('uink', '我的文字颜色');
            },
            flay: () => {
                const f = effFrame();
                return '<p class="drm-desc">这一页是 TA 和你共用的版面。</p><div class="drm-gt">阅读宽度（占屏幕的比例）</div>' + chipC('pw', [['78', '窄'], ['88', '标准'], ['94', '宽'], ['100', '满']]) +
                    (f === 'line' || f === 'soft' || f === 'plain' ? rg('ins', '左右留白', 0, 60, 2, 'px') : '') + rg('ps', '段落间距', 0.2, 1.6, 0.05, '') +
                    '<div class="drm-gt">还没开场时的提示</div>' + chipC('empty', [['none', '不显示'], ['mini', '一行小字'], ['full', '完整卡片']]);
            },
            bg: () => '<div class="drm-gt">背景类型</div>' + chipC('bgm', [['solid', '纯色'], ['grad', '渐变'], ['scene', '场景色'], ['image', '我的图片'], ['none', '跟随手机']]) +
                (cfg.bgm === 'solid' || cfg.bgm === 'grad' ? '<div class="drm-gt">低饱和色卡</div><div class="drm-sws">' + SWATCH.map((c) => '<button data-sw="' + c + '" style="background:' + c + '"></button>').join('') + '</div>' + colr('bgc', cfg.bgm === 'grad' ? '起始色' : '背景色') + (cfg.bgm === 'grad' ? colr('bgc2', '结束色') + rg('bga', '渐变角度', 0, 360, 5, '°') : '') : '') +
                (cfg.bgm === 'image' ? '<div class="xa-btns"><button data-bgimg="pick">' + (bgImg ? '换一张图片' : '选择图片') + '</button>' + (bgImg ? '<button class="dan" data-bgimg="clear">清除</button>' : '') + '</div>' + rg('bgblur', '模糊', 0, 24, 1, 'px') + rg('dim', '遮罩浓度', 0, 80, 5, '%') + chipC('dimc', [['dark', '深色遮罩'], ['light', '浅色遮罩']]) : '') +
                (cfg.bgm === 'scene' ? rg('sat', '场景色彩饱和度', 0, 1.2, 0.05, '') : '') +
                '<p class="drm-desc">飘雪、粒子这类动态效果在「动效」页，默认是关的。</p>',
            fx: () => tg('fx', '背景动态效果', '雪、雨、花瓣、萤火、符号……默认关闭') + (cfg.fx ? '<div class="drm-gt">类型</div>' + chipC('fxm', [['scene', '跟随场景']].concat(FXS.filter((f) => f[0] !== 'none')).concat([['sym', '我的符号'], ['img', '我的图片 / 手绘']])) +
                rg('fxd', '数量', 4, 60, 2, '') + rg('fxs', '速度', 0.3, 2.5, 0.1, '×') + rg('fxz', '大小', 0.5, 2.5, 0.1, '×') + rg('fxo', '透明度', 0.1, 1, 0.05, '') + rg('fxw', '风向（左 ← → 右）', -150, 150, 10, 'px') + colr('fxc', '颜色（默认自动）') +
                (cfg.fxm === 'sym' ? '<label class="drm-f"><span>用哪些符号当粒子（空格分隔；颜文字里有空格就一行一个）</span><textarea data-fxsym="1" rows="3">' + esc(cfg.fxsym) + '</textarea></label>' : '') +
                (cfg.fxm === 'img' ? '<div class="drm-gt">我的图片粒子（' + fxImgs.length + '/12）</div><div class="drm-fxg">' + fxImgs.map((x) => '<div class="drm-fxi"><img alt="" src="' + x.url + '"><button data-fxdel="' + x.id + '">×</button></div>').join('') + '</div><div class="xa-btns"><button data-fximg="up">上传图片</button><button data-fximg="draw">手绘一个</button></div><p class="drm-desc">图片会缩成小图并保留透明背景（PNG 最好）；GIF 只用第一帧。随机混着飘，颜色设置对图片无效。</p>' : '') +
                (cfg.fxm === 'sym' || cfg.fxm === 'img' ? '<div class="drm-gt">运动方式</div>' + chipC('fxv', [['fall', '飘落'], ['rise', '上升'], ['float', '漂浮']]) : '') : '') +
                '<div class="drm-gt">文字动效</div>' + tg('fade', '逐段浮现', '新内容一段一段淡入') + (cfg.fade ? rg('fdt', '每段间隔', 0.1, 0.8, 0.05, 's') : '') +
                '<div class="xa-btns"><button data-nomo="1">一键关闭所有动态</button></div>',
            deco: () => tg2('on', '颜文字 / 符号装饰', '给对话加一点可爱的小点缀') + (cfg.deco.on ? '<div class="drm-gt">装饰风格</div><div class="xa-chips">' + DPACKS.map((p) => '<button data-dset="pack" data-v="' + p[0] + '" class="' + (cfg.deco.pack === p[0] ? 'on' : '') + '">' + p[1] + '</button>').join('') + '</div><p class="drm-desc">' + esc(decoPool().slice(0, 8).join('   ')) + '</p>' +
                '<div class="drm-gt">出现方式</div><div class="xa-chips">' + [['rand', '每处随机'], ['fixed', '固定用第一个']].map((p) => '<button data-dset="mode" data-v="' + p[0] + '" class="' + (cfg.deco.mode === p[0] ? 'on' : '') + '">' + p[1] + '</button>').join('') + '</div>' +
                '<div class="drm-gt">名字两边</div><div class="xa-chips">' + DWRAPS.map((p) => '<button data-dset="wrap" data-v="' + p[0] + '" class="' + (cfg.deco.wrap === p[0] ? 'on' : '') + '">' + p[1] + '</button>').join('') + '</div>' +
                dt('head', '回复署名旁') + dt('tail', '回复结尾') + dt('brk', '转场与章节') + dt('corner', '对话框角标') + dt('busy', '等待与空白页') +
                '<label class="drm-f"><span>我自己的颜文字 / 符号（一行一个，会和上面的风格一起随机）</span><textarea data-pool="1" rows="4" placeholder="例如：\n₊˚⊹♡\n(˶ᵔ ᵕ ᵔ˶)">' + esc((cfg.deco.pool || []).join('\n')) + '</textarea></label>' : ''),
            text: () => '<div class="drm-gt">字体</div>' + chipC('font', FONTS.map((f) => [f[0], f[1]])) + (cfg.font === 'custom' ? '<label class="drm-f"><span>字体名（用「字体」里导入过的，或系统里有的）</span><input data-ci="fontCustom" value="' + esc(cfg.fontCustom) + '" placeholder="例如：LXGW WenKai"></label>' : '') +
                rg('size', '字号', 12, 24, 1, 'px') + rg('lh', '行距', 1.4, 2.6, 0.05, '') + rg('ls', '字间距', 0, 0.2, 0.01, 'em') + '<div class="drm-gt">对齐</div>' + chipC('align', [['left', '靠左'], ['justify', '两端对齐']]) +
                tg('indent', '首行缩进') + tg('drop', '首字下沉', '每段回复的第一个字放大') + tg('fade', '逐段浮现', '新内容一段一段淡入') +
                '<div class="drm-gt">对白怎么突出</div>' + chipC('dqs', [['auto', '跟随版式'], ['tone', '只变深色'], ['line', '细下划线'], ['mark', '荧光笔'], ['bold', '加粗'], ['none', '不突出']]) +
                '<div class="drm-gt">颜色（默认跟随版式）</div>' + colr('ink', '正文') + colr('dq', '对白') + colr('act', '内心 / 括号') + colr('paper', '框内纸色'),
            more: () => tg('autoSum', '自动整理前情提要', '演得很长时，把更早的内容压缩成提要，省字数也不忘事') + '<div class="drm-row"><div><b>保留最近原文</b><small>最近这么多段会原样发给 TA</small></div><div class="drm-step"><button data-k="-4">－</button><em>' + cfg.keep + ' 段</em><button data-k="4">＋</button></div></div>' +
                tg('optOpen', '新回复后自动展开选项', '关闭时只显示一个「选项」按钮，点开再看') + tg('optSend', '点选项直接发送', '关闭时：点选项会先填进输入框，可以改完再发') + rg('temp', '创意度', 0.6, 1.4, 0.05, '') + rg('kbl', '键盘上方留白', 0, 100, 4, 'px') + '<p class="drm-desc">键盘弹出后，输入栏会自动贴着键盘上方的可见区域，不同机型高度不同也能适应。若键盘上方还有空白，就把它往左调；若输入栏被键盘上那条「∧ ∨ ✓」盖住，就往右调。</p>' + '<div class="drm-gt"></div>' + '<label class="drm-f"><span>快捷短语（一行一个）</span><textarea data-q="1" rows="4">' + esc(cfg.quick.join('\n')) + '</textarea></label><div class="xa-btns"><button class="dan" data-reset="1">还原所有美化</button></div>'
        };
        function tg2(k, l, sub) { return dt(k, l, sub); }
        const html = '<div class="drm-pv" id="drmPvW"><div class="drm-bg"></div><div class="drm-fx" id="drmPvFx"></div><div class="drm-read" id="drmPvR"></div></div><div class="drm-lt" id="drmLt"></div><div id="drmLk"></div>';
        sheet('美化', html, (b) => {
            const wrap = b.querySelector('#drmPvW'), box = b.querySelector('#drmLk'), bar = b.querySelector('#drmLt');
            const compact = () => lt === 'fta' || lt === 'fme' || lt === 'flay';
            const pvr = () => { const fs = { scene: { seal: '雨' }, setup: { cast: [] }, charName: 'TA' }; wrap.dataset.focus = lt === 'fta' ? 'ai' : lt === 'fme' ? 'me' : ''; b.querySelector('#drmPvR').innerHTML = turnHtml({ id: 'pv1', role: 'ai', text: compact() ? SAMPLE_S : SAMPLE }, 0, fs, '我', { name: 'TA' }) + turnHtml({ id: 'pv2', role: 'user', text: '「那我陪你走一段吧。」' }, 1, fs, '我', null); bar.style.top = wrap.offsetHeight + 'px'; };
            const apply = () => { applyLook(wrap); applyScene(wrap, SAMPLE_SC); const pl = $('drmPlay'); if (pl && cur) { applyLook(pl); applyScene(pl, cur.scene); refreshFx(); renderRead(); } applyApp(); paintFx(b.querySelector('#drmPvFx'), !cfg.fx ? 'none' : (cfg.fxm === 'scene' || !cfg.fxm ? 'snow' : cfg.fxm)); pvr(); };
            const draw = () => { const top = b.scrollTop; if (!tabs[lt]) lt = 'theme'; bar.innerHTML = LTABS.map((t) => '<button data-lt="' + t[0] + '" class="' + (lt === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join(''); box.innerHTML = tabs[lt](); pvr(); b.scrollTop = top; };
            const upd = () => { saveCfg(); apply(); };
            draw(); apply();
            bar.addEventListener('click', (e) => { const x = e.target.closest('[data-lt]'); if (x) { lt = x.dataset.lt; draw(); } });
            box.addEventListener('input', (e) => {
                const t = e.target;
                if (t.dataset.r) { cfg[t.dataset.r] = parseFloat(t.value); const lab = b.querySelector('#rv_' + t.dataset.r); if (lab) lab.textContent = cfg[t.dataset.r] + (t.dataset.u || ''); upd(); }
                else if (t.dataset.col) { cfg[t.dataset.col] = t.value; upd(); } else if (t.dataset.ci) { cfg[t.dataset.ci] = t.value; upd(); }
                else if (t.dataset.fxsym) { cfg.fxsym = t.value; upd(); }
                else if (t.dataset.pool) { cfg.deco.pool = t.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 40); upd(); }
                else if (t.dataset.q) { cfg.quick = t.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12); saveCfg(); }
            });
            box.addEventListener('change', (e) => { if (e.target.dataset.col) draw(); });
            box.addEventListener('click', async (e) => {
                const x = e.target.closest('button'); if (!x) return; const d = x.dataset;
                if (d.fximg === 'up') { const u = await pickFxImage(); if (u && addFxImg(u)) { upd(); draw(); } return; }
                if (d.fximg === 'draw') { drawSheet(() => { upd(); draw(); }); return; }
                if (d.fxdel) { fxImgs = fxImgs.filter((q) => q.id !== d.fxdel); jset(KP, fxImgs); upd(); draw(); return; }
                if (d.nomo) { cfg.fx = false; cfg.fade = false; upd(); draw(); uiAlert('已关闭所有动态效果', 1400); return; }
                if (d.bgimg === 'pick') { const u = await pickBgImage(); if (u) { if (!jset(KB, u.url)) return; bgImg = u.url; cfg.bgm = 'image'; cfg.bgLum = u.lum; if (!cfg.dim) cfg.dim = 20; upd(); draw(); } return; }
                if (d.bgimg === 'clear') { bgImg = ''; jset(KB, ''); if (cfg.bgm === 'image') cfg.bgm = 'solid'; upd(); draw(); return; }
                if (d.c) { cfg[d.c] = num(d.v); upd(); draw(); if (d.c === 'card' && !cur) render(); } else if (d.t) { cfg[d.t] = !cfg[d.t]; upd(); draw(); } else if (d.clr) { cfg[d.clr] = ''; upd(); draw(); }
                else if (d.dt) { cfg.deco[d.dt] = !cfg.deco[d.dt]; upd(); draw(); } else if (d.dset) { cfg.deco[d.dset] = d.v; upd(); draw(); }
                else if (d.sw) { cfg.bgc = d.sw; if (cfg.bgm !== 'grad') cfg.bgm = 'solid'; upd(); draw(); }
                else if (d.k) { cfg.keep = Math.max(8, Math.min(40, cfg.keep + (+d.k))); saveCfg(); draw(); }
                else if (d.th) {
                    if (d.th === 'a') { THEME_KEYS.forEach((k) => { cfg[k] = DEF_CFG[k]; }); Object.assign(cfg, THEMES[+d.i][1]); upd(); draw(); }
                    else if (d.th === 'm') { const t = lib.themes.find((q) => q.id === d.id); if (t) { MY_KEYS.forEach((k) => { if (t.c[k] !== undefined) cfg[k] = t.c[k]; }); cfg.deco = Object.assign({}, DEF_CFG.deco, t.c.deco || {}); upd(); draw(); } }
                    else if (d.th === 'x') { if (await uiConfirm('删除这个主题吗？')) { lib.themes = lib.themes.filter((q) => q.id !== d.id); saveLib(); draw(); } }
                    else if (d.th === 's') { const n = await uiPrompt('给这套外观起个名字：', '', { placeholder: '例如：雨天奶茶' }); if (n && String(n).trim()) { const c = {}; MY_KEYS.forEach((k) => { c[k] = cfg[k]; }); c.deco = clone(cfg.deco); lib.themes.push({ id: uid('th'), name: String(n).trim().slice(0, 14), c }); saveLib(); draw(); uiAlert('已存为我的主题', 1400); } }
                }
                else if (d.reset) { if (await uiConfirm('把外观和行为都还原成默认吗？')) { cfg = Object.assign(clone(DEF_CFG), { quick: cfg.quick }); upd(); draw(); } }
            });
        });
    }

    /* ================= 启动 ================= */
    ensure();
    window.DRAMA = {
        open(charId) { if (charId && getChar(charId)) { form.charId = charId; saveForm(); } view = 'new'; try { openApp('drama'); } catch (e) { } },
        state: () => ({ cfg, form, lib, idx }),
        _t: { parseReply, fmt, parseKV, parseOpts, cleanOpts, buildMessages, guessScene, toText }
    };
})();
