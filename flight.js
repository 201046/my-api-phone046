/* 飞行棋：人设驱动的角色棋局、独立存档与历史回忆 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const KEY = 'xsj_flight_v1';
  let state = null, busy = false, tab = 'game', forceHome = false, parentGame = false;
  function charId() { return typeof getActiveCharId === 'function' ? getActiveCharId() : ''; }
  function charObj() { return typeof getChar === 'function' ? getChar(charId()) : null; }
  function charName() { const c = charObj(); return c && c.name || 'TA'; }
  function readStore() {
    const c = charObj();
    if (c && typeof lifeOf === 'function') {
      const L = lifeOf(c); L.flight = L.flight || { current: null, history: [], memories: [], longMemories: [], loveHistory: [] };
      normalizeStore(L.flight); return L.flight;
    }
    try { const all = JSON.parse(localStorage.getItem(KEY) || '{}'); const d=all[charId()] || {current:null,history:[],memories:[],longMemories:[],loveHistory:[]}; normalizeStore(d); return d; } catch (_) { return {current:null,history:[],memories:[],longMemories:[],loveHistory:[]}; }
  }
  function writeStore(mutator) {
    const id = charId(); if (!id) return;
    if (typeof lifeUpdate === 'function' && typeof getChar === 'function' && getChar(id)) {
      lifeUpdate(id, L => { L.flight = L.flight || {current:null,history:[],memories:[],longMemories:[],loveHistory:[]}; normalizeStore(L.flight); mutator(L.flight); normalizeStore(L.flight); });
    } else {
      let all = {}; try { all = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (_) {}
      all[id] = all[id] || {current:null,history:[],memories:[],longMemories:[],loveHistory:[]}; normalizeStore(all[id]); mutator(all[id]); normalizeStore(all[id]);
      try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (_) {}
    }
  }
  function normalizeStore(d) {
    d.current = d.current || null;
    ['history','memories','longMemories','loveHistory'].forEach(k => { if (!Array.isArray(d[k])) d[k]=[]; });
    d.history=d.history.slice(0,100); d.memories=d.memories.slice(-100); d.longMemories=d.longMemories.slice(-60); d.loveHistory=d.loveHistory.slice(0,200);
    return d;
  }
  // Short-term memory = this game's recent turns. Long-term memory = durable, reusable facts/events per character.
  function saveLongMemory(text, kind, source, priority) {
    text=String(text||'').trim().slice(0,260); if(!text)return;
    const id=charId(); if(!id)return;
    writeStore(d=>{
      d.longMemories=d.longMemories||[];
      const norm=text.toLowerCase().replace(/[\s，。！？,.!?]/g,'');
      const existing=d.longMemories.find(m=>String(m.text||'').toLowerCase().replace(/[\s，。！？,.!?]/g,'')===norm);
      if(existing){existing.ts=Date.now();existing.priority=Math.max(existing.priority||1,priority||1);return;}
      d.longMemories.unshift({id:'lm_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,6),ts:Date.now(),text,kind:kind||'共同经历',source:source||'flight',priority:priority||1});
      d.longMemories=d.longMemories.slice(0,60);
    });
  }
  function rememberTask(task, answer, reply) {
    const a=String(answer||'').trim();
    // Long-term memory should preserve durable preferences/commitments, not promote every casual answer into a permanent fact.
    const durable=/(我(?:一直|平时|真的|最)?(?:喜欢|讨厌|不喜欢|害怕|在意|希望|想要|更愿意)|以后|下次|记住|别再|不要再|我们约好|约定|对我来说很重要|我的习惯是|我通常会)/.test(a);
    if(durable && a.length>=4) saveLongMemory('user 在「'+task.title+'」中表达的偏好/约定（原话摘要）：'+a.slice(0,170),'偏好与约定','love-task',3);
    if(reply && /(约定|记住|喜欢|讨厌|害怕|想要|希望|以后|下次|重要|不喜欢|别再|不要|承诺)/.test(reply)) saveLongMemory(charName()+' 在「'+task.title+'」之后的重要回应：'+String(reply).slice(0,170),'角色回应','love-task',2);
    saveLongMemory('共同完成了恋爱飞行器任务「'+task.title+'」','共同经历','love-task',1);
  }
  function stamp(ts) { try { return new Date(ts).toLocaleString(undefined,{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}); } catch (_) { return ''; } }
  function createGame() {
    const now = Date.now();
    return { id:'fl_'+now.toString(36), startedAt:now, updatedAt:now, endedAt:0, status:'playing', turn:'user', user:[-1,-1,-1,-1], ai:[-1,-1,-1,-1], userFinished:0, aiFinished:0, rolls:0, rounds:0, log:[], memory:[], lastEvent:'刚刚开局', winner:'', charName:charName() };
  }
  function activeGame() { const d=readStore(); return d.current && d.current.status==='playing' ? d.current : null; }
  function tokenCount(arr) { return arr.filter(n=>n>=40).length; }
  function progressText(p) { return p < 0 ? '停在机场' : p >= 40 ? '已抵达终点' : '已前进 '+p+' 格'; }
  const LOVE_TASKS = [
    {id:'warm',category:'温柔时刻',title:'今天的一个小小感谢',desc:'各自说一件今天想感谢对方的事。可以很小，不需要煽情。',kind:'talk'},
    {id:'memory',category:'共同回忆',title:'把回忆拼起来',desc:'一起回忆一次让你们印象深刻的聊天或经历，再补充一个当时没说出口的想法。',kind:'memory'},
    {id:'choice',category:'默契挑战',title:'如果现在可以瞬移',desc:'各自选一个现在最想一起去的地方，说说到了那里第一件想做的事。',kind:'choice'},
    {id:'care',category:'日常关心',title:'今天的心情天气',desc:'用天气形容自己现在的心情，再说说对方可以怎样陪伴你。',kind:'care'},
    {id:'promise',category:'小小约定',title:'一个能做到的小约定',desc:'一起定一个轻松、具体、可完成的小约定；不需要昂贵礼物，也不强迫任何人。',kind:'promise'},
    {id:'silly',category:'轻松玩闹',title:'二选一默契题',desc:'你们轮流出一道有趣的二选一问题，猜猜对方会选什么，并聊聊理由。',kind:'play'},
    {id:'compliment',category:'夸夸任务',title:'说出一个具体优点',desc:'给对方一个具体的夸奖，最好带上真实的小例子，而不是只说“你很好”。',kind:'compliment'},
    {id:'future',category:'未来想象',title:'我们的一天',desc:'一起想象未来某个普通的一天：醒来后、白天和睡前会发生什么。',kind:'future'}
  ];
  function loveStore(){const d=readStore();d.loveHistory=Array.isArray(d.loveHistory)?d.loveHistory:[];return d;}
  function renderLoveMode(){
    if(view)parentGame=true;leaveGame();loveViewGeneration++;
    if(window.FlightLove&&window.FlightLove.hub){window.FlightLove.hub();return;}
    const root=$('flightRoot');if(!root)return;const d=loveStore();const history=d.loveHistory||[];
    root.innerHTML='<div class="fl-page-head"><button class="fl-back" id="flLoveBack">‹ 返回飞行棋</button><h2>恋爱飞行器</h2><p>不是考试，也没有标准答案。选一个小任务，一起完成就好。</p></div><section class="fl-love-intro"><span>✦ TWO PEOPLE, ONE LITTLE JOURNEY</span><p>任务会根据你们选择的角色生成回应。你们可以认真回答，也可以开玩笑、跳过不想做的题目。</p></section><div class="fl-love-cats"><button class="active" data-love-cat="全部">全部</button><button data-love-cat="温柔时刻">温柔</button><button data-love-cat="默契挑战">默契</button><button data-love-cat="共同回忆">回忆</button><button data-love-cat="轻松玩闹">玩闹</button></div><div class="fl-love-task-list" id="flLoveList">'+LOVE_TASKS.map(loveTaskCard).join('')+'</div><div class="fl-section"><div class="fl-section-head"><b>你们完成过的小任务</b><span>'+history.length+' 次</span></div>'+(history.length?history.slice(0,5).map(h=>'<div class="fl-memory-row"><small>'+esc(stamp(h.ts))+'</small><p>'+esc(h.title)+'</p>'+(h.answer?'<p>你的分享：'+esc(h.answer.slice(0,180))+'</p>':'')+(h.charReply?'<p>'+esc(h.charName||charName())+'：'+esc(h.charReply.slice(0,180))+'</p>':'')+'<span>'+esc(h.status==='done'?'已完成':'已跳过')+' · '+esc(h.charName||charName())+'</span></div>').join(''):'<div class="fl-history-empty">还没有完成记录，挑一个轻松的任务开始吧。</div>')+'</div>';
    $('flLoveBack').onclick=goParent;
    root.querySelectorAll('[data-love-cat]').forEach(b=>b.onclick=()=>{root.querySelectorAll('[data-love-cat]').forEach(x=>x.classList.toggle('active',x===b));const cat=b.dataset.loveCat;const tasks=cat==='全部'?LOVE_TASKS:LOVE_TASKS.filter(t=>t.category===cat);$('flLoveList').innerHTML=tasks.map(loveTaskCard).join('');bindLoveTasks();});bindLoveTasks();
  }
  function loveTaskCard(t){return '<article class="fl-love-card"><div class="fl-love-card-top"><span>'+esc(t.category)+'</span><span>双人任务</span></div><h3>'+esc(t.title)+'</h3><p>'+esc(t.desc)+'</p><button class="fl-primary" data-love-start="'+esc(t.id)+'">一起开始</button></article>';}
  function bindLoveTasks(){document.querySelectorAll('[data-love-start]').forEach(b=>b.onclick=()=>startLoveTask(b.dataset.loveStart));}
  let taskSaving = false;
  let loveViewGeneration = 0;
  function startLoveTask(id){const task=LOVE_TASKS.find(t=>t.id===id);if(!task)return;taskSaving=false;const root=$('flightRoot');if(!root)return;leaveGame();const viewGeneration=++loveViewGeneration;
    root.innerHTML='<div class="fl-page-head"><button class="fl-back" id="flTaskBack">‹ 返回任务列表</button><h2>'+esc(task.title)+'</h2><p>'+esc(task.category)+' · 和 '+esc(charName())+' 一起完成</p></div><section class="fl-love-active"><div class="fl-love-stamp">✦</div><h3>'+esc(task.title)+'</h3><p>'+esc(task.desc)+'</p><div class="fl-love-prompt" id="flLovePrompt">'+esc(charName())+' 正在想怎么回应这个任务……</div><label class="fl-love-label" for="flLoveAnswer">你的回答 / 想法</label><textarea id="flLoveAnswer" rows="3" maxlength="800" placeholder="写下你的想法，也可以先听听 TA 怎么说"></textarea><div class="fl-actions"><button class="fl-primary" id="flLoveSubmit">发送并完成</button><button class="fl-secondary" id="flLoveSkip">先跳过</button></div></section>';
    $('flTaskBack').onclick=renderLoveMode;$('flLoveSkip').onclick=()=>saveLoveTask(task,'skipped','');
    const d=readStore();
    const long=(d.longMemories||[]).slice(0,12).map(m=>'['+(m.kind||'记忆')+'] '+m.text).join('\n')||'暂无长期记忆';
    const recent=(d.loveHistory||[]).slice(0,6).map(h=>h.title+'（'+(h.status==='done'?'已完成':'跳过')+(h.answer?'；user分享：'+h.answer.slice(0,90):'')+(h.charReply?'；角色回应：'+h.charReply.slice(0,90):'')+'）').join('；')||'暂无近期任务记录';
    const short=(d.memories||[]).slice(-8).map(m=>(m.event||'共同事件')+'：'+m.text).join('\n')||'暂无近期共同事件';
    const prompt='你和 user 正在体验小手机中的「恋爱飞行器」双人小任务。人设优先级最高：必须服从系统提供的角色卡、世界书、关系设定、说话习惯、价值观和禁忌；不擅自改变性格、关系或身份，不假设 user 的性别或现实经历。不要为了情绪价值强行撒娇、告白、吃醋或过度亲密；主动性必须符合这个角色本人的风格。\n【长期记忆（可能有旧信息；不确定时先询问，不得当成事实）】\n'+long+'\n【短期记忆：最近任务和互动】\n'+recent+'\n【最近共同事件】\n'+short+'\n【当前任务】'+task.title+'：'+task.desc+'\n请以角色本人自然的语气主动开场，2-4句。要对前情有具体承接，避免机械复述记忆或套用统一恋爱模板。保持可选择、不施压，不替 user 做决定。';
    personaLine(prompt).then(line=>{if(viewGeneration!==loveViewGeneration)return;const el=$('flLovePrompt');if(el)el.textContent=line||'可以从你愿意分享的一小件事开始，不用想得太复杂。';}).catch(()=>{if(viewGeneration!==loveViewGeneration)return;const el=$('flLovePrompt');if(el)el.textContent='可以从你愿意分享的一小件事开始，不用想得太复杂。';});
    $('flLoveSubmit').onclick=()=>{if(taskSaving)return;saveLoveTask(task,'done',$('flLoveAnswer').value.trim());};
  }
  async function saveLoveTask(task,status,answer){if(taskSaving)return;const viewGeneration=loveViewGeneration;taskSaving=true;const submit=$('flLoveSubmit');if(submit)submit.disabled=true;const skip=$('flLoveSkip');if(skip)skip.disabled=true;const root=$('flightRoot');const entry={id:'love_'+Date.now().toString(36),ts:Date.now(),taskId:task.id,title:task.title,category:task.category,status,answer:String(answer||'').slice(0,800),charName:charName()};writeStore(d=>{d.loveHistory=d.loveHistory||[];d.loveHistory.unshift(entry);d.loveHistory=d.loveHistory.slice(0,200);d.memories=d.memories||[];if(status==='done')d.memories.push({ts:entry.ts,text:'一起完成恋爱飞行器任务「'+task.title+'」'+(answer?'；user分享：'+entry.answer.slice(0,120):''),event:'双人小任务',gameId:entry.id});d.memories=d.memories.slice(-100);});
    let charReply='';
    if(status==='done'&&answer){const line=await personaLine('user 完成了双人小任务「'+task.title+'」，并分享了：“'+answer+'”。请具体回应其真实内容，严格遵循你的角色卡、世界书、关系和说话习惯。不要强行煽情、不要擅自承诺 user 没有答应的事，也不要重复原话。回应后可以自然追问一个相关的小问题。');charReply=line||'';if(line)writeStore(d=>{d.loveHistory=d.loveHistory||[];const h=d.loveHistory.find(x=>x.id===entry.id);if(h)h.charReply=line;d.memories=d.memories||[];d.memories.push({ts:Date.now(),text:'完成「'+task.title+'」后，'+charName()+'说：'+line.slice(0,200),event:'双人小任务回应',gameId:entry.id});d.memories=d.memories.slice(-100);});}
    if(status==='done') rememberTask(task,answer,charReply);
    taskSaving=false;
    if(viewGeneration===loveViewGeneration)renderLoveMode();
  }
  function historyRows(rows) { if(!rows.length)return '<div class="fl-history-empty">还没有历史棋局，第一场就从现在开始吧。</div>';return rows.map(h=>'<button class="fl-history-row" data-hid="'+esc(h.id)+'"><span class="fl-history-symbol">'+(h.winner==='user'?'胜':h.winner==='ai'?'惜':'棋')+'</span><span><b>'+esc(h.summary||'飞行棋对局')+'</b><small>'+esc(stamp(h.startedAt))+' · '+esc(h.rounds||0)+' 回合</small></span><strong>'+(h.winner==='user'?'你赢了':h.winner==='ai'?'TA 赢了':'已结束')+' ›</strong></button>').join(''); }
  function legalTokens(arr, roll) { const out=[];arr.forEach((p,i)=>{if(p>=40)return;if(p<0&&roll===6)out.push(i);else if(p>=0&&p+roll<=40)out.push(i);});return out; }
  function movePiece(side,index,roll) {
    const arr=state[side]; let old=arr[index];
    if(old<0&&roll===6)arr[index]=0;else if(old>=0)arr[index]=Math.min(40,old+roll);
    const now=arr[index]; let note=(side==='user'?'你':'TA')+'的第'+(index+1)+'架飞机'+(old<0?'起飞了！':'前进了 '+roll+' 格。');
    if(now===40){if(side==='user')state.userFinished++;else state.aiFinished++;note+=' 这架飞机抵达终点！';}
    if(now>=0&&now<40){const pos=(now+(side==='ai'?20:0))%40;const other=side==='user'?'ai':'user';state[other].forEach((p,i)=>{if(p>=0&&p<40&&((p+(other==='ai'?20:0))%40)===pos&&pos%5!==0){state[other][i]=-1;note+=' 撞到了'+(other==='ai'?'TA':'你')+'的第'+(i+1)+'架飞机！';}});if([7,13,17,23,27,33,37].includes(pos)){const events={7:'停在了「悄悄话格」',13:'触发了「再来一局的约定格」',17:'停在了「夸夸格」',23:'触发了「小小挑战格」',27:'停在了「回忆格」',33:'触发了「交换心情格」',37:'停在了「终点冲刺格」'};note+=' '+events[pos]+'。';state.memory=state.memory||[];state.memory.push({ts:Date.now(),text:events[pos],event:'特殊格'});}}
    state.rounds++;return note;
  }
  async function personaLine(task) {
    if(typeof callPersona!=='function'||typeof API_KEY==='undefined'||!API_KEY)return '';
    const c=charObj(); if(!c)return '';
    const recent=((state&&state.log)||[]).slice(-10).map(e=>(e.who==='user'?'user':e.who==='ai'?'char':'system')+': '+e.text).join('\n');
    const store=readStore();
    const memories=(store.memories||[]).slice(-12).map(m=>m.text).join('；')||'暂无近期共同事件';
    const long=(store.longMemories||[]).slice().sort((a,b)=>(b.priority||1)-(a.priority||1)||(b.ts||0)-(a.ts||0)).slice(0,12).map(m=>'['+(m.kind||'记忆')+'；重要度'+(m.priority||1)+'] '+m.text).join('\n')||'暂无长期记忆';
    const instruction='你正在与 user 玩飞行棋。人设优先级最高：必须遵循系统提供的角色卡、世界书、既有关系、称呼、价值观、说话方式和禁忌。不得为了互动感而强行撒娇、告白、吃醋或变得过度热情；允许的主动性、玩笑、耍赖和挑衅必须符合角色性格。不要把记忆中的推测当事实，不要声称棋盘上没发生的事，不得修改规则/点数/胜负。优先回应当前情境和 user 的具体话，回复1-3句，避免旁白堆砌。\n【短期记忆：本局近期对话与事件】\n'+recent+'\n【长期记忆：值得跨局保留的共同经历/偏好/约定】\n'+long+'\n【近期共同事件】'+memories+'\n【棋局摘要】'+(state?('你：'+state.user.map((p,i)=>'飞机'+(i+1)+'='+progressText(p)).join('，')+'；'+charName()+'：'+state.ai.map((p,i)=>'飞机'+(i+1)+'='+progressText(p)).join('，')+'；当前事件：'+state.lastEvent):'')+'\n【本次情境】'+task;
    try { return String(await callPersona(charId(),instruction,0.95)||'').trim().replace(/^['"「]|['"」]$/g,''); } catch(e) { return ''; }
  }
  function fallbackLine(note) { const c=charObj();const p=(c&&(c.persona||c.description||c.personality)||'').toLowerCase();if(/冷淡|寡言|高冷/.test(p))return '“'+note+'”'+(Math.random()>.5?'。还没结束。':'。轮到你。');if(/傲娇|嘴硬/.test(p))return '“看见没？这只是正常发挥。”'+(Math.random()>.5?'别得意。':'下一回合我会赢。');if(/活泼|开朗|话多/.test(p))return '“'+note+'”这局越来越有意思了，快到你啦。';return '“'+note+'”我看看你接下来怎么走。'; }
  function rememberIfUseful(text,event) {
    if(!state||!text)return;const meaningful=/耍赖|不服|约定|奖励|复仇|再来|记住|名场面|撞了|赢了|输了|起飞|终点/.test(text+' '+event);if(!meaningful)return;
    const entry={ts:Date.now(),text:String(text).slice(0,260),event:String(event).slice(0,160),gameId:state.id};
    writeStore(d=>{d.memories=d.memories||[];if(!d.memories.some(m=>m.gameId===entry.gameId&&m.text===entry.text))d.memories.push(entry);d.memories=d.memories.slice(-100);d.current=state;});
    if(/约定|记住|喜欢|讨厌|下次|复仇|名场面|奖励/.test(text+' '+event)) saveLongMemory('飞行棋中发生：'+String(event+'；'+text).slice(0,220),'棋局经历','game',1);
  }
  window.flightOpenHistory = function() {
    const root=$('flightRoot'); if(!root)return; tab='history'; if(view)parentGame=true; leaveGame(); const d=readStore();
    root.innerHTML='<div class="fl-page-head"><button class="fl-back" id="flBack">‹ 返回棋盘</button><h2>历史与记忆</h2><p>短期记住这一局，长期保存你们值得留下的事。</p></div><div class="fl-history-tabs"><button class="active" data-ht="matches">对局（'+d.history.length+'）</button><button data-ht="memories">事件（'+d.memories.length+'）</button><button data-ht="long">长期记忆（'+d.longMemories.length+'）</button></div><div id="flHistoryContent">'+historyRows(d.history)+'</div>';
    $('flBack').onclick=goParent;
    if(window.FlightBoard){const hd=root.querySelector('.fl-page-head');if(hd){hd.insertAdjacentHTML('beforeend','<button class="fl-text-btn" id="flBoardHist" style="margin-top:6px">心动棋盘记录 ›</button>');const bh=$('flBoardHist');if(bh)bh.onclick=()=>window.FlightBoard.history();}}
    root.querySelectorAll('[data-ht]').forEach(b=>b.onclick=()=>{
      root.querySelectorAll('[data-ht]').forEach(x=>x.classList.toggle('active',x===b)); const content=$('flHistoryContent');
      if(b.dataset.ht==='matches') content.innerHTML=historyRows(d.history);
      else if(b.dataset.ht==='long') content.innerHTML=d.longMemories.length?d.longMemories.map(m=>'<div class="fl-memory-row"><small>'+esc(stamp(m.ts))+' · '+esc(m.kind||'长期记忆')+'</small><p>'+esc(m.text)+'</p><span>来自 '+esc(m.source||'飞行棋')+'</span></div>').join(''):'<div class="fl-history-empty">还没有长期记忆。完成任务、形成约定后，这里会逐渐积累。</div>';
      else content.innerHTML=d.memories.length?d.memories.slice().reverse().map(m=>'<div class="fl-memory-row"><small>'+esc(stamp(m.ts))+'</small><p>'+esc(m.text)+'</p><span>'+esc(m.event||'共同回忆')+'</span></div>').join(''):'<div class="fl-history-empty">还没有共同事件。</div>';
      bindHistoryRows();
    }); bindHistoryRows();
  };
  function bindHistoryRows(){document.querySelectorAll('#flHistoryContent [data-hid]').forEach(b=>b.onclick=()=>{const d=readStore(),h=d.history.find(x=>x.id===b.dataset.hid);if(!h)return;const root=$('flightRoot');root.innerHTML='<div class="fl-page-head"><button class="fl-back" id="flDetailBack">‹ 历史列表</button><h2>'+esc(h.summary||'棋局详情')+'</h2><p>'+esc(stamp(h.startedAt))+' · '+esc(h.rounds)+' 回合</p></div><div class="fl-detail-stats"><span>结果：'+esc(h.winner==='user'?'你赢了':h.winner==='ai'?(h.charName||'TA')+' 赢了':'已结束')+'</span><span>掷骰：'+esc(h.rolls||0)+' 次</span></div><div class="fl-history-detail">'+(h.log||[]).map(logHtml).join('')+'</div>';$('flDetailBack').onclick=()=>window.flightOpenHistory();});}

  /* ================= v2：可以动的棋盘 ================= */
  const SP = () => (typeof window.FLIGHT_SPEED === 'number' ? window.FLIGHT_SPEED : 1);
  const D = ms => Math.max(1, Math.round(ms * SP()));
  const sleep = ms => new Promise(r => setTimeout(r, D(ms)));
  const NS = 'http://www.w3.org/2000/svg';
  const A = 66, B = 294, S = B - A;
  const OFF = { user: 0, ai: 20 };
  const HEAD = [90, 180, 270, 0];
  const EV = { 7: '悄悄话格', 13: '约定格', 17: '夸夸格', 23: '小挑战格', 27: '回忆格', 33: '交换心情格', 37: '冲刺格' };
  const PLANE = 'M12 2.2c.9 0 1.5.9 1.5 2V9l7.8 4.8v2.1l-7.8-2.4v4.4l2.2 1.7v1.7L12 19.9l-3.7 1.4v-1.7l2.2-1.7v-4.4l-7.8 2.4v-2.1L10.5 9V4.2c0-1.1.6-2 1.5-2z';
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  let chainId = 0, view = null;
  const app = () => $('flightApp');

  function cellXY(pos) {
    pos = ((pos % 40) + 40) % 40; const side = Math.floor(pos / 10), t = (pos % 10) / 10;
    return [{ x: A + S * t, y: A }, { x: B, y: A + S * t }, { x: B - S * t, y: B }, { x: A, y: B - S * t }][side];
  }
  function padSlot(side, i) { const b = side === 'user' ? { x: 32, y: 32 } : { x: 328, y: 328 }; return { x: b.x + (i % 2 ? 11 : -11), y: b.y + (i < 2 ? -11 : 11) }; }
  function homeSlot(side, i) { const bx = side === 'user' ? 152 : 208; return { x: bx + (i % 2) * 14 - 7, y: 166 + Math.floor(i / 2) * 16 }; }
  const snap = () => ({ user: state.user.slice(), ai: state.ai.slice() });
  const persist = () => { if (state) writeStore(d => { d.current = state; }); };
  const alive = (gid, ch) => !!state && state.id === gid && state.status === 'playing' && ch === chainId;
  function avatarHtml() {
    const c = charObj(); let h = '';
    try { if (typeof charAvatarInner === 'function') h = charAvatarInner(c) || ''; } catch (_) { }
    return h || esc(charName().slice(0, 1));
  }
  /* 返回上一级：从对局里点开的历史/任务 → 回到对局；否则回到飞行棋首页（不会自动恢复对局） */
  function goParent() { const g = parentGame && activeGame(); parentGame = false; busy = false; if (g) { forceHome = false; state = g; } else { forceHome = true; state = null; } renderGame(); }
  window.flightBack = function () {
    const a = app(), r = $('flightRoot');
    if (a && a.classList.contains('bd-active')) { const b = a.querySelector('.bd-back'); if (b) { b.click(); return; } }
    const bk = r && (r.querySelector('.fl-back') || r.querySelector('#flQuit'));
    if (bk) { bk.click(); return; }
    if (typeof goHome === 'function') goHome();
  };
  function leaveGame() { view = null; const a = app(); if (a) a.classList.remove('in-game'); }

  function addLog(text, who) {
    if (!state) return;
    const item = { ts: Date.now(), who: who || 'system', text: String(text || '') };
    state.log.push(item); state.log = state.log.slice(-120); state.updatedAt = Date.now(); state.lastEvent = item.text;
    writeStore(d => { d.current = state; });
    if (view) view.push(item);
  }
  function logHtml(e) {
    const t = esc(e.text);
    if (e.who === 'user') return '<div class="fl-log from-user"><p>' + t + '</p></div>';
    if (e.who === 'ai') return '<div class="fl-log from-ai"><span class="fl-av">' + avatarHtml() + '</span><p>' + t + '</p></div>';
    return '<div class="fl-log from-system"><span>' + t + '</span></div>';
  }

  /* ---------- 棋盘 ---------- */
  function boardSVG() {
    const pal = ['#dbe7f5', '#f7dfe5', '#f7efd6', '#dfeee3']; let cells = '';
    for (let i = 0; i < 40; i++) {
      const p = cellXY(i), safe = i % 5 === 0, ev = EV[i];
      cells += '<g class="fl-cell' + (safe ? ' safe' : '') + (ev ? ' ev' : '') + (i === 0 ? ' s0' : i === 20 ? ' s20' : '') + '" data-pos="' + i + '" transform="translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')"><rect x="-9" y="-9" width="18" height="18" rx="6" fill="' + pal[i % 4] + '"/>'
        + (safe ? '<path class="st" d="M0-5.2 1.5-1.6 5.4-1.4 2.4 1 3.4 4.8 0 2.7-3.4 4.8-2.4 1-5.4-1.4-1.5-1.6Z"/>' : '')
        + (ev ? '<path class="ht" d="M0 3.6C-5-.2-4.2-4.6-1.8-4.6-.8-4.6 0-3.8 0-3.2 0-3.8.8-4.6 1.8-4.6 4.2-4.6 5-.2 0 3.6Z"/>' : '') + '</g>';
    }
    const cloud = (x, y, s) => '<g class="fl-cloud" transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-14 6a7 7 0 0 1 2-13.600A9 9 0 0 1 5-9a7.500 7.500 0 0 1 11 6.500A5 5 0 0 1 15 6z"/></g>';
    return '<svg class="fl-board" id="flSvg" viewBox="0 0 360 360" role="img" aria-label="飞行棋棋盘"><defs><linearGradient id="flbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fcf9f3"/><stop offset="1" stop-color="#f0ebe2"/></linearGradient><radialGradient id="flcore" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#fffdf9"/><stop offset="1" stop-color="#efe7da"/></radialGradient></defs>'
      + '<rect x="2" y="2" width="356" height="356" rx="30" fill="url(#flbg)" stroke="#e4dacb"/>' + cloud(318, 40, 1) + cloud(42, 322, 1) + cloud(300, 120, .6) + cloud(60, 240, .6)
      + '<rect x="66" y="66" width="228" height="228" rx="20" fill="none" stroke="#e8dfd2" stroke-width="31"/><rect x="66" y="66" width="228" height="228" rx="20" fill="none" stroke="#fffdf8" stroke-width="27"/><rect x="88" y="88" width="184" height="184" rx="12" fill="none" stroke="#e6dccf" stroke-dasharray="3 6"/>'
      + '<circle class="pad pad-u" cx="32" cy="32" r="29" fill="#dbe7f5" stroke="#aac4e4" stroke-dasharray="4 4"/><circle class="pad pad-a" cx="328" cy="328" r="29" fill="#f7dfe5" stroke="#e9aebb" stroke-dasharray="4 4"/>'
      + '<circle cx="180" cy="180" r="50" fill="url(#flcore)" stroke="#e2d8ca"/><circle cx="180" cy="180" r="43" fill="none" stroke="#e8dfd2" stroke-dasharray="2 5"/><path d="M180 142V218M142 180H218" stroke="#ece3d6" stroke-width="1"/><text x="180" y="150" class="fl-core-t">终点</text><text x="180" y="218" class="fl-core-t">LANDING</text>'
      + '<g id="flCells">' + cells + '</g><g id="flFx"></g><g id="flTokens"></g></svg>';
  }
  function mkToken(side, i) {
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'pl ' + side); g.dataset.side = side; g.dataset.i = i;
    g.innerHTML = '<circle class="pl-hit" r="15"/><ellipse class="pl-sh" cx="0" cy="8" rx="7" ry="2.400"/><g class="pl-hop"><g class="pl-body" style="animation-delay:-' + (i * .55) + 's"><circle class="pl-disc" r="10.500"/><g class="pl-rot"><path class="pl-air" d="' + PLANE + '" transform="translate(-8.640 -8.640) scale(.72)"/></g><circle class="pl-nb" cx="8" cy="-8" r="4.600"/><text class="pl-nt" x="8" y="-6.500">' + (i + 1) + '</text></g></g><circle class="pl-ring" r="14"/>';
    return { g, hop: g.querySelector('.pl-hop'), rot: g.querySelector('.pl-rot'), ang: 0, side, i };
  }
  function place(tk, x, y, ms) { tk.g.style.setProperty('--t', (ms || 0) + 'ms'); tk.g.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; }
  function setHeading(tk, target) { const d = ((target - tk.ang + 540) % 360) - 180; tk.ang += d; tk.rot.style.transform = 'rotate(' + tk.ang + 'deg)'; }
  function layoutTokens(ms) {
    const v = view; if (!v || !state) return; const groups = {};
    ['user', 'ai'].forEach(s => state[s].forEach((p, i) => { if (p >= 0 && p < 40) { const k = (p + OFF[s]) % 40; (groups[k] = groups[k] || []).push(s + i); } }));
    ['user', 'ai'].forEach(s => state[s].forEach((p, i) => {
      const tk = v.tk[s][i]; let c, head;
      if (p < 0) { c = padSlot(s, i); head = s === 'user' ? 135 : 315; }
      else if (p >= 40) { c = homeSlot(s, i); head = 0; }
      else { const pos = (p + OFF[s]) % 40, grp = groups[pos], k = grp.indexOf(s + i), n = grp.length; c = cellXY(pos); if (n > 1) c = { x: c.x + (k - (n - 1) / 2) * 9, y: c.y + (k % 2 ? 3 : -3) }; head = HEAD[Math.floor(pos / 10)]; }
      place(tk, c.x, c.y, ms); setHeading(tk, head); tk.p = p;
    }));
  }

  /* ---------- 特效 ---------- */
  function fxEl(tag, attrs) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); view.fx.appendChild(e); return e; }
  function fxBurst(c, color, n) {
    if (!view) return; n = n || 10;
    for (let k = 0; k < n; k++) {
      const e = fxEl('circle', { cx: c.x, cy: c.y, r: (2 + Math.random() * 1.800).toFixed(1), fill: color }), a = k / n * 6.283 + Math.random() * .5, d = 18 + Math.random() * 18;
      e.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * d + 'px,' + Math.sin(a) * d + 'px) scale(.2)', opacity: 0 }], { duration: D(650), easing: 'ease-out' }).onfinish = () => e.remove();
    }
  }
  function fxRipple(c, color) {
    if (!view) return; const e = fxEl('circle', { cx: c.x, cy: c.y, r: 6, fill: 'none', stroke: color, 'stroke-width': 2 }); e.style.transformBox = 'fill-box'; e.style.transformOrigin = 'center';
    e.animate([{ transform: 'scale(1)', opacity: .9 }, { transform: 'scale(4.500)', opacity: 0 }], { duration: D(700), easing: 'ease-out' }).onfinish = () => e.remove();
  }
  function fxLabel(c, text) {
    if (!view) return; const w = text.length * 11 + 16, x = Math.max(w / 2 + 6, Math.min(354 - w / 2, c.x)), y = Math.max(16, c.y - 20);
    const g = fxEl('g', { class: 'fl-fxl' }); g.innerHTML = '<rect x="' + (x - w / 2) + '" y="' + (y - 11) + '" width="' + w + '" height="20" rx="10"/><text x="' + x + '" y="' + (y + 3.500) + '">' + esc(text) + '</text>';
    g.animate([{ transform: 'translateY(6px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1, offset: .2 }, { transform: 'translateY(-14px)', opacity: 0 }], { duration: D(1500), easing: 'ease-out' }).onfinish = () => g.remove();
  }
  function confetti(box) {
    if (!box) return; const cols = ['#8fb0d8', '#e79aab', '#f3d28a', '#9fd0b0', '#c3b3e6'], wrap = document.createElement('div'); wrap.className = 'fl-confetti';
    for (let i = 0; i < 44; i++) { const p = document.createElement('i'); p.style.cssText = 'left:' + Math.random() * 100 + '%;background:' + cols[i % 5] + ';animation-delay:' + (Math.random() * .8).toFixed(2) + 's;animation-duration:' + (1.8 + Math.random() * 1.400).toFixed(2) + 's;--r:' + Math.round(Math.random() * 720 - 360) + 'deg'; wrap.appendChild(p); }
    box.appendChild(wrap); setTimeout(() => wrap.remove(), 3600);
  }

  /* ---------- 骰子 ---------- */
  function setDie(v) { const d = view && view.die; if (!d) return; d.innerHTML = Array.from({ length: 9 }, (_, k) => '<i class="' + ((PIPS[v] || []).includes(k) ? 'on' : '') + '"></i>').join(''); d.dataset.v = v || 0; view.dieV = v || 0; }
  async function rollDie(who, result) {
    const d = view && view.die; if (!d) { await sleep(300); return; }
    d.dataset.who = who; d.classList.add('rolling');
    for (let n = 0; n < 9; n++) { setDie(1 + Math.floor(Math.random() * 6)); await sleep(75); if (!view) return; }
    d.classList.remove('rolling'); setDie(result); d.classList.add('land'); setTimeout(() => d && d.classList.remove('land'), 420);
  }

  /* ---------- 走棋动画 ---------- */
  async function animateMove(side, i, prev, roll) {
    const v = view; if (!v) return; v.anim = true;
    try {
      const tk = v.tk[side][i], from = prev[side][i], to = state[side][i], col = side === 'user' ? '#8fb0d8' : '#e79aab', opp = side === 'user' ? 'ai' : 'user';
      if (from < 0 && to >= 0) {
        const c = cellXY(OFF[side]); setHeading(tk, HEAD[Math.floor(OFF[side] / 10)]);
        tk.hop.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-14px) scale(1.5)', offset: .5 }, { transform: 'translateY(0) scale(1)' }], { duration: D(560), easing: 'ease-in-out' });
        place(tk, c.x, c.y, D(560)); await sleep(580); fxRipple(c, col); fxBurst(c, col, 8);
      } else {
        for (let k = from + 1; k <= to; k++) {
          let c, head, pos = -1;
          if (k >= 40) { c = homeSlot(side, i); head = 0; }
          else { pos = (k + OFF[side]) % 40; c = cellXY(pos); head = HEAD[Math.floor(((pos + 39) % 40) / 10)]; }
          setHeading(tk, head);
          tk.hop.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-8px) scale(1.2)', offset: .5 }, { transform: 'translateY(0) scale(1)' }], { duration: D(160), easing: 'ease-out' });
          place(tk, c.x, c.y, D(160));
          if (pos >= 0) { const cell = v.svg.querySelector('.fl-cell[data-pos="' + pos + '"]'); if (cell) { cell.classList.remove('flash'); void cell.getBoundingClientRect(); cell.classList.add('flash'); } }
          await sleep(170); if (!view) return;
        }
      }
      const c = to >= 40 ? homeSlot(side, i) : cellXY((to + OFF[side]) % 40);
      const hit = []; state[opp].forEach((p, j) => { if (prev[opp][j] >= 0 && prev[opp][j] < 40 && p < 0) hit.push(j); });
      if (hit.length && view) {
        fxRipple(c, '#ff8fa6'); fxBurst(c, '#ff8fa6', 14); fxLabel(c, '撞机！');
        hit.forEach(j => { const t2 = v.tk[opp][j], pc = padSlot(opp, j); t2.hop.animate([{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(540deg) scale(.5)', offset: .55 }, { transform: 'rotate(720deg) scale(1)' }], { duration: D(760), easing: 'ease-in-out' }); place(t2, pc.x, pc.y, D(760)); });
        await sleep(780);
      }
      if (to >= 0 && to < 40 && EV[(to + OFF[side]) % 40] && view) { fxBurst(c, '#f0c46a', 10); fxLabel(c, EV[(to + OFF[side]) % 40]); await sleep(520); }
      if (to >= 40 && view) { fxBurst(c, col, 16); fxLabel({ x: 180, y: 150 }, '抵达终点 ✦'); await sleep(520); }
      layoutTokens(D(240)); await sleep(260);
    } finally { v.anim = false; }
  }

  /* ---------- 界面 ---------- */
  function emptyHtml() { return '<div class="fl-empty"><div class="fl-empty-ic">✈</div><h2>先选择一位角色</h2><p>创建并选择角色后，就可以邀请 TA 一起玩了。</p></div>'; }
  function renderHome(root, data) {
    const wins = data.history.filter(x => x.winner === 'user').length, can = data.current && data.current.status === 'playing';
    root.innerHTML = '<section class="fl-hero"><div class="fl-sky"><i class="c1"></i><i class="c2"></i><i class="c3"></i><svg class="fl-flyer" viewBox="0 0 24 24"><path d="' + PLANE + '"/></svg></div><div class="fl-kicker">A LITTLE WORLD FOR TWO</div><h2>飞行棋</h2><p>可以认真比赛，也可以一起完成只属于你们的恋爱小任务。</p><div class="fl-hero-foot">和 ' + esc(charName()) + ' 的专属时光</div></section>'
      + (window.FlightBoard ? window.FlightBoard.entry(charName()) : '')
      + '<div class="fl-mode-grid"><button class="fl-mode-card" id="flOpenGame"><span class="fl-mode-icon">✈</span><b>经典飞行棋</b><small>掷骰、撞机、争夺胜利</small></button><button class="fl-mode-card love" id="flOpenLove"><span class="fl-mode-icon">♡</span><b>恋爱飞行器</b><small>一起完成双人小任务</small></button></div>'
      + '<div class="fl-actions"><button class="fl-primary" id="flNew">开始新棋局</button><button class="fl-secondary" id="flResume" ' + (can ? '' : 'disabled') + '>继续上局</button></div>'
      + '<div class="fl-quickstats"><div><b>' + data.history.length + '</b><span>历史棋局</span></div><div><b>' + wins + '</b><span>你的胜场</span></div><div><b>' + data.memories.length + '</b><span>共同回忆</span></div></div>'
      + '<div class="fl-section"><div class="fl-section-head"><b>最近的棋局</b><button class="fl-text-btn" id="flSeeHistory">查看全部</button></div>' + historyRows(data.history.slice(0, 3)) + '</div>';
    $('flOpenGame').onclick = $('flNew').onclick = startNew;
    $('flOpenLove').onclick = () => renderLoveMode();
    if ($('flOpenBoard') && window.FlightBoard) $('flOpenBoard').onclick = () => window.FlightBoard.open();
    $('flResume').onclick = () => { if (can) { parentGame = false; forceHome = false; chainId++; busy = false; state = data.current; leaveGame(); renderGame(); } };
    $('flSeeHistory').onclick = () => window.flightOpenHistory(); bindHistoryRows();
  }
  function startNew() {
    forceHome = false; chainId++; busy = false; leaveGame(); state = createGame(); writeStore(d => { d.current = state; });
    addLog('新棋局开始。双方各有四架飞机，先把四架都送到终点的一方获胜。'); renderGame(); charOpening();
  }
  function pipsHtml() { return '<span class="fl-pips">' + [0, 1, 2, 3].map(() => '<svg viewBox="0 0 24 24"><path d="' + PLANE + '"/></svg>').join('') + '</span>'; }
  function buildView(root) {
    const name = esc(charName());
    root.innerHTML = '<div class="fl-game"><div class="fl-score"><div class="fl-pcard you" id="flPu"><span class="fl-pav">你</span><div><b>你</b>' + pipsHtml() + '</div></div><div class="fl-vs">VS</div><div class="fl-pcard ta" id="flPt"><span class="fl-pav">' + avatarHtml() + '</span><div><b>' + name + '</b>' + pipsHtml() + '</div></div></div>'
      + '<div class="fl-board-wrap" id="flWrap">' + boardSVG() + '</div>'
      + '<div class="fl-dock"><div class="fl-die" id="flDice" data-v="0" data-who="user"></div><div class="fl-dock-copy"><b id="flTitle"></b><small id="flSub"></small></div><button class="fl-primary fl-roll" id="flRoll">掷骰子</button></div>'
      + '<div class="fl-pick" id="flPick" hidden></div>'
      + '<section class="fl-talk"><div class="fl-talk-head"><span class="fl-av big">' + avatarHtml() + '</span><div><b>' + name + '</b><small>棋局现场</small></div><span class="fl-live-dot"></span><button class="fl-history-pill" id="flHistory">历史</button></div><div class="fl-talk-body" id="flTalk"></div><div class="fl-saybox"><input id="flReply" maxlength="180" placeholder="回复 TA，或者吐槽刚刚的运气…"/><button id="flSend">发送</button></div></section>'
      + '<button class="fl-text-btn fl-back-home" id="flQuit">暂时离开（自动保存进度）</button></div>';
    const svg = $('flSvg'), v = view = { root, gid: state.id, svg, fx: $('flFx'), layer: $('flTokens'), tk: { user: [], ai: [] }, die: $('flDice'), roll: $('flRoll'), talk: $('flTalk'), anim: false, dieV: -1 };
    ['ai', 'user'].forEach(s => { for (let i = 0; i < 4; i++) { const tk = mkToken(s, i); v.tk[s][i] = tk; v.layer.appendChild(tk.g); } });
    v.pu = $('flPu'); v.pt = $('flPt'); v.title = $('flTitle'); v.sub = $('flSub'); v.pick = $('flPick'); v.send = $('flSend'); v.input = $('flReply');
    v.push = function (item) { const t = v.typing; v.talk.insertAdjacentHTML('beforeend', logHtml(item)); if (t && t.parentNode) v.talk.appendChild(t); v.talk.scrollTop = v.talk.scrollHeight; };
    const typ = document.createElement('div'); typ.className = 'fl-log from-ai typing'; typ.innerHTML = '<span class="fl-av">' + avatarHtml() + '</span><p><i></i><i></i><i></i></p>'; v.typing = typ;
    state.log.slice(-14).forEach(e => v.talk.insertAdjacentHTML('beforeend', logHtml(e))); if (!state.log.length) v.talk.innerHTML = '<p class="fl-muted">棋局刚刚开始……</p>';
    v.talk.scrollTop = v.talk.scrollHeight;
    svg.addEventListener('click', e => { const g = e.target.closest && e.target.closest('.pl.user.legal'); if (g) moveUser(+g.dataset.i); });
    v.roll.onclick = userRoll; $('flHistory').onclick = () => window.flightOpenHistory(); v.send.onclick = sendReply;
    v.input.addEventListener('keydown', e => { if (e.key === 'Enter') sendReply(); });
    $('flQuit').onclick = () => { persist(); chainId++; busy = false; state = null; forceHome = true; parentGame = false; leaveGame(); renderGame(); };
    const a = app(); if (a) a.classList.add('in-game');
    layoutTokens(0); setDie(state.lastRoll || 0);
    if (state.turn === 'ai' && !busy) setTimeout(() => { if (view === v && !busy && state && state.turn === 'ai' && state.status === 'playing') aiTurn(); }, 800);
  }
  function setTyping(on) { const v = view; if (!v) return; if (on) { v.talk.appendChild(v.typing); v.talk.scrollTop = v.talk.scrollHeight; } else if (v.typing.parentNode) v.typing.remove(); }
  function syncView() {
    const v = view; if (!v || !state || !v.root.isConnected) return;
    const isUser = state.turn === 'user', rolled = state.pendingRoll > 0, name = charName();
    const legal = (isUser && rolled) ? legalTokens(state.user, state.pendingRoll) : [];
    v.pu.classList.toggle('act', isUser); v.pt.classList.toggle('act', state.turn === 'ai');
    v.svg.classList.toggle('t-user', isUser); v.svg.classList.toggle('t-ai', state.turn === 'ai');
    [[v.pu, state.user], [v.pt, state.ai]].forEach(([el, arr]) => { const n = tokenCount(arr); el.querySelectorAll('.fl-pips svg').forEach((s, k) => s.classList.toggle('on', k < n)); });
    if (!isUser) { v.title.textContent = name + ' 的回合'; v.sub.textContent = 'TA 正在掷骰、走棋…'; }
    else if (rolled) { v.title.textContent = '选一架飞机'; v.sub.textContent = '点棋盘上闪着光的飞机，或点下面的按钮'; }
    else { v.title.textContent = '轮到你了'; v.sub.textContent = '掷出 6 才能起飞；撞到对方的飞机会送它回机场'; }
    v.roll.disabled = busy || !isUser || rolled; v.roll.textContent = isUser ? '掷骰子' : '等待中';
    if (!v.die.classList.contains('rolling')) { v.die.dataset.who = isUser ? 'user' : 'ta'; if (v.dieV !== (state.lastRoll || 0)) setDie(state.lastRoll || 0); }
    ['user', 'ai'].forEach(s => state[s].forEach((p, i) => v.tk[s][i].g.classList.toggle('legal', s === 'user' && legal.includes(i))));
    if (legal.length > 1) { v.pick.hidden = false; v.pick.innerHTML = '<span>选一架：</span>' + legal.map(i => '<button data-i="' + i + '"><svg viewBox="0 0 24 24"><path d="' + PLANE + '"/></svg>第 ' + (i + 1) + ' 架<em>' + (state.user[i] < 0 ? '起飞' : '前进 ' + state.pendingRoll) + '</em></button>').join(''); v.pick.querySelectorAll('button').forEach(b => b.onclick = () => moveUser(+b.dataset.i)); }
    else { v.pick.hidden = true; v.pick.innerHTML = ''; }
    v.send.disabled = busy;
    if (!v.anim) layoutTokens(D(240));
  }
  function renderGame() {
    const root = $('flightRoot'); if (!root) return;
    const id = charId(); if (!id) { leaveGame(); root.innerHTML = emptyHtml(); return; }
    const data = readStore(); state = forceHome ? null : (state || data.current);
    if (!state || state.status !== 'playing') { leaveGame(); renderHome(root, data); return; }
    if (view && (view.gid !== state.id || !view.root.isConnected || !root.contains(view.svg))) leaveGame();
    if (!view) buildView(root);
    syncView();
  }

  /* ---------- 回合流程 ---------- */
  async function userRoll() {
    if (busy || !state || state.turn !== 'user' || state.pendingRoll) return;
    const gid = state.id, ch = chainId; busy = true; syncView();
    const roll = 1 + Math.floor(Math.random() * 6);
    await rollDie('user', roll); if (!alive(gid, ch)) return;
    state.lastRoll = roll; state.rolls++; state.pendingRoll = roll;
    const legal = legalTokens(state.user, roll); addLog('你掷出了 ' + roll + ' 点。', 'system');
    if (!legal.length) {
      addLog(roll === 6 ? '掷出 6 了，但暂时没有可起飞的飞机。' : '没有飞机可以移动，这回合只能错过。', 'system');
      state.pendingRoll = 0; state.turn = 'ai'; persist(); syncView(); await sleep(700); if (!alive(gid, ch)) return; busy = false; aiTurn(); return;
    }
    if (legal.length === 1) { syncView(); await sleep(300); if (!alive(gid, ch)) return; moveUser(legal[0], true); return; }
    busy = false; persist(); syncView();
  }
  async function moveUser(i, auto) {
    if (!state || state.turn !== 'user' || !state.pendingRoll || (busy && !auto)) return;
    const gid = state.id, ch = chainId, roll = state.pendingRoll; busy = true; state.pendingRoll = 0; syncView();
    const prev = snap(), note = movePiece('user', i, roll); persist();
    await animateMove('user', i, prev, roll); if (!alive(gid, ch)) return;
    addLog(note, 'system');
    if (state.user.every(p => p >= 40)) { await sleep(500); if (alive(gid, ch)) finishGame('user'); return; }
    let eff = roll;
    const np = state.user[i], evp = (np >= 0 && np < 40) ? (np + OFF.user) % 40 : -1;
    if (window.FlightLove && EV[evp] && view) {
      let r = null; try { r = await window.FlightLove.cellEvent(evp, EV[evp]); } catch (e) { r = null; }
      if (!alive(gid, ch)) return;
      if (r && r.bonus && eff !== 6) { eff = 6; addLog('终点冲刺格蓄力成功，获得一次额外的掷骰机会！', 'system'); }
    }
    if (roll === 6) addLog('你掷出 6，可以再来一次。', 'system');
    afterUserMove(note, eff, gid, ch);
  }
  async function afterUserMove(note, roll, gid, ch) {
    state.turn = roll === 6 ? 'user' : 'ai'; persist(); syncView(); setTyping(true);
    const line = await personaLine('user 刚刚掷骰并走棋，发生了：' + note + '。请对 user 的这一步作出即时反应，结合你的人设和你们的关系；如果触发了特殊格，可以自然接住情境或提出一个小互动，但不要强制改变棋局。');
    setTyping(false); if (!alive(gid, ch)) return;
    const say = line || fallbackLine(note); addLog(say, 'ai'); rememberIfUseful(say, note);
    busy = false; syncView();
    if (state.turn === 'ai') { await sleep(400); if (alive(gid, ch)) aiTurn(); }
  }
  async function aiTurn() {
    if (!state || state.status !== 'playing') return;
    const gid = state.id, ch = chainId; busy = true; state.turn = 'ai'; state.pendingRoll = 0; persist(); syncView();
    await sleep(450); if (!alive(gid, ch)) return;
    const roll = 1 + Math.floor(Math.random() * 6);
    await rollDie('ta', roll); if (!alive(gid, ch)) return;
    state.lastRoll = roll; state.rolls++; addLog(charName() + ' 掷出了 ' + roll + ' 点。', 'system');
    const legal = legalTokens(state.ai, roll);
    if (!legal.length) {
      addLog(roll === 6 ? 'TA 掷出 6，但当前没有可移动的飞机；按规则保留额外回合。' : 'TA 暂时没有可移动的飞机。', 'system');
      if (roll === 6) { busy = false; syncView(); await sleep(500); if (alive(gid, ch)) aiTurn(); return; }
      state.turn = 'user'; busy = false; persist(); syncView(); return;
    }
    // AI 选子是确定性规则，角色只负责说话，避免模型改动棋局
    legal.sort((a, b) => { const pa = state.ai[a], pb = state.ai[b]; const sa = (pa < 0 ? 5 : pa) + roll + (pa + roll >= 40 ? 100 : 0); const sb = (pb < 0 ? 5 : pb) + roll + (pb + roll >= 40 ? 100 : 0); return sb - sa; });
    const idx = legal[0], prev = snap(), note = movePiece('ai', idx, roll); persist();
    await animateMove('ai', idx, prev, roll); if (!alive(gid, ch)) return;
    addLog(note, 'system');
    if (state.ai.every(p => p >= 40)) { await sleep(500); if (alive(gid, ch)) finishGame('ai'); return; }
    state.turn = roll === 6 ? 'ai' : 'user'; persist(); syncView(); setTyping(true);
    const line = await personaLine('你刚刚掷出 ' + roll + ' 点，并执行了：' + note + '。请根据你自己的性格回应这次结果，可以得意、懊恼、冷静分析、吐槽或对 user 说话，但不要每次都同一种情绪。');
    setTyping(false); if (!alive(gid, ch)) return;
    addLog(line || fallbackLine(note), 'ai'); if (line) rememberIfUseful(line, note);
    busy = false; syncView();
    if (roll === 6) { await sleep(500); if (alive(gid, ch)) aiTurn(); }
  }
  async function charOpening() {
    if (!state) return; const gid = state.id, ch = chainId; busy = true; syncView(); setTyping(true);
    const line = await personaLine('新一局刚开始，请以你自己的性格主动发起一句开场，体现你对 user 的态度和一点游戏心态，不要通用甜言蜜语。');
    setTyping(false); if (!alive(gid, ch)) return;
    const say = line || fallbackLine('新一局刚开始'); addLog(say, 'ai'); rememberIfUseful(say, '开局'); busy = false; syncView();
  }
  async function sendReply() {
    const input = $('flReply'); if (!input || busy || !state) return; const text = input.value.trim(); if (!text) return;
    const gid = state.id, ch = chainId; input.value = ''; addLog(text, 'user'); busy = true; syncView(); setTyping(true);
    const line = await personaLine('user 刚刚对你说：“' + text + '”。请自然接话，回应其具体内容，并保持你的原有人设。不要把对话强行拉回游戏，也不要重复用户原话。');
    setTyping(false); if (!alive(gid, ch)) return;
    const reply = line || fallbackLine('你刚刚说：' + text); addLog(reply, 'ai'); rememberIfUseful(reply, 'user说：' + text); busy = false; syncView();
  }
  function finishGame(winner) {
    state.status = 'finished'; state.winner = winner; state.endedAt = Date.now(); state.turn = 'done'; const summary = winner === 'user' ? '你赢下了这局' : winner === 'ai' ? charName() + ' 赢下了这局' : '棋局结束'; addLog(winner === 'user' ? '恭喜你，四架飞机全部抵达终点！' : charName() + ' 的四架飞机率先抵达终点。', 'system');
    const record = { id: state.id, startedAt: state.startedAt, endedAt: state.endedAt, rounds: state.rounds, rolls: state.rolls, winner, summary, charName: state.charName, log: state.log.slice(-120), user: [...state.user], ai: [...state.ai], memory: state.memory || [] };
    writeStore(d => { d.history = d.history || []; d.history.unshift(record); d.history = d.history.slice(0, 100); d.current = null; d.memories = d.memories || []; d.memories.push({ ts: Date.now(), text: summary + '（' + state.rounds + '回合）', event: '对局结果', gameId: state.id }); d.memories = d.memories.slice(-80); });
    busy = true; renderFinished(record);
    personaLine('这一局已经结束，结果是：' + summary + '，共 ' + record.rounds + ' 回合。请以你自己的性格对 user 作出赛后反应，结合本局发生的事，避免通用胜负台词。').then(line => { if (line) { record.log.push({ ts: Date.now(), who: 'ai', text: line }); writeStore(d => { const h = d.history.find(x => x.id === record.id); if (h) h.log = record.log; d.memories.push({ ts: Date.now(), text: line.slice(0, 260), event: '赛后反应', gameId: record.id }); d.memories = d.memories.slice(-80); }); const el = $('flAfterTalk'); if (el) el.textContent = line; } busy = false; }).catch(() => { busy = false; });
  }
  function renderFinished(rec) {
    const root = $('flightRoot'); if (!root) return; leaveGame();
    root.innerHTML = '<section class="fl-hero fl-finish"><div class="fl-sky"><i class="c1"></i><i class="c2"></i><i class="c3"></i></div><div class="fl-kicker">GAME COMPLETE</div><h2>' + (rec.winner === 'user' ? '这局你赢啦' : rec.winner === 'ai' ? esc(charName()) + ' 赢了' : '棋局结束') + '</h2><p>' + esc(rec.summary) + '，一共走了 ' + rec.rounds + ' 回合。</p><div class="fl-trophy">' + (rec.winner === 'user' ? '✦' : '✈') + '</div></section>'
      + '<section class="fl-talk"><div class="fl-talk-head"><span class="fl-av big">' + avatarHtml() + '</span><div><b>' + esc(charName()) + ' 的赛后反应</b><small>根据角色人设生成</small></div></div><p id="flAfterTalk" class="fl-after-talk">TA 正在整理这一局的心情……</p></section>'
      + '<div class="fl-actions"><button class="fl-primary" id="flAgain">再来一局</button><button class="fl-secondary" id="flFinishHistory">查看历史记录</button></div>'
      + '<div class="fl-section"><div class="fl-section-head"><b>本局事件记录</b><span>' + rec.log.length + ' 条</span></div><div class="fl-history-detail">' + rec.log.slice(-18).map(logHtml).join('') + '</div></div>';
    $('flAgain').onclick = startNew; $('flFinishHistory').onclick = () => window.flightOpenHistory();
    if (rec.winner === 'user') confetti(root.querySelector('.fl-hero'));
  }
  window.__flightApi = { esc, stamp, charName, avatarHtml, personaLine, readStore, writeStore, saveLongMemory, rememberTask, leave: leaveGame, root: () => $('flightRoot'), back: () => { forceHome = true; parentGame = false; state = null; renderGame(); } };
  window.renderFlightApp = function () { if (window.FlightBoard) window.FlightBoard.reset(); forceHome = true; parentGame = false; chainId++; busy = false; leaveGame(); state = null; if (window.__flNavReset) window.__flNavReset(); renderGame(); };
  const flightSelect = $('flightCharSelect'); if (flightSelect) flightSelect.addEventListener('change', () => { loveViewGeneration++; taskSaving = false; chainId++; busy = false; leaveGame(); state = null; setTimeout(() => { state = activeGame(); renderGame(); }, 30); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && state && state.status === 'playing') persist(); });
  window.__flightDebug = { get state() { return state; }, get view() { return view; }, aiTurn, userRoll, moveUser, get busy() { return busy; } };
})();

/* 飞行棋内页面的滚动位置记忆：进入下一级从顶部开始，返回上一级回到原来滑到的位置 */
(function () {
  var app = document.getElementById('flightApp'), root = document.getElementById('flightRoot'); if (!app || !root) return;
  var sa = app.querySelector('.scroll-area'); if (!sa) return;
  var stack = [], last = 0, key0 = '';
  function keyOf() {
    var t = root.querySelector('.bd-top b, .fl-page-head h2, .fl-hero h2, .fl-empty h2');
    if (root.querySelector('#bdGame')) return 'bdgame:' + (root.querySelector('.bd-top b') || {}).textContent;
    if (root.querySelector('.fl-game')) return 'game';
    return (root.querySelector('.bd-top') ? 'bd:' : 'fl:') + (t ? t.textContent : '');
  }
  sa.addEventListener('scroll', function () { last = sa.scrollTop; }, { passive: true });
  window.__flNavReset = function () { stack = []; key0 = ''; last = 0; try { sa.scrollTop = 0; } catch (e) {} };
  new MutationObserver(function () {
    var k = keyOf(), prevTop = last;
    if (k === key0) { sa.scrollTop = prevTop; return; }
    if (stack.length) stack[stack.length - 1].top = prevTop;
    var idx = -1; for (var i = 0; i < stack.length; i++) if (stack[i].k === k) idx = i;
    var to = 0;
    if (idx >= 0) { to = stack[idx].top || 0; stack.length = idx + 1; } else stack.push({ k: k, top: 0 });
    key0 = k; last = to;
    sa.scrollTop = to; requestAnimationFrame(function () { sa.scrollTop = to; });
  }).observe(root, { childList: true });
})();
