/* fanfare.js — Fanfare v3
 * fan 视角: TA 当明星，我当粉丝　star 视角: 我当明星，TA 匿名当粉丝
 * 新增: 泡泡式聊天页 / 离线补帖 / 亲密度+应援值+商店 / 每日私信+每日一问 / 可选择的事件 /
 *       猜 TA 小游戏+坦白结局 / 抢票+打榜 / 联动聊天记忆 / 全套美化自定义
 * 省钱策略: 本地掷骰决定状态/事件/翻牌，只有补帖/发帖/翻牌/事件结算/结局才调模型 */
(function () {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => escapeHtml(String(s == null ? '' : s));
const st = () => window.store || localStorage;
const jg = (k, d) => { try { const v = JSON.parse(st().getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
const js = (k, v) => { try { st().setItem(k, JSON.stringify(v)); } catch (e) {} };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clip = (t, n) => { t = String(t || ''); return t.length > n ? t.slice(0, n) + '…' : t; };
const fmtTime = ts => new Date(ts).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
const fmtDT = ts => new Date(ts).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
const dayKey = (o) => new Date(Date.now() - (o || 0) * 864e5).toDateString();
const dayLabel = ts => { const k = new Date(ts).toDateString(); return k === dayKey(0) ? '今天' : k === dayKey(1) ? '昨天' : new Date(ts).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' }); };
const lum = h => { h = String(h || '#fff').replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join(''); const n = parseInt(h, 16) || 0; return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };

/* ── 默认配置 ── */
const DC = { nick: '小宝', starAlias: '', fanName: '', ppd: 2, silent: 20, flip: 15, delay: 40, cmts: 4, fanActive: 55,
  evRate: 12, subDays: 30, followers: 12800, leakAt: 8, maxCatch: 4, auto: 1, dmOn: 1, link: 1 };
const LB = {
  nick:      ['我的昵称（明星怎么叫我）', null, null],
  starAlias: ['明星称呼（留空=用角色名）', null, null],
  fanName:   ['粉丝团名 / 统称（如「小宝们」）', null, null],
  ppd:       ['明星每天发几条', 1, 8],
  maxCatch:  ['离线最多补几条', 0, 8],
  silent:    ['失联日概率 %', 0, 90],
  flip:      ['基础翻牌概率 %', 0, 100],
  delay:     ['翻牌延迟（分钟）', 1, 600],
  cmts:      ['每条动态的评论数', 0, 12],
  fanActive: ['TA 当粉丝时在线概率 %', 0, 100],
  leakAt:    ['匿名线：TA 坦白所需进度', 3, 20],
  evRate:    ['每天触发事件概率 %', 0, 100],
  subDays:   ['订阅天数', 1, 365],
  followers: ['粉丝数初始值', 0, 99999999],
};
const TG = { auto: '离线补帖（打开时按离开时间补发）', dmOn: '每日专属私信 + 每日一问', link: '联动聊天（互动写进 TA 的记忆）' };
const DF = [
  { n: '晚风不睡觉', k: '老粉', s: '入坑五年，说话慢热，爱回忆旧舞台' },
  { n: '糖炒栗子',   k: '新粉', s: '刚入坑，爱用感叹号，什么都想问' },
  { n: '站姐阿柚',   k: '站姐', s: '专业拍摄，常报行程，说话客气' },
  { n: '路过的猫',   k: '路人', s: '嘴硬，说只是路过，但每条都在' },
  { n: '唯一的信徒', k: '唯粉', s: '只认他一个，对其他粉丝有点排外', rival: '糖炒栗子' },
];
const NEWF = [
  { n: '月亮碎碎念', k: '新粉', s: '刚入坑，爱发月亮表情和碎碎念' },
  { n: '打投战士',   k: '数据粉', s: '只关心榜单和数据，说话像战报' },
  { n: '云吸一下',   k: '路人', s: '说自己只是云吸，但每条都点赞' },
  { n: '周三的雨',   k: '老粉', s: '文艺，爱写短短的诗意感想' },
  { n: '冷面笑匠',   k: '玩梗粉', s: '爱玩梗和谐音，偶尔冒犯但没恶意' },
  { n: '小熊软糖',   k: '妈粉', s: '操心他吃没吃饭，爱叮嘱' },
];
const DE = [
  { n: '回归预告', t: '宣布了回归日期，粉丝狂欢和焦虑并存', on: 1, o: ['打榜应援，冲！', '先冷静，等官方', '提醒 TA 别太累'] },
  { n: '生日应援', t: '生日周，粉丝在刷应援和祝福', on: 1, o: ['写一段长长的祝福', '寄一份小礼物', '点个赞默默祝福'] },
  { n: '日程撞车', t: '连续高强度通告，粉丝在心疼', on: 1, o: ['让 TA 好好休息', '心疼但不打扰', '寄补品打气'] },
  { n: '绯闻传言', t: '网上有传言，粉丝分成两派', on: 1, o: ['相信 TA，等澄清', '不站队，吃瓜', '控评怼回去'] },
  { n: '塌房谣言', t: '不实消息在扩散，粉丝在澄清', on: 0, o: ['冷静辟谣', '转发求证', '沉默观望'] },
];
const GENT = ['坚定支持，疯狂应援', '保持冷静，先观望', '私下关心，给 TA 打气'];
const SOT = ['坦诚回应', '保持沉默', '发动态安抚粉丝'];
const EF = [{ i: 4, c: -3, tone: '热血' }, { i: 2, c: 3, tone: '冷静' }, { i: 3, c: 1, tone: '温柔' }];
const SF = [{ h: 10, f: 0.8, tone: '坦诚' }, { h: -6, f: -0.4, tone: '沉默' }, { h: 4, f: 0.3, tone: '安抚' }];
const SCHEDULES = ['练习中', '录音中', '通告中', '休息', '飞行中'];
const LV = [[0, '路人'], [20, '入坑'], [60, '应援'], [120, '铁粉'], [220, '本命'], [360, '守护'], [560, '命定']];
const ITEMS = {
  stick: { n: '荧光棒', p: 12, d: '接下来 5 次回复，翻牌概率 +25%' },
  rush:  { n: '加急券', p: 8,  d: '下一次翻牌立刻到' },
  fill:  { n: '补帖券', p: 10, d: '立刻让 TA 再发一轮（无视冷却）' },
};
const NPC = ['NOVA', 'HAZE', 'SERA'];

/* ── 美化 ── */
const PRE = {
  mist:   { n: '雾蓝', ac: '#5563d4', ac2: '#9b7fe8', bg: '#f0eef8', card: '#ffffff', bs: '#ffffff', bm: '#5563d4' },
  sakura: { n: '樱粉', ac: '#e8648c', ac2: '#f4a3b8', bg: '#fff0f4', card: '#ffffff', bs: '#ffffff', bm: '#e8648c' },
  mint:   { n: '薄荷', ac: '#2fb391', ac2: '#7fd8bf', bg: '#ecf8f4', card: '#ffffff', bs: '#ffffff', bm: '#2fb391' },
  cream:  { n: '奶油', ac: '#c98a4b', ac2: '#e8c08a', bg: '#fbf4e8', card: '#fffaf0', bs: '#fffaf0', bm: '#c98a4b' },
  night:  { n: '暗夜', ac: '#8b7cff', ac2: '#c18bff', bg: '#15141f', card: '#1f1d2e', bs: '#2a2840', bm: '#6a5ce8' },
  gold:   { n: '黑金', ac: '#d9b45a', ac2: '#f1d48a', bg: '#121212', card: '#1c1c1c', bs: '#262626', bm: '#b8923a' },
};
const DT = Object.assign({ pre: 'mist', rad: 16, fs: 14, av: '50%', shadow: 1, cbg: 'none', cbgC: '#e9e6f7', img: '', hero: '', avS: '', avM: '', css: '' }, PRE.mist); delete DT.n;
const TH_COL = [['ac', '主色'], ['ac2', '辅色'], ['bg', '页面背景'], ['card', '卡片'], ['bs', '明星气泡'], ['bm', '我的气泡']];

/* ── 状态 ── */
let cfg  = Object.assign({}, DC, jg('ffCfg', {}));
let TH   = Object.assign({}, DT, jg('ffTh', {}));
let fans = jg('ffFans', null) || DF.map(x => Object.assign({}, x));
let evs  = jg('ffEvs', null) || DE.map(x => Object.assign({}, x));
evs.forEach(e => { if (!e.o) { const d = DE.find(x => x.n === e.n); if (d) e.o = d.o.slice(); } });
let S = Object.assign({
  mode: 'fan', charId: '', subAt: Date.now(), posts: [], flips: 0, pend: [], ev: null, evD: '', evDone: 0, evRes: null, evLog: [],
  day: '', st: '', rev: {}, chat: [], coins: 30, streak: 0, ckDay: '', ckLast: '',
  inv: { stick: 0, rush: 0, fill: 0 }, buff: 0, rushOn: 0, dayN: { d: '', reply: 0, heart: 0, vote: 0, tix: 0 },
  dk: {}, subs: null, groups: [], fol: 0, hot: 30, vote: null, lastGen: {}, linkN: { d: '', n: 0 }, fanRep: [], sx: {}, v3: 0,
}, jg('ffS', {}));
let tab = 'chat', subTab = 'all', meSub = 'ov';
let picker = null;
let busy = false, pendFlipTimer = null, repTo = '', lastTry = 0, forceBottom = false, trayOpen = false;

const save = () => { js('ffCfg', cfg); js('ffTh', TH); js('ffFans', fans); js('ffEvs', evs); js('ffS', S); };
const gc = id => { try { return getChar(id); } catch (e) { return null; } };
const grp = () => (S.groups || []).find(g => g.id === S.charId) || null;
const mems = g => (g ? g.members.map(gc).filter(Boolean) : []);
const chObj = id => { const g = (S.groups || []).find(q => q.id === id); if (g) { const m = mems(g); return m.length ? { id: g.id, name: g.name, isGroup: 1, members: m } : null; } return gc(id); };
const star = () => chObj(S.charId);
const sname = () => { const g = grp(); return g ? g.name : (cfg.starAlias || (star() ? star().name : '明星')); };
const memById = id => (id ? gc(id) : null);
const resolveWho = (c, who) => { if (!c || !c.isGroup) return ''; const w = String(who || '').trim(); const m = c.members.find(x => x.name === w) || c.members.find(x => w && (x.name.includes(w) || w.includes(x.name))); return (m || pick(c.members)).id; };
const normMsg = x => (typeof x === 'string' ? { text: x } : { who: x && x.who, text: x && (x.text || x.t) });
const allChars = () => { try { return typeof mainChars === 'function' ? mainChars() : getChars(); } catch (e) { return []; } };
const fill = t => String(t == null ? '' : t).replace(/\{nick\}/g, cfg.nick);
const subLeft = id => Math.ceil((X(id).subAt + cfg.subDays * 864e5 - Date.now()) / 864e5);
const card1 = c => { try { return String(buildCharacterCard(c) || '').slice(0, 1200); } catch (e) { return ''; } };
const card = c => (c && c.isGroup ? c.members.map(m => '【成员：' + m.name + '】\n' + card1(m).slice(0, 700)).join('\n') : card1(c));
const X = id => {
  id = id || S.charId;
  const x = S.sx[id] || (S.sx[id] = { hid: '', leak: 0, hits: 0, endDone: 0, rounds: 0, endOpts: null, intim: 0, subAt: Date.now(), seen: Date.now() });
  if (x.subAt == null) x.subAt = S.subAt; if (x.seen == null) x.seen = Date.now(); return x;
};
const taChar = () => { const c = star(); if (!c || !c.isGroup) return c; const x = X(); if (!x.ta || !c.members.some(m => m.id === x.ta)) x.ta = pick(c.members).id; return gc(x.ta); };
const lvAt = id => { let i = 0; LV.forEach((x, k) => { if (X(id).intim >= x[0]) i = k; }); return i; };
const lvI = () => lvAt();
const dn = () => { if (S.dayN.d !== dayKey(0)) S.dayN = { d: dayKey(0), reply: 0, heart: 0, vote: 0, tix: 0 }; return S.dayN; };
const myPosts = () => S.posts.filter(p => p.ch === S.charId);
const mineChat = () => S.chat.filter(x => x.m === S.mode && x.ch === S.charId);
const fanList = () => fans.map(f => f.n + '（' + f.k + '：' + f.s + (f.love >= 3 ? '；和' + cfg.nick + '很熟' : '') + (f.rival ? '；跟' + f.rival + '不对付' : '') + '）').join('\n');
const myWords = () => mineChat().filter(x => x.k === 'me' && x.text).slice(-4).map(x => '「' + clip(x.text, 50) + '」').join('、') || '（还没有）';
const lvLine = () => '亲密度等级：' + LV[lvI()][1] + '（' + X().intim + '）。' + (lvI() >= 3 ? cfg.nick + '已是你印象很深的粉丝，可以自然提起TA之前说过的话。' : '');
const recent = () => myPosts().slice(-4).map(p => (p.by === 'me' ? '[' + cfg.nick + ']' : '[' + (p.mem && memById(p.mem) ? memById(p.mem).name : '明星') + ']') + p.text).join('\n') || '（暂无）';
const charAv = c => { const a = c && (c.avatarData || c.avatar); return (typeof a === 'string' && /^data:image|^https?:|^blob:|\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(a)) ? a : ''; };
function avGroup(co) {
  const ms = (co.members || []).slice(0, 3);
  return `<div class="ff-av ff-gav n${ms.length}">${ms.map(m => { const s = charAv(m); return s ? `<img src="${esc(s)}" alt="">` : `<b>${esc(m.name[0])}</b>`; }).join('')}</div>`;
}
function avChar(c) { const s = charAv(c); return `<div class="ff-av">${s ? `<img src="${esc(s)}" alt="">` : esc((c && c.name || '?')[0])}</div>`; }
function av(who, name) {
  if (who === 'star' && grp()) return avGroup(star() || { members: [] });
  const src = who === 'me' ? TH.avM : who === 'star' ? (TH.avS || charAv(star())) : '';
  return `<div class="ff-av">${src ? `<img src="${esc(src)}" alt="">` : esc((name || '?')[0])}</div>`;
}

/* ── 工具：聊天时间线 / 提示 / 奖励 ── */
function cp(o) {
  o.id = o.id || uid(); o.ts = o.ts || Date.now(); o.m = o.m || S.mode; o.ch = o.ch || S.charId;
  S.chat.push(o); if (S.chat.length > 500) S.chat.splice(0, S.chat.length - 500); return o;
}
const sys = (t, m) => cp({ k: 'sys', text: t, m: m });
function toast(t) {
  const a = $('fanfareApp'); if (!a) return;
  const d = document.createElement('div'); d.className = 'ff-toast'; d.textContent = t; a.appendChild(d);
  setTimeout(() => d.remove(), 2300);
}
function gain(i, c, msg) {
  const b = lvI(); X().intim += i; S.coins = Math.max(0, S.coins + c);
  const m = []; if (i) m.push((i > 0 ? '+' : '') + i + ' 亲密度'); if (c) m.push((c > 0 ? '+' : '') + c + ' 应援值');
  if (m.length) toast((msg ? msg + ' · ' : '') + m.join('  '));
  if (lvI() > b) sys('升级啦：你现在是「' + LV[lvI()][1] + '」');
}
/* 联动聊天：写进角色记忆账本，TA 在微信里也会记得 */
function link(txt, imp, chId, only) {
  if (!cfg.link) return;
  const d = dayKey(0); if (S.linkN.d !== d) S.linkN = { d, n: 0 };
  if (S.linkN.n >= 6) return; S.linkN.n++;
  try {
    const id = chId || S.charId, g = (S.groups || []).find(q => q.id === id);
    const ids = only ? [only] : g ? g.members : [id], cs = getChars();
    ids.forEach(i => {
      const c = cs.find(x => x.id === i); if (!c || !window.MemPlus) return;
      c.mem2 = c.mem2 || { facts: [], seq: 0, upTo: 0 };
      window.MemPlus.applyOps(c, { add: [{ k: '事', t: (g ? '（团体「' + g.name + '」）' : '') + txt, imp: imp || 2 }] }, 'both');
    });
    saveChars(cs);
  } catch (e) {}
}
function ping(t) { try { if (document.hidden && typeof window.notify === 'function') window.notify(sname(), clip(t, 60), 'ff-flip'); } catch (e) {} }

function roll() {
  const d = dayKey(0); if (S.day === d) return;
  S.day = d; S.st = Math.random() * 100 < cfg.silent ? '失联' : pick(SCHEDULES);
  const on = evs.filter(e => e.on);
  S.ev = (on.length && Math.random() * 100 < cfg.evRate) ? pick(on) : null; S.evDone = 0; S.evRes = null;
  S.hot = clamp(S.hot - 5, 0, 100);
  if (S.vote && S.vote.d !== d) {
    const y = S.vote;
    if (y.mine > 0 && y.npc.every(n => n.v < y.mine)) { S.coins += 20; if (S.charId) sys('昨日应援打榜夺冠！奖励 20 应援值', 'fan'); }
    S.vote = null;
  }
  save();
}
function voteInit() {
  if (S.vote && S.vote.d === dayKey(0)) return;
  S.vote = { d: dayKey(0), mine: 0, npc: NPC.map(n => ({ n, v: rnd(25, 75) })) };
}

async function ask(sysP, usr) {
  const r = await chatCompletion([{ role: 'system', content: sysP }, { role: 'user', content: usr }], 1.0);
  return parseJSONLoose(r) || {};
}
function addCmts(p, arr) {
  (arr || []).slice(0, 12).forEach(x => {
    if (x && x.text) p.cmts.push({ n: String(x.fan || '路人'), t: fill(x.text), ts: Date.now(), ch: x.isChar ? 1 : 0, star: 0, me: 0 });
  });
}
async function work(fn, quiet) {
  if (busy) return;
  busy = true; render(true);
  try { await fn(); } catch (e) { if (!quiet) uiAlert('出错了：' + (e && e.message || e)); }
  busy = false; save(); render(true);
}

/* ═════════ fan 视角：明星发消息 ═════════ */
async function genStar(n) {
  const c = star(); if (!c) return;
  const G = !!c.isGroup, WM = '{"who":"成员名","text":"..."}';
  const dk = (S.dk[S.charId] && S.dk[S.charId].d === dayKey(0)) ? S.dk[S.charId] : (S.dk[S.charId] = { d: dayKey(0), dm: 0, ask: 0 });
  const wantDm = cfg.dmOn && !dk.dm && S.st !== '失联', wantAsk = cfg.dmOn && !dk.ask && S.st !== '失联';
  const ctxStr = '今日状态：' + S.st + (S.ev ? '；今日事件：' + S.ev.n + '，' + S.ev.t : '；没有特别的事');
  const sysP = `你在模拟类似 Bubble 的明星粉丝平台。${G ? '明星团体是「' + c.name + '」，成员：' + c.members.map(m => m.name).join('、') + '。' : '明星是「' + c.name + '」。'}
${card(c)}
${ctxStr}
${lvLine()}
${cfg.fanName ? '你对粉丝的统称是「' + cfg.fanName + '」。\n' : ''}粉丝库（评论要来自这里）：
${fanList()}
${S.fanRep.length ? '{nick}最近在评论区回复过粉丝：' + S.fanRep.map(x => x.fan + '：' + x.text).join('；') + '（粉丝们可以自然接话）\n' : ''}{nick}最近对你说过的话：${myWords()}
规则：
- posts：${n > 0 ? (G ? '按时间顺序写 ' + n + ' 条群发消息，每条形如 ' + WM + '；成员轮流发，会互相接话、调侃、拆台，像真实团体的群聊，各自保持自己的性格，称呼粉丝用{nick}' : '按时间顺序写 ' + n + ' 条明星群发的短消息，口吻像真人随手发，有自己的生活和情绪，不必每条都提{nick}，称呼粉丝用{nick}') : '返回空数组 []'}
- comments：${n > 0 ? '写 ' + cfg.cmts + ' 条粉丝评论（针对最后一条），风格各异，可@互相回复，不要全是夸，偶尔有酸的或聊题外话；「不对付」的粉丝会互怼' : '返回空数组 []'}
${wantDm ? (G ? '- dm：额外一条只发给{nick}一个人的专属私信，形如 ' + WM + '（2~3句，更私人更真）\n' : '- dm：额外写一条只发给{nick}一个人的专属私信（2~3句，更私人更真，可以提起TA之前说过的话）\n') : ''}${wantAsk ? (G ? '- ask：额外抛一个今天想问粉丝的小问题，形如 ' + WM + '（一句话，有趣）\n' : '- ask：额外抛一个今天想问粉丝的小问题（一句话，有趣、能引发聊天，别太沉重）\n') : ''}只输出 JSON：{"posts":[${G ? WM : '"..."'}],"comments":[{"fan":"昵称","text":"..."}]${wantDm ? ',"dm":' + (G ? WM : '"..."') : ''}${wantAsk ? ',"ask":' + (G ? WM : '"..."') : ''}}`;
  const j = await ask(sysP, '最近的动态：\n' + recent());
  const now = Date.now(), lg = S.lastGen[S.charId] || (now - 864e5 / Math.max(1, cfg.ppd));
  const ps = (j.posts || []).slice(0, Math.max(n, 0)).map((t, i, a) => {
    const m = normMsg(t);
    return { id: uid(), ts: Math.round(lg + (now - lg) * (i + 1) / a.length) - (i < a.length - 1 ? rnd(0, 6e5) : 0), by: 'star', text: fill(m.text || ''), mem: G ? resolveWho(c, m.who) : '', cmts: [], ch: S.charId };
  }).filter(q => q.text);
  const dm = wantDm ? normMsg(j.dm || '') : {}, ak = wantAsk ? normMsg(j.ask || '') : {};
  if (n > 0 && !ps.length && !dm.text && !ak.text) throw new Error('没有生成内容，再试一次');
  if (ps.length) addCmts(ps[ps.length - 1], j.comments);
  ps.forEach(p => { S.posts.push(p); cp({ k: 'star', pid: p.id, text: p.text, ts: p.ts, m: 'fan', mem: p.mem }); });
  if (dm.text) { dk.dm = 1; cp({ k: 'dm', text: fill(dm.text), m: 'fan', mem: G ? resolveWho(c, dm.who) : '' }); }
  if (ak.text) { dk.ask = 1; cp({ k: 'ask', aid: uid(), text: fill(ak.text), m: 'fan', mem: G ? resolveWho(c, ak.who) : '' }); }
  S.fanRep = []; S.lastGen[S.charId] = Date.now();
  if (ps.length) ping(ps[ps.length - 1].text);
}
async function autoCatch() {
  if (busy || S.mode !== 'fan' || Date.now() - lastTry < 6e4) return;
  const c = star(); if (!c || !cfg.auto || subLeft() <= 0) return;
  roll(); if (S.st === '失联') return;
  const lg = S.lastGen[S.charId]; let n = !lg ? 1 : clamp(Math.floor((Date.now() - lg) / (864e5 / Math.max(1, cfg.ppd))), 0, cfg.maxCatch);
  const d = S.dk[S.charId], needD = cfg.dmOn && !(d && d.d === dayKey(0) && d.dm && d.ask);
  if (n < 1 && !needD) return;
  lastTry = Date.now(); await work(() => genStar(n), true);
}
async function refresh(force) {
  const c = star(); if (!c) return toast('先选一位角色当明星');
  if (S.mode !== 'fan') return;
  if (subLeft() <= 0) return toast('订阅已到期，去「我的」续订');
  roll(); if (S.st === '失联') return toast('他今天失联了，明天再看看 ╮(￣▽￣)╭');
  const last = S.posts.filter(p => p.ch === S.charId && p.by === 'star').pop();
  if (!force && last && Date.now() - last.ts < (864e5 / cfg.ppd) * (0.5 + Math.random() * 0.6)) return toast('他还没发新的，稍后再刷（也可以用补帖券）');
  await work(() => genStar(rnd(1, 2)));
}

/* ── 翻牌 ── */
const flipP = () => clamp(cfg.flip + lvI() * 3 + (S.buff > 0 ? 25 : 0), 0, 95);
function tryFlip(o) {
  if (S.mode !== 'fan') return;
  const hit = Math.random() * 100 < flipP(); if (S.buff > 0) S.buff--;
  if (!hit) return;
  let at = Date.now() + cfg.delay * 6e4 * (0.5 + Math.random());
  if (S.rushOn) { S.rushOn = 0; at = Date.now() + 2500; }
  S.pend.push(Object.assign({ id: uid(), at, ch: S.charId }, o)); scheduleDueFlips();
}
async function dueFlips() {
  const due = S.pend.filter(x => x.at <= Date.now());
  if (!due.length) return;
  if (busy) { pendFlipTimer = setTimeout(dueFlips, 8000); return; }
  busy = true; render();
  for (const x of due) {
    try {
      const co = chObj(x.ch); if (!co) throw 0;
      const c = co.isGroup ? (co.members.find(m => m.id === x.mem) || pick(co.members)) : co;
      const p = S.posts.find(q => q.id === x.pid);
      const what = x.kind === 'ask' ? '你之前在群里问粉丝：' + x.q + '。你选中了{nick}的这条回答来回应。' : '你随手回了一条粉丝的留言（翻牌）。';
      const j = await ask(`你是「${c.name}」，一位明星。${card(c)}\n${co.isGroup ? '你所在的团体是「' + co.name + '」。\n' : ''}${what}口吻真实自然，一两句，用{nick}称呼，不要太黏人。亲密度等级：${LV[lvI()][1]}。只输出 JSON：{"text":"..."}`,
        (x.q && x.kind !== 'ask' ? '你被回复的消息：' + x.q + '\n' : '') + '粉丝{nick}说：' + x.t);
      if (j.text) {
        const t = fill(j.text);
        cp({ k: 'star', text: t, q: x.t, flip: 1, pid: x.pid || '', m: 'fan', ch: x.ch, mem: co.isGroup ? c.id : '' });
        if (x.kind === 'cmt' && p) p.cmts.push({ n: c.name, t, ts: Date.now(), star: 1, me: 0, ch: 0 });
        if (x.kind === 'ask') { const a = S.chat.find(q => q.k === 'ask' && q.aid === x.aid); if (a) a.picked = 1; }
        S.flips++; gain(5, 6, '被翻牌了'); ping(t);
        link('我在粉丝平台 Fanfare 上当明星，' + cfg.nick + '是我的粉丝。TA 留言「' + clip(x.t, 40) + '」，我翻牌回了：「' + clip(t, 50) + '」', 2, x.ch, co.isGroup ? c.id : '');
      }
    } catch (e) {}
    S.pend = S.pend.filter(y => y !== x);
  }
  busy = false; save(); render();
}
function scheduleDueFlips() {
  if (pendFlipTimer) clearTimeout(pendFlipTimer);
  if (!S.pend.length) return;
  pendFlipTimer = setTimeout(dueFlips, Math.max(0, Math.min(...S.pend.map(x => x.at)) - Date.now()));
}

/* ── 聊天发送 ── */
function chatRef() { return repTo ? S.chat.find(x => x.id === repTo) : null; }
function send() {
  const inp = $('fanIn'); const t = inp.value.trim(); if (!t) return;
  if (!star()) return toast('先去「我的」选一位角色');
  if (S.mode === 'fan' && subLeft() <= 0) return toast('订阅已到期，去「我的」续订');
  if (S.mode === 'star' && busy) return toast('粉丝们还在回复上一条，稍等一下');
  inp.value = '';
  if (S.mode === 'fan') {
    const ref = chatRef(); repTo = '';
    cp({ k: 'me', text: t, q: ref ? ref.text : '', pid: ref && ref.pid || '', m: 'fan' });
    const n = dn(); if (n.reply < 10) { n.reply++; gain(1, 1); }
    tryFlip({ kind: 'chat', t, q: ref ? ref.text : '', pid: ref && ref.pid || '', mem: ref && ref.mem || '' });
    forceBottom = true; save(); render(true); updComp();
  } else { postStar(t); }
}
async function answerAsk(aid) {
  const a = S.chat.find(x => x.k === 'ask' && x.aid === aid); if (!a || a.done) return;
  const t = await uiPrompt('回答 TA 的问题：\n' + a.text, '');
  if (!t || !String(t).trim()) return;
  a.done = 1; a.ans = String(t).trim(); cp({ k: 'me', text: a.ans, q: a.text, m: 'fan' }); gain(3, 3, '每日一问');
  if (Math.random() * 100 < clamp(35 + lvI() * 6 + (S.buff > 0 ? 25 : 0), 0, 95)) {
    let at = Date.now() + cfg.delay * 3e4 * (0.4 + Math.random() * 0.6); if (S.rushOn) { S.rushOn = 0; at = Date.now() + 2500; }
    S.pend.push({ id: uid(), kind: 'ask', aid, t: a.ans, q: a.text, ch: S.charId, mem: a.mem || '', at }); scheduleDueFlips();
  }
  forceBottom = true; save(); render(true);
}
function heart(id) {
  const it = S.chat.find(x => x.id === id); if (!it) return;
  it.hr = it.hr ? 0 : 1;
  if (it.hr && dn().heart < 5) { dn().heart++; gain(1, 0); }
  save(); render();
}
async function comment(pid, pre) {
  const t = await uiPrompt(pre ? '回复 ' + pre : '发一条评论', pre ? '@' + pre.replace(/^@/, '') + ' ' : '');
  if (!t || !String(t).trim()) return;
  const p = S.posts.find(q => q.id === pid); if (!p) return;
  const txt = String(t).trim();
  p.cmts.push({ n: cfg.nick, t: txt, ts: Date.now(), me: 1, star: 0, ch: 0 });
  const m = /^@(\S+)/.exec(txt), f = m && fans.find(x => x.n === m[1]);
  if (f) { f.love = (f.love || 0) + 1; S.fanRep.push({ fan: f.n, text: clip(txt, 40) }); S.fanRep = S.fanRep.slice(-3); }
  if (S.mode === 'fan' && !f) { const n = dn(); if (n.reply < 10) { n.reply++; gain(1, 1); } tryFlip({ kind: 'cmt', t: txt, pid, mem: p.mem || '' }); }
  save(); render();
}

/* ═════════ star 视角：我发动态，TA 匿名当粉丝 ═════════ */
async function postStar(t) {
  const c = taChar(); if (!c) return;
  const x = X(), p = { id: uid(), ts: Date.now(), by: 'me', text: t, cmts: [], ch: S.charId };
  S.posts.push(p); cp({ k: 'me', pid: p.id, text: t, m: 'star' }); roll();
  S.hot = clamp(S.hot + 8, 0, 100);
  S.fol = Math.round(S.fol * (1 + 0.0015 * (0.5 + Math.random()) * (1 + S.hot / 60))) + rnd(0, 6);
  gain(1, 3, '发动态');
  if (S.hot >= 50 && Math.random() < 0.25) {
    const f = NEWF.find(q => !fans.some(z => z.n === q.n));
    if (f) { fans.push(Object.assign({}, f)); sys('新粉丝「' + f.n + '」入坑了', 'star'); }
  }
  forceBottom = true; save(); render(true);
  await work(async () => {
    if (!x.hid) x.hid = '匿名粉丝' + rnd(1000, 9999);
    const on = !x.endDone && Math.random() * 100 < cfg.fanActive, pct = Math.round(x.leak / cfg.leakAt * 100);
    const ctxStr = '今日状态：' + S.st + (S.ev ? '；今日事件：' + S.ev.n : '');
    const sysP = `你在模拟类似 Bubble 的平台。用户（昵称「${cfg.nick}」）是明星，正在发动态。
${ctxStr}
粉丝库：
${fanList()}
${x.endDone ? '' : '另有一位匿名粉丝「' + x.hid + '」，真实身份是角色「' + c.name + '」。' + card1(c) + '\n他' + (on ? '现在在线，会留一条符合其性格的评论（口吻像普通粉丝，标 isChar:true，不直说身份）。当前露馅程度 ' + pct + '%：越高越容易不小心露出只有熟悉他的人才懂的小习惯（口癖、爱用的词、称呼方式）。' : '现在不在线，不要写他的评论。')}
再写 ${cfg.cmts + (S.hot >= 70 ? 2 : 0)} 条其他粉丝的评论，风格各异，可互相@，不要全是夸。「不对付」的粉丝会互怼。
只输出 JSON：{"comments":[{"fan":"昵称","text":"...","isChar":false}]}`;
    const j = await ask(sysP, '明星的动态：' + t);
    (j.comments || []).forEach(q => { if (q && q.isChar) q.fan = x.hid; });
    const from = p.cmts.length; addCmts(p, j.comments);
    p.cmts.forEach((q, i) => { if (i >= from) { cp({ k: 'fan', pid: p.id, cix: i, n: q.n, text: q.t, ta: q.ch ? 1 : 0, m: 'star', ts: Date.now() + i * 400 }); if (q.ch) { x.leak++; link('我在 Fanfare 上用小号「' + x.hid + '」匿名当' + cfg.nick + '的粉丝，今天在 TA 的动态「' + clip(t, 30) + '」下留了言：「' + clip(q.t, 40) + '」', 2, '', c.id); } } });
    if (x.leak >= cfg.leakAt && !x.endDone && !x.endOpts) await ending();
  });
}
function guess(pid, cix) {
  const p = S.posts.find(q => q.id === pid); if (!p || p.gd) return;
  const q = p.cmts[cix]; if (!q) return;
  p.gd = 1; S.rev[pid] = 1;
  if (q.ch) { p.gok = 1; X().hits++; X().leak += 2; gain(6, 12, '猜中了！就是 TA'); sys('你认出了 TA：「' + X().hid + '」', 'star'); }
  else { gain(1, 0, '猜错了'); sys('不是这条哦，再留意一下 TA 的小习惯', 'star'); }
  save(); render();
  if (X().leak >= cfg.leakAt && !X().endDone && !X().endOpts) work(ending);
}
async function ending() {
  const c = taChar(), x = X(); if (!c || x.endDone) return;
  const j = await ask(`你是「${c.name}」。${card(c)}\n你一直用小号「${x.hid}」匿名当${cfg.nick}（一位明星）的粉丝，今天决定坦白身份。写一条坦白私信（2~4句，完全符合你的性格，真诚，紧张或别扭都可以），再替{nick}想三个可选的回应（每个不超过14字，语气各不同）。只输出 JSON：{"dm":"...","opts":["...","...","..."]}`,
    '{nick}最近的动态：\n' + recent());
  if (!j.dm) throw new Error('坦白没生成出来，再发一条动态试试');
  cp({ k: 'dm', rv: 1, text: fill(j.dm), n: x.hid, m: 'star' });
  x.endOpts = (j.opts || []).slice(0, 3).map(fill); if (x.endOpts.length < 2) x.endOpts = ['我早就猜到了', '原来是你', '谢谢你一直在'];
}
async function endPick(i) {
  const x = X(), t = x.endOpts && x.endOpts[i]; if (!t) return; const c = taChar(); x.endOpts = null;
  cp({ k: 'me', text: t, m: 'star' }); forceBottom = true; save(); render(true);
  await work(async () => {
    const j = await ask(`你是「${c.name}」。${card(c)}\n你刚向${cfg.nick}坦白了你就是匿名粉丝「${x.hid}」，${cfg.nick}回应了你。用你的性格回一两句，真诚自然。只输出 JSON：{"text":"..."}`, cfg.nick + '回应：' + t);
    cp({ k: 'dm', rv: 1, text: fill(j.text || '……谢谢你。'), n: c.name, m: 'star' });
    x.endDone = 1; x.rounds++; gain(15, 30, '匿名线完成');
    link('我一直用「' + x.hid + '」匿名当' + cfg.nick + '的粉丝，今天坦白了身份。' + cfg.nick + '回应我：「' + t + '」', 3, '', c.id);
  });
}
function newRound() { const x = X(); x.hid = ''; x.leak = 0; x.endDone = 0; x.endOpts = null; sys('新一轮匿名线开始了，TA 换了个新马甲', 'star'); toast('已重开匿名线'); }

/* ═════════ 事件（带选择） ═════════ */
function evOpts(e) {
  if (S.mode === 'fan') return ((e.o && e.o.length >= 3) ? e.o : GENT).slice(0, 3).map((x, i) => Object.assign({ t: x }, EF[i]));
  return ((e.so && e.so.length >= 3) ? e.so : SOT).slice(0, 3).map((x, i) => Object.assign({ t: x }, SF[i]));
}
async function pickEv(i) {
  const e = S.ev; if (!e || S.evDone) return;
  const o = evOpts(e)[i]; if (!o) return;
  const c = star(); if (!c) return toast('先选一位角色');
  if (S.mode === 'fan') { if (o.c < 0 && S.coins < -o.c) return toast('应援值不够'); gain(o.i, o.c, '事件'); }
  else { S.hot = clamp(S.hot + o.h, 0, 100); S.fol = Math.max(0, Math.round(S.fol * (1 + o.f / 100))); gain(2, 2, '事件'); }
  S.evDone = 1; sys('【' + e.n + '】' + (S.mode === 'fan' ? '你选择了：' : '你的应对：') + o.t); save(); render();
  await work(async () => {
    let j;
    if (S.mode === 'fan') {
      j = await ask(`你在模拟类似 Bubble 的明星粉丝平台。明星是「${c.name}」。${card(c)}\n今日事件：${e.n}，${e.t}\n粉丝{nick}的态度：${o.t}（${o.tone}）\n粉丝库：\n${fanList()}\n写：star=明星看到后发给{nick}的一条短消息（真实自然，一两句${c.isGroup ? '；团体时 star 写成带 who（成员名）和 text 两个字段的对象' : ''}）；comments=${cfg.cmts} 条粉丝评论（对事件有不同反应，会分成不同阵营，可互怼）；camp=一句话概括粉丝圈走向。只输出 JSON：{"star":"...","comments":[{"fan":"昵称","text":"..."}],"camp":"..."}`, '最近：\n' + recent());
      const sm = normMsg(j.star || ''); if (sm.text) {
        const p = { id: uid(), ts: Date.now(), by: 'star', text: fill(sm.text), mem: c.isGroup ? resolveWho(c, sm.who) : '', cmts: [], ch: S.charId }; addCmts(p, j.comments);
        S.posts.push(p); cp({ k: 'star', pid: p.id, text: p.text, m: 'fan', mem: p.mem }); ping(p.text);
      }
      link('粉丝平台 Fanfare 上发生了「' + e.n + '」，' + cfg.nick + '的态度是：' + o.t, 2);
    } else {
      j = await ask(`你在模拟类似 Bubble 的平台。用户（昵称「${cfg.nick}」）是明星。今日事件：${e.n}，${e.t}\n明星的应对：${o.t}（${o.tone}）\n粉丝库：\n${fanList()}\n写 ${cfg.cmts} 条粉丝对这个应对的反应（会分成不同阵营，可互怼），再用 camp 一句话概括粉丝圈走向。只输出 JSON：{"comments":[{"fan":"昵称","text":"..."}],"camp":"..."}`, '最近：\n' + recent());
      const p = { id: uid(), ts: Date.now(), by: 'me', text: '【' + e.n + '】' + o.t, cmts: [], ch: S.charId }; addCmts(p, j.comments);
      S.posts.push(p); cp({ k: 'me', pid: p.id, text: p.text, m: 'star' });
      p.cmts.forEach((q, k) => cp({ k: 'fan', pid: p.id, cix: k, n: q.n, text: q.t, ta: 0, m: 'star', ts: Date.now() + k * 400 }));
    }
    S.evRes = { n: e.n, pick: o.t, camp: fill(j.camp || '') };
    S.evLog.unshift({ ts: Date.now(), n: e.n, pick: o.t, camp: fill(j.camp || '') }); S.evLog = S.evLog.slice(0, 5);
    if (S.evRes.camp) sys('粉丝圈动向：' + S.evRes.camp);
  });
}

/* ═════════ 活动：签到 / 抢票 / 打榜 / 商店 ═════════ */
function checkin() {
  if (S.ckDay === dayKey(0)) return toast('今天已经签到过啦');
  S.streak = S.ckLast === dayKey(1) ? S.streak + 1 : 1; S.ckDay = dayKey(0); S.ckLast = dayKey(0);
  gain(3, 5 + Math.min(S.streak, 7), '签到第 ' + S.streak + ' 天'); save(); render();
}
function vote(kind) {
  voteInit(); const v = S.vote;
  if (kind === 'free') { if (dn().vote >= 3) return toast('今天的免费票用完了'); dn().vote++; v.mine += 10; }
  else { if (S.coins < 5) return toast('应援值不够'); S.coins -= 5; v.mine += 15; }
  toast('打榜 +' + (kind === 'free' ? 10 : 15) + ' 票'); save(); render();
}
function buy(k) { const it = ITEMS[k]; if (!it) return; if (S.coins < it.p) return toast('应援值不够'); S.coins -= it.p; S.inv[k]++; toast('购买了「' + it.n + '」'); save(); render(); }
function useItem(k) {
  if (!S.inv[k]) return toast('没有这个道具');
  if (k === 'stick') { S.buff += 5; }
  else if (k === 'rush') { if (S.rushOn) return toast('加急券已经待生效了'); S.rushOn = 1; }
  else if (k === 'fill') { if (S.mode !== 'fan') return toast('补帖券只在粉丝视角用'); roll(); if (S.st === '失联') return toast('他今天失联了，券留着明天用'); S.inv[k]--; save(); refresh(true); return; }
  S.inv[k]--; toast('已使用「' + ITEMS[k].n + '」'); save(); render();
}
function renew() {
  const cost = 40; if (S.coins < cost) return toast('续订需要 ' + cost + ' 应援值');
  S.coins -= cost; const xs = X(); if (subLeft() <= 0) xs.subAt = Date.now(); else xs.subAt += cfg.subDays * 864e5;
  toast('续订成功，+' + cfg.subDays + ' 天'); save(); render();
}
function runGame() {
  if (dn().tix) return toast('今天抢过票了，明天再来');
  dn().tix = 1; save();
  const a = $('fanfareApp'), g = document.createElement('div'); g.className = 'ff-game';
  g.innerHTML = '<div class="ff-g-t">演唱会开票</div><div class="ff-g-n" id="fanGn">3</div><button class="ff-g-b" id="fanGb" disabled>抢票</button><div class="ff-g-s" id="fanGs">准备…</div>';
  a.appendChild(g);
  const gn = $('fanGn'), gb = $('fanGb'), gs = $('fanGs'); let n = 3, taps = 0, live = false;
  const iv = setInterval(() => {
    n--; if (n > 0) { gn.textContent = n; return; }
    clearInterval(iv); live = true; gb.disabled = false; gn.textContent = 'GO'; gs.textContent = '6 秒内狂点！'; let left = 6;
    const t2 = setInterval(() => { left--; gn.textContent = left; if (left <= 0) { clearInterval(t2); live = false; end(); } }, 1000);
  }, 1000);
  gb.onclick = () => { if (live) { taps++; gs.textContent = taps + ' 次'; } };
  function end() {
    gb.disabled = true; const c = clamp(2 + Math.floor(taps / 5), 2, 16);
    const tier = taps >= 40 ? '前排正中' : taps >= 25 ? '内场' : taps >= 12 ? '看台' : '后排站票';
    gn.textContent = '✓'; gs.textContent = '抢到了「' + tier + '」！+' + c + ' 应援值';
    gain(2, c, '抢票'); sys('抢票成功：' + tier + '（' + taps + ' 次点击）'); save();
    setTimeout(() => { g.remove(); render(); }, 2000);
  }
}

/* ═════════ UI ═════════ */
const TABS = [['list', '明星'], ['chat', '聊天'], ['feed', '广场'], ['act', '活动'], ['me', '我的']];

function applyTheme() {
  const el = $('fanfareApp'); if (!el) return;
  const dark = lum(TH.bg) < 0.45;
  const v = { '--ff-ac': TH.ac, '--ff-ac2': TH.ac2, '--ff-bg': TH.bg, '--ff-card': TH.card,
    '--ff-ink': dark ? '#eceaf8' : '#1e1a40', '--ff-sub': dark ? '#a09cc0' : '#7872a0',
    '--ff-bs': TH.bs, '--ff-bst': lum(TH.bs) < 0.55 ? '#f4f2ff' : '#1e1a40',
    '--ff-bm': TH.bm, '--ff-bmt': lum(TH.bm) < 0.62 ? '#ffffff' : '#2a2418',
    '--ff-rad': TH.rad + 'px', '--ff-fs': TH.fs + 'px', '--ff-avr': TH.av };
  Object.keys(v).forEach(k => el.style.setProperty(k, v[k]));
  el.classList.toggle('ff-flat', !TH.shadow); el.classList.toggle('ff-dark', dark);
  let u = $('fanUserCss'); if (!u) { u = document.createElement('style'); u.id = 'fanUserCss'; document.head.appendChild(u); }
  u.textContent = TH.css || '';
}
function chatBg() {
  if (TH.cbg === 'img' && TH.img) return "background:url('" + TH.img + "') center/cover";
  if (TH.cbg === 'grad') return 'background:linear-gradient(180deg,color-mix(in srgb,var(--ff-ac2) 28%,var(--ff-bg)),var(--ff-bg))';
  if (TH.cbg === 'dots') return 'background-color:var(--ff-bg);background-image:radial-gradient(color-mix(in srgb,var(--ff-ac) 20%,transparent) 1.2px,transparent 1.5px);background-size:16px 16px';
  if (TH.cbg === 'solid') return 'background:' + TH.cbgC;
  return '';
}
function pickImg(max, sq, cb) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
  i.onchange = () => {
    const f = i.files && i.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const im = new Image();
      im.onload = () => {
        const cv = document.createElement('canvas'), cx = cv.getContext('2d');
        if (sq) { const m = Math.min(im.width, im.height), s = Math.min(1, max / m); cv.width = cv.height = Math.round(m * s); cx.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, cv.width, cv.height); }
        else { const s = Math.min(1, max / Math.max(im.width, im.height)); cv.width = Math.round(im.width * s); cv.height = Math.round(im.height * s); cx.drawImage(im, 0, 0, cv.width, cv.height); }
        cb(cv.toDataURL('image/jpeg', 0.82));
      };
      im.src = r.result;
    };
    r.readAsDataURL(f);
  };
  i.click();
}

/* ── 顶部信息条 ── */
function stripHtml() {
  const c = star(); if (!c) return '';
  const fm = S.mode === 'fan', x = X(), sc = S.st || '休息';
  const dot = `<span class="ff-dot" style="background:${sc === '失联' ? 'var(--ff-hot)' : 'var(--ff-green)'}"></span>`;
  const sub = fm ? `${dot}${esc(sc)}${c.isGroup ? ' · ' + c.members.length + ' 人' : ''} · 订阅 D-${Math.max(0, subLeft())} · ${LV[lvI()][1]}`
                 : `热度 ${S.hot} · ${Number(S.fol).toLocaleString('zh-CN')} 粉丝${x.endDone ? '' : ' · 匿名线 ' + x.leak + '/' + cfg.leakAt}`;
  const bg = TH.hero ? `style="background-image:linear-gradient(color-mix(in srgb,var(--ff-card) 55%,transparent),color-mix(in srgb,var(--ff-card) 80%,transparent)),url('${TH.hero}');background-size:cover;background-position:center"` : '';
  const name = fm ? sname() : cfg.nick;
  return `<div class="ff-strip" ${bg}><div class="ff-st-tap" data-act="tolist">${av(fm ? 'star' : 'me', name)}<div class="ff-st-i"><b>${esc(name)}${fm && c.isGroup ? '<span class="ff-gbadge">团</span>' : ''}</b><small>${sub}</small></div></div>
    <button class="ff-mpill" data-act="mode" data-v="${fm ? 'star' : 'fan'}">${fm ? '粉丝视角' : '明星视角'} ⇄</button></div>`;
}

/* ── 聊天页（泡泡式） ── */
function msgHtml(it, p0) {
  const fm = S.mode === 'fan', nm = sname(), mc = it.mem ? memById(it.mem) : null;
  if (it.k === 'sys') return `<div class="ff-sys"><span>${esc(it.text)}</span></div>`;
  if (it.k === 'dm') return `<div class="ff-dm${it.rv ? ' rv' : ''}"><div class="ff-dm-h">${it.rv ? '✦ ' + esc(it.n || '匿名粉丝') + ' 的私信' : (mc ? '✦ ' + esc(mc.name) + ' 的专属私信 · 只发给你' : '✦ 专属私信 · 只发给你')}</div><div class="ff-dm-t">${esc(it.text)}</div><div class="ff-dm-f">${fmtTime(it.ts)}</div></div>`;
  if (it.k === 'ask') return `<div class="ff-ask"><div class="ff-ask-h">${mc ? esc(mc.name) + ' · ' : ''}今日一问</div><div class="ff-ask-t">${esc(it.text)}</div>${it.done ? `<div class="ff-ask-d">已回答：${esc(clip(it.ans, 40))}${it.picked ? ' · 被 TA 选中 ✦' : ''}</div>` : `<button class="ff-ask-b" data-act="ans" data-v="${it.aid}">回答</button>`}</div>`;
  const qt = it.q ? `<div class="ff-qt">${esc(clip(it.q, 40))}</div>` : '';
  if (it.k === 'star') return `<div class="ff-m ff-l">${mc ? avChar(mc) : av('star', nm)}<div class="ff-mb"><div class="ff-nm">${esc(mc ? mc.name : nm)}<span class="ff-star-badge">STAR</span></div>${qt}
    <div class="ff-bub ff-bs${repTo === it.id ? ' ff-sel' : ''}" data-act="pick" data-v="${it.id}">${esc(it.text)}</div>
    <div class="ff-t">${fmtTime(it.ts)}<button class="ff-hrt${it.hr ? ' on' : ''}" data-act="hrt" data-v="${it.id}">♥</button></div></div></div>`;
  if (it.k === 'me') return `<div class="ff-m ff-r"><div class="ff-mb">${!fm ? `<div class="ff-nm">${esc(cfg.nick)}<span class="ff-star-badge">明星</span></div>` : ''}${qt}<div class="ff-bub ff-bm">${esc(it.text)}</div><div class="ff-t">${fmtTime(it.ts)}</div></div></div>`;
  if (it.k === 'fan') {
    const p = S.posts.find(q => q.id === it.pid), live = p && !p.gd && p.cmts.some(q => q.ch);
    const tag = it.ta && p && p.gd ? '<span class="ff-ta-tag">TA</span>' : '';
    return (live && p0 !== it.pid ? `<div class="ff-sys"><span>🔍 这几条里藏着 TA，点你怀疑的那条</span></div>` : '') +
      `<div class="ff-m ff-l">${`<div class="ff-av">${esc((it.n || '?')[0])}</div>`}<div class="ff-mb"><div class="ff-nm">${esc(it.n)}${tag}</div>
      <div class="ff-bub ff-bs${live ? ' ff-gs' : ''}" ${live ? `data-act="guess" data-v="${it.pid}|${it.cix}"` : ''}>${esc(it.text)}</div><div class="ff-t">${fmtTime(it.ts)}</div></div></div>`;
  }
  return '';
}
function chatHtml() {
  const c = star(); if (!c) return '<p class="ff-d">还没有角色，先去「微信」里创建一位吧。</p>';
  const items = mineChat(), fm = S.mode === 'fan'; let h = '', ld = '', lp = '';
  if (!items.length) h = `<div class="ff-sys"><span>${fm ? '订阅成功！打开就会收到 TA 的消息' : '发第一条动态吧，TA 可能正匿名看着你'}</span></div>`;
  items.forEach(it => {
    const d = dayLabel(it.ts); if (d !== ld) { h += `<div class="ff-sys"><span>${d}</span></div>`; ld = d; }
    h += msgHtml(it, lp); lp = it.k === 'fan' ? it.pid : '';
  });
  const x = X();
  if (!fm && x.endOpts) h += `<div class="ff-opts">${x.endOpts.map((o, i) => `<button data-act="endpick" data-v="${i}">${esc(o)}</button>`).join('')}</div>`;
  if (busy) h += `<div class="ff-m ff-l">${av('star', fm ? sname() : '?')}<div class="ff-mb"><div class="ff-bub ff-bs ff-typing"><i></i><i></i><i></i></div></div></div>`;
  return `<div class="ff-chat" style="${chatBg()}">${h}</div>`;
}

/* ── 明星列表（多订阅 / 团体） ── */
function pickerHtml() {
  const isG = picker.kind === 'grp', cs = allChars(), cand = isG ? cs : cs.filter(c => !S.subs.includes(c.id));
  const chips = cand.length ? cand.map(c => `<button data-act="pksel" data-v="${esc(c.id)}" class="${picker.sel.includes(c.id) ? 'on' : ''}">${esc(c.name)}</button>`).join('') : '<span class="ff-d" style="padding:6px">没有可选的角色了</span>';
  return `<div class="ff-card ff-pad ff-picker"><b>${isG ? '组建团体：选 2 位以上成员' : '选择要订阅的明星（可多选）'}</b>${isG ? `<input data-pk="name" value="${esc(picker.name)}" placeholder="团体名（留空自动取名）" maxlength="16">` : ''}<div class="ff-chips" style="padding:8px 0">${chips}</div><div class="ff-btnrow" style="padding:0"><button class="ff-sub-btn" data-act="pkx">取消</button><button class="ff-main ff-sm" data-act="pkok" style="flex:1;margin:8px 0">${isG ? '创建团体' : '订阅'}</button></div></div>`;
}
function listHtml() {
  const fm = S.mode === 'fan';
  let h = `<div class="ff-section-title">我的明星 <span>${S.subs.length} 个订阅</span></div>`;
  S.subs.forEach(id => {
    const co = chObj(id); if (!co) return;
    const xs = X(id), items = S.chat.filter(q => q.ch === id && q.m === S.mode && q.k !== 'sys'), last = items[items.length - 1];
    const un = fm ? S.chat.filter(q => q.ch === id && q.m === 'fan' && (q.k === 'star' || q.k === 'dm' || q.k === 'ask') && q.ts > xs.seen).length : 0;
    const sub = fm ? LV[lvAt(id)][1] + ' · D-' + Math.max(0, subLeft(id)) : '热度 ' + S.hot + (xs.endDone ? ' · 已坦白' : ' · 匿名线 ' + xs.leak + '/' + cfg.leakAt);
    const avh = co.isGroup ? avGroup(co) : (id === S.charId ? av('star', co.name) : avChar(co));
    const lm = last && last.mem ? memById(last.mem) : null;
    const when = last ? (dayLabel(last.ts) === '今天' ? fmtTime(last.ts) : dayLabel(last.ts)) : '';
    h += `<div class="ff-lcard${id === S.charId ? ' on' : ''}" data-act="open" data-v="${esc(id)}">${avh}<div class="ff-lc-i"><div class="ff-lc-n"><b>${esc(co.isGroup || id !== S.charId ? co.name : sname())}</b>${co.isGroup ? '<span class="ff-gbadge">团</span>' : ''}<span class="ff-lc-t">${when}</span></div>
      <div class="ff-lc-p">${last ? esc(clip((last.k === 'me' ? '我：' : lm ? lm.name + '：' : '') + (last.text || ''), 36)) : '还没有消息'}</div><div class="ff-lc-m">${sub}${co.isGroup ? ' · ' + co.members.length + ' 人' : ''}</div></div>${un ? `<i class="ff-ub">${un}</i>` : ''}</div>`;
  });
  h += `<div class="ff-btnrow"><button class="ff-sub-btn" data-act="pk" data-v="sub">＋ 订阅新明星</button><button class="ff-sub-btn" data-act="pk" data-v="grp">＋ 组建团体</button></div>`;
  if (picker) h += pickerHtml();
  return h + `<p class="ff-note">点顶部的头像条可以随时回到这里。每位明星 / 团体的聊天、亲密度、订阅天数都是分开的。</p>`;
}

/* ── 广场（评论区） ── */
function feedHtml() {
  const c = star(); if (!c) return '<p class="ff-d">还没有角色，先去「微信」里创建一位吧。</p>';
  const fm = S.mode === 'fan';
  const filterBar = `<div class="ff-filter">${[['all', '全部'], ['me', fm ? '我评论过的' : '有 TA 的']].map(t => `<button data-act="ftab" data-v="${t[0]}" class="${subTab === t[0] ? 'on' : ''}">${t[1]}</button>`).join('')}</div>`;
  let list = [...myPosts()].reverse().filter(p => fm ? p.by === 'star' : p.by === 'me');
  if (subTab === 'me') list = list.filter(p => fm ? p.cmts.some(x => x.me) : p.cmts.some(x => x.ch));
  let h = list.length ? '' : `<p class="ff-d">${fm ? '还没有动态，去聊天页看看 TA 发了什么。' : '发一条动态，看看粉丝怎么说。'}</p>`;
  list.forEach(p => {
    const mine = p.by === 'me', hasTa = !fm && mine && p.cmts.some(x => x.ch);
    const pend = S.pend.find(x => x.pid === p.id), pm = !mine && p.mem ? memById(p.mem) : null, nm = mine ? cfg.nick : (pm ? pm.name : sname());
    let ch = '';
    p.cmts.forEach((x, i) => {
      const tag = x.ch && (S.rev[p.id] || p.gd) ? '<span class="ff-ta-tag">TA</span>' : '';
      ch += `<div class="ff-c${x.star ? ' star' : ''}${x.me ? ' me' : ''}" ${!x.me && !x.star ? `data-act="rcmt" data-v="${p.id}|${i}"` : ''}><span class="ff-cn">${esc(x.n)}${tag}</span><span class="ff-ct">${esc(x.t)}</span><span class="ff-cts">${fmtTime(x.ts)}</span></div>`;
    });
    h += `<div class="ff-post${mine ? ' ff-post-me' : ''}">${pm ? avChar(pm) : av(mine ? 'me' : 'star', nm)}<div class="ff-post-body">
      <div class="ff-post-name">${esc(nm)}</div><div class="ff-bub ${mine ? 'ff-bm' : 'ff-bs'}">${esc(p.text)}</div>
      <div class="ff-meta"><span>${fmtDT(p.ts)}</span>${pend ? '<span class="ff-pend-hint">待翻牌…</span>' : ''}
        <button class="ff-meta-btn" data-act="cmt" data-v="${p.id}">评论</button>
        ${hasTa && !p.gd ? `<button class="ff-meta-btn" data-act="giveup" data-v="${p.id}">直接揭晓</button>` : ''}
        <button class="ff-meta-btn ff-del" data-act="delp" data-v="${p.id}">删除</button></div>
      ${ch ? `<div class="ff-cmts">${ch}</div>` : ''}</div></div>`;
  });
  return `${filterBar}<div class="ff-feed">${h}</div>`;
}

/* ── 活动页 ── */
function actHtml() {
  const fm = S.mode === 'fan', c = star(); roll(); voteInit();
  const ck = S.ckDay === dayKey(0);
  let h = `<div class="ff-card ff-today"><div class="ff-today-r"><div><b>${fm ? '今日行程' : '今日热度'}</b><small>${fm ? esc(S.st || '休息') : '热度 ' + S.hot + ' / 100'}</small></div>
    <button class="ff-main ff-sm" data-act="ck" ${ck ? 'disabled' : ''}>${ck ? '已签到 · 连续 ' + S.streak + ' 天' : '每日签到'}</button></div></div>`;
  /* 事件 */
  if (S.ev) {
    h += `<div class="ff-section-title">今日事件</div><div class="ff-card ff-evc"><div class="ff-evc-n"><span class="ff-ev-dot"></span>${esc(S.ev.n)}</div><small>${esc(S.ev.t)}</small>`;
    if (!S.evDone) h += `<div class="ff-evc-q">${fm ? '你打算怎么做？' : '你要怎么应对？'}</div>` + evOpts(S.ev).map((o, i) => `<button class="ff-opt" data-act="ev" data-v="${i}" ${busy ? 'disabled' : ''}><b>${esc(o.t)}</b><em>${fm ? (o.i ? '+' + o.i + ' 亲密' : '') + (o.c ? ' ' + (o.c > 0 ? '+' : '') + o.c + ' 应援' : '') : '热度 ' + (o.h > 0 ? '+' : '') + o.h}</em></button>`).join('');
    else h += `<div class="ff-evc-d">已处理${S.evRes ? '：' + esc(S.evRes.pick) + (S.evRes.camp ? '<br>粉丝圈：' + esc(S.evRes.camp) : '') : ''}</div>`;
    h += '</div>';
  }
  /* 抢票 + 打榜 */
  const v = S.vote, rows = [{ n: esc(sname()), v: v.mine, me: 1 }].concat(v.npc.map(n => ({ n: n.n, v: n.v }))).sort((a, b) => b.v - a.v), mx = Math.max(1, rows[0].v);
  h += `<div class="ff-section-title">应援活动</div><div class="ff-card ff-pad">
    <div class="ff-act-row"><div><b>演唱会抢票</b><small>6 秒狂点，按手速分座位，赚应援值</small></div><button class="ff-main ff-sm" data-act="game" ${dn().tix ? 'disabled' : ''}>${dn().tix ? '今日已抢' : '开抢'}</button></div>
    <div class="ff-act-row ff-top"><div><b>应援打榜</b><small>今日榜首次日奖励 20 应援值</small></div></div>
    ${rows.map((r, i) => `<div class="ff-rank"><span>${i + 1}</span><em>${r.n}</em><div class="ff-pbar"><i style="width:${Math.round(r.v / mx * 100)}%" class="${r.me ? 'me' : ''}"></i></div><b>${r.v}</b></div>`).join('')}
    <div class="ff-btnrow"><button class="ff-sub-btn" data-act="vf">免费投票 ${3 - dn().vote}/3</button><button class="ff-sub-btn" data-act="vp">加推 5 应援值 → +15 票</button></div></div>`;
  /* 商店 */
  h += `<div class="ff-section-title">应援商店 <span>应援值 ${S.coins}</span></div><div class="ff-card">` + Object.keys(ITEMS).map(k => `<div class="ff-row"><div class="ff-row-info"><b>${ITEMS[k].n}</b><small>${ITEMS[k].d}</small></div>
    <span class="ff-own">×${S.inv[k]}</span><button class="ff-icon-btn ff-use" data-act="use" data-v="${k}" ${S.inv[k] ? '' : 'disabled'}>使用</button><button class="ff-icon-btn ff-buyb" data-act="buy" data-v="${k}">${ITEMS[k].p}</button></div>`).join('') + '</div>' +
    `<p class="ff-note">${S.buff > 0 ? '荧光棒生效中：还剩 ' + S.buff + ' 次 · ' : ''}${S.rushOn ? '加急券待生效 · ' : ''}翻牌概率现在是 ${flipP()}%</p>`;
  if (S.evLog.length) h += `<div class="ff-section-title">事件记录</div><div class="ff-card">${S.evLog.map(e => `<div class="ff-row"><div class="ff-row-info"><b>${esc(e.n)}</b><small>${fmtDT(e.ts)} · ${esc(e.pick)}${e.camp ? '<br>' + esc(e.camp) : ''}</small></div></div>`).join('')}</div>`;
  return h;
}

/* ── 我的 ── */
function meHtml() {
  const segs = [['ov', '总览'], ['fans', '粉丝'], ['evs', '事件'], ['cfg', '参数'], ['th', '美化']];
  const bar = `<div class="ff-seg">${segs.map(s => `<button data-act="mesub" data-v="${s[0]}" class="${meSub === s[0] ? 'on' : ''}">${s[1]}</button>`).join('')}</div>`;
  return bar + ({ ov: ovHtml, fans: fansHtml, evs: evsHtml, cfg: cfgHtml, th: thHtml }[meSub] || ovHtml)();
}
function ovHtml() {
  const c = star(), x = X(), i = lvI(), nx = LV[i + 1], pct = nx ? Math.round((x.intim - LV[i][0]) / (nx[0] - LV[i][0]) * 100) : 100;
  const fm = S.mode === 'fan';
  const chips = `<button class="ff-sub-btn" data-act="tolist" style="margin:0 16px 10px;width:calc(100% - 32px)">明星列表 · 管理订阅 / 组团 ⇄</button>`;
  return `<div class="ff-section-title">当前明星</div>${chips}
  <div class="ff-card ff-fc"><div class="ff-fc-h">${av(fm ? 'star' : 'me', fm ? sname() : cfg.nick)}<div><b>${esc(fm ? (c ? sname() : '—') : cfg.nick)}</b><small>${LV[i][1]}粉 · 亲密度 ${x.intim}${nx ? ' / ' + nx[0] : ' · 满级'}</small></div></div>
  <div class="ff-pbar ff-lvbar"><i style="width:${pct}%"></i></div>
  <div class="ff-stats"><div><b>${S.coins}</b><small>应援值</small></div><div><b>${S.flips}</b><small>被翻牌</small></div><div><b>${S.streak}</b><small>连续签到</small></div><div><b>${fm ? Math.max(0, subLeft()) : S.hot}</b><small>${fm ? '订阅剩余天' : '热度'}</small></div></div></div>
  ${fm ? `<button class="ff-main" data-act="renew">续订（40 应援值，+${cfg.subDays} 天）</button>` :
    `<div class="ff-card ff-pad"><div class="ff-act-row"><div><b>匿名线进度</b><small>TA 的马甲：${esc(x.hid || '还没出现')} · 已猜中 ${x.hits} 次 · 已完成 ${x.rounds} 轮</small></div></div><div class="ff-pbar ff-lvbar"><i style="width:${Math.min(100, Math.round(x.leak / cfg.leakAt * 100))}%"></i></div></div>
    <button class="ff-main" data-act="newround">${x.endDone ? '重开一轮匿名线' : '重置匿名线进度'}</button>`}
  ${c && c.isGroup ? `<p class="ff-note">成员：${esc(c.members.map(m => m.name).join('、'))}</p>` : ''}
  <button class="ff-sub-btn" data-act="reset">清空动态，重新开始</button>
  <button class="ff-sub-btn" data-act="unsub">${grp() ? '解散团体' : '取消订阅'}</button>`;
}
function fansHtml() {
  const rows = fans.map((f, i) => `<div class="ff-row"><div class="ff-row-av">${esc(f.n[0])}</div><div class="ff-row-info"><b>${esc(f.n)}</b><em>${esc(f.k)}</em><small>${esc(f.s)}${f.rival ? ' · 死对头：' + esc(f.rival) : ''}${f.love ? ' · 好感 ' + f.love : ''}</small></div><button class="ff-icon-btn" data-act="delfans" data-v="${i}">×</button></div>`).join('');
  return `<div class="ff-section-title">粉丝圈 <span>${fans.length} 人 · 点评论区的粉丝可以回复，聊多了会更熟</span></div><div class="ff-card">${rows || '<p class="ff-d">还没有粉丝</p>'}</div><button class="ff-main" data-act="addfans">+ 添加粉丝</button>`;
}
function evsHtml() {
  const rows = evs.map((e, i) => `<div class="ff-row"><div class="ff-row-info"><b>${esc(e.n)}</b><small>${esc(e.t)}${e.o ? '<br>选项：' + esc(e.o.join(' / ')) : ''}</small></div><button class="ff-tg-btn${e.on ? ' on' : ''}" data-act="tg" data-v="${i}">${e.on ? '开' : '关'}</button><button class="ff-icon-btn" data-act="delevs" data-v="${i}">×</button></div>`).join('');
  return `<div class="ff-section-title">事件池 <span>${evs.filter(e => e.on).length} 个已开启</span></div><div class="ff-card">${rows}</div><button class="ff-main" data-act="addevs">+ 添加事件</button>`;
}
function cfgHtml() {
  const rows = Object.keys(LB).map(k => {
    const [label, min, max] = LB[k];
    const inp = min === null ? `<input data-cfg="${k}" value="${esc(cfg[k])}" placeholder="${esc(DC[k])}">` : `<input type="number" data-cfg="${k}" min="${min}" max="${max}" value="${cfg[k]}">`;
    return `<div class="ff-row ff-set-row"><div class="ff-set-label">${label}</div>${inp}</div>`;
  }).join('');
  const tg = Object.keys(TG).map(k => `<div class="ff-row ff-set-row"><div class="ff-set-label">${TG[k]}</div><button class="ff-tg-btn${cfg[k] ? ' on' : ''}" data-act="cfgtg" data-v="${k}">${cfg[k] ? '开' : '关'}</button></div>`).join('');
  return `<div class="ff-section-title">功能开关</div><div class="ff-card">${tg}</div><div class="ff-section-title">参数设置</div><div class="ff-card">${rows}</div>`;
}
function thHtml() {
  const pres = Object.keys(PRE).map(k => `<button class="ff-pre${TH.pre === k ? ' on' : ''}" data-act="pre" data-v="${k}" style="--a:${PRE[k].ac};--b:${PRE[k].bg}"><i></i>${PRE[k].n}</button>`).join('');
  const cols = TH_COL.map(c => `<div class="ff-row ff-set-row"><div class="ff-set-label">${c[1]}</div><input type="color" data-th="${c[0]}" value="${TH[c[0]]}"></div>`).join('');
  const rg = (k, l, a, b) => `<div class="ff-row ff-set-row"><div class="ff-set-label">${l}（<span id="fanv_${k}">${TH[k]}</span>）</div><input type="range" data-th="${k}" min="${a}" max="${b}" value="${TH[k]}"></div>`;
  const sel = (k, l, o) => `<div class="ff-row ff-set-row"><div class="ff-set-label">${l}</div><select data-th="${k}" data-re="1">${o.map(x => `<option value="${x[0]}"${String(TH[k]) === x[0] ? ' selected' : ''}>${x[1]}</option>`).join('')}</select></div>`;
  const img = (k, l, has) => `<div class="ff-row ff-set-row"><div class="ff-set-label">${l}${has ? '（已设置）' : ''}</div><span class="ff-btns"><button class="ff-icon-btn" data-act="img" data-v="${k}">上传</button>${has ? `<button class="ff-icon-btn" data-act="imgx" data-v="${k}">清除</button>` : ''}</span></div>`;
  return `<div class="ff-section-title">主题预设</div><div class="ff-pres">${pres}</div>
  <div class="ff-section-title">配色</div><div class="ff-card">${cols}</div>
  <div class="ff-section-title">气泡与字体</div><div class="ff-card">${rg('rad', '气泡圆角', 0, 26)}${rg('fs', '字号', 12, 19)}${sel('av', '头像形状', [['50%', '圆形'], ['30%', '圆角'], ['8px', '方形']])}${sel('shadow', '气泡阴影', [['1', '开'], ['0', '关']])}</div>
  <div class="ff-section-title">背景与头像</div><div class="ff-card">${sel('cbg', '聊天背景', [['none', '纯色'], ['dots', '圆点'], ['grad', '渐变'], ['solid', '自定义色'], ['img', '图片']])}
  ${TH.cbg === 'solid' ? `<div class="ff-row ff-set-row"><div class="ff-set-label">背景色</div><input type="color" data-th="cbgC" value="${TH.cbgC}"></div>` : ''}
  ${TH.cbg === 'img' ? img('img', '聊天背景图', TH.img) : ''}${img('hero', '顶部信息条背景', TH.hero)}${img('avS', '明星头像（覆盖角色头像）', TH.avS)}${img('avM', '我的头像', TH.avM)}</div>
  <div class="ff-section-title">自定义 CSS <span>选择器请以 #fanfareApp 开头</span></div>
  <textarea class="ff-css" data-th="css" rows="5" placeholder="#fanfareApp .ff-bs{ border:1px solid red }">${esc(TH.css)}</textarea>
  <div class="ff-btnrow"><button class="ff-sub-btn" data-act="thcopy">复制主题</button><button class="ff-sub-btn" data-act="thin">导入主题</button><button class="ff-sub-btn" data-act="thx">恢复默认</button></div>`;
}

/* ── 渲染 ── */
function updComp() {
  const cp_ = $('fanComp'); if (!cp_) return;
  const on = tab === 'chat' && !!star(); cp_.classList.toggle('hidden', !on);
  if (!on) return;
  const fm = S.mode === 'fan', exp = fm && subLeft() <= 0, inp = $('fanIn');
  inp.disabled = exp; inp.placeholder = exp ? '订阅已到期，去「我的」续订' : fm ? '给 ' + sname() + ' 留言…' : '发一条动态给粉丝…';
  const r = $('fanRep'), ref = chatRef();
  r.classList.toggle('hidden', !ref); r.innerHTML = ref ? `<span>回复：${esc(clip(ref.text, 26))}</span><button data-act="unrep">×</button>` : '';
  $('fanTray').classList.toggle('hidden', !trayOpen);
  $('fanTray').innerHTML = `<button data-act="ck">签到</button>${fm ? '<button data-act="ref">刷新动态</button>' : ''}<button data-act="use" data-v="stick">荧光棒 ×${S.inv.stick}</button><button data-act="use" data-v="rush">加急券 ×${S.inv.rush}</button>${fm ? `<button data-act="use" data-v="fill">补帖券 ×${S.inv.fill}</button>` : ''}`;
}
function render(bottom) {
  const b = $('fanBody'); if (!b) return;
  try {
    applyTheme();
    $('fanNav').innerHTML = TABS.map(t => `<button data-tab="${t[0]}" class="${tab === t[0] ? 'on' : ''}">${t[1]}${t[0] === 'act' && S.ev && !S.evDone ? '<i class="ff-nd"></i>' : ''}</button>`).join('');
    $('fanTitle').textContent = star() ? (S.mode === 'fan' ? sname() : '我的频道') : 'Fanfare';
    $('fanRef').style.visibility = S.mode === 'fan' ? 'visible' : 'hidden';
    const top = b.scrollTop, near = b.scrollHeight - b.scrollTop - b.clientHeight < 140;
    const cs = allChars();
    if (S.subs == null) S.subs = []; if (!S.groups) S.groups = [];
    S.subs = S.subs.filter(i => S.groups.some(g => g.id === i) || cs.some(c => c.id === i));
    if (!S.subs.length && cs.length) S.subs = [S.charId && cs.some(c => c.id === S.charId) ? S.charId : cs[0].id];
    if (!S.charId || !S.subs.includes(S.charId)) { if (S.charId && !grp() && cs.some(c => c.id === S.charId)) S.subs.push(S.charId); else S.charId = S.subs[0] || ''; }
    if (!S.v3 && S.charId) migrate();
    $('fanStrip').innerHTML = stripHtml();
    let html = '';
    try { html = ({ list: listHtml, chat: chatHtml, feed: feedHtml, act: actHtml, me: meHtml }[tab] || chatHtml)(); }
    catch (e2) { html = `<p class="ff-d" style="color:var(--ff-hot)">渲染出错：${esc(String(e2))}</p>`; }
    b.innerHTML = html;
    if (tab === 'chat' && star()) X().seen = Date.now();
    if (tab === 'chat' && (forceBottom || bottom && near)) b.scrollTop = b.scrollHeight; else b.scrollTop = top;
    forceBottom = false; updComp();
  } catch (e) { console.error('[Fanfare]', e); }
}
function migrate() {
  S.v3 = 1; if (!S.fol) S.fol = cfg.followers;
  S.posts.forEach(p => { if (!p.ch) p.ch = S.charId; });
  if (!S.chat.length) S.posts.forEach(p => {
    if (p.by === 'star') cp({ k: 'star', pid: p.id, text: p.text, ts: p.ts, m: 'fan', ch: p.ch });
    else { cp({ k: 'me', pid: p.id, text: p.text, ts: p.ts, m: 'star', ch: p.ch }); p.cmts.forEach((q, i) => cp({ k: 'fan', pid: p.id, cix: i, n: q.n, text: q.t, ta: q.ch ? 1 : 0, m: 'star', ts: q.ts, ch: p.ch })); }
  });
  save();
}

/* ── 交互 ── */
async function onAct(a, v) {
  if (a === 'mode') { S.mode = v; subTab = 'all'; repTo = ''; forceBottom = true; }
  else if (a === 'tolist') tab = 'list';
  else if (a === 'open') { if (!chObj(v)) return; S.charId = v; tab = 'chat'; repTo = ''; forceBottom = true; save(); render(true); return autoCatch(); }
  else if (a === 'pk') picker = picker && picker.kind === v ? null : { kind: v, sel: [], name: '' };
  else if (a === 'pksel') { if (!picker) return; const i = picker.sel.indexOf(v); if (i < 0) picker.sel.push(v); else picker.sel.splice(i, 1); }
  else if (a === 'pkx') picker = null;
  else if (a === 'pkok') {
    if (!picker) return;
    if (picker.kind === 'sub') { if (!picker.sel.length) return toast('先选一位'); picker.sel.forEach(id => { if (!S.subs.includes(id)) { S.subs.push(id); X(id).subAt = Date.now(); } }); toast('已订阅 ' + picker.sel.length + ' 位'); }
    else {
      if (picker.sel.length < 2) return toast('团体至少 2 位成员');
      const names = picker.sel.map(i => (gc(i) || {}).name || '?');
      const g = { id: 'g_' + uid(), name: (picker.name || '').trim() || names.slice(0, 3).join(' & '), members: picker.sel.slice() };
      S.groups.push(g); S.subs.push(g.id); X(g.id).subAt = Date.now(); toast('团体「' + g.name + '」已组建');
    }
    picker = null;
  }
  else if (a === 'unsub') {
    if (S.subs.length <= 1) return toast('至少保留一个订阅');
    if (!(await uiConfirm(grp() ? '解散这个团体？' : '取消订阅？数据会保留，之后可以重新订阅。'))) return;
    const id = S.charId; S.subs = S.subs.filter(i => i !== id); S.groups = S.groups.filter(g => g.id !== id); S.charId = S.subs[0]; repTo = ''; tab = 'list';
  }
  else if (a === 'char') { S.charId = v; repTo = ''; }
  else if (a === 'ftab') subTab = v;
  else if (a === 'mesub') meSub = v;
  else if (a === 'ref') { trayOpen = false; return refresh(); }
  else if (a === 'cmt') return comment(v);
  else if (a === 'rcmt') { const [pid, i] = v.split('|'), p = S.posts.find(q => q.id === pid), x = p && p.cmts[+i]; if (x) return comment(pid, x.n); }
  else if (a === 'giveup') { const p = S.posts.find(q => q.id === v); if (p) { p.gd = 1; S.rev[v] = 1; } }
  else if (a === 'guess') { const [pid, i] = v.split('|'); return guess(pid, +i); }
  else if (a === 'pick') { const it = S.chat.find(x => x.id === v); if (S.mode === 'fan' && it && it.k === 'star') repTo = repTo === v ? '' : v; }
  else if (a === 'unrep') repTo = '';
  else if (a === 'hrt') return heart(v);
  else if (a === 'ans') return answerAsk(v);
  else if (a === 'endpick') return endPick(+v);
  else if (a === 'ev') return pickEv(+v);
  else if (a === 'ck') { trayOpen = false; return checkin(); }
  else if (a === 'game') return runGame();
  else if (a === 'vf') return vote('free');
  else if (a === 'vp') return vote('paid');
  else if (a === 'buy') return buy(v);
  else if (a === 'use') { trayOpen = false; return useItem(v); }
  else if (a === 'renew') return renew();
  else if (a === 'newround') return (newRound(), save(), render());
  else if (a === 'rev') S.rev[v] = !S.rev[v];
  else if (a === 'delp') {
    if (!(await uiConfirm('删除这条动态？'))) return;
    S.posts = S.posts.filter(p => p.id !== v); S.pend = S.pend.filter(x => x.pid !== v); S.chat = S.chat.filter(x => x.pid !== v);
  }
  else if (a === 'addfans') {
    const t = await uiPrompt('昵称 | 类型 | 性格 | 死对头（可不填）\n例：小鹿|老粉|爱发长文|晚风不睡觉', ''); if (!t) return;
    const q = String(t).split('|'); fans.push({ n: (q[0] || '').trim() || '路人', k: (q[1] || '路人').trim(), s: (q[2] || '').trim(), rival: (q[3] || '').trim() });
  }
  else if (a === 'delfans') fans.splice(+v, 1);
  else if (a === 'addevs') {
    const t = await uiPrompt('名称 | 说明 | 三个选项（用 / 隔开，可不填）\n例：官宣恋情|全场炸锅|送祝福/保持沉默/先观望', ''); if (!t) return;
    const q = String(t).split('|'), o = (q[2] || '').split('/').map(s => s.trim()).filter(Boolean);
    evs.push({ n: (q[0] || '').trim() || '事件', t: (q[1] || '').trim(), on: 1, o: o.length >= 3 ? o.slice(0, 3) : undefined });
  }
  else if (a === 'delevs') evs.splice(+v, 1);
  else if (a === 'tg') evs[+v].on = evs[+v].on ? 0 : 1;
  else if (a === 'cfgtg') cfg[v] = cfg[v] ? 0 : 1;
  else if (a === 'reset') {
    if (!(await uiConfirm('清空当前明星的所有动态和聊天？粉丝库、参数、美化会保留。'))) return;
    S.posts = S.posts.filter(p => p.ch !== S.charId); S.chat = S.chat.filter(x => x.ch !== S.charId); S.pend = S.pend.filter(x => x.ch !== S.charId);
    S.flips = 0; S.rev = {}; delete S.sx[S.charId]; delete S.lastGen[S.charId]; delete S.dk[S.charId]; repTo = '';
  }
  else if (a === 'pre') { Object.assign(TH, PRE[v], { pre: v }); delete TH.n; }
  else if (a === 'img') return pickImg(v === 'img' ? 720 : v === 'hero' ? 640 : 160, v === 'avS' || v === 'avM', d => { TH[v] = d; save(); render(); });
  else if (a === 'imgx') TH[v] = '';
  else if (a === 'thx') { if (!(await uiConfirm('恢复默认美化？（图片和自定义 CSS 也会清掉）'))) return; TH = Object.assign({}, DT); }
  else if (a === 'thcopy') {
    const o = Object.assign({}, TH); ['img', 'hero', 'avS', 'avM'].forEach(k => delete o[k]);
    try { await navigator.clipboard.writeText(JSON.stringify(o)); toast('主题已复制（不含图片）'); } catch (e) { await uiPrompt('手动复制：', JSON.stringify(o)); }
    return;
  }
  else if (a === 'thin') {
    const t = await uiPrompt('粘贴主题 JSON', ''); if (!t) return;
    try { const o = JSON.parse(t); ['img', 'hero', 'avS', 'avM'].forEach(k => delete o[k]); Object.assign(TH, o); } catch (e) { return toast('格式不对'); }
  }
  save(); render(a === 'mode');
}
function onInput(e) {
  const t = e.target;
  if (t.dataset.pk) { if (picker) picker.name = t.value; return; }
  if (t.dataset.cfg) {
    const k = t.dataset.cfg;
    if (LB[k][1] === null) cfg[k] = t.value.trim() || DC[k]; else { const n = +t.value; cfg[k] = isFinite(n) ? clamp(n, LB[k][1], LB[k][2]) : DC[k]; }
    save(); if (k === 'starAlias') render();
  } else if (t.dataset.th) {
    const k = t.dataset.th; TH[k] = t.type === 'range' ? +t.value : t.value;
    if (k === 'shadow') TH[k] = +t.value;
    if (t.type === 'color') TH.pre = 'custom';
    const sp = $('fanv_' + k); if (sp) sp.textContent = t.value;
    applyTheme(); save();
  }
}
function onChange(e) { if (e.target.dataset.th && e.target.dataset.re) { onInput(e); render(); } }

/* ── 挂载 ── */
function ensure() {
  if ($('fanfareApp')) return;
  const el = document.createElement('div');
  el.id = 'fanfareApp'; el.className = 'app-screen hidden'; el.style.position = 'absolute';
  el.innerHTML = `<div class="app-header"><button id="fanBack">‹ 返回</button><span id="fanTitle">Fanfare</span><button id="fanRef" class="ff-hbtn" data-act="ref">⟳</button></div>
  <div id="fanStrip"></div><div class="scroll-area ff-body" id="fanBody"></div>
  <div class="ff-comp hidden" id="fanComp"><div class="ff-rep hidden" id="fanRep"></div><div class="ff-tray hidden" id="fanTray"></div>
    <div class="ff-comp-row"><button class="ff-cbtn" id="fanPlus">＋</button><input id="fanIn" maxlength="200" autocomplete="off"><button class="ff-send" id="fanSend">➤</button></div></div>
  <div class="ff-nav" id="fanNav"></div>`;
  ($('callScreen') ? $('callScreen').parentElement : document.body).appendChild(el);
  $('fanBack').onclick = () => goHome();
  $('fanNav').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; forceBottom = tab === 'chat'; render(); } };
  el.onclick = e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) onAct(b.dataset.act, b.dataset.v); };
  el.oninput = onInput; el.onchange = onChange;
  $('fanPlus').onclick = () => { trayOpen = !trayOpen; updComp(); };
  $('fanSend').onclick = send;
  $('fanIn').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } };
  let wasHid = true;
  new MutationObserver(() => { const h = el.classList.contains('hidden'); if (!h && wasHid) { roll(); render(true); dueFlips(); scheduleDueFlips(); autoCatch(); } wasHid = h; }).observe(el, { attributes: true, attributeFilter: ['class'] });
}

try {
  if (allApps.indexOf('fanfare') < 0) allApps.push('fanfare');
  if (!HOME_APPS.some(a => a.id === 'fanfare')) HOME_APPS.push({ id: 'fanfare', name: 'Fanfare', cls: 'ff-icon', face: '(*ˊᵕˋ*)', go: () => openApp('fanfare') });
  GLYPH.fanfare = '<path d="M4 10v4l9 4V6z"/><path d="M13 9a3 3 0 0 1 0 6M17 7a6 6 0 0 1 0 10"/><path d="M6.5 14.5l1 4.5"/>';
} catch (e) {}
ensure();
window.Fanfare = { open: () => openApp('fanfare') };
})();
