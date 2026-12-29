// The computer players: always a legal move, no peeking, the same answer every time, stronger level by level. run_ai.py puts a PART = {part, ...} in front.
let fails=0; const out={part:PART.part,games:0,moves:0,views:0,twice:0,later:0,tips:0,met:{},ms:{},cnt:{},worst:{},said:{}}, fail=(m,S) => { if(fails++<8) print('FAIL '+m+(S?' ['+S.gid0+' n'+S.n+' x'+S.x+' moon '+S.moon+' v'+S.v+' '+(S.ask&&S.ask.k)+']':'')); };
const dice=seed => { let r=seed>>>0; return n => { r=(Math.imul(r,1103515245)+12345)>>>0; return Math.floor(r/4294967296*n); }; };
const same=(a,b) => JSON.stringify(a)===JSON.stringify(b), sorted=a => a.slice().sort();
const Q=[]; const wait=globalThis.setTimeout; globalThis.setTimeout=(f,ms) => { Q.push(f); return 0; }; const drain=() => { let k=0; while(Q.length&&k++<1e5) Q.shift()(); };
// Made-up cards, so that every trigger, every effect and every lasting help in the vocabulary is met, whatever the real deck holds.
if(PART.made){ const all=[
  ['f',{on:'now',do:[['get',{w:2}],['later',3,{m:1}]]}],['f',{on:'now',do:[['plough',2]]}],['t',{on:'now',do:[['sow',2]]}],['t',{on:'now',do:[['walls',3]]}],['f',{on:'now',do:[['byre']]}],['f',{on:'now',do:[['build']]}],['f',{on:'now',do:[['renew']]}],['f',{on:'now',do:[['grow']]}],['f',{on:'now',do:[['folk',0,1]]}],['f',{on:'now',do:[['fit']]}],['t',{on:'now',do:[['work']]}],
  ['f',{on:'now',do:[['draw','f',2],['draw','t',1]]}],['t',{on:'now',do:[['pick',[{o:1},'plough',['walls',2],{c:1,m:-2}]]]}],['f',{on:'now',do:[['first']]}],['f',{on:'now',do:[['get',{c:1,m:2}],['owe',2]]}],['f',{on:'now',do:[['repay',1],['get',{o:1}]]}],['f',{on:'use',at:'wood',opt:true,do:[['pay',{m:1}],['plough',1]]}],['t',{on:'use',at:['clay','moor'],do:[['get',{s:1}]]}],['f',{on:'they',at:'tarn',do:[['get',{m:1}]]}],
  ['f',{on:'moon',from:4,to:9,do:[['get',{h:1}]]}],['f',{on:'night',if:['wet',1],do:[['get',{m:3}]]}],['t',{on:'young',if:['beasts',2],do:[['get',{r:1}]]}],['f',{on:'did',at:['plough','sow','walls','byre','room','renew','grow','work','folk','fit','reap','feed','tree','hive','order','clear','drain'],do:[['get',{l:1}]]}],['t',{on:'did',at:'grow',once:1,do:[['get',{g:2}]]}],
  ['f',{on:'swap',when:'any',give:{h:1},get:{m:2}}],['t',{on:'swap',when:'moon',give:{l:1},get:{s:1},max:1}],['t',{on:'swap',when:'night',give:{r:1},get:{m:4,w:1},max:2}],['t',{on:'always',is:{less:{room:{w:1,l:1},renew:{h:1},byre:{w:1},wall:{w:1},work:{l:1},fit:{w:1},folk:{m:1}}}}],['f',{on:'always',is:{hardy:1,dog:1,pen:1,byre:1}}],['t',{on:'always',is:{beds:1,cook:1,bake:1,sown:1}}],
  ['f',{on:'end',n:'beasts',per:2,pts:1,max:4}],['t',{on:'end',n:'timber',have:[[2,1],[4,2]]}],['t',{on:'end',n:'empty',per:1,pts:-1,max:3}],['f',{on:'something new',do:[['get',{w:1}]]}]];
  let i=0; const B='0123456789abcdefghijklmnopqrstuvwxyz'; for(let r=0;r<2;r++) for(const [k,pw] of all){ const c={id:'y'+B[i%36],k,name:'Made '+i,pow:[pw]}; if(i>35) c.id='z'+B[i%36]; if(k==='t') c.cost=[{w:1},{l:1},{},{s:1}][i%4]; if(i%5===4) c.alt={m:2}; if(i%7===3) c.req=[['people',2]]; if(i%7===5) c.req=[['fields',0,1]]; c.pts=i%3?0:1; i++; if(C[c.id]) continue; CARDS.push(c); C[c.id]=c; } }

// ---- Written apart from AI.view on purpose: deal again everything a seat can't see. The view must come out the same, to the letter.
const TABLE=['n','x','v','moon','phase','first','bell','on','cur','at','open','works','todo','ask','over','wind','by'], SECRET=['gid','rng','next','deckF','deckT','disc','wx'], EITHER=['P','fx','gid0','packs','market'];
const CROFT=['g','people','baby','out','rooms','mat','fields','h','v','byres','done','works','debt','later','last','trees','bog','wild','orders','cold','joined','wu','cleared','kept'];
const stir=(a,d) => { for(let i=a.length-1;i>0;i--){ const j=d(i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; };
function scramble(S,w,d){
  const Z=E.clone(S), rest=E.SEATS.slice(0,S.n).filter(o => o!==w);
  for(const [hand,deck,key] of [['folk','deckF','f'],['fits','deckT','t']]){ const L=[Z[deck],...rest.map(o => Z.P[o][hand]),...(Z.packs?rest.map(o => Z.packs[o][key]):[])], pool=stir([].concat(...L),d); for(const a of L) for(let i=0;i<a.length;i++) a[i]=pool.pop(); }
  Z.next=[].concat(...[0,1,2,3,4].map(c => stir(Z.next.filter(id => PLACES.by[id].ch===c),d))); if(Z.wx) stir(Z.wx,d); if(Z.market) stir(Z.market.deck,d); Z.rng=d(2**31); Z.gid='other'; Z.fx=[{k:'draw',w:rest[0]||w,t:'f'}]; return Z;
}
function checkView(S,w,d){
  for(const k in S) if(![...TABLE,...SECRET,...EITHER].includes(k)) fail('a field of the state that nobody has sorted into open or hidden: '+k,S);
  for(const k in S.P[w]) if(![...CROFT,'folk','fits'].includes(k)) fail('a field of a croft that nobody has sorted into open or hidden: '+k,S);
  const V=AI.view(S,w), before=JSON.stringify(S); out.views++;
  for(const k of TABLE) if(S[k]!==undefined&&!same(S[k],V[k])) fail('the view changes something everybody sees: '+k,S);
  for(const o of E.seatsOf(S)){ for(const k of CROFT) if(!same(S.P[o][k],V.P[o][k])) fail('the view of a croft is wrong: '+k,S); for(const h of ['folk','fits']) if(S.P[o][h].length!==V.P[o][h].length||o===w&&!same(S.P[o][h],V.P[o][h])) fail('the view of a hand is wrong',S); }
  for(const [h,deck,key] of [['folk','deckF','f'],['fits','deckT','t']]){ const heap=z => sorted([].concat(z[deck],...E.seatsOf(z).map(o => z.P[o][h]),...(z.packs?E.seatsOf(z).map(o => z.packs[o][key]):[]))); if(!same(heap(S),heap(V))) fail('the view loses or adds cards',S); }
  if(!same(sorted(S.next),sorted(V.next))) fail('the view has other places to come',S); if(S.packs&&!same(S.packs[w],V.packs[w])) fail('the own pack is wrong',S);
  for(let i=0;i<2;i++) if(!same(AI.view(scramble(S,w,d),w),V)) fail('the view shows something hidden',S);
  if(S.cur===w&&!same(sorted(E.legal(S)),sorted(E.legal(V)))) fail('the view has other moves',S);
  for(const h of ['folk','fits']) for(const id of S.P[w][h]) E.costs(C[id]).forEach((_,j) => { if(!same(E.cardCost(S,w,id,j,h==='folk'?1:0),E.cardCost(V,w,id,j,h==='folk'?1:0))) fail('a card costs something else in the view: '+id,S); });
  if(!same(AI.view(V,w),V)) fail('a view of the view is another view',S); if(JSON.stringify(S)!==before) fail('looking changed the state',S); return V;
}
const clock=(k,t) => { out.ms[k]=(out.ms[k]||0)+t; out.cnt[k]=(out.cnt[k]||0)+1; if(t>(out.worst[k]||0)) out.worst[k]=t; };
// How much a decision may cost: a card may play a card that opens the market that ends in another question, and all of that is tried for every place. MANY is about a quarter of a second in jsc on an idle Mac.
const MANY=3000, many=(what,S) => { const n=AI._.cost(); if(n>(out.most||0)) out.most=n; if(n>MANY) fail(what+' took '+n+' tries, more than '+MANY,S); };
function play(gid,n,x,lv,each,keep){
  let S=E.newGame({gid,n,x,keep}), k=0; if(keep&&(S.P.A.kept||[]).length!==keep.length) fail('the folk who should come along are not there',S); S.gid0=gid; while(!S.over){ const w=S.cur, V=each?each(S,w,k):AI.view(S,w), t=preciseTime(), c=AI.move(V,lv[w],null), dt=preciseTime()-t; if(E.legal(V).length>1) clock(lv[w]+' '+(S.ask.k==='turn'?'turn':'other'),dt);
    if(E.legal(V).length>1) many('a move at level '+lv[w],S);
    if(!E.ok(S,c)||!P.MOVE.test(c)){ fail('not a legal move: '+c+' at level '+lv[w],S); return null; } out.met[S.ask.k]=(out.met[S.ask.k]||0)+1; if(each) each.after(S,V,c,lv[w],k); S=E.apply(S,c); S.gid0=gid; out.moves++; if(++k>1290){ fail('a game that never ends',S); return null; } } out.games++; return S; }

// Walls on many crofts, with cards that make them cheaper: a player with a question always has an answer (found 2026-12-29: a saving that needs two pens was counted too early)
if(PART.part==='whole'){ const d=dice(E.seedOf('walls'+PART.games[0][0])), saves=CARDS.filter(c => (c.pow||[]).some(z => z.is&&z.is.less&&z.is.less.wall)).map(c => c.id); out.walls=0;
  for(let i=0;i<160;i++){ const S=E.newGame({gid:'walls'+PART.games[0][0]+i,n:1,x:i<saves.length?31:[0,16,31,64][i%4]}); while(S.ask.k!=='turn') Object.assign(S,E.apply(S,E.legal(S)[0])); const q=S.P.A; S.gid0=S.gid; q.g.w=30; for(let j=Math.floor(d()*3);j>0;j--){ const L=E.wallPlans(S,'A',0); if(!L.length) break; const z=L[Math.floor(d()*L.length)]; q.h|=z[0]; q.v|=z[1]; } if(d()<.7) q.done=[{c:saves[Math.floor(d()*saves.length)]}];
    q.g.w=1+Math.floor(d()*12); q.g.s=Math.floor(d()*4); S.ask={w:'A',src:null,k:'walls',free:Math.floor(d()*3)};
    if(i<saves.length){ Object.assign(q,{h:16,v:3,rooms:[4,8],fields:[{p:10,k:'',n:0}],wild:[{p:7,k:'t'},{p:5,k:'t'},{p:13,k:'t'},{p:3,k:'s'}],trees:[{p:9,age:1}],bog:[2],done:[{c:saves[i]}]}); q.g.w=10; q.g.s=0; S.ask.free=0; }      // the croft it was found on, with each such card
    if(!E.legal(S).length) continue; out.walls++; const V=AI.view(S,'A');
    for(const wide of [false,true]){ const L=AI._.ideas(V,'A',wide); if(!L.length||L.some(c => !E.ok(S,c))) fail('no walls to think about, or some that are not allowed: '+L.length,S); } for(const l of [0,1]) if(!E.ok(S,AI.move(V,l,null))) fail('no answer to a question about walls at level '+l,S); } }
if(PART.part==='whole') for(const [gid,n,x,L,along] of PART.games){
  const d=dice(E.seedOf(gid)), lv=Object.fromEntries(E.SEATS.slice(0,n).map((w,i) => [w,L[i]])), each=(S,w,k) => { if(k%PART.every===0) for(const o of E.seatsOf(S)) if(o!==w) checkView(S,o,d); return k%5===0||S.ask.k==='draft'?checkView(S,w,d):AI.view(S,w); };
  const asked=new Set(); each.after=(S,V,c,l,k) => { const w=S.cur, now=(k+n)%PART.every===0; if(!now&&asked.has(S.ask.k)) return; asked.add(S.ask.k);      // every kind of question in every game at least once
    if(AI.move(AI.view(scramble(S,w,d),w),l,null)!==c) fail('another answer the second time',S); out.twice++;
    let z=null; AI.moveAsync(V,l,m => { z=m; }); drain(); if(z!==c) fail('another answer in slices: '+z+' and not '+c,S); out.later++;
    const A=AI.advice(V); many('advice',S); if(!same(A,AI.advice(AI.view(scramble(S,w,d),w)))) fail('other advice the second time',S); z=null; AI.adviceAsync(V,m => { z=m; }); drain(); if(!same(A,z)) fail('other advice in slices',S);
    z=0; AI.adviceAsync(V,() => { z=1; })(); AI.moveAsync(V,l,() => { z=1; })(); drain(); if(z) fail('called off, but it answered',S);
    if(!Array.isArray(A)||!A.length||A.length>3||new Set(A.map(a => a.code)).size<A.length) fail('advice of '+(A&&A.length),S);
    for(const a of A||[]){ if(!E.ok(S,a.code)) fail('advice that is not allowed: '+a.code,S); if(typeof a.why!=='string'||a.why.length<12||a.why.length>=110||!/^[A-Z].*\.$/.test(a.why)||/undefined|NaN|null|\bphone\b|you must|the The|  /.test(a.why)) fail('odd words: '+a.why,S); const s=out.said[S.ask.k]=out.said[S.ask.k]||[]; if(s.length<4) s.push(a.code+' '+a.why); } out.tips++; };
  play(gid,n,x,lv,each,along?stir(CARDS.filter(c => c.k==='f'&&!c.x&&!c.np).map(c => c.id),d).slice(0,along):undefined); }

if(PART.part==='tries') for(const [gid,n,x] of PART.games){ let S=E.newGame({gid,n,x}); S.gid0=gid; while(!S.over){ const V=AI.view(S,S.cur), L=E.legal(V); let c=L[0]; if(L.length>1){ AI.move(V,2,null); many('a move at level 2',S); if(S.v%4===0){ AI.advice(V); many('advice',S); } c=AI.move(V,1,null); out.moves++; } S=E.apply(S,c); S.gid0=gid; } out.games++; }

if(PART.part==='match'){ Object.assign(out,{pts:{a:0,b:0},na:0,nb:0,first:0,firstN:0}); const xs=PART.xs;
  for(let g=PART.from;g<PART.from+PART.n;g++) for(let s=0;s<PART.seats;s++){ const W=E.SEATS.slice(0,PART.seats), me=W[s], S=play('m'+g.toString(36),PART.seats,xs[g%xs.length],Object.fromEntries(W.map(w => [w,w===me?PART.a:PART.b]))); if(!S) continue;
    out.firstN++; if(S.over.win.includes(me)) out.first+=1/S.over.win.length; for(const w of W){ if(w===me){ out.pts.a+=S.over.pts[w]; out.na++; } else { out.pts.b+=S.over.pts[w]; out.nb++; } } } }

if(PART.part==='score'){ Object.assign(out,{pts:[],debts:0}); for(let g=PART.from;g<PART.from+PART.n;g++){ const S=play('s'+g.toString(36),PART.seats,PART.xs[g%PART.xs.length],Object.fromEntries(E.SEATS.slice(0,PART.seats).map(w => [w,PART.a]))); if(S) for(const w of E.seatsOf(S)){ out.pts.push(S.over.pts[w]); out.debts+=S.P[w].debt; } } }
print('RESULT '+JSON.stringify({...out,fails}));
