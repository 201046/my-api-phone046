/* 恋爱飞行器 v2：8 个任务，每个都是不同的互动玩法（戳气球 / 翻牌 / 飞行选目的地 / 心情天气盘 / 按住盖章 / 二选一默契 / 优点气泡 / 故事接龙）
   另外给棋盘「特殊格」提供即时小互动。依赖 flight.js 暴露的 window.__flightApi。 */
(function () {
  'use strict';
  var api = null, gen = 0;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function buzz(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function seeded(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shuffle(a, r) { a = a.slice(); r = r || Math.random; for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function A() { return api || (api = window.__flightApi); }

  /* ================= 等级 / 任务数据 ================= */
  var LEVELS = [[0, '初次起飞'], [30, '云端漫步'], [80, '并肩航行'], [150, '默契满格'], [260, '星际同行']];
  function levelOf(p) { var i = 0; LEVELS.forEach(function (l, k) { if (p >= l[0]) i = k; }); var cur = LEVELS[i], nxt = LEVELS[i + 1]; return { i: i, name: cur[1], cur: cur[0], next: nxt ? nxt[0] : null, pct: nxt ? Math.round((p - cur[0]) / (nxt[0] - cur[0]) * 100) : 100 }; }

  var TASKS = [
    { id: 'warm', cat: '温柔时刻', ic: '🎈', title: '今天的一个小小感谢', play: '写进气球 · 戳气球', desc: '把想感谢的话放进气球放飞，再戳破 TA 送回来的气球。', c: '#e79aab' },
    { id: 'memory', cat: '共同回忆', ic: '🃏', title: '把回忆拼起来', play: '翻回忆牌', desc: '翻开回忆牌，抽到什么就聊什么，TA 也会抽一张。', c: '#8f76b8' },
    { id: 'choice', cat: '默契挑战', ic: '🛫', title: '如果现在可以瞬移', play: '选目的地 · 起飞', desc: '各自选一个想一起去的地方，看看你们会不会飞到同一站。', c: '#6fa3d8' },
    { id: 'care', cat: '日常关心', ic: '⛅', title: '今天的心情天气', play: '拖动天气盘', desc: '拖动天气盘调出此刻的心情，再选 TA 怎么陪你。', c: '#7fb3a8' },
    { id: 'promise', cat: '小小约定', ic: '🔏', title: '一个能做到的小约定', play: '按住盖印章', desc: '挑一个轻松的小约定，按住不放，一起盖章生效。', c: '#d9a441' },
    { id: 'silly', cat: '轻松玩闹', ic: '⚖️', title: '二选一默契题', play: '5 轮猜心思', desc: '你选一个，再猜 TA 会选哪个，揭晓看默契值。', c: '#c77fb3' },
    { id: 'compliment', cat: '夸夸任务', ic: '✨', title: '说出一个具体优点', play: '优点气泡 · 夸夸卡', desc: '戳出优点气泡，写一个具体的小例子，TA 也会回你一张夸夸卡。', c: '#e08a6a' },
    { id: 'future', cat: '未来想象', ic: '🌅', title: '我们的一天', play: '4 幕故事接龙', desc: '清晨、白天、傍晚、睡前，你来选，TA 来接，拼成你们的一天。', c: '#8c9bb5' }
  ];
  function taskById(id) { for (var i = 0; i < TASKS.length; i++) if (TASKS[i].id === id) return TASKS[i]; return null; }

  var WX = [['☀️', '晴朗', '#ffe7a0', '#fff6dc'], ['⛅', '多云', '#d9e4f5', '#f6f1e8'], ['☁️', '阴天', '#c9ced9', '#ebe8ec'], ['🌧', '下雨', '#b2c4de', '#dde5f0'], ['⛈', '雷阵雨', '#8793b3', '#c3c8d9'], ['🌈', '彩虹', '#ffd3e4', '#e0efff']];
  var DEST = [['🏖', '海边', '听海浪、踩沙子', 'linear-gradient(160deg,#bfe3f5,#f6e7c7)'], ['🏔', '雪山小屋', '壁炉、热可可', 'linear-gradient(160deg,#dfe8f7,#f6f1f8)'], ['🏮', '老街夜市', '烟火气和小吃', 'linear-gradient(160deg,#ffd9b8,#f5c3c9)'], ['🌲', '森林木屋', '雨声和松香', 'linear-gradient(160deg,#c8e6cf,#eaf3d9)'], ['📚', '深夜书店', '安静地各看各的', 'linear-gradient(160deg,#e4d6c4,#f4ebdc)'], ['⛺', '星空露营', '躺着数星星', 'linear-gradient(160deg,#b9b4e6,#e9d8f2)']];
  var FIRST = [['📷', '先拍张合照'], ['🍡', '先去找好吃的'], ['🌿', '先安静待一会儿'], ['🎁', '先给你一个惊喜']];
  var TRAITS = [['🌷', '温柔'], ['🛡', '可靠'], ['😆', '有趣'], ['🧠', '聪明'], ['🔍', '细心'], ['🔥', '勇敢'], ['🍵', '治愈'], ['🎯', '认真']];
  var BINARY = [['周末更想：', '宅在家', '出去走走'], ['约会更想：', '看电影', '逛市集'], ['吃东西更想：', '甜的', '咸的'], ['聊天更想：', '语音', '打字'], ['旅行更想：', '提前做攻略', '说走就走'], ['早晨更想：', '赖床', '早起散步'], ['生气时更想：', '先冷静', '马上说开'], ['礼物更想：', '惊喜', '提前商量'], ['夜晚更想：', '热闹聚会', '两个人安静待着'], ['季节更想：', '夏天', '冬天']];
  var MEMORY_Q = ['第一次聊天时，你对我的印象', '最近一次笑到停不下来的事', '一句让你一直记着的话', '一个当时没说出口的想法', '最想重来一次的一天', '一个你还没告诉过我的小秘密'];
  var PROMISES = [['☕', '每周留一次安静的聊天时间'], ['🌙', '睡前互道一句晚安'], ['🚶', '一起去散一次步'], ['🍜', '有空一起吃一顿想吃的'], ['💬', '有不开心就直接说，不猜来猜去']];
  var SCENES = [['🌅', '清晨', '醒来后，第一件事是……', ['看到对方发来的早安', '一起赖在被窝里再睡五分钟', '一起煮个简单的早饭']], ['☀️', '白天', '中午阳光很好，你们……', ['去公园野餐', '窝在家里各做各的事但在一起', '随便走进一家没去过的小店']], ['🌇', '傍晚', '天边慢慢变色，你们……', ['并肩走在回家的路上', '在阳台看夕阳', '一起去买晚饭的菜']], ['🌙', '睡前', '夜里安静下来，你们……', ['聊聊今天发生的小事', '什么都不说，只是陪着', '一起看一部旧电影']]];

  /* ================= 工具：页面骨架 ================= */
  function root() { return A().root(); }
  function newCtx(host, opt) {
    var c = { gen: gen, host: host, stage: host.querySelector('.flv-stage'), ta: host.querySelector('.flv-ta'), prog: host.querySelector('.flv-prog') };
    c.alive = function () { return c.gen === gen && c.host.isConnected; };
    c.opt = opt || {};
    return c;
  }
  function show(ctx, html, cls) { if (!ctx.alive()) return; ctx.stage.className = 'flv-stage flv-in ' + (cls || ''); ctx.stage.innerHTML = html; ctx.stage.scrollTop = 0; }
  function setProg(ctx, i, n) { if (!ctx.prog) return; ctx.prog.innerHTML = Array.from({ length: n }, function (_, k) { return '<i class="' + (k < i ? 'done' : k === i ? 'on' : '') + '"></i>'; }).join(''); }
  function bubble(ctx, text, typing) { if (!ctx.alive()) return; ctx.ta.hidden = false; ctx.ta.innerHTML = '<span class="fl-av">' + A().avatarHtml() + '</span><p>' + (typing ? '<i></i><i></i><i></i>' : esc(text)) + '</p>'; ctx.ta.classList.toggle('typing', !!typing); }
  async function taSay(ctx, prompt, fallback, keep) {
    bubble(ctx, '', true); var line = ''; try { line = await A().personaLine(prompt); } catch (e) { }
    line = line || fallback; if (ctx.alive()) bubble(ctx, line); return line;
  }
  function hideTa(ctx) { if (ctx.alive()) { ctx.ta.hidden = true; ctx.ta.innerHTML = ''; } }
  function next(ctx, label) { return new Promise(function (res) { var b = ctx.stage.querySelector('.flv-next'); if (!b) { var d = document.createElement('button'); d.className = 'fl-primary flv-next'; d.textContent = label || '继续'; ctx.stage.appendChild(d); b = d; } b.hidden = false; b.onclick = function () { b.disabled = true; res(); }; }); }
  function confetti(host) {
    if (!host) return; var w = document.createElement('div'); w.className = 'fl-confetti'; var cols = ['#8fb0d8', '#e79aab', '#f3d28a', '#9fd0b0', '#c3b3e6'];
    for (var i = 0; i < 40; i++) { var p = document.createElement('i'); p.style.cssText = 'left:' + Math.random() * 100 + '%;background:' + cols[i % 5] + ';animation-delay:' + (Math.random() * .6).toFixed(2) + 's;animation-duration:' + (1.6 + Math.random() * 1.2).toFixed(2) + 's;--r:' + Math.round(Math.random() * 720 - 360) + 'deg'; w.appendChild(p); }
    host.style.position = host.style.position || 'relative'; host.appendChild(w); setTimeout(function () { w.remove(); }, 3400);
  }
  var CTX_PREFIX = '你正在和 user 玩恋爱飞行器的互动小任务。人设优先：严格遵循角色卡、世界书、关系与说话习惯，不要强行撒娇、告白或过度亲密，主动程度符合角色本人；不要替 user 说话或做决定；回复1-3句，具体、有画面感。';

  /* ================= 通用步骤组件 ================= */
  function stepPick(ctx, o) {
    return new Promise(function (res) {
      var sel = []; var max = o.multi ? (o.max || 3) : 1;
      show(ctx, '<h3 class="flv-t">' + esc(o.title) + '</h3>' + (o.sub ? '<p class="flv-s">' + esc(o.sub) + '</p>' : '')
        + '<div class="flv-opts ' + (o.cols === 2 ? 'c2' : '') + '">' + o.opts.map(function (x, i) { return '<button class="flv-opt" data-i="' + i + '" style="--d:' + i * 55 + 'ms"><span class="ic">' + (x[0] || '') + '</span><b>' + esc(x[1]) + '</b>' + (x[2] ? '<small>' + esc(x[2]) + '</small>' : '') + '</button>'; }).join('') + '</div>'
        + (o.multi ? '<p class="flv-cnt" id="flvCnt">已选 0/' + max + '</p>' : '') + '<button class="fl-primary flv-ok" disabled>' + (o.ok || '就这个') + '</button>');
      var btns = [].slice.call(ctx.stage.querySelectorAll('.flv-opt')), ok = ctx.stage.querySelector('.flv-ok'), cnt = ctx.stage.querySelector('#flvCnt');
      btns.forEach(function (b) {
        b.onclick = function () {
          var i = +b.dataset.i; buzz(8); var k = sel.indexOf(i);
          if (k >= 0) sel.splice(k, 1); else { if (sel.length >= max) { if (max === 1) sel = []; else return; } sel.push(i); }
          btns.forEach(function (x) { x.classList.toggle('on', sel.indexOf(+x.dataset.i) >= 0); }); ok.disabled = !sel.length; if (cnt) cnt.textContent = '已选 ' + sel.length + '/' + max;
        };
      });
      ok.onclick = function () { ok.disabled = true; res(sel.slice()); };
    });
  }
  function stepText(ctx, o) {
    return new Promise(function (res) {
      show(ctx, '<h3 class="flv-t">' + esc(o.title) + '</h3>' + (o.sub ? '<p class="flv-s">' + esc(o.sub) + '</p>' : '')
        + (o.chips ? '<div class="flv-chips">' + o.chips.map(function (c, i) { return '<button data-c="' + i + '">' + esc(c) + '</button>'; }).join('') + '</div>' : '')
        + '<textarea id="flvTx" rows="3" maxlength="300" placeholder="' + esc(o.ph || '写下你的想法…') + '"></textarea><button class="fl-primary flv-ok" disabled>' + (o.ok || '写好了') + '</button>' + (o.skip ? '<button class="fl-text-btn flv-skip">跳过这一步</button>' : ''));
      var tx = ctx.stage.querySelector('#flvTx'), ok = ctx.stage.querySelector('.flv-ok');
      tx.oninput = function () { ok.disabled = !tx.value.trim(); };
      ctx.stage.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { var t = o.chips[+b.dataset.c]; tx.value = tx.value ? tx.value + (/[，。！？,.!?]$/.test(tx.value) ? '' : '，') + t : t; tx.oninput(); tx.focus(); }; });
      ok.onclick = function () { ok.disabled = true; res(tx.value.trim()); };
      var sk = ctx.stage.querySelector('.flv-skip'); if (sk) sk.onclick = function () { res(''); };
    });
  }
  function stepSeal(ctx, o) {
    return new Promise(function (res) {
      show(ctx, '<h3 class="flv-t">' + esc(o.title) + '</h3><p class="flv-s">' + esc(o.sub || '按住不放，直到印章落下') + '</p><div class="flv-seal"><div class="flv-ring" id="flvRing"><button class="flv-sbtn" id="flvSb"><span>' + esc(o.btn || '按住') + '</span></button></div><div class="flv-doc">' + (o.doc ? esc(o.doc) : '') + '</div></div>');
      var ring = ctx.stage.querySelector('#flvRing'), b = ctx.stage.querySelector('#flvSb'), t0 = 0, raf = 0, done = false;
      function loop(now) { if (done || !ctx.alive()) return; var p = Math.min(1, (now - t0) / (o.ms || 1100)); ring.style.setProperty('--p', (p * 100).toFixed(1)); if (Math.random() < .2) buzz(6); if (p >= 1) { done = true; stamp(); } else raf = requestAnimationFrame(loop); }
      async function stamp() { buzz([20, 40, 24]); b.classList.add('stamped'); b.innerHTML = '<span>✓</span>'; ctx.stage.querySelector('.flv-seal').classList.add('done'); await sleep(900); res(true); }
      b.onpointerdown = function (e) { if (done) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) { } t0 = performance.now(); b.classList.add('hold'); raf = requestAnimationFrame(loop); };
      b.onpointerup = b.onpointercancel = function () { if (done) return; cancelAnimationFrame(raf); b.classList.remove('hold'); ring.style.setProperty('--p', 0); };
      b.oncontextmenu = function (e) { e.preventDefault(); };
    });
  }
  function stepWeather(ctx, o) {
    return new Promise(function (res) {
      show(ctx, '<h3 class="flv-t">' + esc(o.title) + '</h3><p class="flv-s">' + esc(o.sub || '') + '</p><div class="flv-sky" id="flvSky"><div class="flv-sun" id="flvWx">☀️</div><div class="flv-wxname" id="flvWn">晴朗</div></div>'
        + '<input type="range" class="flv-range" id="flvRg" min="0" max="5" step="1" value="0"><div class="flv-wxrow">' + WX.map(function (w, i) { return '<button data-w="' + i + '">' + w[0] + '</button>'; }).join('') + '</div>'
        + (o.whys ? '<div class="flv-chips" id="flvWhy">' + o.whys.map(function (c) { return '<button>' + esc(c) + '</button>'; }).join('') + '</div>' : '') + '<button class="fl-primary flv-ok">就是这个天气</button>');
      var sky = ctx.stage.querySelector('#flvSky'), em = ctx.stage.querySelector('#flvWx'), nm = ctx.stage.querySelector('#flvWn'), rg = ctx.stage.querySelector('#flvRg'), why = '';
      function set(i) { var w = WX[i]; sky.style.background = 'linear-gradient(170deg,' + w[2] + ',' + w[3] + ')'; em.textContent = w[0]; nm.textContent = w[1]; em.classList.remove('bump'); void em.offsetWidth; em.classList.add('bump'); sky.dataset.w = i; rg.value = i; ctx.stage.querySelectorAll('[data-w]').forEach(function (b) { b.classList.toggle('on', +b.dataset.w === i); }); buzz(6); }
      rg.oninput = function () { set(+rg.value); }; ctx.stage.querySelectorAll('[data-w]').forEach(function (b) { b.onclick = function () { set(+b.dataset.w); }; });
      var whyBox = ctx.stage.querySelector('#flvWhy'); if (whyBox) whyBox.querySelectorAll('button').forEach(function (b) { b.onclick = function () { why = b.textContent; whyBox.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
      set(0); ctx.stage.querySelector('.flv-ok').onclick = function () { res({ i: +rg.value, name: WX[+rg.value][1], why: why }); };
    });
  }
  function weatherChip(i) { var w = WX[i]; return '<span class="flv-wxchip" style="background:linear-gradient(170deg,' + w[2] + ',' + w[3] + ')">' + w[0] + ' ' + w[1] + '</span>'; }

  /* 从 AI 取一组选项下标；失败时用角色名做种子的稳定随机 */
  async function taPicks(desc, n, labels, tag) {
    var raw = ''; try { raw = await A().personaLine(CTX_PREFIX + '\n' + desc + '\n只输出一个JSON数组，长度' + n + '，每项为选项字母（如["A","B"]）或数字序号（从0开始）。'); } catch (e) { }
    try { var m = raw.match(/\[[^\]]*\]/); if (m) { var arr = JSON.parse(m[0].replace(/'/g, '"')); if (Array.isArray(arr) && arr.length >= n) { return arr.slice(0, n).map(function (x) { var k = typeof x === 'number' ? x : 'ABCDEF'.indexOf(String(x).trim().toUpperCase().charAt(0)); return k < 0 || k >= labels ? 0 : k; }); } } } catch (e) { }
    var r = seeded(hash(A().charName() + (tag || '') + new Date().toDateString())); return Array.from({ length: n }, function () { return Math.floor(r() * labels); });
  }

  /* ================= 8 个任务 ================= */
  var RUN = {};

  RUN.warm = async function (ctx) {
    var N = 3, name = A().charName();
    setProg(ctx, 0, N);
    var kind = (await stepPick(ctx, { title: '今天想感谢 TA 哪一类事？', sub: '选一个方向，等下写进气球里', cols: 2, opts: [['☁️', '陪伴', '有 TA 在就安心'], ['💬', '一句话', '某句让你记住的话'], ['🍃', '小细节', '不起眼的体贴'], ['🎁', '一件具体的事', '帮了你的忙']] }))[0];
    var chips = [['谢谢你一直都在', '谢谢你陪我聊到很晚', '谢谢你没有嫌我烦'], ['谢谢你那天说的那句话', '你说的话我一直记着', '谢谢你认真听我说完'], ['谢谢你记得我的小习惯', '谢谢你注意到我没说的事', '谢谢你的小小体贴'], ['谢谢你帮了我', '谢谢你为我花的心思', '谢谢你那天的出手相助']][kind];
    setProg(ctx, 1, N);
    var words = await stepText(ctx, { title: '写一句感谢，放进气球', sub: '不用煽情，具体一点就好', chips: chips, ph: '例如：谢谢你今天……', ok: '放飞气球 🎈' });
    // 放飞
    show(ctx, '<div class="flv-fly"><div class="flv-balloon big"><span>' + esc(words.slice(0, 18)) + (words.length > 18 ? '…' : '') + '</span></div></div><p class="flv-s c">气球带着你的话飞向 ' + esc(name) + '……</p>');
    buzz(15); var replyP = A().personaLine(CTX_PREFIX + '\n任务「今天的小小感谢」：user 想感谢你，写下的话是：“' + words + '”。请以角色本人的方式回应这份感谢，具体回应其内容，不要重复原话，不要过度煽情。').catch(function () { return ''; });
    var noteP = A().personaLine(CTX_PREFIX + '\n任务「今天的小小感谢」：现在轮到你，也写一句想感谢 user 的小事（要具体、符合你的性格和你们的关系，不要编造重大既定事实）。只输出这一句感谢。').catch(function () { return ''; });
    await sleep(1900); if (!ctx.alive()) return;
    setProg(ctx, 2, N);
    var pops = ['TA 的回信', 'TA 的小感谢', '一个小彩蛋'];
    show(ctx, '<h3 class="flv-t">' + esc(name) + ' 放飞了三个气球</h3><p class="flv-s">戳破它们，看看里面写了什么</p><div class="flv-balloons">' + [0, 1, 2].map(function (i) { return '<button class="flv-balloon" data-b="' + i + '" style="--h:' + [330, 20, 170][i] + ';--d:' + i * .5 + 's"><i></i></button>'; }).join('') + '</div><div class="flv-pops" id="flvPops"></div>');
    var reply = '', opened = 0, resolveAll; var all = new Promise(function (r) { resolveAll = r; });
    ctx.stage.querySelectorAll('.flv-balloon').forEach(function (b) {
      b.onclick = async function () {
        if (b.classList.contains('pop')) return; var i = +b.dataset.b; b.classList.add('pop'); buzz([12, 20, 12]); var box = ctx.stage.querySelector('#flvPops'); var card = document.createElement('div'); card.className = 'flv-popcard'; card.innerHTML = '<b>' + pops[i] + '</b><p>…</p>'; box.appendChild(card);
        var txt = i === 0 ? ((await replyP) || '收到了。你这样说，我会记得的。') : i === 1 ? ((await noteP) || '谢谢你今天愿意把这些告诉我。') : '今日份小彩蛋：给自己一个拥抱吧 🤍';
        if (i === 0) reply = txt; card.querySelector('p').textContent = txt; card.classList.add('in'); opened++; if (opened === 3) resolveAll();
      };
    });
    await all; await sleep(400); if (!ctx.alive()) return;
    return { summary: '感谢：' + words, reply: reply, bonus: 2 };
  };

  RUN.memory = async function (ctx) {
    var name = A().charName(), N = 3; setProg(ctx, 0, N);
    var qs = shuffle(MEMORY_Q);
    var idx = await new Promise(function (res) {
      show(ctx, '<h3 class="flv-t">翻开一张回忆牌</h3><p class="flv-s">最多翻 3 张，再点一下翻开的牌就选它来聊</p><div class="flv-fcs">' + qs.map(function (q, i) { return '<button class="flv-fc" data-i="' + i + '" style="--d:' + i * 60 + 'ms"><span class="in"><span class="f b">✦</span><span class="f fr">' + esc(q) + '</span></span></button>'; }).join('') + '</div><p class="flv-cnt" id="flvFl">已翻开 0/3</p>');
      var flipped = 0, cs = [].slice.call(ctx.stage.querySelectorAll('.flv-fc'));
      cs.forEach(function (c) { c.onclick = function () { if (c.classList.contains('flip')) { if (c.classList.contains('chosen')) return; c.classList.add('chosen'); buzz(14); setTimeout(function () { res(+c.dataset.i); }, 500); return; } if (flipped >= 3) return; flipped++; c.classList.add('flip'); buzz(10); ctx.stage.querySelector('#flvFl').textContent = '已翻开 ' + flipped + '/3' + (flipped >= 1 ? ' · 再点翻开的牌来选择' : ''); }; });
    });
    var q = qs[idx]; setProg(ctx, 1, N);
    var ans = await stepText(ctx, { title: q, sub: '随便写几句就好，也可以只写一个画面', chips: ['我记得那天……', '当时我其实想说……', '现在想起来还是会笑'], ph: '写下你的回忆…', ok: '写好了' });
    setProg(ctx, 2, N);
    show(ctx, '<h3 class="flv-t">' + esc(name) + ' 也抽了一张</h3><div class="flv-fcs one"><button class="flv-fc flip"><span class="in"><span class="f b">✦</span><span class="f fr" id="flvTaQ">…</span></span></button></div>');
    var tq = shuffle(MEMORY_Q.filter(function (x) { return x !== q; }))[0];
    var line = await taSay(ctx, CTX_PREFIX + '\n任务「回忆翻牌」：user 抽到的题是“' + q + '”，回答：“' + ans + '”。请先具体回应 user 的回忆（别复述），然后你自己也抽到题“' + tq + '”，用角色本人的口吻回答它（可以含蓄，不要编造重大既定事实）。总共3-4句。', '听你这么说，我也想起一些事。……那一天，我大概也有话没来得及说。');
    var el = ctx.stage.querySelector('#flvTaQ'); if (el) el.textContent = tq;
    await next(ctx, '收下这段回忆'); if (!ctx.alive()) return;
    return { summary: '回忆「' + q + '」：' + ans, reply: line, bonus: 3 };
  };

  RUN.choice = async function (ctx) {
    var name = A().charName(), N = 3; setProg(ctx, 0, N);
    var di = await new Promise(function (res) {
      show(ctx, '<h3 class="flv-t">现在能瞬移，你想去哪？</h3><p class="flv-s">左右滑动看看，点中再起飞</p><div class="flv-dests">' + DEST.map(function (d, i) { return '<button class="flv-dest" data-i="' + i + '" style="background:' + d[3] + '"><em>' + d[0] + '</em><b>' + d[1] + '</b><small>' + d[2] + '</small></button>'; }).join('') + '</div><button class="fl-primary flv-ok" disabled>起飞 ✈</button>');
      var sel = -1, ok = ctx.stage.querySelector('.flv-ok');
      ctx.stage.querySelectorAll('.flv-dest').forEach(function (b) { b.onclick = function () { sel = +b.dataset.i; buzz(8); ctx.stage.querySelectorAll('.flv-dest').forEach(function (x) { x.classList.toggle('on', x === b); }); ok.disabled = false; }; });
      ok.onclick = function () { res(sel); };
    });
    var taP = taPicks('任务「瞬移」：你和 user 各选一个现在最想一起去的地方，选项：' + DEST.map(function (d, i) { return 'ABCDEF'[i] + '.' + d[1]; }).join(' ') + '。请按你自己的性格独立选择，不要迎合 user。只选1个。', 1, DEST.length, 'dest');
    setProg(ctx, 1, N);
    show(ctx, '<div class="flv-flight"><div class="flv-cloudline"></div><div class="flv-jet">✈</div></div><p class="flv-s c">正在飞往「' + esc(DEST[di][1]) + '」……</p>'); buzz([10, 30, 10, 30, 10]);
    await sleep(2100); if (!ctx.alive()) return;
    var d = DEST[di];
    var first = (await stepPick(ctx, { title: '到了——' + d[0] + ' ' + d[1], sub: '落地后你想先做什么？', cols: 2, opts: FIRST.map(function (f) { return [f[0], f[1]]; }) }))[0];
    setProg(ctx, 2, N);
    var tdi = (await taP)[0], td = DEST[tdi], same = tdi === di;
    show(ctx, '<h3 class="flv-t">揭晓：' + esc(name) + ' 想去的地方</h3><div class="flv-vs"><div class="flv-vc" style="background:' + d[3] + '"><em>' + d[0] + '</em><small>你</small><b>' + d[1] + '</b></div><i>' + (same ? '♡' : '·') + '</i><div class="flv-vc flipin" style="background:' + td[3] + '"><em>' + td[0] + '</em><small>' + esc(name) + '</small><b>' + td[1] + '</b></div></div><p class="flv-s c">' + (same ? '同一站！你们真的飞到一起了 ✦' : '不同的目的地，也可以先去你的、再去 TA 的。') + '</p>');
    if (same) { confetti(ctx.stage); buzz([15, 30, 15]); }
    var line = await taSay(ctx, CTX_PREFIX + '\n任务「瞬移」：user 想去「' + d[1] + '」，到了之后想' + FIRST[first][1] + '；你选的是「' + td[1] + '」' + (same ? '（和 user 一样）' : '') + '。请以角色本人身份说说你选这里的理由，并回应 user 的选择，可以自然地提出一个小邀请。2-4句。', same ? '……居然选了同一个地方。看来不是只有我这么想。' : '我选的是' + td[1] + '。下次，我们把两个地方都去一遍。');
    await next(ctx, '收好这张登机牌'); if (!ctx.alive()) return;
    return { summary: '瞬移：我想去「' + d[1] + '」，落地先' + FIRST[first][1] + '；' + name + ' 选「' + td[1] + '」' + (same ? '（同一站）' : ''), reply: line, bonus: same ? 6 : 2, memo: same ? '我们在「瞬移」任务里选了同一个目的地：' + d[1] : '' };
  };

  RUN.care = async function (ctx) {
    var name = A().charName(), N = 3; setProg(ctx, 0, N);
    var w = await stepWeather(ctx, { title: '拖动天气盘，调出此刻的心情', sub: '没有对错，选最像你现在的那一个', whys: ['有点累', '很开心', '有心事', '没什么特别'] });
    setProg(ctx, 1, N);
    var how = (await stepPick(ctx, { title: '希望 ' + name + ' 怎么陪你？', sub: '选一个此刻最舒服的方式', opts: [['🫶', '安静陪着我', '不用多说话'], ['💬', '陪我聊聊', '随便聊什么都行'], ['🚶', '带我出去走走', '换个心情'], ['🍵', '照顾一下我', '提醒我吃饭、喝水']] }))[0];
    var hows = ['安静陪着我', '陪我聊聊', '带我出去走走', '照顾一下我'];
    setProg(ctx, 2, N);
    var tw = (await taPicks('任务「心情天气」：用天气形容你现在的心情，选项：' + WX.map(function (x, i) { return 'ABCDEF'[i] + '.' + x[1]; }).join(' ') + '。按你自己的状态和性格选。', 1, WX.length, 'wx'))[0];
    show(ctx, '<h3 class="flv-t">你的天气 × ' + esc(name) + ' 的天气</h3><div class="flv-wxpair">' + weatherChip(w.i) + '<i>+</i>' + weatherChip(tw) + '</div><p class="flv-s c">你想要：' + hows[how] + (w.why ? '（' + esc(w.why) + '）' : '') + '</p>');
    var line = await taSay(ctx, CTX_PREFIX + '\n任务「心情天气」：user 此刻的心情天气是「' + w.name + '」' + (w.why ? '（' + w.why + '）' : '') + '，希望你「' + hows[how] + '」；你自己此刻的天气是「' + WX[tw][1] + '」。请以角色本人身份，先接住 user 的心情，再用你自己的方式兑现 TA 想要的陪伴方式（用具体的动作或话语），可简单提一下你自己的天气。2-4句，别说教。', '收到。今天就按你说的来，我在这里。');
    await next(ctx, '收到 ' + name + ' 的陪伴'); if (!ctx.alive()) return;
    return { summary: '心情天气：' + w.name + (w.why ? '（' + w.why + '）' : '') + '；希望 TA：' + hows[how], reply: line, bonus: 3 };
  };

  RUN.promise = async function (ctx) {
    var name = A().charName(), N = 3; setProg(ctx, 0, N);
    var sel = (await stepPick(ctx, { title: '挑一个轻松的小约定', sub: '要能做到、不勉强的那种', opts: PROMISES.map(function (p) { return [p[0], p[1]]; }).concat([['✏️', '我想自己写一个']]) }))[0];
    var text = sel < PROMISES.length ? PROMISES[sel][1] : await stepText(ctx, { title: '写下你们的小约定', sub: '轻松、具体、不强迫任何人', ph: '例如：每周日一起…', ok: '就这个约定' });
    if (!text) text = '一个只属于我们的小约定';
    setProg(ctx, 1, N);
    await stepSeal(ctx, { title: '约定：' + text, sub: '按住印章，直到它落下', btn: '按住', doc: '甲方 · 你　乙方 · ' + name });
    setProg(ctx, 2, N);
    show(ctx, '<div class="flv-cert"><div class="flv-cert-t">小 小 约 定</div><p class="flv-cert-b">' + esc(text) + '</p><div class="flv-cert-s"><span class="mine">你<br><b>✓</b></span><span class="ta" id="flvTaSeal">' + esc(name) + '<br><b>…</b></span></div></div>');
    var lineP = A().personaLine(CTX_PREFIX + '\n任务「小小约定」：user 提议了约定“' + text + '”，已经盖了章。请以角色本人身份回应：你愿不愿意、怎么看（可以有条件、害羞、嘴硬或爽快，视人设而定，不要强行深情），并说明你会怎样做到。2-3句。').catch(function () { return ''; });
    bubble(ctx, '', true); await sleep(1200); var seal = ctx.stage.querySelector('#flvTaSeal b'); if (seal) { seal.textContent = '✓'; seal.parentNode.classList.add('stamped'); buzz([14, 30, 14]); confetti(ctx.stage); }
    var line = (await lineP) || '好，我记住了。到时候别忘了就行。'; if (ctx.alive()) bubble(ctx, line);
    await next(ctx, '收进约定册'); if (!ctx.alive()) return;
    A().saveLongMemory('我们在恋爱飞行器里一起盖章，定下约定：' + text, '约定', 'love-task', 3);
    return { summary: '约定：' + text, reply: line, bonus: 4 };
  };

  RUN.silly = async function (ctx) {
    var name = A().charName(), R = 5; var qs = shuffle(BINARY).slice(0, R);
    var taP = taPicks('任务「二选一默契」：你要独立回答下面' + R + '道二选一（按你自己的性格选，不要迎合 user）：' + qs.map(function (q, i) { return (i + 1) + '.' + q[0] + 'A.' + q[1] + ' B.' + q[2]; }).join('；'), R, 2, 'bin');
    var mine = [], guess = [], score = 0, ta = null;
    for (var i = 0; i < R; i++) {
      setProg(ctx, i, R); var q = qs[i];
      var m = (await stepPick(ctx, { title: '第 ' + (i + 1) + ' 题 · 你自己选', sub: q[0], cols: 2, opts: [['A', q[1]], ['B', q[2]]], ok: '我选好了' }))[0]; mine.push(m);
      var g = (await stepPick(ctx, { title: '猜猜 ' + name + ' 会选哪个？', sub: q[0], cols: 2, opts: [['A', q[1]], ['B', q[2]]], ok: '我猜这个' }))[0]; guess.push(g);
      show(ctx, '<p class="flv-s c">正在揭晓……</p><div class="flv-vs"><div class="flv-vc flv-q"><small>你选</small><b>' + esc(q[m + 1]) + '</b></div><i>?</i><div class="flv-vc flv-q" id="flvTa"><small>' + esc(name) + '</small><b>？</b></div></div>');
      if (!ta) ta = await taP; if (!ctx.alive()) return; await sleep(700);
      var t = ta[i], hit = t === g, same = t === m; if (hit) score++;
      var el = ctx.stage.querySelector('#flvTa'); if (el) { el.classList.add('flipin'); el.querySelector('b').textContent = q[t + 1]; }
      ctx.stage.querySelector('.flv-s').innerHTML = (hit ? '✓ 你猜中了 ' : '✗ 差一点 ') + (same ? '· 而且你们选得一样 ♡' : ''); if (hit) buzz([10, 20, 10]);
      await next(ctx, i < R - 1 ? '下一题' : '看结果'); if (!ctx.alive()) return;
    }
    setProg(ctx, R, R);
    var pct = Math.round(score / R * 100), same2 = mine.filter(function (x, k) { return x === ta[k]; }).length;
    show(ctx, '<div class="flv-score"><div class="flv-sring" style="--p:' + pct + '"><b>' + score + '/' + R + '</b></div><div><h4>' + (score >= 4 ? '默契在线' : score >= 2 ? '还在磨合' : '惊喜型选手') + '</h4><p>你猜中了 ' + score + ' 题，你们选得一样的有 ' + same2 + ' 题。</p></div></div>');
    if (score >= 4) confetti(ctx.stage);
    var line = await taSay(ctx, CTX_PREFIX + '\n任务「二选一默契」：' + R + '题里，user 猜中了你 ' + score + ' 题，你们答案一样的有 ' + same2 + ' 题。请以角色本人身份对这个结果发表反应（得意、嘴硬、被说中的小别扭等，视人设），顺便点评其中一题的选择。2-3句。', score >= 3 ? '……你还挺了解我的。别得意。' : '看来你还不够了解我。下次再猜。');
    await next(ctx, '完成'); if (!ctx.alive()) return;
    return { summary: '二选一默契：猜中 ' + score + '/' + R + '，选得一样 ' + same2 + ' 题', reply: line, bonus: score * 2 + same2 };
  };

  RUN.compliment = async function (ctx) {
    var name = A().charName(), N = 3; setProg(ctx, 0, N);
    var picks = await new Promise(function (res) {
      show(ctx, '<h3 class="flv-t">戳出你眼中 ' + esc(name) + ' 的优点</h3><p class="flv-s">最多戳 3 个气泡</p><div class="flv-bubbles">' + TRAITS.map(function (t, i) { return '<button class="flv-tb" data-i="' + i + '" style="--d:' + i * .35 + 's"><span>' + t[0] + '</span>' + t[1] + '</button>'; }).join('') + '</div><button class="fl-primary flv-ok" disabled>选好了</button>');
      var sel = [], ok = ctx.stage.querySelector('.flv-ok');
      ctx.stage.querySelectorAll('.flv-tb').forEach(function (b) { b.onclick = function () { var i = +b.dataset.i, k = sel.indexOf(i); if (k >= 0) { sel.splice(k, 1); b.classList.remove('on'); } else { if (sel.length >= 3) return; sel.push(i); b.classList.add('on'); buzz(10); } ok.disabled = !sel.length; }; });
      ok.onclick = function () { res(sel.slice()); };
    });
    var tn = picks.map(function (i) { return TRAITS[i][1]; }).join('、');
    setProg(ctx, 1, N);
    var ex = await stepText(ctx, { title: '举一个小例子', sub: '具体一点，比“你很好”更让人开心', chips: ['你……的时候，', '有一次你……', '让我觉得很安心'], ph: '例如：你记得我不吃香菜的时候…', ok: '夸出去 ✨' });
    setProg(ctx, 2, N);
    var tp = shuffle(TRAITS).slice(0, 3).map(function (t) { return t[1]; });
    show(ctx, '<h3 class="flv-t">' + esc(name) + ' 回了你一张夸夸卡</h3><div class="flv-ccard" id="flvCc"><div class="front">✨<br><small>点一下翻开</small></div><div class="back"><small>' + esc(name) + ' 眼中的你</small><b>' + esc(tp.join(' · ')) + '</b><p id="flvCt">……</p></div></div>');
    var lineP = A().personaLine(CTX_PREFIX + '\n任务「夸夸」：user 夸你「' + tn + '」，举的例子是：“' + ex + '”。请先具体回应这个夸奖（可以害羞、嘴硬、或坦然接受，视人设），然后你也回夸 user 一个具体的优点（围绕「' + tp.join('、') + '」中的一两个，要具体，不要编造重大既定事实）。3-4句。').catch(function () { return ''; });
    var cc = ctx.stage.querySelector('#flvCc'); await new Promise(function (r) { cc.onclick = function () { cc.classList.add('flip'); buzz([10, 20, 12]); r(); }; });
    var line = (await lineP) || '谢谢。……你这样说，我会记很久。你也一样，比你以为的更让人安心。'; if (!ctx.alive()) return; var ct = ctx.stage.querySelector('#flvCt'); if (ct) ct.textContent = line; confetti(ctx.stage);
    await next(ctx, '收下夸夸卡'); if (!ctx.alive()) return;
    return { summary: '夸夸 ' + name + '：' + tn + '；例子：' + ex, reply: line, bonus: 4 };
  };

  RUN.future = async function (ctx) {
    var name = A().charName(), lines = []; var N = SCENES.length;
    for (var i = 0; i < N; i++) {
      setProg(ctx, i, N); var sc = SCENES[i];
      var o = sc[3].map(function (t) { return [sc[0], t]; }).concat([['✏️', '我想自己写']]);
      var p = (await stepPick(ctx, { title: sc[1] + ' · ' + sc[2], sub: i ? '前情：' + lines[i - 1] : '一起想象你们的某个普通的一天', opts: o }))[0];
      var mine = p < 3 ? sc[3][p] : await stepText(ctx, { title: sc[1] + '，你们……', ph: '写下这一幕…', ok: '就这样' });
      if (!mine) mine = sc[3][0];
      var story = lines.concat([sc[1] + '：' + mine]).join('；');
      show(ctx, '<div class="flv-scene"><em>' + sc[0] + '</em><h3>' + sc[1] + '</h3><p>' + esc(mine) + '</p></div>');
      var tl = await taSay(ctx, CTX_PREFIX + '\n任务「我们的一天」故事接龙，目前的故事：' + story + '。请以角色本人身份，接着这一幕补上你的一句（动作或对白，可以是你在这个场景里会做的小事），不要写 user 的内心，不要突然改变设定。1-2句，约30-60字。', '（我在旁边，没说话，但确实在。）');
      lines.push(sc[1] + '：' + mine + '。' + name + '：' + tl.replace(/\s+/g, ' ').slice(0, 80));
      await next(ctx, i < N - 1 ? '下一幕' : '拼成我们的一天'); if (!ctx.alive()) return;
    }
    setProg(ctx, N, N); hideTa(ctx);
    show(ctx, '<div class="flv-story"><h3>我们的一天</h3>' + SCENES.map(function (sc, i) { return '<div class="flv-sl" style="--d:' + i * .35 + 's"><em>' + sc[0] + '</em><p>' + esc(lines[i]) + '</p></div>'; }).join('') + '</div>');
    confetti(ctx.stage); buzz([12, 30, 12]);
    var fin = await taSay(ctx, CTX_PREFIX + '\n任务「我们的一天」完成了，拼出的故事：' + lines.join(' / ') + '。请以角色本人身份对这个“普通的一天”说一句真实的感想，不要过度肉麻，不要替 user 做决定。1-2句。', '这样的一天……其实也不坏。');
    await next(ctx, '收进纪念册'); if (!ctx.alive()) return;
    return { summary: '我们的一天：' + lines.join(' / '), reply: fin, bonus: 6 };
  };

  /* ================= 完成 / 记账 ================= */
  function commit(task, res) {
    var a = A(), pts = 10 + (res.bonus || 0), name = a.charName();
    var entry = { id: 'love_' + Date.now().toString(36), ts: Date.now(), taskId: task.id, title: task.title, category: task.cat, status: 'done', answer: String(res.summary || '').slice(0, 800), charReply: String(res.reply || '').slice(0, 600), charName: name, pts: pts };
    a.writeStore(function (d) {
      d.loveHistory = d.loveHistory || []; d.loveHistory.unshift(entry); d.loveHistory = d.loveHistory.slice(0, 200); d.lovePoints = (d.lovePoints || 0) + pts;
      d.memories = d.memories || []; d.memories.push({ ts: entry.ts, text: '一起完成恋爱飞行器任务「' + task.title + '」；' + entry.answer.slice(0, 120), event: '双人小任务', gameId: entry.id }); d.memories = d.memories.slice(-100);
    });
    try { a.rememberTask(task, entry.answer, entry.charReply); } catch (e) { }
    if (res.memo) a.saveLongMemory(res.memo, '共同经历', 'love-task', 2);
    return entry;
  }
  function streak(hist) {
    var days = {}; hist.forEach(function (h) { if (h.status === 'done') days[new Date(h.ts).toDateString()] = 1; });
    var n = 0, d = new Date(); if (!days[d.toDateString()]) d.setDate(d.getDate() - 1);
    while (days[d.toDateString()]) { n++; d.setDate(d.getDate() - 1); } return n;
  }

  /* ================= 任务页 ================= */
  function play(taskId) {
    var task = taskById(taskId); if (!task) return; var r = root(); if (!r) return; var a = A(); a.leave(); var my = ++gen;
    r.innerHTML = '<div class="fl-page-head"><button class="fl-back" id="flvBack">‹ 退出任务</button><h2>' + esc(task.title) + '</h2><p>' + esc(task.cat) + ' · ' + esc(task.play) + '</p></div>'
      + '<section class="flv-run" style="--tc:' + task.c + '"><div class="flv-prog"></div><div class="flv-stage"></div><div class="flv-ta" hidden></div></section>';
    r.querySelector('#flvBack').onclick = hub;
    var ctx = newCtx(r.querySelector('.flv-run'));
    (async function () {
      var res = null;
      try { res = await RUN[task.id](ctx); } catch (e) { console.error(e); }
      if (!ctx.alive() || my !== gen || !res) return;
      var before = a.readStore().lovePoints || 0, e = commit(task, res), after = before + e.pts, lv0 = levelOf(before), lv1 = levelOf(after);
      ticket(ctx, task, e, before, after, lv0, lv1);
    })();
  }
  function ticket(ctx, task, e, before, after, lv0, lv1) {
    var name = e.charName; hideTa(ctx); setProg(ctx, 1, 1);
    show(ctx, '<div class="flv-ticket"><div class="flv-tk-top"><span>BOARDING PASS</span><b>' + esc(task.ic) + '</b></div><h3>' + esc(task.title) + '</h3><div class="flv-tk-mid"><div><small>乘客</small><b>你 & ' + esc(name) + '</b></div><div><small>日期</small><b>' + new Date(e.ts).toLocaleDateString() + '</b></div><div><small>航线</small><b>' + esc(task.cat) + '</b></div></div><div class="flv-tk-cut"></div>'
      + '<div class="flv-tk-pts"><span>默契值</span><b id="flvPts">+0</b></div><div class="flv-lv"><div class="flv-lvbar"><i id="flvLvBar" style="width:' + lv0.pct + '%"></i></div><small>' + esc(lv1.name) + (lv1.next ? '　距离下一级还差 ' + Math.max(0, lv1.next - after) : '　已满级') + '</small></div></div>'
      + (lv1.i > lv0.i ? '<p class="flv-up">🎉 升级啦：「' + esc(lv1.name) + '」</p>' : '')
      + '<div class="fl-actions"><button class="fl-primary" id="flvMore">再来一个任务</button><button class="fl-secondary" id="flvHome">回到恋爱航线</button></div>', 'flv-end');
    confetti(ctx.stage); buzz([20, 40, 20]);
    var n = 0, tgt = e.pts, el = ctx.stage.querySelector('#flvPts'), t = setInterval(function () { if (!ctx.alive()) return clearInterval(t); n++; if (el) el.textContent = '+' + n; if (n >= tgt) clearInterval(t); }, 45);
    setTimeout(function () { var b = ctx.stage.querySelector('#flvLvBar'); if (b) b.style.width = (lv1.i > lv0.i ? 100 : lv1.pct) + '%'; }, 120);
    ctx.stage.querySelector('#flvMore').onclick = function () { var rest = TASKS.filter(function (x) { return x.id !== task.id; }); play(rest[Math.floor(Math.random() * rest.length)].id); };
    ctx.stage.querySelector('#flvHome').onclick = hub;
  }

  /* ================= 恋爱航线首页 ================= */
  function cellFxOn() { try { return localStorage.getItem('xsj_fl_cellfx') !== '0'; } catch (e) { return true; } }
  function hub() {
    var r = root(); if (!r) return; var a = A(); a.leave(); gen++;
    var d = a.readStore(), hist = d.loveHistory || [], pts = d.lovePoints || 0, lv = levelOf(pts), st = streak(hist), name = a.charName();
    var done = {}; hist.forEach(function (h) { if (h.status === 'done') done[h.taskId] = (done[h.taskId] || 0) + 1; });
    var rec = TASKS[hash(new Date().toDateString() + name) % TASKS.length];
    r.innerHTML = '<div class="fl-page-head"><button class="fl-back" id="flvBack">‹ 返回飞行棋</button><h2>恋爱飞行器</h2><p>每个任务玩法都不一样，戳一戳、翻一翻、按一按就能完成。</p></div>'
      + '<section class="flv-hero"><div class="flv-hero-l"><small>LOVE ROUTE</small><h3>' + esc(lv.name) + '</h3><p>和 ' + esc(name) + ' 的默契值 <b>' + pts + '</b></p><div class="flv-lvbar"><i style="width:' + lv.pct + '%"></i></div><small>' + (lv.next ? '距离「' + esc(LEVELS[lv.i + 1][1]) + '」还差 ' + (lv.next - pts) : '已满级，继续收集纪念吧') + '</small></div><div class="flv-hero-r"><div class="flv-streak"><b>' + st + '</b><span>连续天数</span></div><div class="flv-streak"><b>' + hist.filter(function (h) { return h.status === 'done'; }).length + '</b><span>完成任务</span></div></div><div class="flv-plane">✈</div></section>'
      + '<button class="flv-rec" data-t="' + rec.id + '" style="--tc:' + rec.c + '"><span class="ic">' + rec.ic + '</span><span class="tx"><small>今日推荐航班</small><b>' + esc(rec.title) + '</b><em>' + esc(rec.play) + '</em></span><span class="go">起飞 ›</span></button>'
      + '<div class="fl-section"><div class="fl-section-head"><b>全部航线</b><span>' + Object.keys(done).length + '/' + TASKS.length + ' 已点亮</span></div><div class="flv-grid">' + TASKS.map(function (t, i) { return '<button class="flv-tcard ' + (done[t.id] ? 'lit' : '') + '" data-t="' + t.id + '" style="--tc:' + t.c + ';--d:' + i * 50 + 'ms"><span class="ic">' + t.ic + '</span><b>' + esc(t.title) + '</b><small>' + esc(t.play) + '</small>' + (done[t.id] ? '<i class="stampmk">✓ ×' + done[t.id] + '</i>' : '') + '</button>'; }).join('') + '</div></div>'
      + '<label class="flv-toggle"><span><b>棋盘特殊格触发小互动</b><small>走到悄悄话格、夸夸格等位置时，会弹出一个小互动</small></span><input type="checkbox" id="flvCellFx" ' + (cellFxOn() ? 'checked' : '') + '></label>'
      + '<div class="fl-section"><div class="fl-section-head"><b>最近的纪念</b><span>' + hist.length + ' 条</span></div>' + (hist.length ? hist.slice(0, 5).map(function (h) { return '<div class="fl-memory-row"><small>' + esc(a.stamp(h.ts)) + (h.pts ? ' · +' + h.pts : '') + '</small><p>' + esc(h.title) + '</p>' + (h.answer ? '<p>' + esc(String(h.answer).slice(0, 120)) + '</p>' : '') + (h.charReply ? '<p>' + esc(h.charName || name) + '：' + esc(String(h.charReply).slice(0, 120)) + '</p>' : '') + '</div>'; }).join('') : '<div class="fl-history-empty">还没有纪念，挑一个航线开始吧。</div>') + '</div>';
    r.querySelector('#flvBack').onclick = function () { a.back(); };
    r.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { play(b.dataset.t); }; });
    var fx = r.querySelector('#flvCellFx'); if (fx) fx.onchange = function () { try { localStorage.setItem('xsj_fl_cellfx', fx.checked ? '1' : '0'); } catch (e) { } };
  }

  /* ================= 棋盘特殊格小互动 ================= */
  async function cellEvent(pos, label) {
    if (!cellFxOn()) return {}; var a = A(), app = document.getElementById('flightApp'); if (!app) return {}; var my = ++gen, name = a.charName();
    var sheet = document.createElement('div'); sheet.className = 'flv-sheet'; sheet.innerHTML = '<div class="flv-sheet-card"><div class="flv-sheet-head"><b>✦ ' + esc(label) + '</b><button class="flv-sheet-skip">跳过</button></div><section class="flv-run" style="--tc:#e79aab"><div class="flv-stage"></div><div class="flv-ta" hidden></div></section></div>';
    app.appendChild(sheet); var ctx = newCtx(sheet.querySelector('.flv-run')), skipped = false, result = {};
    var skipP = new Promise(function (r) { sheet.querySelector('.flv-sheet-skip').onclick = function () { skipped = true; r(); }; });
    async function body() {
      if (pos === 7) { var t = await stepText(ctx, { title: '悄悄话格', sub: '对 ' + name + ' 说一句悄悄话，什么都行', chips: ['今天其实有点想你', '刚才那步我是故意的', '你认真的样子很好看'], ph: '悄悄说…', ok: '悄悄发送' }); await taSay(ctx, CTX_PREFIX + '\n棋局中user落在「悄悄话格」，对你说了悄悄话：“' + t + '”。请以角色本人身份自然回应，1-2句，不要把棋局拉走。', '……听到了。继续走吧，别想让我分心。'); }
      else if (pos === 13) { var p = (await stepPick(ctx, { title: '约定格', sub: '和 ' + name + ' 约定一个输赢小奖励', opts: [['🍰', '输的人请吃甜点'], ['🎤', '输的人唱一句'], ['🙏', '输的人答应一个小请求']] }))[0]; var ps = ['输的人请吃甜点', '输的人唱一句歌', '输的人答应一个小请求']; await taSay(ctx, CTX_PREFIX + '\n棋局中user落在「约定格」，提议：' + ps[p] + '。请以角色本人身份答应或讨价还价，1-2句。', '行。到时候别耍赖。'); a.saveLongMemory('飞行棋约定格：我们约定「' + ps[p] + '」', '棋局经历', 'game', 2); }
      else if (pos === 17) { var k = await new Promise(function (res) { show(ctx, '<h3 class="flv-t">夸夸格</h3><p class="flv-s">戳一个气泡，夸 ' + esc(name) + ' 这一点</p><div class="flv-bubbles">' + TRAITS.slice(0, 6).map(function (t, i) { return '<button class="flv-tb" data-i="' + i + '" style="--d:' + i * .35 + 's"><span>' + t[0] + '</span>' + t[1] + '</button>'; }).join('') + '</div>'); ctx.stage.querySelectorAll('.flv-tb').forEach(function (b) { b.onclick = function () { b.classList.add('on'); buzz(12); setTimeout(function () { res(+b.dataset.i); }, 350); }; }); }); await taSay(ctx, CTX_PREFIX + '\n棋局中user落在「夸夸格」，夸你「' + TRAITS[k][1] + '」。请以角色本人身份回应，可以害羞、嘴硬或坦然，1-2句。', '……突然夸这个。算你会说话。'); }
      else if (pos === 23) { var q = BINARY[Math.floor(Math.random() * BINARY.length)]; var m = (await stepPick(ctx, { title: '小挑战格 · 猜猜 TA', sub: q[0] + ' 猜 ' + name + ' 会选哪个？', cols: 2, opts: [['A', q[1]], ['B', q[2]]], ok: '我猜这个' }))[0]; var t2 = (await taPicks('棋局小挑战：' + q[0] + 'A.' + q[1] + ' B.' + q[2] + '，请按你自己的性格选一个。', 1, 2, 'cell'))[0]; show(ctx, '<div class="flv-vs"><div class="flv-vc flv-q"><small>你猜</small><b>' + esc(q[m + 1]) + '</b></div><i>' + (m === t2 ? '✓' : '✗') + '</i><div class="flv-vc flv-q flipin"><small>' + esc(name) + '</small><b>' + esc(q[t2 + 1]) + '</b></div></div>'); if (m === t2) { confetti(ctx.stage); buzz([10, 20, 10]); } await taSay(ctx, CTX_PREFIX + '\n棋局小挑战：' + q[0] + '你选了「' + q[t2 + 1] + '」，user 猜' + (m === t2 ? '中了' : '错了') + '。请以角色本人身份反应，1-2句。', m === t2 ? '被你猜中了。' : '猜错了吧。'); }
      else if (pos === 27) { var qq = MEMORY_Q[Math.floor(Math.random() * MEMORY_Q.length)]; var an = await stepText(ctx, { title: '回忆格', sub: qq, ph: '随便说一句…', ok: '说完了', skip: true }); await taSay(ctx, CTX_PREFIX + '\n棋局中user落在「回忆格」，题目是“' + qq + '”，user 回答：“' + (an || '（选择不说）') + '”。请以角色本人身份回应，可以顺势说一点你自己的想法，1-3句。', '这个，我也记得一点。'); }
      else if (pos === 33) { var w = await stepWeather(ctx, { title: '交换心情格', sub: '拖动天气盘，让 ' + name + ' 知道你现在的心情' }); await taSay(ctx, CTX_PREFIX + '\n棋局中user落在「交换心情格」，现在的心情天气是「' + w.name + '」。请以角色本人身份回应，并说出你此刻的心情天气（一个词）。1-2句。', '收到。我这边……还行。继续吧。'); }
      else if (pos === 37) { await stepSeal(ctx, { title: '终点冲刺格', sub: '按住蓄力，成功就能再掷一次骰子！', btn: '蓄力', ms: 1300 }); result.bonus = true; show(ctx, '<div class="flv-scene"><em>⚡</em><h3>蓄力成功</h3><p>获得一次额外的掷骰机会！</p></div>'); confetti(ctx.stage); await sleep(1100); }
      else { await sleep(300); }
      await next(ctx, '继续棋局');
    }
    await Promise.race([body(), skipP]); sheet.remove(); gen = Math.max(gen, my); return skipped ? {} : result;
  }

  window.FlightLove = { hub: hub, play: play, cellEvent: cellEvent, tasks: TASKS };
})();
