// ===== UI 3: LOOK BEFORE A MOVE. A touch shows what a move would do; only its button does it. Bigger moves are plans: put together piece by piece, then one button. And taking back. =====
// ui.pre: the one code being looked at. ui.plan: walls, seeds, rooms, a meal... being put together. clearPick() (ui1) drops both, so neither outlives its question.
const LOOK_MS=240, mineNow=() => live()&&!!S.ask&&!gate(), ASKING=() => mineNow()&&(!isTable()||legalNow().length)?S.ask:null;
const PRE=() => ui.pre&&mineNow()&&mayNow(ui.pre)?ui.pre:null;
function preview(code){ if(!mineNow()||!mayNow(code)){ snd('no'); return; } if(G.lesson&&!lessonMay(code)) return; if(ui.pre!==code){ hap('light'); snd('tap'); } ui.pre=code; ui.ideas=false; ui.at=performance.now(); render(); }
function backOff(){ if(ui.pre) ui.pre=null; else ui.plan=null; render(); }

// ---------- plans ----------
const PLANNED={sow:1,walls:1,build:1,feed:1,keep:1,draft:1,burn:1};
function planNow(){ const a=ASKING(); if(!a||!PLANNED[a.k]) return null; const p=ui.plan; if(p&&p.k===a.k&&p.v===S.v) return p; const q=S.P[a.w], n={k:a.k,v:S.v};
  if(a.k==='sow') n.at={}; if(a.k==='walls'){ n.h=n.v2=0; n.t=null; } if(a.k==='build'){ n.R=[]; n.B=[]; n.mode=!a.byresOnly&&E.rooms1(S,a.w).length&&E.has(q,E.roomCost(S,a.w))?'room':'byre'; }
  if(a.k==='feed') n.d=new Array(E.DISH.length+E.swaps(S,a.w,'night').length).fill(0); if(a.k==='keep') n.n=Object.fromEntries(E.BEASTS.map(k => [k,q.g[k]||0])); if(a.k==='draft') n.f=n.t=null; if(a.k==='burn'){ const c=E.legal(S)[0]; n.n={q:parseInt(c[1],36),w:parseInt(c[2],36)}; } return ui.plan=n; }
const b4=L => E.b36(E.mask(L),4), d1=n => E.b36(n,1);
// The plan as a move, whether or not it may be made yet
function planCode(){ const p=planNow(), a=S&&S.ask; if(!p) return null; const w=a.w;
  switch(p.k){
    case 'sow': { const o=[], r=[]; for(const k in p.at) (p.at[k]==='o'?o:r).push(+k); return o.length+r.length?'s'+b4(o)+b4(r):null; }
    case 'walls': { const n=E.bits(p.h)+E.bits(p.v2); if(!n) return null; const L=E.wallPay(S,w,n,a.free), t=L.includes(p.t)?p.t:L.length?L[L.length-1]:0; return 'w'+E.b36(p.h,4)+E.b36(p.v2,4)+d1(t); }
    case 'build': return p.R.length+p.B.length?'b'+b4(p.R)+b4(p.B):null;
    case 'feed': return 'e'+p.d.map(d1).join(''); case 'keep': return 'a'+E.BEASTS.map(k => d1(p.n[k])).join(''); case 'burn': return 'k'+d1(p.n.q)+d1(p.n.w); case 'draft': return p.f&&p.t?'d'+p.f+p.t:null; } return null; }
// Why the plan can't be done as it stands, said so that it helps
function planWhy(){ const p=planNow(), a=S.ask, w=a.w, q=S.P[w], c=planCode(); if(c&&mayNow(c)) return '';
  switch(p.k){
    case 'sow': return 'Touch a field to choose its seed.';
    case 'walls': { const n=E.bits(p.h)+E.bits(p.v2), have=E.bits(q.h)+E.bits(q.v); if(!n) return 'Touch the plots you want closed in, or single edges.'; if(n+have>E.MAXWALL) return `That is ${sN(n+have-E.MAXWALL,'piece')} too many. A croft has ${E.MAXWALL} at most.`; if(!E.wallPay(S,w,n,a.free).length) return `${sN(n,'piece')} of wall, and you have ${many({w:q.g.w,s:q.g.s})||'no timber or stone'}.`; return E.pensOf(q,q.h|p.h,q.v|p.v2).length?'Every wall has to be part of a closed pen, and pens have to touch.':'This doesn’t close yet.'; }
    case 'build': return p.R.length+p.B.length?'There isn’t enough for all of this.':`Touch a plot for ${p.mode==='room'?'a new room':'a byre'}.`;
    case 'keep': { const over=E.BEASTS.reduce((t,k) => t+p.n[k],0); return over?'There isn’t room for all of them. Let some go.':''; }
    case 'feed': return 'That doesn’t work out.'; case 'draft': return `Choose ${!p.f&&!p.t?'one folk card and one fitting':!p.f?'one folk card':'one fitting'}.`; } return ''; }
// A finger on a plot or an edge while a plan is being made
function planTouch(kind,x){ const p=planNow(); if(!p) return false; const a=S.ask, w=a.w, q=S.P[w]; let hit=false;
  if(p.k==='sow'&&kind==='plot'&&q.fields.some(f => f.p===x&&!f.n)){ const used=k => Object.values(p.at).filter(z => z===k).length, free=Object.keys(p.at).length<a.n||p.at[x], now=p.at[x], room=k => free&&used(k)<q.g[k]; if(!now) p.at[x]=room('o')?'o':room('r')?'r':undefined; else if(now==='o'&&room('r')) p.at[x]='r'; else delete p.at[x]; if(!p.at[x]) delete p.at[x]; hit=true; }
  if(p.k==='walls'&&kind==='plot'&&!q.rooms.includes(x)&&!q.fields.some(f => f.p===x)){ for(const [k,i] of E.edgesOf(x)){ if(k==='h'){ if(!(E.NATURAL>>i&1)&&!B1(q.h,i)) p.h^=1<<i; } else if(!B1(q.v,i)) p.v2^=1<<i; } p.t=null; hit=true; }
  if(p.k==='walls'&&kind==='edge'){ const i=+x.slice(1); if(x[0]==='h'?!(E.NATURAL>>i&1)&&!B1(q.h,i):!B1(q.v,i)){ if(x[0]==='h') p.h^=1<<i; else p.v2^=1<<i; p.t=null; hit=true; } }
  if(p.k==='build'&&kind==='plot'){ if(p.R.includes(x)) p.R=p.R.filter(z => z!==x), hit=true; else if(p.B.includes(x)) p.B=p.B.filter(z => z!==x), hit=true; else if(p.mode==='room'&&E.rooms1(S,w,p.R).includes(x)) p.R=[...p.R,x], hit=true; else if(p.mode==='byre'&&E.byrePlots(S,w).includes(x)&&q.byres.length+p.B.length<E.MAXBYRE) p.B=[...p.B,x], hit=true; }
  if(hit){ ui.at=performance.now(); hap('light'); snd('tap'); } else snd('no'); render(); return true; }
// What the plan looks like on the croft: ghosts, for both views
function planGhosts(){ const o=[], p=planNow(), c=PRE(); if(p){ if(p.k==='sow') for(const k in p.at) o.push({kind:p.at[k]==='o'?'oats':'roots',p:+k}); if(p.k==='walls'){ for(const i of E.list(p.h)) o.push({kind:'wall',e:'h'+i,p:'h'+i}); for(const i of E.list(p.v2)) o.push({kind:'wall',e:'v'+i,p:'v'+i}); } if(p.k==='build'){ p.R.forEach(z => o.push({kind:'room',p:z})); p.B.forEach(z => o.push({kind:'byre',p:z})); } }
  if(c){ const x=parseInt(c[1],16); if(c[0]==='g') o.push({kind:'field',p:x}); if(c[0]==='t') o.push({kind:'tree',p:x}); if(c[0]==='b') E.list(parseInt(c.slice(5),36)).forEach(z => o.push({kind:'byre',p:z})); } return o; }
// Which plots and edges answer a finger now
function croftTouch(){ const a=ASKING(), o={plots:[],edges:[]}; if(!a) return o; const w=a.w, q=S.P[w], L=legalNow(), hex=c => parseInt(c[1],16), of=z => L.filter(c => z.includes(c[0])).map(hex);
  switch(a.k){ case 'plough': o.plots=of('g'); break; case 'sow': o.plots=q.fields.filter(f => !f.n).map(f => f.p); break; case 'orchard': o.plots=of('tv'); break; case 'drain': o.plots=of('q'); break; case 'clear': o.plots=of('l'); break; case 'byre': o.plots=E.byrePlots(S,w); break;
    case 'build': { const p=planNow(); o.plots=[...new Set([...(p.mode==='room'?E.rooms1(S,w,p.R):E.byrePlots(S,w).filter(z => !p.R.includes(z))),...p.R,...p.B])]; break; }
    case 'walls': { const solid=[...q.rooms,...q.fields.map(f => f.p),...(q.trees||[]).map(z => z.p),...(q.bog||[])]; for(let p=0;p<16;p++) if(!solid.includes(p)) o.plots.push(p); for(let i=4;i<16;i++) if(!B1(q.h,i)) o.edges.push('h'+i); for(let i=0;i<20;i++) if(!B1(q.v,i)) o.edges.push('v'+i); break; } } return o; }
// A finger on a plot when no plan is being made: the move that belongs to it
const plotCode=p => { const x=p.toString(16), L=legalNow(); return L.find(c => c.length===2&&'gtvql'.includes(c[0])&&c[1]===x)||(S.ask.k==='byre'?'b'+E.b36(0,4)+E.b36(1<<p,4):null); };

// ---------- what a move would do, in words and numbers ----------
const deep=(f,...x) => { try{ return typeof DEEP!=='undefined'&&DEEP[f]?DEEP[f](...x):''; }catch(e){ console.warn('words',f,e); return ''; } };
const chg=(k,a,b) => `<span class="ba" aria-label="${GOOD[k][0]}: from ${a} to ${b}">${gd(k)}${a}<i aria-hidden="true">→</i><b>${b}</b></span>`;
// The rules themselves say what changes: the move is tried on a copy, and only what happens to this player before anything else goes on counts. Nothing secret is read from it.
function gains(code){ const w=S.ask.w, o={}; let N; try{ N=E.apply(S,code); }catch(_){ return ''; } for(const f of N.fx){ if(f.k==='home'||f.k==='night'||f.k==='moon'||f.k==='go'&&f.w!==w) break; if(f.w!==w) continue; if(f.k==='get') for(const k in f.g) o[k]=(o[k]||0)+f.g[k]; if(f.k==='pay') for(const k in f.g) o[k]=(o[k]||0)-f.g[k]; }
  const q=S.P[w]; if(code[0]==='e'){ const z=E.dine(S,w,code); if(z) o.m=z.left-q.g.m; } return Object.keys(o).filter(k => o[k]&&GOOD[k]).map(k => chg(k,q.g[k]||0,(q.g[k]||0)+o[k])).join(''); }
const DOES={plough:'Break new ground for a field',build:'Build rooms and byres',byre:'Build a byre',first:'Go first next moon',fit:'Play a fitting',folk:'Ask one of the folk to help',workfit:'Build a work or play a fitting',work:'Build a work',walls:'Build walls for your beasts',sow:'Sow your fields',grow:'A child for the family',renew:'Make the whole cottage better',orchard:'Plant a tree or set up a hive',market:'Fill orders, buy and sell',drain:'Cut peat from a bog',clear:'Clear boulders and trees'};
const optSay=z => typeof z==='string'?DOES[z]||z:Array.isArray(z)?DOES[z[0]]||z[0]:(() => { const g={}, p={}; for(const k in z) if(z[k]>0) g[k]=z[k]; else p[k]=-z[k]; return `Take ${many(g)}${Object.keys(p).length?` for ${many(p)}`:''}`; })();
function placeSay(id,st=S||V){ const t=st&&deep('place',st,id); if(t) return t; const p=PLACES.by[id], A=st&&st.at[id], g=E.plus(A?A.g:{},p.take||{}), o=[]; if(Object.keys(g).some(k => g[k])) o.push('Take '+many(g)); for(const d of p.do||[]) o.push(d[0]==='pick'?d[1].map(optSay).join(', or '):(d.includes('opt')&&o.length?'then, if you like, '+DOES[d[0]].toLowerCase():DOES[d[0]])); const n=st&&E.need(st,p.tag); return o.join('; ')+'.'+(n?` The weather makes it cost ${sN(n,'meal')}.`:''); }
const costSay=g => many(g)||'nothing', cardN=(c,k) => `<b>${k} ${esc(c.name)}</b>`;
// {t: the move, s: what comes of it, b: the button, c: the card it is about, i: a picture}
function about(code){ const a=S.ask, w=a.w, q=S.P[w], k=code[0], x=code[1], z=deep('about',S,code), more=z&&z.say||'';
  switch(k){
    case 'p': return {t:PLACES.by[x].name,s:placeSay(x),b:'Go there'}; case 'P': return {t:`Join ${nm(S.at[x].who[0])} at ${PLACES.by[x].name.replace(/^The /,'the ')}`,s:`2 meals go to ${nm(S.at[x].who[0])}. ${placeSay(x)}`,b:'Join them'}; case 'z': return {t:'Stay by the fire',s:'Nowhere is left to go.',b:'Stay'};
    case 'x': { const n=parseInt(code[2],36); return {t:`Cook ${many({[x]:n})}`,s:'The fire is always there, also on somebody else’s busy moon.',b:'Cook'}; } case 'X': { const y=E.swaps(S,w,'any')[parseInt(x,36)], n=parseInt(code[2],36); return {t:`${many(E.times(y.pw.give,n))} for ${many(E.times(y.pw.get,n))}`,s:thing(y.z.c),b:'Swap'}; }
    case 'g': return {t:'Break this plot',s:`Oats sown here give ${E.holds('o',parseInt(x,16))} harvests, roots ${E.holds('r',parseInt(x,16))}.`,b:'Break ground'}; case 't': return {t:'Plant a plum tree here',s:'It bears a plum every hearth-night, from the second one on.',b:'Plant'}; case 'v': return {t:'Set up a hive by this tree',s:'It gives honey, and fields beside it hold one more.',b:'Set it up'}; case 'q': return {t:'Cut the peat here',s:'The bog is gone and the plot is free.',b:'Cut it'};
    case 'l': return {t:(q.wild.find(y => y.p===parseInt(x,16))||{}).k==='b'?'Clear this boulder':'Fell this tree',s:'The plot is free then.',b:'Clear it'}; case 'r': return {t:`Make the cottage ${MATN[q.mat+1]}`,s:`${sN(q.rooms.length,'room')}, ${costSay(E.renewCost(S,w))}. Worth ${sN(E.HOUSE[q.mat+1]-E.HOUSE[q.mat],'point')} more.`,b:'Do it'};
    case 's': { const o=E.list(parseInt(code.slice(1,5),36)), r=E.list(parseInt(code.slice(5),36)); return {t:`Sow ${many({o:o.length,r:r.length})}`,s:more||'You reap one from every field each hearth-night.',b:'Sow'}; }
    case 'w': { const n=E.bits(parseInt(code.slice(1,5),36))+E.bits(parseInt(code.slice(5,9),36)), h=q.h|parseInt(code.slice(1,5),36), v=q.v|parseInt(code.slice(5,9),36), T={...S,P:{...S.P,[w]:{...q,h,v}}}, L=E.pens(T,w); return {t:`Build ${sN(n,'piece')} of wall`,s:`${sN(L.length,'pen')} then, with room for ${L.map(y => y.cap).join(', ')}.`,b:'Build'}; }
    case 'b': { const R=E.bits(parseInt(code.slice(1,5),36)), B=E.bits(parseInt(code.slice(5),36)), t=[R?sN(R,'room'):'',B?sN(B,'byre'):''].filter(Boolean).join(' and '); return {t:`Build ${t}`,s:[R?`Room for ${sN(R,'more person','more people')}.`:'',B?'A byre in a pen makes room for 3 more beasts.':''].filter(Boolean).join(' '),b:'Build'}; }
    case 'm': { const y=W[x]; return {t:`Build the ${y.name.replace(/^The /,'')}`,s:`${code[2]==='1'?`Your fire pit goes back, and ${costSay(y.up)}`:costSay(y.cost)}. ${sN(y.pts,'point')}. ${deep('work',x)||''}`,b:'Build it',i:'work-'+x}; } case 'h': case 'f': { const id=code.slice(1,3); return {t:`Play ${C[id].name}`,s:deep('line',id)||more,b:'Play it',c:id}; }
    case 'c': return {t:optSay(a.L[+x]),s:'',b:'Choose this'}; case 'y': return {t:thing(a.c),s:a.L.map(optSay).join('; '),b:'Yes'}; case 'n': return {t:'Leave it',s:'',b:'Leave it'};
    case 'a': { const F=E.fireOf(S,w), out={}; E.BEASTS.forEach((y,i) => { const d=(q.g[y]||0)-parseInt(code[i+1],36); if(d) out[y]=d; }); return {t:Object.keys(out).length?`${Object.keys(F).length&&!a.young?'Cook':'Let go of'} ${many(out)}`:'Keep them all',s:'',b:'That’s settled'}; }
    case 'e': { const y=E.dine(S,w,code); return {t:y.short?`${sN(y.short,'meal')} short`:'Everybody eats',s:y.short?`${sN(y.short,'debt')}: ${sN(E.owed(q.debt+y.short)-E.owed(q.debt),'point')} less at the end, unless you pay it back.`:y.debt?`${sN(y.debt,'debt')} paid back.`:'',b:y.short?'Eat what there is':'Sit down to eat',warn:!!y.short}; }
    case 'd': return {t:`Keep ${C[code.slice(1,3)].name} and ${C[code.slice(3,5)].name}`,s:'The rest go on to the next player.',b:'Keep both'};
    case 'k': { const p=parseInt(x,36), t=parseInt(code[2],36), c=E.chill(q)-p-t; return {t:p+t?`Burn ${many({q:p,w:t})}`:'Burn nothing',s:c>0?`${c} too little to be warm: ${sN(c,'point')} less.`:'The whole cottage is warm.',b:'Do it',warn:c>0}; }
    case 'o': { const y=ORDERS.find(z => z.id===S.market.show[+x]); return {t:`Fill the order for ${many(y.give)}`,s:`${sN(y.pts,'point')}${Object.keys(y.get).length?' and '+many(y.get):''}.`,b:'Fill it'}; } case 'B': return {t:`Buy 1 ${GOOD[x][0]} for ${sN(S.market.price[x],'meal')}`,s:S.market.price[x]<3?'Its price goes up by one.':'Its price is as high as it gets.',b:'Buy'}; case 'V': return {t:`Sell 1 ${GOOD[x][0]} for ${sN(S.market.price[x]-1,'meal')}`,s:'Its price goes down by one.',b:'Sell'}; }
  return {t:'Do this',s:'',b:'Yes'}; }
const aboutOf=code => { try{ return about(code); }catch(e){ console.warn('look',code,e); return {t:'Do this',s:'',b:'Yes'}; } };
// The line that says it, with its button beside it
function preHTML(){ const code=PRE(); if(!code) return ''; const o=aboutOf(code); return `<div class="pre ${o.warn?'warn':''}" role="status"><span class="pt"><b>${o.t}</b><span class="nums">${gains(code)}</span>${o.s?`<small>${o.s}</small>`:''}</span><span class="pb"><button class="btn main" data-act="code" data-k="${code}">${o.b}</button><button class="btn no" data-act="unpre" aria-label="Not now">${ic('x')}</button></span></div>`; }

// ---------- the plan's own controls ----------
const step=(k,t,n,lo,hi,s='') => `<div class="stp"><span>${t}${s?`<small>${s}</small>`:''}</span><button class="rb" data-act="stp" data-k="${k}" data-d="-1" ${n<=lo?'disabled':''} aria-label="One less">−</button><b>${n}</b><button class="rb" data-act="stp" data-k="${k}" data-d="1" ${n>=hi?'disabled':''} aria-label="One more">+</button></div>`;
const DISHN={bo:['o','Bake'],ao:['o','Eat raw'],ar:['r','Eat raw'],r:['r','Cook'],g:['g','Cook'],t:['t','Cook'],c:['c','Cook'],n:['n','Cook'],ap:['p','Eat raw'],p:['p','Cook'],ay:['y','Eat'],debt:['m','Pay back a debt']};
function feedHTML(p){ const w=S.ask.w, q=S.P[w], F=E.fireOf(S,w), O=E.ovens(q).map(m => m+E.always(S,w,'bake')), K=E.swaps(S,w,'night'), D=E.DISH, now=E.dine(S,w,planCode())||{want:E.mouths(q),m:0,short:E.mouths(q)-q.g.m}, val={bo:O.length?`${O[0]} meals each`:'',ao:'1 meal',ar:'1 meal',ap:'1 meal',ay:'2 meals',debt:`${E.BACK} meals each`}, L=[];
  D.forEach((k,i) => { const g=DISHN[k][0], have=k==='debt'?q.debt:q.g[g]||0, ok=k==='bo'?O.length&&have:k==='debt'?q.debt:'rgtcnp'.includes(k)?F[k]&&have:have; if(!ok) return; const top=k==='bo'?Math.min(O.length,have):have; L.push(step(i,`${k==='debt'?'':gd(g)} ${DISHN[k][1]}${k==='debt'?'':' '+(k==='bo'?'oats':word(g,2))}`,p.d[i],0,top,val[k]||(F[k]?`${sN(F[k],'meal')} each`:''))); });
  K.forEach((z,i) => L.push(step(D.length+i,`${pile(z.pw.give)} ${thing(z.z.c)}`,p.d[D.length+i],0,E.most(q,z.pw),`${many(z.pw.get)} each`)));
  return `<div class="table-now ${now.short?'':'full'}"><b>${now.want-now.short} of ${now.want}</b> meals on the table<small>${sN(q.people,'person','people')}${q.baby?' and a baby':''}. ${q.g.m} in store${now.m?`, ${now.m} made`:''}${!now.short&&now.left?`, ${now.left} left over`:''}.</small></div><div class="stps">${L.join('')||'<p>There is nothing else to put on the table.</p>'}</div>${now.short&&L.length&&!mayAsk()?'<button class="btn" data-act="suggest">Suggest a meal</button>':''}`; }
function planHTML(){ const p=planNow(); if(!p) return ''; const a=S.ask, w=a.w, q=S.P[w], c=planCode(), ok=c&&mayNow(c), o=ok?aboutOf(c):null, why=ok?'':planWhy(); let mid='';
  if(p.k==='sow') mid=`<div class="chips"><span>${gd('o')} ${q.g.o-Object.values(p.at).filter(z => z==='o').length} left</span><span>${gd('r')} ${q.g.r-Object.values(p.at).filter(z => z==='r').length} left</span></div>`;
  if(p.k==='build'){ const can=!a.byresOnly, r=E.roomCost(S,w), y=E.byreCost(S,w); mid=can?`<div class="seg"><button data-act="pmode" data-v="room" class="${p.mode==='room'?'on':''}">Room<small>${costSay(r)}</small></button><button data-act="pmode" data-v="byre" class="${p.mode==='byre'?'on':''}">Byre<small>${costSay(y)}</small></button></div>`:''; }
  if(p.k==='walls'){ const n=E.bits(p.h)+E.bits(p.v2), L=n?E.wallPay(S,w,n,a.free):[]; if(ok&&L.length>1){ const t=parseInt(c[9],36); mid=step('t',`${gd('w')} from timber`,t,L[0],L[L.length-1],`${L[L.length-1]-t+(L[0])} from stone`); } }
  if(p.k==='feed') mid=feedHTML(p); if(p.k==='keep') mid=`<div class="stps">${E.BEASTS.filter(k => q.g[k]).map(k => step(k,`${gd(k)} Keep ${word(k,2)}`,p.n[k],0,q.g[k],`of ${q.g[k]}`)).join('')}</div>`;
  if(p.k==='burn'){ const n=E.chill(q); mid=`<div class="stps">${['q','w'].filter(k => q.g[k]).map(k => step(k,`${gd(k)} Burn ${k==='q'?'peat':'timber'}`,p.n[k],0,Math.min(q.g[k],n-p.n[k==='q'?'w':'q']),`of ${q.g[k]}`)).join('')}</div>`; }
  const any=p.k==='walls'?p.h|p.v2:p.k==='sow'?Object.keys(p.at).length:p.k==='build'?p.R.length+p.B.length:0;
  return `<div class="plan k-${p.k}">${mid}<div class="pre ${o&&o.warn?'warn':''}"><span class="pt"><b>${o?o.t:esc(why)}</b>${o?`<span class="nums">${p.k==='feed'?'':gains(c)}</span>${o.s?`<small>${o.s}</small>`:''}`:''}</span><span class="pb">${ok?`<button class="btn main" data-act="code" data-k="${c}">${o.b}</button>`:''}${any?`<button class="btn no" data-act="unplan">Start over</button>`:''}</span></div>${a.opt?'<button class="btn skip" data-act="code" data-k="n">Not this time</button>':''}</div>`; }

// ---------- ideas ----------
// The light bulb: up to three things worth doing now, and why. It knows only what this player may know. Touching one shows it, like any other touch; the button stays yours.
let ideaFor=null, ideas=null, ideaStop=null;
const mayAsk=() => { const a=ASKING(); return !!(prefs.coach&&a&&!G.lesson&&!isTable()&&sees(a.w)&&typeof AI!=='undefined'&&AI.advice); };
function thinkUp(){ if(ideaFor===S) return; if(ideaStop){ ideaStop(); ideaStop=null; } const s=S; ideaFor=s; ideas=null; const done=L => { if(ideaFor!==s||S!==s) return; ideaStop=null; ideas=(L||[]).filter(z => mayNow(z.code)).slice(0,3); if(ui.ideas) render(); }, view=() => AI.view(s,s.ask.w);
  try{ if(AI.adviceAsync) ideaStop=AI.adviceAsync(view(),done); else{ const t=setTimeout(() => { try{ done(AI.advice(view())); }catch(e){ console.warn('ideas',e); done([]); } },60); ideaStop=() => clearTimeout(t); } }catch(e){ console.warn('ideas',e); done([]); } }
const bulb=() => mayAsk()?`<button class="ib bulb ${ui.ideas?'on':''}" data-act="ideas" aria-label="Ideas" aria-expanded="${!!ui.ideas}">${ic('bulb')}</button>`:'';
// the reason without the name of what it is about, which stands above it
const whyOf=z => { const t=String(z.why||''), h=aboutOf(z.code).t, i=t.indexOf(': '); return i>0&&(h.includes(t.slice(0,i))||t.slice(0,i).includes(h))?t[i+2].toUpperCase()+t.slice(i+3):t; };
function ideasHTML(){ if(!ui.ideas||!mayAsk()) return ''; if(ideaFor!==S||!ideas) return '<div class="ideas"><p>Thinking it over…</p></div>'; return `<div class="ideas" role="group" aria-label="Ideas">${ideas.map((z,i) => `<button class="idea" data-act="idea" data-i="${i}"><b>${aboutOf(z.code).t}</b><small>${esc(whyOf(z))}</small></button>`).join('')||'<p>Nothing stands out. Do what you like best.</p>'}</div>`; }
// A whole plan from its move, so an idea can be looked at, changed, and done or not
function planFrom(code){ const a=S.ask, p=planNow(), m=i => E.list(parseInt(code.slice(i,i+4),36)); if(!p) return false;
  if(a.k==='sow'){ p.at={}; m(1).forEach(x => { p.at[x]='o'; }); m(5).forEach(x => { p.at[x]='r'; }); } if(a.k==='walls'){ p.h=parseInt(code.slice(1,5),36); p.v2=parseInt(code.slice(5,9),36); p.t=parseInt(code[9],36); } if(a.k==='build'){ p.R=m(1); p.B=m(5); p.mode=p.R.length?'room':'byre'; }
  if(a.k==='feed') p.d=[...code.slice(1)].map(c => parseInt(c,36)); if(a.k==='keep') E.BEASTS.forEach((k,i) => { p.n[k]=parseInt(code[i+1],36); }); if(a.k==='draft'){ p.f=code.slice(1,3); p.t=code.slice(3,5); } if(a.k==='burn') p.n={q:parseInt(code[1],36),w:parseInt(code[2],36)}; return true; }
function showIdea(z){ ui.ideas=false; hap('light'); snd('tap'); if(PLANNED[S.ask.k]&&z.code!=='n'){ ui.pre=null; planFrom(z.code); ui.at=performance.now(); return render(); } if(S.ask.k==='turn'&&'pP'.includes(z.code[0])){ ui.view='valley'; ui.viewV=V.v; ui.viewA=S.ask.k; } preview(z.code); }

// ---------- taking back ----------
// Your own steps, one after another, as long as nothing new came to light. Moves are numbered up to 1,295 between devices, and an undo costs two, so there is a limit.
const UNDOS=200;
function whyNotBack(){ if(!G||!S) return 'There’s nothing to undo.'; if(G.lesson) return 'A lesson only goes forward. You can start it again from the menu.'; if(S.over) return 'The year is over.'; const prev=stack[stack.length-2], mine=S.by&&S.by===(shared()?ui.lastMe:me());
  if(!prev) return 'You haven’t done anything yet.'; if(S.by!==S.cur||prev.cur!==S.cur) return mine?'Your turn is over, so it stays.':'You haven’t done anything yet this turn.'; if(!live()) return playing||V!==S?'Wait until everything has settled.':'It isn’t your turn.'; if(isTable()) return 'Each player undoes on their own device.';
  if(G.moves.reduce((n,c) => n+(c==='u'),0)>=UNDOS) return 'Undo has been used too often in this game.'; return {moon:'A new moon has begun, so it stays.',luck:'Something came by luck, so it stays.',card:'A new card came to light, so it stays.',phase:'Night has come, so it stays.','':''}[P.news(prev,S)]; }
const canUndo=() => !whyNotBack();
// Always in the same place. Pale when there is nothing to take back, and then it says why
function undoB(){ const no=whyNotBack(); return `<button class="ib un ${no?'off':''}" data-act="${no?'noundo':'undo'}" aria-label="Undo${no?', not possible now':''}">${ic('back')}<small>Undo</small></button>`; }
const PLAN_DO={ ideas:() => { if(!mayAsk()) return; ui.ideas=!ui.ideas; snd('tap'); if(ui.ideas) thinkUp(); render(); }, idea:d => { const z=ideas&&ideas[+d.i]; if(z&&mineNow()&&ideaFor===S) showIdea(z); },
  pick:d => preview(d.k), unpre:() => backOff(), unplan:() => { ui.plan=null; snd('tap'); render(); }, noundo:() => { snd('no'); toast('Nothing to undo',whyNotBack()); }, pmode:d => { const p=planNow(); if(p){ p.mode=d.v; snd('tap'); render(); } },
  plot:d => { const p=+d.p; if(planTouch('plot',p)) return; const c=mineNow()&&plotCode(p); if(c) preview(c); else snd('no'); }, edge:d => planTouch('edge',d.e), suggest:() => { const p=planNow(), L=E.meals(S,S.ask.w); if(p&&L.length){ p.d=[...L[0].slice(1)].map(c => parseInt(c,36)); ui.at=performance.now(); snd('tap'); render(); } },
  stp:d => { const p=planNow(), n=+d.d; if(!p) return; if(p.k==='feed') p.d[+d.k]=Math.max(0,p.d[+d.k]+n); else if(p.k==='keep'||p.k==='burn') p.n[d.k]=Math.max(0,p.n[d.k]+n); else if(p.k==='walls'){ const c=planCode(); p.t=parseInt(c[9],36)+n; } ui.at=performance.now(); snd('tap'); render(); },
  dpick:d => { const p=planNow(); if(!p||p.k!=='draft') return; const k=C[d.c].k==='f'?'f':'t'; p[k]=p[k]===d.c?null:d.c; snd('tap'); render(); } };
