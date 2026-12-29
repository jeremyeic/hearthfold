// The rules as DESIGN.md states them, one check per rule. States are set up by hand, then played through E.apply.
let bad=0, n=0; const is=(what,got,want) => { n++; if(JSON.stringify(got)!==JSON.stringify(want)){ bad++; print('FAIL '+what+': got '+JSON.stringify(got)+', want '+JSON.stringify(want)); } };
const no=(what,f) => { n++; try{ f(); bad++; print('FAIL '+what+': was allowed'); }catch(e){} };
const start=(o={}) => E.newGame({gid:'rules',n:2,x:E.X.FIRST,...o});
// put one question to a player, on a state of our own making
const ask=(S,a,edit) => { const T=E.clone(S); if(edit) edit(T.P[a.w],T); T.ask=a; T.cur=a.w; return T; };
const go=(S,...L) => L.reduce((s,c) => E.apply(s,c),S), kinds=(S,k) => S.fx.filter(f => f.k===k), b=E.b36;
const H=(...L) => b(E.mask(L),4), wall=(h,v,t) => 'w'+b(E.mask(h),4)+b(E.mask(v),4)+b(t,1), sow=(o,r) => 's'+H(...o)+H(...r), build=(r,y) => 'b'+H(...r)+H(...y);
// a hearth-night's meal by name
const dish=(o,extra=0) => 'e'+E.DISH.map(k => b(o[k]||0,1)).join('')+'0'.repeat(extra);

{ // the start
  const S=start(), A=S.P[S.first], B=S.P[E.after(S,S.first)[0]];
  is('first moon',S.moon,1); is('two people each',[A.people,B.people],[2,2]); is('cottage on plots 4 and 8',A.rooms,[4,8]); is('first player has a meal less',B.g.m-A.g.m,1);
  is('one place opened',S.open.length,E.newGame({gid:'rules',n:2,x:64}).open.length); is('eleven still to open',S.next.length,11); is('no cards in First Croft',[A.folk.length,A.fits.length],[0,0]);
  const T=E.newGame({gid:'cards',n:2,x:0}); is('cards are dealt',T.P.A.folk.length>0&&T.P.A.fits.length>0,true);
  for(let i=1;i<=6;i++) is('seats '+i,Object.keys(E.newGame({gid:'s'+i,n:i,x:64}).P).length,i); no('seven seats',() => E.newGame({gid:'s7',n:7,x:64}));
}
{ // turn order, taken places, goods that gather
  let S=start(); const f=S.first, o=E.after(S,f)[0], wood=S.at.g.g.w; S=go(S,'pg'); is('timber is taken',S.P[f].g.w,wood); is('the next player is asked',S.cur,o); is('a taken place is closed',E.ok(S,'pg'),false);
  S=go(S,'ph','pi','pj'); is('all home, next moon',S.moon,2); is('the wood gathers again',S.at.g.g.w,wood); is('nobody took the seed',E.ok(S,'pb'),true);
  S=start(); S=go(S,'ph','pi','pj','pb'); is('untouched timber piles up',S.at.g.g.w,wood*2);
  S=start(); const g=E.after(S,S.first)[0]; S=go(S,'pg'); S=go(S,'pd'); while(S.moon<2) S=go(S,E.legal(S).find(c => (c[0]==='p'&&c!=='pd')||c==='n')||E.legal(S)[0]); is('the Bell makes you first next moon',S.first,g);
}
{ // hearth-nights come after 3, 6, 8, 10, 12, and the game ends after the last
  let S=start({gid:'nights'}); const seen=[]; while(!S.over){ S=go(S,E.legal(S)[0]); for(const f of kinds(S,'night')) seen.push(f.m); } is('hearth-nights',seen,[3,6,8,10,12]); is('twelve moons',S.moon,12);
}
{ // fields
  const S=start(); let T=ask(S,{k:'plough',w:'A'}); is('the first field may be anywhere free',E.plots(T,'A').length,14); no('not on the cottage',() => go(T,'g4')); T=ask(go(T,'gf'),{k:'plough',w:'A'}); is('the next touches it',E.plots(T,'A'),[11,14]);
  T=ask(S,{k:'sow',w:'A',n:99},q => { q.fields=[{p:14,k:'',n:0},{p:10,k:'',n:0},{p:15,k:'',n:0}]; q.g.o=2; q.g.r=1; }); T=go(T,sow([14,10],[15])); const F=Object.fromEntries(T.P.A.fields.map(f => [f.p,f.k+f.n]));
  is('oats 4 by the beck and 2 on the hill, roots 2 by the beck',F,{14:'o4',10:'o2',15:'r2'}); { const Z=go(ask(S,{k:'sow',w:'A',n:99},q => { q.fields=[{p:10,k:'',n:0}]; q.g.r=1; }),sow([],[10])); is('and 3 on the hill',Z.P.A.fields[0].n,3); } is('seed is used up',[T.P.A.g.o,T.P.A.g.r],[0,0]);
  no('no more seed than you have',() => go(ask(S,{k:'sow',w:'A',n:99},q => { q.fields=[{p:14,k:'',n:0},{p:10,k:'',n:0}]; q.g.o=1; }),sow([14,10],[]))); no('not on a sown field',() => go(ask(S,{k:'sow',w:'A',n:99},q => { q.fields=[{p:14,k:'o',n:1}]; q.g.o=1; }),sow([14],[])));
}
{ // walls and pens
  const S=start(), W0=(e,free) => ask(S,{k:'walls',w:'A',free:free||0},e), rich=q => { q.g.w=9; q.g.s=9; };
  let T=go(W0(rich),wall([7],[3,4],3)); is('under the crag one plot takes three pieces',E.pens(T,'A').map(z => [z.plots,z.cap]),[[[3],2]]); is('paid in timber',T.P.A.g.w,6);
  T=go(W0(rich),wall([12,13],[15,17],0)); is('two plots by the beck take four',E.pens(T,'A').map(z => z.plots),[[12,13]]); is('or in stone',T.P.A.g.s,5);
  no('an open pen',() => go(W0(rich),wall([7],[3],2))); no('a loose end',() => go(W0(rich),wall([7,6],[3,4],4))); no('the cottage is no pen',() => go(W0(rich),wall([4,8],[5,6],4))); no('walls on the crag',() => go(W0(rich),wall([3,7],[3,4],4)));
  no('more than you can pay',() => go(W0(q => { q.g.w=2; }),wall([7],[3,4],2))); is('free pieces first',go(W0(q => { q.g.w=1; },2),wall([7],[3,4],1)).P.A.g.w,0);
  T=go(W0(rich),wall([7],[3,4],3)); no('a second pen must touch the first',() => go(ask(T,{k:'walls',w:'A',free:0}),wall([12],[15,16],3))); T=go(ask(T,{k:'walls',w:'A',free:0}),wall([6],[2],2)); is('and shares its wall',E.pens(T,'A').map(z => z.plots),[[2],[3]]);
  T=go(W0(rich),wall([6,7],[2,4],4)); T=go(ask(T,{k:'walls',w:'A',free:0}),wall([],[3],1)); is('a pen can be divided',E.pens(T,'A').map(z => z.plots),[[2],[3]]);
  no('no field inside',() => go(W0(q => { rich(q); q.fields=[{p:3,k:'',n:0}]; }),wall([7],[3,4],3))); no('sixteen pieces at most',() => go(W0(q => { rich(q); q.h=E.mask([5,6,7,9,10,11]); q.v=E.mask([1,4,6,9,11,12,13,14]); }),wall([13,14,15],[16,19],5)));
}
{ // room for beasts
  const S=start(), room=(edit,g) => { const T=E.clone(S); edit(T.P.A); return !!E.house(T,'A',{g:0,t:0,c:0,...g}); }, pen=q => { q.h=E.mask([6,7]); q.v=E.mask([2,4]); };
  is('the dog minds one',[room(() => {},{g:1}),room(() => {},{g:1,t:1})],[true,false]); is('two a plot, one kind, and the dog',[room(pen,{g:5}),room(pen,{g:6}),room(pen,{g:4,t:1}),room(pen,{g:3,t:2})],[true,false,true,false]);
  is('a byre makes room for three more',[room(q => { pen(q); q.byres=[2]; },{c:8}),room(q => { pen(q); q.byres=[2]; },{c:9})],[true,false]); is('a byre in the open shelters one',[room(q => { q.byres=[9]; },{g:1,c:1}),room(q => { q.byres=[9]; },{g:2,c:1})],[true,false]);
  let T=E.clone(S); T.P.A.g.g=1; T.at.C={g:{g:2},who:[]}; if(!T.open.includes('C')) T.open.push('C'); T.ask={k:'turn',w:'A'}; T.cur='A'; T=go(T,'pC'); is('no room: the owner chooses',T.ask&&T.ask.k,'keep'); is('one can stay',E.legal(T),['a1000']); T=go(T,'a1000'); is('no fire, nothing cooked',[T.P.A.g.g,T.P.A.g.m-S.P.A.g.m],[1,0]);
  T=ask(S,{k:'keep',w:'A'},q => { q.g.g=3; q.works=['0']; q.g.m=0; }); T=go(T,'a1000'); is('with a fire they are cooked',T.P.A.g.m,2*W['0'].fire.g);
}
{ // building
  const S=start(), Q=e => ask(S,{k:'build',w:'A'},e); let T=go(Q(q => { q.g.w=5; q.g.h=3; }),build([5],[1])); is('a room is 4 and 2 heather, a byre 1 timber and 1 heather',[T.P.A.rooms,T.P.A.byres,T.P.A.g.w,T.P.A.g.h],[[4,8,5],[1],0,0]);
  no('a room touches the cottage',() => go(Q(q => { q.g.w=4; q.g.h=2; }),build([15],[]))); T=go(Q(q => { q.g.w=8; q.g.h=4; }),build([5,6],[])); is('two rooms in a row',T.P.A.rooms.length,4); no('four byres at most',() => go(Q(q => { q.g.w=9; q.g.h=9; q.byres=[0,1,2,3]; }),build([],[5])));
  T=ask(S,{k:'turn',w:'A'},(q,s) => { q.g.l=3; q.g.h=0; if(!s.open.includes('F')) s.open.push('F'); s.at.F={g:{},who:[]}; }); T=go(T,'pF'); is('cob costs a clay a room and one more',[T.P.A.mat,T.P.A.g.l,T.P.A.g.h],[1,0,0]);
  no('no stone before cob is paid',() => { const Z=ask(S,{k:'turn',w:'A'},(q,s) => { q.g.s=9; q.g.h=9; s.open.push('F'); s.at.F={g:{},who:[]}; }); go(Z,'pF'); });
}
{ // family
  const S=start(), at=(id,e) => ask(S,{k:'turn',w:'A'},(q,s) => { if(!s.open.includes(id)) s.open.push(id); s.at[id]={g:{},who:[]}; e(q); });
  is('no free room, no baby',E.ok(at('D',() => {}),'pD'),false); let T=go(at('D',q => { q.rooms.push(5); }),'pD'); is('a free room, and the neighbours bring two meals',[T.P.A.baby,T.P.A.g.m-S.P.A.g.m],[1,2]); is('it does not work this moon',[T.P.A.people,E.mouths(T.P.A)],[2,5]); T=go(at('J',() => {}),'pJ'); is('Full House needs no room',T.P.A.baby,1);
  is('five at most',E.ok(at('J',q => { q.people=5; }),'pJ'),false);
}
{ // the meal
  const S=start(), F=(e,x) => ask(S,{k:'feed',w:'A'},q => { q.g.m=0; q.g.o=0; q.g.r=0; e(q); }), after=T => [T.P.A.g.m,T.P.A.debt];
  is('two people eat four',after(go(F(q => { q.g.m=5; }),dish({}))),[1,0]); is('each meal missing is a debt',after(go(F(q => { q.g.m=1; }),dish({}))),[0,3]); is('raw oats and roots are one each',after(go(F(q => { q.g.o=3; q.g.r=1; }),dish({ao:3,ar:1}))),[0,0]);
  is('a fire bakes only so many',[!!E.dine(F(q => { q.g.o=3; q.works=['0']; }),'A',dish({bo:1})),!!E.dine(F(q => { q.g.o=3; q.works=['0']; }),'A',dish({bo:2}))],[true,false]); is('ovens add up',E.dine(F(q => { q.g.o=9; q.works=['4','5']; }),'A',dish({bo:8})).m,3*W['4'].bake[1]+5*W['5'].bake[1]); is('and no more than that',E.dine(F(q => { q.g.o=9; q.works=['4','5']; }),'A',dish({bo:9})),null);
  no('no fire, no roast',() => go(F(q => { q.g.t=2; }),dish({t:1}))); is('a debt is paid back once all are fed',after(go(F(q => { q.g.m=9; q.debt=2; }),dish({debt:1}))),[2,1]); no('not before',() => go(F(q => { q.g.m=6; q.debt=1; }),dish({debt:1})));
  for(const c of E.legal(F(q => { q.g.o=2; q.g.t=3; q.works=['1','4']; }))) is('every suggested meal can be made '+c,E.ok(F(q => { q.g.o=2; q.g.t=3; q.works=['1','4']; }),c),true);
}
{ // a whole hearth-night, in order: reap, feed, young
  let S=start({gid:'night'}); const w=S.first; const T=E.clone(S); T.moon=3; for(const k of ['A','B']){ const q=T.P[k]; q.out=q.people; q.g={...q.g,m:9,g:0}; } const q=T.P[w]; q.fields=[{p:14,k:'o',n:4},{p:10,k:'r',n:1}]; q.h=E.mask([6,7]); q.v=E.mask([2,4]); q.g.g=2; q.g.t=1;
  T.ask=null; T.todo=[{k:'dusk'}]; T.todo.push({k:'ask',a:{k:'plough',w}}); let U=E.apply(ask(T,{k:'yes',w,opt:1,L:[]},() => {}),'n'); U.todo; if(U.ask.k==='plough') U=E.apply(U,'g15'.slice(0,1)+'b'); is('fields are reaped first',[U.P[w].g.o,U.P[w].g.r,U.P[w].fields.find(f => f.p===10).k],[1,1,'']); is('then the first player feeds',[U.ask.k,U.cur],['feed',w]);
  U=E.apply(U,dish({})); U=E.apply(U,dish({})); is('a pair has a young one, a single does not',[U.P[w].g.g,U.P[w].g.t],[3,1]); is('and it is moon four',U.moon,4);
}
{ // works
  const S=start(), Q=e => ask(S,{k:'work',w:'A'},e); let T=go(Q(q => { q.g.l=2; q.g.w=1; }),'m00'); is('built and gone from the smithy',[T.P.A.works,T.works.includes('0')],[['0'],false]); T=ask(T,{k:'work',w:'A'},q => { q.g.l=1; q.g.s=2; }); T=go(T,'m21'); is('a fire pit is handed in',[T.P.A.works,T.works.includes('0'),T.P.A.g.l],[['2'],true,0]); no('not without one',() => go(Q(q => { q.g.l=1; q.g.s=2; }),'m21')); for(const z of WORKS) if(z.up) is('its two clay count, '+z.name,z.up,{l:z.cost.l-2,s:z.cost.s});
}
{ // the ledger, by hand: two rooms on open ground
  const S=start(), z=E.score(S,'A'); is('an empty croft',[z.stars,z.people,z.rooms,z.rows,z.weak,z.total],[0,0,2,0,0,2]);
  const T=E.clone(S), q=T.P.A; q.fields=[{p:14,k:'o',n:2},{p:15,k:'r',n:1}]; q.h=E.mask([6,7]); q.v=E.mask([2,4]); q.byres=[2]; Object.assign(q.g,{g:2,t:1,c:1}); q.mat=1; q.debt=1; q.works=['5']; const y=E.score(T,'A');
  is('something of everything counts its weakest line twice more',[y.lines,y.weak],[{fields:E.stars('fields',2),penned:1,oats:E.stars('oats',2),roots:1,geese:E.stars('geese',2),goats:1,cows:1},2]); is('rooms and cob, rows, debt, works',[y.rooms,y.rows,y.debt,y.works],[5,0,-1,3]);
  const Y=E.clone(S), p=Y.P.A; p.fields=[12,13,14,15].map(z => ({p:z,k:'',n:0})); p.people=3; p.baby=1; p.debt=3; p.mat=2; const v=E.score(Y,'A'); is('a full row, two children, three debts, a stone cottage',[v.rows,v.people,v.debt,v.rooms],[2,8,-6,9]); p.h=E.mask([5,6,7]); p.v=E.mask([1,4]); is('a pen fills a row too, with the first plot used',[E.fullRows(Y,'A'),E.score(Y,'A').lines.penned],[[3],1]); p.byres=[0]; is('a byre uses a plot',E.fullRows(Y,'A'),[0,3]);
}
{ // the options, one check each
  let S=E.newGame({gid:'opt',n:2,x:64|1}); let T=ask(S,{k:'orchard',w:'A'},q => { q.g.w=1; q.g.h=1; }); T=go(T,'t1'); T=ask(T,{k:'orchard',w:'A'}); T=go(T,'v1'); is('a hive on a tree',[T.P.A.trees[0].p,T.P.A.trees[0].hive,E.count(T,'A','orchard')],[1,1,2]);
  S=E.newGame({gid:'opt',n:2,x:64|2}); is('next moon’s weather is known',S.wind.length===2&&!!S.wind[0]&&!!S.wind[1],true); S=E.newGame({gid:'opt',n:2,x:64|4}); is('three orders on show',S.market.show.length,3);
  T=ask(S,{k:'market',w:'A',opt:1,left:3},q => { q.g.m=9; }); const pr=S.market.price.w; T=go(T,'Bw'); is('buying moves the price up',[T.P.A.g.w,T.P.A.g.m,T.market.price.w],[1,9-pr,Math.min(3,pr+1)]);
  S=E.newGame({gid:'opt',n:2,x:64|8}); is('bog on every croft, the same',JSON.stringify(S.P.A.bog)===JSON.stringify(S.P.B.bog)&&S.P.A.bog.length===2,true); T=ask(S,{k:'burn',w:'A'},q => { q.g.q=1; q.g.w=0; }); T=go(T,'k10'); is('what isn’t burnt is felt',T.P.A.cold,2); is('and costs a point each',E.score(T,'A').cold,-2); T=E.clone(S); T.moon=3; for(const w of ['A','B']){ const q=T.P[w]; q.out=q.people; Object.assign(q.g,{w:0,q:0,m:9}); } T.P.B.g.w=1; T.ask={k:'yes',w:'A',opt:1,L:[]}; T.cur='A'; T.todo=[{k:'dusk'}]; T.first='A'; T=E.apply(T,'n'); is('nothing to burn, nothing asked',[T.ask.k,T.ask.w,T.P.A.cold],['feed','A',3]); T=E.apply(T,dish({})); is('and the neighbour with one timber is asked',[T.ask.k,T.ask.w],['burn','B']); { // of the sowings offered, one is always as good as any there is: oats by the beck, roots on the hill, also with more empty fields than seed
  let bad=0, seen=0; for(let i=0;i<200;i++){ const S=E.newGame({gid:'sow'+i.toString(36).padStart(2,'0'),n:2,x:0}), q=S.P.A, L=[]; for(let p=0;p<16;p++) if(![4,8].includes(p)&&(i*7+p*5+(p>>2))%3===0) L.push(p); if(!L.length) continue; q.fields=L.map(p => ({p,k:'',n:0})); q.g.o=i%4; q.g.r=(i>>2)%4; if(!(q.g.o+q.g.r)) continue; S.cur='A'; S.ask={k:'sow',w:'A',n:99,opt:1};
    const worth=c => { const T=E.apply(S,c); return T.P.A.fields.reduce((s,f) => s+(f.n||0),0); }, got=Math.max(...E.legal(S).filter(c => c[0]==='s').map(worth)); let best=0; const go=(j,o,r,v) => { if(j===L.length){ best=Math.max(best,v); return; } go(j+1,o,r,v); if(o) go(j+1,o-1,r,v+E.holds('o',L[j])); if(r) go(j+1,o,r-1,v+E.holds('r',L[j])); }; go(0,q.g.o,q.g.r,0); seen++; if(got!==best) bad++; }
  is('the best sowing is always among those offered',[bad,seen>100],[0,true]); }
is('three fuel, two as cob, one as stone, whatever the size',[0,1,2].map(m => E.chill({mat:m,rooms:[4,8,5,6]})),[3,2,1]);
  S=E.newGame({gid:'opt',n:2,x:64|16}); is('six things to clear or keep, the same',[S.P.A.wild.length,JSON.stringify(S.P.A.wild)===JSON.stringify(S.P.B.wild)],[6,true]); const rock=S.P.A.wild.find(z => z.k==='b').p; T=go(ask(S,{k:'clear',w:'A',left:1}),'l'+rock.toString(16)); is('a boulder gives two stone',T.P.A.g.s,2);
  S=E.newGame({gid:'opt',n:2,x:64|32}); const f=S.first, o=E.after(S,f)[0]; S=go(S,'pa',E.legal(E.apply(S,'pa'))[0]); T=E.clone(S); T.P[o].g.m=3; const m=T.P[f].g.m; T=go(T,'Pa'); is('joining pays the neighbour two meals',[T.P[f].g.m-m,T.P[o].g.m],[2,1]);
}
{ // weather on cards, foul weather, debts as a plan (cards made up for the test)
  C.zh={id:'zh',k:'f',name:'Test hardy',pow:[{on:'always',is:{hardy:1}}]}; C.zo={id:'zo',k:'t',name:'Test owe',pow:[{on:'now',do:[['owe',2],['get',{w:1}]]}]}; C.zr={id:'zr',k:'t',name:'Test repay',pow:[{on:'now',do:[['repay',3]]}]}; C.zd={id:'zd',k:'t',name:'Test drain',pow:[{on:'did',at:'drain',if:['wet',1],do:[['get',{m:1}]]}]};
  const S=start({x:E.X.FIRST|E.X.VANE|E.X.WINTER}), at=(id,e) => ask(S,{k:'turn',w:'A'},(q,T) => { T.wind=[id,'a']; T.on='A'; if(e) e(q,T); });
  is('wet weather counts',[E.count(at('b'),'A','wet'),E.count(at('b'),'A','fair'),E.count(at('g'),'A','cold'),E.count(at('c'),'A','wind')],[1,0,1,1]); is('no weather without the option',E.count(start(),'A','fair'),0);
  is('hard frost costs a meal at the Common',[E.canGo(at('g',q => { q.g.m=0; }),'A','a'),E.canGo(at('g',q => { q.g.m=1; }),'A','a')],[false,true]); is('the hardy pay less',E.canGo(at('g',q => { q.g.m=0; q.done=[{c:'zh'}]; }),'A','a'),true);
  let T=go(at('g',q => { q.g.m=3; q.done=[{c:'zh'}]; }),'pa'); is('and nothing is taken from them',T.P.A.g.m,3); T=go(at('g',q => { q.g.m=3; }),'pa'); is('others pay it',T.P.A.g.m,2);
  T=go(ask(S,{k:'fit',w:'A'},q => { q.fits=['zo']; }),'fzo0'); is('owing',[T.P.A.debt,T.P.A.g.w],[2,1]); T=go(ask(S,{k:'fit',w:'A'},q => { q.fits=['zr']; q.debt=2; }),'fzr0'); is('debts struck off, never below none',T.P.A.debt,0);
  T=go(ask(S,{k:'drain',w:'A',opt:1},(q,Z) => { q.done=[{c:'zd'}]; q.g.m=0; Z.wind=['b','a']; }),'q'+S.P.A.bog[0].toString(16)); is('draining wakes a card, in the wet',[T.P.A.g.q,T.P.A.g.m],[2,1]); for(const k of ['zh','zo','zr','zd']) delete C[k];
}
{ // the Small Fold: eight moons, two people and a third from moon 4, creatures only
  const S=E.newGame({gid:'small',n:2,x:256}), f=S.first, o=E.after(S,f)[0];
  is('every place is open from the start',[S.open.length,S.next.length,S.open.every(id => PLACES.by[id].sf===1)],[15,0,true]); is('two people, no cards, no weather',[S.P.A.people,S.P.A.folk.length,S.P.A.fits.length,!!S.wind],[2,0,0,false]);
  is('the same wild ground on both crofts',JSON.stringify(S.P.A.wild)===JSON.stringify(S.P.B.wild)&&S.P.A.wild.length>0,true); is('second player has a heather more',S.P[o].g.h-S.P[f].g.h,1); is('eight barns',S.works,['c','d','e','f','g','h','i','j']);
  const M=E.newGame({gid:'small',n:2,x:768}); is('More Barns: eight out of the bigger bag',[M.works.length,M.works.every(i => W[i].sf)],[8,true]); no('three seats',() => E.newGame({gid:'small',n:3,x:256})); is('main game barns stay out',E.newGame({gid:'rules',n:2,x:64}).works.some(i => W[i].sf),false); is('and its places',E.newGame({gid:'rules',n:6,x:191}).open.some(i => PLACES.by[i].sf),false);
  let T=E.clone(S); T.P[f].g.w=9; T.P[f].g.h=9; T=go(ask(T,{k:'build',w:f,byresOnly:1}),build([],[E.byrePlots(S,f)[0]])); is('Byre Raising builds byres',T.P[f].byres.length,1); is('but no rooms',E.ok(ask(S,{k:'build',w:f,byresOnly:1},q => { q.g.w=9; q.g.h=9; }),build([0],[])),false);
  // play it out: each moon ends without a meal asked for, pairs have young, and the eighth ends it
  let G=S, meals=0, k=0; const hands={}; while(!G.over&&k++<400){ if(G.ask.k==='feed') meals++; hands[G.moon]=G.P.A.people; const L=E.legal(G); G=E.apply(G,L[(k*7)%L.length]); } is('it ends after eight moons, nobody fed',[!!G.over,G.moon,meals],[true,8,0]); is('somebody comes to help in moon 4',[1,2,3,4,8].map(m => hands[m]),[2,2,2,3,3]);
  // the score, by hand: 6 geese, 5 goats, 1 cow, no ponies against 1 goose
  const Z=E.clone(S); Object.assign(Z.P.A.g,{g:6,t:5,c:1,n:0}); Object.assign(Z.P.B.g,{g:1,t:0,c:0,n:0}); Z.P.A.works=['c']; const y=E.score(Z,'A'), z=E.score(Z,'B');
  is('stars by kind',y.lines,{geese:2,goats:2,cows:1,ponies:0}); is('beasts, stars, weakest, the Show, a barn and its extra',[y.beasts,y.stars,y.weak,y.show,y.works,y.bonus],[12,5,0,9,1,2]); is('no rosette for the smaller herd',z.show,0); Z.P.A.g.n=1; is('the weakest kind counts three times more',E.score(Z,'A').weak,3);
}
{ // room for a herd, counted the quick way, against house(), which places every beast: random crofts, random herds
  let r=20261229; const d=m => { r=(Math.imul(r,1103515245)+12345)>>>0; return (r>>>8)%m; }, helps=CARDS.filter(c => (c.pow||[]).some(z => z.is&&(z.is.pen||z.is.dog||z.is.byre))).map(c => c.id), seen={yes:0,no:0,pens:0,byres:0,spring:0,cards:0}; let wrong=null;
  for(let i=0;i<400;i++){ const S=E.clone(E.newGame({gid:'herd'+i,n:i%4===1?2:1+d(3),x:[0,16,256,768,31][i%5]&(i%4===1?1023:255)})), q=S.P.A; q.g.w=60; for(let j=d(6);j>0;j--){ const B=E.byrePlots(S,'A'); if(B.length) q.byres.push(B[d(B.length)]); } if(d(4)===0){ const R=E.rooms1(S,'A'); if(R.length) q.rooms.push(R[d(R.length)]); }
    for(let j=d(4);j>0;j--){ const L=E.wallPlans(S,'A',0,400).filter(z => E.wallsOk(S,'A',z[0],z[1])); if(!L.length) break; const z=L[d(L.length)]; q.h|=z[0]; q.v|=z[1]; } if(!(S.x&256)) for(const c of helps) if(d(3)===0) q.done.push({c}); if(q.done.length) seen.cards++;
    const P=E.pens(S,'A'), fits=E.roomFor(S,'A'); if(P.length) seen.pens++; if(q.byres.length) seen.byres++; if((q.wild||[]).some(z => z.k==='s'&&P.some(y => y.plots.includes(z.p)))) seen.spring++; const room=P.reduce((t,z) => t+z.cap,0)+E.singles(S,'A').length+1;
    for(let j=0;j<12;j++){ const h={}, kinds=E.BEASTS.filter(() => d(3)>0); let left=j<3?d(room+4):Math.max(1,room-3+d(6)); kinds.forEach((k,t) => { const m=t===kinds.length-1?left:d(left+1); h[k]=m; left-=m; }); const want=!!E.house(S,'A',h), got=fits(h); seen[want?'yes':'no']++; if(want!==got&&!wrong) wrong=[i,JSON.stringify(h),want,got]; } }
  is('room for a herd: the quick answer is that of house()',wrong,null); is('with enough of both answers, pens, byres, springs and cards',[seen.yes>1000,seen.no>1000,seen.pens>200,seen.byres>200,seen.spring>20,seen.cards>50],[true,true,true,true,true,true]); if(ARGS&&ARGS[0]==='-v') print(JSON.stringify(seen));
}
{ // weather comes in any order, so its name follows the time of year
  const at=m => WEATHER.map(z => wxName(z.id,E.chapter(m))), odd={0:['Heatwave','Long daylight'],1:['Snow'],2:['Snow','Hard frost','Thawing wind'],3:['Long daylight'],4:['Heatwave','Warm wind','Long daylight','Hail']}; let bad=[]; for(let m=1;m<=12;m++){ const L=at(m); if(L.length!==12||L.some(z => !z)||new Set(L).size!==12) bad.push(m); for(const o of odd[E.chapter(m)]) if(L.includes(o)) bad.push([m,o]); } is('every weather has a name that suits its moon',bad,[]);
}
{ // the wire
  const G={gid:'abc12',n:4,x:1|4|128,hostSeat:'A',names:{A:'Ann'},bots:{C:2},moves:['pg'],nonce:'q1z'}; const N=P.parse(P.msgN(G)); is('an invite says it all',[N.n,N.x,N.hostSeat,N.name],[4,133,'A','Ann']); is('a move line',P.parse(P.msgM(G,0,'k')).code,'pg'); is('a newer set waits',P.parse('Nabc12z200AAnn').newer,true);
  const G2={gid:'undo1',n:2,x:64,moves:['pg','u','ph']}, st=P.replay(G2), a=P.replay({...G2,moves:['ph']}); is('undo leaves no trace',P.stateHash(st[st.length-1]),P.stateHash(a[a.length-1]));
}
print(bad?bad+' of '+n+' failed':'all passed ('+n+' checks)'); if(bad) quit(1);
