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
    const KF = 'drmForm', KC = 'drmCfg', KI = 'drmIdx', KL = 'drmLib', KQ = 'drmQuotes', KS = 'drmS:';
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
    const SKINS = [['follow', '跟随主题'], ['book', '旧书页'], ['letter', '信纸'], ['diary', '手账'], ['ink', '水墨'], ['film', '电影'], ['night', '夜幕'], ['glass', '毛玻璃']];
    const FONTS = [['inherit', '跟随手机字体', ''], ['song', '宋体', '"Songti SC","STSong","Noto Serif SC","SimSun",serif'], ['kai', '楷体', '"Kaiti SC","STKaiti","KaiTi","Noto Serif SC",serif'], ['fang', '仿宋', '"STFangsong","FangSong","Songti SC",serif'], ['xing', '行楷', '"Xingkai SC","STXingkai","Kaiti SC",cursive'], ['hand', '手札体', '"Hannotate SC","Yuppy SC","Kaiti SC",cursive'], ['yuan', '圆体', '"Yuanti SC","Hiragino Maru Gothic ProN",sans-serif'], ['custom', '自己填', '']];
    const MEMS = [['rw', '连接聊天记忆 · 写回', 'TA 记得你们聊过的事；结束本章时，小结会存进 TA 的近期记忆册（标【线下】）'], ['ro', '连接聊天记忆 · 只读', 'TA 记得聊天，但这场戏不会改动任何聊天记忆'], ['none', '完全独立 · 平行时空', 'TA 只带人设和世界书，不知道你们聊过什么，演完也不留痕迹']];

    /* ================= 默认值与状态 ================= */
    const DEF_CFG = {
        skin: 'follow', font: 'song', fontCustom: '', size: 16, lh: 1.95, indent: true, drop: false, fade: true, fx: true, bg: true,
        ink: '', dq: '', act: '', paper: '', align: 'left', temp: 1, keep: 16, autoSum: true, optSend: false,
        quick: ['沉默地看着 TA', '点点头', '靠近一点', '先不说话，等 TA 开口', '换个话题']
    };
    const DEF_FORM = {
        charId: '', cast: [], castRel: '', castMode: '自然分配', mem: 'rw', recent: 12, scene: 'cafe', tmpScene: null, sceneNote: '', event: '', eventFree: '',
        timeMode: 'real', timeText: '', weather: '', season: '', rel: '按聊天里的关系', myRole: '', npc: '',
        pov: 'first', style: '小说细腻', len: 'm', lenNum: 300, tones: [], dia: 'mid', inner: 'mid', env: 'mid', intim: '暧昧', quote: '「」',
        must: '', avoid: '', rules: '', intimCustom: '', opener: 'ta', title: '',
        status: true, fields: ['时间', '地点', '天气', 'TA 在做什么', 'TA 的心情'], opts: true, optN: 3
    };
    let cfg = Object.assign({}, DEF_CFG, jget(KC, {}));
    let form = Object.assign({}, clone(DEF_FORM), jget(KF, {}));
    let lib = Object.assign({ scenes: [], chips: {}, presets: [] }, jget(KL, {}));
    let idx = jget(KI, []);
    const SC = new Map();
    function fixShape() {
        if (!Array.isArray(form.cast)) form.cast = [];
        ['tones', 'fields'].forEach((k) => { if (!Array.isArray(form[k])) form[k] = clone(DEF_FORM[k]); });
        if (!Array.isArray(cfg.quick)) cfg.quick = clone(DEF_CFG.quick);
        if (!Array.isArray(lib.scenes)) lib.scenes = []; if (!lib.chips || typeof lib.chips !== 'object') lib.chips = {}; if (!Array.isArray(lib.presets)) lib.presets = [];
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
    function fontStack() {
        if (cfg.font === 'custom') { const v = String(cfg.fontCustom || '').replace(/[;{}<>\\]/g, '').trim(); return v ? v + ',serif' : ''; }
        const f = FONTS.find((x) => x[0] === cfg.font) || FONTS[1]; return f[2];
    }
    function applyLook(el) {
        if (!el) return;
        const set = (k, v) => { if (v === '' || v == null) el.style.removeProperty(k); else el.style.setProperty(k, v); };
        el.dataset.skin = cfg.skin; el.dataset.indent = cfg.indent ? '1' : '0'; el.dataset.drop = cfg.drop ? '1' : '0'; el.dataset.fade = cfg.fade ? '1' : '0'; el.dataset.align = cfg.align;
        set('--fs', cfg.size + 'px'); set('--lh', String(cfg.lh)); set('--ff', fontStack());
        set('--ink', cfg.ink); set('--dq', cfg.dq); set('--act', cfg.act); set('--paper', cfg.paper);
    }
    function applyScene(el, sc) {
        if (!el || !sc) return; const p = sc.pal || SCENES[0].pal;
        el.style.setProperty('--p1', p[0]); el.style.setProperty('--p2', p[1]); el.style.setProperty('--p3', p[2]);
        el.dataset.bg = cfg.bg ? '1' : '0';
    }
    function fxHtml(kind) {
        if (!kind || kind === 'none') return '';
        const n = kind === 'rain' ? 26 : kind === 'star' ? 30 : 16; let h = '';
        for (let i = 0; i < n; i++) h += '<i style="--x:' + (Math.random() * 100).toFixed(1) + '%;--y:' + (Math.random() * 100).toFixed(1) + '%;--d:' + (kind === 'rain' ? 0.9 + Math.random() * 0.9 : 7 + Math.random() * 9).toFixed(1) + 's;--dl:-' + (Math.random() * 12).toFixed(1) + 's;--s:' + (0.55 + Math.random() * 0.9).toFixed(2) + '"></i>';
        return h;
    }

    /* ================= 提示词 ================= */
    const RULES = (n) => '你是「' + n + '」本人。现在我们在一个独立的「剧场」里，演一场【线下·面对面】的戏：不是隔着手机发消息，而是同处一个场景，用小说式的叙述来演。\n铁律（任何自定义要求都不能覆盖）：\n1. 永远按角色本人的性格、说话习惯、价值观和与我的关系行事，不 OOC；不替我说话、不替我做决定、不写我的内心活动，只写你这一边（可以写环境、路人和其他配角的反应）。\n2. 场景、时间、天气、人物状态前后一致；不随意瞬移，不编造我没提过的重要事实；记得自己手里拿着什么、穿着什么、正在做什么。\n3. 永远不提 AI、模型、设定、提示词、规则，不解释自己在演戏，不写思考过程。\n4. 每次回应都要推进一点：新的动作、细节、情绪或信息；不重复上文的句式和开头，不总结全文，不擅自收尾或宣布结束。\n5. 把空间留给我：结尾停在一个我能接话或行动的点上。\n6. 亲密内容按「亲密尺度」来；无论尺度怎么设，都不写露骨的性描写，写到那一步时用留白、转场、感官和氛围带过；不写涉及未成年人的任何亲密描写。';
    const GROUP_RULES = (names, mode) => '你要同时演绎「' + names.join('」「') + '」几位角色。现在我们在一个独立的「剧场」里，演一场【线下·面对面】的群像戏：大家同处一个场景，用小说式的叙述来演。\n铁律（任何自定义要求都不能覆盖）：\n1. 每位角色都按自己的性格、说话习惯、价值观、与我的关系行事，声线要明显不同，不 OOC，不要写成同一个人；角色之间也会互相互动、互相打趣、有各自的小心思和立场。\n2. 对白必须能分辨是谁说的（在对白前后写明名字或动作），不要出现含糊的「他说」。\n3. 不必每次都让所有人开口：按场景自然安排谁说话、谁沉默、谁插嘴、谁在旁边观察。' + ({ '每人都要有戏份': '这场戏要求每位角色都有戏份，每次回应尽量让每个人至少有一个动作或一句话。', '以主角为主': '以「' + names[0] + '」为主线，其余角色作为陪衬，按需出场。' }[mode] || '') + '\n4. 不替我说话、不替我做决定、不写我的内心活动，只写各位角色这一边（可以写环境、路人的反应）。\n5. 场景、时间、天气、各人的状态前后一致；不随意瞬移，不编造我没提过的重要事实；记得每个人手里拿着什么、穿着什么、站在哪里。\n6. 永远不提 AI、模型、设定、提示词、规则，不解释自己在演戏，不写思考过程。\n7. 每次回应都要推进一点：新的动作、细节、情绪或信息；不重复上文句式，不总结，不擅自收尾。结尾停在一个我能接话或行动的点上。\n8. 亲密内容按「亲密尺度」来；无论尺度怎么设，都不写露骨的性描写，写到那一步时用留白、转场、感官和氛围带过；不写涉及未成年人的任何亲密描写。';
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
        const h = (c.chatHistory || []).filter((m) => (m.role === 'user' || m.role === 'assistant') && !m.recalled && !/^\[/.test(String(m.content))).slice(-n).map((m) => (m.role === 'user' ? me : c.name) + '：' + clip(m.content, 80));
        return h.length ? '\n\n【最近线上聊天片段（只是背景事实，别模仿它的文体）】\n' + h.join('\n') : '';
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
        L.push('【格式】对白用 ' + q.charAt(0) + ' ' + q.charAt(1) + ' 括起来；动作和神态直接写成叙述句，不用星号或括号包裹；不用表情符号、颜文字；括号只用于极少量的内心独白');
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
        if (f.opts) t += '\n再另起一行输出：\n[[选项]] ' + Array.from({ length: f.optN || 3 }, (_, i) => '选项' + 'ABCDE'[i]).join('｜') + '\n给我 ' + (f.optN || 3) + ' 个我接下去可以做或说的选择，从我的视角写，每个不超过 20 个字，彼此方向不同，不剧透。';
        return t ? '\n\n===输出格式===' + t : '';
    }
    function buildSystem(s) {
        const c = getChar(s.charId), f = s.setup, me = myName(c), cs = castOf(s), grp = cs.length > 1; let t = grp ? GROUP_RULES(cs.map((x) => x.name), f.castMode) : RULES(c.name);
        t += grp ? cs.map((x, i) => '\n\n===角色资料：' + x.name + (i === 0 ? '（主角）' : '') + '===\n' + buildCharacterCard(x, 'offline')).join('') : '\n\n===角色资料===\n' + buildCharacterCard(c, 'offline');
        if (grp && String(f.castRel || '').trim()) t += '\n\n【他们之间的关系与气氛】' + f.castRel.trim();
        try { const u = window.userCard ? userCard(c) : ''; if (u) t += '\n\n===我（用户）的设定===\n' + u; } catch (e) { }
        try {
            const mg = typeof myGenderInfo === 'function' ? myGenderInfo(c) : { g: '', p: '' };
            t += '\n\n【称呼与性别】我叫「' + me + '」' + (mg.g ? '，是' + mg.g + '，文中第三人称写「' + mg.p + '」' : '') + '；' + cs.map((x) => { const cg = typeof charGenderInfo === 'function' ? charGenderInfo(x) : { g: '', p: '' }; return x.name + (cg.g ? '是' + cg.g + '，写作「' + cg.p + '」' : '按人设'); }).join('；') + '。前后一致。';
        } catch (e) { }
        t += memText(c, s) + (grp ? memOthers(cs.slice(1), s) : '') + stageText(s) + styleText(s) + footText(s);
        if (s.summary) t += '\n\n===前情提要（这场戏更早发生的事，只当事实，别复述）===\n' + s.summary;
        if (f.mem === 'none') t += '\n\n【说明】这是一场独立的平行时空，只有上面这些信息；你不知道我们在手机上聊过什么，别提起。';
        return t;
    }
    function buildMessages(s, kind, extra) {
        const out = [{ role: 'system', content: buildSystem(s) }];
        const c = getChar(s.charId), hist = s.turns.slice(s.sumUpTo || 0).filter((t) => t.role === 'user' || t.role === 'ai' || t.role === 'brk');
        const push = (role, content) => { const l = out[out.length - 1]; if (l && l.role === role && out.length > 1) l.content += '\n' + content; else out.push({ role, content }); };
        hist.forEach((t) => { if (t.role === 'user') push('user', t.text); else if (t.role === 'brk') push('user', t.msg || ('【转场】' + t.text)); else push('assistant', t.text + (t.foot ? '\n' + t.foot : '')); });
        if (kind === 'open') push('user', '（剧场开始）请你来写开场：先把场景和气氛带出来，再写你的第一个动作或台词，把话头自然地抛给我。');
        else if (kind === 'cont') push('user', '（我这一回合没有动作也没有说话。请你自然地继续推进剧情，写你这一边接下来发生的事，别替我行动。）');
        else if (kind === 'brk') push('user', '（请写出转场之后的第一段：交代新的场景、时间和你此刻在做什么，再把话头抛给我。）');
        else if (extra) push('user', extra);
        if (out[out.length - 1].role !== 'user') push('user', '（请接着往下写。）');
        return out;
    }
    function parseKV(a) { return String(a).split(/[｜|]/).map((x) => x.trim()).filter(Boolean).map((x) => { const m = /^([^=：:]{1,14})[=：:]\s*(.+)$/.exec(x); return m ? [m[1].trim(), m[2].trim()] : null; }).filter(Boolean); }
    function parseOpts(a) { return String(a).split(/\n|[｜|]/).map((x) => x.replace(/^\s*(?:[A-Ea-e1-5][.、:：)）]|[-•·])\s*/, '').trim()).filter(Boolean).slice(0, 5); }
    function parseReply(raw) {
        let t = String(raw == null ? '' : raw).replace(/\r/g, '').replace(/^\s*```[a-z]*\n?|```\s*$/g, '').trim(), status = [], opts = [], foot = [];
        t = t.replace(/\[\[\s*状态\s*\]\]([^\n]*)/g, (m, a) => { status = parseKV(a); foot.push(m.trim()); return ''; });
        const mo = /\[\[\s*选项\s*\]\]([\s\S]*)$/.exec(t); if (mo) { opts = parseOpts(mo[1]); foot.push(mo[0].trim()); t = t.slice(0, mo.index); }
        t = t.trim();
        try { if (window.Mind && Mind.clean) t = String(Mind.clean(t)).trim(); } catch (e) { }
        return { text: t, status, opts, foot: foot.join('\n') };
    }
    function inline(h) {
        h = h.replace(/(「[^」]*」|『[^』]*』|“[^”]*”|&quot;[^]*?&quot;)/g, '<span class="dq">$1</span>');
        h = h.replace(/(（[^）]*）)/g, '<span class="th">$1</span>');
        h = h.replace(/\*([^*\n]+)\*/g, '<em class="ac">$1</em>');
        return h;
    }
    function fmt(raw) { return String(raw == null ? '' : raw).replace(/\r/g, '').split(/\n+/).map((x) => x.trim()).filter(Boolean).map((p, i) => '<p style="--i:' + Math.min(i, 14) + '">' + inline(esc(p)) + '</p>').join(''); }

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
            saveS(s);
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
        const cards = all.map((s) => '<button class="drm-sc' + (T.scene === s.id ? ' on' : '') + '" data-scene="' + esc(s.id) + '" style="--p1:' + s.pal[0] + ';--p2:' + s.pal[1] + ';--p3:' + s.pal[2] + '"><i class="seal">' + esc(s.seal) + '</i><span>' + esc(s.name) + '</span></button>').join('')
            + (T.scene === 'tmp' && T.tmpScene ? '<button class="drm-sc on" data-scene="tmp" style="--p1:' + T.tmpScene.pal[0] + ';--p2:' + T.tmpScene.pal[1] + ';--p3:' + T.tmpScene.pal[2] + '"><i class="seal">' + esc(T.tmpScene.seal) + '</i><span>' + esc(T.tmpScene.name) + '</span></button>' : '')
            + '<button class="drm-sc add" data-sceneadd="1"><i class="seal">＋</i><span>自己设计</span></button>';
        return sec('scene', '场景', chosen.name, (withAI ? '<button class="drm-ai" data-ai="pick">让 TA 按人设挑一挑</button>' : '') + '<div class="drm-sg">' + cards + '</div><p class="drm-desc">' + esc(chosen.desc || '') + '</p>' + area(T, 'sceneNote', '补充场景细节（可空）', '例如：靠窗第二张桌子，桌上有一盆小多肉；老板在放爵士乐', 2), true);
    }
    function secEvent(T) {
        let h = EVENTS.map((g) => '<div class="drm-gt">' + g[0] + '</div>' + chipSet(T, 'event', g[1], { tog: true })).join('');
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
            (T.intim === '自定义' ? area(T, 'intimCustom', '我的尺度（自己写）', '例如：可以有很浓的暧昧和缠绵的亲吻，多写心跳、呼吸和体温；再往后用转场带到第二天清晨', 4) + '<p class="drm-desc">你可以自由写想要的氛围和走向。不过露骨的性描写 TA 不会写，到那一步会用留白或转场带过。</p>' : ''));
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
        $('drmBack').onclick = () => goHome();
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
            const sys = (grp0 ? '你们是「' + cs0.map((x) => x.name).join('」「') + '」几位角色，要一起和我演一场戏。请站在整个群体的角度，根据每个人的人设和彼此、与我的关系，挑出 4 个「最适合你们几位同时出现的场景 + 事件」，要让每个人都有发挥的空间。\n只输出 JSON 数组，不要任何别的文字：[{"scene":"场景名(8字内)","desc":"一句话场景描述(40字内)","event":"事件(16字内)","why":"为什么适合你们(24字内)"}]\n\n' + cs0.map((x) => '===角色资料：' + x.name + '===\n' + buildCharacterCard(x, 'offline')).join('\n\n') : '你是「' + c.name + '」本人。请根据你的人设（性格、爱好、生活习惯、与我的关系）和你对我的了解，挑出 4 个「最像你会和我一起出现的场景 + 事件」。必须贴合人设、各有不同，不要千篇一律。\n只输出 JSON 数组，不要任何别的文字：[{"scene":"场景名(8字内)","desc":"一句话场景描述(40字内)","event":"事件(16字内)","why":"为什么这么贴合你(24字内)"}]\n\n===角色资料===\n' + buildCharacterCard(c, 'offline') + memText(c, fake));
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
            '<div class="xa-title">我加的选项词</div>' + (chipsAll.length ? '<div class="xa-chips">' + chipsAll.map((c) => '<button data-rmc="' + c[0] + '|' + esc(c[1]) + '">' + (LN[c[0]] || c[0]) + '：' + esc(c[1]) + ' ×</button>').join('') + '</div>' : '<p class="drm-desc">在开场页点「＋自己写」加的词会收在这里，点一下可删除。</p>') +
            '<div class="xa-title">数据</div><div class="xa-btns"><button data-exp="1">导出素材（复制）</button><button data-imp="1">导入素材</button></div><div class="drm-gap"></div>';
        body.onclick = async (e) => {
            const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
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
        const p = document.createElement('div'); p.id = 'drmPlay'; p.className = 'drm-play';
        p.innerHTML = '<div class="drm-bg"></div><div class="drm-fx"></div>' +
            '<div class="drm-top"><button id="drmPb" aria-label="返回">‹</button><div class="drm-tt"><b id="drmTitle"></b><small id="drmSub"></small></div><button id="drmPm">更多</button></div>' +
            '<div class="drm-stat drm-h" id="drmStat"></div>' +
            '<div class="drm-scroll" id="drmScroll"><div class="drm-read" id="drmRead"></div></div>' +
            '<div class="drm-dock"><div class="drm-opts drm-h" id="drmOpts"></div><div class="drm-quick drm-h" id="drmQuick"></div>' +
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
        $('drmOpts').onclick = (e) => {
            const b = e.target.closest('button'); if (!b) return;
            if (b.dataset.opt !== undefined) { const last = cur.turns[cur.turns.length - 1], v = last && last.opts && last.opts[+b.dataset.opt]; if (!v) return; if (cfg.optSend) { inp.value = v; send(); } else { inp.value = v; inp.focus(); grow(); } }
            else if (b.dataset.retry) gen(kindAfter(cur)); else if (b.dataset.open) gen('open');
        };
        $('drmCont').onclick = () => { if (!busy) gen('cont'); }; $('drmSend').onclick = send;
        renderHead(); renderRead('bottom'); renderDock(); renderStat();
    }
    function refreshFx() { const p = $('drmPlay'); if (!p || !cur) return; const f = p.querySelector('.drm-fx'); f.innerHTML = cfg.fx ? fxHtml(cur.scene.fx) : ''; f.dataset.fx = cur.scene.fx; applyScene(p, cur.scene); }
    function closePlay() { const p = $('drmPlay'); if (p) p.remove(); const app = $('dramaApp'); if (app) app.classList.remove('playing'); cur = null; render(); }
    function renderHead() { const s = cur; if (!s || !$('drmTitle')) return; $('drmTitle').textContent = s.title; $('drmSub').textContent = s.charName + ' · ' + s.scene.name + ' · ' + memLabel(s); }
    function kindAfter(s) { const l = s.turns[s.turns.length - 1]; if (!l) return 'open'; return l.role === 'brk' && l.ask ? 'brk' : 'reroll'; }
    function turnHtml(t, i, s, me, c) {
        if (t.role === 'brk') return '<div class="drm-brk' + (t.kind === 'chapter' ? ' ch' : '') + '" data-i="' + i + '"><i class="orn"></i><span>' + esc(t.text) + '</span><i class="orn"></i></div>';
        const isMe = t.role === 'user';
        return '<section class="drm-t ' + (isMe ? 'me' : 'ai') + '" data-i="' + i + '"><header data-seal="' + esc(s.scene.seal) + '"><em>' + esc(isMe ? me : (s.setup.cast && s.setup.cast.length ? s.charName.replace(/、/g, ' · ') : (c ? c.name : s.charName))) + '</em></header><div class="drm-tx">' + fmt(t.text) + '</div></section>';
    }
    function renderRead(mode) {
        const p = $('drmPlay'), s = cur; if (!p || !s) return; const rd = $('drmRead'), sc = $('drmScroll'), c = getChar(s.charId), me = c ? myName(c) : '我';
        let h = s.turns.map((t, i) => turnHtml(t, i, s, me, c)).join('');
        if (!s.turns.length && !(busy && busyS === s)) h = '<div class="drm-empty"><i class="seal">' + esc(s.scene.seal) + '</i><b>' + esc(s.scene.name) + '</b><p>' + esc(s.scene.desc || '') + '</p><small>' + (s.setup.opener === 'me' ? '由你先开场：写下第一个动作或对白吧' : '点下面的按钮，让 TA 写开场') + '</small></div>';
        if (busy && busyS === s) h += '<div class="drm-busy"><span><i></i><i></i><i></i></span><em>' + esc(s.charName) + ' 正在写…</em><button data-cancel="1">取消</button></div>';
        rd.innerHTML = h;
        if (mode === 'bottom') sc.scrollTop = sc.scrollHeight;
        else if (mode === 'lastai') { const els = rd.querySelectorAll('.drm-t.ai'), el = els[els.length - 1]; if (el) el.classList.add('fresh'); if (el) sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 12; }
    }
    function renderDock() {
        const p = $('drmPlay'), s = cur; if (!p || !s) return; const last = s.turns[s.turns.length - 1], mine = busy && busyS === s; let h = '';
        if (!mine) {
            if (!last && s.setup.opener !== 'me') h = '<button class="retry" data-open="1">让 TA 写开场</button>';
            else if (last && last.role === 'ai' && s.setup.opts && last.opts && last.opts.length) h = last.opts.map((x, i) => '<button data-opt="' + i + '">' + esc(x) + '</button>').join('');
            else if (last && (last.role === 'user' || (last.role === 'brk' && last.ask))) h = '<button class="retry" data-retry="1">TA 还没回应，点这里重试</button>';
        }
        const o = $('drmOpts'); o.innerHTML = h; o.classList.toggle('drm-h', !h);
        $('drmSend').disabled = !!busy; $('drmCont').disabled = !!busy;
    }
    function renderStat() {
        const p = $('drmPlay'), s = cur; if (!p || !s) return; let list = null;
        for (let i = s.turns.length - 1; i >= 0; i--) { const t = s.turns[i]; if (t.role === 'ai' && t.status && t.status.length) { list = t.status; break; } }
        const st = $('drmStat'); st.innerHTML = s.setup.status && list ? list.map((x) => '<span><b>' + esc(x[0]) + '</b>' + esc(x[1]) + '</span>').join('') : ''; st.classList.toggle('drm-h', !st.innerHTML);
    }
    function send() {
        const s = cur, inp = $('drmInput'); if (!s || busy || !inp) return; const v = inp.value.trim(); if (!v) return;
        s.turns.push({ id: uid('t'), role: 'user', text: v, ts: Date.now() }); inp.value = ''; inp.style.height = 'auto'; saveS(s); renderStat(); gen('send');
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

    /* ================= 美化面板 ================= */
    const SAMPLE = '雨还没停。TA 把伞往你这边偏了偏，自己的肩膀湿了一半也不说。\n「走吧，再站下去你要感冒了。」\n（其实，是我自己想多待一会儿。）';
    function lookSheet() {
        const colorRow = (k, label) => '<div class="drm-row"><div><b>' + label + '</b></div><div class="drm-colr"><input type="color" data-col="' + k + '" value="' + (cfg[k] || '#888888') + '"><button class="drm-mini" data-clr="' + k + '">' + (cfg[k] ? '还原' : '默认') + '</button></div></div>';
        const tg = (k, l, sub) => '<div class="drm-row"><div><b>' + l + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div><button class="drm-sw' + (cfg[k] ? ' on' : '') + '" data-t="' + k + '"><i></i></button></div>';
        const rg = (k, l, mn, mx, st, unit) => '<div class="drm-row rg"><div><b>' + l + '</b><em id="rv_' + k + '">' + cfg[k] + (unit || '') + '</em></div><input type="range" data-r="' + k + '" min="' + mn + '" max="' + mx + '" step="' + st + '" value="' + cfg[k] + '" data-u="' + (unit || '') + '"></div>';
        const ctl = () => '<div class="drm-gt">版式</div><div class="xa-chips">' + SKINS.map((x) => '<button data-c="skin" data-v="' + x[0] + '" class="' + (cfg.skin === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
            '<div class="drm-gt">字体</div><div class="xa-chips">' + FONTS.map((x) => '<button data-c="font" data-v="' + x[0] + '" class="' + (cfg.font === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
            (cfg.font === 'custom' ? '<label class="drm-f"><span>字体名（用「字体」里导入过的，或系统里有的）</span><input data-ci="fontCustom" value="' + esc(cfg.fontCustom) + '" placeholder="例如：LXGW WenKai"></label>' : '') +
            rg('size', '字号', 13, 24, 1, 'px') + rg('lh', '行距', 1.5, 2.6, 0.05, '') +
            '<div class="drm-gt">对齐</div><div class="drm-seg"><button data-c="align" data-v="left" class="' + (cfg.align === 'left' ? 'on' : '') + '">靠左</button><button data-c="align" data-v="justify" class="' + (cfg.align === 'justify' ? 'on' : '') + '">两端对齐</button></div>' +
            tg('indent', '首行缩进') + tg('drop', '首字下沉', '每段回复的第一个字放大') + tg('fade', '逐段浮现', '新内容一段一段淡入') + tg('bg', '场景渐变背景') + tg('fx', '场景氛围特效', '雨、雪、花瓣、萤火……') + tg('optSend', '点选项直接发送') +
            '<div class="drm-gt">颜色（默认跟随版式）</div>' + colorRow('ink', '正文') + colorRow('dq', '对白') + colorRow('act', '内心 / 括号') + colorRow('paper', '纸面') +
            '<div class="drm-gt">行为</div>' + tg('autoSum', '自动整理前情提要', '演得很长时，把更早的内容压缩成提要，省字数也不忘事') + '<div class="drm-row"><div><b>保留最近原文</b><small>最近这么多段会原样发给 TA</small></div><div class="drm-step"><button data-k="-4">－</button><em>' + cfg.keep + ' 段</em><button data-k="4">＋</button></div></div>' +
            rg('temp', '创意度', 0.6, 1.4, 0.05, '') +
            '<label class="drm-f"><span>快捷短语（一行一个）</span><textarea data-q="1" rows="4">' + esc(cfg.quick.join('\n')) + '</textarea></label><div class="xa-btns"><button class="dan" data-reset="1">还原所有美化</button></div>';
        const pvHtml = '<div class="drm-pv" id="drmPvW"><div class="drm-read" id="drmPv"><section class="drm-t ai"><header data-seal="雨"><em>TA</em></header><div class="drm-tx">' + fmt(SAMPLE) + '</div></section></div></div>';
        sheet('美化', pvHtml + '<div id="drmLk">' + ctl() + '</div>', (b) => {
            const box = b.querySelector('#drmLk'), pv = b.querySelector('#drmPv'), apply = () => { applyLook(pv); pv.parentNode.dataset.skin = cfg.skin; applyLook($('drmPlay')); const pl = $('drmPlay'); if (pl && cur) { applyScene(pl, cur.scene); refreshFx(); } };
            const wrap = pv.parentNode; wrap.dataset.bg = '1'; applyLook(pv); wrap.style.setProperty('--p1', '#cfe8f5'); wrap.style.setProperty('--p2', '#7fb7da'); wrap.style.setProperty('--p3', '#3f7fae'); apply();
            const draw = () => { const top = b.scrollTop; box.innerHTML = ctl(); b.scrollTop = top; }, upd = () => { saveCfg(); apply(); };
            box.addEventListener('input', (e) => {
                const t = e.target; if (t.dataset.r) { cfg[t.dataset.r] = parseFloat(t.value); const lab = b.querySelector('#rv_' + t.dataset.r); if (lab) lab.textContent = cfg[t.dataset.r] + (t.dataset.u || ''); upd(); }
                else if (t.dataset.col) { cfg[t.dataset.col] = t.value; upd(); } else if (t.dataset.ci) { cfg[t.dataset.ci] = t.value; upd(); }
                else if (t.dataset.q) { cfg.quick = t.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12); saveCfg(); }
            });
            box.addEventListener('change', (e) => { if (e.target.dataset.col) draw(); });
            box.addEventListener('click', async (e) => {
                const x = e.target.closest('button'); if (!x) return; const d = x.dataset;
                if (d.c) { cfg[d.c] = d.v; upd(); draw(); } else if (d.t) { cfg[d.t] = !cfg[d.t]; upd(); draw(); } else if (d.clr) { cfg[d.clr] = ''; upd(); draw(); }
                else if (d.k) { cfg.keep = Math.max(8, Math.min(40, cfg.keep + (+d.k))); saveCfg(); draw(); }
                else if (d.reset) { if (await uiConfirm('把外观和行为都还原成默认吗？')) { cfg = Object.assign({}, DEF_CFG, { quick: DEF_CFG.quick.slice() }); upd(); draw(); } }
            });
        });
    }

    /* ================= 启动 ================= */
    ensure();
    window.DRAMA = {
        open(charId) { if (charId && getChar(charId)) { form.charId = charId; saveForm(); } view = 'new'; try { openApp('drama'); } catch (e) { } },
        state: () => ({ cfg, form, lib, idx }),
        _t: { parseReply, fmt, parseKV, parseOpts, buildMessages, guessScene, toText }
    };
})();
