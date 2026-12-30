// ===== UI 1: state on this device, who may see and do what, and playing moves out one by one =====
const $ = s => document.querySelector(s);
const esc = s => String(s==null?'':s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, NOP = () => {};
const DELID = (new URLSearchParams(location.search).get('appdelete')||'').toLowerCase(), LISTONLY = !!DELID||new URLSearchParams(location.search).get('applist')==='1';        // the app only wants the list of games in progress: no sound, no network, nothing saved. DELID: it wants this game deleted first
// Pocket Table has its own switches for effects and music: a sound plays only when both say yes. On the website there is no __appAudio.
const appLets=k => (window.__appAudio||{})[k]!==false, setSwitches=() => { SX.on(prefs.fx&&appLets('fx')); SX.musicOn(prefs.music&&appLets('music')); };
const LS = {get(k,d){ try{ const v=localStorage.getItem('hearthfold.'+k); return v==null?d:JSON.parse(v); }catch(e){ return d; } }, set(k,v,sure){ if(LISTONLY&&!sure) return true; try{ localStorage.setItem('hearthfold.'+k,JSON.stringify(v)); return true; }catch(e){ return false; } }};
const prefs = Object.assign({simple:false,hide:true,follow:true,explain:true,coach:true,alerts:null,via:'here',seen:{},fx:true,music:true,haptic:true,gfx:'auto',fast:false,lvl:1,n:2,x:E.X.FIRST,seats:{},nseats:{}},LS.get('prefs',{})||{});
const savePrefs = () => LS.set('prefs',prefs);
const WD = typeof WORLD!=='undefined'?WORLD:null, SX = typeof SFX!=='undefined'?SFX:{init:NOP,unlock:NOP,play:NOP,music:NOP,on:NOP,musicOn:NOP,hold:NOP};
const snd = (n,o) => { try{ SX.play(n,o); }catch(_){} };
function hap(kind){ if(!prefs.haptic) return; try{ if(NEAR.on){ window.webkit.messageHandlers.app.postMessage({op:'haptic',kind}); return; } }catch(_){} try{ if(navigator.userActivation&&navigator.userActivation.hasBeenActive&&navigator.vibrate) navigator.vibrate({light:8,medium:18,ok:[12,40,18]}[kind]||10); }catch(_){} }

// S is the real state, always up to date. V is what the screen shows: it follows S as each move is played out.
let games = LS.get('games',{})||{}, G=null, S=null, V=null, stack=[], applied=0, myName=LS.get('name','');
// "Report a problem" (the shared REPORT block). A saved game also holds codes that could claim a seat or send somebody alerts, and raw lines from other devices.
// So only the fields named here ever go; the rest are sent as a count, a yes, or just their names.
const REPKEYS='gid n x keep names bots moves role hostSeat mySeat oneSeat hadX table known newer named awaitSeat joinName wish net ver want exp buf moved mineAt lease lesson step created updated lastR done turn sum counted bestWas'.split(' '), REPOUT=['roster','held','sentA','nonce','alertIds'];
const repGame=g => { if(!g) return null; const o={}; for(const k of REPKEYS) if(g[k]!==undefined) o[k]=g[k]; return Object.assign(o,{taken:Object.keys(g.roster||{}),held:(g.held||[]).length,sentA:g.sentA?'set':null,others:Object.keys(g).filter(k => !REPKEYS.includes(k)&&!REPOUT.includes(k))}); };
REPORT.setup({game:'hearthfold',name:() => myName,state:() => ({home:!!ui.home,game:repGame(G),at:S?{v:S.v,moon:S.moon,cur:S.cur,ask:S.ask||null,over:!!S.over,hash:P.stateHash(S)}:null,screen:{sheet:ui.sheet?ui.sheet.k:null,view:ui.view||null,look:ui.look||null,pre:ui.pre||null,over:!!ui.over,playing:!!playing,valley:!!ui.w3on},prefs,lease:LS.get('lease',null),saved:Object.values(games).slice(0,40).map(g => ({gid:g.gid,n:g.n,x:g.x,role:g.role,moves:(g.moves||[]).length,done:!!g.done,lesson:g.lesson||undefined}))})});
// Pocket Table keeps one name for all its games. When it has one, it is this game's own name too, cut like the name box cuts it. False when there is none, or nothing of it can be used here.
const appName = () => P.cleanName((window.__appPlayer||{}).name), takeName = () => { const n=appName(); if(!n) return false; myName=n; LS.set('name',n); return true; }; takeName();
const ui = {home:true,sheet:null,pre:null,at:0,plan:null,look:null,follow:null,view:'valley',open:-1,toastQ:[],over:false,overSeen:null,cap:'',n:prefs.n,x:prefs.x,via:prefs.via,invite:null,jcode:'',nearBox:false,asTable:false,quietUntil:0,quietCap:0};
const isSmall = st => !!st&&!!(st.x&E.X.SMALL);

// ---------- who is who ----------
const HUE = {A:'#c8553d',B:'#3f7cac',C:'#7a9e3b',D:'#d9a02b',E:'#8a5a9e',F:'#3b8f83'};
const seats = () => E.seatsOf(V||S), bot = s => !!(G&&G.bots&&G.bots[s]!=null), isNet = () => !!(G&&G.role!=='local'), isTable = () => !!(G&&G.table);
const people = () => seats().filter(s => !bot(s)), oneHere = () => !!(G&&G.oneSeat&&G.oneSeat===G.mySeat), shared = () => !!(G&&(G.role==='local'||oneHere())&&people().length>1);       // several people on this device
const me = () => !G?null:isNet()&&!oneHere()?G.mySeat:shared()?(bot(V.cur||'A')?ui.lastMe||people()[0]:V.cur||ui.lastMe||people()[0]):people()[0];
// The table device plays only what everybody may see: never a card out of somebody's hand, and no choice of first cards.
const tableMay = c => !/^[hfd]/.test(c);
const canAct = () => !S||!G||S.over||!S.cur||bot(S.cur)?false:G.role==='local'||oneHere()?true:isTable()?!isOpen(G,S.cur)&&E.legal(S).some(tableMay):!G.oneSeat&&S.cur===G.mySeat, live = () => !playing&&V===S&&canAct();
// May this screen show w's cards in hand? On a shared device only on that player's turn, after they have said they're holding it.
const sees = w => !!V&&!isTable()&&(!!V.over||(shared()?w===V.cur&&(!prefs.hide||ui.open===w):w===me()));
const secrets = () => !!V&&!isSmall(V)&&!(V.x&E.X.FIRST), gate = () => secrets()&&shared()&&prefs.hide&&!V.over&&V.cur&&!bot(V.cur)&&ui.open!==V.cur&&!playing;
const nm = w => esc(G&&G.names[w]||w), whose = w => nm(w)==='You'?'Your':nm(w)+'’s', vb = (w,v) => nm(w)==='You'?v:/(o|s|sh|ch|x)$/.test(v)?v+'es':v+'s', looking = () => ui.look&&seats().includes(ui.look)?ui.look:ui.follow||me()||V.on||seats()[0];
const sN = (n,w,many) => n+' '+(n===1?w:many||w+'s');
// Is this move allowed right now, by this device? The rules judge any code; the table leaves out what needs a hand.
const legalNow = () => canAct()?E.legal(S).filter(c => !isTable()||tableMay(c)):[], mayNow = c => canAct()&&(!isTable()||tableMay(c))&&E.ok(S,c);

// ---------- playing moves out ----------
const Q=[]; let playing=false, tok=0, hurryF=NOP;
const wait = ms => new Promise(r => { const t=setTimeout(r,ms*(prefs.fast?.45:1)); hurryF=() => { clearTimeout(t); r(); }; });
const hurry = () => { if(!playing) return; if(WD) WD.rush(); hurryF(); };       // a finger on the valley hurries what is being shown, one thing at a time
const CUE = {go:'go',plough:'plough',sow:'sow',wall:'wall',room:'room',byre:'byre',renew:'renew',grow:'baby',card:'card',work:'work',wake:'wake',pay:'pay',feed:f => f.short?'debt':'feed',young:'young',lost:'lost',moon:'moon',night:'night',home:'home',first:'bell',undo:'undo',order:'order',owe:'debt',repay:'star',tree:'tree',hive:'hive',burn:'burn',over:'over'};
const GOT = {w:'wood',l:'clay',h:'heather',s:'stone',o:'oats',r:'roots',m:'meal',g:'geese',t:'goats',c:'cows',n:'ponies'};
const DUR = {go:620,get:320,pay:220,plough:520,sow:560,wall:600,room:760,byre:600,renew:900,grow:800,card:620,work:680,wake:300,feed:760,young:620,lost:520,reap:560,moon:1500,night:1700,home:800,first:420,burn:520,tree:520,hive:460,order:520,clear:520,drain:520,over:1200,owe:420,repay:420};
async function pump(){
  if(playing) return; playing=true; const t=tok;
  while(Q.length&&t===tok){
    const N=Q.shift(); V=N; render();
    for(const f of N.fx){
      if(t!==tok) return; const c=f.k==='get'?f.from==='cook'?'cook':f.from==='j'&&f.g.m?'fish':GOT[Object.keys(f.g)[0]]:typeof CUE[f.k]==='function'?CUE[f.k](f):CUE[f.k]; if(c) snd(c,{v:!f.w||f.w===me()||isTable()?1:.6});
      const cap=said(f,N); if(cap){ ui.cap=cap; drawSay(); }
      const ms=RM?Math.min(160,DUR[f.k]||0):DUR[f.k]||0; if(!in3d()){ await wait(ms); continue; }
      const shown=WD.play(open4(f)).catch(NOP); await (prefs.fast||RM?wait(ms).then(() => WD.rush()):Promise.all([shown,wait(ms)]));
    }
    if(in3d()&&t===tok) setModel();
  }
  if(t!==tok) return; playing=false; ui.cap=''; render(); after();
}
// What the valley is told to act out. A card's id stays in only when it was played in front of everybody, or this screen may see that hand.
const open4 = f => { if(f.c==null||f.k==='card'||f.k==='work'||f.k==='wake'||f.k==='order'||(f.w&&sees(f.w))) return f; const o={...f}; delete o.c; return o; };
function jump(){ tok++; Q.length=0; playing=false; ui.cap=''; S=V=stack[stack.length-1]; clearPick(); if(in3d()){ WD.rush(); setModel(true); } saveStore(); render(); after(); }
function clearPick(){ ui.pre=null; ui.plan=null; ui.at=0; ui.ideas=false; }

// ---------- making a move ----------
function commit(code){ const before=S; stack=P.step(stack,code); G.moves.push(code); applied=G.moves.length; S=stack[stack.length-1]; clearPick(); Q.push(S); sendMove(before); saveStore(); pump(); }
function act(code){ if(!live()||!mayNow(code)){ snd('no'); return false; } if(G.lesson&&!lessonMay(code)) return false; hap('light'); if(G.lesson) lessonMoved(); commit(code); return true; }
let botT=0, botOff=null, turnSeen='';
function after(){                                           // things that wait until the valley is still
  if(!S||ui.home||playing||V!==S) return; SX.music(S.over?'over':S.phase==='night'?'night':['spring','spring','summer','autumn','winter'][E.chapter(Math.max(1,S.moon||1))]); if(G.lesson) return lessonAfter();
  if(S.over){ if(ui.overSeen!==G.gid){ ui.overSeen=G.gid; ui.over=true; renderLayer(); } return; }
  if(!bot(S.cur)){ if(!shared()||ui.open===S.cur) ui.lastMe=S.cur; const k=S.cur+S.moon+S.phase+(S.P[S.cur].out||0); if(canAct()&&S.ask.k==='turn'&&k!==turnSeen){ turnSeen=k; if(S.v) snd('turn'); } return; }
  clearTimeout(botT); if(botOff){ botOff(); botOff=null; } if(quiet()){ botT=setTimeout(after,900); return; }
  // the host's device plays the computer; if it stays silent another device does (the same move, since it thinks in counted steps)
  const lead=G.role==='local'||(G.oneSeat?oneHere():G.role==='host'), wait0=lead?0:isTable()?9000:5000+1500*Math.max(0,seats().indexOf(G.mySeat)), g=G, s=S, w=S.cur;
  botT=setTimeout(() => { if(G!==g||S!==s||ui.home) return; const done=c => { botOff=null; if(G!==g||S!==s||ui.home) return; const L=E.legal(s); commit(c&&E.ok(s,c)?c:L[(s.v*7)%L.length]); };
    try{ if(typeof AI==='undefined') done(); else if(AI.moveAsync) botOff=AI.moveAsync(AI.view(s,w),g.bots[w],done); else done(AI.move(AI.view(s,w),g.bots[w],null)); }catch(e){ console.warn('computer player',e); done(); } },(S.ask.k==='turn'?(RM?250:560):160)*(prefs.fast?.4:1)+wait0);
}
let toastT=0; function toast(t,p){ ui.toastQ.push({t,p:p||''}); if(ui.toastQ.length>3) ui.toastQ.shift(); nextToast(); }
function nextToast(){ clearTimeout(toastT); renderLayer(); if(ui.toastQ.length) toastT=setTimeout(() => { ui.toastQ.shift(); nextToast(); },ui.toastQ[0].p?4600:2400); }
