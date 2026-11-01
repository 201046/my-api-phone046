/* 心动棋盘（恋爱飞行棋·圆角方形赛道）
   两种玩法：恋爱模式 / 游戏模式；卡片内容可以自己写、从文件或图片导入，或者让 TA 出题；
   角色会在每一步、每张卡上即时回应；每局都会留下记录，可以回看、收藏进共同回忆。
   依赖：flight.js 暴露的 window.__flightApi、board-core.js 的 window.FlightBoardCore。 */
(function () {
  'use strict';
  var C = window.FlightBoardCore, NS = 'http://www.w3.org/2000/svg';
  if (!C) return;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function A() { return window.__flightApi; }
  function charId() { return typeof getActiveCharId === 'function' ? getActiveCharId() : ''; }
  function cname() { return (A() && A().charName()) || 'TA'; }
  function root() { return A().root(); }
  function stamp(ts) { return A().stamp(ts); }
  function pad(ts) { try { var d = new Date(ts); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); } catch (e) { return ''; } }
  function modeName(m) { return m === 'game' ? '游戏模式' : '恋爱模式'; }

  var gen = 0, st = null, busy = false, sheetEl = null, tk = {}, cellEls = [], layoutCache = null, typingEl = null;
  var alive = function (g) { return g === gen && !!st && !!$('bdGame'); };

  /* ================= 存档（跟着当前角色走） ================= */
  function bstore() { var d = A().readStore(); d.board = d.board || { current: null, history: [] }; if (!Array.isArray(d.board.history)) d.board.history = []; return d.board; }
  function bwrite(fn) { A().writeStore(function (d) { d.board = d.board || { current: null, history: [] }; if (!Array.isArray(d.board.history)) d.board.history = []; fn(d.board, d); }); }
  function persist() { if (st) bwrite(function (b) { b.current = st; }); }

  /* ================= 图标（线条风，自己画的） ================= */
  var ICON = {
    talk: 'M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-7l-4 3v-3H5A1.5 1.5 0 0 1 3.5 15V8A1.5 1.5 0 0 1 5 6.5z',
    truth: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.600-7 10-7 10z',
    dare: 'M13 3 5.500 13.500H11L10 21l8-10.500h-5.500z',
    hug: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM8.500 13.500c1 1.500 2.200 2.200 3.500 2.200s2.500-.7 3.500-2.200M9 9.500h.01M15 9.500h.01',
    kiss: 'M3.500 12c2-3 4.500-4 8.500-4s6.500 1 8.500 4c-2 3.500-4.500 5-8.500 5s-6.500-1.500-8.500-5zM3.500 12h17',
    ask: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.8.4-1 .9-1 1.700M12 16.500h.01',
    fwd: 'M6 7l5 5-5 5M12 7l5 5-5 5',
    back: 'M18 7l-5 5 5 5M12 7l-5 5 5 5',
    again: 'M19 12a7 7 0 1 1-2.100-5M19 5v4h-4',
    start: 'M7 21V4M7 5h10.500l-2.500 3.500 2.500 3.500H7',
    goal: 'M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.800L12 16.800 6.800 19.600l1-5.800L3.500 9.700l5.900-.8z'
  };
  function icon(t, cls, size) { return '<svg class="' + (cls || 'bd-ic') + '" viewBox="0 0 24 24" width="' + (size || 18) + '" height="' + (size || 18) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (ICON[t] || ICON.talk) + '"/></svg>'; }
  var UI = {
    heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.600-7 10-7 10z',
    star: ICON.goal, trash: 'M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12', plus: 'M12 5v14M5 12h14',
    file: 'M7 3.500h7l4 4V20.500H7zM14 3.500V8h4', image: 'M4 5h16v14H4zM4 16l4.500-4.500 4 4 3-3L20 16M9 9.500h.01',
    text: 'M5 6h14M5 11h14M5 16h9', spark: 'M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800z',
    copy: 'M8 8h10v11H8zM6 16V5h10', edit: 'M5 19l1-4L16.500 4.500a1.800 1.800 0 0 1 2.500 2.500L8.500 17.500z', down: 'M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14', send: 'M5 12l14-7-5 14-2.500-5.500z'
  };
  function uic(n, s) { return '<svg viewBox="0 0 24 24" width="' + (s || 18) + '" height="' + (s || 18) + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + UI[n] + '"/></svg>'; }

  /* ================= 入口 ================= */
  function cleanup() { gen++; busy = false; typingEl = null; if (sheetEl && sheetEl.parentNode) sheetEl.parentNode.removeChild(sheetEl); sheetEl = null; var a = $('flightApp'); if (a) a.classList.remove('bd-active'); }
  function open() {
    var A_ = A(); if (!A_) return;
    cleanup(); A_.leave(); st = null;
    var r = root(); if (!r) return;
    if (!charId()) { r.innerHTML = '<div class="bd-empty"><h3>先选择一位角色</h3><p>创建并选择角色后，就可以邀请 TA 一起走心动棋盘了。</p></div>'; return; }
    var a = $('flightApp'); if (a) a.classList.add('bd-active');
    var cur = bstore().current;
    showHome(cur && cur.status === 'playing' ? cur : null);
  }
  function exit() { cleanup(); st = null; A().back(); }

  /* ================= 首页 ================= */
  function heroArt() {
    var L = C.layout(21), d = '', cols = ['#ffc3d4', '#d9cdf7', '#ffe39a', '#bfe0f5', '#c9ecd0'];
    d = C.heartOutline(L);
    return '<svg class="bd-hero-art" viewBox="0 0 ' + L.VB.w + ' ' + L.VB.h + '" aria-hidden="true"><path d="' + C.heartOutline(L, 20) + '" class="bd-ha-halo"/><path d="' + d + '" class="bd-ha-track"/>'
      + [1, 3, 5, 7, 9, 11, 13, 15, 17].map(function (k, j) { var c = L.cells[k]; return '<rect x="' + (c.x - 17).toFixed(1) + '" y="' + (c.y - 13).toFixed(1) + '" width="34" height="26" rx="9" fill="' + cols[j % 5] + '" stroke="#fff" stroke-width="3"/>'; }).join('')
      + '<path d="' + ICON.goal + '" class="bd-ha-star" transform="translate(' + (L.goal.x - 36).toFixed(1) + ' ' + (L.goal.y - 36).toFixed(1) + ') scale(3)"/></svg>';
  }
  function showHome(resumeGame) {
    var r = root(), pf = C.prefs.get(), all = C.packs.all(), b = bstore(), wins = b.history.filter(function (h) { return h.winner === 'user'; }).length;
    var pack = C.packs.get(pf.packId); if (!pack || pack.mode !== pf.mode) { pack = all.filter(function (p) { return p.mode === pf.mode; })[0] || all[0]; C.prefs.set({ packId: pack.id }); pf = C.prefs.get(); }
    var packRows = all.slice().sort(function (a, b2) { return (b2.mode === pf.mode) - (a.mode === pf.mode); }).map(function (p) {
      var n = p.items.filter(function (i) { return i.t !== 'fwd' && i.t !== 'back' && i.t !== 'again'; }).length;
      return '<button class="bd-pack' + (p.id === pf.packId ? ' on' : '') + '" data-pack="' + esc(p.id) + '"><span class="bd-pack-tag ' + p.mode + '">' + (p.mode === 'game' ? '游戏' : '恋爱') + '</span><b>' + esc(p.name) + '</b><small>' + n + ' 张卡' + (p.builtin ? ' · 内置' : ' · 自定义') + '</small></button>';
    }).join('');
    var recent = b.history.slice(0, 3).map(histRow).join('') || '<div class="bd-muted">还没有记录，从这里开始你们的第一局吧。</div>';
    r.innerHTML = '<div class="bd-page">'
      + '<div class="bd-top"><button class="bd-back" id="bdBack">‹ 飞行棋</button><b>心动棋盘</b><button class="bd-link" id="bdHist">记录</button></div>'
      + '<section class="bd-hero">' + heroArt() + '<div class="bd-hero-copy"><i>HEART TRACK FOR TWO</i><h2>心动棋盘</h2><p>沿着赛道，一格一格走向终点。每一格都是一张只属于你们的卡。</p><span class="bd-chip">和 ' + esc(cname()) + ' 一起</span></div></section>'
      + (resumeGame ? '<button class="bd-resume" id="bdResume"><span>' + icon('again', '', 20) + '</span><div><b>有一局还没走完</b><small>' + modeName(resumeGame.mode) + ' · ' + esc(resumeGame.packName) + ' · 你在第 ' + resumeGame.pos.user + ' 格，' + esc(cname()) + ' 在第 ' + resumeGame.pos.ai + ' 格</small></div><em>继续</em></button>' : '')
      + '<div class="bd-sec"><b>玩法</b></div>'
      + '<div class="bd-seg" id="bdMode"><button data-m="love" class="' + (pf.mode === 'love' ? 'on' : '') + '"><b>恋爱模式</b><small>互相了解，重在亲近</small></button><button data-m="game" class="' + (pf.mode === 'game' ? 'on' : '') + '"><b>游戏模式</b><small>互相较劲，重在好玩</small></button></div>'
      + '<p class="bd-note">' + (pf.mode === 'love' ? '没有惩罚。跳过任何一张卡都可以，不会被扣分。先到终点的人可以向对方许一个小愿望。' : '有奖有罚：跳过题目或没做到大冒险会后退 2 格，前进、后退格也更多。先到终点的人赢得一个愿望。') + '</p>'
      + '<div class="bd-sec"><b>内容包</b><button class="bd-link" id="bdPacks">管理 / 导入</button></div><div class="bd-packs">' + packRows + '</div>'
      + '<div class="bd-sec"><b>赛道长度</b></div><div class="bd-seg three" id="bdLen">' + C.LENS.map(function (n) { return '<button data-n="' + n + '" class="' + (pf.len === n ? 'on' : '') + '"><b>' + (n === 17 ? '短' : n === 21 ? '标准' : '长') + '</b><small>' + n + ' 格</small></button>'; }).join('') + '</div>'
      + '<div class="bd-actions"><button class="bd-primary" id="bdStart">开始新棋局</button></div>'
      + '<div class="bd-stats"><div><b>' + b.history.length + '</b><span>走完的棋局</span></div><div><b>' + wins + '</b><span>你的胜场</span></div><div><b>' + b.history.reduce(function (s, h) { return s + (h.cards || []).length; }, 0) + '</b><span>抽过的卡</span></div></div>'
      + '<div class="bd-sec"><b>最近的棋局</b><button class="bd-link" id="bdHist2">全部记录</button></div><div class="bd-list">' + recent + '</div></div>';
    $('bdBack').onclick = exit; $('bdHist').onclick = $('bdHist2').onclick = function () { showHistory(); };
    $('bdPacks').onclick = function () { showPacks(); };
    $('bdMode').onclick = function (e) { var t = e.target.closest('[data-m]'); if (!t) return; var m = t.dataset.m, p = C.packs.get(C.prefs.get().packId); var np = (p && p.mode === m) ? p : C.BUILTIN.filter(function (x) { return x.mode === m; })[0]; C.prefs.set({ mode: m, packId: np.id }); showHome(resumeGame); };
    $('bdLen').onclick = function (e) { var t = e.target.closest('[data-n]'); if (!t) return; C.prefs.set({ len: +t.dataset.n }); showHome(resumeGame); };
    r.querySelectorAll('[data-pack]').forEach(function (bt) { bt.onclick = function () { C.prefs.set({ packId: bt.dataset.pack }); showHome(resumeGame); }; });
    $('bdStart').onclick = function () { if (resumeGame && !confirm('当前这局还没走完，开新的会放弃它。确定吗？')) return; newGame(); };
    if ($('bdResume')) $('bdResume').onclick = function () { st = resumeGame; gen++; showGame(); };
    r.querySelectorAll('[data-hid]').forEach(function (bt) { bt.onclick = function () { showDetail(bt.dataset.hid); }; });
  }
  function histRow(h) {
    var w = h.winner === 'user' ? '你赢了' : h.winner === 'ai' ? esc(h.charName || cname()) + ' 赢了' : '已结束';
    return '<button class="bd-row" data-hid="' + esc(h.id) + '"><span class="bd-row-ic ' + (h.mode === 'game' ? 'game' : 'love') + '">' + icon(h.winner === 'user' ? 'goal' : 'truth', '', 18) + '</span><div><b>' + w + ' · ' + modeName(h.mode) + '</b><small>' + pad(h.endedAt || h.startedAt) + ' · ' + esc(h.packName || '') + ' · ' + (h.cards || []).length + ' 张卡 · ' + (h.rounds || 0) + ' 回合</small></div><i>›</i></button>';
  }

  /* ================= 内容包：列表 / 编辑 / 导入 ================= */
  function pageTop(title, backId, right) { return '<div class="bd-top"><button class="bd-back" id="' + backId + '">‹ 返回</button><b>' + title + '</b>' + (right || '<span></span>') + '</div>'; }
  function showPacks() {
    var r = root(), list = C.packs.all();
    r.innerHTML = '<div class="bd-page">' + pageTop('内容包', 'bdB') + '<p class="bd-note">每一格抽到的卡，都来自你选的内容包。可以自己写、复制内置的改、从文件或图片导入，也可以让 TA 来出题。</p>'
      + '<div class="bd-quick"><button id="bdNew">' + uic('plus', 20) + '<b>新建</b><small>自己写</small></button><button id="bdImp">' + uic('down', 20) + '<b>导入</b><small>文件 / 图片 / 粘贴</small></button><button id="bdAi">' + uic('spark', 20) + '<b>让 TA 出题</b><small>按角色口吻</small></button></div>'
      + '<div class="bd-sec"><b>全部内容包</b></div><div class="bd-list">' + list.map(function (p) {
        var cnt = {}; p.items.forEach(function (i) { cnt[i.t] = (cnt[i.t] || 0) + 1; });
        return '<div class="bd-prow"><div class="bd-prow-h"><span class="bd-pack-tag ' + p.mode + '">' + (p.mode === 'game' ? '游戏' : '恋爱') + '</span><b>' + esc(p.name) + '</b><small>' + (p.builtin ? '内置' : '自定义') + ' · ' + p.items.length + ' 张</small></div>'
          + '<div class="bd-prow-t">' + C.TYPES.filter(function (t) { return cnt[t]; }).map(function (t) { return '<span style="--c:' + C.META[t].c + ';--i:' + C.META[t].ink + '">' + C.typeName(t, p.mode) + ' ' + cnt[t] + '</span>'; }).join('') + '</div>'
          + '<div class="bd-prow-a"><button data-a="edit" data-id="' + esc(p.id) + '">' + (p.builtin ? '查看' : '编辑') + '</button><button data-a="dup" data-id="' + esc(p.id) + '">复制</button><button data-a="exp" data-id="' + esc(p.id) + '">导出</button>' + (p.builtin ? '' : '<button class="danger" data-a="del" data-id="' + esc(p.id) + '">删除</button>') + '</div></div>';
      }).join('') + '</div></div>';
    $('bdB').onclick = function () { showHome(bstore().current && bstore().current.status === 'playing' ? bstore().current : null); };
    $('bdNew').onclick = function () { showEditor({ name: '', mode: C.prefs.get().mode, items: [] }, true); };
    $('bdImp').onclick = showImport; $('bdAi').onclick = showAiGen;
    r.querySelectorAll('[data-a]').forEach(function (bt) {
      bt.onclick = function () {
        var id = bt.dataset.id, p = C.packs.get(id); if (!p) return;
        if (bt.dataset.a === 'edit') showEditor(JSON.parse(JSON.stringify(p)), false);
        else if (bt.dataset.a === 'dup') { var np = C.packs.duplicate(id); showEditor(JSON.parse(JSON.stringify(np)), false); }
        else if (bt.dataset.a === 'exp') exportPack(p);
        else if (bt.dataset.a === 'del' && confirm('删除内容包「' + p.name + '」？')) { C.packs.remove(id); if (C.prefs.get().packId === id) C.prefs.set({ packId: '' }); showPacks(); }
      };
    });
  }
  function exportPack(p) {
    var json = JSON.stringify({ v: 1, name: p.name, mode: p.mode, items: p.items }, null, 1);
    var sh = openSheet({ name: '导出内容包', prompt: '「' + p.name + '」共 ' + p.items.length + ' 张卡', side: 'sys', t: 'talk' });
    sh.body.innerHTML = '<textarea class="bd-ta" rows="6" readonly id="bdExpTa">' + esc(json) + '</textarea><p class="bd-note">复制后可以发给朋友，对方在「导入 - 粘贴文字」里粘贴就能用。也可以保存成文件。</p>';
    sh.foot.innerHTML = '<button class="bd-ghost" id="bdExpClose">关闭</button><button class="bd-ghost" id="bdExpFile">保存文件</button><button class="bd-primary" id="bdExpCopy">复制</button>';
    $('bdExpClose').onclick = sh.close;
    $('bdExpCopy').onclick = function () { var ta = $('bdExpTa'); ta.select(); try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(json); else document.execCommand('copy'); toast('已复制'); } catch (e) { toast('复制失败，请手动全选复制'); } };
    $('bdExpFile').onclick = function () { try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = (p.name || 'pack') + '.json'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800); } catch (e) { toast('这个环境不能直接保存，请用复制'); } };
  }
  function showEditor(draft, isNew, fromImport) {
    var r = root(), ro = !!draft.builtin, filter = 'all', bulkOpen = false;
    function rowHtml(it, i) {
      return '<div class="bd-ed-row" data-i="' + i + '"><select class="bd-sel" data-f="t"' + (ro ? ' disabled' : '') + '>' + C.TYPES.map(function (t) { return '<option value="' + t + '"' + (it.t === t ? ' selected' : '') + '>' + C.typeName(t, draft.mode) + '</option>'; }).join('') + '</select>'
        + (it.t === 'fwd' || it.t === 'back' ? '<select class="bd-sel n" data-f="n"' + (ro ? ' disabled' : '') + '>' + [1, 2, 3, 4, 5, 6].map(function (n) { return '<option value="' + n + '"' + ((it.n || 2) === n ? ' selected' : '') + '>' + n + ' 格</option>'; }).join('') + '</select>' : '')
        + '<div class="bd-ed-col"><textarea class="bd-ta s" rows="2" data-f="x" placeholder="' + (it.t === 'again' ? '再来一次（可不写）' : '卡片内容') + '"' + (ro ? ' readonly' : '') + '>' + esc(it.x) + '</textarea>'
        + (it.t === 'fwd' || it.t === 'back' || it.t === 'again' ? '' : '<input class="bd-in sm" data-f="s" maxlength="6" placeholder="格子上显示的短标签（不填自动取）" value="' + esc(it.s || '') + '"' + (ro ? ' readonly' : '') + '>') + '</div>'
        + (ro ? '' : '<button class="bd-x" data-del aria-label="删除">' + uic('trash', 16) + '</button>') + '</div>';
    }
    function draw() {
      var rows = draft.items.map(function (it, i) { return (filter === 'all' || filter === it.t) ? rowHtml(it, i) : ''; }).join('');
      $('bdEdList').innerHTML = rows || '<div class="bd-muted">这里还没有卡片。点下面的「添加一张」。</div>';
      $('bdEdCount').textContent = draft.items.length + ' 张';
    }
    r.innerHTML = '<div class="bd-page">' + pageTop(ro ? '查看内容包' : (isNew ? '新建内容包' : '编辑内容包'), 'bdB') + (fromImport ? '<p class="bd-note ok">已经识别出 ' + draft.items.length + ' 张卡。检查一下，改改类型和文字，再保存。</p>' : '')
      + '<div class="bd-field"><label>名称</label><input class="bd-in" id="bdEdName" maxlength="20" placeholder="比如：周末小游戏" value="' + esc(draft.name) + '"' + (ro ? ' readonly' : '') + '></div>'
      + '<div class="bd-field"><label>适合的模式</label><div class="bd-seg" id="bdEdMode"><button data-m="love" class="' + (draft.mode === 'love' ? 'on' : '') + '"><b>恋爱模式</b></button><button data-m="game" class="' + (draft.mode === 'game' ? 'on' : '') + '"><b>游戏模式</b></button></div></div>'
      + '<div class="bd-sec"><b>卡片</b><span class="bd-muted" id="bdEdCount"></span></div>'
      + '<div class="bd-chips" id="bdEdFilter"><button data-t="all" class="on">全部</button>' + C.TYPES.map(function (t) { return '<button data-t="' + t + '">' + C.typeName(t, draft.mode) + '</button>'; }).join('') + '</div>'
      + '<div id="bdEdList" class="bd-ed-list"></div>'
      + (ro ? '<p class="bd-note">内置内容包不能直接修改。点「复制」可以得到一份能改的副本。</p>' : '<div class="bd-ed-add"><button id="bdEdAdd" class="bd-ghost">' + uic('plus', 16) + ' 添加一张</button><button id="bdEdBulk" class="bd-ghost">批量粘贴</button></div><div id="bdBulk" class="bd-bulk hidden"><textarea class="bd-ta" rows="6" id="bdBulkTa" placeholder="一行一张。可以在前面写类型，比如：\n真心话：你最怕什么\n大冒险：学一声猫叫\n前进两格\n没写类型的会当成聊聊卡"></textarea><button class="bd-primary" id="bdBulkOk">加入内容包</button></div>')
      + (ro ? '' : '<div class="bd-actions"><button class="bd-primary" id="bdEdSave">保存</button></div>') + '</div>';
    draw();
    $('bdB').onclick = showPacks;
    if (ro) return;
    $('bdEdName').oninput = function () { draft.name = this.value; };
    $('bdEdMode').onclick = function (e) { var t = e.target.closest('[data-m]'); if (!t) return; draft.mode = t.dataset.m; $('bdEdMode').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === t); }); draw(); $('bdEdFilter').querySelectorAll('[data-t]').forEach(function (b) { if (b.dataset.t !== 'all') b.textContent = C.typeName(b.dataset.t, draft.mode); }); };
    $('bdEdFilter').onclick = function (e) { var t = e.target.closest('[data-t]'); if (!t) return; filter = t.dataset.t; $('bdEdFilter').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === t); }); draw(); };
    $('bdEdList').addEventListener('input', function (e) { var row = e.target.closest('.bd-ed-row'); if (!row) return; var it = draft.items[+row.dataset.i], f = e.target.dataset.f; if (f === 'x') it.x = e.target.value; else if (f === 's') it.s = e.target.value; });
    $('bdEdList').addEventListener('change', function (e) { var row = e.target.closest('.bd-ed-row'); if (!row) return; var it = draft.items[+row.dataset.i], f = e.target.dataset.f; if (f === 't') { it.t = e.target.value; if ((it.t === 'fwd' || it.t === 'back') && !it.n) it.n = 2; draw(); } else if (f === 'n') it.n = +e.target.value; });
    $('bdEdList').addEventListener('click', function (e) { var d = e.target.closest('[data-del]'); if (!d) return; var row = d.closest('.bd-ed-row'); draft.items.splice(+row.dataset.i, 1); draw(); });
    $('bdEdAdd').onclick = function () { draft.items.push({ t: filter === 'all' ? 'talk' : filter, x: '' }); draw(); var rows = $('bdEdList').querySelectorAll('.bd-ed-row'); var last = rows[rows.length - 1]; if (last) { last.scrollIntoView({ block: 'center' }); var ta = last.querySelector('textarea'); if (ta) ta.focus(); } };
    $('bdEdBulk').onclick = function () { bulkOpen = !bulkOpen; $('bdBulk').classList.toggle('hidden', !bulkOpen); };
    $('bdBulkOk').onclick = function () { var res = C.parseText($('bdBulkTa').value); if (!res.items.length) return toast('没有识别到内容'); draft.items = draft.items.concat(res.items); $('bdBulkTa').value = ''; draw(); toast('加入了 ' + res.items.length + ' 张'); };
    $('bdEdSave').onclick = function () {
      var items = draft.items.filter(function (i) { return String(i.x || '').trim() || i.t === 'again'; });
      if (!String(draft.name || '').trim()) return toast('先给内容包起个名字');
      var meaningful = items.filter(function (i) { return i.t !== 'fwd' && i.t !== 'back' && i.t !== 'again'; }).length;
      if (meaningful < 6) return toast('至少需要 6 张聊天或互动的卡（现在 ' + meaningful + ' 张）');
      var saved = C.packs.save({ id: draft.id, name: draft.name, mode: draft.mode, items: items });
      C.prefs.set({ packId: saved.id, mode: saved.mode }); toast('已保存'); showPacks();
    };
  }
  function showImport() {
    var r = root();
    r.innerHTML = '<div class="bd-page">' + pageTop('导入内容', 'bdB')
      + '<p class="bd-note">导入后会先给你预览，可以改类型和文字，确认没问题再保存。</p>'
      + '<div class="bd-imp"><button id="bdImpFile">' + uic('file', 22) + '<div><b>从文件导入</b><small>txt、csv、md、json 都可以。一行一张卡，前面可以写类型。</small></div></button>'
      + '<button id="bdImpImg">' + uic('image', 22) + '<div><b>从图片识别</b><small>拍下或截图一张棋盘 / 卡牌图，自动读出每一格的文字（需要能看图的模型）。</small></div></button>'
      + '<button id="bdImpText">' + uic('text', 22) + '<div><b>粘贴文字</b><small>把整段文字贴进来，一次加很多张。</small></div></button>'
      + '<button id="bdImpAi">' + uic('spark', 22) + '<div><b>让 TA 出题</b><small>按 TA 的性格和你们的关系，出一整套卡。</small></div></button></div>'
      + '<div id="bdImpMsg" class="bd-note"></div><input type="file" id="bdFileIn" accept=".txt,.csv,.md,.json,text/plain,text/csv,application/json" class="hidden"><input type="file" id="bdImgIn" accept="image/*" class="hidden"></div>';
    $('bdB').onclick = showPacks;
    function msg(t, bad) { var m = $('bdImpMsg'); if (m) { m.textContent = t; m.className = 'bd-note' + (bad ? ' bad' : ''); } }
    $('bdImpFile').onclick = function () { $('bdFileIn').click(); };
    $('bdImpImg').onclick = function () { $('bdImgIn').click(); };
    $('bdImpText').onclick = function () { showPaste(); };
    $('bdImpAi').onclick = showAiGen;
    $('bdFileIn').onchange = function () {
      var f = this.files && this.files[0]; this.value = ''; if (!f) return;
      if (f.size > 2 * 1024 * 1024) return msg('文件超过 2MB，请拆小一点。', true);
      msg('正在读取「' + f.name + '」…');
      f.arrayBuffer().then(function (buf) {
        var text; try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { try { text = new TextDecoder('gbk').decode(buf); } catch (e2) { text = new TextDecoder('utf-8').decode(buf); } }
        text = text.replace(/^\uFEFF/, '');
        if (/\.csv$/i.test(f.name)) text = text.split(/\r?\n/).map(function (l) { var cols = l.split(','); return cols.length >= 2 && cols[0].length <= 8 ? cols[0].replace(/"/g, '') + '：' + cols.slice(1).join(',').replace(/^"|"$/g, '') : l.replace(/"/g, ''); }).join('\n');
        var res = C.parseText(text);
        if (!res.items.length) return msg('没有从这个文件里读到卡片。试试一行一张，比如「真心话：你最怕什么」。', true);
        showEditor({ name: res.name || f.name.replace(/\.[^.]+$/, '').slice(0, 20), mode: res.mode || C.prefs.get().mode, items: res.items }, true, true);
      }).catch(function () { msg('读取失败，换个文件试试。', true); });
    };
    $('bdImgIn').onchange = function () {
      var f = this.files && this.files[0]; this.value = ''; if (!f) return;
      msg('正在处理图片…');
      var done = function (dataUrl) {
        msg('正在识别图片里的文字，通常要十几秒…');
        ocrImage(dataUrl).then(function (text) {
          var res = C.parseText(text);
          if (!res.items.length) return msg('没有识别到卡片内容。图片里的字要清楚一些，或者换成「粘贴文字」。', true);
          showEditor({ name: '图片导入', mode: C.prefs.get().mode, items: res.items }, true, true);
        }).catch(function (e) { msg('识别失败：' + (e && e.message ? e.message : '未知错误'), true); });
      };
      if (typeof readImageCompressed === 'function') readImageCompressed(f, done, 1400);
      else { var fr = new FileReader(); fr.onload = function () { done(fr.result); }; fr.readAsDataURL(f); }
    };
  }
  async function ocrImage(dataUrl) {
    if (typeof visionCfg !== 'function' || typeof apiFetch !== 'function') throw new Error('当前环境没有识图接口');
    var c = visionCfg(); if (!c.key) throw new Error('还没填接口 Key（在设置里填好主接口，或单独填识图接口）');
    var prompt = '这是一张情侣互动棋盘 / 卡牌 / 问题清单的图片。请逐格读出其中所有的文字内容，每一格一行，格式：类型｜内容。'
      + '类型只能从这几个里选：聊聊、真心话、大冒险、抱抱、亲亲、指定提问、前进、后退、再来一次。看不出类型就写「聊聊」；格子里只有「前进N格」「后退N格」「再来一次」这类字样的，内容照写。'
      + '只读文字，不要描述插画、颜色或装饰，不要编号，不要解释，不要补充图片里没有的内容。';
    var body = { model: c.model, temperature: 0.2, messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: dataUrl } }] }] };
    var r = await apiFetch(c.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.key }, body: JSON.stringify(body) });
    if (!r.ok) { var fe = typeof apiFail === 'function' ? await apiFail(r, '识图接口') : new Error('接口返回 ' + r.status); if (r.status === 400 || r.status === 422) fe.message += '（这个模型可能不支持看图）'; throw fe; }
    var j = await r.json(), t = String(((j.choices || [{}])[0].message || {}).content || '').trim();
    if (!t) throw new Error('没有返回内容'); return t;
  }
  function showPaste() {
    var r = root();
    r.innerHTML = '<div class="bd-page">' + pageTop('粘贴文字', 'bdB') + '<p class="bd-note">一行一张卡。行首可以写类型和冒号，比如「真心话：……」「大冒险：……」「前进两格」。没写类型的当聊聊卡。也可以直接粘贴导出的 JSON。</p>'
      + '<textarea class="bd-ta" rows="12" id="bdPasteTa" placeholder="真心话：你最怕我什么时候不理你\n大冒险：用三句话给我写首小诗\n抱抱卡：说一句想被抱着时才会说的话\n前进两格"></textarea><div class="bd-actions"><button class="bd-primary" id="bdPasteOk">识别并预览</button></div></div>';
    $('bdB').onclick = showImport;
    $('bdPasteOk').onclick = function () { var res = C.parseText($('bdPasteTa').value); if (!res.items.length) return toast('没有识别到内容'); showEditor({ name: res.name || '粘贴导入', mode: res.mode || C.prefs.get().mode, items: res.items }, true, true); };
  }
  function showAiGen() {
    var r = root(), pf = C.prefs.get();
    r.innerHTML = '<div class="bd-page">' + pageTop('让 ' + esc(cname()) + ' 出题', 'bdB') + '<p class="bd-note">TA 会按自己的性格和你们的关系写卡片。生成后先预览，可以删改。</p>'
      + '<div class="bd-field"><label>模式</label><div class="bd-seg" id="bdGM"><button data-m="love" class="' + (pf.mode === 'love' ? 'on' : '') + '"><b>恋爱模式</b></button><button data-m="game" class="' + (pf.mode === 'game' ? 'on' : '') + '"><b>游戏模式</b></button></div></div>'
      + '<div class="bd-field"><label>想要的主题（选填）</label><input class="bd-in" id="bdGT" maxlength="40" placeholder="比如：异地、深夜聊天、第一次见面、搞笑"></div>'
      + '<div class="bd-field"><label>数量</label><div class="bd-seg three" id="bdGN"><button data-n="12">12 张</button><button data-n="24" class="on">24 张</button><button data-n="36">36 张</button></div></div>'
      + '<div id="bdGMsg" class="bd-note"></div><div class="bd-actions"><button class="bd-primary" id="bdGGo">开始出题</button></div></div>';
    var mode = pf.mode, num = 24;
    $('bdB').onclick = showPacks;
    $('bdGM').onclick = function (e) { var t = e.target.closest('[data-m]'); if (!t) return; mode = t.dataset.m; this.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === t); }); };
    $('bdGN').onclick = function (e) { var t = e.target.closest('[data-n]'); if (!t) return; num = +t.dataset.n; this.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b === t); }); };
    $('bdGGo').onclick = async function () {
      var btn = this, msg = $('bdGMsg'), theme = $('bdGT').value.trim();
      if (typeof callPersona !== 'function' || typeof API_KEY === 'undefined' || !API_KEY) { msg.className = 'bd-note bad'; msg.textContent = '还没有配置接口，没法让 TA 出题。先在设置里填好接口。'; return; }
      btn.disabled = true; msg.className = 'bd-note'; msg.textContent = cname() + ' 正在想题目…';
      var task = '请你以自己的性格、说话方式和与 user 的关系，为「心动棋盘」写 ' + num + ' 张卡片，模式：' + (mode === 'love' ? '恋爱模式（重在互相了解和亲近，分寸遵循你的人设，不要强行肉麻）' : '游戏模式（重在好玩、互相较劲，可以嘴硬和吐槽，但别伤人）') + '。' + (theme ? '主题偏向：' + theme + '。' : '')
        + '只输出 JSON 数组，不要任何解释。每项形如 {"t":"类型","x":"内容","s":"格子上显示的短标签，2-5 个字"}，t 只能是 talk（聊聊）、truth（真心话）、dare（大冒险）、hug（' + (mode === 'love' ? '抱抱' : '奖励') + '）、kiss（' + (mode === 'love' ? '亲亲' : '击掌') + '）、ask（指定提问）。聊聊约占一半，其余类型各有几张；内容是对着 user 说的一句话或一个要求，具体、简短（40 字以内），不要重复，不要写需要见面才能做的事。';
      try {
        var text = await callPersona(charId(), task, 1.0), res = typeof parseJSONLoose === 'function' ? C.fromJSON(parseJSONLoose(text) || []) : { items: [] };
        if (!res.items.length) res = C.parseText(text);
        if (res.items.length < 4) throw new Error('这次没生成出可用的卡片，再试一次');
        showEditor({ name: cname() + ' 出的题', mode: mode, items: res.items }, true, true);
      } catch (e) { btn.disabled = false; msg.className = 'bd-note bad'; msg.textContent = '出题失败：' + (e && e.message ? e.message : '请稍后再试'); }
    };
  }

  /* ================= 开局 ================= */
  function newGame() {
    var pf = C.prefs.get(), pack = C.packs.get(pf.packId) || C.BUILTIN.filter(function (b) { return b.mode === pf.mode; })[0];
    cleanup(); var a = $('flightApp'); if (a) a.classList.add('bd-active');
    st = { id: 'bd_' + Date.now().toString(36), startedAt: Date.now(), mode: pf.mode, packName: pack.name, len: pf.len, cells: C.buildCells({ mode: pf.mode, items: pack.items }, pf.len), pos: { user: 0, ai: 0 }, turn: 'user', last: 0, extra: false, vis: {}, log: [], cards: [], rounds: 0, pending: null, status: 'playing', charName: cname() };
    addLog('sys', modeName(pf.mode) + ' · ' + pack.name + '。先走到终点的人，可以向对方许一个小愿望。', true);
    persist(); showGame(); opening();
  }

  /* ================= 棋局界面 ================= */
  /* ---------- 小贴纸：自己画的可爱小图案，只做装饰 ---------- */
  var HEART_S = 'M0 4.200C-6.500-.6-5.500-6.200-2.300-6.200-1-6.200 0-5.200 0-4 0-5.200 1-6.200 2.300-6.200 5.500-6.200 6.500-.6 0 4.200z';
  var DEC = {
    bear: function (x, y, s) { var e = 'fill="#f3cfae" stroke="#c99a7a" stroke-width="1.6"'; return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><circle cx="-13" cy="-12" r="6.500" ' + e + '/><circle cx="13" cy="-12" r="6.500" ' + e + '/><circle cx="-13" cy="-12" r="3" fill="#f7a8b8"/><circle cx="13" cy="-12" r="3" fill="#f7a8b8"/><circle r="17" fill="#f8dcc2" stroke="#c99a7a" stroke-width="1.8"/><ellipse cy="5" rx="7" ry="5.400" fill="#fff3e6"/><circle cx="-6.500" cy="-2" r="1.900" fill="#6b4a45"/><circle cx="6.500" cy="-2" r="1.900" fill="#6b4a45"/><ellipse cy="3.400" rx="2.600" ry="1.900" fill="#6b4a45"/><path d="M-2.600 7.200q2.600 2.200 5.200 0" fill="none" stroke="#6b4a45" stroke-width="1.300" stroke-linecap="round"/><ellipse cx="-11" cy="4" rx="3.400" ry="2.200" fill="#ffb3c1" opacity=".85"/><ellipse cx="11" cy="4" rx="3.400" ry="2.200" fill="#ffb3c1" opacity=".85"/></g>'; },
    bunny: function (x, y, s) { var e = 'fill="#fff" stroke="#d3b3c4" stroke-width="1.6"'; return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><ellipse cx="-8" cy="-21" rx="5" ry="12" transform="rotate(-8 -8 -21)" ' + e + '/><ellipse cx="8" cy="-21" rx="5" ry="12" transform="rotate(8 8 -21)" ' + e + '/><ellipse cx="-8" cy="-21" rx="2.300" ry="8" transform="rotate(-8 -8 -21)" fill="#ffc6d6"/><ellipse cx="8" cy="-21" rx="2.300" ry="8" transform="rotate(8 8 -21)" fill="#ffc6d6"/><circle r="16" ' + e + '/><circle cx="-6" cy="-1" r="1.800" fill="#6b4a5a"/><circle cx="6" cy="-1" r="1.800" fill="#6b4a5a"/><path d="M-1.800 3.200h3.600l-1.800 2.200z" fill="#f58aa8"/><path d="M0 5.400v1.600M0 7q-2 2-3.600 .8M0 7q2 2 3.600 .8" fill="none" stroke="#6b4a5a" stroke-width="1.100" stroke-linecap="round"/><ellipse cx="-10.500" cy="4.500" rx="3.300" ry="2.100" fill="#ffc0d0" opacity=".9"/><ellipse cx="10.500" cy="4.500" rx="3.300" ry="2.100" fill="#ffc0d0" opacity=".9"/></g>'; },
    cat: function (x, y, s) { var e = 'fill="#fff6ea" stroke="#d9b48c" stroke-width="1.6" stroke-linejoin="round"'; return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-16-6L-14-20 -3-12z" ' + e + '/><path d="M16-6L14-20 3-12z" ' + e + '/><path d="M-13-9.500L-12.400-16 -7-12.500z" fill="#ffc6d6"/><path d="M13-9.500L12.400-16 7-12.500z" fill="#ffc6d6"/><ellipse rx="18" ry="15.500" ' + e + '/><path d="M-7-12.500q-1 4 1 6M0-14q-0.500 3.500 0 6M7-12.500q1 4-1 6" fill="none" stroke="#f0b27a" stroke-width="2" stroke-linecap="round"/><circle cx="-7" cy="0" r="1.800" fill="#6b4a45"/><circle cx="7" cy="0" r="1.800" fill="#6b4a45"/><path d="M-1.600 3.600h3.200l-1.600 1.900z" fill="#f58aa8"/><path d="M-1.600 6.400q1.600 1.700 3.200 0" fill="none" stroke="#6b4a45" stroke-width="1.100" stroke-linecap="round"/><path d="M-12 2.600l-7-1.200M-12 5l-7 1.800M12 2.600l7-1.200M12 5l7 1.800" stroke="#d9b48c" stroke-width="1" stroke-linecap="round"/><ellipse cx="-11" cy="5" rx="3" ry="2" fill="#ffc0d0" opacity=".85"/><ellipse cx="11" cy="5" rx="3" ry="2" fill="#ffc0d0" opacity=".85"/></g>'; },
    berry: function (x, y, s) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M0 15C-14 6-15-5-9-9c3-2 7-1 9 1 2-2 6-3 9-1 6 4 5 15-9 24z" fill="#ff8aa3" stroke="#e0607f" stroke-width="1.600" stroke-linejoin="round"/><path d="M-9-9L-4-14 0-10 4-14 9-9 0-7z" fill="#8fd19e" stroke="#5fae75" stroke-width="1.300" stroke-linejoin="round"/><g fill="#fff3d6"><ellipse cx="-5" cy="-1" rx="1" ry="1.600"/><ellipse cx="3" cy="-2" rx="1" ry="1.600"/><ellipse cx="-1" cy="4" rx="1" ry="1.600"/><ellipse cx="6" cy="4" rx="1" ry="1.600"/><ellipse cx="-6" cy="7" rx="1" ry="1.600"/></g></g>'; },
    star: function (x, y, s, f) { return '<path d="' + ICON.goal + '" fill="' + (f || '#ffe38a') + '" stroke="#fff" stroke-width="1.400" stroke-linejoin="round" transform="translate(' + x + ' ' + y + ') scale(' + s + ') translate(-12 -11.600)"/>'; },
    spark: function (x, y, s, f) { return '<path d="M0-8Q1 -1 8 0 1 1 0 8-1 1-8 0-1-1 0-8z" fill="' + (f || '#fff') + '" transform="translate(' + x + ' ' + y + ') scale(' + s + ')"/>'; },
    heart: function (x, y, s, f) { return '<path d="' + HEART_S + '" fill="' + (f || '#ffa9c0') + '" stroke="#fff" stroke-width="1.200" transform="translate(' + x + ' ' + y + ') scale(' + s + ')"/>'; },
    cloud: function (x, y, s) { return '<path d="M-14 6a7 7 0 0 1 2-13.600A9 9 0 0 1 5-9a7.500 7.500 0 0 1 11 6.500A5 5 0 0 1 15 6z" fill="#fff" opacity=".9" transform="translate(' + x + ' ' + y + ') scale(' + s + ')"/>'; },
    clover: function (x, y, s) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="#aee0b8" stroke="#fff" stroke-width="1.200"><circle cx="-4" cy="-1" r="4.400"/><circle cx="4" cy="-1" r="4.400"/><circle cy="-6" r="4.400"/><circle cy="4" r="4.400"/><path d="M0 4Q1 10 5 13" fill="none" stroke="#8fcf9e" stroke-width="1.800" stroke-linecap="round"/></g>'; }
  };
  function decor(L) {
    var g = L.goal, cx = g.x, cy = g.y, iw = (L.cols - 2) * (L.cw + 7) / 2, ih = (L.rows - 2) * (L.ch + 7) / 2, ax = Math.min(iw - 22, 78), ay = Math.min(ih - 26, 96);
    return DEC.cloud(cx - ax + 8, cy - ay - 6, .85) + DEC.cloud(cx + ax - 8, cy - ay + 6, .75) + DEC.spark(cx - 40, cy - 52, .9) + DEC.spark(cx + 46, cy - 40, .75)
      + DEC.bunny(cx - ax + 6, cy + ay - 8, .85) + DEC.cat(cx + ax - 6, cy + ay - 10, .82) + DEC.berry(cx - ax + 12, cy - 18, .72) + DEC.bear(cx + ax - 12, cy - 22, .72)
      + DEC.heart(cx - 34, cy + 40, .8) + DEC.heart(cx + 36, cy + 34, .65, '#c9b8f5') + DEC.clover(cx, cy + ay + 2, .8)
      + '<text x="' + cx + '" y="' + (cy + 58) + '" text-anchor="middle" class="bd-kao">( ´ ▽ ` )</text>';
  }
  /* ---------- 格子形状：每种卡一个小贴纸外形 ---------- */
  function pRound(w, h, r) { var x = -w / 2, y = -h / 2; return 'M' + (x + r) + ' ' + y + 'H' + (x + w - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + w) + ' ' + (y + r) + 'V' + (y + h - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + w - r) + ' ' + (y + h) + 'H' + (x + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + x + ' ' + (y + h - r) + 'V' + (y + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + r) + ' ' + y + 'Z'; }
  function pScallop(w, h) {
    w -= 5; h -= 5; var x = -w / 2, y = -h / 2, nx = Math.max(3, Math.round(w / 11)), ny = Math.max(2, Math.round(h / 11)), sx = w / nx, sy = h / ny, d = 'M' + x.toFixed(1) + ' ' + y.toFixed(1), i;
    for (i = 1; i <= nx; i++) d += 'A' + (sx / 2).toFixed(1) + ' ' + (sx / 2).toFixed(1) + ' 0 0 1 ' + (x + sx * i).toFixed(1) + ' ' + y.toFixed(1);
    for (i = 1; i <= ny; i++) d += 'A' + (sy / 2).toFixed(1) + ' ' + (sy / 2).toFixed(1) + ' 0 0 1 ' + (x + w).toFixed(1) + ' ' + (y + sy * i).toFixed(1);
    for (i = 1; i <= nx; i++) d += 'A' + (sx / 2).toFixed(1) + ' ' + (sx / 2).toFixed(1) + ' 0 0 1 ' + (x + w - sx * i).toFixed(1) + ' ' + (y + h).toFixed(1);
    for (i = 1; i <= ny; i++) d += 'A' + (sy / 2).toFixed(1) + ' ' + (sy / 2).toFixed(1) + ' 0 0 1 ' + x.toFixed(1) + ' ' + (y + h - sy * i).toFixed(1);
    return d + 'Z';
  }
  function pBubble(w, h) { var x = -w / 2, y = -h / 2, r = 9; return 'M' + (x + r) + ' ' + y + 'H' + (x + w - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + w) + ' ' + (y + r) + 'V' + (y + h - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + w - r) + ' ' + (y + h) + 'H' + (x + 20) + 'L' + (x + 9) + ' ' + (y + h + 6.5) + 'L' + (x + 10.5) + ' ' + (y + h) + 'H' + (x + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + x + ' ' + (y + h - r) + 'V' + (y + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + r) + ' ' + y + 'Z'; }
  function pTicket(w, h) { var x = -w / 2, y = -h / 2, r = 7, n = 4.2; return 'M' + (x + r) + ' ' + y + 'H' + (x + w - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + w) + ' ' + (y + r) + 'V' + (-n) + 'A' + n + ' ' + n + ' 0 0 0 ' + (x + w) + ' ' + n + 'V' + (y + h - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + w - r) + ' ' + (y + h) + 'H' + (x + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + x + ' ' + (y + h - r) + 'V' + n + 'A' + n + ' ' + n + ' 0 0 0 ' + x + ' ' + (-n) + 'V' + (y + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + r) + ' ' + y + 'Z'; }
  function pArrow(w, h, dir) { var x = -w / 2, y = -h / 2, k = 9; return dir > 0 ? 'M' + x + ' ' + y + 'H' + (x + w - k) + 'L' + (x + w) + ' 0L' + (x + w - k) + ' ' + (y + h) + 'H' + x + 'Z' : 'M' + (x + k) + ' ' + y + 'H' + (x + w) + 'V' + (y + h) + 'H' + (x + k) + 'L' + x + ' 0Z'; }
  var SHAPE = { talk: 'bubble', truth: 'cloud', dare: 'ticket', hug: 'pill', kiss: 'cloud', ask: 'bubble', fwd: 'arrowR', back: 'arrowL', again: 'pill', start: 'cloud' };
  function shapePath(kind, w, h) {
    return kind === 'bubble' ? pBubble(w, h - 4) : kind === 'cloud' ? pScallop(w, h) : kind === 'ticket' ? pTicket(w, h) : kind === 'arrowR' ? pArrow(w, h, 1) : kind === 'arrowL' ? pArrow(w, h, -1) : pRound(w, h, h / 2.2);
  }
  function labelSVG(cell, L) {
    var cwv = L.cw, fs = cwv >= 58 ? 12.5 : cwv >= 50 ? 11.5 : 10.5, per = Math.max(2, Math.floor((cwv - 10) / fs)), lines = C.splitLabel(C.cellLabel(cell), per), lh = fs * 1.16, m = C.META[cell.t], tx = cell.t === 'start' ? '#b3456b' : (m ? m.tx : '#7a5a6c');
    var y0 = (lines.length === 1 ? fs * 0.36 : -lh / 2 + fs * 0.36) + 1.2, out = '<text text-anchor="middle" class="bd-ct" font-size="' + fs + '" fill="' + tx + '" transform="rotate(-2)">';
    lines.forEach(function (ln, k) { out += '<tspan x="0" y="' + (y0 + k * lh).toFixed(1) + '">' + esc(ln) + '</tspan>'; });
    return out + '</text>';
  }
  function boardSVG() {
    var L = layoutCache = C.layout(st.len), n = st.len, cw = L.cw, ch = L.ch, VB = L.VB, d = '', i;
    d = C.heartOutline(L);
    var s = '<svg id="bdSvg" viewBox="0 0 ' + VB.w + ' ' + VB.h + '" xmlns="' + NS + '" role="img" aria-label="爱心棋盘"><defs>'
      + '<radialGradient id="bdGoalG"><stop offset="0" stop-color="#fff6cf"/><stop offset="1" stop-color="#ffd978"/></radialGradient>'
      + '<pattern id="bdDots" width="13" height="13" patternUnits="userSpaceOnUse"><rect width="13" height="13" fill="#ffe8ef"/><circle cx="3.3" cy="3.3" r="1.5" fill="#fff"/><circle cx="9.8" cy="9.8" r="1.5" fill="#fff"/></pattern>'
      + '<pattern id="bdDots2" width="13" height="13" patternUnits="userSpaceOnUse"><rect width="13" height="13" fill="#f6eefc"/><circle cx="3.3" cy="3.3" r="1.5" fill="#fff"/><circle cx="9.8" cy="9.8" r="1.5" fill="#fff"/></pattern>'
      + [['bdStrF', '#d6f0da', '#c4e8ca'], ['bdStrB', '#ffe0cc', '#fbd0b4'], ['bdStrA', '#e8e8f6', '#d8d8ee']].map(function (q) { return '<pattern id="' + q[0] + '" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="' + q[1] + '"/><rect width="4" height="8" fill="' + q[2] + '"/></pattern>'; }).join('')
      + '<filter id="bdSh" x="-25%" y="-25%" width="150%" height="160%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.5" flood-color="#b0607e" flood-opacity=".26"/></filter></defs>'
      + '<path d="' + d + '" class="bd-pl-o" style="stroke-width:' + (ch + 26) + 'px"/>'
      + '<path d="' + d + '" class="bd-pl-i" style="stroke-width:' + (ch + 20) + 'px"/>'
      + '<path d="' + d + '" class="bd-pl-s" style="stroke-width:' + (ch + 10) + 'px"/>'
      + '<g class="bd-decor">' + decor(L) + '</g>'
      + '<path d="' + d + '" class="bd-trk-o" style="stroke-width:' + (ch + 12) + 'px"/><path d="' + d + '" class="bd-trk-i" style="stroke-width:' + (ch + 6) + 'px"/><path d="' + d + '" class="bd-trk-c"/>';
    for (i = 0; i < n; i++) {
      var c = L.cells[i], cell = st.cells[i], m = C.META[cell.t] || { c: '#ffe0e8', ed: '#f2bccb', ink: '#c0627f' };
      if (cell.t === 'goal') {
        s += '<g class="bd-cell goal" data-i="' + i + '" transform="translate(' + c.x.toFixed(1) + ' ' + c.y.toFixed(1) + ')"><circle r="31" class="bd-goal-pulse"/><path d="' + ICON.goal + '" fill="url(#bdGoalG)" stroke="#fff" stroke-width="1.100" stroke-linejoin="round" filter="url(#bdSh)" transform="scale(2.750) translate(-12 -11.700)"/><text y="5.600" text-anchor="middle" class="bd-goal-t">终点</text></g>';
        continue;
      }
      var fill = cell.t === 'start' ? '#ffd9e3' : cell.t === 'fwd' ? 'url(#bdStrF)' : cell.t === 'back' ? 'url(#bdStrB)' : cell.t === 'again' ? 'url(#bdStrA)' : m.c, edge = cell.t === 'start' ? '#f2a0b8' : m.ed, ink = cell.t === 'start' ? '#d9607f' : m.ink;
      var sp = shapePath(SHAPE[cell.t] || 'pill', cw, ch), ic = cell.t === 'start' ? ICON.start : ICON[cell.t];
      s += '<g class="bd-cell t-' + cell.t + '" data-i="' + i + '" transform="translate(' + c.x.toFixed(1) + ' ' + c.y.toFixed(1) + ')"><g class="bd-body" filter="url(#bdSh)">'
        + '<path d="' + sp + '" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>'
        + '<path d="' + sp + '" fill="' + fill + '" stroke="' + edge + '" stroke-width="1.100" stroke-linejoin="round"/>'
        + (SHAPE[cell.t] === 'cloud' || cell.t === 'fwd' || cell.t === 'back' ? '' : '<path d="' + pRound(cw - 9, ch - 9, 6) + '" class="bd-stitch"/>') + '</g>'
        + labelSVG(cell, L)
        + (ic ? '<g transform="translate(' + (-cw / 2 + 3) + ' ' + (-ch / 2 + 2) + ')"><circle r="6.300" fill="#fff" stroke="' + edge + '" stroke-width="1"/><path d="' + ic + '" fill="none" stroke="' + ink + '" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round" transform="scale(.36) translate(-12 -12)"/></g>' : '')
        + '<g transform="translate(' + (cw / 2 - 3) + ' ' + (-ch / 2 + 2) + ')"><g class="bd-stamp"><circle r="6.500" fill="#fff" stroke="#ffb3c8" stroke-width="1.200"/><path d="' + HEART_S + '" fill="#ff6f98" transform="translate(0 .4) scale(.85)"/></g></g></g>';
    }
    ['user', 'ai'].forEach(function (w) {
      var ini = w === 'user' ? '你' : esc(cname().slice(0, 1));
      s += '<g class="bd-tk ' + w + '" id="bdTk_' + w + '"><g transform="scale(.86)"><path d="M0 0C-8-8-11-12-11-17a11 11 0 0 1 22 0c0 5-3 9-11 17z" class="bd-pin"/><text x="0" y="-13" text-anchor="middle" class="bd-pin-t">' + ini + '</text></g></g>';
    });
    return s + '</svg>';
  }
  /* ---------- 线条小图标（不用 emoji） ---------- */
  var GP = {
    heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
    pat: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14.5c.9 1.2 2 1.8 3.5 1.8s2.6-.6 3.5-1.8M9 10h.01M15 10h.01',
    tea: 'M7 9h10l-1.2 10.5a1.5 1.5 0 0 1-1.5 1.3H9.7a1.5 1.5 0 0 1-1.5-1.3L7 9zM6 9h12M13 3.5 12 9',
    peek: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z',
    cheer: 'M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z',
    chat: 'M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6l-4 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
    down: 'M6 9l6 6 6-6'
  };
  function GI(k, sz) { return '<svg viewBox="0 0 24 24" width="' + sz + '" height="' + sz + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + GP[k] + '"/></svg>'; }
  /* 小动作：一点就发给 TA，TA 会按自己的性格回应，同时涨心动值 */
  var GEST = [['heart', '比心', '比了个心', '你隔着屏幕对 TA 比了个心'], ['pat', '摸摸头', '摸了摸 TA 的头', '你伸手摸了摸 TA 的头'], ['tea', '递奶茶', '递过去一杯热奶茶', '你给 TA 递了一杯热奶茶'], ['peek', '偷看你', '偷偷看了 TA 一眼', '你偷偷看了 TA 一眼，被发现了'], ['cheer', '加油', '给 TA 加油打气', '你给 TA 加油打气']];
  var gCool = 0, liveT = 0;
  function heartUp(n) {
    if (!st) return; var was = st.heart || 0; st.heart = Math.min(100, was + n);
    var f = $('bdMeterFill'), t = $('bdMeterN'); if (f) f.style.width = st.heart + '%'; if (t) t.textContent = st.heart;
    if (was < 100 && st.heart >= 100 && !st.heartFull) {
      st.heartFull = 1; addLog('sys', '心动值满格啦'); confetti();
      react('这一局你们的心动值满格了。请用你自己的性格，认真又自然地对 user 说一句只属于这一刻的话。', 'react');
    }
  }
  function gesture(k) {
    if (!st || st.status !== 'playing' || Date.now() < gCool) return; var q = GEST[k]; gCool = Date.now() + 4500;
    var bs = document.querySelectorAll('#bdGest .bd-g:not(.bd-g-chat)'); [].forEach.call(bs, function (b) { b.classList.add('cool'); }); setTimeout(function () { [].forEach.call(bs, function (b) { b.classList.remove('cool'); }); }, 4500);
    var w = $('bdWrap'); if (w) { var fl = document.createElement('div'); fl.className = 'bd-fly'; fl.innerHTML = GI(q[0], 34); w.appendChild(fl); setTimeout(function () { if (fl.parentNode) fl.parentNode.removeChild(fl); }, 1400); }
    addLog('sys', '你对 ' + cname() + q[2]); heartUp(4);
    react('user 做了一个小动作：' + q[3] + '。请用你自己的性格自然回应一句，不要写动作旁白和括号。', 'react');
  }
  function liveShow(e, dots) {
    var l = $('bdLive'); if (!l) return; clearTimeout(liveT);
    if (dots) { l.className = 'bd-live ta on'; l.innerHTML = '<span class="bd-av s">' + A().avatarHtml() + '</span><span class="bd-b"><i class="dots"><i></i><i></i><i></i></i></span>'; return; }
    if (e.who === 'sys') { l.className = 'bd-live sys on'; l.textContent = e.text; }
    else if (e.who === 'user') { l.className = 'bd-live me on'; l.innerHTML = '<span class="bd-b">' + esc(e.text) + '</span>'; }
    else { l.className = 'bd-live ta on'; l.innerHTML = '<span class="bd-av s">' + A().avatarHtml() + '</span><span class="bd-b">' + esc(e.text) + '</span>'; }
  }
  function chatOpen(on) { var c = $('bdChat'); if (!c) return; c.classList.toggle('open', !!on); var b = $('bdChatBtn'); if (b && on) b.classList.remove('dot'); if (on) { var f = $('bdFeed'); if (f) f.scrollTop = f.scrollHeight; } }
  function showGame() {
    var r = root(), a = $('flightApp'); if (a) a.classList.add('bd-active');
    r.innerHTML = '<div class="bd-page bd-game" id="bdGame" data-mode="' + st.mode + '">'
      + '<div class="bd-top"><button class="bd-back" id="bdLeave">‹ 暂离</button><b>' + modeName(st.mode) + '</b><button class="bd-link" id="bdHist">记录</button></div>'
      + '<div class="bd-score"><div class="bd-pl you" id="bdPu"><span class="bd-av">你</span><div><b>你</b><small id="bdPuS"></small></div></div><div class="bd-vs">' + icon('truth', '', 16) + '</div><div class="bd-pl ta" id="bdPt"><span class="bd-av">' + A().avatarHtml() + '</span><div><b>' + esc(cname()) + '</b><small id="bdPtS"></small></div></div></div>'
      + '<div class="bd-meter" title="心动值"><span class="bd-mi">' + GI('heart', 14) + '</span><small>心动值</small><i><b id="bdMeterFill"></b></i><em id="bdMeterN">0</em></div>'
      + '<div class="bd-boardwrap" id="bdWrap">' + boardSVG() + '<div class="bd-peek hidden" id="bdPeek"></div></div>'
      + '<button class="bd-live" id="bdLive" type="button"></button>'
      + '<div class="bd-legend">' + ['talk', 'truth', 'dare', 'hug', 'kiss', 'ask', 'fwd', 'back', 'again'].map(function (t) { return '<span style="--c:' + C.META[t].c + ';--i:' + C.META[t].ink + '">' + icon(t, '', 12) + C.typeName(t, st.mode) + '</span>'; }).join('') + '</div>'
      + '<div class="bd-gest" id="bdGest">' + GEST.map(function (q, k) { return '<button class="bd-g" data-k="' + k + '" type="button">' + GI(q[0], 20) + '<small>' + q[1] + '</small></button>'; }).join('') + '<button class="bd-g bd-g-chat" id="bdChatBtn" type="button">' + GI('chat', 20) + '<small>聊天</small></button></div>'
      + '<div class="bd-dock" id="bdDock"><div class="bd-die" id="bdDie"></div><div class="bd-dock-copy"><b id="bdTitle"></b><small id="bdSub"></small></div><button class="bd-primary bd-roll" id="bdRoll">掷骰子</button></div>'
      + '<div class="bd-chat" id="bdChat"><div class="bd-chat-h"><b>和 ' + esc(cname()) + ' 聊聊</b><button id="bdChatX" type="button" aria-label="收起">' + GI('down', 18) + '</button></div><section class="bd-feed" id="bdFeed"></section>'
      + '<div class="bd-say"><input id="bdSay" maxlength="120" placeholder="对 ' + esc(cname()) + ' 说点什么…"><button id="bdSend" aria-label="发送">' + uic('send', 18) + '</button></div></div></div>';
    ['user', 'ai'].forEach(function (w) { tk[w] = $('bdTk_' + w); });
    cellEls = [].slice.call(r.querySelectorAll('.bd-cell'));
    Object.keys(st.vis).forEach(function (k) { if (cellEls[+k]) cellEls[+k].classList.add('vis'); });
    place('user', true); place('ai', true);
    st.log.slice(-30).forEach(function (e) { feedAdd(e); });
    setDie(st.last || 1); sync();
    $('bdLeave').onclick = function () { persist(); exit(); };
    $('bdHist').onclick = function () { persist(); showHistory(true); };
    $('bdRoll').onclick = function () { if (!busy && st.turn === 'user' && st.status === 'playing') roll('user', gen); };
    $('bdLive').className = 'bd-live'; heartUp(0); (function () { var f = $('bdMeterFill'); if (f) f.style.width = (st.heart || 0) + '%'; var t = $('bdMeterN'); if (t) t.textContent = st.heart || 0; })();
    [].forEach.call(document.querySelectorAll('#bdGest .bd-g:not(.bd-g-chat)'), function (b) { b.onclick = function () { gesture(+b.dataset.k); }; });
    $('bdChatBtn').onclick = function () { chatOpen(!$('bdChat').classList.contains('open')); }; $('bdChatX').onclick = function () { chatOpen(false); }; $('bdLive').onclick = function () { chatOpen(true); };
    $('bdSend').onclick = userChat; $('bdSay').addEventListener('keydown', function (e) { if (e.key === 'Enter') userChat(); });
    $('bdWrap').addEventListener('click', function (e) { var c = e.target.closest && e.target.closest('.bd-cell'); if (c) peek(+c.dataset.i); });
    var g = gen;
    if (st.status === 'playing') {
      if (st.pending) { busy = true; sync(); setTimeout(function () { if (alive(g)) handleLand(st.pending.side, st.pending.i, g); }, 300); }
      else if (st.turn === 'ai') { busy = true; sync(); setTimeout(function () { if (alive(g)) aiTurn(g); }, 500); }
    }
  }
  function peek(i) {
    var el = $('bdPeek'), cell = st.cells[i]; if (!el || !cell) return;
    var L = layoutCache, c = L.cells[i];
    el.innerHTML = '<b>第 ' + i + ' 格 · ' + (cell.t === 'start' ? '出发' : cell.t === 'goal' ? '终点' : C.typeName(cell.t, st.mode)) + (st.vis[i] ? ' · 已走过' : '') + '</b><span>' + esc(cell.t === 'start' ? '从这里出发，先走到终点的人可以许愿。' : cell.t === 'goal' ? '先走到这里的人赢得一个小愿望。' : cell.t === 'again' && !cell.x ? '再来一次：多掷一回骰子。' : cell.x) + '</span>';
    el.classList.remove('hidden');
    var wrap = $('bdWrap'), w = wrap.clientWidth, h = wrap.clientHeight, sc = Math.min(w / L.VB.w, h / L.VB.h), px = (w - L.VB.w * sc) / 2 + c.x * sc, py = (h - L.VB.h * sc) / 2 + c.y * sc;
    el.style.left = Math.max(8, Math.min(w - el.offsetWidth - 8, px - el.offsetWidth / 2)) + 'px'; el.style.top = Math.max(4, py - el.offsetHeight - L.ch * sc * 0.6 - 6) + 'px';
    clearTimeout(peek.t); peek.t = setTimeout(function () { el.classList.add('hidden'); }, 3200);
  }
  function place(w, instant) {
    var L = layoutCache; if (!L) return;
    var same = st.pos.user === st.pos.ai;
    ['user', 'ai'].forEach(function (k) {
      var el = tk[k], c = L.cells[st.pos[k]]; if (!el || !c) return;
      var dx = same ? (k === 'user' ? -8 : 8) : 0, dy = c === L.goal ? 4 : -L.ch / 2 + 9;
      if (instant) el.style.transition = 'none';
      el.style.transform = 'translate(' + (c.x + dx).toFixed(1) + 'px,' + (c.y + dy).toFixed(1) + 'px)';
      if (instant) { void el.getBoundingClientRect(); el.style.transition = ''; }
    });
  }
  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function setDie(v) { var d = $('bdDie'); if (!d) return; d.dataset.v = v; var on = PIPS[v] || [], h = ''; for (var i = 0; i < 9; i++) h += '<i' + (on.indexOf(i) >= 0 ? ' class="on"' : '') + '></i>'; d.innerHTML = h; }
  async function dieRoll(side, n, g) {
    var d = $('bdDie'); if (!d) return; d.classList.add('rolling'); d.dataset.who = side;
    for (var i = 0; i < 9; i++) { setDie(1 + Math.floor(Math.random() * 6)); await sleep(70); if (!alive(g)) return; }
    setDie(n); d.classList.remove('rolling');
  }
  function sync() {
    if (!$('bdGame')) return;
    var u = st.turn === 'user', who = st.status !== 'playing' ? '' : u ? 'user' : 'ai', total = st.len - 1;
    $('bdPu').classList.toggle('act', who === 'user'); $('bdPt').classList.toggle('act', who === 'ai');
    $('bdPuS').textContent = st.pos.user >= total ? '已到终点' : '第 ' + st.pos.user + ' / ' + total + ' 格'; $('bdPtS').textContent = st.pos.ai >= total ? '已到终点' : '第 ' + st.pos.ai + ' / ' + total + ' 格';
    var t = $('bdTitle'), s = $('bdSub'), b = $('bdRoll');
    if (st.status !== 'playing') { t.textContent = '棋局结束'; s.textContent = ''; }
    else if (!u) { t.textContent = cname() + ' 的回合'; s.textContent = busy ? 'TA 正在行动…' : '等一下 TA'; }
    else if (busy) { t.textContent = '先完成这一步'; s.textContent = '走完卡片就轮到下一位'; }
    else { t.textContent = st.extra ? '再来一次' : '轮到你了'; s.textContent = '点掷骰子，走到哪格就抽哪张卡'; }
    b.disabled = busy || !u || st.status !== 'playing'; b.textContent = u ? '掷骰子' : '等待中';
  }

  /* ================= 聊天流 ================= */
  function feedAdd(e) {
    var f = $('bdFeed'); if (!f) return;
    var el = document.createElement('div');
    if (e.who === 'sys') { el.className = 'bd-log sys'; el.textContent = e.text; }
    else if (e.who === 'user') { el.className = 'bd-log me'; el.innerHTML = '<span class="bd-b">' + esc(e.text) + '</span>'; }
    else { el.className = 'bd-log ta'; el.innerHTML = '<span class="bd-av s">' + A().avatarHtml() + '</span><span class="bd-b">' + esc(e.text) + '</span>'; }
    if (typingEl && typingEl.parentNode === f) f.insertBefore(el, typingEl); else f.appendChild(el);
    f.scrollTop = f.scrollHeight; liveShow(e);
    var cb = $('bdChat'), bt = $('bdChatBtn'); if (e.who === 'ai' && bt && cb && !cb.classList.contains('open')) bt.classList.add('dot');
  }
  function addLog(who, text, silent) { if (!st) return; var e = { ts: Date.now(), who: who, text: String(text) }; st.log.push(e); if (st.log.length > 80) st.log = st.log.slice(-80); if (!silent || $('bdFeed')) feedAdd(e); }
  function setTyping(on) {
    var f = $('bdFeed'); if (!f) return;
    if (on) { if (!typingEl) { typingEl = document.createElement('div'); typingEl.className = 'bd-log ta typing'; typingEl.innerHTML = '<span class="bd-av s">' + A().avatarHtml() + '</span><span class="bd-b"><i></i><i></i><i></i></span>'; } f.appendChild(typingEl); f.scrollTop = f.scrollHeight; liveShow(null, true); }
    else if (typingEl) { if (typingEl.parentNode) typingEl.parentNode.removeChild(typingEl); typingEl = null; }
  }
  function toast(t) { try { if (typeof uiAlert === 'function') { uiAlert(t, 1800); return; } } catch (e) { } var el = $('uiToast'); if (el) { el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('show'); }, 1800); } }

  /* ================= 角色回应 ================= */
  function ctx() {
    var d = A().readStore(), long = (d.longMemories || []).slice().sort(function (a, b) { return (b.priority || 1) - (a.priority || 1) || (b.ts || 0) - (a.ts || 0); }).slice(0, 10).map(function (m) { return '[' + (m.kind || '记忆') + '] ' + m.text; }).join('\n') || '暂无',
      mem = (d.memories || []).slice(-8).map(function (m) { return m.text; }).join('；') || '暂无',
      recent = (st ? st.log : []).slice(-10).map(function (e) { return (e.who === 'user' ? 'user' : e.who === 'ai' ? 'char' : '旁白') + '：' + e.text; }).join('\n') || '刚开局';
    return { long: long, mem: mem, recent: recent };
  }
  async function say(task) {
    if (typeof callPersona !== 'function' || typeof API_KEY === 'undefined' || !API_KEY || !charId()) return '';
    var x = ctx(), total = st.len - 1;
    var ins = '你正在和 user 玩「心动棋盘」：一张圆角方形赛道的双人互动棋，轮流掷骰、走到格子就抽一张卡（聊聊 / 真心话 / 大冒险 / 抱抱 / 亲亲 / 指定提问），先到终点的人可以向对方许一个小愿望。'
      + (st.mode === 'love' ? '现在是恋爱模式：重在互相了解和亲近，但分寸、称呼和亲密程度完全以你的人设和你们现有的关系为准。' : '现在是游戏模式：重在好玩和互相较劲，可以耍赖、嘴硬、吐槽，但别真的伤人。')
      + '人设优先级最高：必须遵循系统提供的角色卡、世界书、既有关系、说话方式和禁忌；不为了气氛强行撒娇、告白或吃醋；不替 user 说话、不编造 user 的回答；不声称棋盘上没发生的事，不改动规则和点数；不写动作旁白和括号，不用 markdown。'
      + '\n【长期记忆】\n' + x.long + '\n【近期共同事件】' + x.mem + '\n【本局最近发生】\n' + x.recent
      + '\n【棋局】你在第 ' + st.pos.ai + ' 格，user 在第 ' + st.pos.user + ' 格，终点是第 ' + total + ' 格。\n【这一刻】' + task;
    try { var t = String(await callPersona(charId(), ins, 0.95) || '').trim().replace(/^['"「“]|['"」”]$/g, ''); t = t.replace(new RegExp('^' + cname().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[:：]\\s*'), ''); return t.slice(0, 400); } catch (e) { return ''; }
  }
  /* 不挡住回合的小反应：说完就好，不用等 */
  function react(task, kind) {
    var g = gen; setTyping(true);
    say(task + ' 回复 1 句，不超过 40 个字。').then(function (t) { if (!alive(g)) return; setTyping(false); addLog('ai', t || C.fb(kind || 'react')); persist(); });
  }
  function opening() { react('新一局刚开始，请以你自己的性格主动说一句开场，带一点游戏心态，不要通用的甜言蜜语。', 'react'); }
  async function userChat() {
    var inp = $('bdSay'); if (!inp) return; var text = inp.value.trim(); if (!text || userChat.b) return;
    userChat.b = true; inp.value = ''; addLog('user', text); var g = gen; setTyping(true);
    var t = await say('user 刚刚对你说：“' + text + '”。请自然接话，回应具体内容；不要把话题强行拉回游戏，也不要重复 user 的原话。回复 1-2 句。');
    userChat.b = false; if (!alive(g)) return; setTyping(false); addLog('ai', t || C.fb('chat')); persist();
  }

  /* ================= 回合流程 ================= */
  function who(side) { return side === 'user' ? '你' : cname(); }
  async function roll(side, g) {
    busy = true; sync();
    var n = 1 + Math.floor(Math.random() * 6);
    await dieRoll(side, n, g); if (!alive(g)) return;
    st.last = n; st.rounds++; addLog('sys', who(side) + ' 掷出了 ' + n + ' 点');
    var from = st.pos[side], other = st.pos[side === 'user' ? 'ai' : 'user'];
    await moveBy(side, n, g); if (!alive(g)) return;
    if (st.pos[side] >= st.len - 1) return finish(side, g);
    var passed = from < other && st.pos[side] > other;
    if (passed) addLog('sys', who(side) + ' 超过了对方');
    st.pending = { side: side, i: st.pos[side] }; persist();
    await handleLand(side, st.pos[side], g);
  }
  async function stepTo(side, to, ms, g) {
    var dir = to > st.pos[side] ? 1 : -1;
    while (st.pos[side] !== to) { st.pos[side] += dir; place(side); sync(); await sleep(ms); if (!alive(g)) return; }
  }
  async function moveBy(side, n, g) { var to = Math.min(st.len - 1, st.pos[side] + n); await stepTo(side, to, 240, g); }
  function mark(i) { if (!st.vis[i]) heartUp(3); st.vis[i] = 1; if (cellEls[i]) cellEls[i].classList.add('vis'); }
  async function handleLand(side, i, g) {
    var cell = st.cells[i], t = cell.t, pen = 0;
    if (t === 'start') { st.pending = null; return endTurn(side, g, false); }
    if (t === 'fwd' || t === 'back') {
      var n = cell.n || 2, to = t === 'fwd' ? Math.min(st.len - 1, i + n) : Math.max(0, i - n);
      addLog('sys', who(side) + ' 踩到了「' + (t === 'fwd' ? '前进 ' : '后退 ') + n + ' 格」'); mark(i); await sleep(450); if (!alive(g)) return;
      await stepTo(side, to, 190, g); if (!alive(g)) return;
      st.pending = null; persist();
      if (st.pos[side] >= st.len - 1) return finish(side, g);
      react(who(side) + ' 踩到了' + (t === 'fwd' ? '前进' : '后退') + n + '格，' + (t === 'fwd' ? '往前' : '往后') + '走了。请' + (side === 'ai' ? '对这个结果' : '对 user 的这一步') + '给一句反应。', 'react');
      return endTurn(side, g, false);
    }
    if (t === 'again') {
      mark(i); st.pending = null; addLog('sys', who(side) + ' 抽到「再来一次」，可以再掷一次'); persist();
      react(who(side) + ' 抽到了再来一次，可以多掷一回。请给一句反应。', 'react');
      return endTurn(side, g, true);
    }
    var rec = await runCard(side, cell, i, g); if (!alive(g)) return;
    mark(i); st.cards.push(rec); st.pending = null;
    if (rec.penalty) { addLog('sys', who(side) + ' 后退 ' + rec.penalty + ' 格'); await sleep(250); await stepTo(side, Math.max(0, st.pos[side] - rec.penalty), 190, g); if (!alive(g)) return; }
    persist();
    return endTurn(side, g, false);
  }
  function endTurn(side, g, again) {
    if (!alive(g)) return;
    st.extra = !!again; st.turn = again ? side : (side === 'user' ? 'ai' : 'user'); busy = false; persist(); sync();
    if (st.turn === 'ai') { busy = true; sync(); setTimeout(function () { if (alive(g)) aiTurn(g); }, 700); }
  }
  async function aiTurn(g) { if (!alive(g) || st.status !== 'playing') return; busy = true; st.turn = 'ai'; sync(); await sleep(500); if (!alive(g)) return; await roll('ai', g); }

  /* ================= 卡片弹层 ================= */
  function openSheet(o) {
    if (sheetEl && sheetEl.parentNode) sheetEl.parentNode.removeChild(sheetEl);
    var host = $('flightApp') || document.body, el = document.createElement('div'); el.className = 'bd-mask';
    var m = C.META[o.t] || C.META.talk, mode = st ? st.mode : 'love';
    var tag = o.side === 'sys' ? '' : '<span class="bd-who ' + o.side + '">' + (o.side === 'user' ? '你抽到的' : esc(cname()) + ' 抽到的') + '</span>';
    el.innerHTML = '<div class="bd-sheet" style="--c:' + m.c + ';--i:' + m.ink + '"><div class="bd-sheet-h"><span class="bd-sheet-ic">' + icon(o.t, '', 22) + '</span><div><small>' + tag + '</small><b>' + esc(o.name) + '</b></div></div><p class="bd-prompt">' + esc(o.prompt) + '</p><div class="bd-sheet-b"></div><div class="bd-sheet-f"></div></div>';
    host.appendChild(el); sheetEl = el;
    var sh = { el: el, body: el.querySelector('.bd-sheet-b'), foot: el.querySelector('.bd-sheet-f'), close: function () { if (el.parentNode) el.parentNode.removeChild(el); if (sheetEl === el) sheetEl = null; } };
    requestAnimationFrame(function () { el.classList.add('in'); });
    return sh;
  }
  function bubble(sh, who_, text) {
    var b = document.createElement('div'); b.className = 'bd-sb ' + who_;
    b.innerHTML = (who_ === 'ta' ? '<span class="bd-av s">' + A().avatarHtml() + '</span>' : '') + '<span class="bd-b">' + (text == null ? '<i class="dots"><i></i><i></i><i></i></i>' : esc(text)) + '</span>';
    sh.body.appendChild(b); b.scrollIntoView({ block: 'nearest' }); return b;
  }
  async function charSay(sh, g, task, kind, one) {
    var b = bubble(sh, 'ta', null), t = await say(task + (one ? ' 回复 1-2 句。' : ' 回复 2-4 句。'));
    if (!alive(g)) return ''; t = t || C.fb(kind || 'answer'); b.querySelector('.bd-b').textContent = t; return t;
  }
  /* 输入区：返回 {k, text} */
  function form(sh, o) {
    return new Promise(function (resolve) {
      var box = document.createElement('div'); box.className = 'bd-form';
      box.innerHTML = (o.chips ? '<div class="bd-chips mini">' + o.chips.map(function (c, i) { return '<button data-c="' + i + '">' + esc(c) + '</button>'; }).join('') + '</div>' : '')
        + (o.noText ? '' : '<textarea class="bd-ta" rows="' + (o.rows || 3) + '" maxlength="300" placeholder="' + esc(o.ph || '') + '"></textarea>');
      sh.body.appendChild(box); sh.foot.innerHTML = o.btns.map(function (b) { return '<button class="' + (b[2] ? 'bd-primary' : 'bd-ghost') + '" data-k="' + b[0] + '">' + b[1] + '</button>'; }).join('');
      var ta = box.querySelector('textarea'); if (ta) setTimeout(function () { try { ta.focus({ preventScroll: true }); } catch (e) { } }, 250);
      box.querySelectorAll('[data-c]').forEach(function (c) { c.onclick = function () { if (ta) { ta.value = o.chips[+c.dataset.c]; ta.focus(); } }; });
      sh.foot.querySelectorAll('[data-k]').forEach(function (btn) {
        btn.onclick = function () {
          var k = btn.dataset.k, text = ta ? ta.value.trim() : '', needs = o.req && k === o.btns[0][0];
          if (needs && !text) { if (ta) { ta.classList.add('shake'); setTimeout(function () { ta.classList.remove('shake'); }, 400); } return; }
          sh.foot.innerHTML = ''; if (ta) { ta.disabled = true; } box.classList.add('done'); resolve({ k: k, text: text });
        };
      });
    });
  }
  function waitBtn(sh, label) { return new Promise(function (res) { sh.foot.innerHTML = '<button class="bd-primary" data-k="ok">' + label + '</button>'; sh.foot.querySelector('button').onclick = function () { sh.foot.innerHTML = ''; res(); }; }); }

  var RAND_Q = ['最近有什么事让你特别开心？', '你今天最想对我说的一句话是什么？', '如果现在能立刻见到我，你想先做什么？', '你觉得我身上最让你安心的地方是什么？', '说一个你一直想问我的问题。', '你最近在想什么？'];
  async function runCard(side, cell, i, g) {
    var tn = C.typeName(cell.t, st.mode), rec = { ts: Date.now(), who: side, t: cell.t, x: cell.x, idx: i, mode: st.mode }, sh = openSheet({ side: side, t: cell.t, name: tn, prompt: cell.x });
    addLog('sys', '第 ' + i + ' 格 · ' + who(side) + ' 抽到「' + tn + '」：' + cell.x);
    var base = '「' + tn + '」卡的内容是：' + cell.x + '。';
    if (side === 'user') await userCard(sh, cell, rec, g, base, tn); else await charCard(sh, cell, rec, g, base, tn);
    if (!alive(g)) { sh.close(); return rec; }
    await waitBtn(sh, '继续'); sh.close();
    if (rec.answer) addLog('user', rec.answer);
    if (rec.charAnswer) addLog('ai', rec.charAnswer);
    if (rec.reply) addLog('ai', rec.reply);
    if (rec.t === 'truth' && rec.answer && rec.answer.length >= 8) A().saveLongMemory('user 在心动棋盘的真心话「' + rec.x + '」里说：' + rec.answer.slice(0, 120), '偏好与约定', 'board', 2);
    return rec;
  }
  async function userCard(sh, cell, rec, g, base, tn) {
    var t = cell.t, r;
    if (t === 'talk' || t === 'truth') {
      r = await form(sh, { ph: '写下你的回答…', req: true, btns: [['ok', '提交', 1], ['skip', '跳过', 0]] }); if (!alive(g)) return;
      if (r.k === 'skip') { rec.skipped = true; if (st.mode === 'game') rec.penalty = 2; rec.reply = await charSay(sh, g, 'user 抽到' + base + '但选择了跳过' + (st.mode === 'game' ? '，按规则要后退 2 格' : '') + '。请对此回应一下，不要追问或责怪。', 'react', true); }
      else { rec.answer = r.text; bubble(sh, 'me', r.text); rec.reply = await charSay(sh, g, 'user 抽到' + base + 'user 的回答是：“' + r.text + '”。请先具体回应 user 的回答，再顺势自己也回答同一个问题。', 'answer'); }
    } else if (t === 'dare') {
      r = await form(sh, { ph: '做完后想说点什么（选填）', rows: 2, req: false, btns: [['ok', '我做到了', 1], ['skip', '我做不到', 0]] }); if (!alive(g)) return;
      if (r.k === 'skip') { rec.skipped = true; if (st.mode === 'game') rec.penalty = 2; rec.reply = await charSay(sh, g, 'user 抽到' + base + '但这次没做到' + (st.mode === 'game' ? '，按规则要后退 2 格' : '') + '。请按你的性格回应一下。', 'react', true); }
      else { if (r.text) { rec.answer = r.text; bubble(sh, 'me', r.text); } rec.reply = await charSay(sh, g, 'user 抽到' + base + 'user 完成了' + (r.text ? '，并说：“' + r.text + '”' : '') + '。请对此作出具体回应（评价、调侃或被打动，按你的性格）。', 'react', true); }
    } else if (t === 'hug' || t === 'kiss') {
      r = await form(sh, { ph: '想对 TA 说的话（选填）', rows: 2, req: false, btns: [['ok', '送给 TA', 1]] }); if (!alive(g)) return;
      if (r.text) { rec.answer = r.text; bubble(sh, 'me', r.text); }
      rec.reply = await charSay(sh, g, 'user 抽到' + base + 'user 把这张卡送给了你' + (r.text ? '，并说：“' + r.text + '”' : '') + '。请按你的性格和你们现在的关系自然地接住它，分寸以人设为准。', 'hug', true);
    } else if (t === 'ask') {
      var pool = st.cells.filter(function (c) { return c.t === 'talk' || c.t === 'truth'; }).map(function (c) { return c.x; }), chips = C.shuffle(pool.length >= 3 ? pool : RAND_Q).slice(0, 3);
      r = await form(sh, { ph: '你想问 TA 的问题…（可以点上面的灵感）', req: true, chips: chips, btns: [['ok', '问 TA', 1]] }); if (!alive(g)) return;
      rec.answer = r.text; bubble(sh, 'me', r.text); rec.reply = await charSay(sh, g, 'user 抽到' + base + 'user 向你提的问题是：“' + r.text + '”。请认真回答，不要回避，也不要反问太多。', 'answer');
    }
  }
  async function charCard(sh, cell, rec, g, base, tn) {
    var t = cell.t, r;
    if (t === 'talk' || t === 'truth') {
      rec.charAnswer = await charSay(sh, g, '你抽到了' + base + '请你自己来回答，具体一点，符合人设。', 'answer'); if (!alive(g)) return;
      r = await form(sh, { ph: '回应 TA（选填）', rows: 2, req: false, btns: [['ok', '说完了', 1]] }); if (!alive(g)) return;
      if (r.text) { rec.answer = r.text; bubble(sh, 'me', r.text); rec.reply = await charSay(sh, g, '你刚才回答了「' + cell.x + '」，user 回应你：“' + r.text + '”。请自然地回应。', 'react', true); }
    } else if (t === 'dare') {
      rec.charAnswer = await charSay(sh, g, '你抽到了' + base + '请你按自己的性格去完成它（可以爽快做、害羞地做，或者耍赖商量），直接用说话的方式表现出来。', 'dare'); if (!alive(g)) return;
      r = await form(sh, { noText: true, req: false, btns: [['ok', '通过', 1], ['no', '不算', 0]] }); if (!alive(g)) return;
      if (r.k === 'no') { if (st.mode === 'game') rec.penalty = 1; rec.reply = await charSay(sh, g, 'user 判你这次不算通过' + (st.mode === 'game' ? '，你要后退 1 格' : '') + '。请按你的性格反应。', 'react', true); }
      else rec.reply = await charSay(sh, g, 'user 说你通过了。请按你的性格回应一句。', 'react', true);
    } else if (t === 'hug' || t === 'kiss') {
      rec.charAnswer = await charSay(sh, g, '你抽到了' + base + '请按你的性格和你们现在的关系，自然地把它送给 user，分寸以人设为准。', 'hug'); if (!alive(g)) return;
      r = await form(sh, { ph: '也回给 TA（选填）', rows: 2, req: false, btns: [['ok', '收下', 1]] }); if (!alive(g)) return;
      if (r.text) { rec.answer = r.text; bubble(sh, 'me', r.text); rec.reply = await charSay(sh, g, '你把这张卡送给了 user，user 回应：“' + r.text + '”。请自然地接住。', 'hug', true); }
    } else if (t === 'ask') {
      rec.charAnswer = await charSay(sh, g, '你抽到了' + base + '请你向 user 提一个问题（具体、符合你的性格、不要太刁钻），只写问题本身。', 'ask', true); if (!alive(g)) return;
      r = await form(sh, { ph: '你的回答…', req: true, btns: [['ok', '回答', 1], ['skip', '不想答', 0]] }); if (!alive(g)) return;
      if (r.k === 'skip') { rec.skipped = true; rec.reply = await charSay(sh, g, 'user 不想回答你的提问。请按你的性格接受或调侃一下，不要追问。', 'react', true); }
      else { rec.answer = r.text; bubble(sh, 'me', r.text); rec.reply = await charSay(sh, g, '你问了 user：“' + rec.charAnswer + '”，user 回答：“' + r.text + '”。请具体回应。', 'react'); }
    }
  }

  /* ================= 终点 ================= */
  async function finish(side, g) {
    st.status = 'won'; st.winner = side; st.pending = null; busy = true; persist(); sync();
    addLog('sys', who(side) + ' 先到达了终点');
    var sh = openSheet({ side: 'sys', t: 'goal', name: '到达终点', prompt: side === 'user' ? '你先到了终点，可以向 ' + cname() + ' 许一个愿望。' : cname() + ' 先到了终点，TA 想向你提一个愿望。' }), wish = '', wishReply = '';
    if (side === 'user') {
      var r = await form(sh, { ph: '想让 TA 为你做什么？小小的、做得到的就好（选填）', rows: 3, req: false, btns: [['ok', '许愿', 1], ['skip', '先留着', 0]] }); if (!alive(g)) return;
      if (r.text) { wish = r.text; bubble(sh, 'me', r.text); wishReply = await charSay(sh, g, 'user 赢了这局，并向你许了一个愿望：“' + r.text + '”。请按你的性格回应：愿意、害羞、讨价还价都可以，但要符合人设，不要勉强自己答应不合理的事。', 'win'); }
      else wishReply = await charSay(sh, g, 'user 赢了这局，愿望先留着没说。请按你的性格回应一句。', 'win', true);
    } else {
      wish = await charSay(sh, g, '你先到了终点，可以向 user 提一个愿望。请按你的性格提一个小小的、做得到的愿望，具体一点，不要勉强对方。', 'lose'); if (!alive(g)) return;
      var r2 = await form(sh, { ph: '想回 TA 什么（选填）', rows: 2, req: false, btns: [['ok', '答应', 1], ['skip', '再商量', 0]] }); if (!alive(g)) return;
      if (r2.text || r2.k === 'skip') { var ur = r2.text || (r2.k === 'skip' ? '再商量一下' : ''); bubble(sh, 'me', ur); wishReply = await charSay(sh, g, '你向 user 提了愿望：“' + wish + '”，user 回应：“' + ur + '”。请自然回应。', 'react', true); }
    }
    await waitBtn(sh, '看看这一局'); sh.close();
    var rec = { id: st.id, startedAt: st.startedAt, endedAt: Date.now(), mode: st.mode, packName: st.packName, len: st.len, winner: side, rounds: st.rounds, cards: st.cards.slice(), wish: wish, wishReply: wishReply, charName: st.charName, log: st.log.slice(-40) };
    bwrite(function (b, d) { b.history.unshift(rec); b.history = b.history.slice(0, 60); b.current = null; d.memories = d.memories || []; d.memories.push({ ts: Date.now(), text: '心动棋盘（' + modeName(rec.mode) + '）：' + (side === 'user' ? 'user 赢了' : st.charName + ' 赢了') + '，共 ' + rec.cards.length + ' 张卡' + (wish ? '；愿望：' + wish.slice(0, 60) : ''), event: '心动棋盘', gameId: rec.id }); d.memories = d.memories.slice(-100); });
    A().saveLongMemory('和 user 一起走完了一局心动棋盘（' + modeName(rec.mode) + '），' + (side === 'user' ? 'user 赢了' : '你赢了') + (wish ? '，愿望：' + wish.slice(0, 80) : ''), '共同经历', 'board', 1);
    busy = false; var keep = rec; st = null; gen++; showResult(keep);
  }
  function cardRecap(rec, editable) {
    var cards = (rec.cards || []).filter(function (c) { return c.answer || c.charAnswer || c.reply || true; });
    if (!cards.length) return '<div class="bd-muted">这一局没有抽到卡片。</div>';
    return cards.map(function (c, k) {
      var m = C.META[c.t] || C.META.talk;
      return '<article class="bd-rc" style="--c:' + m.c + ';--i:' + m.ink + '"><div class="bd-rc-h"><span>' + icon(c.t, '', 14) + C.typeName(c.t, c.mode || rec.mode) + '</span><small>第 ' + c.idx + ' 格 · ' + (c.who === 'user' ? '你' : esc(rec.charName || cname())) + (c.skipped ? ' · 跳过' : '') + '</small>'
        + (editable ? '<button class="bd-fav' + (c.fav ? ' on' : '') + '" data-fav="' + k + '" aria-label="收藏">' + uic('star', 16) + '</button>' : '') + '</div><p class="bd-rc-q">' + esc(c.x) + '</p>'
        + (c.answer ? '<p class="bd-rc-a me"><b>你</b>' + esc(c.answer) + '</p>' : '') + (c.charAnswer ? '<p class="bd-rc-a ta"><b>' + esc(rec.charName || cname()) + '</b>' + esc(c.charAnswer) + '</p>' : '') + (c.reply ? '<p class="bd-rc-a ta"><b>' + esc(rec.charName || cname()) + '</b>' + esc(c.reply) + '</p>' : '') + '</article>';
    }).join('');
  }
  function wishHtml(rec) {
    if (!rec.wish && !rec.wishReply) return '';
    return '<div class="bd-wish"><b>终点的愿望</b>' + (rec.wish ? '<p>' + (rec.winner === 'user' ? '你' : esc(rec.charName || cname())) + '：' + esc(rec.wish) + '</p>' : '') + (rec.wishReply ? '<p>' + (rec.winner === 'user' ? esc(rec.charName || cname()) : '回应') + '：' + esc(rec.wishReply) + '</p>' : '') + '</div>';
  }
  function bindFav(rec) {
    root().querySelectorAll('[data-fav]').forEach(function (b) {
      b.onclick = function () {
        var k = +b.dataset.fav, c = rec.cards[k]; if (!c) return; c.fav = !c.fav; b.classList.toggle('on', c.fav);
        bwrite(function (bb) { var h = bb.history.filter(function (x) { return x.id === rec.id; })[0]; if (h && h.cards[k]) h.cards[k].fav = c.fav; });
        if (c.fav) { A().saveLongMemory('心动棋盘里值得留下的一刻：「' + c.x + '」' + (c.answer ? ' user：' + c.answer.slice(0, 80) : '') + ((c.charAnswer || c.reply) ? ' ' + (rec.charName || cname()) + '：' + String(c.charAnswer || c.reply).slice(0, 80) : ''), '共同经历', 'board', 3); toast('已收藏进共同回忆'); }
      };
    });
  }
  function showResult(rec) {
    var r = root(), win = rec.winner === 'user';
    r.innerHTML = '<div class="bd-page">' + pageTop('这一局', 'bdB')
      + '<section class="bd-hero small ' + (win ? 'win' : '') + '"><div class="bd-hero-copy"><i>' + modeName(rec.mode).toUpperCase().replace('恋爱模式', 'LOVE MODE').replace('游戏模式', 'GAME MODE') + '</i><h2>' + (win ? '你先到了终点' : esc(rec.charName || cname()) + ' 先到了终点') + '</h2><p>' + esc(rec.packName) + ' · ' + rec.rounds + ' 回合 · ' + rec.cards.length + ' 张卡</p></div></section>'
      + wishHtml(rec) + '<div class="bd-sec"><b>这一局抽到的卡</b><span class="bd-muted">点星标收藏进共同回忆</span></div><div class="bd-rcs">' + cardRecap(rec, true) + '</div>'
      + '<div class="bd-actions two"><button class="bd-ghost" id="bdHist">全部记录</button><button class="bd-primary" id="bdAgain">再来一局</button></div></div>';
    $('bdB').onclick = function () { showHome(null); }; $('bdHist').onclick = function () { showHistory(); }; $('bdAgain').onclick = newGame; bindFav(rec);
    if (win) confetti();
  }
  function confetti() {
    var w = $('flightApp'); if (!w) return; var el = document.createElement('div'); el.className = 'bd-confetti';
    for (var i = 0; i < 26; i++) { var p = document.createElement('i'); p.style.left = (Math.random() * 100) + '%'; p.style.animationDelay = (Math.random() * 0.6) + 's'; p.style.background = ['#ffb5c8', '#ffd978', '#c9b8f5', '#a9d6f5', '#bfe8c8'][i % 5]; p.style.transform = 'rotate(' + Math.floor(Math.random() * 360) + 'deg)'; el.appendChild(p); }
    w.appendChild(el); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3200);
  }

  /* ================= 历史记录 ================= */
  function showHistory(fromGame) {
    var b = bstore(), r = root(), cur = b.current && b.current.status === 'playing' ? b.current : null, wins = b.history.filter(function (h) { return h.winner === 'user'; }).length;
    var byMode = { love: b.history.filter(function (h) { return h.mode !== 'game'; }).length, game: b.history.filter(function (h) { return h.mode === 'game'; }).length };
    r.innerHTML = '<div class="bd-page">' + pageTop('心动棋盘记录', 'bdB')
      + '<div class="bd-stats"><div><b>' + b.history.length + '</b><span>走完的棋局</span></div><div><b>' + wins + '</b><span>你的胜场</span></div><div><b>' + b.history.reduce(function (s, h) { return s + (h.cards || []).filter(function (c) { return c.fav; }).length; }, 0) + '</b><span>收藏的卡</span></div></div>'
      + (cur ? '<div class="bd-sec"><b>进行中</b></div><button class="bd-resume" id="bdResume"><span>' + icon('again', '', 20) + '</span><div><b>' + modeName(cur.mode) + ' · ' + esc(cur.packName) + '</b><small>你在第 ' + cur.pos.user + ' 格，' + esc(cname()) + ' 在第 ' + cur.pos.ai + ' 格 · 已抽 ' + cur.cards.length + ' 张卡</small></div><em>继续</em></button>' : '')
      + '<div class="bd-sec"><b>走完的棋局</b><span class="bd-muted">恋爱 ' + byMode.love + ' · 游戏 ' + byMode.game + '</span></div><div class="bd-list">' + (b.history.length ? b.history.map(histRow).join('') : '<div class="bd-muted pad">还没有走完的棋局。</div>') + '</div></div>';
    $('bdB').onclick = function () { if (fromGame && cur) { st = cur; gen++; showGame(); } else showHome(cur); };
    if ($('bdResume')) $('bdResume').onclick = function () { st = cur; gen++; showGame(); };
    r.querySelectorAll('[data-hid]').forEach(function (bt) { bt.onclick = function () { showDetail(bt.dataset.hid, fromGame); }; });
  }
  function showDetail(id, fromGame) {
    var b = bstore(), rec = b.history.filter(function (h) { return h.id === id; })[0], r = root(); if (!rec) return showHistory(fromGame);
    r.innerHTML = '<div class="bd-page">' + pageTop('棋局详情', 'bdB')
      + '<section class="bd-hero small ' + (rec.winner === 'user' ? 'win' : '') + '"><div class="bd-hero-copy"><i>' + pad(rec.endedAt || rec.startedAt) + '</i><h2>' + (rec.winner === 'user' ? '你先到了终点' : esc(rec.charName || cname()) + ' 先到了终点') + '</h2><p>' + modeName(rec.mode) + ' · ' + esc(rec.packName) + ' · ' + rec.rounds + ' 回合 · ' + rec.len + ' 格</p></div></section>'
      + wishHtml(rec) + '<div class="bd-sec"><b>抽到的卡</b><span class="bd-muted">星标 = 收藏进共同回忆</span></div><div class="bd-rcs">' + cardRecap(rec, true) + '</div>'
      + '<div class="bd-actions"><button class="bd-ghost danger" id="bdDel">删除这条记录</button></div></div>';
    $('bdB').onclick = function () { showHistory(fromGame); }; bindFav(rec);
    $('bdDel').onclick = function () { if (!confirm('删除这条记录？共同回忆里已收藏的内容不会被删除。')) return; bwrite(function (bb) { bb.history = bb.history.filter(function (h) { return h.id !== id; }); }); showHistory(fromGame); };
  }

  /* ================= 收尾 ================= */
  var sel = $('flightCharSelect'); if (sel) sel.addEventListener('change', function () { cleanup(); st = null; });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && st && st.status === 'playing') persist(); });
  function entry(name) {
    var L = C.layout(21), d = '', cols = ['#ffc3d4', '#d4c8f6', '#ffe08f', '#bfe0f5', '#c9ecd0'];
    d = C.heartOutline(L);
    var dots = [1, 4, 7, 10, 13, 16].map(function (k, j) { var c = L.cells[k]; return '<rect x="' + (c.x - 19).toFixed(1) + '" y="' + (c.y - 15).toFixed(1) + '" width="38" height="30" rx="10" fill="' + cols[j % 5] + '" stroke="#fff" stroke-width="3"/>'; }).join('');
    return '<button class="bd-entry" id="flOpenBoard"><div><em>NEW</em><b>心动棋盘</b><small>绕着圈走，每一格都标着任务<br>恋爱 / 游戏两种玩法，' + esc(name) + ' 会边玩边回应</small></div>'
      + '<svg class="bd-entry-art" viewBox="0 0 ' + L.VB.w + ' ' + L.VB.h + '" aria-hidden="true"><path d="' + C.heartOutline(L, 20) + '" fill="rgba(255,255,255,.55)"/><path d="' + d + '" fill="none" stroke="#fff" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>' + dots + '<path d="' + ICON.goal + '" fill="#ffe6a0" stroke="#fff" stroke-width="1.200" transform="translate(' + (L.goal.x - 40).toFixed(1) + ' ' + (L.goal.y - 40).toFixed(1) + ') scale(3.300)"/></svg></button>';
  }
  window.FlightBoard = { entry: entry, open: open, reset: function () { cleanup(); st = null; }, history: function () { cleanup(); var a = $('flightApp'); if (a) a.classList.add('bd-active'); if (!charId()) return open(); showHistory(); }, get state() { return st; } };
})();
