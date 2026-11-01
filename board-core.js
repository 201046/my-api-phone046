/* 心动棋盘 · 数据层：内置内容包、自定义内容包的存取、文本/JSON 解析、心形赛道布局、发牌。
   不碰界面；界面与玩法在 board.js。 */
(function () {
  'use strict';

  /* ================= 卡片类型 ================= */
  var TYPES = ['talk', 'truth', 'dare', 'hug', 'kiss', 'ask', 'fwd', 'back', 'again'];
  var META = {
    talk:  { n: '聊聊卡', g: '聊聊卡', c: '#fff0f4', ink: '#c0627f', tx: '#a8476a', ed: '#f2bccb' },
    truth: { n: '真心话', g: '真心话', c: '#ffe9b0', ink: '#9b6f14', tx: '#7d5710', ed: '#f0cd7a' },
    dare:  { n: '大冒险', g: '大冒险', c: '#e2d8fa', ink: '#6a50b3', tx: '#5238a0', ed: '#c3b4ee' },
    hug:   { n: '抱抱卡', g: '奖励卡', c: '#d3e8f8', ink: '#3f81b5', tx: '#2f6a99', ed: '#a9cdea' },
    kiss:  { n: '亲亲卡', g: '击掌卡', c: '#ffd5e1', ink: '#c24a77', tx: '#a93560', ed: '#f4a9c1' },
    ask:   { n: '指定提问', g: '指定提问', c: '#f8d9f2', ink: '#9d4a93', tx: '#7e3375', ed: '#e5aedb' },
    fwd:   { n: '前进', g: '前进', c: '#d6f0da', ink: '#3a8a50', tx: '#2c7040', ed: '#a7d9b1' },
    back:  { n: '后退', g: '后退', c: '#ffe0cc', ink: '#b96a35', tx: '#8e4d1f', ed: '#f2bf9c' },
    again: { n: '再来一次', g: '再来一次', c: '#e8e8f6', ink: '#62628a', tx: '#4d4d78', ed: '#c4c4e2' }
  };
  function typeName(t, mode) { var m = META[t]; if (!m) return '卡片'; return mode === 'game' ? m.g : m.n; }

  /* ================= 内置内容包 ================= */
  /* 每张卡 [完整内容, 格子上显示的短标签（≤6 字）] */
  function L(t, arr) { return arr.map(function (a) { return { t: t, x: a[0], s: a[1] }; }); }
  var LOVE_ITEMS = [].concat(
    L('talk', [
      ['说说今天最想分享给 TA 的一件小事', '分享小事'], ['最近一次让你心跳加速的瞬间是什么', '心跳瞬间'], ['如果明天能一起请假，你想去哪里', '请假去哪'],
      ['说一个你一直没告诉 TA 的小习惯', '小习惯'], ['说出三个你喜欢 TA 的原因', '三个喜欢'], ['用一种天气形容现在的心情，并说说原因', '心情天气'],
      ['你最想被 TA 怎样叫醒，或者怎样说晚安', '叫醒晚安'], ['回忆一次和 TA 聊天时最开心的时刻', '开心回忆'], ['描述你心里的理想周末，TA 在里面做什么', '理想周末'],
      ['你觉得我们之间最默契的一件事是什么', '最默契事'], ['最近有什么小烦恼，想让 TA 怎样陪你', '小烦恼'], ['用一个词形容 TA，再解释为什么', '一词形容'],
      ['如果要给 TA 准备一个小惊喜，你会准备什么', '小惊喜'], ['哪首歌或哪种味道会让你想起 TA', '想起你的歌'], ['你最想和 TA 一起完成的一件小事', '一起做的事'],
      ['第一次注意到 TA 的时候，你在想什么', '初次注意']
    ]),
    L('truth', [
      ['有没有哪个瞬间，你因为 TA 偷偷开心了一整天', '偷偷开心'], ['你最希望 TA 多做一点的事是什么', '希望多做'], ['说一件你有点在意、但一直没提的小事', '在意的事'],
      ['你有没有吃醋过，是因为什么', '吃醋瞬间'], ['如果只能保留一段共同回忆，你选哪一段', '只留一段'], ['你在 TA 面前，哪一面最不像平时的自己', '不一样的我'],
      ['你对我们的未来，有什么没说出口的小期待', '未来期待'], ['在我们的关系里，你最珍惜的一件事是什么', '最珍惜的'], ['你最怕 TA 在哪一刻不再回应你', '最怕不回应'],
      ['说一个你从来没对 TA 说过的真心话', '没说过的话']
    ]),
    L('dare', [
      ['用自己的方式对 TA 撒一个小娇，一句就好', '撒个娇'], ['给 TA 起一个只属于你们的昵称，并说出由来', '专属昵称'], ['模仿一下 TA 最常说的口头禅', '学口头禅'],
      ['用三句话给 TA 写一首很短的小诗', '三句小诗'], ['对 TA 说一句今天还没说过的谢谢', '说声谢谢'], ['向 TA 提一个今晚就能做到的小要求', '今晚小要求'],
      ['夸 TA 三句，每一句都要带具体的例子', '夸夸三句'], ['把你现在的周围，描述给 TA 听', '描述周围'], ['用最温柔的语气读一遍 TA 的名字', '温柔念名字'],
      ['说一句你平时不好意思说的话', '害羞的话']
    ]),
    L('hug', [
      ['抱抱卡：用文字抱一下对方，写下你想怎么抱', '文字抱抱'], ['抱抱卡：说一句只想在 TA 怀里才会说的话', '怀里的话'], ['抱抱卡：请对方把今天的疲惫交给你', '交出疲惫'],
      ['抱抱卡：说一句辛苦了，并说出 TA 今天做得好的一件事', '说声辛苦'], ['抱抱卡：把头轻轻靠过去，告诉 TA 你此刻最放松的是什么', '靠一靠'],
      ['抱抱卡：这一格什么都不用做，只要说一句我在', '我在这里']
    ]),
    L('kiss', [
      ['亲亲卡：隔着屏幕给 TA 一个额头吻，写下此刻的动作', '额头吻'], ['亲亲卡：想象在 TA 脸颊上轻轻一碰，说出你的第一反应', '脸颊轻碰'],
      ['亲亲卡：用一句话说晚安吻会怎样开始', '晚安吻'], ['亲亲卡：发出一个害羞的小声音，再补一句话', '害羞小声'],
      ['亲亲卡：对 TA 说一句让人脸红的话，然后假装没说过', '脸红一句']
    ]),
    L('ask', [
      ['指定提问：向对方提一个你一直好奇的问题，对方要认真回答', '好奇提问'], ['指定提问：问一个只有你们两个才知道答案的问题', '专属问答'],
      ['指定提问：让对方说出一件今天没告诉别人的事', '今日小秘密']
    ])
  );
  var GAME_ITEMS = [].concat(
    L('talk', [
      ['说出一个你最近学会的新东西', '新学会的'], ['最近一次让你笑出声的事是什么', '笑出声'], ['如果中了一千万，你第一件事做什么', '中奖第一件'], ['说一个你知道的奇怪冷知识', '奇怪冷知识'],
      ['用三个词形容今天的自己', '三词形容'], ['说一部你能看无数遍的作品', '百看不厌'], ['你最想拥有的一种超能力', '想要超能力'], ['用一句话安利你最爱的一种食物', '安利美食'],
      ['你最浪费时间却最舍不得戒掉的事', '戒不掉的事'], ['如果能变成一种动物，你想变成什么', '变成动物'], ['说出你最近的一个小目标', '小目标'], ['你最离谱的一次忘事经历', '离谱忘事']
    ]),
    L('truth', [
      ['你做过最尴尬的一件事', '最尴尬事'], ['最近一次撒的小谎是为了什么', '小谎言'], ['你最想对三年前的自己说什么', '对过去的我'], ['你偷偷练过什么奇怪的才能', '奇怪才能'],
      ['说出一件你不太敢尝试的事', '不敢尝试'], ['你最想让对方为你做的一件小事', '想要的小事'], ['你有哪种食物怎么都吃不下去', '绝对不吃'], ['你觉得自己最大的优点和最大的缺点', '优点缺点']
    ]),
    L('dare', [
      ['用一句夸张的广告词推销你自己', '推销自己'], ['学三种动物的叫声，用文字写出来', '学动物叫'], ['用最快的语速打出一句绕口令', '绕口令'], ['编一个二十个字以内的恐怖故事', '微恐怖故事'],
      ['用方言或奇怪的口音说一句晚安', '怪口音晚安'], ['给对方起一个搞笑称号并郑重颁奖', '搞笑颁奖'], ['倒着说出你的名字', '倒念名字'], ['做三个深蹲，回来汇报感受', '三个深蹲'],
      ['说一件你小时候的黑历史', '童年黑历史'], ['不带任何标点，一口气说完一整句话', '一口气说完']
    ]),
    L('hug', [
      ['奖励卡：让对方认真夸你一句', '被夸一句'], ['奖励卡：指定对方给你起一个新昵称', '新昵称'], ['奖励卡：本局你可以免做一次大冒险，先收好', '免冒险券'],
      ['奖励卡：让对方回答你一个任何问题', '任意提问']
    ]),
    L('kiss', [
      ['击掌卡：隔空击掌，一起喊出本局口号', '隔空击掌'], ['击掌卡：和对方各说一句我们真棒', '我们真棒'], ['击掌卡：约定一个只属于这一局的暗号', '专属暗号']
    ]),
    L('ask', [
      ['指定提问：向对方提一个必须回答的问题', '必答提问'], ['指定提问：让对方说出一个自己的小秘密', '小秘密']
    ])
  );
  var BUILTIN = [
    { id: 'b_love', name: '心动日常', mode: 'love', builtin: true, desc: '偏温柔的聊天、真心话和小互动', items: LOVE_ITEMS },
    { id: 'b_game', name: '欢乐挑战', mode: 'game', builtin: true, desc: '偏搞怪的题目、大冒险和奖励卡', items: GAME_ITEMS }
  ];

  /* ================= 存取（内容包 / 偏好） ================= */
  var PK = 'xsj_board_packs_v1', PREF = 'xsj_board_prefs_v1';
  function st() { try { return (typeof store !== 'undefined' && store && store.getItem) ? store : window.localStorage; } catch (e) { return window.localStorage; } }
  function rd(k, d) { try { var v = st().getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function wr(k, v) { try { st().setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function uid(p) { return (p || 'p') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function cleanItem(it) {
    if (!it) return null;
    var t = TYPES.indexOf(it.t) >= 0 ? it.t : 'talk';
    var x = String(it.x == null ? '' : it.x).replace(/\s+/g, ' ').trim().slice(0, 140);
    if (!x && t !== 'again') return null;
    var o = { t: t, x: x };
    var sl = String(it.s == null ? '' : it.s).replace(/\s+/g, '').slice(0, 6); if (sl) o.s = sl;
    if (t === 'fwd' || t === 'back') { var n = Math.round(+it.n || 0); if (!(n >= 1 && n <= 6)) n = (/(\d)/.exec(x) || [])[1] ? +(/(\d)/.exec(x)[1]) : 2; o.n = Math.min(6, Math.max(1, n)); }
    return o;
  }
  function cleanPack(p) {
    var items = (p.items || []).map(cleanItem).filter(Boolean).slice(0, 400);
    return { id: p.id || uid('c'), name: String(p.name || '未命名内容包').trim().slice(0, 20) || '未命名内容包', mode: p.mode === 'game' ? 'game' : 'love', items: items, ts: p.ts || Date.now() };
  }
  var packs = {
    custom: function () { var a = rd(PK, []); return Array.isArray(a) ? a.map(cleanPack) : []; },
    all: function () { return BUILTIN.concat(packs.custom()); },
    get: function (id) { return packs.all().filter(function (p) { return p.id === id; })[0] || null; },
    save: function (p) {
      var c = cleanPack(p), list = packs.custom(), i = -1;
      list.forEach(function (x, k) { if (x.id === c.id) i = k; });
      c.ts = Date.now(); if (i >= 0) list[i] = c; else list.unshift(c);
      wr(PK, list.slice(0, 40)); return c;
    },
    remove: function (id) { wr(PK, packs.custom().filter(function (p) { return p.id !== id; })); },
    duplicate: function (id) { var p = packs.get(id); if (!p) return null; return packs.save({ name: p.name + ' 副本', mode: p.mode, items: p.items.map(function (i) { return Object.assign({}, i); }) }); }
  };
  var prefs = {
    get: function () { var d = rd(PREF, {}); return { mode: d.mode === 'game' ? 'game' : 'love', packId: d.packId || '', len: [17, 21, 25].indexOf(d.len) >= 0 ? d.len : 21 }; },
    set: function (o) { wr(PREF, Object.assign(prefs.get(), o)); }
  };

  /* ================= 文本解析（粘贴 / txt / csv / md / json / 识图结果） ================= */
  var CN_NUM = { '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6 };
  function guessType(label) {
    var s = String(label || '');
    if (/真心话|truth/i.test(s)) return 'truth';
    if (/大冒险|惩罚|dare/i.test(s)) return 'dare';
    if (/抱抱|奖励|hug/i.test(s)) return 'hug';
    if (/亲亲|击掌|kiss|吻/i.test(s)) return 'kiss';
    if (/指定|提问|ask|任意问题|必须回答/i.test(s)) return 'ask';
    if (/前进|向前|forward/i.test(s)) return 'fwd';
    if (/后退|退回|倒退|back/i.test(s)) return 'back';
    if (/再来一次|再掷|再摇|again/i.test(s)) return 'again';
    if (/聊聊|话题|普通|题目|问题|talk/i.test(s)) return 'talk';
    return '';
  }
  function stepN(s) { var m = /([一二两三四五六1-6])\s*格/.exec(String(s)); if (m) return CN_NUM[m[1]] || +m[1] || 2; return 2; }
  function parseLine(line) {
    var s = String(line || '').replace(/^[\s\-\*\u2022\u00b7>#]+/, '').replace(/^\d{1,3}\s*[\.\、\)）]\s*/, '').trim();
    if (!s || s.length < 2) return null;
    var t = '', x = s, m = /^([^:：｜|,，]{1,8})\s*[:：｜|,，]\s*(.+)$/.exec(s);
    if (m) { var g = guessType(m[1]); if (g) { t = g; x = m[2].trim(); } }
    if (!t) { t = guessType(s.length <= 8 ? s : ''); if (t) x = s; }
    if (!t) { var g2 = /^(前进|后退|再来一次)/.exec(s); if (g2) t = guessType(g2[1]); }
    if (!t) t = 'talk';
    var it = { t: t, x: x.slice(0, 140) };
    if (t === 'fwd' || t === 'back') it.n = stepN(s);
    return cleanItem(it);
  }
  function parseText(text) {
    var raw = String(text || '').replace(/\r/g, '').trim();
    if (!raw) return { items: [] };
    if (/^[\[{]/.test(raw)) {
      try { var j = JSON.parse(raw); var r = fromJSON(j); if (r.items.length) return r; } catch (e) { /* 不是 JSON，按文本处理 */ }
    }
    var lines = raw.split(/\n+/), out = [], seen = {};
    lines.forEach(function (ln) {
      var it = parseLine(ln); if (!it) return;
      var key = it.t + '|' + it.x; if (seen[key]) return; seen[key] = 1; out.push(it);
    });
    return { items: out.slice(0, 400) };
  }
  function fromJSON(j) {
    var name = '', mode = '', arr = null;
    if (Array.isArray(j)) arr = j;
    else if (j && typeof j === 'object') { arr = j.items || j.cards || j.list || null; name = j.name || j.title || ''; mode = j.mode || ''; }
    var items = [];
    (arr || []).forEach(function (e) {
      if (typeof e === 'string') { var it = parseLine(e); if (it) items.push(it); return; }
      if (e && typeof e === 'object') {
        var t = TYPES.indexOf(e.t) >= 0 ? e.t : (guessType(e.type || e.t || e.kind || e.label) || 'talk');
        var c = cleanItem({ t: t, x: e.x != null ? e.x : (e.text || e.content || e.q || ''), n: e.n, s: e.s != null ? e.s : (e.short || e.label || '') });
        if (c) items.push(c);
      }
    });
    return { items: items.slice(0, 400), name: name, mode: mode === 'game' ? 'game' : (mode === 'love' ? 'love' : '') };
  }

  /* ================= 心形赛道布局 ================= */
  /* 每一格都要放得下短标签，所以赛道是「外圈 + 内圈」两圈心形，终点在正中间。
     每一档格数对应一组预先算好的参数（保证格子互相不重叠）；其它格数（旧存档的 30 格等）用最接近的一档。 */
  var HP = (function () {
    var n = 720, raw = [], i, r, out;
    for (i = 0; i < n; i++) { var t = i / n * 2 * Math.PI; raw.push([16 * Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]); }
    for (r = 0; r < 3; r++) {
      out = [];
      for (i = 0; i < n; i++) { var sx = 0, sy = 0, w = 22; for (var k = -w; k <= w; k++) { var q = raw[(i + k + n) % n]; sx += q[0]; sy += q[1]; } out.push([sx / (2 * w + 1), sy / (2 * w + 1)]); }
      raw = out;
    }
    return raw;
  })();
  function heart(t) {
    var n = HP.length, f = (((t / (2 * Math.PI)) % 1) + 1) % 1 * n, i = Math.floor(f), g = f - i, a = HP[i % n], b = HP[(i + 1) % n];
    return [a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g];
  }
  function sm(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  var LENS = [17, 21, 25];
  var PRESETS = {
    16: { w: 50, h: 38, so: 0.9654, si: 0.5425, siy: 0.6175, dy: -20.3, u1: 0.8536, u2: 1.1102, U: 2.0325, vs: 1.3793 },
    20: { w: 46, h: 35, so: 0.9951, si: 0.5114, siy: 0.4841, dy: -10.24, u1: 0.8658, u2: 0.9483, U: 1.7765, vs: 1.3928 },
    24: { w: 41, h: 31, so: 0.9996, si: 0.5605, siy: 0.6212, dy: -27.49, u1: 0.8442, u2: 0.9931, U: 1.8277, vs: 1.4314 },
    30: { w: 32, h: 24, so: 0.9962, si: 0.5130, siy: 0.5472, dy: -20.25, u1: 0.8829, u2: 0.9909, U: 1.8806, vs: 1.4378 }
  };
  function presetFor(N) {
    var ks = [16, 20, 24, 30], k = 30, i;
    for (i = 0; i < ks.length; i++) if (ks[i] >= N) { k = ks[i]; break; }
    var p = Object.assign({}, PRESETS[k]);
    if (N > 30) { p.w = Math.round(p.w * 30 / N); p.h = Math.round(p.h * 30 / N); }
    return p;
  }
  var LAYOUT_CACHE = {};
  /* 圆角方形赛道：格子沿一个矩形环排开，起点在左下角、顺时针，终点在正中。
     17/21/25 格对应 5x5 / 5x7 / 6x8 的环，格子尽量大、间距宽，中间留出一大片空地。 */
  var GRID = { 16: [5, 5], 20: [5, 7], 24: [6, 8] };
  function layout(N) {
    if (LAYOUT_CACHE[N]) return LAYOUT_CACHE[N];
    var n = N - 1, g = GRID[n] || GRID[20], cols = g[0], rows = g[1], W = 360, MX = 16, MT = 18, GAP = 7;
    var cw = Math.floor((W - 2 * MX - (cols - 1) * GAP) / cols), ch = Math.round(cw * (cols >= 6 ? 0.78 : 0.74));
    var x0 = MX + cw / 2, y0 = MT + ch / 2, dx = cw + GAP, dy = ch + GAP, i, ring = [];
    function P(c, r) { return { x: x0 + c * dx, y: y0 + r * dy }; }
    for (i = rows - 1; i >= 0; i--) ring.push(P(0, i));
    for (i = 1; i < cols; i++) ring.push(P(i, 0));
    for (i = 1; i < rows; i++) ring.push(P(cols - 1, i));
    for (i = cols - 2; i >= 1; i--) ring.push(P(i, rows - 1));
    var left = x0, right = x0 + (cols - 1) * dx, top = y0, bot = y0 + (rows - 1) * dy, R = Math.min(ch * 0.95, 34), pts = [], k, t;
    function arc(cx, cy, a0) { for (k = 0; k <= 6; k++) { t = a0 + (Math.PI / 2) * k / 6; pts.push([cx + R * Math.cos(t), cy + R * Math.sin(t), 0]); } }
    pts.push([left, bot - R, 0]); pts.push([left, top + R, 0]); arc(left + R, top + R, Math.PI);
    pts.push([right - R, top, 0]); arc(right - R, top + R, Math.PI * 1.5);
    pts.push([right, bot - R, 0]); arc(right - R, bot - R, 0);
    pts.push([left + R, bot, 0]); arc(left + R, bot - R, Math.PI / 2);
    var goal = { x: (left + right) / 2, y: (top + bot) / 2 }, cells = ring.slice(0, n); cells.push(goal);
    var VB = { w: W, h: Math.round(bot + ch / 2 + MT) };
    return (LAYOUT_CACHE[N] = { cells: cells, pts: pts, cw: cw, ch: ch, size: ch, goal: goal, VB: VB, N: N, cols: cols, rows: rows, P: { u1: 0 }, bbox: { minx: left, maxx: right, miny: top, maxy: bot }, R: R, step: dx });
  }
  /* 赛道中心线（圆角方形，闭合路径）。棋盘上用很粗的描边把它撑成底板 */
  function heartOutline(L, pad) {
    var d = ''; L.pts.forEach(function (p, k) { d += (k ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); });
    return d + 'Z';
  }

  /* ================= 格子上的短标签 ================= */
  function autoShort(x) {
    var s = String(x || '').replace(/^(抱抱卡|亲亲卡|击掌卡|奖励卡|指定提问|真心话|大冒险|聊聊卡)\s*[:：]\s*/, '');
    var m = s.split(/[，。,.！!？?；;、\s]/)[0] || s;
    var t = m.replace(/^(请你?|你|用|如果|说说|说出|说一个|说一句|说一件|描述|回忆一次|回忆|向对方|向\s?TA|给\s?TA|对\s?TA)/, '').replace(/(是什么|是啥|吗|呢)$/, '');
    if (t.length < 2) t = m;
    return t.slice(0, 6);
  }
  function cellLabel(c) {
    if (!c) return '';
    if (c.t === 'start') return '出发';
    if (c.t === 'goal') return '终点';
    if (c.t === 'fwd') return '前进' + (c.n || 2) + '格';
    if (c.t === 'back') return '后退' + (c.n || 2) + '格';
    if (c.t === 'again') return '再来一次';
    return c.s || autoShort(c.x) || (META[c.t] ? META[c.t].n : '');
  }
  /* 标签断行：≤perLine 一行，否则平均分两行；超出两行截断 */
  function splitLabel(txt, perLine) {
    var a = Array.from(String(txt || '')); if (a.length <= perLine) return [a.join('')];
    var h = Math.ceil(a.length / 2); if (h > perLine) h = perLine;
    var l1 = a.slice(0, h).join(''), rest = a.slice(h); if (rest.length > perLine) rest = rest.slice(0, perLine - 1).concat(['…']);
    return [l1, rest.join('')];
  }

  /* ================= 发牌 ================= */
  var WEIGHTS = {
    love: { talk: 36, truth: 14, dare: 10, hug: 8, kiss: 7, ask: 6, fwd: 6, back: 3, again: 6 },
    game: { talk: 20, truth: 12, dare: 20, hug: 5, kiss: 4, ask: 6, fwd: 9, back: 8, again: 7 }
  };
  var MOVE_DEFAULT = [{ t: 'fwd', x: '前进 2 格', n: 2 }, { t: 'fwd', x: '前进 3 格', n: 3 }, { t: 'back', x: '后退 2 格', n: 2 }, { t: 'back', x: '后退 3 格', n: 3 }, { t: 'again', x: '再来一次' }];
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pickType(w) {
    var sum = 0, k; for (k in w) sum += w[k];
    var r = Math.random() * sum; for (k in w) { r -= w[k]; if (r <= 0) return k; }
    return 'talk';
  }
  function buildCells(pack, N) {
    var mode = pack.mode === 'game' ? 'game' : 'love';
    var pool = {}; TYPES.forEach(function (t) { pool[t] = []; });
    pack.items.forEach(function (it) { pool[it.t].push(it); });
    // 内容包里没有的类型：不发（移动类用默认）；包里什么都没有：用同模式的内置内容兜底
    var total = TYPES.reduce(function (s, t) { return s + pool[t].length; }, 0);
    var fallback = BUILTIN.filter(function (b) { return b.mode === mode; })[0];
    if (total - pool.fwd.length - pool.back.length - pool.again.length < 1) fallback.items.forEach(function (it) { pool[it.t].push(it); });
    MOVE_DEFAULT.forEach(function (it) { if (!pool[it.t].length || (it.t === 'again' && !pool.again.length)) pool[it.t].push(it); });
    if (!pool.fwd.length) pool.fwd = MOVE_DEFAULT.filter(function (x) { return x.t === 'fwd'; });
    var w = {}; TYPES.forEach(function (t) { if (pool[t].length) w[t] = WEIGHTS[mode][t]; });
    var bag = {}; TYPES.forEach(function (t) { bag[t] = []; });
    function draw(t) { if (!bag[t].length) bag[t] = shuffle(pool[t]); return bag[t].pop(); }
    var cells = [{ t: 'start', x: '出发' }], isMove = function (t) { return t === 'fwd' || t === 'back' || t === 'again'; };
    for (var i = 1; i < N - 1; i++) {
      var t = pickType(w), tries = 0;
      while (tries++ < 8) {
        var prev = cells[i - 1].t;
        if (isMove(t) && isMove(prev)) { t = pickType(w); continue; }
        if (t === 'back' && i < 4) { t = pickType(w); continue; }
        if (t === 'fwd' && i > N - 6) { t = pickType(w); continue; }
        break;
      }
      var it = draw(t); cells.push({ t: t, x: it.x, n: it.n, s: (t === 'fwd' || t === 'back' || t === 'again') ? undefined : (it.s || autoShort(it.x)) });
    }
    cells.push({ t: 'goal', x: '终点' });
    return cells;
  }

  /* ================= 没有 API 时的兜底回应 ================= */
  var FALLBACK = {
    react: ['嗯，我看到了。', '轮到我的时候你可要小心。', '这一步走得还不错。', '先别得意，棋还长着呢。', '行，继续。'],
    answer: ['这个问题……我想想。其实我的答案和你猜的可能不太一样。', '要我认真回答的话，大概是这样：我更在意的是和你说话的这段时间。', '被你问到了。我就老实说一次。'],
    dare: ['我做了，不许笑。', '好，我完成了。下次换你。'],
    hug: ['收到了，我也抱一下。', '嗯，这个我收下了。'],
    ask: ['那你呢，你自己会怎么回答这个问题？', '我也想听听你的答案。'],
    win: ['这局我认了，愿望你说。', '你赢了，说吧，想要什么。'],
    lose: ['这次我赢了，愿望我先留着。', '承让。愿望我之后再提。'],
    chat: ['嗯，我在听。', '先把这一局走完再说。', '你继续说。']
  };
  function fb(kind) { var a = FALLBACK[kind] || FALLBACK.react; return a[Math.floor(Math.random() * a.length)]; }

  window.FlightBoardCore = {
    TYPES: TYPES, META: META, typeName: typeName, BUILTIN: BUILTIN, packs: packs, prefs: prefs,
    parseText: parseText, parseLine: parseLine, fromJSON: fromJSON, cleanItem: cleanItem, cleanPack: cleanPack, uid: uid,
    layout: layout, heartOutline: heartOutline, LENS: LENS, cellLabel: cellLabel, splitLabel: splitLabel, autoShort: autoShort, buildCells: buildCells, shuffle: shuffle, fb: fb
  };
})();
