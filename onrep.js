/* onrep.js（v183）线上回复习惯 + 深聊写长段
 *  每个角色单独设置：TA 在线上聊天里 一次回几条 / 每条多长 / 气泡间隔 / 主动找你的频率 /
 *  标点风格 / 颜文字 / 表情包 / 追问程度 / 自己补一句要求。
 *  设置存在角色身上（c.onRep），默认全是「自动」= 和以前完全一样。
 *  生效方式：① 写进提示词（script.js buildChatMessages）② 条数上限 / 下限在本地兜底（chatReply 的 segsOf）
 *           ③ 气泡间隔、主动消息各有一个小开关（replyPace / proactiveTick）。
 *  v183：① 你定的条数 / 字数 / 习惯，在提示词「最末尾」再用硬性语气说一遍（压过「简短」「一两句」「很简短」这类默认规则）；
 *        ② 设了条数 / 字数后，不再随机塞「本条很简短」之类的表达倾向；③ 条数不够时，句子拆不开就按逗号拆；
 *        ④ 深聊：你发了长段、认真的问题、或写了「深聊 / 小作文」时，这一次让 TA 认真写长段（3~6 条，每条 60~160 字），可在页面里关掉。
 *  入口：聊天详情 →「聊天」板块 →「回复习惯」。线下模式不受影响（线下字数在原来的位置设置）。 */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const toInt = (v, lo, hi, d) => { const n = parseInt(v, 10); return n >= lo && n <= hi ? n : d; };

    const NS = [['auto', '默认（1~4 条）', 0, 0], ['1', '只发 1 条', 1, 1], ['1-2', '1~2 条', 1, 2], ['2-3', '2~3 条', 2, 3], ['3-5', '3~5 条', 3, 5]];
    const LENS = [['auto', '默认（像真人，一般一到几句）'], ['xs', '很短：不超过 10 字', 1, 10], ['s', '短：10~25 字', 10, 25], ['m', '中：25~60 字', 25, 60], ['l', '长：60~120 字', 60, 120]];
    const PACES = [['follow', '跟随设置里的全局选项'], ['fast', '一次全出来'], ['natural', '自然'], ['slow', '慢'], ['slower', '很慢']];
    const PROS = [['follow', '跟随设置里的全局选项'], ['less', '偶尔（比全局少很多）'], ['off', '不主动找我']];
    const PUNCT = [['auto', '默认'], ['loose', '像真人发微信：句末不加句号，少用逗号'], ['full', '标点完整、句子规整']];
    const FACE = [['auto', '默认'], ['none', '不用颜文字'], ['low', '很少用'], ['high', '多用颜文字和语气词']];
    const STK = [['auto', '默认'], ['none', '不发表情包'], ['low', '偶尔发'], ['high', '爱发表情包']];
    const DEEPS = [['auto', '自动（默认）：我认真聊的时候写长段'], ['off', '关闭：始终按上面的条数和字数']];
    const ASK = [['auto', '默认'], ['passive', '少追问，以回应我为主'], ['active', '爱追问、爱抛话题']];
    const PRESETS = [
        ['默认（全部恢复自动）', {}],
        ['像真人发微信：2~4 条短句', { nMin: 2, nMax: 4, len: 's', punct: 'loose' }],
        ['话痨：3~5 条，爱追问', { nMin: 3, nMax: 5, len: 's', punct: 'loose', ask: 'active' }],
        ['惜字如金：1 条很短', { nMin: 1, nMax: 1, len: 'xs', ask: 'passive' }],
        ['长段倾诉：1~2 条，每条长', { nMin: 1, nMax: 2, len: 'l', punct: 'full' }]
    ];

    const lab = (list, v) => (list.find((x) => x[0] === v) || list[0])[1];
    function cfg(c) {
        const o = (c && c.onRep && typeof c.onRep === 'object') ? c.onRep : {};
        const pick = (list, v) => list.some((x) => x[0] === v) ? v : list[0][0];
        const lo = toInt(o.nMin, 1, 12, 0), hi = toInt(o.nMax, 1, 12, 0);
        const r = { nMin: 0, nMax: 0, len: 'auto', lMin: 0, lMax: 0, pace: pick(PACES, o.pace), pro: pick(PROS, o.pro), punct: pick(PUNCT, o.punct), face: pick(FACE, o.face), stk: pick(STK, o.stk), ask: pick(ASK, o.ask), deep: pick(DEEPS, o.deep), free: String(o.free || '').slice(0, 200) };
        if (lo || hi) { r.nMax = Math.max(lo, hi) || lo; r.nMin = Math.min(lo || r.nMax, r.nMax); }
        if (o.len === 'c') { const a = toInt(o.lMin, 1, 2000, 0), b = toInt(o.lMax, 1, 2000, 0); if (a || b) { r.len = 'c'; r.lMax = Math.max(a, b); r.lMin = Math.min(a || b, b || a); } }
        else r.len = pick(LENS, o.len);
        return r;
    }
    const lenRange = (g) => { if (g.len === 'c') return [g.lMin, g.lMax]; const x = LENS.find((y) => y[0] === g.len); return x && x[2] ? [x[2], x[3]] : null; };
    const nLabel = (g) => !g.nMax ? '默认（1~4 条）' : g.nMin === g.nMax ? '只发 ' + g.nMax + ' 条' : g.nMin + '~' + g.nMax + ' 条';
    const lLabel = (g) => { if (g.len === 'c') return g.lMin === g.lMax ? '约 ' + g.lMax + ' 字' : g.lMin + '~' + g.lMax + ' 字'; if (g.len === 'auto') return '默认'; return (lab(LENS, g.len).split('：')[1] || '默认'); };


    /* ---------- 深聊：我发了长段 / 认真的问题时，这一次让 TA 写长 ---------- */
    const deepMap = {};
    const HEAVYRX = /(不想活|想死|自杀|轻生|结束生命|自残|割腕|伤害自己|活不下去|不想存在|想消失|活着没意思|不想再醒来|撑不下去|撑不住了)/;
    const MOODRX = /(好累|太累|心累|累死|累了|烦死|好烦|心烦|烦躁|难受|难过|伤心|崩溃|压抑|委屈|想哭|哭了|哭过|失眠|睡不着|不开心|不太开心|心情不好|心情很差|低落|消极|没意思|好丧|emo|孤独|寂寞|焦虑|害怕|绝望|扛不住|不想说话|不想动|没力气|没劲)/i;
    const COLDRX = /^(嗯+|哦+|噢|行|好吧|好的?|随便|算了|没事|无所谓|还好|不知道|呵呵|哈哈|……+|\.{2,})[。.!！~～\s]*$/;
    const DEEP_ASK = /(深聊|deep ?talk|小作文|展开说|详细说|多说点|说长一点|长一点说|认真聊|好好聊|好好说说|认真说说)/i;
    const DEEP_KW = /(你觉得|你怎么看|你怎么想|想和你聊聊|想跟你聊聊|陪我聊聊|心里话|为什么|究竟|到底|意义|自我保护|安全感|被抛弃|患得患失|纠结|矛盾|迷茫|孤独|焦虑|害怕失去|在意|心理|关系|难受|崩溃|压抑|想不通|值不值)/;
    // 返回：'heavy'（说了不想活之类）/ 'mood'（情绪低落、有心事）/ 'deep'（认真聊、长段）/ false
    function isDeep(c, msg) {
        try {
            if (!c || cfg(c).deep === 'off') return false;
            msg = String(msg || '').trim(); if (!msg) return false;
            if (/^[（(]/.test(msg) || /^\[(?:语音|voice|表情|图片|转账|红包|引用|撤回)/i.test(msg) || /主动给我发|你有一阵子没说话|请你主动/.test(msg)) return false;   // 系统自己发起的、不是我写的
            const len = msg.replace(/\s+/g, '').length;
            if (HEAVYRX.test(msg)) return 'heavy';
            if (MOODRX.test(msg) && !(/哈哈|笑死|嘻嘻|hhh/i.test(msg) && len < 12)) return 'mood';
            if (DEEP_ASK.test(msg)) return 'deep';
            if (len >= 100) return 'deep';
            if (len >= 40 && DEEP_KW.test(msg)) return 'deep';
            const hr = new Date().getHours();
            if (hr < 5 && len >= 20) return 'mood';   // 凌晨还在认真打字
            // 比平时明显变短 / 变冷淡
            const H = ((c && c.chatHistory) || []).filter((m) => m && m.role === 'user' && !m.rej && !/^\[(?:语音|图片|表情包|转账|红包)/.test(String(m.content || '')));
            if (H.length && String(H[H.length - 1].content) === msg) H.pop();
            if (H.length >= 14 && COLDRX.test(msg)) {
                const base = H.slice(-30), ab = base.reduce((s, m) => s + String(m.content || '').length, 0) / base.length;
                if (ab >= 10 && len <= ab * 0.35) return 'mood';
            }
            return false;
        } catch (e) { return false; }
    }
    function eff(c) {   // 实际生效的设置：深聊时把条数、字数放宽
        const g = cfg(c);
        if (!(c && deepMap[c.id])) return g;
        const d = Object.assign({}, g);
        d.nMax = Math.max(g.nMax || 0, 6); d.nMin = Math.min(Math.max(g.nMin || 0, 3), d.nMax);
        d.len = 'c'; d.lMin = deepMap[c.id] === 'heavy' ? 40 : 60; d.lMax = deepMap[c.id] === 'heavy' ? 120 : 160;
        if (deepMap[c.id] === 'heavy') d.nMax = Math.max(g.nMax || 0, 5), d.nMin = Math.min(Math.max(g.nMin || 0, 3), d.nMax);
        return d;
    }
    function noVibe(c) { try { const g = cfg(c); return !!((c && deepMap[c.id]) || g.nMax || g.len !== 'auto'); } catch (e) { return false; } }

    /* ---------- 提示词 ---------- */
    function splitHint(c) {   // 没改过条数（也不是深聊）就返回 null，script.js 继续用原来的 SPLIT_HINT
        const g = eff(c); if (!g.nMax) return null;
        const how = g.nMin === g.nMax ? '固定拆成 ' + g.nMax + ' 条' : '拆成 ' + g.nMin + '~' + g.nMax + ' 条';
        return '\n\n【聊天格式】你正在用微信和我聊天。像真人发消息一样，每次回复' + how + '短消息，每条单独占一行（用换行分开），不要写成一大段，也不要出现空行。条数以这一句为准，不要多也不要少。';
    }
    function lines(g) {
        const L = [], r = lenRange(g);
        if (r) L.push('每条消息' + (g.len === 'xs' ? '很短，一般不超过 ' + r[1] + ' 个字' : '约 ' + r[0] + '~' + r[1] + ' 个字') + '（颜文字、表情包不计字数）');
        if (g.punct === 'loose') L.push('像真人在手机上打字：句末不加句号，少用逗号，想停顿就换行或空一格，偶尔用「～」「…」');
        if (g.punct === 'full') L.push('标点完整，句子规整');
        if (g.face === 'none') L.push('不用颜文字');
        if (g.face === 'low') L.push('颜文字很少用，大部分消息不带');
        if (g.face === 'high') L.push('多用颜文字和语气词（啊、呀、嘛、哦），情绪表达得更外露');
        if (g.stk === 'none') L.push('不发表情包');
        if (g.stk === 'low') L.push('表情包很少发，十条里最多一两次');
        if (g.stk === 'high') L.push('爱发表情包，情绪到了就用表情包回应');
        if (g.ask === 'passive') L.push('以回应我说的话为主，少主动追问、少抛新话题');
        if (g.ask === 'active') L.push('爱追问细节、爱抛新话题，让聊天一直有来有回');
        if (g.free) L.push(g.free);
        return L;
    }
    // v4.2.6：以前把每条要求写成「- xxx」清单放在提示词最末尾，模型会照着清单格式把它们当回复念出来（变成一个个「- 纯线上聊天…」气泡）。
    //   现在并成一段话，不用任何 - / 编号，并明确说明这是给 TA 的要求、不要复述。
    function prose(L) {
        const a = L.map((x) => String(x).replace(/^\s*(?:[-•·*]|\d{1,2}\s*[.、)）])\s*/gm, '').replace(/\s*\n+\s*/g, '；').replace(/[。；;\s]+$/, '')).filter(Boolean);
        return a.join('；') + '。（以上只是写给你的要求：照着做就好，不要复述、不要列出来、不要当成回复发给我。）';
    }
    function rule(c) {
        const L = lines(eff(c));
        return L.length ? '\n\n【线上回复习惯（我在聊天设置里定的，和上面的默认文风冲突时以这里为准）】\n' + prose(L) : '';
    }

    /* ---------- 放在提示词最末尾的硬性要求（压过「简短」「一两句」「本条很简短」这类默认规则） ---------- */
    const T_START = '\n\n【本次线上回复要求', T_END = '（以上是这次回复的最终要求，和前面任何「简短」「短句」「一两句」「少说」「不写长段」「本条的表达倾向」冲突时，以这里为准。）';
    const DEEP_TXT = {
        deep: '\n这一次是认真聊：我写得比较长，或者问的是需要你好好想一想的事，不是闲聊。请你认真、完整地回应——先接住我说的重点，再说出你自己的想法和判断，带上具体的细节、你自己的感受或一个小例子；可以写成一篇小作文，拆成几条消息发出来，每条是完整的一段话，有起承转合。保持你的人设、口癖和语气（高冷的人也会在认真的话题上多说几句），不要说教、不要写成报告、不要列清单。',
        mood: '\n这一次我看起来情绪不太好、或者心里有事想聊，你察觉到了。请你认真陪我：先接住我的情绪（用你自己的方式，别用「我理解你的感受」这类套话），再温柔地问我发生了什么，站在我这边，不急着给方案和建议清单；可以写成小作文，拆成几条消息发出来，每条是完整的一段话。完全按你的人设来：温柔的用细节，高冷的用笨拙但真的话和行动式的关心，傲娇的嘴硬但藏不住在意。不说教、不列清单。',
        heavy: '\n这一次我可能处在很糟的状态，甚至说了不想活之类的话。请你严肃对待，按你的人设、用最像你的方式认真陪我聊，不要敷衍、不要转移话题、不要讲大道理，也不要只丢一句「去找心理医生」就结束。具体：①先让我知道你在、你听见了、你在乎我；②不否定我的感受，但也不要说这个念头合理、是我的选择，或者「我不会劝你」；③用你的口吻认真问我现在的情况——只是想一想，还是已经想到怎么做了？现在安全吗？身边有没有人？不逼问；④陪我把最难受的那件事说出来，站在我这边；⑤温柔地让我想到身边能陪我的真人（朋友、家人），必要时建议我联系当地的紧急求助电话或心理援助热线，你可以陪着我一起；⑥不涉及任何自伤方式的细节，不把死亡写得浪漫，不替我做决定。这一次不要只发几个字，也不要写成一大段说教：按你的人设拆成几条，像真人认真说话。前面「共情安排」里「只用很短的几句、不写长段」这一条，这次以这里为准。'
    };
    const SELF_JUDGE = '如果你从我的话里感觉到我情绪低落、心里有事、或者想认真深聊（哪怕我没明说），就主动放下上面的条数和字数，认真写长回复（3~6 条，每条 60~160 字），可以先问一句怎么了；如果感觉到我有伤害自己的念头，认真陪着我、问问我现在安不安全、让我想到身边的真人，不要敷衍';
    function tail(c) {
        try {
            const g = eff(c), kind = (c && deepMap[c.id]) || '', L = lines(g), on = cfg(c).deep !== 'off';
            const split = typeof getBool === 'function' ? getBool('chatSplit', true) : true;
            const cnt = (split && g.nMax) ? (g.nMin === g.nMax ? '这次回复固定发 ' + g.nMax + ' 条消息，每条单独一行，不多不少' : '这次回复发 ' + g.nMin + '~' + g.nMax + ' 条消息，每条单独一行，不要少于 ' + g.nMin + ' 条') : '';
            if (cnt) L.unshift(cnt);
            if (lenRange(g)) L.push('字数不够就把细节、感受、你自己的想法再展开一点，不要用一两句话交差');
            if (on && !kind) L.push(SELF_JUDGE);
            if (!kind && !L.length) return '';
            const h = kind ? (DEEP_TXT[kind] || '') : '';
            return T_START + '（最高优先级）】' + h + (L.length ? '\n' + prose(L) : '') + '\n' + T_END;
        } catch (e) { return ''; }
    }

    /* ---------- 条数兜底：太多就把多出来的文字并进前一条；太少就按句子拆开 ---------- */
    const special = (s) => /[\[［【]\s*(?:语音|voice|表情|图片|转账|红包|引用|撤回|心声)/i.test(s);
    function fit(segs, c, partial) {
        try {
            const g = eff(c); if (!g.nMax || !segs || !segs.length) return segs;
            let a = segs.slice();
            let cap = g.nMax; if (!(c && deepMap[c.id]) && a.join('').length >= 220) cap = Math.max(cap, 8);   // 模型自己判断要认真聊、写得很长：不硬并回你设的条数
            while (a.length > cap) {
                let k = -1;
                for (let i = a.length - 1; i > 0; i--) if (!special(a[i]) && !special(a[i - 1])) { k = i; break; }
                if (k < 0) break;
                a.splice(k - 1, 2, a[k - 1] + ' ' + a[k]);
            }
            if (!partial && a.length < g.nMin) {
                let guard = 0;
                while (a.length < g.nMin && guard++ < 8) {
                    let bi = -1, bl = 0;
                    a.forEach((s, i) => { if (!special(s) && s.length > bl) { bl = s.length; bi = i; } });
                    if (bi < 0 || bl < 14) break;
                    let ps = a[bi].match(/[^。！？!?～~…\n]+[。！？!?～~…]*/g) || [];
                    if (ps.length < 2) ps = a[bi].match(/[^，,、；;。！？!?～~…\n]+[，,、；;。！？!?～~…]*/g) || [];   // 一整句拆不开，就按逗号拆
                    if (ps.length < 2) break;
                    const half = a[bi].length / 2; let acc = '', cut = 0;
                    for (let i = 0; i < ps.length - 1; i++) { acc += ps[i]; cut = i + 1; if (acc.length >= half) break; }
                    const x = ps.slice(0, cut).join('').trim().replace(/[，,、；;]+$/, ''), y = ps.slice(cut).join('').trim();
                    if (!x || !y) break;
                    a.splice(bi, 1, x, y);
                }
            }
            return a;
        } catch (e) { return segs; }
    }

    const pace = (c) => { const p = cfg(c).pace; return p === 'follow' ? null : p; };
    function proOk(c) { const p = cfg(c).pro; if (p === 'off') return false; if (p === 'less') return Math.random() < 0.33; return true; }

    /* ---------- 最近的实际情况（只读聊天记录） ---------- */
    function recent(c) {
        const H = (c && c.chatHistory) || [], rounds = []; let cur = null, lastTs = 0;
        H.forEach((m) => {
            if (!m || m.rej) return;
            if (m.role === 'user') { cur = null; return; }
            if (m.role !== 'assistant' || m.off === true) return;
            const t = m.ts || 0;
            if (!cur || (t && lastTs && t - lastTs > 60000)) { cur = { n: 0, ch: 0, tx: 0 }; rounds.push(cur); }
            lastTs = t; cur.n++;
            const s = String(m.content || '');
            if (!/^\[(?:语音|图片|表情包|转账|红包)/.test(s) && !m.face && !m.img) { cur.tx++; cur.ch += s.replace(/\s+/g, '').length; }
        });
        const r = rounds.slice(-20); if (!r.length) return '';
        const n = r.reduce((x, y) => x + y.n, 0), tx = r.reduce((x, y) => x + y.tx, 0), ch = r.reduce((x, y) => x + y.ch, 0);
        return '最近 ' + r.length + ' 轮：TA 平均每轮发 ' + (n / r.length).toFixed(1) + ' 条' + (tx ? '，每条约 ' + Math.round(ch / tx) + ' 字' : '') + '。';
    }

    /* ---------- 界面 ---------- */
    const CSS = '#onRepApp .or-card{background:var(--card-bg);border-radius:14px;padding:12px 14px;margin:0 0 10px;font-size:13.5px;line-height:1.7;color:var(--text-sub)}'
        + '#onRepApp .or-chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}'
        + '#onRepApp .or-chips button{border:.5px solid var(--border-color);background:var(--card-bg);color:var(--theme-dark);border-radius:999px;padding:8px 14px;font:inherit;font-size:13px;cursor:pointer}'
        + '#onRepApp .or-chips button:active{transform:scale(.96)}'
        + '#onRepApp .or-v{max-width:58%;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
        + '#onRepApp .cell-item{cursor:pointer}'
        + '#onRepEntry .cell-item{cursor:pointer}';
    function curChar() { const id = typeof currentChatCharId !== 'undefined' ? currentChatCharId : null; return id ? getChar(id) : null; }
    function summary(c) {
        const g = cfg(c), p = [];
        if (g.nMax) p.push(nLabel(g)); if (g.len !== 'auto') p.push(lLabel(g));
        ['pace', 'pro', 'punct', 'face', 'stk', 'ask'].forEach((k) => { if (g[k] !== 'auto' && g[k] !== 'follow') p.push('+'); });
        const extra = p.filter((x) => x === '+').length; const main = p.filter((x) => x !== '+');
        if (g.free) main.push('自定义');
        return main.length || extra ? main.join(' · ') + (extra ? (main.length ? ' · ' : '') + extra + ' 项设置' : '') : '默认';
    }
    function buildEntry() {
        const app = $('chatDetailApp'); if (!app || $('onRepEntry')) return;
        const sc = app.querySelector('.scroll-area'); if (!sc) return;
        if (!$('onRepCss')) { const st = document.createElement('style'); st.id = 'onRepCss'; st.textContent = CSS; document.head.appendChild(st); }
        const box = document.createElement('div'); box.id = 'onRepEntry'; box.setAttribute('data-t', 'chat'); box.style.order = 35;
        box.innerHTML = '<p class="section-title">线上回复习惯</p><div class="cell-group"><div class="cell-item" id="onRepGo"><span>条数 · 长度 · 频率 · 语气</span><span style="display:flex;align-items:center;gap:6px"><span class="cell-value" id="onRepSum"></span><span class="cell-arrow">›</span></span></div></div><p class="hint-line">让 TA 每次回几条、每条多长、多久回一条、会不会主动找你，都可以单独为这个角色定。</p>';
        sc.appendChild(box); $('onRepGo').onclick = openPage;
        refreshEntry();
    }
    function refreshEntry() { const c = curChar(), s = $('onRepSum'); if (s && c) s.textContent = summary(c); }
    function ensurePage() {
        let p = $('onRepApp'); if (p) return p;
        p = document.createElement('div'); p.id = 'onRepApp'; p.className = 'app-screen hidden';
        p.innerHTML = '<div class="app-header"><button id="onRepBack">‹ 返回</button><span>线上回复习惯</span><span></span></div><div class="scroll-area padded" id="onRepBody"></div>';
        const host = $('chatDetailApp'); (host ? host.parentNode : document.body).appendChild(p);
        try { if (typeof allApps !== 'undefined' && allApps.indexOf('onRep') < 0) allApps.push('onRep'); } catch (e) { }
        $('onRepBack').onclick = () => { openApp('chatDetail'); setTimeout(refreshEntry, 30); };
        return p;
    }
    function openPage() { ensurePage(); renderPage(); openApp('onRep'); }
    function row(k, name, val) { return '<div class="cell-item" data-k="' + k + '"><span>' + name + '</span><span style="display:flex;align-items:center;gap:6px"><span class="cell-value or-v">' + val + '</span><span class="cell-arrow">›</span></span></div>'; }
    function renderPage() {
        const c = curChar(), b = $('onRepBody'); if (!c || !b) return;
        const g = cfg(c), rc = recent(c);
        let h = '<div class="or-card">' + (rc || '还没有 TA 的回复记录。') + '<br>设置只影响线上聊天里之后的新回复，已有的不会被改。</div>';
        if (typeof getBool === 'function' && !getBool('chatSplit', true)) h += '<div class="or-card">提示：设置里的「分段连发」现在是关着的，TA 每次只会发一条，所以「条数」暂时不会生效。</div>';
        h += '<p class="section-title">一键套用</p><div class="or-chips">' + PRESETS.map((p, i) => '<button data-p="' + i + '">' + p[0] + '</button>').join('') + '</div>';
        h += '<p class="section-title">每次回复</p><div class="cell-group">' + row('n', '一次回几条', nLabel(g)) + row('len', '每条多长', lLabel(g)) + row('deep', '深聊时写长段', lab(DEEPS, g.deep).split('：')[0]) + '</div><p class="hint-line">深聊：你发了一大段、问了需要认真想的问题、写了「深聊 / 小作文 / 展开说」，或者 TA 察觉到你情绪低落（说了累、烦、难受，凌晨还在聊，比平时明显变冷淡），这一次 TA 会按人设写 3~6 条、每条 60~160 字的长回复，不受上面条数和字数的限制；你说了不想活之类的话，TA 也会认真长聊（会问你现在安不安全、让你想到身边的人）。日常闲聊仍按上面的设置。</p>';
        h += '<p class="section-title">频率</p><div class="cell-group">' + row('pace', '气泡之间的间隔', lab(PACES, g.pace).replace('跟随设置里的全局选项', '跟随全局')) + row('pro', '主动找我', lab(PROS, g.pro).replace('跟随设置里的全局选项', '跟随全局').replace(/（.*）/, '')) + '</div>';
        h += '<p class="hint-line">「主动找我」只能比设置里的全局更少；想更频繁，请在 设置 里把主动消息的间隔调短。</p>';
        h += '<p class="section-title">说话习惯</p><div class="cell-group">' + row('punct', '标点', lab(PUNCT, g.punct).replace(/：.*/, '')) + row('face', '颜文字与语气词', lab(FACE, g.face)) + row('stk', '表情包', lab(STK, g.stk)) + row('ask', '追问与话题', lab(ASK, g.ask).replace(/，.*/, '')) + row('free', '再补一句要求', g.free ? g.free : '未填') + '</div>';
        h += '<p class="hint-line">这些都是写给 TA 的要求，模型不一定每次都做得刚刚好。条数会在本地再兜底一次：发多了会合并，发少了会按句子拆开。</p>';
        h += '<div class="cell-group"><div class="cell-item" data-k="all"><span>把这套设置用到所有角色</span><span class="cell-arrow">›</span></div><div class="cell-item danger-cell" data-k="reset"><span>全部恢复默认</span></div></div>';
        b.innerHTML = h;
    }
    async function save(mut) {
        const c = curChar(); if (!c) return;
        const cs = getChars(), cc = cs.find((x) => x.id === c.id); if (!cc) return;
        const o = Object.assign({}, cc.onRep || {}); mut(o); cc.onRep = o;
        if (saveChars(cs) === false) return;
        renderPage(); refreshEntry();
    }
    const opts = (list) => list.map((x) => ({ label: x[1], v: x[0] })).concat([{ label: '取消', v: null }]);
    async function onRow(k) {
        const c = curChar(); if (!c) return; const g = cfg(c);
        if (k === 'n') {
            const v = await uiChoose('TA 每次回复发几条消息？', NS.map((x) => ({ label: x[1], v: x[0] })).concat([{ label: '自定义…', v: 'c' }, { label: '取消', v: null }])); if (!v) return;
            if (v === 'c') {
                const s = await uiPrompt('最少几条、最多几条？（1~12，例如 2-4，只写一个数字就是固定条数）', g.nMax ? (g.nMin === g.nMax ? String(g.nMax) : g.nMin + '-' + g.nMax) : '', { placeholder: '例如 2-4' }); if (s === null || s === undefined) return;
                const m = String(s).match(/\d+/g) || []; const a = toInt(m[0], 1, 12, 0), z = toInt(m[1] || m[0], 1, 12, 0);
                if (!a || !z) { uiAlert('请填 1~12 的数字，例如 2-4'); return; }
                await save((o) => { o.nMin = Math.min(a, z); o.nMax = Math.max(a, z); });
            } else { const x = NS.find((y) => y[0] === v); await save((o) => { o.nMin = x[2]; o.nMax = x[3]; }); }
        } else if (k === 'len') {
            const v = await uiChoose('TA 每条消息大概写多少字？', LENS.map((x) => ({ label: x[1], v: x[0] })).concat([{ label: '自定义字数…', v: 'c' }, { label: '取消', v: null }])); if (!v) return;
            if (v === 'c') {
                const s = await uiPrompt('每条大约多少字？（例如 15-40，只写一个数字就是大约这么多）', '', { placeholder: '例如 15-40' }); if (s === null || s === undefined) return;
                const m = String(s).match(/\d+/g) || []; const a = toInt(m[0], 1, 2000, 0), z = toInt(m[1] || m[0], 1, 2000, 0);
                if (!a || !z) { uiAlert('请填数字，例如 15-40'); return; }
                await save((o) => { o.len = 'c'; o.lMin = Math.min(a, z); o.lMax = Math.max(a, z); });
            } else await save((o) => { o.len = v; });
        } else if (k === 'free') {
            const s = await uiPrompt('再给 TA 补一句线上聊天的要求（留空 = 不要）：', g.free, { placeholder: '例如：生气的时候回得很短，开心的时候多发几条' }); if (s === null || s === undefined) return;
            await save((o) => { o.free = String(s).trim().slice(0, 200); });
        } else if (k === 'all') {
            if (!(await uiConfirm('把「' + c.name + '」现在这套线上回复习惯用到所有角色？（会覆盖他们各自的设置）'))) return;
            const cs = getChars(), me = cs.find((x) => x.id === c.id), src = Object.assign({}, me && me.onRep || {});
            cs.forEach((x) => { x.onRep = Object.assign({}, src); }); if (saveChars(cs) !== false) uiAlert('已用到所有角色', 1500);
        } else if (k === 'reset') {
            if (!(await uiConfirm('把这个角色的线上回复习惯全部恢复默认？'))) return;
            await save((o) => { Object.keys(o).forEach((x) => delete o[x]); });
        } else {
            const T = { pace: ['气泡之间隔多久出来？', PACES], pro: ['TA 主动来找你的频率', PROS], punct: ['标点风格', PUNCT], face: ['颜文字与语气词', FACE], stk: ['表情包', STK], ask: ['追问与话题', ASK], deep: ['深聊时写长段', DEEPS] }[k]; if (!T) return;
            const v = await uiChoose(T[0], opts(T[1])); if (!v) return;
            await save((o) => { o[k] = v; });
        }
    }
    document.addEventListener('click', (e) => {
        const body = e.target.closest && e.target.closest('#onRepBody'); if (!body) return;
        const p = e.target.closest('[data-p]'), r = e.target.closest('[data-k]');
        if (p) { const pr = PRESETS[+p.dataset.p]; save((o) => { Object.keys(o).forEach((x) => delete o[x]); Object.assign(o, pr[1]); }).then(() => uiAlert('已套用：' + pr[0], 1600)); }
        else if (r) onRow(r.dataset.k);
    });
    const app = $('chatDetailApp');
    if (app) {
        new MutationObserver(() => { if (!app.classList.contains('hidden')) { buildEntry(); refreshEntry(); } }).observe(app, { attributes: true, attributeFilter: ['class'] });
        if (!app.classList.contains('hidden')) { buildEntry(); refreshEntry(); }
    }
    /* ---------- 挂在 buildChatMessages 最外层：先判断这次是不是深聊，再把硬性要求放到提示词最末尾 ---------- */
    function install() {
        try {
            const old = window.buildChatMessages;
            if (typeof old !== 'function' || old.__onrep) return;
            const nf = function (userMessage, useHistory, charId, opts) {
                let c = null;
                try {
                    if (opts && opts.chat) {
                        const id = charId || (typeof getActiveCharId === 'function' ? getActiveCharId() : null);
                        c = id && typeof getChar === 'function' ? getChar(id) : null;
                        if (c) deepMap[c.id] = isDeep(c, userMessage);
                    }
                } catch (e) { c = null; }
                const r = old.apply(this, arguments);
                try {
                    if (c && opts && opts.chat && !(typeof isOffline === 'function' && isOffline(c)) && r && r[0] && r[0].role === 'system') {
                        let s = String(r[0].content || '');
                        const i = s.indexOf(T_START);
                        if (i >= 0) { const j = s.indexOf(T_END, i); s = s.slice(0, i) + (j >= 0 ? s.slice(j + T_END.length) : ''); }   // 被别的模块排到后面了：拿出来重新放到最末尾
                        const x = tail(c); if (x) s += x;
                        r[0].content = s;
                    }
                } catch (e) { }
                return r;
            };
            nf.__onrep = 1; window.buildChatMessages = nf;
        } catch (e) { }
    }
    install(); setTimeout(install, 1200); setTimeout(install, 3500);

    window.XOnRep = { noVibe: noVibe, tail: tail, isDeep: isDeep, splitHint: splitHint, rule: rule, fit: fit, pace: pace, proOk: proOk, cfg: cfg, summary: summary };
})();
