// ===== ENGINE: the rules of Hearthfold. Pure: apply(state, code) returns a new state. Needs places.js and cards.js. =====
// One player decides at a time (S.cur). Work waits on a stack (S.todo); when a step needs a choice it sets S.ask and stops.
const E = (() => {
const SEATS = ['A','B','C','D','E','F'];
const X = {ORCHARD:1, VANE:2, MARKET:4, WINTER:8, WILD:16, NEIGHBOUR:32, FIRST:64, DRAFT:128, SMALL:256, BARNS:512};
const SFMOONS = 8, SFPEOPLE = 2, SFHELP = 4, SFLEDGER = {geese:[3,6,9,12], goats:[2,5,8,11], cows:[1,3,5,8], ponies:[1,2,4,6]};          // the Small Fold: eight moons, two people each and a third from moon 4, creatures only
const MOONS = 12, NIGHTS = [3,6,8,10,12], CHAPTERS = [3,3,2,2,2], ROOMMAT = ['w','l','s'];
const GOODS = ['w','l','h','s','o','r','m','p','y','q'], BEASTS = ['g','t','c','n'], BUILD = ['w','l','h','s'];
const ROOM = {mat:4, h:2}, RENEW = {mat:1, more:1}, BYRE = {w:1, h:1}, MAXWALL = 16, MAXBYRE = 4, MAXFOLK = 5, BACK = 3;
const CROP = {o:[2,4], r:[3,2]}, WARM = 3;                     // what a sown field holds on the hill and by the beck: oats like water, roots don't. WARM: fuel for a timber cottage, one less as cob, two less as stone
const KID = 4, HOUSE = [0,3,7], ROW = 2, WEAK = 2, SFWEAK = 3, owed = n => n*(n+1)/2;      // points: a child born here, the cottage by what it is made of, a row of plots with nothing unused, the weakest line again, and what n debts cost
const RAW = {o:1, r:1, p:1, y:2};                            // meals for eating it as it is
// Stars: how many it takes for the first, second, third and fourth.
const LEDGER = {fields:[1,3,4,6], penned:[2,4,6,9], oats:[2,4,6,9], roots:[1,2,4,6], geese:[2,4,6,8], goats:[1,3,4,6], cows:[1,2,3,5], orchard:[1,2,3,4], ponies:[1,2,3,5]};
const small = S => !!(S.x&X.SMALL), moonsOf = S => small(S)?SFMOONS:MOONS, nightsOf = S => small(S)?[]:NIGHTS, ledgerOf = S => small(S)?SFLEDGER:LEDGER;
const clone = o => { if(o===null||typeof o!=='object') return o; if(Array.isArray(o)){ const a=new Array(o.length); for(let i=0;i<o.length;i++) a[i]=clone(o[i]); return a; } const r={}; for(const k in o){ const v=o[k]; if(v!==undefined) r[k]=clone(v); } return r; };
const maxSeats = x => x & X.SMALL ? 2 : 6, minSeats = x => x & X.SMALL ? 2 : 1;
function rnd(S){ let t=(S.rng=(S.rng+0x6D2B79F5)|0); t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }
function seedOf(s){ let h=0x811c9dc5; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193); } return h|0; }
function shuffle(S,a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(rnd(S)*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
const seatsOf = S => SEATS.slice(0,S.n), after = (S,w) => { const L=seatsOf(S), i=L.indexOf(w); return [...L.slice(i+1),...L.slice(0,i)]; }, order = S => [S.first,...after(S,S.first)];
const say = (S,w,k,o) => { S.fx.push(Object.assign({k,w},o)); };
const b36 = (n,w) => n.toString(36).padStart(w,'0'), bits = m => { let n=0; for(;m;m&=m-1) n++; return n; }, list = m => { const o=[]; for(let i=0;i<20;i++) if(m>>i&1) o.push(i); return o; }, mask = L => L.reduce((m,i) => m|1<<i,0);
const chapter = moon => { let c=0, k=0; while(c<4&&moon>(k+=CHAPTERS[c])) c++; return c; };

// ---- the lie of the land. Plot p = row*4+col. Edges: h[row*4+col] above a plot (row 4: the beck), v[row*5+col] left of it (col 4: the right side).
const near = p => { const r=p>>2, c=p&3, o=[]; if(r) o.push(p-4); if(r<3) o.push(p+4); if(c) o.push(p-1); if(c<3) o.push(p+1); return o; };
const BECK = p => p>11, edgesOf = p => { const r=p>>2, c=p&3; return [['h',r*4+c],['h',r*4+4+c],['v',r*5+c],['v',r*5+c+1]]; };
const NATURAL = 0xF000F;                                      // h edges 0-3 (crag) and 16-19 (beck)
const treesAt = q => (q.trees||[]).map(z => z.p), wild = q => (q.wild||[]).map(z => z.p);
const used = q => [...q.rooms,...q.fields.map(f => f.p),...treesAt(q)];
const bare = (q,p) => !used(q).includes(p)&&!wild(q).includes(p)&&!(q.bog||[]).includes(p);        // nothing on it but, perhaps, a byre or a wall
// Pens: the closed regions the walls make. [{plots, byres, cap}], in order of their first plot.
function pensOf(q,h=q.h,v=q.v){
  const seen=new Array(16).fill(0), out=[], H=h|NATURAL, solid=mask(used(q));
  for(let s=0;s<16;s++){
    if(seen[s]) continue; const go=[s], plots=[]; let open=false; seen[s]=1;
    while(go.length){ const p=go.pop(), r=p>>2, c=p&3; plots.push(p); if(solid>>p&1) open=true;
      const step=(wall,q2,edge) => { if(wall) return; if(edge) open=true; else if(!seen[q2]){ seen[q2]=1; go.push(q2); } };
      step(H>>(r*4+c)&1,p-4,r===0); step(H>>(r*4+4+c)&1,p+4,r===3); step(v>>(r*5+c)&1,p-1,c===0); step(v>>(r*5+c+1)&1,p+1,c===3); }
    if(!open) out.push(plots.sort((a,b) => a-b));
  }
  return out;
}
function pens(S,w){ const q=S.P[w], W0=wild(q), bonus=always(S,w,'pen'); return pensOf(q).map(plots => { const by=q.byres.filter(p => plots.includes(p)).length, good=plots.filter(p => !(q.wild||[]).some(z => z.p===p&&z.k!=='s')).length, spring=(q.wild||[]).some(z => z.k==='s'&&plots.includes(z.p))?2:0; return {plots,byres:by,cap:good*2+by*(3+always(S,w,'byre'))+bonus+spring}; }); }
const singles = (S,w) => { const q=S.P[w], L=pensOf(q); return q.byres.filter(p => !L.some(z => z.includes(p))); };
// Who stands where, for these numbers of beasts: null when there is no room. Pens take one kind each; the dog and open byres take one beast each.
function house(S,w,want){
  const q=S.P[w], n=want||q.g, kinds=BEASTS.filter(k => n[k]>0), P=pens(S,w).map((z,i) => ({...z,i})).sort((a,b) => b.cap-a.cap), lone=singles(S,w), dog=1+always(S,w,'dog'), spare=dog+lone.length;
  const left=Object.fromEntries(kinds.map(k => [k,n[k]])), put=new Array(P.length).fill(null); let best=null;
  const rest=() => kinds.reduce((t,k) => t+Math.max(0,left[k]),0);
  const go=i => { if(best) return; if(rest()<=spare){ best=put.slice(); return; } if(i>=P.length) return;
    if(rest()-P.slice(i).reduce((t,z) => t+z.cap,0)>spare) return;
    for(const k of kinds.filter(k => left[k]>0).sort((a,b) => left[b]-left[a])){ left[k]-=P[i].cap; put[i]=k; go(i+1); if(best) return; put[i]=null; left[k]+=P[i].cap; } go(i+1); };
  go(0); if(!best) return null;
  const at=[], L=Object.fromEntries(kinds.map(k => [k,n[k]])); best.forEach((k,i) => { if(!k) return; const m=Math.min(L[k],P[i].cap); L[k]-=m; if(m) at.push({k,n:m,pen:P[i].i}); });
  // whoever is over finds an empty pen first, for looks, then a byre, then the dog
  P.forEach((z,i) => { if(best[i]) return; const k=kinds.find(k => L[k]>0); if(k){ const m=Math.min(L[k],z.cap); L[k]-=m; at.push({k,n:m,pen:z.i}); } });
  for(const p of lone){ const k=kinds.find(k => L[k]>0); if(k){ L[k]--; at.push({k,n:1,byre:p}); } } for(const k of kinds) if(L[k]>0) at.push({k,n:L[k],dog:1});
  return at;
}

// ---- counting things, for cards, needs and the ledger
const WORD = {timber:'w',clay:'l',heather:'h',stone:'s',meals:'m',geese:'g',goats:'t',cows:'c',ponies:'n',plums:'p',honey:'y',peat:'q'};
function count(S,w,k){
  const q=S.P[w]; if(WORD[k]) return q.g[WORD[k]]||0;
  switch(k){
    case 'rooms': return q.rooms.length; case 'cob': return q.mat===1?q.rooms.length:0; case 'stonerooms': return q.mat===2?q.rooms.length:0; case 'better': return q.mat;
    case 'people': return q.people+q.baby; case 'fields': return q.fields.length; case 'sown': return q.fields.filter(f => f.n).length; case 'fallow': return q.fields.filter(f => !f.n).length;
    case 'beck': return q.fields.filter(f => BECK(f.p)).length; case 'pens': return pensOf(q).length; case 'byres': return q.byres.length; case 'walls': return bits(q.h)+bits(q.v);
    case 'penned': return pensOf(q).reduce((t,z) => t+z.length,0); case 'folk': return played(q,'f').length; case 'fits': return played(q,'t').length; case 'hand': return q.folk.length+q.fits.length; case 'works': return q.works.length;
    case 'fires': return q.works.filter(i => W[i].fire).length; case 'ovens': return q.works.filter(i => W[i].bake&&!W[i].fire).length;
    case 'oats': return q.g.o+q.fields.reduce((t,f) => t+(f.k==='o'?f.n:0),0); case 'roots': return q.g.r+q.fields.reduce((t,f) => t+(f.k==='r'?f.n:0),0);
    case 'beasts': return BEASTS.reduce((t,b) => t+(q.g[b]||0),0); case 'kinds': return BEASTS.filter(b => q.g[b]>0).length; case 'goods': return BUILD.reduce((t,b) => t+q.g[b],0);
    case 'empty': return empty(S,w).length; case 'debt': return q.debt; case 'moonsleft': return moonsOf(S)-S.moon; case 'orchard': return (q.trees||[]).length+(q.trees||[]).filter(z => z.hive).length; case 'trees': return (q.trees||[]).length; case 'hives': return (q.trees||[]).filter(z => z.hive).length;
    case 'orders': return (q.orders||[]).length; case 'first': return S.first===w?1:0; case 'cleared': return q.cleared||0;
    case 'wet': case 'wind': case 'cold': case 'fair': { const z=wxOf(S); return z&&z.is===k?1:0; }      // this moon's weather, 1 or 0
  }
  throw new Error('Unknown count '+k);
}
const played = (q,k) => q.done.filter(z => C[z.c].k===k);
const empty = (S,w) => { const q=S.P[w], u=[...used(q),...q.byres,...[].concat(...pensOf(q))]; return Array.from({length:16},(_,p) => p).filter(p => !u.includes(p)); };
const fullRows = (S,w) => { const L=empty(S,w); return [0,1,2,3].filter(r => !L.some(p => p>>2===r)); }, holds = (k,p) => CROP[k][BECK(p)?1:0];
const meets = (S,w,[k,lo,hi]) => { const n=count(S,w,k); return n>=lo&&(hi==null||n<=hi); };
// every power this player has, from cards and works: [source, power, place in its list]
function powers(q){ const o=[]; q.done.forEach(z => (C[z.c].pow||[]).forEach((pw,i) => o.push([z,pw,i]))); q.works.forEach(id => (W[id].pow||[]).forEach((pw,i) => o.push([{c:'*'+id,u:(q.wu||{})[id]},pw,i]))); return o; }
const always = (S,w,k) => powers(S.P[w]).reduce((t,[,pw]) => t+(pw.on==='always'&&typeof pw.is[k]==='number'&&(!pw.if||meets(S,w,pw.if))?pw.is[k]:0),0);
const less = (S,w,what) => { const o={}; for(const [,pw] of powers(S.P[w])) if(pw.on==='always'&&pw.is.less&&pw.is.less[what]&&(!pw.if||meets(S,w,pw.if))) for(const k in pw.is.less[what]) o[k]=(o[k]||0)+pw.is.less[what][k]; return o; };
const cut = (cost,by) => { const o={}; for(const k in cost){ const n=cost[k]-(by[k]||0); if(n>0) o[k]=n; } return o; };
const has = (q,cost) => Object.keys(cost).every(k => (q.g[k]||0)>=cost[k]);
const times = (cost,n) => Object.fromEntries(Object.entries(cost).map(([k,v]) => [k,v*n]).filter(z => z[1])), plus = (a,b) => { const o={...a}; for(const k in b) o[k]=(o[k]||0)+b[k]; return o; };

// ---- giving and paying
function give(S,w,g,from){ const q=S.P[w], o={}; for(const k in g) if(g[k]>0){ q.g[k]=(q.g[k]||0)+g[k]; o[k]=g[k]; } if(Object.keys(o).length) say(S,w,'get',{g:o,from:from||null}); if(BEASTS.some(b => o[b])&&!house(S,w)) S.todo.push({k:'fit',w}); }
function pay(S,w,g,why){ const q=S.P[w], o={}; for(const k in g) if(g[k]>0){ q.g[k]-=g[k]; o[k]=g[k]; if(q.g[k]<0) throw new Error('Not enough '+k); } if(Object.keys(o).length) say(S,w,'pay',{g:o,why:why||null}); }

// ---- a new game
function newGame(o){
  const n=o.n||2, x=o.x|0; if(n<1||n>6||x&X.SMALL&&n!==2) throw new Error('Seats');
  const S={gid:o.gid,n,x,v:0,rng:seedOf('hf:'+o.gid+':'+n+':'+x),moon:0,phase:'setup',first:'A',on:null,cur:null,P:{},at:{},open:[],next:[],works:[],deckF:[],deckT:[],disc:[],todo:[],ask:null,over:null,fx:[]};
  S.first=SEATS[Math.floor(rnd(S)*n)]; if(small(S)) return newSmall(S);
  S.works=WORKS.filter(z => !z.sf).map(z => z.id);
  S.open=PLACES.L.filter(p => p.ch==null&&!p.sf&&!p.from&&(!p.np||p.np<=n)&&(!p.x||p.x&x)).map(p => p.id);
  for(let c=0;c<5;c++) S.next.push(...shuffle(S,PLACES.L.filter(p => p.ch===c).map(p => p.id)));
  S.open.forEach(id => { S.at[id]={g:{},who:[]}; });
  const cards=!(x&X.FIRST), deal=k => shuffle(S,CARDS.filter(c => c.k===k&&(!c.x||c.x&x)&&(!c.np||c.np<=n)).map(c => c.id)); S.deckF=cards?deal('f'):[]; S.deckT=cards?deal('t'):[];
  const keep=n===1&&cards?(o.keep||[]).filter(c => S.deckF.includes(c)):[]; if(keep.length) S.deckF=S.deckF.filter(c => !keep.includes(c));      // the Long Lease: folk who came along from the last croft
  const wilds=x&X.WILD?lay(S):null, bog=x&X.WINTER?lots(S,wilds):null;
  order(S).forEach((w,i) => { S.P[w]={g:{w:0,l:0,h:0,s:0,o:0,r:0,m:n<2?1:i?3:2,g:0,t:0,c:0},people:2,baby:0,out:0,rooms:[4,8],mat:0,fields:[],h:0,v:0,byres:[],folk:[...keep,...S.deckF.splice(0,6)],fits:S.deckT.splice(0,6),done:[],works:[],debt:0,later:{}};
    const q=S.P[w]; if(keep.length) q.kept=keep.slice(); if(x&X.ORCHARD){ q.trees=[]; q.g.p=0; q.g.y=0; } if(x&X.WINTER){ q.bog=bog.slice(); q.g.q=0; q.g.n=0; q.cold=0; } if(wilds) q.wild=wilds.map(z => ({...z})); if(x&X.MARKET) q.orders=[]; });
  if(x&X.VANE){ S.wx=deckWx(S); S.wind=[null,S.wx.pop()]; }
  if(x&X.MARKET){ const d=shuffle(S,ORDERS.map(z => z.id)); S.market={show:d.splice(0,3),deck:d,price:{w:2,l:2,h:2,s:3,o:2,r:3}}; }
  if(cards&&x&X.DRAFT&&n>1){ S.packs=Object.fromEntries(seatsOf(S).map(w => { const q=S.P[w], p={f:q.folk,t:q.fits}; q.folk=[]; q.fits=[]; return [w,p]; })); draft(S); } else S.todo.push({k:'dawn'});
  return run(S);
}
// The Small Fold: the same croft, wild ground on it, no crops, no feeding, no cards. Every place is open from the first moon.
function newSmall(S){
  S.open=PLACES.L.filter(p => p.sf).map(p => p.id); S.open.forEach(id => { S.at[id]={g:{},who:[]}; }); const bag=k => WORKS.filter(z => z.sf&&z.sf<=k).map(z => z.id); S.works=S.x&X.BARNS?shuffle(S,bag(2)).slice(0,8).sort():bag(1);
  const wilds=lay(S); order(S).forEach((w,i) => { S.P[w]={g:{w:2+i,l:0,h:i,s:1+i,o:0,r:0,m:0,g:0,t:0,c:0,n:0},people:SFPEOPLE,baby:0,out:0,rooms:[4,8],mat:0,fields:[],h:0,v:0,byres:[],folk:[],fits:[],done:[],works:[],debt:0,later:{},wild:wilds.map(z => ({...z}))}; });
  S.todo.push({k:'dawn'}); return run(S);
}
const deckWx = S => shuffle(S,[...WEATHER.map(z => z.id)]);
function lay(S){ const L=shuffle(S,[0,1,2,3,5,6,7,9,10,11,12,13,14,15]); return [{p:L[0],k:'b'},{p:L[1],k:'b'},{p:L[2],k:'t'},{p:L[3],k:'t'},{p:L[4],k:'t'},{p:L[5],k:'s'}]; }       // boulders, trees, a spring: the same on every croft
function lots(S,W0){ const no=(W0||[]).map(z => z.p); return shuffle(S,[0,1,2,3,5,6,7,9,10,11].filter(p => !no.includes(p))).slice(0,2).sort((a,b) => a-b); }
function draft(S){ S.todo.push({k:'pass'}); for(const w of order(S).reverse()) S.todo.push({k:'ask',a:{k:'draft',w}}); }

// ---- what may be done where
function canGo(S,w,id,opt){
  const p=PLACES.by[id], A=S.at[id]; if(!A||A.who.length&&!(opt&&opt.join)) return false; const wx=need(S,p.tag,w); if(S.P[w].g.m<wx) return false;
  if(A.who.length){ if(!(S.x&X.NEIGHBOUR)||S.P[w].joined||A.who.length>1||A.who[0]===w||S.P[w].g.m<2+wx) return false; }
  if(Object.values(A.g).some(v => v>0)||p.take) return true; if(!p.do) return false;
  const first=p.do[0], T={...S,P:{...S.P,[w]:{...S.P[w],g:{...S.P[w].g,m:S.P[w].g.m-wx-(A.who.length?2:0)}}}};      // what is paid to get in is gone
  if(first[0]==='first') return true; return p.do.some(d => d[0]!=='get'&&can(T,w,d));      // a present goes with the deed, nobody comes for the present alone
}
const wxOf = S => S.wind&&S.wind[0]?WEATHER.find(z => z.id===S.wind[0]):null, need = (S,tag,w) => { const z=wxOf(S), n=z&&z.need&&z.need[tag]||0; return n&&w?Math.max(0,n-always(S,w,'hardy')):n; };
// can this effect do anything now?
function can(S,w,d){
  const q=S.P[w], [k,a,b]=typeof d==='string'?[d]:d;
  switch(k){
    case 'get': case 'later': case 'first': case 'owe': return true; case 'repay': return q.debt>0; case 'draw': return (a==='f'?S.deckF:S.deckT).length>0; case 'pay': return has(q,a);
    case 'plough': return plots(S,w).length>0; case 'sow': return (q.g.o>0||q.g.r>0)&&q.fields.some(f => !f.n);
    case 'build': case 'room': return rooms1(S,w).length>0&&has(q,roomCost(S,w))||k==='build'&&canByre(S,w)&&has(q,byreCost(S,w)); case 'byre': return canByre(S,w); case 'byres': return canByre(S,w)&&has(q,byreCost(S,w));
    case 'walls': return wallPlans(S,w,a||0,1).length>0; case 'renew': return q.mat<2&&has(q,renewCost(S,w)); case 'grow': return grows(S,w,a);
    case 'folk': return q.folk.some(c => canPlay(S,w,c,fee(S,w,a,b))); case 'fit': return q.fits.some(c => canPlay(S,w,c,0)); case 'work': return S.works.some(i => workPay(S,w,i).length); case 'workfit': return can(S,w,['work'])||can(S,w,['fit']);
    case 'pick': return a.some(z => option(S,w,z)); case 'orchard': return orchards(S,w).length>0; case 'market': return deals(S,w).length>0; case 'drain': return q.bog.length>0; case 'clear': return clears(S,w).length>0;
  }
  throw new Error('Unknown effect '+k);
}
const option = (S,w,z) => typeof z==='string'?can(S,w,[z]):Array.isArray(z)?can(S,w,z):Object.keys(z).every(k => z[k]>=0||(S.P[w].g[k]||0)>=-z[k]);
const plots = (S,w) => { const q=S.P[w], F=q.fields.map(f => f.p), L=pensOf(q); return Array.from({length:16},(_,p) => p).filter(p => bare(q,p)&&!q.byres.includes(p)&&!L.some(z => z.includes(p))&&(!F.length||near(p).some(z => F.includes(z)))); };
const roomCost = (S,w) => { const q=S.P[w]; return cut(plus({[ROOMMAT[q.mat]]:ROOM.mat},{h:ROOM.h}),less(S,w,'room')); }, byreCost = (S,w) => cut(BYRE,less(S,w,'byre'));
const renewCost = (S,w) => { const q=S.P[w]; return cut(plus({[ROOMMAT[q.mat+1]]:RENEW.mat*q.rooms.length},{[ROOMMAT[q.mat+1]]:RENEW.more}),less(S,w,'renew')); };
const rooms1 = (S,w,extra=[]) => { const q=S.P[w], R=[...q.rooms,...extra], L=pensOf(q); return Array.from({length:16},(_,p) => p).filter(p => bare(q,p)&&!R.includes(p)&&!q.byres.includes(p)&&!L.some(z => z.includes(p))&&near(p).some(z => R.includes(z))); };
const byrePlots = (S,w) => { const q=S.P[w]; return Array.from({length:16},(_,p) => p).filter(p => bare(q,p)&&!q.byres.includes(p)); }, canByre = (S,w) => S.P[w].byres.length<MAXBYRE&&byrePlots(S,w).length>0;
const grows = (S,w,full) => { const q=S.P[w], n=q.people+q.baby; return n<MAXFOLK&&(full==='full'||q.rooms.length+always(S,w,'beds')>n); };
const fee = (S,w,first,later) => Math.max(0,(played(S.P[w],'f').length?later:first)-(less(S,w,'folk').m||0));
const costs = c => c.alt?[c.cost||{},c.alt]:[c.cost||{}];
const cardCost = (S,w,id,j,f) => plus(cut(costs(C[id])[j]||{},less(S,w,C[id].k==='f'?'folk':'fit')),f&&!(S.P[w].kept||[]).includes(id)?{m:f}:{});
const canPlay = (S,w,id,f) => { const c=C[id], q=S.P[w]; return (!c.req||c.req.every(z => meets(S,w,z)))&&costs(c).some((_,j) => has(q,cardCost(S,w,id,j,f))); };
// a work: paid in full (0), or by handing in a fire pit and a little more (1)
function workPay(S,w,id){ const z=W[id], q=S.P[w], o=[], l=less(S,w,'work'); if(has(q,cut(z.cost,l))) o.push('0'); if(z.up&&q.works.some(i => W[i].pit)&&has(q,cut(z.up,l))) o.push('1'); return o; }
// the orchard: a tree on a bare plot (free), or a hive on one of your trees (1 timber, 1 heather)
const HIVE = {w:1,h:1}, orchards = (S,w) => { const q=S.P[w], L=pensOf(q); return [...Array.from({length:16},(_,p) => p).filter(p => bare(q,p)&&!q.byres.includes(p)&&!L.some(z => z.includes(p))).map(p => 't'+p.toString(16)),...(has(q,HIVE)?q.trees.filter(z => !z.hive).map(z => 'v'+z.p.toString(16)):[])]; };
const clears = (S,w) => (S.P[w].wild||[]).filter(z => z.k!=='s').map(z => z.p);
function deals(S,w){ const q=S.P[w], M=S.market, o=[]; M.show.forEach((id,i) => { if(id&&has(q,ORDERS.find(z => z.id===id).give)) o.push('o'+i); }); for(const k of GOODSOLD){ if(q.g.m>=M.price[k]) o.push('B'+k); if(q.g[k]>0&&M.price[k]>1) o.push('V'+k); } return o; }

// ---- walls. A plan is a set of new edges. ok when every wall stands on the edge of a closed pen, the pens touch, and nothing but grass is inside.
function wallsOk(S,w,h,v){
  const q=S.P[w]; if(!h&&!v||h&q.h||v&q.v||h&NATURAL||h>>>20||v>>>20) return false; const H=q.h|h, V=q.v|v; if(bits(H)+bits(V)>MAXWALL) return false;
  const L=pensOf(q,H,V); if(!L.length) return false; const inside=mask([].concat(...L)); if(pensOf(q).some(z => z.some(p => !(inside>>p&1)))) return false;
  if((q.bog||[]).some(p => inside>>p&1)) return false;
  for(const i of list(H)){ const up=i-4, dn=i; if(!(up>=0&&inside>>up&1)&&!(dn<16&&inside>>dn&1)) return false; }
  for(const i of list(V)){ const r=Math.floor(i/5), c=i%5; if(!(c>0&&inside>>(r*4+c-1)&1)&&!(c<4&&inside>>(r*4+c)&1)) return false; }
  // a wall between two plots of the same pen would lead nowhere
  const of=p => L.findIndex(z => z.includes(p)); for(const i of list(H)) if(i>3&&i<16&&of(i)>=0&&of(i)===of(i-4)) return false; for(const i of list(V)){ const r=Math.floor(i/5), c=i%5; if(c>0&&c<4&&of(r*4+c)>=0&&of(r*4+c)===of(r*4+c-1)) return false; }
  const go=[L[0][0]], seen=1<<L[0][0]; let m=seen; while(go.length) for(const z of near(go.pop())) if(inside>>z&1&&!(m>>z&1)){ m|=1<<z; go.push(z); } return m===inside;
}
// How a number of new walls can be paid: how many in timber (the rest in stone), after the free ones. [timber counts]
function wallPay(S,w,n,free){ const q=S.P[w], k=Math.max(0,n-(free||0)-(less(S,w,'wall').w||0)), o=[]; for(let t=0;t<=k;t++) if(q.g.w>=t&&q.g.s>=k-t) o.push(t); return o; }
// Good plans to choose from, for computer players, advice and tests: a new pen of up to four plots, or a pen divided. max: stop after so many.
const SHAPES = (() => { const seen=new Set(), out=[]; const grow=L => { const m=mask(L); if(seen.has(m)) return; seen.add(m); out.push(L); if(L.length<4) for(const p of L) for(const z of near(p)) if(!L.includes(z)) grow([...L,z]); }; for(let p=0;p<16;p++) grow([p]); return out.sort((a,b) => a.length-b.length); })();
const RING = SHAPES.map(L => { let h=0, v=0; for(const p of L) for(const [k,i] of edgesOf(p)) if(k==='h') h^=1<<i; else v^=1<<i; return [h&~NATURAL,v]; });
function wallPlans(S,w,free,max=400){
  const q=S.P[w], out=[], seen=new Set(), no=mask([...used(q),...(q.bog||[])]), have=bits(q.h)+bits(q.v), most=Math.min(MAXWALL-have,q.g.w+q.g.s+(free||0)+(less(S,w,'wall').w||0)); if(most<1) return out;
  for(let i=0;i<SHAPES.length&&out.length<max;i++){ if(mask(SHAPES[i])&no) continue; const h=RING[i][0]&~q.h, v=RING[i][1]&~q.v, n=bits(h)+bits(v), key=h*1048576+v; if(!n||n>most||seen.has(key)||!wallsOk(S,w,h,v)) continue; seen.add(key); out.push([h,v,n]); }
  return out;
}

// ---- cooking, crafts and a hearth-night's meal
const fire = q => { const F={}; for(const i of q.works) if(W[i].fire) for(const k in W[i].fire) F[k]=Math.max(F[k]||0,W[i].fire[k]); return F; };
const fireOf = (S,w) => { const F=fire(S.P[w]); if(Object.keys(F).length) for(const k in F) F[k]+=always(S,w,'cook'); return F; };
const ovens = q => [].concat(...q.works.filter(i => W[i].bake).map(i => Array(W[i].bake[0]).fill(W[i].bake[1]))).sort((a,b) => b-a);          // one entry an oats it can take, best first
const swaps = (S,w,when) => powers(S.P[w]).map(([z,pw,i]) => ({z,pw,i})).filter(({z,pw}) => pw.on==='swap'&&(!pw.if||meets(S,w,pw.if))&&(when==='night'?pw.when==='night':pw.when!=='night'&&(pw.when!=='moon'||z.u!==S.moon)));
const most = (q,pw) => Math.min(pw.max||35,...Object.entries(pw.give).map(([k,n]) => Math.floor((q.g[k]||0)/n)));
const mouths = q => q.people*2+q.baby;
// The meal as a code: 'e' then one digit each for: oats baked, oats raw, roots raw, roots cooked, geese, goats, cows, ponies cooked, plums raw, plums cooked, honey, debts paid back, then the night crafts in order.
const DISH = ['bo','ao','ar','r','g','t','c','n','ap','p','ay','debt'];
function dine(S,w,code){                                     // what a meal comes to, or null if it can't be made
  const q=S.P[w], F=fireOf(S,w), O=ovens(q).map(m => m+always(S,w,'bake')), K=swaps(S,w,'night'), d=[...code.slice(1)].map(c => parseInt(c,36)); if(d.length!==DISH.length+K.length||d.some(n => !(n>=0))) return null;
  const n=Object.fromEntries(DISH.map((k,i) => [k,d[i]])), use={}, add=(k,m) => { if(m) use[k]=(use[k]||0)+m; }; let m=0;
  if(n.bo>O.length) return null; for(let i=0;i<n.bo;i++) m+=O[i]; add('o',n.bo+n.ao); m+=n.ao*RAW.o; add('r',n.ar+n.r); m+=n.ar*RAW.r; add('p',n.ap+n.p); m+=n.ap*RAW.p; add('y',n.ay); m+=n.ay*RAW.y;
  for(const k of ['r','g','t','c','n','p']) if(n[k]){ if(!F[k]) return null; m+=n[k]*F[k]; if(k!=='r'&&k!=='p') add(k,n[k]); }
  const gets={}; for(let i=0;i<K.length;i++){ const j=d[DISH.length+i], pw=K[i].pw; if(j>(pw.max||35)) return null; for(const k in pw.give) add(k,pw.give[k]*j); for(const k in pw.get) if(k==='m') m+=pw.get.m*j; else if(j) gets[k]=(gets[k]||0)+pw.get[k]*j; }
  const fromStore=use.m||0; delete use.m; if(!has(q,use)||q.g.m<fromStore) return null;
  const store=q.g.m-fromStore+m, want=mouths(q), short=Math.max(0,want-store), over=store-want; if(n.debt&&(short||n.debt>q.debt||over<n.debt*BACK)) return null;
  return {use,gets,m,want,short,left:Math.max(0,over)-n.debt*BACK,debt:n.debt};
}
// Sensible meals, cheapest first: what is worth least goes into the pot first. For computer players, the "suggest a meal" button and tests.
function meals(S,w){
  const q=S.P[w], F=fireOf(S,w), O=ovens(q).map(m => m+always(S,w,'bake')), K=swaps(S,w,'night'), want=mouths(q)-q.g.m, D=DISH.length, out=new Map();
  const make=pref => { const d=new Array(D+K.length).fill(0), g={...q.g}; let need=want;
    const src=[]; O.forEach((m,i) => src.push(['bo',m,{o:1}])); src.push(['ao',1,{o:1}],['ar',1,{r:1}]); for(const k of ['r','g','t','c','n','p']) if(F[k]) src.push([k,F[k],{[k]:1}]); src.push(['ap',1,{p:1}],['ay',2,{y:1}]); K.forEach((z,i) => { if(z.pw.get.m) src.push([D+i,z.pw.get.m,z.pw.give,z.pw.max||35]); });
    src.sort((a,b) => pref(a[0],a[2],g)/a[1]-pref(b[0],b[2],g)/b[1]);
    for(const [k,m,cost,mx] of src) for(;need>0;){ const i=typeof k==='number'?k:DISH.indexOf(k); if(d[i]>=(mx||(k==='bo'?O.length:35))||!Object.keys(cost).every(c => (g[c]||0)>=cost[c])) break; if(k==='bo'&&d[i]>=O.length) break; d[i]++; for(const c in cost) g[c]-=cost[c]; need-=m; if(k==='bo') break; }
    if(need<=0){ for(let i=0;i<D+K.length;i++) while(d[i]>0){ d[i]--; const z=dine(S,w,'e'+d.map(n => b36(n,1)).join('')); if(!z||z.short){ d[i]++; break; } }       // nothing goes in the pot for nothing
      const x=dine(S,w,'e'+d.map(n => b36(n,1)).join('')); if(x&&q.debt&&x.left>=BACK) d[11]=Math.min(q.debt,Math.floor(x.left/BACK)); }
    const c='e'+d.map(n => b36(n,1)).join(''); if(dine(S,w,c)) out.set(c,1); };
  const v={w:1.2,l:1.2,h:1.6,s:1.8,o:1.6,r:2.2,g:2,t:2.6,c:4,n:3,p:1,y:1.6,m:1,q:1}, val=(cost,f) => Object.keys(cost).reduce((t,c) => t+v[c]*cost[c]*f(c),0);
  make((k,c,g) => val(c,() => 1)); make((k,c,g) => val(c,z => BEASTS.includes(z)?(g[z]<=2?3:.7):1)); make((k,c,g) => val(c,z => z==='o'||z==='r'?3:1)); make((k,c,g) => val(c,z => BEASTS.includes(z)?4:.8));
  const none='e'+'0'.repeat(D+K.length); if(want>0||!out.size) out.set(none,1); return [...out.keys()];
}
// Beasts to keep when there is no room for all: the largest sets that fit, as codes
// Only whether these beasts find room, as house() says it, with the pens counted once: keeps() asks for hundreds of herds.
function roomFor(S,w){
  const P=pens(S,w).map(z => z.cap).sort((a,b) => b-a), spare=1+always(S,w,'dog')+singles(S,w).length, tail=P.map((_,i) => P.slice(i).reduce((t,c) => t+c,0)), L=[];
  const go=i => { let rest=0; for(const m of L) if(m>0) rest+=m; if(rest<=spare) return true; if(i>=P.length||rest-tail[i]>spare) return false; for(let k=0;k<L.length;k++) if(L[k]>0){ L[k]-=P[i]; const yes=go(i+1); L[k]+=P[i]; if(yes) return true; } return false; };
  return n => { L.length=0; for(const k of BEASTS) if(n[k]>0) L.push(n[k]); return go(0); };
}
function keeps(S,w){ const q=S.P[w], fits=roomFor(S,w), K=BEASTS.filter(k => q.g[k]>0), o=[], tot=K.reduce((t,k) => t+q.g[k],0); let room=singles(S,w).length+1+always(S,w,'dog'); for(const z of pens(S,w)) room+=z.cap;
  const go=(i,n,left) => { if(i===K.length){ if(!fits(n)) return false; o.push(n); return true; } for(let m=Math.min(q.g[K[i]],left);m>=0;m--) if(go(i+1,{...n,[K[i]]:m},left-m)&&i===K.length-1) break; return false; };
  if(tot>28){ const n=Object.fromEntries(K.map(k => [k,q.g[k]])); while(!fits(n)){ const k=K.slice().sort((a,b) => n[b]-n[a])[0]; n[k]--; } o.push(n); } else go(0,{},room);
  const dom=o.filter(a => !o.some(b => b!==a&&K.every(k => b[k]>=a[k])&&K.some(k => b[k]>a[k]))); return dom.map(n => 'a'+BEASTS.map(k => b36(n[k]||0,1)).join('')); }

// ---- the codes. legal() lists what a player might want to do (every place, card, plot; good plans for walls and meals). ok() judges any code at all.
function legal(S){
  const a=S.ask; if(!a) return []; const w=a.w, q=S.P[w], o=[]; if(a.opt) o.push('n');
  switch(a.k){
    case 'draft': for(const f of S.packs[w].f) for(const t of S.packs[w].t) o.push('d'+f+t); break;
    case 'turn': for(const id of S.open) if(canGo(S,w,id)) o.push('p'+id); if(S.x&X.NEIGHBOUR) for(const id of S.open) if(S.at[id].who.length&&canGo(S,w,id,{join:1})) o.push('P'+id); if(!o.length) o.push('z'); o.push(...freely(S,w)); break;
    case 'plough': o.push(...plots(S,w).map(p => 'g'+p.toString(16))); break;
    case 'sow': o.push(...sowings(S,w,a.n)); break;
    case 'walls': for(const [h,v,n] of wallPlans(S,w,a.free)){ const P=wallPay(S,w,n,a.free); for(const t of P.length>1?[P[0],P[P.length-1]]:P) o.push('w'+b36(h,4)+b36(v,4)+b36(t,1)); } break;
    case 'build': o.push(...builds(S,w,a)); break;
    case 'byre': o.push(...byrePlots(S,w).map(p => 'b'+b36(0,4)+b36(1<<p,4))); break;
    case 'renew': o.push('r'); break;
    case 'workfit': case 'work': case 'fit': if(a.k!=='fit') for(const i of S.works) for(const j of workPay(S,w,i)) o.push('m'+i+j); if(a.k!=='work') o.push(...cardsOf(S,w,'fits','f',0)); break;
    case 'folk': o.push(...cardsOf(S,w,'folk','h',a.fee)); break;
    case 'pick': a.L.forEach((z,i) => { if(option(S,w,z)) o.push('c'+i); }); break;
    case 'yes': o.push('y'); break;
    case 'keep': o.push(...keeps(S,w)); break;
    case 'feed': o.push(...meals(S,w)); break;
    case 'orchard': o.push(...orchards(S,w)); break;
    case 'market': o.push(...deals(S,w)); break;
    case 'drain': o.push(...q.bog.map(p => 'q'+p.toString(16))); break;
    case 'clear': o.push(...clears(S,w).map(p => 'l'+p.toString(16))); break;
    case 'burn': o.push(...burns(S,w)); break;
  }
  return o;
}
const cardsOf = (S,w,hand,c,f) => { const o=[]; for(const id of S.P[w][hand]) if(!C[id].req||C[id].req.every(z => meets(S,w,z))) costs(C[id]).forEach((_,j) => { if(has(S.P[w],cardCost(S,w,id,j,f))) o.push(c+id+j); }); return o; };
const freely = (S,w) => { const q=S.P[w], F=fireOf(S,w), o=[]; for(const k of ['r','g','t','c','n','p']) if(F[k]&&q.g[k]>0) o.push('x'+k+'1'); swaps(S,w,'any').forEach((z,i) => { if(most(q,z.pw)>0) o.push('X'+b36(i,1)+'1'); }); return o; };
function sowings(S,w,n){ const q=S.P[w], F=q.fields.filter(f => !f.n).map(f => f.p).sort((a,b) => b-a), o=new Set(), code=(O,R) => 's'+b36(mask(O),4)+b36(mask(R),4), k=Math.min(n,F.length); for(let a=0;a<=Math.min(q.g.o,k);a++) for(let b=0;b<=Math.min(q.g.r,k-a);b++) if(a+b){ o.add(code(F.slice(0,a),F.slice(F.length-b))); o.add(code(F.slice(b,a+b),F.slice(0,b))); } return [...o]; }
function builds(S,w,a){
  const q=S.P[w], o=[], R=a.byresOnly?0:3, B=Math.min(MAXBYRE-q.byres.length,3), rc=roomCost(S,w), bc=byreCost(S,w), open=byrePlots(S,w);
  const sets=[[]]; for(let n=0;n<R;n++) for(const s of sets.filter(s => s.length===n)) for(const p of rooms1(S,w,s)) if(!sets.some(z => mask(z)===(mask(s)|1<<p))) if(has(q,times(rc,n+1))) sets.push([...s,p]);
  const L=pensOf(q), good=open.slice().sort((x,y) => (L.some(z => z.includes(y))?1:0)-(L.some(z => z.includes(x))?1:0));
  for(const s of sets) for(let b=0;b<=B;b++){ if(!s.length&&!b||!has(q,plus(times(rc,s.length),times(bc,b)))) continue; const F=good.filter(p => !s.includes(p)); if(F.length<b) continue; if(b===1&&!s.length) for(const p of F) o.push('b'+b36(0,4)+b36(1<<p,4)); else o.push('b'+b36(mask(s),4)+b36(mask(F.slice(0,b)),4)); }
  return o;
}
// The Long Winter: how much must be burnt, and what with. 'k' + peat + timber.
const chill = q => WARM-q.mat, burns = (S,w) => { const q=S.P[w], n=chill(q), o=[]; for(let a=Math.min(n,q.g.q);a>=0;a--)for(let b=Math.min(n-a,q.g.w);b>=0;b--) o.push('k'+b36(a,1)+b36(b,1)); return o; };
function ok(S,code){
  const a=S.ask; if(!a||typeof code!=='string') return false; const w=a.w, q=S.P[w], c=code[0]; if(c==='n') return code==='n'&&!!a.opt;
  if(a.k==='turn'&&c==='p') return code.length===2&&canGo(S,w,code[1]);
  if(a.k==='walls'&&c==='w'){ if(!/^w[0-9a-z]{9}$/.test(code)) return false; const h=parseInt(code.slice(1,5),36), v=parseInt(code.slice(5,9),36); return h<1<<20&&v<1<<20&&wallsOk(S,w,h,v)&&wallPay(S,w,bits(h)+bits(v),a.free).includes(parseInt(code[9],36)); }
  if(a.k==='sow'&&c==='s'){ if(!/^s[0-9a-z]{8}$/.test(code)) return false; const O=parseInt(code.slice(1,5),36), R=parseInt(code.slice(5),36), F=mask(q.fields.filter(f => !f.n).map(f => f.p)); return O<65536&&R<65536&&!(O&R)&&!((O|R)&~F)&&(O|R)>0&&bits(O)<=q.g.o&&bits(R)<=q.g.r&&bits(O|R)<=a.n; }
  if((a.k==='build'||a.k==='byre')&&c==='b'){ if(!/^b[0-9a-z]{8}$/.test(code)) return false; const Rm=parseInt(code.slice(1,5),36), B=parseInt(code.slice(5),36); if(Rm>65535||B>65535||Rm&B||!(Rm|B)) return false; const R=list(Rm), y=list(B), spots=byrePlots(S,w); if(y.some(p => !spots.includes(p))||q.byres.length+y.length>MAXBYRE) return false; if(a.k==='byre') return !R.length&&y.length===1; if(a.byresOnly&&R.length) return false; const left=R.slice(), done=[]; for(let go=true;go&&left.length;){ go=false; const L=rooms1(S,w,done); for(const p of left.slice()) if(L.includes(p)){ done.push(p); left.splice(left.indexOf(p),1); go=true; break; } } return !left.length&&has(q,plus(times(roomCost(S,w),R.length),times(byreCost(S,w),y.length))); }
  if(a.k==='feed'&&c==='e') return !!dine(S,w,code);
  if(a.k==='keep'&&c==='a'){ if(!/^a[0-9a-z]{4}$/.test(code)) return false; const n=Object.fromEntries(BEASTS.map((k,i) => [k,parseInt(code[i+1],36)])); return BEASTS.every(k => n[k]<=(q.g[k]||0))&&!!house(S,w,n); }
  if(a.k==='turn'&&(c==='x'||c==='X')){ if(!/^[xX][0-9a-z]{2}$/.test(code)) return false; const m=parseInt(code[2],36); if(!m) return false; if(c==='x'){ const F=fireOf(S,w); return !!F[code[1]]&&(q.g[code[1]]||0)>=m; } const z=swaps(S,w,'any')[parseInt(code[1],36)]; return !!z&&m<=most(q,z.pw); }
  return legal(S).includes(code);
}

// ---- the work stack. The last task runs first, so lists go on in reverse.
const push = (S,L) => { for(let i=L.length-1;i>=0;i--) S.todo.push(L[i]); };
const tasks = (w,L,src) => L.map(d => ({k:'do',w,d,src:src||null}));
const flat = d => typeof d==='string'?[d]:d;
// the powers of one player that answer to something. A question comes first when it is optional or costs something; plain gifts just happen.
// Once only: a card remembers it itself, a work on its croft (99, where a moon would stand). A power that may be turned down is only used up by a yes, and one that could do nothing right now isn't used up at all.
const spent=z => z.c[0]==='*'?z.u===99:!!z.o, spend=(S,w,c) => { const q=S.P[w]; if(c[0]==='*') (q.wu=q.wu||{})[c.slice(1)]=99; else q.done.find(z => z.c===c).o=1; };
function wake(S,w,on,at){
  const L=[]; for(const [z,pw] of powers(S.P[w])) if(pw.on===on&&(at==null||[].concat(pw.at).includes(at))&&(!pw.if||meets(S,w,pw.if))&&(!pw.from||S.moon>=pw.from)&&(!pw.to||S.moon<=pw.to)){ const maybe=pw.once&&(pw.opt||flat(pw.do[0]).includes('opt')); if(pw.once&&(spent(z)||!can(S,w,pw.do[0]))) continue; if(pw.once&&!maybe) spend(S,w,z.c); L.push(pw.opt?{k:'yes',w,c:z.c,L:pw.do,...(pw.once?{once:1}:{})}:{k:'wake',w,c:z.c,L:pw.do,...(maybe?{once:1}:{})}); } return L;
}
const gift = L => L.every(t => t.k==='wake'&&t.L.every(d => d[0]==='get'||d[0]==='later'));
function did(S,w,at){ const L=wake(S,w,'did',at); if(L.length) push(S,L); }
function effect(S,t){
  const w=t.w, q=S.P[w], [k,a,b,c]=flat(t.d), opt=flat(t.d).includes('opt'), ask=o => { if(!opt&&!can(S,w,t.d)) return; if(can(S,w,t.d)) push(S,[{k:'ask',a:{w,src:t.src,...(opt?{opt:1}:{}),...(t.once?{once:1}:{}),...o}}]); };
  if(k==='get') give(S,w,a,t.src);
  else if(k==='later'){ for(let i=1;i<=a;i++) if(S.moon+i<=moonsOf(S)) q.later[S.moon+i]=plus(q.later[S.moon+i]||{},b); say(S,w,'later',{n:a,g:b}); }
  else if(k==='first'){ if(S.bell!==w){ S.bell=w; say(S,w,'first',{}); } }
  else if(k==='pay'){ if(has(q,a)) pay(S,w,a,t.src); else stop(S,t); }
  else if(k==='plough'){ for(let i=1;i<(a||1);i++) S.todo.push({k:'do',w,d:['plough',1,'opt'],src:t.src}); ask({k:'plough'}); }
  else if(k==='sow') ask({k:'sow',n:a||99});
  else if(k==='walls') ask({k:'walls',free:a||0,...(t.src&&a?{opt:1}:{})});
  else if(k==='build') ask({k:'build'});
  else if(k==='room') ask({k:'build'});
  else if(k==='byre') ask({k:'byre'});
  else if(k==='byres') ask({k:'build',byresOnly:1});
  else if(k==='renew'){ if(can(S,w,t.d)) opt?ask({k:'renew'}):renew(S,w); }
  else if(k==='grow'){ if(grows(S,w,a)){ q.baby++; say(S,w,'grow',{}); did(S,w,'grow'); } }
  else if(k==='folk') ask({k:'folk',fee:fee(S,w,a||0,b==='opt'?0:b||0)});
  else if(k==='fit'||k==='work'||k==='workfit') ask({k});
  else if(k==='draw'){ for(let i=0;i<(b||1);i++){ const D=a==='f'?S.deckF:S.deckT; if(!D.length) break; const id=D.pop(); (a==='f'?q.folk:q.fits).push(id); say(S,w,'draw',{t:a}); } }
  else if(k==='pick') ask({k:'pick',L:a});
  else if(k==='owe'){ q.debt+=a||1; say(S,w,'owe',{n:a||1}); }
  else if(k==='repay'){ const n=Math.min(q.debt,a||1); if(n){ q.debt-=n; say(S,w,'repay',{n}); } }
  else if(k==='orchard') ask({k:'orchard'});
  else if(k==='market'){ if(can(S,w,t.d)) push(S,[{k:'ask',a:{k:'market',w,src:t.src,opt:1,left:a}}]); }
  else if(k==='drain') ask({k:'drain',opt:1});
  else if(k==='clear') ask({k:'clear',left:a});
  else throw new Error('Unknown effect '+k);
}
const stop = (S,t) => { while(S.todo.length&&S.todo[S.todo.length-1].k==='do'&&S.todo[S.todo.length-1].src===t.src&&S.todo[S.todo.length-1].w===t.w) S.todo.pop(); };      // the rest of this power falls away
function renew(S,w){ const q=S.P[w]; pay(S,w,renewCost(S,w),'renew'); q.mat++; say(S,w,'renew',{mat:q.mat}); did(S,w,'renew'); }

// ---- the moon, the people, the night
function dawn(S){
  S.moon++; S.phase='turn'; if(S.bell){ S.first=S.bell; S.bell=null; }
  const id=S.next.shift(), opened=[...(id?[id]:[]),...PLACES.L.filter(p => !small(S)&&p.from===S.moon&&(!p.np||p.np<=S.n)&&(!p.x||p.x&S.x)).map(p => p.id)]; for(const i of opened){ S.open.push(i); S.at[i]={g:{},who:[]}; }
  if(S.wind){ if(!S.wx.length) S.wx=deckWx(S); S.wind=[S.wind[1],S.wx.pop()]; }
  say(S,null,'moon',{m:S.moon,open:opened,wx:S.wind?S.wind[0]:null}); const wx=wxOf(S), got={};
  for(const i of S.open){ const p=PLACES.by[i], A=S.at[i]; A.who=[]; A.wx=wx&&wx.more&&wx.more[p.tag]?{...wx.more[p.tag]}:null; for(const k in p.gather||{}){ const v=p.gather[k], n=Array.isArray(v)?v[S.n-1]:v; if(n){ A.g[k]=(A.g[k]||0)+n; (got[i]=got[i]||{})[k]=n; } } }
  say(S,null,'gather',{got});
  for(const w of seatsOf(S)){ const q=S.P[w]; q.out=0; delete q.joined; if(small(S)&&S.moon===SFHELP){ q.people++; say(S,w,'grow',{help:1}); } }
  const L=[]; for(const w of order(S)){ L.push({k:'later',w}); L.push(...wake(S,w,'moon')); } push(S,[...L,{k:'next',w:null}]);
}
function next(S,t){
  const L=t.w?[...after(S,t.w),t.w]:order(S), w=L.find(z => S.P[z].out<S.P[z].people); if(!w) return S.todo.push({k:'dusk'});
  S.on=w; push(S,[{k:'ask',a:{k:'turn',w}},{k:'next',w}]);
}
function go(S,w,id,join){
  const p=PLACES.by[id], A=S.at[id], q=S.P[w], fee1=need(S,p.tag,w); q.out++; q.last=id; say(S,w,'go',{to:id});
  if(join){ const o=A.who[0]; q.joined=1; pay(S,w,{m:2},'join'); give(S,o,{m:2},'join'); } if(fee1) pay(S,w,{m:fee1},'weather');
  A.who.push(w); const g=A.g; A.g={}; give(S,w,plus(plus(g,p.take||{}),A.wx||{}),id); A.wx=null;
  const mine=wake(S,w,'use',p.tag), early=mine.filter(t => gift([t])), late=mine.filter(t => !gift([t])), others=[]; for(const o of after(S,w)) others.push(...wake(S,o,'they',p.tag).filter(t => gift([t])));
  const fit=S.todo.length&&S.todo[S.todo.length-1].k==='fit'?[S.todo.pop()]:[];
  push(S,[...fit,...early,...others,...tasks(w,p.do||[],null),...late]);
}
function dusk(S){
  S.on=null; say(S,null,'home',{}); if(small(S)){ const L=[]; for(const w of order(S)) L.push({k:'young',w},{k:'later2',w}); return push(S,[...L,{k:'morning'}]); } if(!NIGHTS.includes(S.moon)){ for(const w of seatsOf(S)) grown(S,w); return S.todo.push({k:'dawn'}); }
  S.phase='night'; say(S,null,'night',{m:S.moon}); const L=[], O=order(S);
  for(const w of O) L.push({k:'reap',w}); for(const w of O){ L.push({k:'eve',w}); if(S.x&X.WINTER) L.push({k:'cold',w}); L.push({k:'feed',w}); } for(const w of O) L.push({k:'young',w},{k:'later2',w}); push(S,[...L,{k:'morning'}]);
}
const grown = (S,w) => { const q=S.P[w]; if(q.baby){ q.people+=q.baby; q.baby=0; } };
function reap(S,w){ const q=S.P[w], g={}; q.fields.forEach(f => { if(f.n){ g[f.k]=(g[f.k]||0)+1; f.n--; if(!f.n) f.k=''; } }); for(const z of q.trees||[]){ z.age++; if(z.age>1) g.p=(g.p||0)+1; if(z.hive) g.y=(g.y||0)+1; } if(Object.keys(g).length){ say(S,w,'reap',{}); give(S,w,g,'reap'); did(S,w,'reap'); } }
function young(S,w){ const q=S.P[w], b={}; for(const k of BEASTS) if(q.g[k]>1) b[k]=1; if(!Object.keys(b).length) return; for(const k in b) q.g[k]++; say(S,w,'young',{g:b}); if(house(S,w)) return; const L=keeps(S,w); if(L.length===1) part(S,w,L[0],1); else S.todo.push({k:'ask',a:{k:'keep',w,young:1}}); }      // one way to house them: nothing to ask
function part(S,w,code,young){ const q=S.P[w], F=fireOf(S,w), lost={}; let m=0; BEASTS.forEach((k,i) => { const n=parseInt(code[i+1],36), d=(q.g[k]||0)-n; if(d>0){ lost[k]=d; q.g[k]=n; if(!young) m+=d*(F[k]||0); } }); say(S,w,'lost',{g:lost,cooked:m,young:young?1:0}); if(m) give(S,w,{m},'cook'); }
function over(S){
  S.phase='over'; S.cur=null; S.ask=null; const sc=seatsOf(S).map(w => [w,score(S,w).total,count(S,w,'goods')]), m=Math.max(...sc.map(z => z[1])), T=sc.filter(z => z[1]===m), f=Math.max(...T.map(z => z[2]));
  S.over={win:T.filter(z => z[2]===f).map(z => z[0]),pts:Object.fromEntries(sc.map(z => [z[0],z[1]]))}; say(S,null,'over',{});
}
function run(S){
  for(let guard=0;!S.ask&&S.phase!=='over';guard++){
    if(guard>5000) throw new Error('The work never ends'); const t=S.todo.pop(); if(!t) throw new Error('Nothing left to do');
    if(t.k==='ask'){ S.ask=t.a; if(t.a.k==='folk'||t.a.k==='pick'||t.a.k==='renew'||t.a.k==='clear'||t.a.k==='market'||t.a.k==='drain'){ if(!legal(S).some(c => c!=='n')) S.ask=null; } else if(t.a.k!=='turn'&&t.a.k!=='keep'&&!legal(S).some(c => c!=='n')) S.ask=null; }
    else if(t.k==='do') effect(S,t);
    else if(t.k==='yes'){ if(t.L.length&&can(S,t.w,t.L[0])&&(t.L[0][0]!=='pay'||!t.L[1]||can(S,t.w,t.L[1])||t.L[1][0]==='fit'||t.L[1][0]==='folk'||t.L[1][0]==='walls')) S.ask={k:'yes',w:t.w,c:t.c,L:t.L,opt:1,...(t.once?{once:1}:{})}; }
    else if(t.k==='wake'){ say(S,t.w,'wake',{c:t.c}); push(S,tasks(t.w,t.L,t.c).map(z => t.once?{...z,once:1}:z)); }
    else if(t.k==='fit'){ if(!house(S,t.w)) S.ask={k:'keep',w:t.w}; }
    else if(t.k==='dawn') dawn(S);
    else if(t.k==='later'){ const g=S.P[t.w].later[S.moon]; if(g){ delete S.P[t.w].later[S.moon]; give(S,t.w,g,'later'); } }
    else if(t.k==='next') next(S,t);
    else if(t.k==='dusk') dusk(S);
    else if(t.k==='reap') reap(S,t.w);
    else if(t.k==='eve') push(S,wake(S,t.w,'night'));      // looked at now, with the harvest in
    else if(t.k==='feed') S.ask={k:'feed',w:t.w};
    else if(t.k==='cold'){ const q=S.P[t.w], n=chill(q); if(q.g.q||q.g.w) S.ask={k:'burn',w:t.w}; else { q.cold+=n; say(S,t.w,'burn',{n,cold:n}); } }      // nothing to burn: nothing to ask
    else if(t.k==='young') young(S,t.w);
    else if(t.k==='later2') push(S,wake(S,t.w,'young'));
    else if(t.k==='morning'){ for(const w of seatsOf(S)) grown(S,w); if(S.moon===moonsOf(S)) over(S); else S.todo.push({k:'dawn'}); }
    else if(t.k==='pass'){ const L=order(S), P=S.packs, first=P[L[0]]; L.forEach((w,i) => { P[w]=i<L.length-1?P[L[i+1]]:first; }); if(L.some(w => P[w].f.length&&P[w].t.length)) draft(S); else { delete S.packs; S.todo.push({k:'dawn'}); } }
    else throw new Error('Unknown task '+t.k);
    if(S.ask) S.cur=S.ask.w;
  }
  return S;
}
function apply(S0,code){
  if(!S0.ask||!ok(S0,code)) throw new Error('Not a move now: '+code);
  const S=clone(S0), a=S.ask, w=a.w, q=S.P[w], c=code[0]; S.ask=null; S.v++; S.fx=[]; S.by=w;
  if(a.once&&c!=='n') spend(S,w,a.c||a.src);
  if(c==='n') say(S,w,'skip',{});
  else if(a.k==='draft'){ const P=S.packs[w], f=code.slice(1,3), t=code.slice(3,5); P.f.splice(P.f.indexOf(f),1); P.t.splice(P.t.indexOf(t),1); q.folk.push(f); q.fits.push(t); say(S,w,'keep',{}); }
  else if(a.k==='turn'){
    if(c==='p'||c==='P') go(S,w,code[1],c==='P'); else if(c==='z'){ q.out++; say(S,w,'rest',{}); }
    else { S.todo.push({k:'ask',a}); const m=parseInt(code[2],36); if(c==='x'){ const k=code[1], got=fireOf(S,w)[k]*m; pay(S,w,{[k]:m},'cook'); give(S,w,{m:got},'cook'); } else { const {z,pw}=swaps(S,w,'any')[parseInt(code[1],36)]; pay(S,w,times(pw.give,m),z.c); if(pw.when==='moon'){ if(z.c[0]==='*') (q.wu=q.wu||{})[z.c.slice(1)]=S.moon; else z.u=S.moon; } give(S,w,times(pw.get,m),z.c); } }
  }
  else if(a.k==='plough'){ const p=parseInt(code[1],16); q.fields.push({p,k:'',n:0}); say(S,w,'plough',{p}); did(S,w,'plough'); }
  else if(a.k==='sow'){ const O=list(parseInt(code.slice(1,5),36)), R=list(parseInt(code.slice(5),36)), wx=wxOf(S), more=(wx&&wx.sown||0)+always(S,w,'sown'), hives=(q.trees||[]).filter(z => z.hive).map(z => z.p); pay(S,w,{o:O.length,r:R.length},'sow'); const held={}; for(const [L,k] of [[O,'o'],[R,'r']]) for(const p of L){ const f=q.fields.find(f => f.p===p); f.k=k; held[p]=f.n=holds(k,p)+more+(near(p).some(z => hives.includes(z))?1:0); } say(S,w,'sow',{o:O,r:R,held}); did(S,w,'sow'); }
  else if(a.k==='walls'){ const h=parseInt(code.slice(1,5),36), v=parseInt(code.slice(5,9),36), t=parseInt(code[9],36), k=Math.max(0,bits(h)+bits(v)-(a.free||0)-(less(S,w,'wall').w||0)); pay(S,w,{w:t,s:k-t},'walls'); q.h|=h; q.v|=v; say(S,w,'wall',{h,v}); if(!house(S,w)) S.todo.push({k:'fit',w}); did(S,w,'walls'); }      // closing pens can leave a beast without a place
  else if(a.k==='build'||a.k==='byre'){ const R=list(parseInt(code.slice(1,5),36)), B=list(parseInt(code.slice(5),36)); if(a.k==='build') pay(S,w,plus(times(roomCost(S,w),R.length),times(byreCost(S,w),B.length)),'build'); q.rooms.push(...R); q.byres.push(...B); if(R.length) say(S,w,'room',{p:R}); if(B.length) say(S,w,'byre',{p:B}); if(B.length) did(S,w,'byre'); if(R.length) did(S,w,'room'); }
  else if(a.k==='renew') renew(S,w);
  else if(c==='m'){ const id=code[1], z=W[id], l=less(S,w,'work'); if(code[2]==='1'){ const i=q.works.find(i => W[i].pit); q.works.splice(q.works.indexOf(i),1); S.works.push(i); S.works.sort(); pay(S,w,cut(z.up,l),'work'); } else pay(S,w,cut(z.cost,l),'work'); S.works.splice(S.works.indexOf(id),1); q.works.push(id); say(S,w,'work',{c:id}); push(S,[...(z.pow||[]).filter(p => p.on==='now').map(p => ({k:'wake',w,c:'*'+id,L:p.do})),...wake(S,w,'did','work')]); }
  else if(c==='h'||c==='f'){ const id=code.slice(1,3), H=c==='h'?q.folk:q.fits; pay(S,w,cardCost(S,w,id,+code[3],c==='h'?a.fee:0),'card'); H.splice(H.indexOf(id),1); say(S,w,'card',{c:id}); const L=wake(S,w,'did',c==='h'?'folk':'fit'); q.done.push({c:id}); push(S,[...(C[id].pow||[]).filter(p => p.on==='now'&&(!p.if||meets(S,w,p.if))).map(p => p.opt?{k:'yes',w,c:id,L:p.do}:{k:'wake',w,c:id,L:p.do}),...L,{k:'fit',w}]); }
  else if(a.k==='pick'){ const z=a.L[+code[1]]; if(typeof z==='string'||Array.isArray(z)) push(S,tasks(w,[z],a.src)); else { const m={}, g={}; for(const k in z) if(z[k]<0) m[k]=-z[k]; else g[k]=z[k]; pay(S,w,m,a.src); give(S,w,g,a.src||q.last); } }
  else if(a.k==='yes'){ say(S,w,'wake',{c:a.c}); push(S,tasks(w,a.L,a.c)); }
  else if(a.k==='keep') part(S,w,code,a.young);
  else if(a.k==='feed'){ const z=dine(S,w,code); pay(S,w,z.use,'feed'); q.g.m=z.left; if(z.short){ q.debt+=z.short; } if(z.debt) q.debt-=z.debt; say(S,w,'feed',{want:z.want,made:z.m,short:z.short,back:z.debt}); give(S,w,z.gets,'craft'); did(S,w,'feed'); }
  else if(a.k==='orchard'){ const p=parseInt(code[1],16); if(c==='t'){ q.trees.push({p,age:0}); say(S,w,'tree',{p}); did(S,w,'tree'); } else { pay(S,w,HIVE,'hive'); q.trees.find(z => z.p===p).hive=1; say(S,w,'hive',{p}); did(S,w,'hive'); } }
  else if(a.k==='market'){ const M=S.market; if(a.left>1) S.todo.push({k:'ask',a:{...a,left:a.left-1}});      // the next deal waits until everything this one wakes is done
    if(c==='o'){ const i=+code[1], id=M.show[i], z=ORDERS.find(z => z.id===id); pay(S,w,z.give,'order'); q.orders.push(id); M.show[i]=M.deck.pop()||null; say(S,w,'order',{c:id}); give(S,w,z.get,'order'); did(S,w,'order'); } else { const k=code[1], v=M.price[k]; if(c==='B'){ pay(S,w,{m:v},'market'); M.price[k]=Math.min(3,v+1); give(S,w,{[k]:1},'market'); } else { pay(S,w,{[k]:1},'market'); M.price[k]=Math.max(1,v-1); give(S,w,{m:v-1},'market'); } } }
  else if(a.k==='drain'){ const p=parseInt(code[1],16); q.bog.splice(q.bog.indexOf(p),1); say(S,w,'drain',{p}); give(S,w,{q:2},'bog'); did(S,w,'drain'); }
  else if(a.k==='clear'){ const p=parseInt(code[1],16), i=q.wild.findIndex(z => z.p===p), z=q.wild[i]; if(a.left>1) S.todo.push({k:'ask',a:{...a,opt:1,left:a.left-1}}); q.wild.splice(i,1); q.cleared=(q.cleared||0)+1; say(S,w,'clear',{p,t:z.k}); give(S,w,z.k==='b'?{s:2}:{w:2},'wild'); did(S,w,'clear'); }
  else if(a.k==='burn'){ const n=chill(q), p=parseInt(code[1],36), t=parseInt(code[2],36), cold=n-p-t; pay(S,w,{q:p,w:t},'burn'); if(cold>0) q.cold+=cold; say(S,w,'burn',{n,cold}); }
  else throw new Error('Not handled: '+code);
  return run(S);
}

// ---- the ledger
const linesOf = S => small(S)?['geese','goats','cows','ponies']:['fields','penned','oats','roots','geese','goats','cows',...(S.x&X.ORCHARD?['orchard']:[]),...(S.x&X.WINTER?['ponies']:[])];
const stars = (k,n,S) => { let s=0; for(const v of (S?ledgerOf(S):LEDGER)[k]) if(n>=v) s++; return s; };
function endOf(S,w,pw){ const n=count(S,w,pw.n); if(pw.have){ let p=0; for(const [m,v] of pw.have) if(n>=m) p=v; return p; } const p=Math.floor(n/(pw.per||1))*(pw.pts||1); return pw.max!=null?Math.max(Math.min(p,pw.max),-pw.max):p; }
// The Small Fold: a point a beast, stars for each kind, the weakest kind three times more; then the Show: a rosette for each kind you have more of than your neighbour.
const ROSETTE = 3;
function scoreSmall(S,w){
  const q=S.P[w], o={beasts:count(S,w,'beasts'),stars:0,weak:0,show:0,rows:0,works:0,bonus:0}, lines={}, v=after(S,w)[0]; let low=4;
  for(const k of linesOf(S)){ const n=count(S,w,k), s=stars(k,n,S); lines[k]=s; o.stars+=s; low=Math.min(low,s); if(n>count(S,v,k)) o.show+=ROSETTE; }
  o.weak=low*SFWEAK; o.rows=fullRows(S,w).length*ROW; o.works=q.works.reduce((t,i) => t+W[i].pts,0); for(const [,pw] of powers(q)) if(pw.on==='end') o.bonus+=endOf(S,w,pw);
  o.total=Object.values(o).reduce((a,b) => a+b,0); o.lines=lines; return o;
}
function score(S,w){
  if(small(S)) return scoreSmall(S,w);
  const q=S.P[w], lines={}, o={stars:0,weak:0,people:0,rooms:0,rows:0,debt:0,works:0,cards:0,bonus:0}; let low=4;
  for(const k of linesOf(S)){ const s=stars(k,count(S,w,k)); lines[k]=s; o.stars+=s; low=Math.min(low,s); } o.weak=low*WEAK;
  o.people=(q.people+q.baby-2)*KID; o.rooms=q.rooms.length+HOUSE[q.mat]; o.rows=fullRows(S,w).length*ROW; o.debt=-owed(q.debt);
  o.works=q.works.reduce((t,i) => t+W[i].pts,0); o.cards=q.done.reduce((t,z) => t+(C[z.c].pts||0),0); for(const [,pw] of powers(q)) if(pw.on==='end') o.bonus+=endOf(S,w,pw);
  if(S.x&X.MARKET) o.orders=q.orders.reduce((t,i) => t+ORDERS.find(z => z.id===i).pts,0); if(S.x&X.WINTER) o.cold=-q.cold;
  o.total=Object.values(o).reduce((a,b) => a+b,0); o.lines=lines; return o;
}
return {small,moonsOf,nightsOf,ledgerOf,ROSETTE,SEATS,X,MOONS,NIGHTS,CHAPTERS,GOODS,BEASTS,BUILD,LEDGER,DISH,BACK,CROP,WARM,KID,HOUSE,ROW,WEAK,SFWEAK,SFHELP,owed,holds,fullRows,MAXWALL,MAXBYRE,MAXFOLK,RAW,ROOMMAT,HIVE,maxSeats,minSeats,seatsOf,order,after,clone,rnd,seedOf,chapter,near,edgesOf,BECK,NATURAL,mask,list,bits,b36,shuffle,
  newGame,legal,ok,apply,score,stars,linesOf,count,meets,can,canGo,need,wxOf,plots,rooms1,byrePlots,roomCost,byreCost,renewCost,cardCost,canPlay,costs,fee,workPay,pens,pensOf,singles,house,roomFor,wallsOk,wallPay,wallPlans,empty,
  fireOf,ovens,swaps,most,mouths,dine,meals,keeps,chill,deals,powers,always,less,endOf,played,cut,has,plus,times};
})();
