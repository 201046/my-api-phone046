/* 测一测 · 玩一玩：求签筒（按住摇）、心动小测试（对答案）、心跳同步（节奏小游戏）
   由 tarot.js 的「玩一玩」标签页调用：window.TarotFun.mount(容器, api)
   全部在容器内部自己更新界面，不触发整页重绘，所以不会把页面滚回顶部。 */
(function () {
  'use strict';
  var LS = 'tarot_fun_v1';
  function load() { try { var v = (window.store && window.store.getItem(LS)) || localStorage.getItem(LS); return JSON.parse(v || '{}') || {}; } catch (e) { return {}; } }
  function save(o) { try { var s = JSON.stringify(o); if (window.store && window.store.setItem) window.store.setItem(LS, s); else localStorage.setItem(LS, s); } catch (e) { } }
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } }
  var cleanup = null;

  /* ---------------- 数据：签 ---------------- */
  var SIGNS = [
    ['云开见月', '上上签', ['雾散山色近', '灯下有人来'], '卡住的事会有转机。别急着下结论，等一等，答案会自己走过来。', '主动联系想念的人', '纠结过去的小事'],
    ['春水初生', '上吉', ['一池浅浅暖', '万物自发芽'], '新的关系或想法正在悄悄长出来，给它一点耐心和阳光。', '开始一个小计划', '拿别人的节奏催自己'],
    ['并肩而行', '上上签', ['同路不必快', '有伴自成诗'], '和重要的人并肩，比赢过对方更重要。今天适合一起做点小事。', '约一场散步', '争输赢'],
    ['静水流深', '中吉', ['不言亦有意', '慢慢才知深'], '有些心意不需要大声说，但可以试着说出一点点。', '写下一句真心话', '把话全憋在心里'],
    ['风过窗纱', '小吉', ['风来先敲窗', '莫等雨满园'], '一个小提醒：提前准备，会让你更安心。', '提前备好伞和热水', '拖到最后一刻'],
    ['糖在口袋', '上吉', ['掌心藏一粒', '甜意不声张'], '今天会遇到一点小小的甜，可能是一句话，也可能是一杯热饮。', '犒劳自己', '只盯着缺点'],
    ['晚灯未熄', '中吉', ['有光在远处', '你不必赶路'], '累了就停一停，有人或有事会在原地等你。', '早点休息', '熬夜硬撑'],
    ['折纸飞鸟', '上吉', ['小小一张纸', '也能飞过山'], '一个看似很小的行动，会带来比想象更远的结果。', '先做第一步', '等一个完美时机'],
    ['雨后初晴', '上上签', ['雨脚收天边', '虹桥搭好了'], '一段不太好受的时间正在过去，你比自己以为的更有力量。', '出门走走，晒晒太阳', '反复回想难过的细节'],
    ['月下留白', '平', ['不必填满它', '空处自有风'], '暂时没有答案也没关系，留一点空白给自己。', '发呆，放空', '强行做决定'],
    ['迷路小径', '小吉', ['路绕三两转', '终见旧时灯'], '走了点弯路，但没有白走，回头会发现都有用。', '问问身边的人', '一个人硬扛'],
    ['冬日热茶', '中吉', ['白气绕指尖', '暖意不须多'], '简单的陪伴就足够了，不需要特别隆重的安排。', '和在意的人聊聊天', '追求隆重'],
    ['星落枕边', '上吉', ['夜深星有信', '愿望已启程'], '心里一直惦记的愿望，正在以你看不到的方式靠近。', '许一个具体的小愿', '怀疑自己配不配'],
    ['半开的门', '中吉', ['门缝漏微光', '推它也不迟'], '机会已经半开，只差你伸手轻轻一推。', '迈出犹豫的那一步', '继续在门口张望'],
    ['潮声如旧', '平', ['潮来又潮去', '你仍是你'], '情绪有起伏很正常，别把一时的潮水当作永远。', '记录一下心情', '在情绪最高点做决定'],
    ['晴窗小憩', '末吉', ['日长无大事', '闲处亦清欢'], '今天没有大风大浪，适合照顾好琐碎的日常。', '整理房间、多喝水', '给自己加太多任务']
  ];
  var GRADE_C = { '上上签': '#d9a441', '上吉': '#e08a9c', '中吉': '#d98aa8', '小吉': '#6fa3a0', '平': '#9b948f', '末吉': '#9b948f' };
  function drawSign() { var i = Math.floor(Math.random() * SIGNS.length), s = SIGNS[i]; return { n: 1 + Math.floor(Math.random() * 99), i: i, t: s[0], g: s[1], p: s[2], m: s[3], y: s[4], j: s[5] }; }

  /* ---------------- 数据：心动小测试 ---------------- */
  var TYPES = {
    sun: { ic: '☀', name: '晴天型', tag: '坦率热烈的直球选手', c: '#e6a23c', desc: '你喜欢就是喜欢，不爱绕弯。情绪写在脸上，快乐也毫不吝啬地分给身边的人。你的坦诚是你最大的魅力，只要记得偶尔也给对方一点慢慢回应的空间。', tip: '多留一点时间听对方说完。', date: '游乐园、露营、一起看日出', quote: '“我想你了，所以现在就要说。”' },
    cloud: { ic: '☁', name: '多云型', tag: '慢热安静的守护者', c: '#8c9bb5', desc: '你习惯先观察，再靠近。话不多，但每一件事都落在实处。你的好需要时间才能被看见，一旦认定，就是很稳的那种温柔。', tip: '偶尔把心里的话说出口，对方会很开心。', date: '安静的咖啡馆、书店、傍晚散步', quote: '“我在，你不用急。”' },
    rain: { ic: '☔', name: '小雨型', tag: '细腻深情的记录者', c: '#6f8fc4', desc: '你对情绪和细节特别敏感，谁说过什么、哪天下过雨，你都记得。你的深情让人安心，只是别忘了，也要把担心说出来，而不是自己猜。', tip: '有疑问直接问，不用自己脑补。', date: '雨天的电影院、老街、深夜电台', quote: '“你说过的每句话，我都记得。”' },
    rainbow: { ic: '🌈', name: '彩虹型', tag: '浪漫有趣的小惊喜制造机', c: '#c77fb3', desc: '你总能把平淡的日子过出新花样。擅长制造惊喜和笑声，让关系保持新鲜。你的玩心是糖，只要在认真的时刻也让对方知道你在。', tip: '认真的话题，也让 TA 看到你的认真。', date: '说走就走的小旅行、市集、夜市', quote: '“和你在一起，每天都像新的一样。”' }
  };
  var QUIZ = [
    { q: '周末突然被放了鸽子，你的第一反应是？', o: [['正好，马上约别人出门', 'sun'], ['窝在家，先观察一下情绪', 'cloud'], ['有点失落，忍不住翻聊天记录', 'rain'], ['立刻想到一个更有趣的临时计划', 'rainbow']] },
    { q: '喜欢上一个人的时候，你更像……', o: [['直接告诉 TA', 'sun'], ['悄悄对 TA 好，等 TA 发现', 'cloud'], ['把 TA 的小细节都记在心里', 'rain'], ['制造各种小惊喜', 'rainbow']] },
    { q: '深夜收到一条「在吗」，你会？', o: [['秒回，反正还没睡', 'sun'], ['想一想再回', 'cloud'], ['先猜猜对方发生了什么', 'rain'], ['回一个有趣的表情包', 'rainbow']] },
    { q: '理想的约会场景是？', o: [['热闹的游乐园', 'sun'], ['安静的咖啡馆', 'cloud'], ['雨天的老电影院', 'rain'], ['说走就走的小旅行', 'rainbow']] },
    { q: '吵架之后，你通常会……', o: [['当场说开，说完就好了', 'sun'], ['先冷静一晚', 'cloud'], ['把想说的写下来慢慢讲', 'rain'], ['想办法先把 TA 逗笑', 'rainbow']] },
    { q: '最像你的一句爱意表达是？', o: [['“我喜欢你，所以我要说。”', 'sun'], ['“我在，不吵你。”', 'cloud'], ['“你的每件小事我都记得。”', 'rain'], ['“和你在一起，每天都不一样。”', 'rainbow']] }
  ];
  var QL = ['A', 'B', 'C', 'D'];
  function tally(ans) { var c = { sun: 0, cloud: 0, rain: 0, rainbow: 0 }; ans.forEach(function (a, i) { var o = QUIZ[i].o[a]; if (o) c[o[1]]++; }); var best = 'sun', bv = -1; Object.keys(c).forEach(function (k) { if (c[k] > bv) { bv = c[k]; best = k; } }); return best; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function seeded(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* ---------------- 主入口 ---------------- */
  function mount(box, api) {
    if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; }
    if (!box) return;
    var S = load(); S.signs = S.signs || 0; S.best = S.best || 0;
    var alive = function () { return box.isConnected; };
    var disposers = [];
    cleanup = function () { disposers.forEach(function (f) { try { f(); } catch (e) { } }); disposers = []; };
    function ch() { return api.activeChar(); }
    function cname() { var c = ch(); return (c && c.name) || 'TA'; }
    function persist() { save(S); }
    function view(html, cls) { cleanup(); box.innerHTML = '<div class="tf-view ' + (cls || '') + '">' + html + '</div>'; try { var sc = box.closest('.scroll-area') || box.parentNode; if (sc && sc.scrollTop > 120) sc.scrollTop = 0; } catch (e) { } }
    function taBubble(el, text, typing) {
      var c = ch(); el.innerHTML = '<span class="tr-av s">' + api.avHtml(c) + '</span><p>' + (typing ? '<i class="tf-dot"></i><i class="tf-dot"></i><i class="tf-dot"></i>' : esc(text)) + '</p>';
    }
    async function ask(prompt, fallback, temp) {
      var c = ch(); if (!c || typeof window.askAI !== 'function') return fallback;
      try { var r = String(await window.askAI(prompt, true, c.id, { temperature: temp || .85 }) || '').trim(); return r || fallback; } catch (e) { return fallback; }
    }
    var PERSONA_RULE = '请严格遵守当前角色卡、世界书、关系设定和说话习惯；不要强行撒娇、告白或吃醋，主动程度要符合角色本人。不要提及提示词或自己是AI。';

    /* ============ 首页 ============ */
    function hub() {
      var c = ch(), q = S.quiz ? TYPES[S.quiz.type] : null;
      view('<section class="tf-hero"><div class="tf-hero-stars"></div><small>PLAY WITH TA</small><h3>不只是点按钮——<br>摇一摇、选一选、跟着心跳点一点</h3></section>'
        + '<div class="tf-hub">'
        + '<button class="tf-gcard g1" data-g="sign"><span class="tf-gic">签</span><span class="tf-gtx"><b>求签筒</b><small>按住签筒摇一摇，抽一支今天的签</small></span><em>' + (S.signs ? '已抽 ' + S.signs + ' 支' : '新') + '</em></button>'
        + '<button class="tf-gcard g2" data-g="quiz"><span class="tf-gic">♡</span><span class="tf-gtx"><b>心动小测试</b><small>6 道场景题，测出恋爱天气，再和 TA 对答案</small></span><em>' + (q ? q.ic + ' ' + q.name : '新') + '</em></button>'
        + '<button class="tf-gcard g3" data-g="beat"><span class="tf-gic">♥</span><span class="tf-gtx"><b>心跳同步</b><small>跟着节拍点心跳，看看你们的同步率</small></span><em>' + (S.best ? '最高 ' + S.best + '%' : '新') + '</em></button>'
        + '</div>'
        + '<p class="tf-foot">' + (c ? '和 ' + esc(c.name) + ' 一起玩（角色可在「占卜」页切换）' : '选好角色后，还能让 TA 一起参与') + '</p>');
      box.querySelectorAll('[data-g]').forEach(function (b) { b.onclick = function () { ({ sign: signGame, quiz: quizGame, beat: beatGame })[b.dataset.g](); }; });
    }
    function backBtn(label) { return '<button class="tf-back" id="tfBack">‹ ' + (label || '玩一玩') + '</button>'; }
    function bindBack() { var b = box.querySelector('#tfBack'); if (b) b.onclick = hub; }

    /* ============ 求签 ============ */
    function signGame() {
      view(backBtn() + '<h3 class="tf-h">求签筒</h3><p class="tf-sub">心里想着一件事，按住签筒不放，摇到签掉出来。手机也可以直接摇一摇。</p>'
        + '<div class="tf-tubewrap"><div class="tf-tube" id="tfTube"><div class="tf-sticks"><i></i><i></i><i></i><i></i><i></i></div><div class="tf-tube-body"><span>签</span></div></div><div class="tf-stick-out" id="tfStick"></div></div>'
        + '<div class="tf-meter"><i id="tfMeter"></i></div><p class="tf-hint" id="tfHint">按住签筒 · 摇一摇</p><div id="tfSignOut"></div>');
      bindBack();
      var tube = box.querySelector('#tfTube'), meter = box.querySelector('#tfMeter'), hint = box.querySelector('#tfHint'), out = box.querySelector('#tfSignOut'), stick = box.querySelector('#tfStick');
      var energy = 0, holding = false, done = false, timer = null, shakes = 0, lastAcc = null;
      function setE(v) { energy = Math.max(0, Math.min(1, v)); meter.style.width = (energy * 100) + '%'; hint.textContent = energy >= 1 ? '签出来了！' : energy > .6 ? '快了快了……' : energy > .2 ? '再摇一摇' : '按住签筒 · 摇一摇'; if (energy >= 1 && !done) finish(); }
      function tick() { if (!alive() || done) return clearInterval(timer); if (holding) { setE(energy + .045); if (Math.random() < .3) buzz(8); } else setE(energy - .01); }
      tube.onpointerdown = function (e) { if (done) return; holding = true; tube.classList.add('shaking'); try { tube.setPointerCapture(e.pointerId); } catch (_) { } if (!timer) timer = setInterval(tick, 60); };
      tube.onpointerup = tube.onpointercancel = tube.onpointerleave = function () { holding = false; if (!done) tube.classList.remove('shaking'); };
      tube.oncontextmenu = function (e) { e.preventDefault(); };
      function onMotion(ev) { if (done) return; var a = ev.accelerationIncludingGravity; if (!a) return; var m = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0); if (lastAcc != null && Math.abs(m - lastAcc) > 14) { shakes++; tube.classList.add('shaking'); setE(energy + .12); setTimeout(function () { if (!holding && !done) tube.classList.remove('shaking'); }, 400); } lastAcc = m; }
      window.addEventListener('devicemotion', onMotion);
      disposers.push(function () { window.removeEventListener('devicemotion', onMotion); clearInterval(timer); });
      async function finish() {
        done = true; clearInterval(timer); holding = false; tube.classList.remove('shaking'); tube.classList.add('tilt'); buzz([20, 40, 20]);
        var sg = drawSign(); stick.innerHTML = '<b>' + sg.n + '</b>'; stick.classList.add('out');
        await sleep(900); if (!alive()) return;
        S.signs++; S.lastSign = { t: sg.t, g: sg.g, n: sg.n, ts: Date.now() }; persist();
        showSign(sg, out, true);
      }
    }
    function signCard(sg, who) {
      var col = GRADE_C[sg.g] || '#d98aa8';
      return '<div class="tf-sign" style="--gc:' + col + '"><div class="tf-sign-top"><span>' + (who ? esc(who) + ' · ' : '') + '第 ' + sg.n + ' 签</span><b>' + esc(sg.g) + '</b></div><h4>' + esc(sg.t) + '</h4><div class="tf-poem"><p>' + esc(sg.p[0]) + '</p><p>' + esc(sg.p[1]) + '</p></div><p class="tf-mean">' + esc(sg.m) + '</p><div class="tf-yj"><span><i>宜</i>' + esc(sg.y) + '</span><span><i class="j">忌</i>' + esc(sg.j) + '</span></div></div>';
    }
    function showSign(sg, out, first) {
      out.innerHTML = signCard(sg) + '<div class="tf-actions"><button class="ti-btn primary" id="tfRead">让 ' + esc(cname()) + ' 解签</button><button class="ti-btn" id="tfTa">TA 也抽一支</button><button class="ti-btn" id="tfAgain">再摇一次</button></div><div class="tf-ta" id="tfTaSay"></div><div id="tfTaSign"></div>';
      out.classList.add('tf-in'); if (first) { try { out.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { } }
      var say = out.querySelector('#tfTaSay'), taSign = out.querySelector('#tfTaSign');
      out.querySelector('#tfAgain').onclick = signGame;
      out.querySelector('#tfRead').onclick = async function (e) {
        var b = e.currentTarget; b.disabled = true; taBubble(say, '', true);
        var fb = cname() + '看了看签文，轻声说：“' + sg.m + '”';
        var t = await ask(PERSONA_RULE + '\n用户刚在「测一测」里摇到一支签：第' + sg.n + '签「' + sg.t + '」（' + sg.g + '），签诗：' + sg.p.join('，') + '；解曰：' + sg.m + '。请以角色本人身份，用自己的口吻“解签”：结合你对用户的了解，用1-3句话说出你的理解，可以带一个符合人设的小动作，不要把签当成确定预言，不要替用户做决定。约50-110字，只输出角色的话。', fb); if (!alive()) return;
        taBubble(say, t); b.disabled = false; b.textContent = '再听一次';
      };
      out.querySelector('#tfTa').onclick = async function (e) {
        var b = e.currentTarget; b.disabled = true; b.textContent = cname() + ' 正在摇签……';
        await sleep(1100); if (!alive()) return; var s2 = drawSign();
        taSign.innerHTML = signCard(s2, cname());
        var rank = { '上上签': 5, '上吉': 4, '中吉': 3, '小吉': 2, '平': 1, '末吉': 1 };
        var a = rank[sg.g], c2 = rank[s2.g], note = a === c2 ? '你们抽到了同一档的签，今天的运气很同步。' : Math.abs(a - c2) <= 1 ? '你们的签相差不大，互相照应一下就好。' : '一个更顺、一个更稳——正好互补，今天可以让运气好的那个多带带对方。';
        taSign.insertAdjacentHTML('beforeend', '<p class="tf-cmp">' + esc(note) + '</p>'); buzz(15); b.style.display = 'none';
        try { taSign.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { }
      };
    }

    /* ============ 心动小测试 ============ */
    function quizGame() {
      var idx = 0, ans = [];
      function step() {
        var q = QUIZ[idx];
        view(backBtn() + '<div class="tf-prog"><i style="width:' + (idx / QUIZ.length * 100) + '%"></i><span style="left:calc(' + (idx / QUIZ.length * 100) + '% - 10px)">✈</span></div><div class="tf-qno">第 ' + (idx + 1) + ' / ' + QUIZ.length + ' 题</div><h3 class="tf-q">' + esc(q.q) + '</h3><div class="tf-opts">'
          + q.o.map(function (o, i) { return '<button class="tf-opt" data-i="' + i + '" style="--d:' + i * 70 + 'ms"><i>' + QL[i] + '</i><span>' + esc(o[0]) + '</span></button>'; }).join('') + '</div>'
          + (idx > 0 ? '<button class="tf-undo" id="tfUndo">↶ 上一题</button>' : ''), 'tf-slide');
        bindBack();
        box.querySelectorAll('.tf-opt').forEach(function (b) {
          b.onclick = function () {
            if (box.querySelector('.tf-opt.sel')) return; b.classList.add('sel'); box.querySelectorAll('.tf-opt').forEach(function (x) { if (x !== b) x.classList.add('dim'); }); buzz(10);
            ans[idx] = +b.dataset.i; setTimeout(function () { if (!alive()) return; idx++; if (idx < QUIZ.length) step(); else analyze(); }, 420);
          };
        });
        var u = box.querySelector('#tfUndo'); if (u) u.onclick = function () { idx--; step(); };
      }
      async function analyze() {
        view('<div class="tf-analyze"><div class="tf-orb"><i></i><i></i><i></i></div><p id="tfAn">正在读取你的心动频率……</p></div>');
        var msgs = ['正在读取你的心动频率……', '对照 4 种恋爱天气……', '快好了，别眨眼……']; for (var i = 0; i < msgs.length; i++) { await sleep(650); if (!alive()) return; var el = box.querySelector('#tfAn'); if (el) el.textContent = msgs[i]; }
        await sleep(500); if (!alive()) return;
        var type = tally(ans); S.quiz = { type: type, ans: ans.slice(), ts: Date.now() }; persist(); result(type, ans);
      }
      function result(type, ans) {
        var T = TYPES[type];
        view(backBtn() + '<div class="tf-result" style="--tc:' + T.c + '"><div class="tf-res-ic">' + T.ic + '</div><small>你的恋爱天气是</small><h3>' + T.name + '</h3><b class="tf-res-tag">' + T.tag + '</b><p>' + T.desc + '</p>'
          + '<div class="tf-res-grid"><div><i>相处小贴士</i><span>' + T.tip + '</span></div><div><i>最适合的约会</i><span>' + T.date + '</span></div></div><blockquote>' + T.quote + '</blockquote></div>'
          + '<div class="tf-actions"><button class="ti-btn primary" id="tfCompare">让 ' + esc(cname()) + ' 也测一次，对答案</button><button class="ti-btn" id="tfRetry">重新测</button></div><div id="tfCmpOut"></div>');
        bindBack(); confetti(box.querySelector('.tf-result')); buzz([12, 30, 12]);
        box.querySelector('#tfRetry').onclick = quizGame;
        box.querySelector('#tfCompare').onclick = function (e) { e.currentTarget.disabled = true; compare(type, ans, box.querySelector('#tfCmpOut')); };
      }
      async function taAnswers() {
        var c = ch(), n = QUIZ.length, res = null;
        if (c && typeof window.askAI === 'function') {
          try {
            var qs = QUIZ.map(function (q, i) { return (i + 1) + '. ' + q.q + ' ' + q.o.map(function (o, j) { return QL[j] + '.' + o[0]; }).join(' '); }).join('\n');
            var raw = String(await window.askAI(PERSONA_RULE + '\n现在你在和用户一起做一个恋爱性格小测试。请以角色本人的真实性格，独立作答下面每道题（不要迎合用户，也不必刻意选甜的）。只输出一个JSON数组，长度' + n + '，每项是选项字母A/B/C/D，例如["A","C","B","D","A","B"]。\n' + qs, false, c.id, { temperature: .8 }) || '');
            var m = raw.match(/\[[^\]]*\]/); if (m) { var arr = JSON.parse(m[0].replace(/'/g, '"')); if (Array.isArray(arr) && arr.length >= n) { res = arr.slice(0, n).map(function (x) { var k = QL.indexOf(String(x).trim().toUpperCase().charAt(0)); return k < 0 ? 0 : k; }); } }
          } catch (e) { res = null; }
        }
        if (!res) { var r = seeded(hash((c && (c.name + (c.persona || c.description || ''))) || 'ta')); res = QUIZ.map(function () { return Math.floor(r() * 4); }); }
        return res;
      }
      async function compare(myType, mine, out) {
        out.innerHTML = '<div class="tf-ta" id="tfCmpSay"></div>'; var say = out.querySelector('#tfCmpSay'); taBubble(say, '', true);
        var theirs = await taAnswers(); if (!alive()) return;
        var tt = tally(theirs), TT = TYPES[tt], same = 0;
        out.innerHTML = '<div class="tf-cmp-head"><span>你</span><b>逐题对答案</b><span>' + esc(cname()) + '</span></div><div class="tf-cmp-list" id="tfCmpList"></div><div id="tfCmpFinal"></div>';
        var list = out.querySelector('#tfCmpList');
        for (var i = 0; i < QUIZ.length; i++) {
          var match = mine[i] === theirs[i]; if (match) same++;
          list.insertAdjacentHTML('beforeend', '<div class="tf-cmp-row ' + (match ? 'ok' : '') + '" style="animation-delay:0s"><div class="tf-cmp-q">' + (i + 1) + '. ' + esc(QUIZ[i].q) + '</div><div class="tf-cmp-ab"><span>' + QL[mine[i]] + ' ' + esc(QUIZ[i].o[mine[i]][0]) + '</span><i>' + (match ? '♡' : '·') + '</i><span>' + QL[theirs[i]] + ' ' + esc(QUIZ[i].o[theirs[i]][0]) + '</span></div></div>');
          if (match) buzz(10); try { list.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { }
          await sleep(620); if (!alive()) return;
        }
        var pct = Math.round(same / QUIZ.length * 100), lvl = pct >= 80 ? '心有灵犀' : pct >= 50 ? '默契在线' : pct >= 30 ? '各有风景' : '互补型选手';
        var fin = out.querySelector('#tfCmpFinal');
        fin.innerHTML = '<div class="tf-score"><div class="tf-score-ring" style="--p:' + pct + '"><b>' + pct + '%</b></div><div><h4>' + lvl + '</h4><p>' + esc(cname()) + ' 是 <b style="color:' + TT.c + '">' + TT.ic + ' ' + TT.name + '</b>，你是 <b style="color:' + TYPES[myType].c + '">' + TYPES[myType].ic + ' ' + TYPES[myType].name + '</b>。' + (tt === myType ? '你们是同一种天气。' : '不同的天气，也能一起出门。') + '</p></div></div><div class="tf-ta" id="tfFinSay"></div>';
        confetti(fin); buzz([15, 30, 15]);
        var fs = fin.querySelector('#tfFinSay'); taBubble(fs, '', true);
        var fb = same >= 4 ? '……有这么巧？别得意，只是碰巧。' : '看来我们不太一样。不过，这样也挺有意思。';
        var t = await ask(PERSONA_RULE + '\n你刚和用户一起做完「恋爱天气」小测试，你的类型是「' + TT.name + '」，用户是「' + TYPES[myType].name + '」，' + QUIZ.length + '题里你们有' + same + '题选得一样（默契' + pct + '%）。请以角色本人身份对这个结果发表1-3句真实的反应（可以得意、嘴硬、认真或调侃，视人设而定），不要替用户说话。约40-90字。', fb); if (!alive()) return;
        taBubble(fs, t);
      }
      step();
    }

    /* ============ 心跳同步 ============ */
    function beatGame() {
      var BEATS = 12, IV = 780;
      view(backBtn() + '<h3 class="tf-h">心跳同步</h3><p class="tf-sub">圆环缩到和爱心重合的一瞬，点一下爱心。一共 ' + BEATS + ' 拍，越准同步率越高。</p>'
        + '<div class="tf-hb"><div class="tf-hb-stage" id="hbStage"><div class="tf-hb-ring" id="hbRing"></div><button class="tf-hb-heart" id="hbHeart" aria-label="点击心跳">♥</button><div class="tf-hb-ta" id="hbTa"><span class="tr-av s">' + api.avHtml(ch()) + '</span></div><div class="tf-hb-fb" id="hbFb"></div></div>'
        + '<div class="tf-hb-hud"><span>节拍 <b id="hbN">0</b>/' + BEATS + '</span><span>连击 <b id="hbC">0</b></span><span>同步 <b id="hbP">0</b>%</span></div><button class="tr-cta" id="hbStart">开始</button></div><div id="hbOut"></div>');
      bindBack();
      var heart = box.querySelector('#hbHeart'), ring = box.querySelector('#hbRing'), fb = box.querySelector('#hbFb'), startBtn = box.querySelector('#hbStart'), ta = box.querySelector('#hbTa');
      var running = false, t0 = 0, raf = 0, hits = [], combo = 0, score = 0, judged = 0;
      function pulse() { heart.classList.remove('beat'); void heart.offsetWidth; heart.classList.add('beat'); ta.classList.remove('beat'); void ta.offsetWidth; ta.classList.add('beat'); }
      function pop(txt, cls) { fb.className = 'tf-hb-fb'; void fb.offsetWidth; fb.textContent = txt; fb.className = 'tf-hb-fb show ' + cls; }
      function hud() { box.querySelector('#hbN').textContent = Math.min(judged, BEATS); box.querySelector('#hbC').textContent = combo; box.querySelector('#hbP').textContent = Math.round(score / Math.max(1, judged) * 100); }
      function loop(now) {
        if (!running || !alive()) return;
        var el = now - t0, k = Math.floor(el / IV), ph = (el % IV) / IV;           // 0 → 1 到下一拍
        var left = 1 - ph; ring.style.transform = 'scale(' + (1 + left * 1.7).toFixed(3) + ')'; ring.style.opacity = (0.25 + (1 - left) * .75).toFixed(2);
        if (k !== loop.last) { loop.last = k; if (k >= 1) pulse(); }
        // 超过 0.28 拍没点就算漏拍
        for (var b = 1; b <= BEATS; b++) { if (hits[b] === undefined && el > b * IV + IV * .28) { hits[b] = 'miss'; judged++; combo = 0; pop('漏掉了', 'miss'); hud(); } }
        if (el > (BEATS + 1) * IV) return end();
        raf = requestAnimationFrame(loop);
      }
      function tap() {
        if (!running) return; var el = performance.now() - t0, b = Math.round(el / IV); if (b < 1 || b > BEATS || hits[b] !== undefined) { return; }
        var d = Math.abs(el - b * IV); buzz(8);
        if (d < 85) { hits[b] = 'perfect'; score += 1; combo++; pop('完美', 'perfect'); }
        else if (d < 190) { hits[b] = 'good'; score += .6; combo++; pop('不错', 'good'); }
        else { hits[b] = 'miss'; combo = 0; pop(el < b * IV ? '太早了' : '慢了', 'miss'); }
        judged++; hud(); heart.classList.add('hit'); setTimeout(function () { heart.classList.remove('hit'); }, 120);
      }
      heart.onpointerdown = function (e) { e.preventDefault(); tap(); };
      startBtn.onclick = async function () {
        startBtn.disabled = true; for (var n = 3; n >= 1; n--) { pop(String(n), 'cd'); await sleep(620); if (!alive()) return; }
        pop('开始', 'cd'); hits = []; combo = 0; score = 0; judged = 0; running = true; loop.last = 0; t0 = performance.now() + 0; hud(); raf = requestAnimationFrame(loop); startBtn.style.display = 'none';
      };
      disposers.push(function () { running = false; cancelAnimationFrame(raf); });
      async function end() {
        running = false; cancelAnimationFrame(raf); ring.style.opacity = 0;
        var perfect = hits.filter(function (x) { return x === 'perfect'; }).length, pct = Math.round(score / BEATS * 100);
        if (pct > (S.best || 0)) { S.best = pct; persist(); }
        var tier = pct >= 85 ? '心跳重合' : pct >= 60 ? '同一个频道' : pct >= 35 ? '差半拍' : '还在对频';
        var out = box.querySelector('#hbOut');
        out.innerHTML = '<div class="tf-score"><div class="tf-score-ring" style="--p:' + pct + '"><b>' + pct + '%</b></div><div><h4>' + tier + '</h4><p>完美 ' + perfect + ' 拍 · 最高同步率 ' + S.best + '%</p></div></div><div class="tf-actions"><button class="ti-btn primary" id="hbSay">听听 ' + esc(cname()) + ' 怎么说</button><button class="ti-btn" id="hbAgain">再来一次</button></div><div class="tf-ta" id="hbTaSay"></div>';
        startBtn.style.display = 'none'; confetti(out); buzz([15, 30, 15]); try { out.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { }
        out.querySelector('#hbAgain').onclick = beatGame;
        out.querySelector('#hbSay').onclick = async function (e) {
          var b = e.currentTarget; b.disabled = true; var say = out.querySelector('#hbTaSay'); taBubble(say, '', true);
          var fb2 = pct >= 60 ? '……心跳声被你听见了吧。别笑。' : '再来一次，这回我会跟上你的。';
          var t = await ask(PERSONA_RULE + '\n你和用户刚玩完「心跳同步」小游戏，用户跟上你们的心跳节奏的同步率是' + pct + '%（完美' + perfect + '拍/共' + BEATS + '拍）。请以角色本人身份给出1-2句反应，符合人设，不要过度肉麻，不要替用户说话。约30-80字。', fb2); if (!alive()) return;
          taBubble(say, t); b.disabled = false; b.textContent = '再听一次';
        };
      }
    }

    /* ============ 小彩带 ============ */
    function confetti(host) {
      if (!host) return; var w = document.createElement('div'); w.className = 'tf-confetti'; var cols = ['#d98aa8', '#e79aab', '#f3d49a', '#9fd0b0', '#8fb0d8'];
      for (var i = 0; i < 36; i++) { var p = document.createElement('i'); p.style.cssText = 'left:' + Math.random() * 100 + '%;background:' + cols[i % 5] + ';animation-delay:' + (Math.random() * .5).toFixed(2) + 's;animation-duration:' + (1.5 + Math.random() * 1.2).toFixed(2) + 's;--r:' + Math.round(Math.random() * 600 - 300) + 'deg'; w.appendChild(p); }
      host.style.position = host.style.position || 'relative'; host.appendChild(w); setTimeout(function () { w.remove(); }, 3200);
    }

    hub();
  }
  window.TarotFun = { mount: mount };
})();
