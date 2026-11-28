/* fanfare.js — Fanfare v5（v5：黑白线条风 / IG 式帖子 + 详情 + 发帖页 + 底部面板）· v4（v4 新增：美化实时预览 / 防抖存档+旧动态清理+备份 / 桌面角标+通知 / 周回顾+成就+纪念日 / 连续剧情 / 粉丝记忆 / 团体默契 / 签售会 / 聊天搜索+下拉刷新）
 * 基础：Fanfare v3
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
const DC = { nick: '小宝', myG: '', myCall: '', starAlias: '', fanName: '', ppd: 2, silent: 20, flip: 15, delay: 40, cmts: 8, fanActive: 55, cmtReply: 60, cmtWave: 1,
  evRate: 12, subDays: 30, followers: 12800, leakAt: 8, maxCatch: 4, auto: 1, dmOn: 1, link: 1, keep: 80, meetRate: 20, liveOn: 1, liveRate: 30, pic: 1, picMax: 6, meFreq: 25, schChg: 35, teamRate: 40, albumMax: 40 };
const LB = {
  nick:      ['我的昵称（当粉丝时明星怎么叫我；当明星时就是我的艺名）', null, null],
  myCall:    ['粉丝怎么称呼我（我当明星时；多个用 / 隔开，留空 = 按性别自动）', null, null],
  starAlias: ['明星称呼（留空=用角色名）', null, null],
  fanName:   ['粉丝团名 / 统称（如「小宝们」）', null, null],
  ppd:       ['明星每天发几条', 1, 8],
  maxCatch:  ['离线最多补几条', 0, 8],
  silent:    ['失联日概率 %', 0, 90],
  flip:      ['基础翻牌概率 %', 0, 100],
  delay:     ['翻牌延迟（分钟）', 1, 600],
  cmts:      ['每条动态的评论数', 0, 16],
  cmtReply:  ['我评论后粉丝回复我的概率 %（命中会多花一次调用）', 0, 100],
  fanActive: ['TA 当粉丝时在线概率 %', 0, 100],
  leakAt:    ['匿名线：TA 坦白所需进度', 3, 20],
  evRate:    ['每天触发事件概率 %', 0, 100],
  subDays:   ['订阅天数', 1, 365],
  followers: ['粉丝数初始值', 0, 99999999],
  keep:      ['每位明星最多保留几条动态', 10, 500],
  meetRate:  ['签售会 / 见面会每天出现概率 %', 0, 100],
  liveRate: ['TA 每天开直播的概率 %', 0, 100],
  picMax: ['每天最多生图几张（0 = 不自动生图，防止扣费）', 0, 30],
  meFreq: ['TA 提到 / 点名你的频率 %（越低越像在对所有粉丝营业）', 0, 100],
  schChg: ['行程中途变化的概率 %（每次 TA 营业时判断一次，一天最多 3 次）', 0, 100],
  teamRate: ['团体成员后台花絮每天出现概率 %（仅团体）', 0, 100],
  albumMax: ['写真集最多保留几张', 5, 120],
};
const TG = { cmtWave: '打开帖子详情时，近期帖子自动涌进新评论（每条帖子 30 分钟最多一次，会多花调用；详情页底部也能手动加载）', auto: '离线补帖（打开时按离开时间补发）', dmOn: '每日专属私信 + 每日一问', link: '联动聊天（互动写进 TA 的记忆）', liveOn: 'TA 会开直播', pic: '动态 / 直播自动生图（用角色外貌和参考图画脸；没开生图时显示文字画面卡）' };
const FAN_ONLY_LB = ['starAlias', 'fanName', 'ppd', 'maxCatch', 'silent', 'flip', 'delay', 'subDays', 'meetRate', 'liveRate', 'picMax', 'meFreq', 'schChg', 'teamRate', 'albumMax'];
const FAN_ONLY_TG = ['auto', 'dmOn', 'liveOn', 'pic'];
const DF = [
  { g: '男', n: '晚风不睡觉', k: '老粉', s: '入坑五年，说话慢热，爱回忆旧舞台' },
  { g: '女', n: '糖炒栗子',   k: '新粉', s: '刚入坑，爱用感叹号，什么都想问' },
  { g: '女', n: '站姐阿柚',   k: '站姐', s: '专业拍摄，常报行程，说话客气' },
  { g: '男', n: '路过的猫',   k: '路人', s: '嘴硬，说只是路过，但每条都在' },
  { g: '女', n: '唯一的信徒', k: '唯粉', s: '只认 TA 一个，对其他粉丝有点排外', rival: '糖炒栗子' },
];
const NEWF = [
  { g: '女', n: '月亮碎碎念', k: '新粉', s: '刚入坑，爱发月亮表情和碎碎念' },
  { g: '男', n: '打投战士',   k: '数据粉', s: '只关心榜单和数据，说话像战报' },
  { g: '男', n: '云吸一下',   k: '路人', s: '说自己只是云吸，但每条都点赞' },
  { g: '女', n: '周三的雨',   k: '老粉', s: '文艺，爱写短短的诗意感想' },
  { g: '男', n: '冷面笑匠',   k: '玩梗粉', s: '爱玩梗和谐音，偶尔冒犯但没恶意' },
  { g: '女', n: '小熊软糖',   k: '妈粉', s: '操心 TA 吃没吃饭，爱叮嘱' },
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
const EF = [{ i: 4, c: 0, tone: '热血' }, { i: 2, c: 0, tone: '冷静' }, { i: 3, c: 0, tone: '温柔' }];
const SF = [{ h: 10, f: 0.8, tone: '坦诚' }, { h: -6, f: -0.4, tone: '沉默' }, { h: 4, f: 0.3, tone: '安抚' }];
const SCHEDULES = ['练习中', '录音中', '通告中', '休息', '飞行中'];
const LV = [[0, '路人'], [20, '入坑'], [60, '应援'], [120, '铁粉'], [220, '本命'], [360, '守护'], [560, '命定']];

/* ── 美化 ── */
const PRE = {
  mono:   { n: 'Mono',  ac: '#111111', ac2: '#8e8e8e', bg: '#fafafa', card: '#ffffff', bs: '#ffffff', bm: '#111111' },
  noir:   { n: 'Noir',  ac: '#f2f2f2', ac2: '#8e8e8e', bg: '#0d0d0d', card: '#161616', bs: '#202020', bm: '#f2f2f2' },
  mist:   { n: '雾蓝', ac: '#5563d4', ac2: '#9b7fe8', bg: '#f0eef8', card: '#ffffff', bs: '#ffffff', bm: '#5563d4' },
  sakura: { n: '樱粉', ac: '#e8648c', ac2: '#f4a3b8', bg: '#fff0f4', card: '#ffffff', bs: '#ffffff', bm: '#e8648c' },
  mint:   { n: '薄荷', ac: '#2fb391', ac2: '#7fd8bf', bg: '#ecf8f4', card: '#ffffff', bs: '#ffffff', bm: '#2fb391' },
  cream:  { n: '奶油', ac: '#c98a4b', ac2: '#e8c08a', bg: '#fbf4e8', card: '#fffaf0', bs: '#fffaf0', bm: '#c98a4b' },
  night:  { n: '暗夜', ac: '#8b7cff', ac2: '#c18bff', bg: '#15141f', card: '#1f1d2e', bs: '#2a2840', bm: '#6a5ce8' },
  gold:   { n: '黑金', ac: '#d9b45a', ac2: '#f1d48a', bg: '#121212', card: '#1c1c1c', bs: '#262626', bm: '#b8923a' },
};
const DT = Object.assign({ pre: 'mono', rad: 16, fs: 14, av: '50%', shadow: 0, cbg: 'none', cbgC: '#ececec', cap: '', img: '', hero: '', avS: '', avM: '', css: '' }, PRE.mono); delete DT.n;
const TH_COL = [['ac', '主色'], ['ac2', '辅色'], ['bg', '页面背景'], ['card', '卡片'], ['bs', '明星气泡'], ['bm', '我的气泡'], ['cap', '帖子文案']];

/* ── 状态 ── */
let cfg  = Object.assign({}, DC, jg('ffCfg', {}));
if (!cfg.v6) { if (cfg.cmts === 4) cfg.cmts = 8; cfg.v6 = 1; }   // v6：评论区更热闹，旧默认 4 条升到 8 条
let TH   = Object.assign({}, DT, jg('ffTh', {}), jg('ffImg', {}));
if (!TH.v5) { if (TH.pre === 'mist' && TH.ac === PRE.mist.ac && TH.bg === PRE.mist.bg) { Object.assign(TH, PRE.mono, { pre: 'mono', shadow: 0 }); delete TH.n; } TH.v5 = 1; }   // v5：没自己调过色的旧默认（雾蓝）自动换成黑白
let PICS = jg('ffPic', {});   // 动态 / 直播里的图（单独存放，不拖慢主存档）
let fans = jg('ffFans', null) || DF.map(x => Object.assign({}, x));
let evs  = jg('ffEvs', null) || DE.map(x => Object.assign({}, x));
fans.forEach(f => { if (f.g == null) { const d = DF.concat(NEWF).find(x => x.n === f.n); if (d && d.g) f.g = d.g; } });
evs.forEach(e => { if (!e.o) { const d = DE.find(x => x.n === e.n); if (d) e.o = d.o.slice(); } });
let S = Object.assign({
  mode: 'fan', charId: '', subAt: Date.now(), posts: [], flips: 0, pend: [], ev: null, evD: '', evDone: 0, evRes: null, evLog: [],
  day: '', st: '', rev: {}, chat: [], coins: 30, streak: 0, ckDay: '', ckLast: '',
  inv: { stick: 0, rush: 0, fill: 0 }, buff: 0, rushOn: 0, dayN: { d: '', reply: 0, heart: 0, vote: 0, tix: 0 },
  dk: {}, subs: null, groups: [], fol: 0, hot: 30, vote: null, lastGen: {}, linkN: { d: '', n: 0 }, fanRep: [], sx: {}, v3: 0,
  ach: {}, achInit: 0, idol: {}, live: {}, lr: {}, sch: {}, hist: [], album: [], tr: {}, picN: { d: '', n: 0 }, stat: {}, wk: null, wkLast: null, wkNew: 0, ms: {}, arc: {}, meet: {}, pity: {}, keeps: [],
}, jg('ffS', {}));
let tab = 'chat', subTab = 'all', meSub = 'ov';
let hub = true, goDirect = false;   // hub：先看到「粉丝 / 明星」两个大按钮；goDirect：从通知横幅点进来时跳过
let picker = null;
let busy = false, pendFlipTimer = null, repTo = '', lastTry = 0, forceBottom = false, trayOpen = false;
let chatImgs = [], chatVoice = null, mediaRec = null, recTimer = null, recSecs = 0;

/* 存档：防抖 + 只写变化的键；美化图片单独存放，拖颜色滑条时不会反复重写图片 */
const IMGK = ['img', 'hero', 'avS', 'avM'];
let _last = {}, _saveT = null, noSave = false;
const wr = (k, v) => { try { const s = JSON.stringify(v); if (_last[k] === s) return; _last[k] = s; st().setItem(k, s); } catch (e) {} };
function saveNow() {
  if (_saveT) { clearTimeout(_saveT); _saveT = null; }
  if (noSave) return;
  const th = Object.assign({}, TH), im = {};
  IMGK.forEach(k => { if (th[k]) im[k] = th[k]; delete th[k]; });
  wr('ffCfg', cfg); wr('ffTh', th); wr('ffImg', im); wr('ffFans', fans); wr('ffEvs', evs); wr('ffS', S); wr('ffPic', PICS);
}
const save = () => { if (!_saveT) _saveT = setTimeout(saveNow, 350); };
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
const subLeft = id => { const x = X(id), l = Math.ceil((x.subAt + cfg.subDays * 864e5 - Date.now()) / 864e5); if (l <= 0) { x.subAt = Date.now(); return cfg.subDays; } return l; };   // 订阅到期自动续上，不再需要手动续订
const card1 = (c, lim, noIdol) => {
  let s = ''; try { s = String(buildCharacterCard(c) || '').slice(0, lim || 1200); } catch (e) {}
  const id = !noIdol && c && S.idol && S.idol[c.id];
  return id ? s + '\n【明星身份设定：只改身份和经历，TA 的性格、说话方式、对人的态度和原本完全一致，不要因为身份而变性格】\n' + id : s;
};
const card = c => (c && c.isGroup ? c.members.map(m => '【成员：' + m.name + '】\n' + card1(m, 700)).join('\n') : card1(c));
const X = id => {
  id = id || S.charId;
  const x = S.sx[id] || (S.sx[id] = { hid: '', leak: 0, hits: 0, endDone: 0, rounds: 0, endOpts: null, intim: 0, subAt: Date.now(), seen: Date.now(), since: Date.now(), pairs: {}, bday: '' });
  if (x.subAt == null) x.subAt = S.subAt; if (x.seen == null) x.seen = Date.now();
  if (x.since == null) x.since = x.subAt || Date.now(); if (!x.pairs) x.pairs = {};
  return x;
};
const taOf = id => { const c = chObj(id); if (!c || !c.isGroup) return c; const x = X(id); if (!x.ta || !c.members.some(m => m.id === x.ta)) x.ta = pick(c.members).id; return gc(x.ta); };
const taChar = () => taOf(S.charId);
const MAXSF = 4;   // 明星端同时最多几位角色当匿名粉丝
const fanPool = () => (S.sf || []).map(id => ({ id, c: taOf(id), x: X(id) })).filter(e => e.c);
const lvAt = id => { let i = 0; LV.forEach((x, k) => { if (X(id).intim >= x[0]) i = k; }); return i; };
const lvI = () => lvAt();
const dn = () => { if (S.dayN.d !== dayKey(0)) S.dayN = { d: dayKey(0), reply: 0, heart: 0, vote: 0, tix: 0 }; return S.dayN; };
const myPosts = () => (S.mode === 'star' ? S.posts.filter(p => p.by === 'me' && !p.fan) : S.posts.filter(p => p.ch === S.charId));
const mineChat = () => S.chat.filter(x => x.m === S.mode && (S.mode === 'star' || x.ch === S.charId));
/* 旧存档里「帖子抄进聊天」的那一份：帖子只在广场显示，聊天里不再重复（翻牌回复不算） */
const isMirror = it => it.k === 'star' && !!it.pid && !it.flip && S.posts.some(q => q.id === it.pid && q.by === 'star');
function unreadOf(id) {
  const xs = X(id), sf = xs.seenF != null ? xs.seenF : xs.seen;
  return S.chat.filter(q => q.ch === id && q.m === 'fan' && (q.k === 'dm' || q.k === 'ask' || q.k === 'live' || (q.k === 'star' && !isMirror(q))) && q.ts > xs.seen).length
    + S.posts.filter(p => p.ch === id && p.by === 'star' && p.ts > sf).length;
}
const fanList = () => fans.map(f => f.n + '（' + f.k + (f.g ? '，' + f.g + '性' : '') + '：' + f.s + (f.love >= 3 ? '；和' + cfg.nick + '很熟' : '') + (f.rival ? '；跟' + f.rival + '不对付' : '') + (f.mem && f.mem.length ? '；记得' + cfg.nick + '说过：' + f.mem.slice(-2).map(m => '「' + m.t + '」').join('') : '') + '）').join('\n');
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
  S.chat.push(o);
  const cap = Math.max(120, cfg.keep * 4); let n = 0;
  for (let i = 0; i < S.chat.length; i++) if (S.chat[i].ch === o.ch) n++;
  if (n > cap) { let k = n - cap; S.chat = S.chat.filter(x => !(k > 0 && x.ch === o.ch && k--)); }
  return o;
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


function roll() {
  const d = dayKey(0); if (S.day === d) return;
  S.day = d; schSync();
  const on = evs.filter(e => e.on);
  S.ev = (on.length && Math.random() * 100 < cfg.evRate) ? pick(on) : null; S.evDone = 0; S.evRes = null;
  S.hot = clamp(S.hot - 5, 0, 100);
  dailyExtras();
  save();
}

let askX = '';   // 一次性的附加提示（用完即清）
function myGk() {
  if (cfg.myG === 'f' || cfg.myG === 'm' || cfg.myG === 'n') return cfg.myG;
  try { const c = star(), ch = c && c.isGroup ? c.members[0] : c, p = myGenderInfo(ch).p; return p === '她' ? 'f' : p === '他' ? 'm' : 'n'; } catch (e) { return 'n'; }
}
const pnOf = c => { try { return c && !c.isGroup ? charGenderInfo(c).p : 'TA'; } catch (e) { return 'TA'; } };
function youLine() {
  const k = myGk(), nk = cfg.nick, fm = S.mode === 'fan', call = String(cfg.myCall || '').trim();
  let s = '\n【' + nk + ' 的性别：' + (k === 'f' ? '女生' : k === 'm' ? '男生' : '未指定') + '】';
  if (k === 'f') s += '指代用「她」，称呼必须符合女生，严禁出现「哥哥」「他」「小哥哥」「帅哥」。';
  else if (k === 'm') s += '指代用「他」，称呼必须符合男生，严禁出现「姐姐」「她」「小姐姐」「美女」。';
  else s += '指代用「TA」，不要用「哥哥」「姐姐」这类带性别的称呼，用名字、宝宝、老师等中性叫法。';
  if (!fm) s += '粉丝称呼明星' + nk + '时：' + (call ? '优先用「' + call + '」这些叫法（自然混用，别每条都叫）' : k === 'f' ? '可以用姐姐、小姐姐、宝宝、名字等' : k === 'm' ? '可以用哥哥、小哥哥、名字等' : '用名字、宝宝、老师等') + '，不同粉丝可以有不同叫法；粉丝库里每位粉丝有自己的性别，别搞混。';
  else s += '角色称呼' + nk + '时按自己的人设习惯，但不能叫错性别。';
  return s + '\n';
}
const CMT_RULE = '\n【评论质量要求】每条评论必须紧扣它所评论的内容（帖子 / 事件）里的具体细节：引用其中的词句、画面、地点、心情或事件经过，换一个话题就不成立；禁止「加油」「好棒」「爱你」这类放哪都能用的套话单独成句。类型要混合：共鸣、追问细节、玩梗、小小吐槽或反驳、劝一句、回复其他评论（用 re 填被回复评论的序号，序号从 1 开始，按评论出现的顺序，回复时要接上对方说的话）；长短不一，每个人按自己的人设、年龄和性别说话，不同粉丝的口吻要拉开；不要用 emoji。\n';
async function ask(sysP, usr, mode) {   // mode：'off' = 线下面对面（签售会），'none' = 不加内置准则（排行程这类），默认线上
  const x = askX; askX = '';
  const r = await chatCompletion([{ role: 'system', content: sysP + youLine() + (sysP.indexOf('"comments"') >= 0 ? CMT_RULE : '') + x + ((window.RB && RB.fan && mode !== 'none') ? RB.fan(mode === 'off') : '') + memRule(sysP) }, { role: 'user', content: usr }], 1.0);
  return parseJSONLoose(r) || {};
}
function addCmts(p, arr) {
  const base = p.cmts.length;
  (arr || []).slice(0, 16).forEach((x, i) => {
    if (!x || !x.text) return;
    const c = { n: String(x.fan || '路人'), t: fill(x.text), ts: Date.now() + i * 40, ch: x.isChar ? 1 : 0, star: 0, me: 0 };
    const re = parseInt(x.re, 10); if (re >= 1 && re <= base + i) c.re = re - 1;
    p.cmts.push(c);
  });
  if (p.cmts.length > base) p.wv = Date.now();
}
async function work(fn, quiet) {
  if (busy) { askX = ''; return; }
  busy = true; render(true);
  try { await fn(); } catch (e) { if (!quiet) uiAlert('出错了：' + (e && e.message || e)); }
  busy = false; prune(); save(); render(true);
}

/* ═════════ fan 视角：明星发消息 ═════════ */
/* ═════════ 营业：自拍 / vlog / 小作文 / 点名回评论 / 直播（画面走项目现有的生图通道，画脸用角色的外貌与参考图） ═════════ */
const KL = { selfie: 'Selfie', vlog: 'Vlog', essay: 'Essay', call: 'Reply' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function normPost(t) {
  if (typeof t === 'string') return { kind: 'moment', text: t, title: '', pics: [] };
  const o = t || {}, sc = s => String(s || '').trim().slice(0, 220);
  let kind = ['moment', 'selfie', 'vlog', 'essay', 'call'].indexOf(o.kind) >= 0 ? o.kind : 'moment', pics = [];
  if (kind === 'vlog') pics = (Array.isArray(o.frames) ? o.frames : []).filter(f => f && f.scene).slice(0, 2).map(f => ({ scene: sc(f.scene), cap: String(f.cap || '').slice(0, 60) }));
  if (kind === 'selfie' && sc(o.scene)) pics = [{ scene: sc(o.scene), cap: '' }];
  if (kind === 'vlog' && !pics.length && sc(o.scene)) { kind = 'selfie'; pics = [{ scene: sc(o.scene), cap: '' }]; }
  if ((kind === 'selfie' || kind === 'vlog') && !pics.length) kind = 'moment';
  const text = String(o.text || o.t || '') || (pics.length ? '[照片]' : '');
  return { kind, who: o.who, text, title: String(o.title || '').trim().slice(0, 30), pics };
}
const recentCmts = () => {
  const a = [];
  myPosts().slice(-3).forEach(p => (p.cmts || []).slice(-6).forEach(q => a.push((q.me ? '[' + cfg.nick + ']' : q.star ? '[你]' : q.n) + '：' + clip(q.t, 30))));
  return a.slice(-8).join('；') || '（暂无）';
};
const picOn = () => !!cfg.pic && !!window.ChatX && (st().getItem('imgGenMode') || 'card') !== 'card';
function cleanPics() {
  const keep = new Set();
  S.posts.forEach(p => (p.pics || []).forEach(q => keep.add(q.id)));
  const ids = Object.keys(S.live || {}).sort((a, b) => S.live[b].ts - S.live[a].ts);
  ids.slice(30).forEach(i => delete S.live[i]);
  Object.keys(S.live).forEach(i => (S.live[i].pics || []).forEach(q => keep.add(q.id)));
  (S.album || []).forEach(a => keep.add(a.id));
  Object.keys(PICS).forEach(k => { if (!keep.has(k)) delete PICS[k]; });
}
/* 生一张图：p 可以是动态，也可以是直播（都有 ch / mem）。card 模式不生图，显示文字画面卡 */
async function genPic(p, pc, force) {
  await genPic0(p, pc, force);
  if (pc.st === 'ok' || pc.st === 'card') albumAdd(p, pc);
}
async function genPic0(p, pc, force) {
  if (!picOn()) { pc.st = 'card'; return; }
  const d = dayKey(0); if (!S.picN || S.picN.d !== d) S.picN = { d, n: 0 };
  if (!force && S.picN.n >= (cfg.picMax || 0)) { pc.st = 'card'; return; }
  S.picN.n++; pc.st = 'wait'; save(); render(true); if (liveId) paintLive();
  try {
    const sx = String(X(p.ch).scene || '').trim();
    const r = await ChatX.request(p.mem || p.ch || S.charId, pc.scene + (sx ? '。画面偏好：' + sx : ''), Date.now() + rnd(0, 999), 640);
    if (!r) pc.st = 'card';
    else { delete PICS[pc.id]; delete pc.url; if (r.img) PICS[pc.id] = r.img; else pc.url = r.imgUrl; pc.st = 'ok'; S.stat.pics = (S.stat.pics || 0) + 1; }
  } catch (e) { pc.st = 'fail'; pc.err = String(e && e.message || e).slice(0, 40); }
  save(); render(true); if (liveId) paintLive();
}
async function queuePics(p) { for (const pc of (p.pics || [])) { if (pc.st === 'new') { await genPic(p, pc); } } }
function picBody(pc) {
  const src = PICS[pc.id] || pc.url, hue = Array.from(pc.scene || '').reduce((a, ch) => a + ch.charCodeAt(0), 0) % 360;
  if (src) return `<img class="ff-pic" src="${esc(src)}" alt="" loading="lazy">`;
  const s = pc.st === 'new' || pc.st === 'wait' ? '显影中…' : pc.st === 'fail' ? '没画出来' + (pc.err ? '（' + esc(pc.err) + '）' : '') : '';
  return `<div class="ff-pcard"><div class="ff-pc-t">${esc(pc.scene)}</div>${s ? `<small>${s}</small>` : ''}</div>`;
}
function picHtml(p, pc) {
  const busyNow = pc.st === 'new' || pc.st === 'wait';
  return `<div class="ff-pbox">${picBody(pc)}<div class="ff-pact">${pc.cap ? '<span>' + esc(pc.cap) + '</span>' : ''}${busyNow ? '' : `<button data-act="repic" data-v="${p.id}|${pc.id}">重画</button><button data-act="ownpic" data-v="${p.id}|${pc.id}">用我的图</button>`}</div></div>`;
}
const starMedia = p => (p && p.pics && p.pics.length) ? `<div class="ff-pics">${p.pics.map(pc => picHtml(p, pc)).join('')}</div>` : '';
function starBody(p, text, pickId) {
  const tx = text === '[照片]' ? '' : text, sel = pickId && repTo === pickId ? ' ff-sel' : '', pa = pickId ? ` data-act="pick" data-v="${pickId}"` : '';
  if (p && p.kind === 'essay') return `<div class="ff-essay${sel}"${pa}>${p.title ? `<div class="ff-es-h">${esc(p.title)}</div>` : ''}<div class="ff-es-t">${esc(tx)}</div></div>`;
  return starMedia(p) + (tx ? `<div class="ff-bub ff-bs${sel}"${pa}>${esc(tx)}</div>` : '');
}

/* ── 行程：每位明星各自一份；当天会中途变化（延误 / 临时加通告 / 取消 / 提前收工 / 突发状况），每次变化都会记下来 ── */
const hm = m => pad2(Math.floor(m / 60) % 24) + ':' + pad2(m % 60);
const toMin = s => { const q = /^(\d{1,2})[:：](\d{2})/.exec(String(s || '')); return q ? clamp(+q[1] * 60 + +q[2], 0, 1440) : null; };
const ACTS = ['练习室练舞', '录音棚录歌', '拍摄通告', '杂志采访', '健身', '开会对流程', '造型 / 化妆', '综艺录制', '广告拍摄', '舞台彩排', '声乐课', '拍写真'];
const SILENT_ACTS = ['闭关写歌', '手机被收了', '休假关机', '出国飞行中'];
const nowMin = () => { const q = new Date(); return q.getHours() * 60 + q.getMinutes(); };
function localPlan(silent) {
  if (silent) return [{ id: uid(), f: 0, t: 1440, a: pick(SILENT_ACTS) }];
  const it = []; let m = 0;
  const push = (to, a) => { to = Math.min(1440, to); if (to > m) { it.push({ id: uid(), f: m, t: to, a }); m = to; } };
  push(rnd(420, 540), '睡觉');
  push(m + rnd(30, 60), '起床洗漱 / 路上');
  while (m < 700) push(m + rnd(90, 180), pick(ACTS));
  push(m + rnd(40, 70), '吃饭休息');
  while (m < 1060) push(m + rnd(90, 180), pick(ACTS));
  push(m + rnd(40, 70), '吃饭 / 路上');
  while (m < 1290) push(m + rnd(60, 150), pick(ACTS.concat(['回宿舍休息', '看回放 / 复盘'])));
  push(1440, '睡觉');
  return it;
}
function normPlan(arr) {
  const a = (Array.isArray(arr) ? arr : []).map(x => ({ f: toMin(x && x.f), t: toMin(x && x.t), a: String((x && x.a) || '').trim().slice(0, 24) }))
    .filter(x => x.f !== null && x.t !== null && x.t > x.f && x.a).sort((p, q) => p.f - q.f);
  if (a.length < 3) return null;
  let m = 0; a.forEach(x => { x.f = m; if (x.t <= x.f) x.t = Math.min(1440, x.f + 60); m = x.t; });
  a[a.length - 1].t = 1440;
  return a.filter(x => x.t > x.f).map(x => ({ id: uid(), f: x.f, t: x.t, a: x.a }));
}
function schGet(ch) {
  ch = ch || S.charId; if (!ch) return null;
  S.sch = S.sch || {}; const d = dayKey(0); let p = S.sch[ch];
  if (!p || p.d !== d) {
    const silent = Math.random() * 100 < cfg.silent;
    p = S.sch[ch] = { d, silent: silent ? 1 : 0, items: localPlan(silent), log: [], src: 'local', lastChg: 0, logged: 0 };
  }
  return p;
}
const schAtMin = (p, m) => p.items.find(x => m >= x.f && m < x.t) || p.items[p.items.length - 1] || { a: '休息' };
function schSync() { const p = schGet(); if (!p) return; S.st = p.silent ? '失联' : schAtMin(p, nowMin()).a; }
const schText = p => p.items.map(x => hm(x.f) + '-' + hm(x.t >= 1440 ? 1439 : x.t) + ' ' + x.a + (x.chg ? '（临时）' : '')).join('；');
const schSleeping = () => { const p = schGet(); return !!p && !p.silent && /睡/.test(schAtMin(p, nowMin()).a); };
function hist(type, text, ref, d, ch) {
  (S.hist = S.hist || []).push({ id: uid(), ts: Date.now(), ch: ch || S.charId, m: S.mode, type, text: String(text || '').slice(0, 400), ref: ref || '', d: d || null });
  if (S.hist.length > 300) S.hist = S.hist.slice(-300);
}
/* 每天第一次营业前，按角色身份排一份今天的行程（失败就用本地排的） */
async function planAI(ch) {
  const c = chObj(ch); if (!c) return; const p = schGet(ch);
  if (p.src === 'local') {
    p.src = 'try';
    if (!p.silent) {
      try {
        const x = X(ch), dow = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date().getDay()];
        const j = await ask(`你是明星${c.isGroup ? '团体「' + c.name + '」' : '「' + c.name + '」'}的行程编排。\n${card(c)}\n${x.habit ? '营业习惯（用户补充）：' + x.habit + '\n' : ''}今天是 ${dow}。${S.ev ? '今日事件：' + S.ev.n + '，' + S.ev.t + '。' : ''}\n请按这个身份排出今天从 00:00 到 24:00 的行程：6~8 段，时间连续不重叠，包含睡觉、吃饭和工作；${c.isGroup ? '团体就多些团体活动、通告和练习' : '符合 TA 的身份和生活习惯'}；要有点人味的不完美（赖床、赶场、临时空档）。只输出 JSON：{"plan":[{"f":"00:00","t":"08:30","a":"睡觉"}]}`, '排行程', 'none');
        const np = normPlan(j.plan); if (np) { p.items = np; p.src = 'ai'; }
      } catch (e) {}
    }
    if (p.src === 'try') p.src = 'local';
  }
  if (!p.logged) { p.logged = 1; hist('sch', p.silent ? '今天几乎失联：' + p.items[0].a : '今日行程：' + schText(p), '', null, ch); }
  save();
}
function applySch(ch, s, ct) {
  const p = schGet(ch); if (!s || p.silent) return;
  const na = (Array.isArray(s.items) ? s.items : []).map(x => ({ f: toMin(x && x.f), t: toMin(x && x.t), a: String((x && x.a) || '').trim().slice(0, 24) }))
    .filter(x => x.f !== null && x.t !== null && x.t > x.f && x.a).sort((a, b) => a.f - b.f);
  let m = ct; const tail = [];
  na.forEach(x => { const f = Math.max(x.f, m); if (x.t > f) { tail.push({ id: uid(), f, t: x.t, a: x.a, chg: 1 }); m = x.t; } });
  if (!tail.length) return;
  tail[0].f = ct; tail[tail.length - 1].t = 1440;
  const head = p.items.filter(x => x.f < ct).map(x => (x.t > ct ? Object.assign({}, x, { t: ct }) : x));
  p.items = head.concat(tail); p.lastChg = Date.now();
  const why = String(s.why || '行程有变').slice(0, 60);
  p.log.push({ ts: Date.now(), text: hm(ct) + ' ' + why });
  hist('sch', '行程有变（' + hm(ct) + '）：' + why + '。之后：' + tail.map(x => hm(x.f) + ' ' + x.a).join('、'), '', null, ch);
}
function schCard() {
  const p = schGet(); if (!p) return '';
  const nm = nowMin();
  const rows = p.items.map(x => { const on = nm >= x.f && nm < x.t; return `<div class="ff-sch-r${on ? ' now' : nm >= x.t ? ' past' : ''}"><span>${hm(x.f)}</span><em>${esc(x.a)}</em>${x.chg ? '<i>Update</i>' : ''}${on ? '<b>Now</b>' : ''}</div>`; }).join('');
  const lg = p.log.map(l => `<div class="ff-sch-l">${esc(l.text)}</div>`).join('');
  return `<div class="ff-section-title">今日行程 <span>${esc(sname())}</span></div><div class="ff-card ff-pad ff-sch">${rows}${lg ? `<div class="ff-sch-log">${lg}</div>` : ''}</div>`;
}

/* ── 写真集：TA 发过的自拍 / vlog / 直播画面自动收进来，按月份排 ── */
function albumAdd(p, pc) {
  S.album = S.album || [];
  const o = { id: pc.id, ch: p.ch, mem: p.mem || '', ts: p.ts || Date.now(), scene: pc.scene, cap: pc.cap || '', url: pc.url || '', from: p.kind ? (KL[p.kind] || 'Post') : '直播', st: pc.st };
  const i = S.album.findIndex(x => x.id === pc.id);
  if (i >= 0) Object.assign(S.album[i], o); else S.album.push(o);
  const mx = Math.max(5, cfg.albumMax || 40);
  while (S.album.length > mx) S.album.shift();
  save();
}
const albThumb = a => { const src = PICS[a.id] || a.url; return src ? `<img src="${esc(src)}" alt="" loading="lazy">` : `<div class="ff-al-t">${esc(clip(a.scene, 40))}</div>`; };
function albHtml() {
  const list = (S.album || []).filter(a => a.ch === S.charId).slice().reverse();
  let h = `<div class="ff-section-title">写真集 <span>${list.length} 张 · ${esc(sname())}</span></div>`;
  if (!list.length) return h + '<p class="ff-d">TA 发的自拍、vlog、直播画面会自动收进这里，按月份排好。</p>';
  const by = {}, ks = [];
  list.forEach(a => { const d = new Date(a.ts), k = d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月'; if (!by[k]) { by[k] = []; ks.push(k); } by[k].push(a); });
  ks.forEach(k => { h += `<div class="ff-section-title">${k}</div><div class="ff-alb">${by[k].map(a => { const m = a.mem && memById(a.mem); return `<div class="ff-al-i" data-act="alv" data-v="${a.id}">${albThumb(a)}${m ? `<i>${esc(m.name)}</i>` : ''}</div>`; }).join('')}</div>`; });
  return h + `<p class="ff-note">最多保留 ${cfg.albumMax} 张，更早的会被换掉（可以在「参数」里改）。</p>`;
}
function albView(id) {
  const a = (S.album || []).find(x => x.id === id); if (!a) return;
  const old = $('fanAlv'); if (old) old.remove();
  const el = document.createElement('div'); el.id = 'fanAlv'; el.className = 'ff-alv'; el.dataset.act = 'alc';
  const src = PICS[a.id] || a.url;
  el.innerHTML = `<div class="ff-alv-b">${src ? `<img src="${esc(src)}" alt="">` : `<div class="ff-pcard" style="min-height:200px"><div class="ff-pc-t">${esc(a.scene)}</div></div>`}<div class="ff-alv-t">${esc(a.scene)}</div><small>${esc(a.from)} · ${fmtDT(a.ts)}</small><div class="ff-btnrow" style="padding:10px 0 0"><button class="ff-sub-btn" data-act="alx" data-v="${a.id}">从写真集移除</button><button class="ff-sub-btn" data-act="alc">关闭</button></div></div>`;
  appEl().appendChild(el);
}

/* ── 历史记录 ── */
let hFilter = 'all';
const HT = { sch: '行程', live: '直播', essay: '小作文', team: '团综', event: '事件', meet: '见面' };
function histHtml() {
  const fm = S.mode === 'fan';
  const all = (S.hist || []).filter(h => fm ? (h.ch === S.charId && h.m !== 'star') : h.m === 'star');
  if (!fm && hFilter !== 'all' && hFilter !== 'event') hFilter = 'all';
  const list = all.filter(h => hFilter === 'all' || h.type === hFilter).slice().reverse().slice(0, 80);
  const chips = ['all'].concat(fm ? Object.keys(HT) : ['event']).map(k => `<button data-act="hf" data-v="${k}" class="${hFilter === k ? 'on' : ''}">${k === 'all' ? '全部' : HT[k]}</button>`).join('');
  let h = `<div class="ff-section-title">历史记录 <span>${esc(fm ? sname() : cfg.nick)} · 共 ${all.length} 条</span></div><div class="ff-filter" style="flex-wrap:wrap">${chips}</div>`;
  if (!list.length) return h + (fm ? '<p class="ff-d">还没有记录。TA 的行程变动、直播、小作文、团综花絮、事件和见面都会记在这里。</p>' : '<p class="ff-d">还没有记录。你处理过的事件和连续剧情会记在这里。</p>');
  let ld = '';
  h += '<div class="ff-card">' + list.map(r => {
    const dl = dayLabel(r.ts), head = dl !== ld ? (ld = dl, `<div class="ff-hd">${dl}</div>`) : '';
    const lv = r.type === 'live' && r.ref && S.live[r.ref], tl = r.d && r.d.lines ? r.d.lines.map(l => `<div class="ff-team-l"><b>${esc(l.n)}</b><span>${esc(l.t)}</span></div>`).join('') : '';
    const body = r.type === 'essay' && r.d && r.d.t ? `<div class="ff-es-t" style="font-size:13px;margin-top:4px">${esc(r.d.t)}</div>` : '';
    return head + `<div class="ff-row ff-hrow"${lv ? ` data-act="live" data-v="${r.ref}"` : ''}><div class="ff-row-info"><b><span class="ff-kind" style="margin:0 6px 0 0">${HT[r.type] || r.type}</span>${esc(r.text)}</b>${body}${tl}<small>${fmtTime(r.ts)}${lv ? ' · 点击进入 / 看回放' : ''}</small></div></div>`;
  }).join('') + '</div>';
  return h;
}
const teamCard = it => `<div class="ff-team"><div class="ff-team-h">成员日常 · ${esc(it.title || '')}</div>${(it.lines || []).map(l => { const m = memById(l.mem); return `<div class="ff-team-l"><b>${esc(m ? m.name : '成员')}</b><span>${esc(l.t)}</span></div>`; }).join('')}<small>粉丝偷看到的花絮 · ${fmtTime(it.ts)}</small></div>`;

/* 私信 / 今日一问 和动态内容几乎一样（AI 在同一次回复里写重复了）时，丢掉私信，不让它出现两遍 */
const normTx = x => String(x || '').replace(/[\s\p{P}\p{S}]/gu, '');
function simTx(a, b) {
  a = normTx(a); b = normTx(b); if (!a || !b) return 0;
  if (a.includes(b) || b.includes(a)) return 1;
  const g = x => { const r = new Set(); for (let i = 0; i < x.length - 1; i++) r.add(x.slice(i, i + 2)); return r; };
  const A = g(a), B = g(b); let k = 0; A.forEach(y => { if (B.has(y)) k++; });
  return k / Math.max(1, Math.min(A.size, B.size));
}
async function genStar(n, forceLive) {
  const c = star(); if (!c) return;
  schSync();
  const G = !!c.isGroup, WM = '"who":"成员名"', x = X(), ch = S.charId, p0 = schGet(ch), day = dayKey(0);
  const dk = (S.dk[ch] && S.dk[ch].d === day) ? S.dk[ch] : (S.dk[ch] = { d: day, dm: 0, ask: 0 });
  const wantDm = cfg.dmOn && !dk.dm && S.st !== '失联', wantAsk = cfg.dmOn && !dk.ask && S.st !== '失联';
  const wantLive = forceLive !== undefined ? forceLive : needLive();
  const now = Date.now(), lg = S.lastGen[ch] || (now - 864e5 / Math.max(1, cfg.ppd)), nz = Math.max(n, 0);
  const tss = []; for (let i = 0; i < nz; i++) tss.push(Math.round(lg + (now - lg) * (i + 1) / nz) - (i < nz - 1 ? rnd(0, 6e5) : 0));
  const nm0 = nowMin(), tmin = ts => new Date(ts).getHours() * 60 + new Date(ts).getMinutes(), sameDay = ts => new Date(ts).toDateString() === day;
  const actAt = ts => sameDay(ts) ? schAtMin(p0, tmin(ts)).a : '（昨天，自由发挥）';
  const fanPick = () => fans.length ? pick(fans).n : '某位粉丝';
  const toMe = tss.map(() => Math.random() * 100 < cfg.meFreq);
  const chgRoll = !p0.silent && now - (p0.lastChg || 0) > 90 * 6e4 && (p0.log || []).length < 3 && nm0 > 490 && nm0 < 1320 && Math.random() * 100 < cfg.schChg;
  let ct = 0; if (chgRoll) { const lo = sameDay(lg) ? Math.max(490, tmin(lg)) : 490; ct = nm0 - lo >= 10 ? rnd(lo, nm0) : nm0; }
  let wantTeam = false;
  if (G && c.members.length >= 2 && cfg.teamRate > 0 && !p0.silent) { S.tr = S.tr || {}; if (S.tr[ch] !== day) { S.tr[ch] = day; wantTeam = Math.random() * 100 < cfg.teamRate; } }
  const ctxStr = '今日状态：' + S.st + (S.ev ? '；今日事件：' + S.ev.n + '，' + S.ev.t : '；没有特别的事');
  const dow = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date().getDay()];
  const kinds = '每条是一个对象，kind 取下面之一：\n  · moment：随手一句话 → {"kind":"moment","text":"..."}\n  · selfie：一张照片 → {"kind":"selfie","text":"配文","scene":"画面：动作、表情、场景、光线、机位（40~80字，人物外貌不用写）"}\n  · vlog：两张连拍 → {"kind":"vlog","text":"总配文","frames":[{"scene":"...","cap":"短说明"},{"scene":"...","cap":"..."}]}\n  · essay：小作文 → {"kind":"essay","title":"标题","text":"100~220字，真诚、有细节，像真明星写给粉丝的长文"}\n  · call：点名回评论 → {"kind":"call","text":"以「@昵称 」开头，回应这位粉丝说过的话（点名对象见下面每条的安排；对象不在评论区就按 TA 的人设随口提一句）"}\n  先按你的人设和今天的状态想一想「今天你会怎么营业」：有人爱随手一句话，有人爱发自拍、深夜 vlog、长篇小作文、点名回粉丝；别每次都同一种，别每条都是自拍。画面要是你此刻真的拍得到的（符合当时的行程、场景、时间），不要写成广告大片。';
  const per = tss.map((ts, i) => '  第 ' + (i + 1) + ' 条（' + hm(tmin(ts)) + '，当时行程：' + actAt(ts) + '）：' + (toMe[i] ? '可以自然提到{nick}（别硬凑）' : '面向全体粉丝或自言自语，不要提到{nick}') + '；若这条是 call，点名对象是 ' + (toMe[i] ? '{nick}' : fanPick())).join('\n');
  const postRule = n > 0 ? '按时间顺序写 ' + n + ' 条营业内容，发出的时间和当时的行程如下：\n' + per + '\n  内容必须和当时的行程吻合（在练舞就别写在逛街）；如果行程中途有变，变化之后的内容要按新情况写。大部分内容是你自己的生活、工作和心情，对所有粉丝说话，别事事围着{nick}转，也会提别的粉丝、工作人员、成员。\n  ' + kinds + (G ? '\n  团体时每条都加 ' + WM + '，成员轮流发、会互相接话拆台。' : '') + (n > 1 ? '\n  至少有一条不是纯文字（selfie / vlog / essay / call 之一）。' : '') : '返回空数组 []';
  const liveRule = wantLive ? '- live：今天你决定开一场直播（按人设：爱直播的会开，嘴硬的可能说「随便开着玩」），开播要落在行程的空档里、和当时在做的事呼应。写标题和开播画面：{"title":"直播标题（不超过 16 字）","scene":"开播时镜头里的画面（40~80字，不用写外貌）"' + (G ? ',"who":"主播成员名"' : '') + '}\n' : '';
  const schRule = chgRoll ? '- sch：今天的行程在 ' + hm(ct) + ' 发生了变化（比如延误、临时加通告、被取消、提前收工、突发小状况，挑一种合理的）。写变化原因 why（一句话，符合你的人设和身份）和变化后从 ' + hm(ct) + ' 到 24:00 的新安排 items：{"why":"...","items":[{"f":"HH:MM","t":"HH:MM","a":"..."}]}\n' : '';
  const teamRule = wantTeam ? '- team：团体成员私下的一小段日常（宿舍 / 练习室 / 车上 / 后台，要符合当时的行程），4~7 句对话，成员之间各有性格地互动（斗嘴、照顾、吐槽），和{nick}无关、不面向粉丝，像粉丝偷看到的花絮：{"title":"小标题","lines":[{"who":"成员名","t":"..."}]}\n' : '';
  const sysP = `你在模拟类似 Bubble 的明星粉丝平台。${G ? '明星团体是「' + c.name + '」，成员：' + c.members.map(m => m.name).join('、') + '。' : '明星是「' + c.name + '」。'}
${card(c)}
现在是 ${fmtDT(now)}（${dow}）。${ctxStr}
你今天的行程：${schText(p0)}。此刻（${hm(nm0)}）你在：${schAtMin(p0, nm0).a}。
${lvLine()}
${x.habit ? '营业习惯（用户补充）：' + x.habit + '\n' : ''}${x.scene ? '画面偏好（用户补充）：' + x.scene + '\n' : ''}${cfg.fanName ? '你对粉丝的统称是「' + cfg.fanName + '」。\n' : ''}粉丝库（评论要来自这里）：
${fanList()}
评论区最近的评论：${recentCmts()}
${S.fanRep.length ? '{nick}最近在评论区回复过粉丝：' + S.fanRep.map(q => q.fan + '：' + q.text).join('；') + '（粉丝们可以自然接话）\n' : ''}{nick}最近对你说过的话（仅供参考，不必每次提起）：${myWords()}
规则：
- posts：${postRule}
- comments：${n > 0 ? '写 ' + cfg.cmts + ' 条粉丝评论（针对最后一条），风格各异，可@互相回复，不要全是夸，偶尔有酸的或聊题外话；「不对付」的粉丝会互怼' : '返回空数组 []'}
${schRule}${teamRule}${liveRule}${wantDm ? (G ? '- dm：额外一条只发给{nick}一个人的专属私信，形如 {' + WM + ',"text":"..."}（2~3句，更私人更真；内容必须和 posts 里的每一条都不一样，不能复制或改写动态）\n' : '- dm：额外写一条只发给{nick}一个人的专属私信（2~3句，更私人更真，可以提起TA之前说过的话；内容必须和 posts 里的每一条都不一样，不能复制或改写动态）\n') : ''}${wantAsk ? (G ? '- ask：额外抛一个今天想问粉丝的小问题，形如 {' + WM + ',"text":"..."}（一句话，有趣）\n' : '- ask：额外抛一个今天想问粉丝的小问题（一句话，有趣、能引发聊天，别太沉重）\n') : ''}只输出 JSON：{"posts":[...],"comments":[{"fan":"昵称","text":"...","re":序号可省略}]${chgRoll ? ',"sch":{...}' : ''}${wantTeam ? ',"team":{...}' : ''}${wantDm ? ',"dm":' + (G ? '{' + WM + ',"text":"..."}' : '"..."') : ''}${wantAsk ? ',"ask":' + (G ? '{' + WM + ',"text":"..."}' : '"..."') : ''}${wantLive ? ',"live":{...}' : ''}}`;
  askX = tacitReq(c);
  const j = await ask(sysP, '最近的动态：\n' + recent());
  const ps = (Array.isArray(j.posts) ? j.posts : []).slice(0, nz).map(normPost).map((m, i) => ({
    id: uid(), ts: tss[i] !== undefined ? tss[i] : now, by: 'star', kind: m.kind, title: fill(m.title), text: fill(m.text || ''), loc: (S.st && S.st !== '失联') ? String(S.st).slice(0, 24) : '',
    mem: G ? resolveWho(c, m.who) : '', cmts: [], ch, pics: m.pics.map(q => ({ id: uid(), scene: q.scene, cap: fill(q.cap), st: 'new' }))
  })).filter(q => q.text || q.pics.length);
  const dm = wantDm ? normMsg(j.dm || '') : {}, ak = wantAsk ? normMsg(j.ask || '') : {};
  const lj = wantLive && j.live && (j.live.title || j.live.scene) ? j.live : null;
  const tj = wantTeam && j.team && Array.isArray(j.team.lines) ? j.team : null;
  const tl = tj ? tj.lines.slice(0, 8).filter(l => l && l.t).map(l => ({ mem: resolveWho(c, l.who), t: fill(l.t) })) : [];
  if (n > 0 && !ps.length && !dm.text && !ak.text && !lj && tl.length < 2) throw new Error('没有生成内容，再试一次');
  if (chgRoll && j.sch) applySch(ch, j.sch, ct);
  if (ps.length) addCmts(ps[ps.length - 1], j.comments);
  ps.forEach(p => {
    S.posts.push(p);
    if (p.kind === 'essay') { S.stat.essay = (S.stat.essay || 0) + 1; hist('essay', p.title || clip(p.text, 20), p.id, { t: p.text }, ch); }
  });
  if (tl.length >= 2) {
    const ttl = fill(String(tj.title || '后台日常')).slice(0, 20);
    cp({ k: 'team', title: ttl, lines: tl, text: '成员日常：' + ttl, m: 'fan', ts: now - 1000 });
    hist('team', ttl, '', { lines: tl.map(l => ({ n: (memById(l.mem) || {}).name || '成员', t: l.t })) }, ch);
    tacitSave(c, {}, tl);
  }
  const dupPool = ps.map(q => q.text).concat(S.posts.filter(q => q.by === 'star' && q.ch === ch).slice(-6).map(q => q.text));
  const isDup = tx => dupPool.some(q => simTx(q, tx) > 0.6);
  if (dm.text && !isDup(fill(dm.text))) { dk.dm = 1; cp({ k: 'dm', text: fill(dm.text), m: 'fan', mem: G ? resolveWho(c, dm.who) : '' }); }
  if (ak.text && !isDup(fill(ak.text))) { dk.ask = 1; cp({ k: 'ask', aid: uid(), text: fill(ak.text), m: 'fan', mem: G ? resolveWho(c, ak.who) : '' }); }
  S.fanRep = []; S.lastGen[ch] = Date.now(); tacitSave(c, j, ps);
  if (ps.length) { const l = ps[ps.length - 1]; ping(l.kind === 'essay' && l.title ? '写了一篇小作文：' + l.title : l.text === '[照片]' ? '发了一张照片' : l.text, undefined, 'feed'); }
  if (lj) startLive(lj, G ? resolveWho(c, lj.who) : '');
  schSync(); save();
  (async () => { for (const p of ps) await queuePics(p); })();
}

/* ── 直播 ── */
let liveId = '', liveBusy = false;
const liveOn = L => !L.over && Date.now() - L.ts < 3 * 36e5;
const livesOf = ch => Object.keys(S.live || {}).map(i => S.live[i]).filter(l => l.ch === ch && !l.pv).sort((a, b) => b.ts - a.ts);
function needLive() {
  schSync(); if (schSleeping()) return false;
  const lv = livesOf(S.charId)[0];
  if (!cfg.liveOn || S.mode !== 'fan' || S.st === '失联' || (lv && lv.d === dayKey(0))) return false;
  S.lr = S.lr || {}; if (S.lr[S.charId] === dayKey(0)) return false;   // 每天每位明星只抽一次签
  S.lr[S.charId] = dayKey(0);
  return Math.random() * 100 < cfg.liveRate;
}
function startLive(lj, mem) {
  const ch = S.charId, id = 'lv' + uid();
  const L = { id, ch, d: dayKey(0), ts: Date.now() - rnd(1, 12) * 6e4, title: fill(String(lj.title || '开个直播')).slice(0, 24), mem: mem || '', log: [], over: 0, turns: 0, vw: Math.max(60, Math.round((S.fol || cfg.followers) * (0.03 + Math.random() * 0.08))), pics: [] };
  const sc = String(lj.scene || '').trim().slice(0, 220);
  if (sc) L.pics.push({ id: uid(), scene: sc, st: 'new' });
  S.live[id] = L;
  cp({ k: 'live', lid: id, text: L.title, m: 'fan', mem: mem || '' });
  ping('开播了：' + L.title, ch);
  hist('live', '开播《' + L.title + '》', L.id, null, ch);
  queuePics(L);
}
function liveCard(it) {
  const L = S.live[it.lid]; if (!L) return '<div class="ff-sys"><span>这场直播已过期</span></div>';
  const on = liveOn(L), cov = L.pics && L.pics[0], mc = L.mem ? memById(L.mem) : null, nm = mc ? mc.name : sname();
  return `<div class="ff-livec" data-act="live" data-v="${L.id}"><div class="ff-livec-cv">${cov ? picBody(cov) : `<div class="ff-pcard"><div class="ff-pc-t">${esc(L.title)}</div></div>`}<span class="ff-lvb${on ? '' : ' off'}">${on ? 'LIVE' : '已结束'}</span></div>
  <div class="ff-livec-b"><b>${esc(L.title)}</b><small>${esc(nm)} · ${on ? (L.log.length ? '你在直播间 · 点击回去' : '正在直播 · 点击进入') : (L.log.length ? '看回放' : '你错过了 · 看回放')}</small></div></div>`;
}
function liveActHtml() {
  if (S.mode !== 'fan') return '';
  const L = livesOf(S.charId)[0]; if (!L || !liveOn(L)) return '';
  return `<div class="ff-section-title">正在直播</div>${liveCard({ lid: L.id })}`;
}
function openLive(id) {
  const L = S.live[id]; if (!L) return;
  liveId = id;
  let el = $('fanLive');
  if (!el) {
    el = document.createElement('div'); el.id = 'fanLive'; el.className = 'ff-live';
    el.innerHTML = `<div class="ff-lv-top"><button class="ff-lv-x" data-act="livex" aria-label="Back">${IC.back}</button><div class="ff-lv-who" id="lvWho"></div><span class="ff-lvb" id="lvBadge">LIVE</span><span class="ff-lv-vw" id="lvVw"></span></div>
    <div class="ff-lv-stage" id="lvStage"></div><div class="ff-lv-log" id="lvLog"></div>
    <div class="ff-lv-in"><input id="fanLiveIn" maxlength="60" autocomplete="off"><button class="ff-send" data-act="lvsend" aria-label="Send">${IC.up}</button></div>`;
    appEl().appendChild(el);
    $('fanLiveIn').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); liveSend(); } };
  }
  paintLive();
  if (!L.log.length && !liveBusy) liveTurn(L, '');
}
function closeLive() { const el = $('fanLive'); if (el) el.remove(); if (S.live && S.live[liveId] && S.live[liveId].pv) delete S.live[liveId]; liveId = ''; save(); render(true); }
function paintLive() {
  const L = S.live[liveId], el = $('fanLive'); if (!L || !el) return;
  const mc = L.mem ? memById(L.mem) : null, nm = L.ps ? cfg.nick : (mc ? mc.name : sname()), on = liveOn(L);
  $('lvWho').innerHTML = `<b>${esc(nm)}</b><small>${esc(L.title)}</small>`;
  const b = $('lvBadge'); b.textContent = on ? 'LIVE' : (L.over ? '已下播' : '回放'); b.classList.toggle('off', !on);
  $('lvVw').textContent = on ? (L.vw + (L.log.length % 7) * 3) + ' 人在看' : '';
  const pc = L.pics[L.pics.length - 1];
  $('lvStage').innerHTML = pc ? picBody(pc) : `<div class="ff-pcard"><div class="ff-pc-t">${esc(L.title)}</div></div>`;
  const lg = $('lvLog'), near = lg.scrollHeight - lg.scrollTop - lg.clientHeight < 80;
  lg.innerHTML = L.log.map(m => m.k === 'sys' ? `<div class="ff-lv-s">${esc(m.t)}</div>` : `<div class="ff-lv-m ${m.k}"><b>${esc(m.n)}</b><span>${esc(m.t)}</span></div>`).join('') + (liveBusy ? '<div class="ff-lv-s">…</div>' : '');
  if (near || liveBusy) lg.scrollTop = lg.scrollHeight;
  const inp = $('fanLiveIn'); inp.disabled = !on; inp.placeholder = on ? (L.ps ? '说点什么，粉丝们都在看…' : '发条弹幕，TA 可能会念到…') : '直播已结束，只能看回放';
}
function liveSend() {
  const L = S.live[liveId], inp = $('fanLiveIn'); if (!L || !inp) return;
  const t = inp.value.trim(); if (!t || liveBusy || !liveOn(L)) return;
  if (L.pv) { inp.value = ''; return pvSend(L, t); }
  inp.value = ''; L.turns++; liveTurn(L, t);
}
/* ── 直播预览：纯本地示例，不调用 AI、不存档、不记历史、不影响统计 ── */
const PV_FANS = ['晚风', '阿柒', 'Mochi', '小满', '路人甲', '三三不睡觉'];
function previewLive() {
  Object.keys(S.live || {}).forEach(k => { if (S.live[k] && S.live[k].pv) delete S.live[k]; });
  const fm = S.mode === 'fan', nm = fm ? sname() : cfg.nick, fn = (fans && fans.length ? fans.map(f => f.n).filter(Boolean) : []).concat(PV_FANS).slice(0, 8);
  const L = { id: 'lvPrev', ch: S.charId || '', d: dayKey(0), ts: Date.now(), title: '今晚随便聊聊', mem: '', log: [{ k: 'sys', t: '预览模式 · 以下都是示例内容，不会调用 AI 也不会存档', ts: Date.now() }], over: 0, turns: 0, vw: fm ? 3280 : Math.max(60, Math.round((S.fol || cfg.followers) * 0.05)), pics: [{ id: 'pv1', scene: fm ? '暖黄的台灯下，主播坐在桌前，手边放着一杯热茶，对着镜头挥手打招呼' : '暖黄的台灯下，你坐在桌前，手边放着一杯热茶，对着镜头挥手打招呼', st: 'ok' }], pv: 1, ps: fm ? 0 : 1 };
  S.live = S.live || {}; S.live['lvPrev'] = L;
  openLive('lvPrev');
  const F = () => pick(fn), seq = [
    { k: 'fan', n: F(), t: '来了来了！！' },
    { k: 'fan', n: F(), t: '今天好早' },
    { k: 'star', n: nm, t: '诶，进来的人好多……大家晚上好呀。' },
    { k: 'fan', n: F(), t: '晚上好～' },
    { k: 'fan', n: F(), t: '我刚下班冲进来的' },
    { k: 'star', n: nm, t: '辛苦啦，那今天不播太久，就随便聊聊天。' },
    { k: 'fan', n: F(), t: fm ? '想看你喝茶' : '想看你喝茶！' },
    { k: 'star', n: nm, t: '喝茶有什么好看的……好吧，给你们看一下。', scene: fm ? '主播举起茶杯凑近镜头，热气在灯光里慢慢散开，背景是整齐的书架' : '你举起茶杯凑近镜头，热气在灯光里慢慢散开，背景是整齐的书架' },
    { k: 'fan', n: F(), t: '啊啊啊近了' },
    { k: 'fan', n: F(), t: '画面好舒服' },
    { k: 'star', n: nm, t: '你们的弹幕我都看得到哦，别刷太快，我念不过来。' },
    { k: 'fan', n: F(), t: '念我念我' },
    { k: 'fan', n: F(), t: '不要抢！' }
  ];
  (async () => {
    for (const o of seq) {
      await sleep(o.k === 'star' ? 1400 : 650);
      if (liveId !== 'lvPrev' || !S.live['lvPrev']) return;
      L.log.push({ k: o.k, n: o.n, t: o.t, ts: Date.now() });
      if (o.scene) L.pics.push({ id: 'pv' + L.pics.length, scene: o.scene, st: 'ok' });
      paintLive();
    }
  })();
}
async function pvSend(L, t) {
  const fn = (fans && fans.length ? fans.map(f => f.n).filter(Boolean) : PV_FANS);
  if (L.ps) {   /* 我当明星：我说的话是主播的话，粉丝们跟着起哄 */
    L.log.push({ k: 'star', n: cfg.nick, t, ts: Date.now() }); paintLive();
    await sleep(900); if (liveId !== 'lvPrev') return;
    L.log.push({ k: 'fan', n: pick(fn), t: pick(['啊啊啊被念到了', '我录屏了！', '哈哈哈真的假的', '「' + clip(t, 8) + '」…记下了']), ts: Date.now() }); paintLive();
    await sleep(900); if (liveId !== 'lvPrev') return;
    L.log.push({ k: 'fan', n: pick(fn), t: pick(['+1', '哈哈哈', '再多说一点！', '今天也爱你']), ts: Date.now() }); paintLive();
    return;
  }
  L.log.push({ k: 'me', n: cfg.nick, t, ts: Date.now() }); paintLive();
  const nm = sname();
  const rs = ['我看到啦，「' + clip(t, 14) + '」，哈哈。', '嗯？这条弹幕我记下了。', '好，听到了听到了。'];
  await sleep(900); if (liveId !== 'lvPrev') return;
  L.log.push({ k: 'fan', n: pick(fn), t: pick(['哈哈哈', '同问', '+1', '被念到了吧']), ts: Date.now() }); paintLive();
  await sleep(1100); if (liveId !== 'lvPrev') return;
  L.log.push({ k: 'star', n: nm, t: pick(rs), ts: Date.now() }); paintLive();
}
function endLive(L) {
  L.over = 1; L.log.push({ k: 'sys', t: '主播下播了', ts: Date.now() });
  const mine = L.log.filter(m => m.k === 'me');
  S.stat.lives = (S.stat.lives || 0) + 1;
  hist('live', '《' + L.title + '》下播' + (mine.length ? '，你发了 ' + mine.length + ' 条弹幕' : ''), L.id, null, L.ch);
  cp({ k: 'sys', text: '直播《' + L.title + '》结束了' + (mine.length ? '，你发了 ' + mine.length + ' 条弹幕' : ''), m: 'fan', ch: L.ch });
  if (mine.length) {
    X(L.ch).intim += 2 + Math.min(mine.length, 3);
    link('我在直播《' + L.title + '》里和粉丝 ' + cfg.nick + ' 互动了，TA 发的弹幕：「' + clip(mine.map(m => m.t).join(' / '), 60) + '」，我在直播里回应了', 3, L.ch, L.mem);
  }
}
async function liveTurn(L, mine) {
  if (liveBusy) return;
  const c = chObj(L.ch); if (!c) return;
  liveBusy = true;
  const G = !!c.isGroup, host = L.mem ? gc(L.mem) : (G ? null : c), ro = !liveOn(L), x = X(L.ch);
  if (mine) L.log.push({ k: 'me', n: cfg.nick, t: mine, ts: Date.now() });
  paintLive();
  try {
    const hist = L.log.slice(-14).map(m => m.k === 'sys' ? '' : m.n + '：' + m.t).filter(Boolean).join('\n') || '（刚开播）';
    const head = `你在模拟类似 Bubble 的明星直播间。${G ? '明星团体是「' + c.name + '」，成员：' + c.members.map(m => m.name).join('、') + '，今天由' + (host ? host.name : '成员们') + '主持。' : '明星是「' + c.name + '」。'}
${card(host || c)}
${x.habit ? '营业习惯（用户补充）：' + x.habit + '\n' : ''}${x.scene ? '画面偏好（用户补充）：' + x.scene + '\n' : ''}直播标题：《${L.title}》。现在 ${fmtDT(Date.now())}，今日状态：${S.st}。
${lvLine()}
${cfg.fanName ? '你对粉丝的统称是「' + cfg.fanName + '」。\n' : ''}粉丝库（其他观众的弹幕来自这里）：
${fanList()}
{nick} 是直播间里你认识的粉丝，但只是众多观众之一。你会先回应{nick}的弹幕，之后也会念别的观众的弹幕、点名粉丝库里的其他人、聊跟{nick}无关的话，别整场只围着{nick}转。
`;
    if (ro) {
      const j = await ask(head + '这是一场已经结束的直播，请回放它的精华：用 10~14 条还原直播片段（你的发言和观众弹幕交错，有开场、聊天、一个小高潮、结尾告别）。{nick}当时不在场。只输出 JSON：{"lines":[{"k":"star或fan","n":"说话人","t":"..."}]}', '请回放');
      const ls = (Array.isArray(j.lines) ? j.lines : []).slice(0, 14).filter(q => q && q.t);
      if (!ls.length) throw new Error('回放暂时加载不出来，再点一次试试');
      for (const q of ls) { await sleep(320); L.log.push({ k: q.k === 'star' ? 'star' : 'fan', n: String(q.n || (q.k === 'star' ? sname() : '路人')), t: fill(q.t), ts: Date.now() }); paintLive(); }
      L.over = 1; L.log.push({ k: 'sys', t: '回放结束', ts: Date.now() });
    } else {
      const j = await ask(head + `直播间到目前为止：\n${hist}\n${mine ? '{nick}刚发的弹幕：「' + mine + '」\n' : '{nick}刚进直播间。\n'}规则：star=你接下来说的话，1~3 句，口语、像真正在直播（会念出弹幕、点名回应{nick}；有人点播就按你的人设答应或拒绝；可以边做事边聊）；每句可选 scene：只有画面真的换了才写（比如被点播去做别的事），写成画面描述 40~80字，不用写外貌。fans=其他观众弹幕 3~6 条，每条不超过 18 字，来自粉丝库，会接话、刷屏、互怼。end=1 表示你觉得该下播了（聊得差不多就收尾，说再见），否则 0。只输出 JSON：{"star":[{${G ? '"who":"成员名",' : ''}"t":"...","scene":"可选"}],"fans":[{"n":"昵称","t":"..."}],"end":0}`, mine ? '（继续直播）' : '（直播间刚开，' + cfg.nick + ' 进来了）');
      const stars = (Array.isArray(j.star) ? j.star : []).slice(0, 3).map(s => typeof s === 'string' ? { t: s } : s).filter(s => s && s.t);
      const fn = (Array.isArray(j.fans) ? j.fans : []).slice(0, 6).filter(f => f && f.t);
      if (!stars.length && !fn.length) throw new Error('直播间信号不好，再发一条试试');
      const seq = [], fi = fn.slice();
      stars.forEach(s => { const k = Math.min(fi.length, rnd(1, 2)); for (let i = 0; i < k; i++) seq.push({ f: fi.shift() }); seq.push({ s }); });
      fi.forEach(f => seq.push({ f }));
      for (const o of seq) {
        await sleep(o.s ? 1100 : 500 + rnd(0, 500));
        if (o.f) L.log.push({ k: 'fan', n: String(o.f.n || '路人'), t: fill(o.f.t), ts: Date.now() });
        else {
          const sm = G ? resolveWho(c, o.s.who) : '', nmx = sm ? (memById(sm) || {}).name : (host ? host.name : sname());
          L.log.push({ k: 'star', n: nmx || sname(), t: fill(o.s.t), ts: Date.now() });
          if (o.s.scene && L.pics.length < 4) { L.pics.push({ id: uid(), scene: String(o.s.scene).slice(0, 220), st: 'new' }); queuePics(L); }
        }
        paintLive();
      }
      if ((+j.end === 1 || j.end === true || L.turns >= 8) && !L.over) endLive(L);
    }
  } catch (e) { toast(String(e && e.message || e)); }
  if (L.log.length > 80) L.log = L.log.slice(-80);
  liveBusy = false; paintLive(); save(); render(true);
}

async function autoCatch() {
  if (busy || S.mode !== 'fan' || Date.now() - lastTry < 6e4) return;
  const c = star(); if (!c || !cfg.auto || subLeft() <= 0) return;
  roll(); schSync(); if (S.st === '失联') return;
  const lg = S.lastGen[S.charId]; let n = !lg ? 1 : clamp(Math.floor((Date.now() - lg) / (864e5 / Math.max(1, cfg.ppd))), 0, cfg.maxCatch);
  const d = S.dk[S.charId], needD = cfg.dmOn && !(d && d.d === dayKey(0) && d.dm && d.ask), wl = needLive();
  if (n < 1 && !needD && !wl) return;
  lastTry = Date.now(); await work(async () => { await planAI(S.charId); await genStar(n, wl); }, true);
}
async function refresh(force) {
  const c = star(); if (!c) return toast('先选一位角色当明星');
  if (S.mode !== 'fan') return;
  if (subLeft() <= 0) return toast('订阅已到期，去「我的」续订');
  roll(); schSync(); if (S.st === '失联') return toast(pnOf(star()) + '今天失联了，明天再看看 ╮(￣▽￣)╭');
  const last = S.posts.filter(p => p.ch === S.charId && p.by === 'star').pop();
  if (!force && last && Date.now() - last.ts < (864e5 / cfg.ppd) * (0.5 + Math.random() * 0.6)) return toast(pnOf(star()) + '还没发新的，稍后再刷');
  await work(async () => { await planAI(S.charId); await genStar(rnd(1, 2)); });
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
      const co = chObj(x.ch); if (!co) { x.tr = 9; throw 0; }
      const c = co.isGroup ? (co.members.find(m => m.id === x.mem) || pick(co.members)) : co;
      const p = S.posts.find(q => q.id === x.pid);
      /* 匿名问答回复 */
      if (x.kind === 'anonq') {
        const aq = (S.anonQ || []).find(q => q.id === x.qid); if (!aq || aq.ansDone) { S.pend = S.pend.filter(y => y !== x); continue; }
        const j2 = await ask(`你是「${c.name}」，一位明星。${card(c)}\n一位匿名粉丝向你提问：「${aq.q}」\n请公开回答这个问题（2~3句，真实自然，不用猜测是谁问的）。只输出 JSON：{"ans":"..."}`, '', 'none');
        if (j2.ans) { aq.ans = fill(j2.ans); aq.ansDone = 1; cp({ k: 'aq', qtext: aq.q, ans: aq.ans, m: 'fan', ch: x.ch }); gain(3, 3, '匿名问答'); ping(aq.ans, x.ch, 'chat'); }
        S.pend = S.pend.filter(y => y !== x); continue;
      }
      const what = x.kind === 'ask' ? '你之前在群里问粉丝：' + x.q + '。你选中了{nick}的这条回答来回应。' : '你随手回了一条粉丝的留言（翻牌）。';
      const j = await ask(`你是「${c.name}」，一位明星。${card(c)}\n${co.isGroup ? '你所在的团体是「' + co.name + '」。\n' : ''}${what}口吻真实自然，一两句，用{nick}称呼，不要太黏人。亲密度等级：${LV[lvI()][1]}。只输出 JSON：{"text":"..."}`,
        (x.q && x.kind !== 'ask' ? '你被回复的消息：' + x.q + '\n' : '') + '粉丝{nick}说：' + x.t);
      if (j.text) {
        const t = fill(j.text);
        /* 偶尔带张图片（占位卡，10% 概率） */
        const maybePic = !p && Math.random() < 0.10 ? [{ placeholder: true, caption: pick(['随手拍', '给你看', '刚拍的', '现场一角', '路过发现好看']) }] : [];
        /* 偶尔带语音（占位，8% 概率） */
        const maybeVox = !p && !maybePic.length && Math.random() < 0.08 ? { placeholder: true, dur: rnd(3, 18) } : null;
        if (!(x.kind === 'cmt' && p)) cp({ k: 'star', text: t, q: x.t, flip: 1, pid: x.pid || '', m: 'fan', ch: x.ch, mem: co.isGroup ? c.id : '', imgs: maybePic.length ? maybePic : undefined, voice: maybeVox || undefined });
        if (x.kind === 'cmt' && p) p.cmts.push({ n: c.name, t, ts: Date.now(), star: 1, me: 0, ch: 0 });
        if (x.kind === 'ask') { const a = S.chat.find(q => q.k === 'ask' && q.aid === x.aid); if (a) a.picked = 1; }
        S.flips++; wk().flips++; gain(5, 6, '被翻牌了'); ping(t, x.ch, x.kind === 'cmt' && p ? 'feed' : 'chat');
        link('我在粉丝平台 Fanfare 上当明星，' + cfg.nick + '是我的粉丝。TA 留言「' + clip(x.t, 40) + '」，我翻牌回了：「' + clip(t, 50) + '」', 2, x.ch, co.isGroup ? c.id : '');
      }
    } catch (e) { x.tr = (x.tr || 0) + 1; if (x.tr < 3) { x.at = Date.now() + 3e5; continue; } }   // 生成失败：5 分钟后重试，最多 3 次
    S.pend = S.pend.filter(y => y !== x);
  }
  busy = false; save(); render(); scheduleDueFlips();
}
function scheduleDueFlips() {
  if (pendFlipTimer) clearTimeout(pendFlipTimer);
  if (!S.pend.length) return;
  pendFlipTimer = setTimeout(dueFlips, Math.max(0, Math.min(...S.pend.map(x => x.at)) - Date.now()));
}

/* ── 聊天发送 ── */
function chatRef() { return repTo ? S.chat.find(x => x.id === repTo) : null; }
function send() {
  const inp = $('fanIn'); const t = inp.value.trim();
  const hasMedia = chatImgs.length > 0 || chatVoice;
  if (!t && !hasMedia) return;
  if (!star()) return toast('先去「我的」选一位角色');
  if (S.mode === 'fan' && subLeft() <= 0) return toast('订阅已到期，去「我的」续订');
  if (S.mode === 'star' && busy) return toast('粉丝们还在回复上一条，稍等一下');
  inp.value = '';
  const imgs = chatImgs.slice(); const voice = chatVoice;
  chatImgs = []; chatVoice = null;
  if (S.mode === 'fan') {
    const ref = chatRef(); repTo = '';
    cp({ k: 'me', text: t, imgs, voice, q: ref ? ref.text : '', pid: ref && ref.pid || '', m: 'fan' });
    const n = dn(); if (n.reply < 10) { n.reply++; gain(1, 1); }
    if (t) tryFlip({ kind: 'chat', t, q: ref ? ref.text : '', pid: ref && ref.pid || '', mem: ref && ref.mem || '' });
    forceBottom = true; save(); render(true); updComp();
  } else { postStar(t, { imgs, voice }); }
}
function sendChatImg() {
  if (!star()) return toast('先去「我的」选一位角色');
  if (chatImgs.length >= 4) return toast('最多 4 张图');
  pickImg(900, false, d => { chatImgs.push(d); updComp(); });
}
function startVoice() {
  if (!star()) return toast('先去「我的」选一位角色');
  if (chatVoice) { chatVoice = null; updComp(); return; }
  if (!navigator.mediaDevices) return toast('浏览器不支持录音');
  navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
    const chunks = []; mediaRec = new MediaRecorder(stream);
    mediaRec.ondataavailable = e => chunks.push(e.data);
    mediaRec.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      const blob = new Blob(chunks, { type: chunks[0] && chunks[0].type || 'audio/webm' });
      const r = new FileReader(); r.onload = () => { chatVoice = { url: r.result, dur: recSecs }; updComp(); }; r.readAsDataURL(blob);
      clearInterval(recTimer); recTimer = null;
    };
    mediaRec.start(); recSecs = 0;
    recTimer = setInterval(() => { recSecs++; if (recSecs >= 60) stopVoice(); const btn = $('fanVoiceBtn'); if (btn) btn.innerHTML = '<i class="ff-rec-dot"></i><b>' + recSecs + '"</b>'; }, 1000);
    const btn = $('fanVoiceBtn'); if (btn) { btn.innerHTML = '<i class="ff-rec-dot"></i><b>0"</b>'; btn.classList.add('recording'); }
  }).catch(() => toast('无法访问麦克风'));
}
function stopVoice() { if (mediaRec && mediaRec.state !== 'inactive') { mediaRec.stop(); const btn = $('fanVoiceBtn'); if (btn) { btn.classList.remove('recording'); } } }
async function answerAsk(aid) {
  const a = S.chat.find(x => x.k === 'ask' && x.aid === aid); if (!a || a.done) return;
  const t = await uiPrompt('回答 TA 的问题：\n' + a.text, '');
  if (!t || !String(t).trim()) return;
  a.done = 1; a.ans = String(t).trim(); cp({ k: 'me', text: a.ans, q: a.text, m: 'fan' }); gain(3, 3, '每日一问');
  if (Math.random() * 100 < clamp(50 + lvI() * 6 + (S.buff > 0 ? 25 : 0), 0, 98)) {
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
  addMyComment(pid, String(t).trim());
}
function addMyComment(pid, txt, re) {
  const p = S.posts.find(q => q.id === pid); if (!p || !txt) return;
  const mc = { n: cfg.nick, t: txt, ts: Date.now(), me: 1, star: 0, ch: 0 }; if (re != null && p.cmts[re]) mc.re = re; p.cmts.push(mc); wk().cmts++; if (!/^@\S+/.test(txt)) rememberAny(txt);
  const m = /^@(\S+)/.exec(txt), f = m && fans.find(x => x.n === m[1]);
  if (f) { remember(f, txt); f.love = (f.love || 0) + 1; S.fanRep.push({ fan: f.n, text: clip(txt, 40) }); S.fanRep = S.fanRep.slice(-3); }
  if (S.mode === 'fan' && !f) { const n = dn(); if (n.reply < 10) { n.reply++; gain(1, 1); } tryFlip({ kind: 'cmt', t: txt, pid, mem: p.mem || '' }); }
  save(); render();
  if (cfg.cmtReply && Math.random() * 100 < cfg.cmtReply) commentWave(pid, { focus: p.cmts.indexOf(mc) });
}

/* ═════════ star 视角：我发动态，TA 匿名当粉丝 ═════════ */
async function postStar(t0, o) {
  if (!star()) return;
  const pool = fanPool();
  o = o || {};
  /* 支持直接传 imgs（data URL 数组）：自动转成 pics 格式存入 PICS */
  if (o.imgs && o.imgs.length && !o.pics) { o.pics = o.imgs.map(s => { const id = uid(); PICS[id] = s; return { id, scene: '', cap: '', st: 'ok' }; }); }
  const t = t0 || (o.pics && o.pics.length ? '[照片]' : (o.voice ? '[语音]' : '')), np = (o.pics || []).length;
  if (!t && !np) return;
  const p = { id: uid(), ts: Date.now(), by: 'me', text: t, cmts: [], ch: pool.length ? pool[0].id : S.charId, loc: o.loc || '', pics: o.pics || [] };
  S.posts.push(p); cp({ k: 'me', pid: p.id, text: (t === '[照片]' || t === '[语音]') ? '' : t, voice: o.voice || undefined, m: 'star' }); roll();
  S.hot = clamp(S.hot + 8, 0, 100);
  S.fol = Math.round(S.fol * (1 + 0.0015 * (0.5 + Math.random()) * (1 + S.hot / 60))) + rnd(0, 6);
  gain(1, 3, '发动态'); wk().posts++;
  if (S.hot >= 50 && Math.random() < 0.25) {
    const f = NEWF.find(q => !fans.some(z => z.n === q.n));
    if (f) { fans.push(Object.assign({}, f)); sys('新粉丝「' + f.n + '」入坑了', 'star'); }
  }
  forceBottom = true; save(); render(true);
  await work(async () => {
    const live = pool.map(e => { if (!e.x.hid) e.x.hid = '匿名粉丝' + rnd(1000, 9999); return Object.assign({}, e, { on: !e.x.endDone && Math.random() * 100 < cfg.fanActive, pct: Math.round(e.x.leak / cfg.leakAt * 100) }); });
    const tas = live.filter(e => !e.x.endDone).map(e => { const pn = pnOf(e.c); return '另有一位匿名粉丝「' + e.x.hid + '」，真实身份是角色「' + e.c.name + '」。' + card1(e.c, 1200, 1) + '\n' + pn + (e.on ? '现在在线，会留一条符合其性格的评论（口吻像普通粉丝，标 isChar:true，fan 字段写成「' + e.x.hid + '」，不直说身份）。当前露馅程度 ' + e.pct + '%：越高越容易不小心露出只有熟悉' + pn + '的人才懂的小习惯（口癖、爱用的词、称呼方式）。' : '现在不在线，不要写' + pn + '的评论。'); });
    const ctxStr = '今日状态：' + S.st + (S.ev ? '；今日事件：' + S.ev.n : '');
    const sysP = `你在模拟类似 Bubble 的平台。用户（昵称「${cfg.nick}」）是明星，正在发动态。
${ctxStr}
粉丝库：
${fanList()}
${tas.join('\n')}${tas.length > 1 ? '\n这几位匿名粉丝互相不认识，各写各的，不要提到彼此。' : ''}
再写 ${cfg.cmts + (S.hot >= 70 ? 2 : 0)} 条其他粉丝的评论，风格各异，可互相@，不要全是夸。「不对付」的粉丝会互怼。
只输出 JSON：{"comments":[{"fan":"昵称","text":"...","re":序号可省略,"isChar":false}]}`;
    const j = await ask(sysP, '明星的动态：' + (t === '[照片]' ? '（只发了照片，没有文字）' : t === '[语音]' ? '（只发了一段 ' + ((o.voice && o.voice.dur) || 0) + ' 秒的语音，内容看不到，粉丝按「收到明星一条语音」来反应）' : t) + (np ? '（附 ' + np + ' 张照片）' : '') + (o.voice && t !== '[语音]' ? '（另附一段 ' + (o.voice.dur || 0) + ' 秒语音）' : ''));
    const onl = live.filter(e => e.on && !e.x.endDone), used = {};
    (j.comments || []).forEach(q => { if (!q || !q.isChar) return; const e = onl.find(z => z.x.hid === q.fan) || onl.find(z => !used[z.id]); if (e) { used[e.id] = 1; q.fan = e.x.hid; } else q.isChar = false; });
    const from = p.cmts.length; addCmts(p, j.comments);
    p.cmts.forEach((q, i) => {
      if (i < from) return;
      const e = q.ch ? live.find(z => z.x.hid === q.n) : null; if (e) q.cid = e.id;
      cp({ k: 'fan', pid: p.id, cix: i, n: q.n, text: q.t, ta: q.ch ? 1 : 0, cid: q.cid || '', m: 'star', ts: Date.now() + i * 400 });
      if (e) { e.x.leak++; link('我在 Fanfare 上用小号「' + e.x.hid + '」匿名当' + cfg.nick + '的粉丝，今天在 TA 的动态「' + clip(t, 30) + '」下留了言：「' + clip(q.t, 40) + '」', 2, '', e.c.id); }
    });
    for (const e of live) { if (e.x.leak >= cfg.leakAt && !e.x.endDone && !e.x.endOpts) { await ending(e.id); break; } }
  });
}
function guess(pid, cix) {
  const p = S.posts.find(q => q.id === pid); if (!p || p.gd) return;
  const q = p.cmts[cix]; if (!q) return;
  p.gd = 1; S.rev[pid] = 1; wk().guessN++;
  const gid = q.cid || S.charId, gx = X(gid), gt = taOf(gid);
  if (q.ch) { p.gok = 1; wk().guessOk++; gx.hits++; gx.leak += 2; gain(6, 12, '猜中了！就是 ' + (gt ? gt.name : 'TA')); sys('你认出了' + (gt ? '「' + gt.name + '」' : ' TA') + '：马甲「' + gx.hid + '」', 'star'); }
  else { gain(1, 0, '猜错了'); sys('不是这条哦，再留意一下 TA 的小习惯', 'star'); }
  save(); render();
  if (q.ch && gx.leak >= cfg.leakAt && !gx.endDone && !gx.endOpts) work(() => ending(gid));
}
async function ending(id) {
  id = id || S.charId; const c = taOf(id), x = X(id); if (!c || x.endDone) return;
  const j = await ask(`你是「${c.name}」。${card(c)}\n你一直用小号「${x.hid}」匿名当${cfg.nick}（一位明星）的粉丝，今天决定坦白身份。写一条坦白私信（2~4句，完全符合你的性格，真诚，紧张或别扭都可以），再替{nick}想三个可选的回应（每个不超过14字，语气各不同）。只输出 JSON：{"dm":"...","opts":["...","...","..."]}`,
    '{nick}最近的动态：\n' + recent());
  if (!j.dm) throw new Error('坦白没生成出来，再发一条动态试试');
  cp({ k: 'dm', rv: 1, text: fill(j.dm), n: x.hid, cid: id, m: 'star' });
  x.endOpts = (j.opts || []).slice(0, 3).map(fill); if (x.endOpts.length < 2) x.endOpts = ['我早就猜到了', '原来是你', '谢谢你一直在'];
}
async function endPick(i, id) {
  id = id || S.charId; const x = X(id), t = x.endOpts && x.endOpts[i]; if (!t) return; const c = taOf(id); x.endOpts = null;
  cp({ k: 'me', text: t, m: 'star' }); forceBottom = true; save(); render(true);
  await work(async () => {
    const j = await ask(`你是「${c.name}」。${card(c)}\n你刚向${cfg.nick}坦白了你就是匿名粉丝「${x.hid}」，${cfg.nick}回应了你。用你的性格回一两句，真诚自然。只输出 JSON：{"text":"..."}`, cfg.nick + '回应：' + t);
    cp({ k: 'dm', rv: 1, text: fill(j.text || '……谢谢你。'), n: c.name, m: 'star' });
    x.endDone = 1; x.rounds++; gain(15, 30, '匿名线完成');
    link('我一直用「' + x.hid + '」匿名当' + cfg.nick + '的粉丝，今天坦白了身份。' + cfg.nick + '回应我：「' + t + '」', 3, '', c.id);
  });
}
function newRound(id) { const x = X(id || S.charId); x.hid = ''; x.leak = 0; x.endDone = 0; x.endOpts = null; sys('新一轮匿名线开始了，TA 换了个新马甲', 'star'); toast('已重开匿名线'); }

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
  askX = arcReq(); wk().ev++;
  await work(async () => {
    let j;
    if (S.mode === 'fan') {
      j = await ask(`你在模拟类似 Bubble 的明星粉丝平台。明星是「${c.name}」。${card(c)}\n今日事件：${e.n}，${e.t}\n粉丝{nick}的态度：${o.t}（${o.tone}）\n粉丝库：\n${fanList()}\n写：star=明星看到后发给{nick}的一条短消息（真实自然，一两句${c.isGroup ? '；团体时 star 写成带 who（成员名）和 text 两个字段的对象' : ''}）；comments=${cfg.cmts} 条粉丝评论（对事件有不同反应，会分成不同阵营，可互怼）；camp=一句话概括粉丝圈走向。只输出 JSON：{"star":"...","comments":[{"fan":"昵称","text":"...","re":序号可省略}],"camp":"..."}`, '最近：\n' + recent());
      const sm = normMsg(j.star || ''); if (sm.text) {
        const p = { id: uid(), ts: Date.now(), by: 'star', text: fill(sm.text), mem: c.isGroup ? resolveWho(c, sm.who) : '', cmts: [], ch: S.charId }; addCmts(p, j.comments);
        S.posts.push(p); ping(p.text, undefined, 'feed');
      }
      link('粉丝平台 Fanfare 上发生了「' + e.n + '」，' + cfg.nick + '的态度是：' + o.t, 2);
    } else {
      j = await ask(`你在模拟类似 Bubble 的平台。用户（昵称「${cfg.nick}」）是明星。今日事件：${e.n}，${e.t}\n明星的应对：${o.t}（${o.tone}）\n粉丝库：\n${fanList()}\n写 ${cfg.cmts} 条粉丝对这个应对的反应（会分成不同阵营，可互怼），再用 camp 一句话概括粉丝圈走向。只输出 JSON：{"comments":[{"fan":"昵称","text":"...","re":序号可省略}],"camp":"..."}`, '最近：\n' + recent());
      const p = { id: uid(), ts: Date.now(), by: 'me', text: '【' + e.n + '】' + o.t, cmts: [], ch: S.charId }; addCmts(p, j.comments);
      S.posts.push(p); cp({ k: 'me', pid: p.id, text: p.text, m: 'star' });
      p.cmts.forEach((q, k) => cp({ k: 'fan', pid: p.id, cix: k, n: q.n, text: q.t, ta: 0, m: 'star', ts: Date.now() + k * 400 }));
    }
    arcStart(e, o, j);
    S.evRes = { n: e.n, pick: o.t, camp: fill(j.camp || '') };
    S.evLog.unshift({ m: S.mode, ts: Date.now(), n: e.n, pick: o.t, camp: fill(j.camp || '') }); S.evLog = S.evLog.slice(0, 5);
    hist('event', e.n + '：' + o.t + (j.camp ? ' → ' + fill(j.camp) : ''));
    if (S.evRes.camp) sys('粉丝圈动向：' + S.evRes.camp);
  });
}

/* ═════════ UI ═════════ */
const TABS = [['list', 'Stars', '明星'], ['chat', 'Chat', '聊天'], ['feed', 'Feed', '广场'], ['act', 'Events', '活动'], ['me', 'Me', '我的']];
const tabsNow = () => (S.mode === 'star' ? TABS.map(t => (t[0] === 'chat' ? ['chat', 'Stream', '互动'] : t[0] === 'list' ? ['list', 'Fans', '粉丝角色'] : t)) : TABS);

function applyTheme() {
  const el = $('fanfareApp'); if (!el) return;
  const dark = lum(TH.bg) < 0.45;
  const v = { '--ff-ac': TH.ac, '--ff-ac2': TH.ac2, '--ff-bg': TH.bg, '--ff-card': TH.card,
    '--ff-ink': dark ? '#f2f2f2' : '#111111', '--ff-sub': dark ? '#9a9a9a' : '#8e8e8e',
    '--ff-hot': dark ? '#f2f2f2' : '#111111', '--ff-green': dark ? '#f2f2f2' : '#111111',
    '--ff-cap': TH.cap || (dark ? '#7fa6e6' : '#3a6bb5'),
    '--ff-bs': TH.bs, '--ff-bst': lum(TH.bs) < 0.55 ? '#f2f2f2' : '#111111',
    '--ff-bm': TH.bm, '--ff-bmt': lum(TH.bm) < 0.62 ? '#ffffff' : '#111111',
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
  const sub = fm ? `${dot}${esc(sc)}${c.isGroup ? ' · ' + c.members.length + ' 人' : ''} · 陪伴 ${Math.floor((Date.now() - x.since) / 864e5) + 1} 天 · ${LV[lvI()][1]}`
                 : `热度 ${S.hot} · ${Number(S.fol).toLocaleString('zh-CN')} 粉丝 · 匿名粉丝 ${fanPool().length} 位`;
  const bg = TH.hero ? `style="background-image:linear-gradient(color-mix(in srgb,var(--ff-card) 55%,transparent),color-mix(in srgb,var(--ff-card) 80%,transparent)),url('${TH.hero}');background-size:cover;background-position:center"` : '';
  const name = fm ? sname() : cfg.nick;
  return `<div class="ff-strip" ${bg}><div class="ff-st-tap" data-act="tolist">${av(fm ? 'star' : 'me', name)}<div class="ff-st-i"><b>${esc(name)}${fm && c.isGroup ? '<span class="ff-gbadge">Group</span>' : ''}</b><small>${sub}</small></div></div>
    ${tab === 'chat' ? '<button class="ff-sbtn" data-act="search">' + ICON.search + '</button>' : ''}</div>`;
}

/* ── 聊天页（泡泡式） ── */
function msgHtml0(it, p0) {
  const fm = S.mode === 'fan', nm = sname(), mc = it.mem ? memById(it.mem) : null;
  if (it.k === 'sys') return `<div class="ff-sys"><span>${esc(it.text)}</span></div>`;
  if (it.k === 'dm') return `<div class="ff-dm${it.rv ? ' rv' : ''}"><div class="ff-dm-h"><i class="ff-script">${it.rv ? 'Fan mail' : 'Private'}</i><span>${it.rv ? esc(it.n || '匿名粉丝') + ' 的私信' : (mc ? esc(mc.name) + ' 的专属私信 · 只发给你' : '专属私信 · 只发给你')}</span></div><div class="ff-dm-t">${esc(it.text)}</div><div class="ff-dm-f">${fmtTime(it.ts)}</div></div>`;
  if (it.k === 'ask') { const pendingReply = it.done && !it.picked && S.pend.some(x => x.kind === 'ask' && x.aid === it.aid); return `<div class="ff-ask"><div class="ff-ask-h"><i class="ff-script">Today's question</i><small>${mc ? esc(mc.name) + ' · ' : ''}今日一问</small></div><div class="ff-ask-t">${esc(it.text)}</div>${it.done ? `<div class="ff-ask-d">已回答：${esc(clip(it.ans, 40))}${it.picked ? ' · 被 TA 选中 ✦' : (pendingReply ? '<span class="ff-ask-pend">TA 正在看大家的回答…</span>' : '')}</div>` : `<button class="ff-ask-b" data-act="ans" data-v="${it.aid}">回答</button>`}</div>`; }
  if (it.k === 'aq') return `<div class="ff-ask"><div class="ff-ask-h"><i class="ff-script">Anonymous Q&A</i><small>匿名问答</small></div><div class="ff-aq-q" style="margin:6px 0 4px"><span class="ff-aq-label">Q</span>${esc(it.qtext)}</div><div class="ff-aq-a"><span class="ff-aq-label ans">A</span>${esc(it.ans)}</div></div>`;
  const qt = it.q ? `<div class="ff-qt">${esc(clip(it.q, 40))}</div>` : '';
  if (it.k === 'team') return teamCard(it);
  if (it.k === 'live') return liveCard(it);
  if (it.k === 'star') {
    const p = it.pid ? S.posts.find(q => q.id === it.pid && q.by === 'star') : null, kd = p && KL[p.kind] ? `<span class="ff-kind">${KL[p.kind]}</span>` : '';
    const vcH = it.voice ? `<div class="ff-voice-msg star"><button class="ff-vc-play" data-act="playvox" data-v="${esc(it.voice.url || '')}" aria-label="播放"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l13 7-13 7z"/></svg></button><div class="ff-vc-bar"><div class="ff-vc-wave">${Array(12).fill(0).map(() => `<i style="height:${Math.round(20+Math.random()*60)}%"></i>`).join('')}</div><span class="ff-vc-dur">${it.voice.dur || 0}"</span></div></div>` : '';
    const imgH = (it.imgs && it.imgs.length) ? `<div class="ff-chat-imgs star">${it.imgs.map((s, i) => s.placeholder ? `<div class="ff-chat-img-ph" data-act="viewimg" data-v="">${IC.camera}<span>${esc(s.caption || '图片')}</span></div>` : `<img src="${esc(s)}" class="ff-chat-img" data-act="viewimg" data-v="${esc(s)}" alt="图片${i+1}" loading="lazy">`).join('')}</div>` : '';
    return `<div class="ff-m ff-l">${mc ? avChar(mc) : av('star', nm)}<div class="ff-mb"><div class="ff-nm">${esc(mc ? mc.name : nm)}<span class="ff-star-badge">Star</span>${kd}</div>${qt}${imgH}${vcH}${starBody(p, it.text, it.id)}
    <div class="ff-t">${fmtTime(it.ts)}<button class="ff-hrt${it.hr ? ' on' : ''}" data-act="hrt" data-v="${it.id}" aria-label="Like">${it.hr ? IC.heartF : IC.heart}</button></div></div></div>`;
  }
  if (it.k === 'me') {
    const mimgs = it.imgs && it.imgs.length ? it.imgs : (it.pid ? (((S.posts.find(q => q.id === it.pid && q.by === 'me') || {}).pics) || []).map(x => PICS[x.id]).filter(Boolean) : []);
    const imgH = mimgs.length ? `<div class="ff-chat-imgs">${mimgs.map((s, i) => `<img src="${esc(s)}" class="ff-chat-img" data-act="viewimg" data-v="${esc(s)}" alt="图片${i+1}" loading="lazy">`).join('')}</div>` : '';
    const vcH = it.voice ? `<div class="ff-voice-msg me"><button class="ff-vc-play" data-act="playvox" data-v="${esc(it.voice.url)}" aria-label="播放"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l13 7-13 7z"/></svg></button><div class="ff-vc-bar"><span class="ff-vc-dur">${it.voice.dur || 0}"</span></div></div>` : '';
    const textH = it.text ? `<div class="ff-bub ff-bm">${esc(it.text)}</div>` : '';
    return `<div class="ff-m ff-r"><div class="ff-mb">${!fm ? `<div class="ff-nm">${esc(cfg.nick)}<span class="ff-star-badge">Star</span></div>` : ''}${qt}${imgH}${vcH}${textH}<div class="ff-t">${fmtTime(it.ts)}</div></div></div>`;
  }
  if (it.k === 'fan') {
    const p = S.posts.find(q => q.id === it.pid), live = p && !p.gd && p.cmts.some(q => q.ch);
    const tag = it.ta && p && p.gd ? `<span class="ff-ta-tag">${esc((it.cid && taOf(it.cid) ? taOf(it.cid).name : 'TA'))}</span>` : '';
    return (live && p0 !== it.pid ? `<div class="ff-sys"><span>${ICON.eye} 这几条里藏着匿名粉丝，点你怀疑的那条</span></div>` : '') +
      `<div class="ff-m ff-l">${`<div class="ff-av">${esc((it.n || '?')[0])}</div>`}<div class="ff-mb"><div class="ff-nm">${esc(it.n)}${tag}</div>
      <div class="ff-bub ff-bs${live ? ' ff-gs' : ''}" ${live ? `data-act="guess" data-v="${it.pid}|${it.cix}"` : ''}>${esc(it.text)}</div><div class="ff-t">${fmtTime(it.ts)}</div></div></div>`;
  }
  return '';
}
function chatBox() {
  const c = star(); if (!c) return '<p class="ff-d">还没有角色，先去「微信」里创建一位吧。</p>';
  const items = mineChat().filter(it => !isMirror(it)).filter(chatMatch), fm = S.mode === 'fan'; let h = '', ld = '', lp = '';
  if (!items.length && sq) h = '<div class="ff-sys"><span>没有找到「' + esc(sq) + '」</span></div>'; else if (!items.length) h = `<div class="ff-sys"><span>${fm ? '这里放 TA 的私信和回复，动态在「广场」里看' : '发第一条动态吧，TA 可能正匿名看着你'}</span></div>`;
  items.forEach(it => {
    const d = dayLabel(it.ts); if (d !== ld) { h += `<div class="ff-sys"><span>${d}</span></div>`; ld = d; }
    h += msgHtml(it, lp); lp = it.k === 'fan' ? it.pid : '';
  });
  if (!fm) fanPool().forEach(e => { if (e.x.endOpts) h += `<div class="ff-opts">${e.x.endOpts.map((o, i) => `<button data-act="endpick" data-v="${esc(e.id)}|${i}">${esc(o)}</button>`).join('')}</div>`; });
  if (busy) h += `<div class="ff-m ff-l">${fm ? av('star', sname()) : '<div class="ff-av">?</div>'}<div class="ff-mb"><div class="ff-bub ff-bs ff-typing"><i></i><i></i><i></i></div></div></div>`;
  return `<div class="ff-chat" style="${chatBg()}">${h}</div>`;
}

/* ── 明星列表（多订阅 / 团体） ── */
function pickerHtml0() {
  const isG = picker.kind === 'grp', cs = allChars(), cand = isG ? cs : cs.filter(c => !S.subs.includes(c.id));
  const chips = cand.length ? cand.map(c => `<button data-act="pksel" data-v="${esc(c.id)}" class="${picker.sel.includes(c.id) ? 'on' : ''}">${esc(c.name)}</button>`).join('') : '<span class="ff-d" style="padding:6px">没有可选的角色了</span>';
  return `<div class="ff-card ff-pad ff-picker"><b>${isG ? '组建团体：选 2 位以上成员' : '选择要订阅的明星（可多选）'}</b>${isG ? `<input data-pk="name" value="${esc(picker.name)}" placeholder="团体名（留空自动取名）" maxlength="16">` : ''}<div class="ff-chips" style="padding:8px 0">${chips}</div><div class="ff-btnrow" style="padding:0"><button class="ff-sub-btn" data-act="pkx">取消</button><button class="ff-main ff-sm" data-act="pkok" style="flex:1;margin:8px 0">${isG ? '创建团体' : '订阅'}</button></div></div>`;
}
function listStarHtml() {
  const on = new Set(S.sf || []);
  const cs = allChars().map(c => chObj(c.id)).filter(Boolean).concat((S.groups || []).map(g => chObj(g.id)).filter(Boolean));
  let h = `<div class="ff-section-title">我的粉丝角色 <span>已选 ${on.size} / ${MAXSF}</span></div>`;
  if (!cs.length) { h += '<p class="ff-d">还没有角色，先去「微信」里创建几位吧。</p>'; return h; }
  h += '<div class="ff-sf-grid">';
  cs.forEach(co => {
    const id = co.id, sel = on.has(id), xs = X(id);
    const avh = co.isGroup ? avGroup(co) : avChar(co);
    const info = sel ? (xs.hid ? esc(xs.hid) : (xs.endDone ? '已坦白' : '匿名中')) : '未选';
    h += `<div class="ff-sf-cell${sel ? ' on' : ''}" data-act="sf" data-v="${esc(id)}">${avh}<div class="ff-sf-name">${esc(co.name)}${co.isGroup ? '<span class="ff-gbadge" style="font-size:9px;padding:1px 4px">团</span>' : ''}</div><div class="ff-sf-info">${info}</div>${sel ? '<div class="ff-sf-chk">✓</div>' : ''}</div>`;
  });
  h += '</div>';
  if (on.size > 0) {
    h += `<div class="ff-card ff-pad" style="margin:8px 16px;font-size:12px;color:var(--ff-sub);line-height:1.6">`;
    [...on].forEach(id => { const co = chObj(id), xs = X(id); if (!co) return; h += `<b>${esc(co.name)}</b>：${xs.hid ? '马甲「' + esc(xs.hid) + '」' : '马甲未出现'}，猜中 ${xs.hits} 次${xs.endDone ? '，已坦白' : '，匿名线 ' + xs.leak + '/' + cfg.leakAt}<br>`; });
    h += '</div>';
  }
  return h + `<p class="ff-note">点选角色让 TA 匿名来当你的粉丝。最多同时选 ${MAXSF} 位。</p>`;
}
function listHtml() {
  if (S.mode === 'star') return listStarHtml();
  const fm = S.mode === 'fan';
  let h = `<div class="ff-section-title">我的明星 <span>${S.subs.length} 个订阅</span></div>`;
  S.subs.forEach(id => {
    const co = chObj(id); if (!co) return;
    const xs = X(id), items = S.chat.filter(q => q.ch === id && q.m === S.mode && q.k !== 'sys' && !isMirror(q)), last = items[items.length - 1];
    const un = fm ? unreadOf(id) : 0;
    const sub = fm ? LV[lvAt(id)][1] + ' · 陪伴 ' + (Math.floor((Date.now() - xs.since) / 864e5) + 1) + ' 天' : '热度 ' + S.hot + (xs.endDone ? ' · 已坦白' : ' · 匿名线 ' + xs.leak + '/' + cfg.leakAt);
    const avh = co.isGroup ? avGroup(co) : (id === S.charId ? av('star', co.name) : avChar(co));
    const lm = last && last.mem ? memById(last.mem) : null;
    const when = last ? (dayLabel(last.ts) === '今天' ? fmtTime(last.ts) : dayLabel(last.ts)) : '';
    h += `<div class="ff-lcard${id === S.charId ? ' on' : ''}" data-act="open" data-v="${esc(id)}">${avh}<div class="ff-lc-i"><div class="ff-lc-n"><b>${esc(co.isGroup || id !== S.charId ? co.name : sname())}</b>${co.isGroup ? '<span class="ff-gbadge">Group</span>' : ''}<span class="ff-lc-t">${when}</span></div>
      <div class="ff-lc-p">${last ? esc(clip((last.k === 'me' ? '我：' : lm ? lm.name + '：' : '') + (last.text || ''), 36)) : '还没有消息'}</div><div class="ff-lc-m">${sub}${co.isGroup ? ' · ' + co.members.length + ' 人' : ''}</div></div>${un ? `<i class="ff-ub">${un}</i>` : ''}</div>`;
  });
  h += `<div class="ff-btnrow"><button class="ff-sub-btn" data-act="pk" data-v="sub">${IC.plus}订阅新明星</button><button class="ff-sub-btn" data-act="pk" data-v="grp">${IC.plus}组建团体</button></div>`;
  if (picker) h += pickerHtml();
  return h + `<p class="ff-note">点顶部的头像条可以随时回到这里。每位明星 / 团体的聊天、亲密度、订阅天数都是分开的。</p>`;
}

/* ── 广场：见 v5 区块里的 feedHtml / postCard ── */

/* ── 活动页 ── */
function actHtml() {
  const fm = S.mode === 'fan', c = star(); roll();
  let h = fm ? schCard() : `<div class="ff-card ff-today"><div class="ff-today-r"><div><b>今日热度</b><small>热度 ${S.hot} / 100</small></div></div></div>`;
  { const la = liveActHtml(); h += (la || `<button class="ff-main" data-act="lvprev">${fm ? '预览直播间的样子' : '预览我开直播的样子'}</button>`) + (fm ? `<button class="ff-main" data-act="mprev">预览签售会的信封</button>` : ''); }
  /* 事件 */
  if (S.ev) {
    h += `<div class="ff-section-title">今日事件</div><div class="ff-card ff-evc"><div class="ff-evc-n"><span class="ff-ev-dot"></span>${esc(S.ev.n)}</div><small>${esc(S.ev.t)}</small>`;
    if (!S.evDone) h += `<div class="ff-evc-q">${fm ? '你打算怎么做？' : '你要怎么应对？'}</div>` + evOpts(S.ev).map((o, i) => `<button class="ff-opt" data-act="ev" data-v="${i}" ${busy ? 'disabled' : ''}><b>${esc(o.t)}</b>${fm ? '' : `<em>热度 ${o.h > 0 ? '+' : ''}${o.h}</em>`}</button>`).join('');
    else h += `<div class="ff-evc-d">已处理${S.evRes ? '：' + esc(S.evRes.pick) + (S.evRes.camp ? '<br>粉丝圈：' + esc(S.evRes.camp) : '') : ''}</div>`;
    h += '</div>';
  }
  h += arcHtml() + meetHtml() + anonQHtml();
  const evl = S.evLog.filter(e => (e.m || 'fan') === S.mode);
  if (evl.length) h += `<div class="ff-section-title">事件记录</div><div class="ff-card">${evl.map(e => `<div class="ff-row"><div class="ff-row-info"><b>${esc(e.n)}</b><small>${fmtDT(e.ts)} · ${esc(e.pick)}${e.camp ? '<br>' + esc(e.camp) : ''}</small></div></div>`).join('')}</div>`;
  return h;
}
function anonQHtml() {
  const fm = S.mode === 'fan';
  const qs = (S.anonQ || []).filter(q => q.ch === S.charId && q.dir === (fm ? 'toStar' : 'toFan'));
  let h = `<div class="ff-section-title">匿名问答箱 <span>${fm ? '匿名向 TA 提问' : '来自匿名粉丝'}</span></div><div class="ff-card ff-pad">`;
  if (fm) {
    h += `<p style="font-size:12px;color:var(--ff-sub);margin:0 0 10px;line-height:1.6">你的提问会以「匿名粉丝」身份发出，TA 不知道是你。TA 随机抽取部分问题公开回答。</p>`;
  } else {
    h += `<p style="font-size:12px;color:var(--ff-sub);margin:0 0 10px;line-height:1.6">匿名粉丝向你提问。选择公开回答后，问答会出现在你的聊天流中。</p>`;
  }
  if (!qs.length) {
    h += `<p class="ff-d" style="margin:0">${fm ? '还没有提过问题' : '暂时没有匿名提问'}</p>`;
  } else {
    qs.slice().reverse().slice(0, 5).forEach(q => {
      h += `<div class="ff-aq-item${q.ansDone ? ' done' : ''}"><div class="ff-aq-q"><span class="ff-aq-label">Q</span>${esc(q.q)}</div>`;
      if (q.ansDone) {
        h += `<div class="ff-aq-a"><span class="ff-aq-label ans">A</span>${esc(q.ans)}</div>`;
      } else if (!fm) {
        h += `<button class="ff-ask-b" data-act="ansanonq" data-v="${q.id}" style="margin-top:8px;font-size:12px;padding:5px 16px">公开回答</button>`;
      } else {
        h += `<div class="ff-aq-pend">等待回复中…</div>`;
      }
      h += '</div>';
    });
  }
  h += `</div><button class="ff-sub-btn" data-act="askanonq">${fm ? '+ 匿名提问' : '+ 生成匿名提问'}</button>`;
  return h;
}
async function askAnonQ() {
  const fm = S.mode === 'fan';
  if (fm) {
    const t = await uiPrompt('匿名向 TA 提问（以「匿名粉丝」身份发出）：', '');
    if (!t || !String(t).trim()) return;
    const q = { id: uid(), q: String(t).trim(), ts: Date.now(), ch: S.charId, dir: 'toStar', ansDone: 0 };
    S.anonQ = (S.anonQ || []).concat(q);
    // 随机决定 TA 是否选中并回答（60% 概率），有延迟
    if (Math.random() < 0.6) {
      const at = Date.now() + cfg.delay * 3e4 * (1 + Math.random());
      S.pend.push({ id: uid(), kind: 'anonq', qid: q.id, t: q.q, ch: S.charId, at }); scheduleDueFlips();
    }
    toast('已匿名提交！');
  } else {
    // star mode: 生成一条匿名粉丝提问
    const c = star(); if (!c) return;
    toast('正在生成匿名提问…');
    try {
      const j = await ask(`你是「${c.name}」的一位匿名粉丝，想向明星（也就是用户 ${cfg.nick}）公开提问一个有趣的问题。问题要有点个性，可以关于 TA 的日常、创作、身份或感想，不要太正式。只输出 JSON：{"q":"..."}`, '', 'none');
      if (!j.q) throw 0;
      const q = { id: uid(), q: fill(j.q), ts: Date.now(), ch: S.charId, dir: 'toFan', ansDone: 0 };
      S.anonQ = (S.anonQ || []).concat(q);
      toast('新的匿名提问！');
    } catch (e) { toast('生成失败，再试一次'); return; }
  }
  save(); render();
}
async function ansAnonQ(qid) {
  const q = (S.anonQ || []).find(x => x.id === qid); if (!q || q.ansDone) return;
  const t = await uiPrompt('公开回答这个问题：\n' + q.q, '');
  if (!t || !String(t).trim()) return;
  q.ans = String(t).trim(); q.ansDone = 1;
  cp({ k: 'aq', qtext: q.q, ans: q.ans, m: S.mode, ch: S.charId }); gain(2, 2, '匿名问答');
  save(); render(true);
}

/* ── 我的 ── */
function meHtml() {
  const segs = [['ov', '总览'], ['biz', '营业'], ['alb', '写真集'], ['hist', '历史'], ['fans', '粉丝'], ['evs', '事件'], ['cfg', '参数'], ['th', '美化'], ['ach', '成就'], ['data', '数据']].filter(q => S.mode === 'fan' || (q[0] !== 'biz' && q[0] !== 'alb'));
  if (!segs.some(q => q[0] === meSub)) meSub = 'ov';
  const bar = `<div class="ff-seg">${segs.map(s => `<button data-act="mesub" data-v="${s[0]}" class="${meSub === s[0] ? 'on' : ''}">${s[1]}</button>`).join('')}</div>`;
  return bar + ({ ov: ovHtml, biz: bizHtml, alb: albHtml, hist: histHtml, fans: fansHtml, evs: evsHtml, cfg: cfgHtml, th: thHtml, ach: achHtml, data: dataHtml }[meSub] || ovHtml)();
}
async function idolGen(id) {
  const ch = gc(id); if (!ch) return;
  const hint = await uiPrompt('想要什么样的身份？\n例：某男团的主唱 / solo 歌手 / 演员出身。留空就让 TA 按人设随便编。', ''); if (hint === null || hint === undefined) return;
  toast('正在编设定…');
  try {
    const out = await chatCompletion([{ role: 'system', content: '你是娱乐圈设定编剧，擅长给人物编真实可信的艺人履历。' }, { role: 'user', content: '下面是一个角色的人设：\n' + card1(ch, 1200, 1) + '\n请给 TA 编一份「明星身份」设定：只改身份和经历，TA 的性格、说话方式、与用户的关系都保持不变，不要改人设本身。' + (String(hint).trim() ? '用户希望：' + String(hint).trim() + '。' : '') + '内容包括：艺名、所属团体或 solo、位置 / 担当、公司、出道时间与出道经过、两三个有细节的经历、代表作、粉丝圈里的小梗。控制在 300 字以内，用条目式短句，直接输出设定文本，不要解释。' }], 1.0);
    const s = String(out || '').trim().slice(0, 600); if (!s) throw new Error('没编出来，再试一次');
    (S.idol = S.idol || {})[id] = s; save(); render(); toast('已写好，可以接着改');
  } catch (e) { toast(String(e && e.message || e)); }
}
function bizHtml() {
  const x = X(), c = star(), mode = st().getItem('imgGenMode') || 'card';
  const ML = { card: '文字画面卡（没有真图）', free: '免费在线生图', api: '你自己的生图接口' };
  const look = c && !c.isGroup && (c.look || c.lookRef);
  const who = c ? (c.isGroup ? c.members : [c]) : [];
  const idolBox = m => `<div class="ff-set-label" style="margin-top:12px">${c.isGroup ? esc(m.name) + ' 的' : ''}身份与经历</div>
    <textarea class="ff-ta" data-idol="${esc(m.id)}" rows="4" placeholder="例：艺名 Lynn；X 团主唱兼门面担当；3 年前选秀出道，C 位出道夜；去年 solo 专辑拿过新人奖；粉丝圈梗：永远在找耳机">${esc((S.idol || {})[m.id] || '')}</textarea>
    <button class="ff-sub-btn" data-act="idolgen" data-v="${esc(m.id)}" style="margin:6px 0 0">让 TA 按人设帮我编一份</button>`;
  return `<div class="ff-section-title">身份设定 <span>只改身份，性格不变</span></div>
  <div class="ff-card ff-pad"><small style="color:var(--ff-sub);line-height:1.6">在这里给角色编一个明星身份：哪个团、什么位置、出道经过、有过什么经历，都随你写。TA 的性格、说话方式、对你的态度不会变，只是在 Fanfare 里以这个身份出现。不填就是普通的明星。只在 Fanfare 里生效，不会改动微信里的人设。</small>
    ${who.map(idolBox).join('')}</div>
  <div class="ff-section-title">营业设置 <span>${esc(c ? (c.isGroup ? c.name : sname()) : '')}</span></div>
  <div class="ff-card ff-pad"><div class="ff-act-row"><div><b>画面怎么来</b><small>现在：${ML[mode] || esc(mode)}。TA 发自拍 / vlog / 直播画面时，会用角色卡里的外貌${c && !c.isGroup && c.lookRef ? '和参考图' : ''}来画脸${c && !c.isGroup && !look ? '（这位角色还没填外貌，建议去聊天详情的「TA 发照片」里补上，脸才稳定）' : ''}。${mode === 'card' ? '没开生图时，画面会显示成一张写着画面描述的卡片。' : ''}不满意的画面，点图下面的「重画」可以自己改画面描述，或者「用我的图」直接换成你自己的图。生图方式在 设置 → TA 发照片 里切换。</small></div></div>
    <div class="ff-set-label" style="margin-top:12px">画面偏好：TA 常拍什么样的画面</div>
    <textarea class="ff-ta" data-biz="scene" rows="3" placeholder="例：常在练习室和出租屋拍，爱穿宽松卫衣，不用滤镜，偶尔拍夜景">${esc(x.scene || '')}</textarea>
    <div class="ff-set-label" style="margin-top:12px">营业习惯：TA 怎么营业</div>
    <textarea class="ff-ta" data-biz="habit" rows="3" placeholder="例：深夜才活跃、爱发 vlog、从不发自拍只拍风景、直播爱唠嗑、嘴硬但会偷偷点名回评论">${esc(x.habit || '')}</textarea></div>
  <p class="ff-note">不填就完全按角色人设来。写在这里的内容，会带进 TA 发动态和开直播时的设定里。每位明星 / 团体各自单独保存。</p>`;
}
function ovStar() {
  const x = X(), fol = Number(S.fol || cfg.followers) || 0, pool = fanPool();
  const TI = [[0, '练习生'], [1e4, '新人'], [1e5, '小有名气'], [1e6, '人气偶像'], [1e7, '顶流']];
  let ti = 0; TI.forEach((q, k) => { if (fol >= q[0]) ti = k; });
  const nx = TI[ti + 1], pct = nx ? Math.round((fol - TI[ti][0]) / (nx[0] - TI[ti][0]) * 100) : 100;
  const wan = n => (n >= 1e4 ? (n / 1e4).toFixed(1).replace(/\.0$/, '') + '万' : String(n));
  const days = Math.floor((Date.now() - x.since) / 864e5) + 1;
  const np = myPosts().length, hits = pool.reduce((a, e) => a + e.x.hits, 0);
  const rows = pool.map(e => `<div class="ff-row"><div class="ff-row-info"><b>${esc(e.c.name)}</b><em>${esc(e.x.hid || '还没出现')}</em><small>${e.x.endDone ? '已坦白' : '匿名线 ' + e.x.leak + '/' + cfg.leakAt} · 已猜中 ${e.x.hits} 次 · 已完成 ${e.x.rounds} 轮</small></div><button class="ff-icon-btn" data-act="newround" data-v="${esc(e.id)}">${e.x.endDone ? '重开' : '重置'}</button></div>`).join('');
  return `<div class="ff-section-title">我的主页</div>
  <div class="ff-card ff-fc"><div class="ff-fc-h">${av('me', cfg.nick)}<div><b>${esc(cfg.nick)}</b><small>${TI[ti][1]} · 出道 ${days} 天 · ${fol.toLocaleString('zh-CN')} 粉丝</small></div></div>
  <div class="ff-pbar ff-lvbar"><i style="width:${pct}%"></i></div>
  <p class="ff-note">${nx ? '距「' + nx[1] + '」还差 ' + wan(nx[0] - fol) + ' 粉丝' : '已经是顶流了'}</p>
  <div class="ff-stats"><div><b>${wan(fol)}</b><small><i>Fans</i>粉丝</small></div><div><b>${np}</b><small><i>Posts</i>我的动态</small></div><div><b>${S.hot}</b><small><i>Heat</i>热度</small></div><div><b>${hits}</b><small><i>Guess</i>猜中次数</small></div></div></div>
  <div class="ff-section-title">匿名粉丝 <span>${pool.length} 位</span></div>
  <div class="ff-card ff-pad">${rows || '<p class="ff-note">还没有选角色来当你的粉丝。</p>'}</div>
  <button class="ff-main" data-act="tolist">选择谁来当我的粉丝</button>
  <button class="ff-sub-btn" data-act="resetstar">清空我的动态、聊天和匿名线进度，重新开始</button>`;
}
function ovHtml0() {
  if (S.mode === 'star') return ovStar();
  const c = star(), x = X(), i = lvI(), nx = LV[i + 1], pct = nx ? Math.round((x.intim - LV[i][0]) / (nx[0] - LV[i][0]) * 100) : 100;
  const fm = S.mode === 'fan';
  const chips = `<button class="ff-sub-btn" data-act="tolist" style="margin:0 16px 10px;width:calc(100% - 32px)">${IC.swap}明星列表 · 管理订阅 / 组团</button>`;
  return `<div class="ff-section-title">当前明星</div>${chips}
  <div class="ff-card ff-fc"><div class="ff-fc-h">${av(fm ? 'star' : 'me', fm ? sname() : cfg.nick)}<div><b>${esc(fm ? (c ? sname() : '—') : cfg.nick)}</b><small>${LV[i][1]}粉 · 亲密度 ${x.intim}${nx ? ' / ' + nx[0] : ' · 满级'}</small></div></div>
  <div class="ff-pbar ff-lvbar"><i style="width:${pct}%"></i></div>
  <div class="ff-stats"><div><b>${Math.floor((Date.now() - x.since) / 864e5) + 1}</b><small><i>Days</i>在一起</small></div><div><b>${S.flips}</b><small><i>Flips</i>被翻牌</small></div><div><b>${S.stat.lives || 0}</b><small><i>Lives</i>看过的直播</small></div><div><b>${fm ? (S.stat.pics || 0) : S.hot}</b><small><i>${fm ? 'Photos' : 'Heat'}</i>${fm ? '收到的照片' : '热度'}</small></div></div></div>
  ${fm ? `` :
    `<div class="ff-card ff-pad"><div class="ff-act-row"><div><b>匿名线进度</b><small>TA 的马甲：${esc(x.hid || '还没出现')} · 已猜中 ${x.hits} 次 · 已完成 ${x.rounds} 轮</small></div></div><div class="ff-pbar ff-lvbar"><i style="width:${Math.min(100, Math.round(x.leak / cfg.leakAt * 100))}%"></i></div></div>
    <button class="ff-main" data-act="newround">${x.endDone ? '重开一轮匿名线' : '重置匿名线进度'}</button>`}
  ${c && c.isGroup ? `<p class="ff-note">成员：${esc(c.members.map(m => m.name).join('、'))}</p>` : ''}
  <button class="ff-sub-btn" data-act="reset">清空动态，重新开始</button>
  <button class="ff-sub-btn" data-act="unsub">${grp() ? '解散团体' : '取消订阅'}</button>`;
}
function fansHtml() {
  const rows = fans.map((f, i) => `<div class="ff-row"><div class="ff-row-av">${esc(f.n[0])}</div><div class="ff-row-info"><b>${esc(f.n)}</b><em>${esc(f.k)}${f.g ? ' · ' + f.g : ''}</em><small>${esc(f.s)}${f.rival ? ' · 死对头：' + esc(f.rival) : ''}${f.love ? ' · 好感 ' + f.love : ''}</small>${f.mem && f.mem.length ? `<small class="ff-fmem">记得：${f.mem.slice(-2).map(m => '「' + esc(m.t) + '」').join('')} <button class="ff-fm-x" data-act="fmclr" data-v="${i}">让 TA 忘掉</button></small>` : ''}</div><button class="ff-icon-btn" data-act="fang" data-v="${i}">性别</button><button class="ff-icon-btn" data-act="delfans" data-v="${i}">${IC.close}</button></div>`).join('');
  return `<div class="ff-section-title">粉丝圈 <span>${fans.length} 人 · 点评论区的粉丝可以回复，聊多了会更熟</span></div><div class="ff-card">${rows || '<p class="ff-d">还没有粉丝</p>'}</div><button class="ff-main" data-act="addfans">+ 添加粉丝</button>`;
}
function evsHtml() {
  const fmv = S.mode === 'fan', optOf = e => fmv ? e.o : (e.so && e.so.length ? e.so : SOT);
  const rows = evs.map((e, i) => `<div class="ff-row"><div class="ff-row-info"><b>${esc(e.n)}</b><small>${esc(e.t)}${optOf(e) ? '<br>选项：' + esc(optOf(e).join(' / ')) : ''}</small></div><button class="ff-tg-btn${e.on ? ' on' : ''}" data-act="tg" data-v="${i}">${e.on ? '开' : '关'}</button><button class="ff-icon-btn" data-act="delevs" data-v="${i}">${IC.close}</button></div>`).join('');
  return `<div class="ff-section-title">事件池 <span>${evs.filter(e => e.on).length} 个已开启</span></div><div class="ff-card">${rows}</div><button class="ff-main" data-act="addevs">+ 添加事件</button>`;
}
function cfgHtml() {
  const fm0 = S.mode === 'fan';
  const rows = Object.keys(LB).filter(k => fm0 || FAN_ONLY_LB.indexOf(k) < 0).map(k => {
    const [label, min, max] = LB[k];
    const inp = min === null ? `<input data-cfg="${k}" value="${esc(cfg[k])}" placeholder="${esc(DC[k])}">` : `<input type="number" data-cfg="${k}" min="${min}" max="${max}" value="${cfg[k]}">`;
    return `<div class="ff-row ff-set-row"><div class="ff-set-label">${label}</div>${inp}</div>`;
  }).join('');
  const tg = Object.keys(TG).filter(k => fm0 || FAN_ONLY_TG.indexOf(k) < 0).map(k => `<div class="ff-row ff-set-row"><div class="ff-set-label">${TG[k]}</div><button class="ff-tg-btn${cfg[k] ? ' on' : ''}" data-act="cfgtg" data-v="${k}">${cfg[k] ? '开' : '关'}</button></div>`).join('');
  const gs = [['', '跟随手机'], ['f', '女生'], ['m', '男生'], ['n', '不指定']], gk = myGk();
  const gcard = `<div class="ff-section-title">我的身份<span>我当明星时，粉丝按这个称呼我</span></div><div class="ff-card ff-pad"><div class="ff-chips" style="padding:0 0 8px">${gs.map(x => `<button data-act="mg" data-v="${x[0]}" class="${(cfg.myG || '') === x[0] ? 'on' : ''}">${x[1]}</button>`).join('')}</div><small style="color:var(--ff-sub);line-height:1.7;font-weight:300">现在按「${gk === 'f' ? '女生' : gk === 'm' ? '男生' : '不指定'}」处理${cfg.myG ? '' : '（取自手机里的「我的性别」）'}。女生粉丝不会叫你哥哥，男生也不会被叫姐姐；不指定就用中性叫法。想要具体叫法，在下面「粉丝怎么称呼我」里填。角色那边的性别、称呼照角色卡来，不受这里影响。</small></div>`;
  return gcard + `<div class="ff-section-title">预览 <span>${fm0 ? '直播 / 签售会' : '直播'}，不调用 AI</span></div><div class="ff-card ff-pad"><button class="ff-main" data-act="lvprev" style="width:100%;margin:0${fm0 ? ' 0 8px' : ''}">${fm0 ? '预览直播间的样子' : '预览我开直播的样子'}</button>${fm0 ? '<button class="ff-main" data-act="mprev" style="width:100%;margin:0">预览签售会的信封</button>' : ''}</div><div class="ff-section-title">功能开关</div><div class="ff-card">${tg}</div><div class="ff-section-title">参数设置</div><div class="ff-card">${rows}</div>`;
}
function thHtml0() {
  const pres = Object.keys(PRE).map(k => `<button class="ff-pre${TH.pre === k ? ' on' : ''}" data-act="pre" data-v="${k}" style="--a:${PRE[k].ac};--b:${PRE[k].bg}"><i></i>${PRE[k].n}</button>`).join('');
  const cols = TH_COL.map(c => `<div class="ff-row ff-set-row"><div class="ff-set-label">${c[1]}</div><input type="color" data-th="${c[0]}" value="${TH[c[0]] || (c[0] === 'cap' ? '#3a6bb5' : '#888888')}"></div>`).join('');
  const rg = (k, l, a, b) => `<div class="ff-row ff-set-row"><div class="ff-set-label">${l}（<span id="fanv_${k}">${TH[k]}</span>）</div><input type="range" data-th="${k}" min="${a}" max="${b}" value="${TH[k]}"></div>`;
  const sel = (k, l, o) => `<div class="ff-row ff-set-row"><div class="ff-set-label">${l}</div><select data-th="${k}" data-re="1">${o.map(x => `<option value="${x[0]}"${String(TH[k]) === x[0] ? ' selected' : ''}>${x[1]}</option>`).join('')}</select></div>`;
  const img = (k, l, has) => `<div class="ff-row ff-set-row"><div class="ff-set-label">${l}${has ? '（已设置）' : ''}</div><span class="ff-btns"><button class="ff-icon-btn" data-act="img" data-v="${k}">上传</button>${has ? `<button class="ff-icon-btn" data-act="imgx" data-v="${k}">清除</button>` : ''}</span></div>`;
  return `<div class="ff-section-title">主题预设</div><div class="ff-pres">${pres}</div>
  <div class="ff-section-title">配色</div><div class="ff-card">${cols}</div>
  <div class="ff-section-title">气泡与字体</div><div class="ff-card">${rg('rad', '气泡圆角', 0, 26)}${rg('fs', '字号', 12, 19)}${sel('av', '头像形状', [['50%', '圆形'], ['30%', '圆角'], ['8px', '方形']])}${sel('shadow', '气泡阴影', [['1', '开'], ['0', '关']])}</div>
  <div class="ff-section-title">背景与头像</div><div class="ff-card">${sel('cbg', '聊天背景', [['none', '纯色'], ['dots', '圆点'], ['grad', '渐变'], ['solid', '自定义色'], ['img', '图片']])}
  ${TH.cbg === 'solid' ? `<div class="ff-row ff-set-row"><div class="ff-set-label">背景色</div><input type="color" data-th="cbgC" value="${TH.cbgC}"></div>` : ''}
  ${TH.cbg === 'img' ? img('img', '聊天背景图', TH.img) : ''}${img('hero', '顶部信息条背景', TH.hero)}${S.mode === 'fan' ? img('avS', '明星头像（覆盖角色头像）', TH.avS) : ''}${img('avM', S.mode === 'fan' ? '我的头像' : '我的头像（我当明星时就用这张）', TH.avM)}</div>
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
  r.classList.toggle('hidden', !ref); r.innerHTML = ref ? `<span>回复：${esc(clip(ref.text, 26))}</span><button data-act="unrep">${IC.close}</button>` : '';
  $('fanTray').classList.add('hidden');
  /* ── 媒体预览区 ── */
  let mp = $('fanMediaPrev');
  if (!mp) {
    mp = document.createElement('div'); mp.id = 'fanMediaPrev'; mp.className = 'ff-media-prev';
    const tray = $('fanTray'); tray.parentNode.insertBefore(mp, tray);
  }
  let prevH = '';
  if (chatImgs.length) prevH += `<div class="ff-prev-imgs">${chatImgs.map((s, i) => `<div class="ff-prev-th"><img src="${esc(s)}" alt=""><button data-act="rmchatimg" data-v="${i}" aria-label="删除">${IC.close}</button></div>`).join('')}${chatImgs.length < 4 ? `<button class="ff-prev-add" data-act="chatimg" aria-label="再加一张">${IC.plus}</button>` : ''}</div>`;
  if (chatVoice) prevH += `<div class="ff-prev-voice">${IC.mdMic}<span>${chatVoice.dur || 0}"</span><button data-act="rmchatvoice" aria-label="删除">${IC.close}</button></div>`;
  mp.innerHTML = prevH; mp.classList.toggle('hidden', !prevH);
  /* ── 媒体按钮行 ── */
  let mb = $('fanMediaBtns');
  if (!mb) {
    mb = document.createElement('div'); mb.id = 'fanMediaBtns'; mb.className = 'ff-media-btns';
    const row = $('fanSend').parentElement; row.insertBefore(mb, $('fanIn'));
  }
  const rec = !!(mediaRec && mediaRec.state === 'recording');
  mb.innerHTML = `<button id="fanImgBtn" class="ff-mdb" data-act="chatimg" aria-label="发图片">${IC.mdImg}</button><button id="fanVoiceBtn" class="ff-mdb${rec ? ' recording' : (chatVoice ? ' on' : '')}" data-act="chatvox" aria-label="录音">${rec ? '<i class="ff-rec-dot"></i><b>' + recSecs + '"</b>' : IC.mdMic}</button>`;
}
function hubHtml() {
  const un = unreadAll(), fol = Number(S.fol || cfg.followers).toLocaleString('zh-CN');
  return `<div class="ff-hub"><div class="ff-hub-h"><i class="ff-script">Fanfare</i><small>今天想站在哪一边？</small></div>
    <button class="ff-hub-b" data-act="enter" data-v="fan"><span class="ff-hub-k">FAN</span><b>我当粉丝</b><small>TA 是明星：订阅、翻牌、看 TA 的动态和私信</small><em class="ff-hub-m">订阅 ${(S.subs || []).length} 位</em>${un ? `<i class="ff-ub">${un}</i>` : ''}</button>
    <button class="ff-hub-b star" data-act="enter" data-v="star"><span class="ff-hub-k">STAR</span><b>我当明星</b><small>我是明星：发动态给粉丝看，TA 在评论区匿名当粉丝</small><em class="ff-hub-m">热度 ${S.hot} · ${fol} 粉丝</em></button></div>`;
}
function render(bottom) {
  const b = $('fanBody'); if (!b) return;
  try {
    applyTheme();
    ['fanNav', 'fanStrip'].forEach(i => { const e = $(i); if (e) e.style.display = hub ? 'none' : ''; });
    if (hub) { $('fanTitle').textContent = 'Fanfare'; $('fanRef').style.visibility = 'hidden'; $('fanComp').classList.add('hidden'); b.innerHTML = hubHtml(); accent(b); b.scrollTop = 0; paintBadge(); return; }
    chkAch();
    $('fanNav').innerHTML = tabsNow().map(t => `<button data-tab="${t[0]}" aria-label="${t[2]}" class="${tab === t[0] ? 'on' : ''}">${TIC[t[0]]}<span>${t[1]}</span>${(t[0] === 'act' && actDot()) || (t[0] === 'list' && unreadAll()) ? '<i class="ff-nd"></i>' : ''}</button>`).join('');
    $('fanTitle').textContent = S.mode === 'fan' ? 'Fanfare · 粉丝' : 'Fanfare · 明星';
    $('fanRef').style.visibility = S.mode === 'fan' ? 'visible' : 'hidden';
    const top = b.scrollTop, near = b.scrollHeight - b.scrollTop - b.clientHeight < 140;
    const cs = allChars();
    if (S.subs == null) S.subs = []; if (!S.groups) S.groups = [];
    S.subs = S.subs.filter(i => S.groups.some(g => g.id === i) || cs.some(c => c.id === i));
    if (!S.subs.length && cs.length) S.subs = [S.charId && cs.some(c => c.id === S.charId) ? S.charId : cs[0].id];
    if (!S.charId || !S.subs.includes(S.charId)) { if (S.charId && !grp() && cs.some(c => c.id === S.charId)) S.subs.push(S.charId); else S.charId = S.subs[0] || ''; }
    if (!Array.isArray(S.sf)) S.sf = S.charId ? [S.charId] : [];
    S.sf = S.sf.filter(i => chObj(i)).slice(0, MAXSF);
    if (!S.v3 && S.charId) migrate();
    schSync();
    $('fanStrip').innerHTML = stripHtml();
    let html = '';
    try { html = ({ list: listHtml, chat: chatHtml, feed: feedHtml, act: actHtml, me: meHtml }[tab] || chatHtml)(); }
    catch (e2) { html = `<p class="ff-d" style="color:var(--ff-hot)">渲染出错：${esc(String(e2))}</p>`; }
    b.innerHTML = html; accent(b);
    if (tab === 'chat' && star() && appOpen()) X().seen = Date.now();
    if (tab === 'feed' && star() && appOpen()) X().seenF = Date.now();
    if (tab === 'chat' && (forceBottom || bottom && near)) b.scrollTop = b.scrollHeight; else b.scrollTop = top;
    forceBottom = false; updComp(); paintBadge(); if (pv) paintPost();
  } catch (e) { console.error('[Fanfare]', e); }
}
function migrate() {
  S.v3 = 1; if (!S.fol) S.fol = cfg.followers;
  S.posts.forEach(p => { if (!p.ch) p.ch = S.charId; });
  if (!S.chat.length) S.posts.forEach(p => {
    if (p.by === 'star') return;
    else { cp({ k: 'me', pid: p.id, text: p.text, ts: p.ts, m: 'star', ch: p.ch }); p.cmts.forEach((q, i) => cp({ k: 'fan', pid: p.id, cix: i, n: q.n, text: q.t, ta: q.ch ? 1 : 0, m: 'star', ts: q.ts, ch: p.ch })); }
  });
  save();
}

/* ── 交互 ── */
async function onAct(a, v, el) {
  if (await onAct2(a, v, el)) return;
  if (a === 'enter') { S.mode = v; hub = false; subTab = 'all'; repTo = ''; tab = v === 'fan' ? 'feed' : 'chat'; forceBottom = tab === 'chat'; save(); render(true); if (v === 'fan') { dueFlips(); scheduleDueFlips(); autoCatch(); } return; }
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
      if (picker.edit) {
        const og = S.groups.find(q => q.id === picker.edit);
        if (og) { og.members = picker.sel.slice(); og.name = (picker.name || '').trim() || og.name; toast('团体「' + og.name + '」已更新'); }
      } else { S.groups.push(g); S.subs.push(g.id); X(g.id).subAt = Date.now(); toast('团体「' + g.name + '」已组建'); }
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
  else if (a === 'askanonq') return askAnonQ();
  else if (a === 'ansanonq') return ansAnonQ(v);
  else if (a === 'endpick') { const q = String(v).split('|'); return q.length > 1 ? endPick(+q[1], q[0]) : endPick(+v); }
  else if (a === 'ev') return pickEv(+v);
  else if (a === 'newround') return (newRound(v || ''), save(), render());
  else if (a === 'sf') { if (!chObj(v)) return; S.sf = S.sf || []; const i = S.sf.indexOf(v); if (i >= 0) S.sf.splice(i, 1); else if (S.sf.length >= MAXSF) return toast('最多同时选 ' + MAXSF + ' 位'); else S.sf.push(v); }
  else if (a === 'resetstar') {
    if (!(await uiConfirm('清空你当明星时的全部动态、聊天和匿名线进度？粉丝库、参数、美化和已选的粉丝角色会保留。'))) return;
    S.posts = S.posts.filter(p => !(p.by === 'me' && !p.fan)); S.chat = S.chat.filter(q => q.m !== 'star'); S.rev = {}; repTo = '';
    (S.sf || []).forEach(id => { const q = X(id); q.hid = ''; q.leak = 0; q.hits = 0; q.rounds = 0; q.endDone = 0; q.endOpts = null; });
  }
  else if (a === 'rev') S.rev[v] = !S.rev[v];
  else if (a === 'delp') {
    if (!(await uiConfirm('删除这条动态？'))) return;
    S.posts = S.posts.filter(p => p.id !== v); S.pend = S.pend.filter(x => x.pid !== v); S.chat = S.chat.filter(x => x.pid !== v);
  }
  else if (a === 'addfans') {
    const t = await uiPrompt('昵称 | 类型 | 性格 | 死对头（可不填）| 性别（男 / 女，可不填）\n例：小鹿|老粉|爱发长文|晚风不睡觉|女', ''); if (!t) return;
    const q = String(t).split('|'), gg = (q[4] || '').trim(); fans.push({ n: (q[0] || '').trim() || '路人', k: (q[1] || '路人').trim(), s: (q[2] || '').trim(), rival: (q[3] || '').trim(), g: /女/.test(gg) ? '女' : /男/.test(gg) ? '男' : '' });
  }
  else if (a === 'delfans') fans.splice(+v, 1);
  else if (a === 'fang') { const f = fans[+v]; if (f) f.g = f.g === '男' ? '女' : f.g === '女' ? '' : '男'; }
  else if (a === 'mg') cfg.myG = v;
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
    S.flips = 0; S.rev = {}; delete S.sx[S.charId]; delete S.lastGen[S.charId]; delete S.arc[S.charId]; delete S.meet[S.charId]; delete S.dk[S.charId]; S.hist = (S.hist || []).filter(h => h.ch !== S.charId); S.album = (S.album || []).filter(a => a.ch !== S.charId); delete (S.sch || {})[S.charId]; repTo = '';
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
  if (t.dataset.sq !== undefined) { sq = t.value; const c = document.querySelector('#fanBody .ff-chat'); if (c) c.outerHTML = chatBox(); return; }
  if (t.dataset.nw) { if (nw) { nw[t.dataset.nw] = t.value; paintNew(); } return; }
  if (t.dataset.pk) { if (picker) picker.name = t.value; return; }
  if (t.dataset.idol) { (S.idol = S.idol || {})[t.dataset.idol] = t.value.slice(0, 600); save(); return; }
  if (t.dataset.biz) { X()[t.dataset.biz] = t.value.slice(0, 300); save(); return; }
  if (t.dataset.cfg) {
    const k = t.dataset.cfg;
    if (LB[k][1] === null) cfg[k] = t.value.trim() || DC[k]; else { const n = +t.value; cfg[k] = isFinite(n) ? clamp(n, LB[k][1], LB[k][2]) : DC[k]; }
    save(); if (k === 'starAlias') render();
  } else if (t.dataset.th) {
    const k = t.dataset.th; TH[k] = t.type === 'range' ? +t.value : t.value;
    if (k === 'shadow') TH[k] = +t.value;
    if (t.type === 'color' && k !== 'cap') TH.pre = 'custom';
    const sp = $('fanv_' + k); if (sp) sp.textContent = t.value;
    applyTheme(); save();
  }
}
function onChange(e) { if (e.target.dataset.th && e.target.dataset.re) { onInput(e); render(); } }

/* ═════════ v4：预览 / 存档 / 提醒 / 回顾 / 剧情 / 粉丝记忆 / 团体默契 / 见面会 ═════════ */
const pad2 = n => (n < 10 ? '0' : '') + n;
const dnum = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5); };
const appEl = () => $('fanfareApp');
const appOpen = () => { const a = appEl(); return !!a && !a.classList.contains('hidden'); };
const svg = p => '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
const ICON = {
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
  medal: svg('<circle cx="12" cy="9" r="5"/><path d="M9 13.5L7.5 21l4.5-2.5 4.5 2.5-1.5-7.5"/>'),
  eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
  mega: svg('<path d="M4 10v4l9 4V6z"/><path d="M13 9a3 3 0 0 1 0 6M17 7a6 6 0 0 1 0 10"/>'),
};
let sq = null;   // 聊天搜索词：null = 搜索栏关闭

/* ── 1. 美化页实时预览（颜色 / 圆角 / 字号 / 头像形状 / 背景 / 自定义 CSS 都会立刻反映到这里） ── */
function thPreview() {
  const fm = S.mode === 'fan', nm = sname(), tm = fmtTime(Date.now()), fn = (fans && fans[0] && fans[0].n) || '糖炒栗子';
  const bubs = fm
    ? `<div class="ff-m ff-l">${av('star', nm)}<div class="ff-mb"><div class="ff-nm">${esc(nm)}<span class="ff-star-badge">Star</span></div>
        <div class="ff-bub ff-bs">今天的舞台好开心，谢谢大家的应援</div><div class="ff-t">${tm}<button class="ff-hrt on">${IC.heartF}</button></div></div></div>
      <div class="ff-m ff-r"><div class="ff-mb"><div class="ff-bub ff-bm">今天也要加油！</div></div></div>`
    : `<div class="ff-m ff-r"><div class="ff-mb"><div class="ff-nm">${esc(cfg.nick)}<span class="ff-star-badge">Star</span></div>
        <div class="ff-bub ff-bm">今天的舞台好开心，谢谢大家的应援</div><div class="ff-t">${tm}</div></div></div>
      <div class="ff-m ff-l"><div class="ff-av">${esc(fn[0])}</div><div class="ff-mb"><div class="ff-nm">${esc(fn)}</div>
        <div class="ff-bub ff-bs">啊啊啊你终于发了！</div><div class="ff-t">${tm}</div></div></div>`;
  return `<div class="ff-pv"><div class="ff-pv-t">Preview</div>
    <div class="ff-chat ff-pv-c" style="${chatBg()}">
      ${bubs}
    </div></div>`;
}
function postPreview() {
  const fm = S.mode === 'fan', fn = (fans && fans[0] && fans[0].n) || '糖炒栗子';
  const demo = { id: 'pv', by: fm ? 'star' : 'me', kind: 'moment', text: 'Thank you for tonight.\n谢谢今晚的每一位。', loc: 'Rehearsal room', ts: Date.now() - 36e5, cmts: [{ n: fm ? '糖炒栗子' : fn, t: '啊啊啊你终于发了', ts: Date.now() - 18e5 }], liked: 1, ch: S.charId };
  return `<div class="ff-section-title">帖子样式<span>跟着配色 / 文案颜色走</span></div><div class="ff-card ff-pvpost">${postCard(demo, { pv: 1 })}</div>`;
}
function thHtml() { return thPreview() + postPreview() + thHtml0(); }

/* ── 2. 存档：清理旧动态 / 导出 / 导入 ── */
function prune() {
  const by = {}, drop = new Set();
  S.posts.forEach(p => { (by[p.ch] = by[p.ch] || []).push(p); });
  Object.keys(by).forEach(ch => {
    const a = by[ch].sort((x, y) => x.ts - y.ts), extra = a.length - cfg.keep;
    for (let i = 0; i < extra; i++) { if (!S.pend.some(q => q.pid === a[i].id)) drop.add(a[i].id); }
  });
  if (!drop.size) { cleanPics(); return 0; }
  S.posts = S.posts.filter(p => !drop.has(p.id));
  S.chat = S.chat.filter(x => !(x.pid && drop.has(x.pid)));
  drop.forEach(id => { delete S.rev[id]; });
  cleanPics();
  return drop.size;
}
const FFK = ['ffCfg', 'ffTh', 'ffImg', 'ffFans', 'ffEvs', 'ffS', 'ffPic'];
const sizeOf = k => { const v = st().getItem(k); return v ? v.length : 0; };
const fmtKB = n => (n < 10240 ? (n / 1024).toFixed(1) : Math.round(n / 1024)) + ' KB';
function dataHtml() {
  saveNow();
  const tot = FFK.reduce((a, k) => a + sizeOf(k), 0);
  return `<div class="ff-section-title">占用情况 <span>约 ${fmtKB(tot)}</span></div><div class="ff-card">
    <div class="ff-row"><div class="ff-row-info"><b>动态 / 聊天</b><small>${S.posts.length} 条动态 · ${S.chat.length} 条聊天 · 占 ${fmtKB(sizeOf('ffS'))}</small></div></div>
    <div class="ff-row"><div class="ff-row-info"><b>美化图片</b><small>占 ${fmtKB(sizeOf('ffImg'))}（单独存放，调颜色时不会重写）</small></div></div>
    <div class="ff-row"><div class="ff-row-info"><b>粉丝 / 事件 / 参数</b><small>占 ${fmtKB(sizeOf('ffFans') + sizeOf('ffEvs') + sizeOf('ffCfg') + sizeOf('ffTh'))}</small></div></div></div>
  <p class="ff-note">每位明星最多保留 ${cfg.keep} 条动态，更早的会自动清理（可在「参数」里改）。</p>
  <div class="ff-section-title">备份</div>
  <div class="ff-btnrow"><button class="ff-sub-btn" data-act="exp">导出 Fanfare 备份</button><button class="ff-sub-btn" data-act="imp">导入备份</button></div>
  <button class="ff-sub-btn" data-act="prune" style="margin:0 16px;width:calc(100% - 32px)">立即清理旧动态</button>
  <p class="ff-note">这里只备份 Fanfare 本身；整机备份（设置里的备份）也会把 Fanfare 一起带上。导入会替换现在的 Fanfare 数据。</p>`;
}
function exportData() {
  saveNow();
  const o = { app: 'fanfare-backup', ver: 1, ts: Date.now(), keys: {} };
  FFK.forEach(k => { const v = st().getItem(k); if (v != null) o.keys[k] = v; });
  const d = new Date(o.ts), name = 'Fanfare备份-' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes()) + '.json';
  const u = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000); toast('备份已导出');
}
function importData() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = () => {
    const f = i.files && i.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = async () => {
      let b = null; try { b = JSON.parse(r.result); } catch (e) {}
      if (!b || b.app !== 'fanfare-backup' || !b.keys) return toast('这不是 Fanfare 导出的备份文件');
      if (!(await uiConfirm('用这份备份替换现在 Fanfare 里的所有数据？'))) return;
      noSave = true;
      FFK.forEach(k => { if (b.keys[k] != null) st().setItem(k, b.keys[k]); else st().removeItem(k); });
      try { st().flush && st().flush(); } catch (e) {}
      toast('导入完成，正在重新载入…'); setTimeout(() => location.reload(), 800);
    };
    r.readAsText(f);
  };
  i.click();
}

/* ── 3. 被找上门：桌面角标 / 系统通知 / 手机内横幅 ── */
async function osNotify(title, body, tag) {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || st().getItem('notifyOn') !== '1') return;
    const o = { body, tag, renotify: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' };
    const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
    if (reg && reg.showNotification) { await reg.showNotification(title, o); return; }
    new Notification(title, o);
  } catch (e) {}
}
function banner(title, text, ch, tb) {
  if (appOpen()) return;
  const host = ($('callScreen') && $('callScreen').parentElement) || document.body;
  const old = $('fanBanner'); if (old) old.remove();
  const b = document.createElement('div'); b.id = 'fanBanner'; b.className = 'ff-ban';
  b.innerHTML = `<div class="ff-ban-ic" style="background:${esc(TH.ac)}">${ICON.mega}</div><div class="ff-ban-t"><b>${esc(title)}</b><span>${esc(clip(text, 40))}</span></div>`;
  b.onclick = () => { b.remove(); if (ch && chObj(ch)) { S.charId = ch; S.mode = 'fan'; goDirect = true; tab = tb || 'chat'; forceBottom = tab === 'chat'; save(); } try { openApp('fanfare'); } catch (e) {} };
  host.appendChild(b); setTimeout(() => { if (b.parentNode) b.remove(); }, 5000);
}
function ping(t, ch, tb) {
  try {
    const id = ch || S.charId, co = chObj(id), nm = co ? (co.isGroup || id !== S.charId ? co.name : sname()) : sname();
    if (document.visibilityState === 'hidden') osNotify(nm, clip(t, 60), 'ff-' + id);
    else banner(nm, t, id, tb);
  } catch (e) {}
  paintBadge();
}
function unreadAll() {
  let n = 0;
  (S.subs || []).forEach(id => { n += unreadOf(id); });
  return n;
}
function todoN() {
  let n = 0;
  (S.subs || []).forEach(id => {
    const a = S.arc[id], m = S.meet[id];
    if (a && !a.done && a.avail <= Date.now()) n++;
    if (m && m.ph === 'won') n++;
  });
  return n;
}
const actDot = () => !!(S.ev && !S.evDone) || todoN() > 0;
function paintBadge() {
  try {
    const n = unreadAll() + todoN();
    document.querySelectorAll('[data-app="fanfare"]').forEach(el => {
      const host = el.querySelector('.icon-bg') || el; let b = host.querySelector('.ff-appb');
      if (!n) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement('i'); b.className = 'ff-appb'; if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; host.style.overflow = 'visible'; host.appendChild(b); }
      const t = n > 99 ? '99+' : String(n); if (b.textContent !== t) b.textContent = t;
    });
  } catch (e) {}
}

/* ── 4. 长期留存：每周回顾 / 成就 / 生日与纪念日 ── */
const mondayKey = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toDateString(); };
const WK0 = () => ({ k: '', flips: 0, guessN: 0, guessOk: 0, ck: 0, ev: 0, posts: 0, cmts: 0 });
function wk() {
  const k = mondayKey();
  if (!S.wk || S.wk.k !== k) { if (S.wk && S.wk.k) { S.wkLast = S.wk; S.wkNew = 1; } S.wk = Object.assign(WK0(), { k }); }
  return S.wk;
}
function wkLine(w, st) {
  const p = [];
  if (!st && w.flips) p.push('TA 翻了你 ' + w.flips + ' 次牌');
  if (w.guessN) p.push('猜了 ' + w.guessN + ' 次，猜中 ' + w.guessOk + ' 次');
  if (w.cmts) p.push('评论了 ' + w.cmts + ' 次');
  if (w.posts) p.push('发了 ' + w.posts + ' 条动态');
  if (w.ev) p.push('处理了 ' + w.ev + ' 个事件');
  return p.join('，') || '这周还很安静';
}
const sm = k => Object.keys(S.sx).reduce((a, i) => a + (S.sx[i][k] || 0), 0);
const mxx = k => Object.keys(S.sx).reduce((a, i) => Math.max(a, S.sx[i][k] || 0), 0);
const ACH = [
  ['fl1', '被看见了', '第一次被翻牌', () => S.flips >= 1],
  ['fl10', '常客', '累计被翻牌 10 次', () => S.flips >= 10],
  ['fl30', '翻牌收割机', '累计被翻牌 30 次', () => S.flips >= 30],
  ['lv3', '铁粉认证', '任一明星亲密度达到「铁粉」', () => mxx('intim') >= 120],
  ['lv6', '命定', '任一明星亲密度达到「命定」', () => mxx('intim') >= 560],
  ['h1', '火眼金睛', '匿名线猜中 TA 一次', () => sm('hits') >= 1],
  ['h5', '一眼认出', '匿名线累计猜中 5 次', () => sm('hits') >= 5],
  ['cf', '马甲脱落', '完成一次匿名线坦白', () => sm('rounds') >= 1],
  ['lv1', '进过直播间', '进了一次 TA 的直播间', () => (S.stat.lives || 0) >= 1],
  ['es1', '读完小作文', 'TA 发了一篇小作文', () => (S.stat.essay || 0) >= 1],
  ['ar', '追剧人', '通关一段连续剧情', () => (S.stat.arcs || 0) >= 1],
  ['mt', '见到了', '参加一次签售会 / 见面会', () => (S.stat.meets || 0) >= 1],
  ['fm', '被记住的人', '有粉丝记住了你说过的话', () => fans.some(f => f.mem && f.mem.length)],
  ['sb3', '多线并行', '同时订阅 3 位明星 / 团体', () => (S.subs || []).length >= 3],
  ['bd', '陪你过生日', '在明星生日当天打开 app', () => !!S.stat.bday],
  ['an', '一周年', '陪伴同一位明星满 365 天', () => Object.keys(S.ms || {}).some(k => /:365$/.test(k))],
  ['sp1', '第一条动态', '发出第一条动态', () => S.posts.some(p => p.by === 'me' && !p.fan)],
  ['sp10', '勤快的明星', '累计发了 10 条动态', () => S.posts.filter(p => p.by === 'me' && !p.fan).length >= 10],
  ['ht1', '热度爆表', '热度达到 100', () => S.hot >= 100],
];
const ACH_STAR_ONLY = ['sp1', 'sp10', 'ht1'], ACH_STAR = ['h1', 'h5', 'cf', 'ar', 'fm'].concat(ACH_STAR_ONLY);
const achList = () => ACH.filter(a => S.mode === 'star' ? ACH_STAR.indexOf(a[0]) >= 0 : ACH_STAR_ONLY.indexOf(a[0]) < 0);
function chkAch() {
  const first = !S.achInit; S.achInit = 1;
  const firstS = !S.achInitS; S.achInitS = 1;
  ACH.forEach(a => {
    if (S.ach[a[0]]) return; let ok = false; try { ok = a[3](); } catch (e) {}
    if (!ok) return;
    S.ach[a[0]] = Date.now();
    const so = ACH_STAR_ONLY.indexOf(a[0]) >= 0;
    if (first || (so && firstS)) return;   // 老存档第一次检查：只补记，不弹提示、不发奖励
    if (!so) S.coins += 10;
    toast('成就解锁 · ' + a[1]);
    if (S.charId) sys('成就解锁：「' + a[1] + '」' + (so ? '' : '，应援值 +10'), so ? 'star' : 'fan');
  });
}
function achHtml() {
  const w = wk(), L = S.wkLast, st = S.mode === 'star', AL = achList(), got = AL.filter(a => S.ach[a[0]]).length;
  const rc = (t, o) => `<div class="ff-card ff-pad ff-rv"><div class="ff-rv-t">${t}</div><div class="ff-rv-s">${esc(wkLine(o, st))}</div></div>`;
  let h = `<div class="ff-section-title">每周回顾</div>${rc('本周（进行中）', w)}${L ? rc('上周', L) : ''}`;
  h += `<div class="ff-section-title">成就徽章 <span>${got} / ${AL.length}</span></div><div class="ff-ach">${AL.map(a => {
    const ok = S.ach[a[0]];
    return `<div class="ff-ach-i${ok ? ' on' : ''}"><i>${ICON.medal}</i><b>${a[1]}</b><small>${ok ? new Date(ok).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }) + ' 解锁' : a[2]}</small></div>`;
  }).join('')}</div>`;
  if (!st && S.keeps.length) h += `<div class="ff-section-title">纪念签 <span>${S.keeps.length} 张</span></div><div class="ff-card">${S.keeps.slice(0, 20).map(k => `<div class="ff-row"><div class="ff-row-info"><b>${esc(k.who)} · ${esc(k.kind)}</b><small>${esc(k.sign)}<br>${fmtDT(k.ts)}</small></div></div>`).join('')}</div>`;
  return h;
}
/* 每天第一次打开时跑一遍：周回顾 / 生日 / 纪念日 / 见面会开奖与官宣 / 清理旧动态 */
function dailyExtras() {
  wk();
  if (S.wkNew) {
    S.wkNew = 0; const w = S.wkLast;
    if (w && S.charId && ['flips', 'guessN', 'cmts', 'posts', 'ck', 'ev'].some(k => w[k])) sys('上周回顾：' + wkLine(w) + '。详情在「我的 → 成就」', 'fan');
  }
  const now = new Date(), md = pad2(now.getMonth() + 1) + '-' + pad2(now.getDate()), yr = now.getFullYear(), dn_ = dnum();
  (S.subs || []).forEach(id => {
    const co = chObj(id); if (!co) return;
    const x = X(id), nm = co.name;
    if (x.bday === md && x.bdY !== yr) {
      x.bdY = yr; S.coins += 30; S.stat.bday = 1;
      cp({ k: 'sys', text: '今天是 ' + nm + ' 的生日，应援值 +30', m: 'fan', ch: id });
      if (id === S.charId) { const be = evs.find(e => e.n === '生日应援'); if (be) { S.ev = be; S.evDone = 0; S.evRes = null; } }
      link('今天是我的生日，粉丝 ' + cfg.nick + ' 来给我应援了', 2, id);
    }
    const days = Math.floor((Date.now() - x.since) / 864e5); let top = 0;
    [7, 30, 100, 200, 365, 500, 730].forEach(n => { const k = id + ':' + n; if (days >= n && !S.ms[k]) { S.ms[k] = 1; top = n; } });
    if (top) {
      const c = top >= 365 ? 60 : top >= 100 ? 30 : 12; S.coins += c;
      cp({ k: 'sys', text: '和 ' + nm + ' 在一起的第 ' + top + ' 天' + (top === 365 ? '（一周年）' : '') + '，应援值 +' + c, m: 'fan', ch: id });
      link('粉丝 ' + cfg.nick + ' 已经陪了我 ' + top + ' 天', 2, id);
    }
    /* 签售会 / 见面会：开奖 → 过期 → 新官宣 */
    let m = S.meet[id];
    if (m && m.ph === 'apply' && m.dn < dn_) {
      if (!m.ent) { m.ph = 'expired'; m.dn = dn_; cp({ k: 'sys', text: nm + ' 的' + m.kind + '你没有报名，错过啦', m: 'fan', ch: id }); }
      else if (Math.random() * 100 < meetRate(id, m)) { m.ph = 'won'; m.no = rnd(12, 66); m.dn = dn_; cp({ k: 'sys', text: nm + ' 的' + m.kind + '中签了！入场序号 No.' + m.no, m: 'fan', ch: id }); }
      else { m.ph = 'lost'; m.dn = dn_; S.pity[id] = (S.pity[id] || 0) + 1; cp({ k: 'sys', text: nm + ' 的' + m.kind + '落选了，保底 +1，下次更容易中', m: 'fan', ch: id }); }
    } else if (m && m.ph === 'won' && dn_ - m.dn >= 2) { m.ph = 'expired'; cp({ k: 'sys', text: nm + ' 的' + m.kind + '你没来得及入场', m: 'fan', ch: id }); }
    m = S.meet[id];
    if ((!m || ['done', 'lost', 'expired'].includes(m.ph)) && (!m || dn_ - m.dn >= 1) && subLeft(id) > 0 && Math.random() * 100 < cfg.meetRate) {
      S.meet[id] = { id: uid(), kind: pick(['签售会', '见面会']), ph: 'apply', ent: 0, dn: dn_, no: 0 };
      cp({ k: 'sys', text: nm + ' 官宣了' + S.meet[id].kind + '，今天内可以在「活动」里报名抽选', m: 'fan', ch: id });
    }
  });
  prune();
}
function ovExtra() {
  const c = star(), x = X(), nm = id => (gc(id) || {}).name || '?';
  let h = '';
  if (c && c.isGroup) {
    const ks = Object.keys(x.pairs || {}).sort((a, b) => x.pairs[b].v - x.pairs[a].v);
    h += `<div class="ff-section-title">成员默契</div><div class="ff-card">` + (ks.length ? ks.map(k => {
      const [a, b] = k.split('|'), p = x.pairs[k];
      return `<div class="ff-row"><div class="ff-row-info"><b>${esc(nm(a))} × ${esc(nm(b))}</b><em>${plv(p.v)}</em><small>默契值 ${p.v}${p.notes && p.notes.length ? ' · 小默契：' + esc(p.notes.slice(-2).join('；')) : ''}</small></div></div>`;
    }).join('') : '<p class="ff-d">成员们多聊几次，默契就会慢慢长出来</p>') + `</div><button class="ff-sub-btn" data-act="gedit">编辑团体（成员 / 团名）</button>`;
  }
  const days = Math.max(0, Math.floor((Date.now() - x.since) / 864e5));
  h += `<div class="ff-section-title">纪念日</div><div class="ff-card ff-pad"><div class="ff-act-row"><div><b>已陪伴 ${days} 天</b><small>生日：${x.bday ? esc(x.bday) : '未设置'}（生日当天会有应援事件）</small></div><button class="ff-main ff-sm" data-act="setbday">${x.bday ? '修改' : '设置'}</button></div></div>`;
  return h;
}
function ovHtml() {
  if (S.mode === 'star') return ovHtml0();
  const h = ovHtml0(), k = '<button class="ff-sub-btn" data-act="reset">';
  return h.indexOf(k) >= 0 ? h.replace(k, ovExtra() + k) : h + ovExtra();
}

/* ── 5a. 粉丝记住你说过的话 ── */
function remember(f, text) {
  if (!f) return;
  f.mem = f.mem || [];
  f.mem.push({ t: clip(String(text).replace(/^@\S+\s*/, ''), 36), ts: Date.now() });
  f.mem = f.mem.slice(-4);
}
function rememberAny(text) {
  const pool = fans.filter(f => (f.love || 0) >= 1), ps = pool.length ? pool : fans;
  if (ps.length && Math.random() < 0.3) remember(pick(ps), text);
}
const memRule = s => (fans.some(f => f.mem && f.mem.length) && s.indexOf('粉丝库') >= 0)
  ? '\n带「记得…说过」的粉丝，评论里可以自然提起自己记得的话（比如隔几天后接一句“你上次说过……”），不要每条都提，不要生硬照搬原话。' : '';

/* ── 5b. 团体成员默契 ── */
const PL = [[0, '生疏'], [6, '熟络'], [15, '默契'], [30, '灵魂搭档']];
const plv = v => { let r = PL[0][1]; PL.forEach(x => { if (v >= x[0]) r = x[1]; }); return r; };
const pairKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
const findMem = (c, w) => { w = String(w || '').trim(); if (!w) return ''; const m = c.members.find(x => x.name === w) || c.members.find(x => x.name.includes(w) || w.includes(x.name)); return m ? m.id : ''; };
function tacitReq(c) {
  if (!c || !c.isGroup) return '';
  const pr = X().pairs || {}, nm = id => (gc(id) || {}).name || '?';
  const ls = Object.keys(pr).map(k => { const [a, b] = k.split('|'), p = pr[k]; return nm(a) + '×' + nm(b) + '：' + plv(p.v) + (p.notes && p.notes.length ? '（小默契：' + p.notes.slice(-2).join('；') + '）' : ''); });
  return '\n成员之间的默契程度：' + (ls.join('；') || '还不太熟') + '。默契越高，互动越自然、越有只有他们懂的小梗；已有的小默契偶尔再出现就好，别每次都用。\n可选：在 JSON 里多加 tacit 字段（最多一个）：{"a":"成员名","b":"成员名","note":"这次他们之间新出现的小默契或小梗，一句话"}。';
}
function tacitSave(c, j, ps) {
  if (!c || !c.isGroup) return;
  const x = X(), pr = x.pairs || (x.pairs = {});
  const add = (a, b, n, note) => {
    if (!a || !b || a === b) return;
    const k = pairKey(a, b), p = pr[k] || (pr[k] = { v: 0, notes: [] });
    p.v += n; if (note) { p.notes.push(clip(note, 40)); p.notes = p.notes.slice(-4); }
  };
  let got = 0;
  for (let i = 1; i < ps.length; i++) { if (got < 3 && ps[i].mem && ps[i - 1].mem && ps[i].mem !== ps[i - 1].mem) { add(ps[i].mem, ps[i - 1].mem, 1); got++; } }
  const t = j && j.tacit; if (t && t.note) add(findMem(c, t.a), findMem(c, t.b), 2, t.note);
}

/* ── 5c. 连续剧情：事件结算后可能留下“下文”，上一次的选择会带进下一幕 ── */
const arcReq = () => { const c = S.arc[S.charId]; return (c && !c.done) ? '' : '\n（可选）如果这件事还会有后续发展，请在 JSON 里多加字段 next：{"t":"后续一句话（留个悬念）","o":["选项1","选项2","选项3"]}，三个选项每个不超过14字、态度各不同；没有后续就不要写 next。'; };
function arcStart(e, o, j) {
  const ch = S.charId; if (!j || !j.next || !j.next.t) return;
  const cur = S.arc[ch]; if (cur && !cur.done) return;
  if (Math.random() > 0.65) return;
  const op = (Array.isArray(j.next.o) ? j.next.o : []).map(q => fill(String(q))).filter(Boolean).slice(0, 3);
  while (op.length < 3) op.push((S.mode === 'fan' ? GENT : SOT)[op.length]);
  S.arc[ch] = { n: e.n, step: 1, t: fill(String(j.next.t)), o: op, avail: Date.now() + rnd(1, 4) * 36e5, hist: [{ pick: o.t, camp: fill(j.camp || '') }], done: 0, mode: S.mode };
  sys('【' + e.n + '】的后续还有下文…', S.mode);
}
function arcOpt(a, i) { const t = a.o[i], f = (a.mode === 'fan' ? EF : SF)[i]; return t ? Object.assign({ t }, f) : null; }
function arcHtml() {
  const a = S.arc[S.charId]; if (!a || a.mode !== S.mode) return '';
  const fm = S.mode === 'fan';
  const hist = a.hist.length ? `<small>前情：${a.hist.map(x => esc(x.pick)).join(' → ')}</small>` : '';
  if (a.done) return `<div class="ff-section-title">连续剧情</div><div class="ff-card ff-evc"><div class="ff-evc-n"><span class="ff-ev-dot"></span>${esc(a.n)} · 已完结</div><small>${esc(a.end || '')}</small>${hist}</div>`;
  const wait = a.avail - Date.now();
  if (wait > 0) return `<div class="ff-section-title">连续剧情</div><div class="ff-card ff-evc"><div class="ff-evc-n"><span class="ff-ev-dot"></span>${esc(a.n)}</div>${hist}<div class="ff-evc-d">后续还在发酵，约 ${Math.max(1, Math.ceil(wait / 36e5))} 小时后更新</div></div>`;
  const opts = [0, 1, 2].map(i => {
    const o = arcOpt(a, i); if (!o) return '';
    const eff = fm ? (o.i ? '+' + o.i + ' 亲密 ' : '') + (o.c ? (o.c > 0 ? '+' : '') + o.c + ' 应援' : '') : '';
    return `<button class="ff-opt" data-act="arc" data-v="${i}" ${busy ? 'disabled' : ''}><b>${esc(o.t)}</b><em>${eff}</em></button>`;
  }).join('');
  return `<div class="ff-section-title">连续剧情 <span>第 ${a.step + 1} 幕</span></div><div class="ff-card ff-evc"><div class="ff-evc-n"><span class="ff-ev-dot"></span>${esc(a.n)}</div><small>${esc(a.t)}</small>${hist}<div class="ff-evc-q">${fm ? '你打算怎么做？' : '你要怎么应对？'}</div>${opts}</div>`;
}
async function pickArc(i) {
  const ch = S.charId, a = S.arc[ch];
  if (!a || a.done || a.avail > Date.now() || a.mode !== S.mode) return;
  const o = arcOpt(a, i); if (!o) return;
  const c = star(); if (!c) return toast('先选一位角色');
  if (S.mode === 'fan') { if (o.c < 0 && S.coins < -o.c) return toast('应援值不够'); gain(o.i, o.c, '剧情'); }
  else { S.hot = clamp(S.hot + o.h, 0, 100); S.fol = Math.max(0, Math.round(S.fol * (1 + o.f / 100))); gain(2, 2, '剧情'); }
  const last = a.step + 1 >= 3, act = a.step + 1;
  sys('【' + a.n + '·第' + (act) + '幕】' + (S.mode === 'fan' ? '你选择了：' : '你的应对：') + o.t);
  save(); render();
  await work(async () => {
    const fm = S.mode === 'fan', hist = a.hist.map(x => '「' + x.pick + '」' + (x.camp ? ' → ' + x.camp : '')).join('；');
    const head = `你在模拟类似 Bubble 的明星粉丝平台。${fm ? '明星是「' + c.name + '」。\n' + card(c) : '用户（昵称「' + cfg.nick + '」）是明星。'}\n这是一段连续剧情《${a.n}》，现在是第 ${act} 幕。\n前情（之前每一幕的选择与结果）：${hist || '（刚开始）'}\n本幕的局面：${a.t}\n${fm ? '粉丝{nick}' : '明星'}这次的选择：${o.t}（${o.tone}）\n粉丝库：\n${fanList()}\n`;
    const tail = last ? 'end=这段剧情的收尾（2~3 句，要点出前面每次选择各自带来的影响）' : 'next=下一幕：t 是局面（一句话，必须承接这次选择的后果，别重复前面），o 是三个新选项（每个不超过14字，态度各不同）';
    const body = fm
      ? `写：star=明星看到后发给{nick}的一条短消息（真实自然，一两句${c.isGroup ? '；团体时写成带 who（成员名）和 text 的对象' : ''}）；comments=${cfg.cmts} 条粉丝评论；camp=一句话概括这一幕后的走向；${tail}。只输出 JSON：{"star":"...","comments":[{"fan":"昵称","text":"...","re":序号可省略}],"camp":"...",${last ? '"end":"..."' : '"next":{"t":"...","o":["...","...","..."]}'}}`
      : `写 ${cfg.cmts} 条粉丝对这次应对的反应（会分阵营、可互怼）；camp=一句话概括粉丝圈走向；${tail}。只输出 JSON：{"comments":[{"fan":"昵称","text":"...","re":序号可省略}],"camp":"...",${last ? '"end":"..."' : '"next":{"t":"...","o":["...","...","..."]}'}}`;
    const j = await ask(head + body, '最近：\n' + recent());
    if (fm) {
      const sm_ = normMsg(j.star || '');
      if (sm_.text) {
        const p = { id: uid(), ts: Date.now(), by: 'star', text: fill(sm_.text), mem: c.isGroup ? resolveWho(c, sm_.who) : '', cmts: [], ch }; addCmts(p, j.comments);
        S.posts.push(p); ping(p.text, ch, 'feed');
      }
    } else {
      const p = { id: uid(), ts: Date.now(), by: 'me', text: '【' + a.n + '】' + o.t, cmts: [], ch }; addCmts(p, j.comments);
      S.posts.push(p); cp({ k: 'me', pid: p.id, text: p.text, m: 'star' });
      p.cmts.forEach((q, k) => cp({ k: 'fan', pid: p.id, cix: k, n: q.n, text: q.t, ta: 0, m: 'star', ts: Date.now() + k * 400 }));
    }
    const camp = fill(j.camp || ''); a.hist.push({ pick: o.t, camp }); a.step++;
    const nx = j.next && j.next.t && Array.isArray(j.next.o) && j.next.o.length >= 2 ? j.next : null;
    if (last || !nx) {
      a.done = 1; a.end = fill(String(j.end || camp || '故事告一段落了'));
      S.stat.arcs = (S.stat.arcs || 0) + 1; gain(10, 25, '剧情通关');
      sys('【' + a.n + '】完结：' + a.end);
      S.evLog.unshift({ ts: Date.now(), n: a.n + '（连续剧情）', pick: a.hist.map(x => x.pick).join(' → '), camp: a.end }); S.evLog = S.evLog.slice(0, 5);
    hist('event', a.n + '（连续剧情）：' + a.hist.map(x => x.pick).join(' → ') + (a.end ? ' → ' + a.end : ''));
    } else {
      a.t = fill(String(nx.t)); a.o = nx.o.map(q => fill(String(q))).slice(0, 3); while (a.o.length < 3) a.o.push((fm ? GENT : SOT)[a.o.length]);
      a.avail = Date.now() + rnd(1, 4) * 36e5;
      if (camp) sys('粉丝圈动向：' + camp);
    }
    if (fm) link('粉丝平台 Fanfare 上的连续剧情《' + a.n + '》进展到第 ' + act + ' 幕，' + cfg.nick + '的态度是：' + o.t, 2);
  });
}

/* ── 5d. 签售会 / 见面会：报名抽选 → 开奖 → 排队 → 面对面 ── */
const meetRate = (id, m, n) => clamp(12 + (n || m.ent || 1) * 24 + (S.pity[id] || 0) * 10 + lvAt(id) * 3, 0, 92);
function meetHtml() {
  if (S.mode !== 'fan') return '';
  const id = S.charId, m = S.meet[id]; if (!m) return '';
  let b = '';
  if (m.ph === 'apply') b = `<small>今天内可以报名，明天开奖。中签率约 ${meetRate(id, m, 1)}%，没中会累积保底，下次更容易。</small><button class="ff-main ff-sm" data-act="mapply" ${m.ent >= 1 ? 'disabled' : ''}>${m.ent >= 1 ? '已报名，等开奖' : '报名抽选'}</button>`;
  else if (m.ph === 'won') b = `<small>中签了！入场序号 No.${m.no}，两天内有效。</small><button class="ff-main ff-sm" data-act="menter" ${busy ? 'disabled' : ''}>入场排队</button>`;
  else if (m.ph === 'lost') b = `<small>这次没中，保底加成已累积 ${S.pity[id] || 0} 层，下次更容易。</small>`;
  else if (m.ph === 'done') b = `<small>已参加${m.sign ? '，纪念签：「' + esc(m.sign) + '」' : ''}</small>`;
  else b = '<small>这次错过了，下次早点报名。</small>';
  return `<div class="ff-section-title">${esc(m.kind)}</div><div class="ff-card ff-pad ff-meet">${b}</div>`;
}
async function runMeet() {
  const ch = S.charId, m = S.meet[ch], co = star();
  if (!m || m.ph !== 'won' || busy || !co) return;
  const a = appEl(), g = document.createElement('div'); g.className = 'ff-game';
  g.innerHTML = '<div class="ff-g-t">' + esc(m.kind) + ' · 排队中</div><div class="ff-g-n" id="fanGn">' + m.no + '</div><div class="ff-g-s" id="fanGs">前面还有 ' + m.no + ' 人</div>';
  a.appendChild(g);
  const gn = $('fanGn'), gs = $('fanGs'); let n = m.no;
  await new Promise(res => { const iv = setInterval(() => { n -= rnd(2, 5); if (n <= 0) { clearInterval(iv); res(); return; } gn.textContent = n; gs.textContent = '前面还有 ' + n + ' 人'; }, 350); });
  gn.textContent = '到你了'; gs.textContent = '只有一小会儿，想好说什么';
  await new Promise(r => setTimeout(r, 700)); g.remove();
  await meetFlow({ ch, m, co });
}
/* ── 签售会信封：拆信 → 写信 → 封口 → 收到回信（英式信纸 + 花体） ── */
const PV_MEET = '你来啦。听说你排了很久的队，谢谢你愿意等我。\n今天能亲眼见到你，我真的很开心，路上小心，回家记得喝点热的。';
function envOpen(o) {
  const a = appEl(), el = document.createElement('div'); el.id = 'fanEnv'; el.className = 'ff-env';
  const nk = String(o.nick || '').trim(), ini = /^[A-Za-z]/.test(nk) ? nk.charAt(0).toUpperCase() : 'F';
  const kindEn = o.kind === '签售会' ? 'Signing Event' : 'Fan Meeting';
  const xi = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  el.innerHTML = `<button class="ff-env-x" data-env="x" aria-label="Close">${xi}</button>
  <div class="ff-env-s a"><div class="ff-env-kind">${kindEn}</div>
    <div class="ff-env-cap"><span class="c1 ff-script">Your turn</span><span class="c2 ff-script">Sealed with care</span></div>
    <div class="ff-env-ep" data-env="open"><div class="ff-env-bk"></div><div class="ff-env-ltr"></div><div class="ff-env-fr"></div><div class="ff-env-fl"></div><div class="ff-env-sl"><i class="ff-script">${esc(ini)}</i></div></div>
    <div class="ff-env-sub"><span class="c1">点一下信封，拆开它</span><span class="c2">正在把信递给 TA……</span></div></div>
  <div class="ff-env-s b"><div class="ff-env-pp">
    <div class="ff-env-dr"><i class="ff-script">Dear</i><b>${esc(o.who)}</b><i class="ff-script">,</i></div>
    <textarea class="ff-env-ta" id="fanEnvTa" maxlength="200" placeholder="只有几十秒，想对 TA 说什么？"></textarea>
    <div class="ff-env-ft"><div class="ff-env-yt"><i class="ff-script">Yours,</i><i class="ff-script ff-env-nk">${esc(nk || 'a fan')}</i></div><button class="ff-env-send" data-env="send">Seal &amp; send</button></div>
    <button class="ff-env-skip" data-env="skip">什么都不说，直接递过去</button></div></div>
  <div class="ff-env-s c" id="fanEnvC"></div>`;
  a.appendChild(el);
  const ta = el.querySelector('#fanEnvTa'); let rs = null, op = null, kp = null;
  const st = s => { el.dataset.st = s; };
  st('closed');
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-env]'); if (!b) return; const k = b.dataset.env, cur = el.dataset.st;
    if (k === 'open' && cur === 'closed' && op) { const f = op; op = null; f(); }
    else if (k === 'send' && cur === 'write') { const t = ta.value.trim(); if (!t) { ta.focus(); return; } const f = rs; rs = null; if (f) f({ t }); }
    else if (k === 'skip' && cur === 'write') { const f = rs; rs = null; if (f) f({ t: '' }); }
    else if (k === 'x' && cur !== 'sending') { if (cur === 'reply') { if (kp) kp(); } else { const f = rs; rs = null; if (f) f(null); } }
    else if (k === 'keep' && cur === 'reply') { if (kp) kp(); }
  });
  return {
    write(init, first) {
      return new Promise(async res => {
        rs = res; ta.value = init || '';
        if (first) {
          st('closed'); await new Promise(r => { op = r; });
          el.classList.add('opened'); await sleep(1400);
          if (!el.isConnected) return;
        }
        st('write'); setTimeout(() => { try { ta.focus(); } catch (e) { } }, 350);
      });
    },
    seal() {
      el.classList.remove('opened', 'sealing'); st('sending');
      setTimeout(() => { el.classList.add('sealing'); }, 700);
    },
    reply(r) {
      const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'], d = new Date(), dt = d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
      const pm = `<svg class="ff-env-pm" viewBox="0 0 100 100" fill="none" stroke="currentColor"><defs><path id="fanPmP" d="M50,50 m-35,0 a35,35 0 1,1 70,0 a35,35 0 1,1 -70,0"/></defs><circle cx="50" cy="50" r="47" stroke-width="1.4"/><circle cx="50" cy="50" r="27" stroke-width="1"/><text fill="currentColor" stroke="none" font-size="9.5" letter-spacing="1.6" font-family="Georgia,serif"><textPath href="#fanPmP" xlink:href="#fanPmP">FANFARE · ${esc(kindEn.toUpperCase())} · ${dt} ·</textPath></text><path d="M38 52h24M50 40v24" stroke-width="1" opacity=".6"/></svg>`;
      $c().innerHTML = `<div class="ff-env-pp ff-env-rp">${pm}
        <div class="ff-env-dr"><i class="ff-script">Dear</i><b>${esc(nk || 'you')}</b><i class="ff-script">,</i></div>
        <div class="ff-env-rt">${esc(r.text)}</div>
        <div class="ff-env-so"><i class="ff-script">With love,</i><div class="ff-env-who ff-script">${esc(r.who)}</div></div>
        <div class="ff-env-kp"><small class="ff-script">Signed for you</small><div>${esc(r.sign)}</div></div>
        <button class="ff-env-send ff-env-keep" data-env="keep">Keep it safe</button></div>`;
      st('reply');
      return new Promise(res => { kp = res; });
    },
    close() { el.classList.add('out'); setTimeout(() => { el.remove(); }, 260); }
  };
  function $c() { return el.querySelector('#fanEnvC'); }
}
async function meetFlow(o) {
  const pv = !!o.pv, m = o.m, co = o.co, c0 = pv ? null : (co.isGroup ? pick(co.members) : co), who = pv ? sname() : c0.name;
  const env = envOpen({ kind: m.kind, who, nick: cfg.nick });
  let said = '', first = true, rep = null;
  while (!rep) {
    const r = await env.write(said, first); first = false;
    if (!r) { env.close(); return; }
    said = r.t;
    const talk = said || '（太紧张了，一句话都没说出来）';
    env.seal();
    if (pv) { await sleep(1900); rep = { text: PV_MEET, sign: '谢谢你来' }; }
    else {
      await work(async () => {
        const j = await ask(`你是「${c0.name}」，一位明星。${card(c0)}\n${co.isGroup ? '你所在的团体是「' + co.name + '」。\n' : ''}你正在${m.kind}上和粉丝{nick}面对面，只有几十秒。亲密度等级：${LV[lvI()][1]}。粉丝写了一封信递给你：${talk}\n用你的性格回应（2~3 句，真实自然，用{nick}称呼，不要太黏人），再写 sign：给{nick}的签名寄语（一句话，不超过 20 字）。只输出 JSON：{"text":"...","sign":"..."}`, '开始', 'off');
        if (!j.text) throw new Error('没有生成内容，再递一次吧（排队序号还在）');
        const sign = fill(j.sign || '谢谢你来'), ch = o.ch;
        rep = { text: fill(j.text), sign };
        cp({ k: 'me', text: talk, m: 'fan' });
        cp({ k: 'star', text: rep.text, m: 'fan', mem: co.isGroup ? c0.id : '' });
        cp({ k: 'keep', text: sign, kind: m.kind, who: c0.name, m: 'fan' });
        S.keeps.unshift({ ts: Date.now(), ch, kind: m.kind, who: c0.name, sign }); S.keeps = S.keeps.slice(0, 30);
        hist('meet', m.kind + '：我说「' + clip(talk, 30) + '」，纪念签「' + sign + '」', '', null, ch);
        m.ph = 'done'; m.sign = sign; S.stat.meets = (S.stat.meets || 0) + 1; gain(8, 10, m.kind); forceBottom = true;
        link('我在' + m.kind + '上和粉丝 ' + cfg.nick + ' 面对面见到了，TA 对我说：「' + clip(talk, 40) + '」，我回应了并签了名', 3, ch, co.isGroup ? c0.id : '');
      });
    }
  }
  await env.reply({ text: rep.text, sign: rep.sign, who });
  env.close();
}
function previewMeet() { meetFlow({ pv: 1, m: { kind: '签售会' }, co: star() }); }

/* ── 6. 小体验：聊天搜索 / 下拉刷新 / 编辑团体 ── */
function chatMatch(it) {
  if (sq === null || !sq) return true;
  if (it.k === 'sys') return false;
  const mc = it.mem ? memById(it.mem) : null;
  return ((it.text || '') + ' ' + (it.q || '') + ' ' + (it.n || '') + ' ' + (it.ans || '') + ' ' + (mc ? mc.name : '')).toLowerCase().indexOf(sq.toLowerCase()) >= 0;
}
const searchBar = () => `<div class="ff-sbar">${ICON.search}<input id="fanSq" data-sq="1" value="${esc(sq)}" placeholder="搜索聊天记录" autocomplete="off"><button data-act="sqx">取消</button></div>`;
function chatHtml() { return (sq !== null ? searchBar() : '') + chatBox(); }
function pickerHtml() {
  let h = pickerHtml0();
  if (picker && picker.edit) h = h.replace('组建团体：选 2 位以上成员', '编辑团体：成员 / 团名').replace('创建团体', '保存修改');
  return h;
}
function initPtr() {
  const b = $('fanBody'), p = $('fanPtr'); if (!b || !p) return;
  let y0 = 0, dy = 0, on = false;
  const ok = () => !hub && (tab === 'chat' || tab === 'feed') && S.mode === 'fan' && !busy && b.scrollTop <= 0;
  b.addEventListener('touchstart', e => { if (!ok() || e.touches.length !== 1) { on = false; return; } y0 = e.touches[0].clientY; dy = 0; on = true; }, { passive: true });
  b.addEventListener('touchmove', e => {
    if (!on) return; dy = e.touches[0].clientY - y0;
    if (dy <= 0 || b.scrollTop > 0) { dy = 0; p.style.height = '0'; return; }
    const h = Math.min(54, dy * 0.45); p.style.height = h + 'px'; p.textContent = h >= 40 ? 'Release to refresh' : 'Pull to refresh';
  }, { passive: true });
  const end = () => { if (!on) return; on = false; const fire = dy * 0.45 >= 40; p.style.height = '0'; p.textContent = ''; dy = 0; if (fire) refresh(); };
  b.addEventListener('touchend', end); b.addEventListener('touchcancel', end);
}
async function onAct2(a, v, el) {
  switch (a) {
    case 'noop': return true;
    case 'chatimg': sendChatImg(); return true;
    case 'chatvox': { if (mediaRec && mediaRec.state === 'recording') stopVoice(); else startVoice(); return true; }
    case 'rmchatimg': { chatImgs.splice(+v, 1); updComp(); return true; }
    case 'rmchatvoice': { chatVoice = null; updComp(); return true; }
    case 'viewimg': { if (!v) return true; const ov = document.createElement('div'); ov.className = 'ff-img-ov'; ov.innerHTML = `<img src="${esc(v)}" alt=""><button aria-label="关闭">${IC.close}</button>`; ov.onclick = () => ov.remove(); appEl().appendChild(ov); return true; }
    case 'playvox': { if (!v) return true; const au = new Audio(v); au.play().catch(() => toast('播放失败')); return true; }
    case 'shx': closeSheet(); return true;
    case 'pmedia': mediaTap(v, el); return true;
    case 'plike': likePost(v); return true;
    case 'pbm': savePost(v); return true;
    case 'pcmt': openPost(v, true); return true;
    case 'popen': openPost(v); return true;
    case 'pwho': tab = 'chat'; closePost(); forceBottom = true; render(true); return true;
    case 'pvx': closePost(); return true;
    case 'pmenu': postMenu(v); return true;
    case 'pshare': shareMenu(v); return true;
    case 'pvsend': pvSend(); return true;
    case 'pwave': commentWave(v, { manual: 1 }); return true;
    case 'pvreply': { const [pid, i] = v.split('|'), p = S.posts.find(q => q.id === pid), x = p && p.cmts[+i], inp = $('fanPvIn'); if (x && inp) { inp.value = '@' + x.n + ' '; pvRe = +i; inp.focus(); } return true; }
    case 'clk': { const [pid, i] = v.split('|'), p = S.posts.find(q => q.id === pid), x = p && p.cmts[+i]; if (x) { x.lk = x.lk ? 0 : 1; save(); paintPost(); } return true; }
    case 'pcopy': await copyPost(v); return true;
    case 'psend': sendPostToStar(v); return true;
    case 'pdl': dlPost(v); return true;
    case 'pedit': await editPost(v); return true;
    case 'pnew': openNew(); return true;
    case 'nwimg': if (nw && nw.imgs.length >= 4) { toast('最多 4 张'); return true; } pickImg(720, true, d => { if (nw) { nw.imgs.push(d); paintNew(); } }); return true;
    case 'nwx': if (nw) { nw.imgs.splice(+v, 1); paintNew(); } return true;
    case 'nwtag': { if (!nw) return true; nw.text = (nw.text.trim() + ' ' + v).trim().slice(0, 200); const ta = $('nwText'); if (ta) ta.value = nw.text; paintNew(); return true; }
    case 'nwgo': nwGo(); return true;
    case 'nwclose': await nwClose(); return true;
    case 'search': sq = sq === null ? '' : null; render(); if (sq !== null) setTimeout(() => { const i = $('fanSq'); if (i) i.focus(); }, 30); return true;
    case 'sqx': sq = null; render(); return true;
    case 'arc': await pickArc(+v); return true;
    case 'live': openLive(v); return true;
    case 'livex': closeLive(); return true;
    case 'lvprev': previewLive(); return true;
    case 'mprev': previewMeet(); return true;
    case 'hf': hFilter = v; render(); return true;
    case 'alv': albView(v); return true;
    case 'alc': { const e = $('fanAlv'); if (e) e.remove(); return true; }
    case 'alx': { S.album = (S.album || []).filter(a => a.id !== v); const e = $('fanAlv'); if (e) e.remove(); cleanPics(); save(); render(); return true; }
    case 'idolgen': await idolGen(v); return true;
    case 'lvsend': liveSend(); return true;
    case 'repic': {
      const [pid, cid] = v.split('|'), p = S.posts.find(q => q.id === pid), pc = p && (p.pics || []).find(q => q.id === cid); if (!pc) return true;
      const s0 = await uiPrompt('想让这张画面是什么样？\n（留空 = 照原来的画面再来一次）', pc.scene); if (s0 === null || s0 === undefined) return true;
      const s = String(s0).trim(); if (s) pc.scene = s.slice(0, 220);
      if (picOn()) await genPic(p, pc, true); else { pc.st = 'card'; delete PICS[pc.id]; delete pc.url; albumAdd(p, pc); toast('还没开生图，画面文字已按你写的改了'); save(); render(); }
      return true;
    }
    case 'ownpic': {
      const [pid, cid] = v.split('|'), p = S.posts.find(q => q.id === pid), pc = p && (p.pics || []).find(q => q.id === cid); if (!pc) return true;
      pickImg(640, false, d => { PICS[pc.id] = d; delete pc.url; pc.st = 'ok'; albumAdd(p, pc); save(); render(); });
      return true;
    }
    case 'mapply': {
      const m = S.meet[S.charId]; if (!m || m.ph !== 'apply' || m.ent >= 1) return true;
      m.ent = Math.max(1, m.ent); toast('已报名，明天开奖'); save(); render(); return true;
    }
    case 'menter': await runMeet(); return true;
    case 'setbday': {
      const x = X(), t = await uiPrompt('明星的生日（月-日，例如 03-21；留空清除）', x.bday || ''); if (t == null) return true;
      const q = /^\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})/.exec(String(t));
      if (!String(t).trim()) x.bday = ''; else if (q && +q[1] >= 1 && +q[1] <= 12 && +q[2] >= 1 && +q[2] <= 31) x.bday = pad2(+q[1]) + '-' + pad2(+q[2]); else toast('格式不对，例如 03-21');
      save(); render(); return true;
    }
    case 'gedit': { const g = grp(); if (!g) return true; picker = { kind: 'grp', sel: g.members.slice(), name: g.name, edit: g.id }; tab = 'list'; render(); return true; }
    case 'fmclr': { const f = fans[+v]; if (f) { f.mem = []; save(); render(); } return true; }
    case 'exp': exportData(); return true;
    case 'imp': importData(); return true;
    case 'prune': { const n = prune(); toast(n ? '清理了 ' + n + ' 条旧动态' : '没有需要清理的'); save(); render(); return true; }
  }
  return false;
}
function initBg() {
  const flush = () => { saveNow(); try { st().flush && st().flush(); } catch (e) {} };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else { dueFlips(); scheduleDueFlips(); paintBadge(); } });
  scheduleDueFlips(); paintBadge(); setInterval(paintBadge, 2500); save();
}

function msgHtml(it, p0) {
  if (it.k === 'keep') return `<div class="ff-keep"><div class="ff-keep-h">${esc(it.kind)} · 纪念签</div><div class="ff-keep-t">${esc(it.text)}</div><div class="ff-keep-s">— ${esc(it.who)}</div></div>`;
  return msgHtml0(it, p0);
}

/* ═════════ v5：黑白线条风 · IG 式帖子 / 详情 / 发帖 / 底部面板 ═════════ */
const I24 = (p, w, fill) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${w || 1.6}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I28 = (p, fill, w) => `<svg viewBox="0 0 28 28" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${w || 1.7}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const P_HEART = '<path d="M14 24.2C14 24.2 3.6 17.6 3.6 10.4 3.6 7 6.1 4.6 9.1 4.6c2 0 3.8 1.1 4.9 2.9 1.1-1.8 2.9-2.9 4.9-2.9 3 0 5.5 2.4 5.5 5.8 0 7.2-10.4 13.8-10.4 13.8z"/>';
const P_CMT = '<path d="M14 3.8C8.9 3.8 4.8 7.6 4.8 12.4c0 4.5 3.8 8.1 8.6 8.5l6.2 2.1-1-4.1c3.1-1.3 4.6-3.6 4.6-6.5C23.2 7.6 19.1 3.8 14 3.8z"/>';
const P_PLANE = '<path d="M24.6 3.8L4 11.7l8.3 3 2.9 9.3z"/><path d="M24.6 3.8L12.3 14.7"/>';
const P_BM = '<path d="M5.5 4H22.5V24L14 17.2 5.5 24z"/>';
const IC = {
  heart: I28(P_HEART), heartF: I28(P_HEART, 1), cmt: I28(P_CMT), plane: I28(P_PLANE), bm: I28(P_BM), bmF: I28(P_BM, 1),
  dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/></svg>',
  ver: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M7.6 12.4l3 3 5.8-6.2" fill="none" stroke="var(--ff-card)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  back: I24('<path d="M15 5l-7 7 7 7"/>', 1.8),
  swap: I24('<path d="M7 4L3.5 7.5 7 11M3.5 7.5h14M17 13l3.5 3.5L17 20M20.5 16.5h-14"/>'),
  refresh: I24('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>'),
  plus: I24('<path d="M12 5v14M5 12h14"/>'),
  close: I24('<path d="M6 6l12 12M18 6L6 18"/>'),
  up: I24('<path d="M12 19V5M6 11l6-6 6 6"/>', 2),
  pin: I24('<path d="M12 21s6.5-5.7 6.5-11A6.5 6.5 0 0 0 5.5 10C5.5 15.3 12 21 12 21z"/><circle cx="12" cy="10" r="2.2"/>'),
  camera: I24('<path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>'),
  copy: I24('<path d="M9 9h10v11H9zM5 15V4h10"/>'),
  trash: I24('<path d="M5 7h14M9 7V4.5h6V7M7 7l1 13h8l1-13M10.5 11v6M13.5 11v6"/>'),
  edit: I24('<path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19l-4 1zM14 7l3 3"/>'),
  eye: I24('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
  download: I24('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'),
  image: I24('<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4"/><circle cx="9" cy="9.5" r="1.2"/>'),
  mic: I24('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 19v3M9 22h6"/>'),
  mdImg: I24('<rect x="3.5" y="4.5" width="17" height="15" rx="3.5"/><circle cx="9" cy="10" r="1.7"/><path d="M4 17.2l4.6-4.4a1.5 1.5 0 0 1 2.1 0l4 3.9 1.6-1.5a1.5 1.5 0 0 1 2.1 0l2.1 2"/>', 1.6),
  mdMic: I24('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6"/>', 1.6),
};
const TIC = {
  list: I24('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>'),
  chat: I24('<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6l-4 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/>'),
  feed: I24('<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>'),
  act: I24('<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>'),
  me: I24('<circle cx="12" cy="8" r="4"/><path d="M4.5 20c.6-3.6 3.5-5.5 7.5-5.5s6.9 1.9 7.5 5.5"/>'),
};

/* 板块标题旁的英文小标：渲染后自动补上，不用改每个页面 */
const SEC_EN = { '今日行程': 'Today', '写真集': 'Album', '历史记录': 'History', '正在直播': 'Live now', '我的明星': 'My stars', '我的身份': 'Me', '今日事件': 'Event', '事件记录': 'Event log', '身份设定': 'Identity', '营业设置': 'On air', '当前明星': 'Now', '粉丝圈': 'Fandom', '事件池': 'Events', '功能开关': 'Features', '参数设置': 'Settings', '主题预设': 'Presets', '配色': 'Colours', '气泡与字体': 'Bubbles', '背景与头像': 'Backdrop', '自定义 CSS': 'Custom css', '占用情况': 'Storage', '备份': 'Backup', '每周回顾': 'Weekly', '成就徽章': 'Badges', '纪念签': 'Keepsakes', '成员默契': 'Chemistry', '纪念日': 'Days', '连续剧情': 'Storyline', '帖子样式': 'Post' };
function accent(root) {
  root.querySelectorAll('.ff-section-title').forEach(t => {
    if (t.querySelector('.ff-en')) return;
    const n = t.firstChild; if (!n || n.nodeType !== 3) return;
    const en = SEC_EN[n.nodeValue.trim()]; if (!en) return;
    const e = document.createElement('em'); e.className = 'ff-en'; e.textContent = en; n.after(e);
  });
}

/* ── 小工具：相对时间 / 点赞数 / 标签 / 位置 ── */
const hashN = s => { let h = 0; s = String(s); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
const fmtN = n => Number(n).toLocaleString('en-US');
const dateEn = ts => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
function ago(ts) {
  const m = Math.floor((Date.now() - ts) / 6e4); if (m < 1) return 'Just now';
  if (m < 60) return m + (m === 1 ? ' minute ago' : ' minutes ago');
  const h = Math.floor(m / 60); if (h < 24) return h + (h === 1 ? ' hour ago' : ' hours ago');
  const d = Math.floor(h / 24); if (d < 7) return d + (d === 1 ? ' day ago' : ' days ago');
  return dateEn(ts);
}
function shortAgo(ts) {
  const m = Math.floor((Date.now() - (ts || Date.now())) / 6e4); if (m < 1) return 'now'; if (m < 60) return m + 'm';
  const h = Math.floor(m / 60); if (h < 24) return h + 'h'; return Math.floor(h / 24) + 'd';
}
function likesOf(p) {
  const base = p.fan ? 3 + hashN(p.id) % 58 : p.by === 'me' ? Math.round(Math.max(20, S.fol || 0) * (0.015 + (hashN(p.id) % 30) / 1000) * (1 + S.hot / 150)) : 320 + hashN(p.id) % 9200;
  return base + (p.liked ? 1 : 0) + (p.cmts ? p.cmts.length * 3 : 0);
}
const slug = s => String(s || '').replace(/[\s#@\\\/.,，。!！?？:：'"“”‘’()（）]/g, '').slice(0, 12);
function tagsOf(p) {
  const pm = p.by !== 'me' && p.mem ? memById(p.mem) : null, nm = p.by === 'me' ? cfg.nick : (pm ? pm.name : sname());
  const k = { essay: '#essay', call: '#reply', selfie: '#selfie', vlog: '#vlog' }[p.kind] || (p.fan ? '#fanlife' : p.by === 'me' ? '#mystory' : '#daily');
  return ['#fanfare', k, slug(nm) ? '#' + slug(nm) : ''].filter(Boolean).join(' ');
}
const locOf = p => p.loc || (p.fan ? 'Fan post' : p.by === 'me' ? 'Fanfare' : (KL[p.kind] || 'Fanfare'));
const postPlain = p => ((p.kind === 'essay' && p.title ? p.title + '\n' : '') + (p.text === '[照片]' ? '' : (p.text || ''))).trim();
const dlSrc = p => { const pc = (p.pics || [])[0]; return pc ? (PICS[pc.id] || pc.url || '') : ''; };

/* ── 帖子卡片（照着参考图：头像 + 用户名 + 位置 + 三点菜单 / 大图 / 四个图标 / likes / 文案） ── */
function barHtml(p) {
  const lk = !!p.liked, sv = !!p.bm;
  return `<div class="fp-bar"><button class="fp-like${lk ? ' on' : ''}" data-act="plike" data-v="${p.id}" aria-label="Like">${lk ? IC.heartF : IC.heart}</button><button data-act="pcmt" data-v="${p.id}" aria-label="Comment">${IC.cmt}</button><button data-act="pshare" data-v="${p.id}" aria-label="Share">${IC.plane}</button><span class="sp"></span><button class="fp-bm${sv ? ' on' : ''}" data-act="pbm" data-v="${p.id}" aria-label="Save">${sv ? IC.bmF : IC.bm}</button></div>`;
}
const likesHtml = p => `<div class="fp-likes">${IC.heartF}<span>${fmtN(likesOf(p))} likes</span></div>`;
function postCard(p, o) {
  o = o || {};
  const mine = p.by === 'me', pm = !mine && p.mem ? memById(p.mem) : null, nm = mine ? cfg.nick : (pm ? pm.name : sname());
  const avh = pm ? avChar(pm) : av(mine ? 'me' : 'star', nm), pics = p.pics || [], tx = p.text === '[照片]' ? '' : (p.text || '');
  let media, mcls = '';
  if (pics.length) media = `<div class="fp-slides">${pics.map(pc => `<div class="fp-slide">${picBody(pc)}</div>`).join('')}</div>${pics.length > 1 ? `<span class="fp-count">1/${pics.length}</span>` : ''}`;
  else { media = ''; }
  const cap = ((tx ? tx + ' ' : '') + (/#\S/.test(tx) ? '' : tagsOf(p))).trim();
  const capH = `<div class="fp-cap${pics.length ? '' : ' fp-txt'}"${!pics.length && !o.full && !o.pv ? ` data-act="popen" data-v="${p.id}"` : ''}><b>${esc(nm)}</b><span>${!pics.length && p.kind === 'essay' && p.title ? `<strong class="fp-cap-h">${esc(p.title)}</strong>` : ''}${esc(cap)}</span></div>`;
  const cm = p.cmts || [], n = cm.length, pend = S.pend.some(x => x.pid === p.id);
  const foot = (o.full || o.pv) ? '' : (n ? `<button class="fp-all" data-act="popen" data-v="${p.id}">View all ${n} comment${n > 1 ? 's' : ''}</button>${cm.slice(-2).map(x => `<div class="fp-prev"><b>${esc(x.n)}</b>${esc(clip(x.t, 60))}</div>`).join('')}` : `<button class="fp-all" data-act="pcmt" data-v="${p.id}">Add a comment…</button>`);
  return `<article class="fp${o.full ? ' fp-full' : ''}" data-pid="${p.id}"><header class="fp-h">${avh}<div class="fp-who" data-act="pwho"><b>${esc(nm)}${mine ? '' : IC.ver}</b><small>${esc(locOf(p))}</small></div><button class="fp-dots" data-act="pmenu" data-v="${p.id}" aria-label="More">${IC.dots}</button></header>
    ${pics.length ? `<div class="fp-media" data-act="pmedia" data-v="${p.id}">${media}</div>` : capH}${pics.length > 1 ? `<div class="fp-dotsrow">${pics.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}${barHtml(p)}${likesHtml(p)}${pics.length ? capH : ''}${foot}<div class="fp-time">${ago(p.ts)}${pend ? '<span class="fp-pend">待翻牌…</span>' : ''}</div></article>`;
}
function feedHtml() {
  const c = star(); if (!c) return '<p class="ff-d">还没有角色，先去「微信」里创建一位吧。</p>';
  const fm = S.mode === 'fan';
  const tb = [['all', '全部', 'All'], ['me', fm ? '我评论过' : '有 TA', fm ? 'Replied' : 'TA'], ['bm', '收藏', 'Saved']];
  const bar = `<div class="ff-filter">${tb.map(x => `<button data-act="ftab" data-v="${x[0]}" class="${subTab === x[0] ? 'on' : ''}">${x[1]}<i>${x[2]}</i></button>`).join('')}</div>`;
  let list = [...myPosts()].reverse().filter(p => fm ? (p.by === 'star' || p.fan) : (p.by === 'me' && !p.fan));
  if (subTab === 'me') list = list.filter(p => fm ? p.cmts.some(x => x.me) : p.cmts.some(x => x.ch));
  if (subTab === 'bm') list = list.filter(p => p.bm);
  const nb = `<div class="ff-newbar" data-act="pnew">${av('me', cfg.nick)}<span>${fm ? '发条粉丝帖：应援 / 安利 / 感想…' : '分享点什么给粉丝…'}</span>${IC.camera}</div>`;
  const empty = subTab === 'bm' ? '还没有收藏。点帖子右下角的书签就能收进来。' : fm ? '还没有动态，去聊天页看看 TA 发了什么。' : '发一条动态，看看粉丝怎么说。';
  return bar + nb + `<div class="ff-feed">${list.length ? list.map(p => postCard(p)).join('') : `<p class="ff-d">${empty}</p>`}</div>`;
}

/* ── 帖子互动：点赞（双击图片也行）/ 收藏 / 评论 / 分享 / 菜单 ── */
function refreshBar(id) {
  const p = S.posts.find(q => q.id === id); if (!p) return;
  document.querySelectorAll('.fp[data-pid="' + id + '"]').forEach(a => { const b = a.querySelector('.fp-bar'), l = a.querySelector('.fp-likes'); if (b) b.outerHTML = barHtml(p); if (l) l.outerHTML = likesHtml(p); });
}
function likePost(id) {
  const p = S.posts.find(q => q.id === id); if (!p) return;
  p.liked = p.liked ? 0 : 1;
  if (p.liked && p.by === 'star' && dn().heart < 5) { dn().heart++; gain(1, 0); }
  save(); refreshBar(id);
}
function savePost(id) {
  const p = S.posts.find(q => q.id === id); if (!p) return;
  p.bm = p.bm ? 0 : 1; save(); toast(p.bm ? '已收藏' : '已取消收藏');
  if (tab === 'feed' && subTab === 'bm' && !p.bm) render(); else refreshBar(id);
}
function popHeart(m) { if (!m) return; const i = document.createElement('i'); i.className = 'fp-pop'; i.innerHTML = IC.heartF; m.appendChild(i); setTimeout(() => i.remove(), 800); }
const _tap = { id: '', t: 0, timer: 0 };
function mediaTap(id, m) {
  const now = Date.now();
  if (_tap.id === id && _tap.t && now - _tap.t < 300) {
    clearTimeout(_tap.timer); _tap.t = 0;
    const p = S.posts.find(q => q.id === id); if (p && !p.liked) likePost(id); popHeart(m); return;
  }
  _tap.id = id; _tap.t = now; clearTimeout(_tap.timer);
  _tap.timer = setTimeout(() => { _tap.t = 0; if (pv !== id) openPost(id); }, 300);
}
function initSlides(el) {
  el.addEventListener('scroll', e => {
    const s = e.target; if (!s.classList || !s.classList.contains('fp-slides')) return;
    const i = Math.round(s.scrollLeft / Math.max(1, s.clientWidth)), a = s.closest('.fp'); if (!a) return;
    const c = a.querySelector('.fp-count'); if (c) c.textContent = (i + 1) + '/' + s.children.length;
    a.querySelectorAll('.fp-dotsrow i').forEach((x, k) => x.classList.toggle('on', k === i));
  }, true);
}

/* 底部面板 */
function closeSheet() { const e = $('fanSheet'); if (e) e.remove(); }
function sheet(title, rows) {
  closeSheet(); const el = document.createElement('div'); el.id = 'fanSheet'; el.className = 'ff-sheet'; el.dataset.act = 'shx';
  el.innerHTML = `<div class="ff-sh-b" data-act="noop"><div class="ff-sh-h"></div><div class="ff-sh-t">${title}</div>${rows.map(r => `<button class="ff-sh-r${r.c ? ' ' + r.c : ''}" data-act="${r.a}" data-v="${esc(r.v || '')}">${r.i || ''}<span>${r.t}</span></button>`).join('')}<button class="ff-sh-r cancel" data-act="shx">取消</button></div>`;
  appEl().appendChild(el);
}
function postMenu(id) {
  const p = S.posts.find(q => q.id === id); if (!p) return;
  const mine = p.by === 'me', rows = [];
  rows.push({ i: p.bm ? IC.bmF : IC.bm, t: p.bm ? '取消收藏' : '收藏', a: 'pbm', v: id });
  rows.push({ i: IC.plane, t: '分享…', a: 'pshare', v: id });
  rows.push({ i: IC.copy, t: '复制文案', a: 'pcopy', v: id });
  if (!mine) (p.pics || []).forEach((pc, k) => {
    if (pc.st === 'new' || pc.st === 'wait') return;
    const sfx = p.pics.length > 1 ? '（第 ' + (k + 1) + ' 张）' : '';
    rows.push({ i: IC.refresh, t: '重画这张图' + sfx, a: 'repic', v: p.id + '|' + pc.id }, { i: IC.image, t: '换成我的图' + sfx, a: 'ownpic', v: p.id + '|' + pc.id });
  });
  if (mine) rows.push({ i: IC.edit, t: '编辑文案和位置', a: 'pedit', v: id });
  if (S.mode === 'star' && mine && !p.fan && p.cmts.some(x => x.ch) && !p.gd) rows.push({ i: IC.eye, t: '直接揭晓 TA 是谁', a: 'giveup', v: id });
  rows.push({ i: IC.trash, t: '删除这条动态', a: 'delp', v: id, c: 'bad' });
  sheet('Options', rows);
}
function shareMenu(id) {
  const p = S.posts.find(q => q.id === id); if (!p) return;
  const rows = [];
  if (S.mode === 'fan' && p.by === 'star') rows.push({ i: IC.plane, t: '发给 ' + esc(sname()), a: 'psend', v: id });
  rows.push({ i: IC.copy, t: '复制文案', a: 'pcopy', v: id });
  if (dlSrc(p)) rows.push({ i: IC.download, t: '保存图片', a: 'pdl', v: id });
  sheet('Share', rows);
}
async function copyPost(id) {
  const p = S.posts.find(q => q.id === id); if (!p) return; const s = postPlain(p) || '（没有文字）';
  try { await navigator.clipboard.writeText(s); toast('已复制'); } catch (e) { await uiPrompt('手动复制：', s); }
}
function dlPost(id) {
  const p = S.posts.find(q => q.id === id); if (!p) return; const s = dlSrc(p); if (!s) return toast('这条没有图片');
  if (/^data:/.test(s)) { const a = document.createElement('a'); a.href = s; a.download = 'fanfare-' + Date.now() + '.jpg'; document.body.appendChild(a); a.click(); a.remove(); toast('已保存'); }
  else window.open(s, '_blank');
}
function sendPostToStar(id) {
  const p = S.posts.find(q => q.id === id); if (!p || S.mode !== 'fan') return;
  if (subLeft() <= 0) return toast('订阅已到期，去「我的」续订');
  const q = clip(postPlain(p) || '（照片）', 40);
  cp({ k: 'me', text: '转发了这条动态', q, pid: p.id, m: 'fan' });
  const n = dn(); if (n.reply < 10) { n.reply++; gain(1, 1); }
  tryFlip({ kind: 'chat', t: '我转发了你的这条动态：「' + q + '」', q, pid: p.id, mem: p.mem || '' });
  closePost(); tab = 'chat'; forceBottom = true; save(); render(true); toast('已发给 TA');
}
async function editPost(id) {
  const p = S.posts.find(q => q.id === id); if (!p || p.by !== 'me') return;
  const t = await uiPrompt('修改文案', p.text === '[照片]' ? '' : p.text); if (t === null || t === undefined) return;
  const l = await uiPrompt('位置（可留空）', p.loc || '');
  p.text = String(t).trim() || ((p.pics || []).length ? '[照片]' : p.text);
  if (l !== null && l !== undefined) p.loc = String(l).trim().slice(0, 30);
  S.chat.forEach(x => { if (x.pid === p.id && x.k === 'me') x.text = p.text; });
  save(); render();
}

/* ── 帖子详情（点进去：评论 / 回复 / 评论点赞 / 底部输入） ── */
let pv = '', pvRe = null;
const waveBusy = {};
const cLk = (p, x, i) => (x.star ? 18 + hashN(p.id + i) % 40 : x.me ? 1 + hashN(p.id + 'm' + i) % 6 : Math.floor(Math.pow((hashN(p.id + ':' + i) % 100) / 100, 2.2) * 48)) + (x.lk ? 1 : 0);
function cmRow(p, i, sub) {
  const x = p.cmts[i], par = x.re != null ? p.cmts[x.re] : null, n = cLk(p, x, i);
  const tag = x.ch && (S.rev[p.id] || p.gd) ? `<span class="ff-ta-tag">${esc((x.cid && taOf(x.cid) ? taOf(x.cid).name : 'TA'))}</span>` : '';
  const ah = x.me ? av('me', x.n) : x.star ? av('star', x.n) : `<div class="ff-av">${esc((x.n || '?')[0])}</div>`;
  const at = sub && par && !/^@/.test(x.t) ? `<span class="fp-at">@${esc(par.n)}</span> ` : '';
  return `<div class="fp-cm${sub ? ' sub' : ''}${x.star ? ' star' : ''}${x.me ? ' me' : ''}">${ah}<div class="fp-cm-b"><b>${esc(x.n)}${tag}</b>${at}${esc(x.t)}<div class="fp-cm-m"><span>${shortAgo(x.ts)}</span>${n > 0 ? `<span>${n} like${n > 1 ? 's' : ''}</span>` : ''}${x.me ? '' : `<button data-act="pvreply" data-v="${p.id}|${i}">Reply</button>`}</div></div><button class="fp-cm-h2${x.lk ? ' on' : ''}" data-act="clk" data-v="${p.id}|${i}" aria-label="Like comment">${x.lk ? IC.heartF : IC.heart}</button></div>`;
}
function commentsHtml(p) {
  const kids = {}, tops = [];
  p.cmts.forEach((x, i) => {
    if (x.re != null && p.cmts[x.re]) { let r = x.re; while (p.cmts[r].re != null && p.cmts[p.cmts[r].re]) r = p.cmts[r].re; (kids[r] = kids[r] || []).push(i); } else tops.push(i);
  });
  const rows = tops.map(i => cmRow(p, i, 0) + (kids[i] || []).map(k => cmRow(p, k, 1)).join('')).join('');
  const busyRow = waveBusy[p.id] ? '<div class="fp-cm"><div class="ff-av">…</div><div class="ff-typing"><i></i><i></i><i></i></div></div>' : '';
  const more = !waveBusy[p.id] && p.cmts.length < 18 ? `<button class="fp-more" data-act="pwave" data-v="${p.id}">View more comments</button>` : '';
  return `<div class="fp-cm-h"><i>Comments</i><span>${p.cmts.length}</span></div>` + (rows || (busyRow ? '' : '<p class="ff-d" style="padding:22px">还没有评论，来说第一句吧。</p>')) + busyRow + more;
}
const postDesc = p => (postPlain(p) || '（只发了照片）') + (p.pics || []).map((pc, k) => pc.scene ? '（第' + (k + 1) + '张图的画面：' + clip(pc.scene, 80) + '）' : '').join('');
async function commentWave(pid, o) {
  o = o || {};
  const p = S.posts.find(q => q.id === pid), c = star(); if (!p || !c || waveBusy[pid] || p.cmts.length >= 18) return;
  waveBusy[pid] = 1; p.wv = Date.now(); if (pv === pid) paintPost();
  try {
    const who = p.by === 'star' ? '明星' + (c.isGroup ? '团体「' + c.name + '」' : '「' + c.name + '」') + '发了一条动态' : p.fan ? '粉丝「' + cfg.nick + '」在粉丝广场发了一条粉丝帖' : '用户（昵称「' + cfg.nick + '」）是明星，发了一条动态';
    const lst = p.cmts.map((x, i) => (i + 1) + '. ' + x.n + (x.re != null && p.cmts[x.re] ? '（回复' + p.cmts[x.re].n + '）' : '') + '：' + clip(x.t, 50)).join('\n') || '（还没有评论）';
    const n = o.focus != null ? rnd(1, 3) : rnd(3, 5);
    const foc = o.focus != null && p.cmts[o.focus] ? '\n' + cfg.nick + '刚发了第 ' + (o.focus + 1) + ' 条评论。这批里至少有 ' + Math.min(2, n) + ' 条要直接回复它（re=' + (o.focus + 1) + '），回应它说的具体内容；其余的可以接别人的话。' : '\n这是评论区后来涌进来的新评论，要接着现有评论聊：回复、追问、互怼、补充都可以，不要重复已有评论的意思。';
    const sysP = '你在模拟类似 Bubble 的明星粉丝社区的评论区。' + who + '。\n粉丝库：\n' + fanList() + '\n帖子内容：' + postDesc(p) + '\n现有评论（带序号）：\n' + lst + foc + '\n再写 ' + n + ' 条新评论，作者以粉丝库里的人为主，也可以偶尔有新的路人网友（自取昵称；不要写成明星本人，也不要冒充「' + cfg.nick + '」）。只输出 JSON：{"comments":[{"fan":"昵称","text":"...","re":序号可省略}]}';
    const j = await ask(sysP, '请写评论');
    const from = p.cmts.length; addCmts(p, j.comments);
    if (p.by === 'me' && !p.fan) p.cmts.forEach((q, i) => { if (i >= from) cp({ k: 'fan', pid: p.id, cix: i, n: q.n, text: q.t, ta: 0, m: 'star', ts: Date.now() + i * 300 }); });
  } catch (e) { if (o.manual) toast('评论没加载出来：' + clip(String(e && e.message || e), 30)); }
  waveBusy[pid] = 0; save(); render();
}

function openPost(id, focus) {
  if (!S.posts.find(q => q.id === id)) return;
  pv = id; let el = $('fanPost');
  if (!el) {
    el = document.createElement('div'); el.id = 'fanPost'; el.className = 'fp-ov';
    el.innerHTML = `<div class="fp-ov-top"><button data-act="pvx" aria-label="Back">${IC.back}</button><span class="fp-ov-t">Post</span><button id="fanPvMenu" data-act="pmenu" data-v="" aria-label="More">${IC.dots}</button></div><div class="fp-ov-body" id="fanPostBody"></div><div class="fp-ov-in"><span id="fanPvAv" style="display:contents"></span><input id="fanPvIn" maxlength="200" placeholder="Add a comment…" autocomplete="off"><button data-act="pvsend">Post</button></div>`;
    appEl().appendChild(el);
    $('fanPvIn').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); pvSend(); } };
  }
  $('fanPvMenu').dataset.v = id; paintPost();
  { const p = S.posts.find(q => q.id === id); if (cfg.cmtWave && p && p.ch === S.charId && Date.now() - p.ts < 864e5 && Date.now() - (p.wv || 0) > 18e5 && p.cmts.length < 14) commentWave(id); }
  if (focus) setTimeout(() => { const i = $('fanPvIn'); if (i) i.focus(); }, 80);
}
function paintPost() {
  const el = $('fanPost'); if (!el) return;
  const p = S.posts.find(q => q.id === pv); if (!p) return closePost();
  const body = $('fanPostBody'), top = body.scrollTop;
  $('fanPvAv').innerHTML = av('me', cfg.nick);
  body.innerHTML = postCard(p, { full: 1 }) + commentsHtml(p); body.scrollTop = top;
}
function closePost() { pv = ''; const el = $('fanPost'); if (el) el.remove(); }
function pvSend() {
  const i = $('fanPvIn'); if (!i) return; const t = i.value.trim(); if (!t) return;
  const id = pv, pp = S.posts.find(q => q.id === id), re = (pvRe != null && pp && pp.cmts[pvRe] && t.indexOf('@' + pp.cmts[pvRe].n) === 0) ? pvRe : null; pvRe = null; i.value = ''; addMyComment(id, t, re);
  setTimeout(() => { const b = $('fanPostBody'); if (b) b.scrollTop = b.scrollHeight; }, 30);
}

/* ── 粉丝帖（粉丝视角发帖）：其他粉丝来评论，TA 有概率翻牌 ── */
async function fanPost(t0, o) {
  const c = star(); if (!c) return;
  if (subLeft() <= 0) return toast('订阅已到期，去「我的」续订');
  o = o || {}; const t = t0 || '[照片]', np = (o.pics || []).length;
  const p = { id: uid(), ts: Date.now(), by: 'me', fan: 1, text: t, cmts: [], ch: S.charId, loc: o.loc || '', pics: o.pics || [] };
  S.posts.push(p); roll(); wk().posts++;
  const n = dn(); n.post = n.post || 0; if (n.post < 3) { n.post++; gain(2, 2, '发粉丝帖'); }
  save(); render();
  await work(async () => {
    const sysP = `你在模拟类似 Bubble 的明星粉丝社区。用户（昵称「${cfg.nick}」）是${c.isGroup ? '团体「' + c.name + '」' : '明星「' + c.name + '」'}的粉丝，刚在粉丝广场发了一条帖子（可能是应援、安利、感想、饭拍或二创）。\n粉丝库：\n${fanList()}\n写 ${Math.max(2, cfg.cmts)} 条其他粉丝的评论：风格各异，可互相@，有共鸣、玩梗、追问，不要全是夸；围绕帖子内容和明星，不要写成明星本人在说话。只输出 JSON：{"comments":[{"fan":"昵称","text":"...","re":序号可省略}]}`;
    const j = await ask(sysP, '帖子：' + (t === '[照片]' ? '（只发了照片）' : t) + (np ? '（附 ' + np + ' 张照片）' : ''));
    addCmts(p, j.comments);
  });
  tryFlip({ kind: 'cmt', t: '我在粉丝广场发了一条帖子：「' + clip(t === '[照片]' ? '（照片）' : t, 60) + '」', pid: p.id, mem: '' });
  save();
}

/* ── 发帖页（我是明星时：图片 / 位置 / 文案 / 标签） ── */
let nw = null;
function paintNew() {
  if (!nw) return;
  const pre = $('nwPre'), st_ = $('nwStrip'); if (!pre) return;
  pre.innerHTML = nw.imgs.length ? `<img src="${esc(nw.imgs[0])}" alt="">` : `<button class="nw-ph" data-act="nwimg">${IC.camera}<i>Add photo</i><small>可以不选图，纯文字也能发</small></button>`;
  st_.innerHTML = nw.imgs.map((s, i) => `<div class="nw-th"><img src="${esc(s)}" alt=""><button data-act="nwx" data-v="${i}" aria-label="Remove">${IC.close}</button></div>`).join('') + (nw.imgs.length && nw.imgs.length < 4 ? `<button class="nw-add" data-act="nwimg" aria-label="Add">${IC.plus}</button>` : '');
  $('nwGo').disabled = !(nw.text.trim() || nw.imgs.length); $('nwCnt').textContent = nw.text.length + '/200';
}
function openNew() {
  if (!star()) return toast('先去「我的」选一位角色');
  const old = $('fanNew'); if (old) old.remove();
  nw = { imgs: [], loc: '', text: '' };
  const el = document.createElement('div'); el.id = 'fanNew'; el.className = 'fp-ov';
  el.innerHTML = `<div class="fp-ov-top"><button data-act="nwclose" aria-label="Close">${IC.close}</button><span class="fp-ov-t">New post</span><button class="fp-ov-go" id="nwGo" data-act="nwgo" disabled>分享</button></div>
  <div class="fp-ov-body"><div class="nw-pre" id="nwPre"></div><div class="nw-strip" id="nwStrip"></div>
  <div class="nw-row">${IC.pin}<input data-nw="loc" maxlength="30" placeholder="添加位置（例：练习室 / Seoul）" autocomplete="off"></div>
  <textarea class="nw-cap" id="nwText" data-nw="text" maxlength="200" placeholder="写点什么…"></textarea><div class="nw-cnt" id="nwCnt">0/200</div>
  <div class="nw-tags">${['#fanfare', '#daily', '#stage', '#selfie', '#latenight'].map(g => `<button data-act="nwtag" data-v="${g}">${g}</button>`).join('')}</div></div>`;
  appEl().appendChild(el); paintNew();
}
function closeNew() { nw = null; const e = $('fanNew'); if (e) e.remove(); }
async function nwClose() {
  if (nw && (nw.text.trim() || nw.imgs.length) && !(await uiConfirm('放弃这条帖子？'))) return;
  closeNew();
}
function nwGo() {
  if (!nw) return; const text = nw.text.trim(); if (!text && !nw.imgs.length) return;
  if (busy) return toast('粉丝们还在回复上一条，稍等一下');
  const pics = nw.imgs.map(s => { const id = uid(); PICS[id] = s; return { id, scene: '', cap: '', st: 'ok' }; });
  const loc = (nw.loc || '').trim().slice(0, 30);
  closeNew(); tab = 'feed'; subTab = 'all';
  if (S.mode === 'fan') fanPost(text, { pics, loc }); else postStar(text, { pics, loc });
}
function closeOv() { closePost(); closeNew(); closeSheet(); }

/* ── 挂载 ── */
function ensure() {
  if ($('fanfareApp')) return;
  const el = document.createElement('div');
  el.id = 'fanfareApp'; el.className = 'app-screen hidden'; el.style.position = 'absolute';
  el.innerHTML = `<div class="app-header"><button id="fanBack" aria-label="返回">${IC.back}</button><span id="fanTitle">Fanfare</span><button id="fanRef" class="ff-hbtn" data-act="ref" aria-label="刷新">${IC.refresh}</button></div>
  <div id="fanStrip"></div><div class="ff-ptr" id="fanPtr"></div><div class="scroll-area ff-body" id="fanBody"></div>
  <div class="ff-comp hidden" id="fanComp"><div class="ff-rep hidden" id="fanRep"></div><div class="ff-tray hidden" id="fanTray"></div>
    <div class="ff-comp-row"><input id="fanIn" maxlength="200" autocomplete="off"><button class="ff-send" id="fanSend" aria-label="发送">${IC.up}</button></div></div>
  <div class="ff-nav" id="fanNav"></div>`;
  ($('callScreen') ? $('callScreen').parentElement : document.body).appendChild(el);
  $('fanBack').onclick = () => { if (hub) goHome(); else { hub = true; repTo = ''; closeOv(); render(); } };
  $('fanNav').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; forceBottom = tab === 'chat'; render(); } };
  el.onclick = e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) { if (b.dataset.act !== 'noop' && b.closest('#fanSheet')) closeSheet(); onAct(b.dataset.act, b.dataset.v, b); } };
  el.oninput = onInput; el.onchange = onChange;
  $('fanSend').onclick = send;
  $('fanIn').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } };
  initPtr(); initSlides(el);
  let wasHid = true;
  new MutationObserver(() => { const h = el.classList.contains('hidden'); if (h && !wasHid) closeOv(); if (!h && wasHid) { hub = !goDirect; goDirect = false; roll(); render(true); if (!hub) { dueFlips(); scheduleDueFlips(); autoCatch(); } } wasHid = h; }).observe(el, { attributes: true, attributeFilter: ['class'] });
}

try {
  if (allApps.indexOf('fanfare') < 0) allApps.push('fanfare');
  if (!HOME_APPS.some(a => a.id === 'fanfare')) HOME_APPS.push({ id: 'fanfare', name: 'Fanfare', cls: 'ff-icon', face: '(*ˊᵕˋ*)', go: () => openApp('fanfare') });
  GLYPH.fanfare = '<path d="M4 10v4l9 4V6z"/><path d="M13 9a3 3 0 0 1 0 6M17 7a6 6 0 0 1 0 10"/><path d="M6.5 14.5l1 4.5"/>';
} catch (e) {}
ensure(); initBg();
window.Fanfare = { open: () => openApp('fanfare'), flush: saveNow, exportData };
})();
