// Audit: one small proof per finding about the rules. Each line says what happens and what should. WRONG = the finding stands, fine = it doesn't (any more).
let wrong=0; const say=(id,ok,t) => { if(!ok) wrong++; print((ok?'fine  ':'WRONG ')+id+': '+t); };
const ask=(S,a,edit) => { const T=E.clone(S); if(edit) edit(T.P[a.w],T); T.ask=a; T.cur=a.w; return T; }, b=E.b36, H=(...L) => b(E.mask(L),4), wall=(h,v,t) => 'w'+b(E.mask(h),4)+b(E.mask(v),4)+b(t,1), build=(r,y) => 'b'+H(...r)+H(...y);
const start=(x,n=2,gid='audit') => E.newGame({gid,n,x});

{ // 1. closing in open byres leaves beasts with nowhere to stand, and nobody is asked
  let T=ask(start(64),{k:'walls',w:'A',free:0},q => { q.byres=[2,3]; Object.assign(q.g,{g:1,t:1,c:1,w:9}); }); const was=!!E.house(T,'A'); T=E.apply(T,wall([6,7],[2,4],4));
  say('homeless',!!E.house(T,'A')||T.ask.k==='keep',`two byres in the open and the dog keep a goose, a goat and a cow (${was}). Walls around both byres: room for them ${!!E.house(T,'A')}, question asked "${T.ask.k}", still counted ${JSON.stringify([T.P.A.g.g,T.P.A.g.t,T.P.A.g.c])}`);
}
{ // 2. Kidding Pen (barn o, "Only once.") gives a goat every time
  let T=ask(start(768),{k:'walls',w:'A',free:0},q => { q.works=['o']; q.wild=[]; q.g.w=16; }); T=E.apply(T,wall([7],[3,4],3)); const a=T.P.A.g.t; T=E.apply(ask(T,{k:'walls',w:'A',free:0}),wall([6],[2],2)); T=T.ask.k==='keep'?T:T; say('kidding pen',T.P.A.g.t<=1,`text "${DEEP.work('o')}" goats after building walls once: ${a}, twice: ${T.P.A.g.t}`);
}
{ // 3. "Not this time" uses up a power that works only once (Bield q8)
  let T=ask(start(0),{k:'walls',w:'A',free:0},q => { q.done=[{c:'q8'}]; q.g.w=16; }); T=E.apply(T,wall([7],[3,4],3)); const k=T.ask.k; T=E.apply(T,'n'); T=E.apply(ask(T,{k:'walls',w:'A',free:0}),wall([6],[2],2)); say('bield',T.ask.k==='byre',`text "${DEEP.line('q8')}" asked the first time "${k}", answered "Not this time"; the next time walls are built it asks "${T.ask.k}"`);
}
{ // 4. an order's rewards from cards come only when all trading is over
  let T=ask(start(4),{k:'market',w:'A',opt:1,left:3},(q,S) => { q.done=[{c:'w1'}]; q.g.w=3; q.g.m=0; S.market.show=['a','b','c']; S.todo=[{k:'next',w:'A'}]; }); T=E.apply(T,'o0'); const m=T.P.A.g.m; T=E.apply(T,'n'); say('order powers late',m===3,`Order Clerk: "${DEEP.line('w1')}" meals straight after filling "3 timber for 2 meals": ${m}; after leaving the market: ${T.P.A.g.m}`);
}
{ // 5. burning: only everything or nothing
  const T=ask(start(64|8),{k:'burn',w:'A'},q => { q.rooms=[4,8,5]; q.g.q=0; q.g.w=3; }); say('burn some',E.ok(T,'k01')&&E.ok(T,'k02'),`three rooms, 3 timber: may burn ${E.legal(T).join(' ')}; 1 timber ${E.ok(T,'k01')}, 2 timber ${E.ok(T,'k02')}`);
}
{ // 6. a croft of the Long Lease with somebody who came along, opened on a second device
  const G={gid:'lease',n:1,x:0,hostSeat:'A',names:{A:'Ann'},bots:{},moves:[],keep:['a0'],nonce:'q1z'}; const m=P.parse(P.msgN(G)), other={gid:m.gid,n:m.n,x:m.x,...(m.keep?{keep:m.keep}:{}),moves:[]}; const a=P.replay(G)[0], z=P.replay(other)[0]; say('lease on two devices',P.stateHash(a)===P.stateHash(z),`hand on this device ${a.P.A.folk.join(' ')}, on the other ${z.P.A.folk.join(' ')}`);
}
print('');
const evening=T => { for(const w of ['A','B']) T.P[w].out=T.P[w].people; T.P.B.out--; T.ask={k:'turn',w:'B'}; T.cur='B'; T.todo=[{k:'next',w:'B'}]; return E.apply(T,E.legal(T).find(c => c[0]==='p'&&!(PLACES.by[c[1]].do||[]).length)); };      // the last person of the moon goes out
{ // 7. a power of the night looks at its condition before the harvest, though its page says it happens after it. Two cards of the same hand: one gives 2 meals at the harvest, the other wants at most 1 meal in store
  let T=E.clone(start(0)); T.moon=6; T.P.A.done=[{c:'p1'}]; Object.assign(T.P.A.g,{m:0,o:3}); T.P.B.g.m=9; const N=evening(T);
  let U=E.clone(start(0)); U.moon=6; U.P.A.done=[{c:'m4'},{c:'a4'}]; U.P.A.g.m=1; U.P.A.fields=[{p:0,k:'r',n:1},{p:1,k:'',n:0},{p:2,k:'',n:0}]; U.P.B.g.m=9; U=evening(U); const W=U.fx.filter(f => f.k==='wake'&&f.w==='A').map(f => C[f.c].name+'');
  say('night conditions',!W.includes('Open-Handed Widow'),`"${DEEP.line('a4')}" Its page: "It happens after the harvest and before the meal". In store at dusk 1 meal, the scarecrow gives 2 at the harvest, so 3 in store; awake: ${W.join(', ')}; meals now ${U.P.A.g.m}`);
}
{ // 8. no room for any young: the question comes all the same, and an old beast may be swapped for a young one
  let T=E.clone(start(64)); T.moon=6; const q=T.P.A; Object.assign(q.g,{g:2,t:1,m:20}); T.P.B.g.m=20; q.h=E.mask([2,6]); q.v=E.mask([2,3]); q.byres=[]; const pens=E.pens(T,'A').map(z => z.plots+':'+z.cap); const fits=!!E.house(T,'A'); let N=evening(T), i=0; while(!N.over&&N.ask.k!=='keep'&&N.moon===6&&i++<9) N=E.apply(N,E.legal(N)[0]);
  print(`note  young without room (a question of what is meant, the guide says you choose which to keep): 2 geese in a pen (${pens}) and a goat with the dog, all housed ${fits}; at night asks "${N.ask.k}" ${N.ask.k==='keep'?'with '+JSON.stringify([N.P.A.g.g,N.P.A.g.t])+', may answer '+E.legal(N).join(' ')+'; keep 3 geese and give up the goat allowed: '+E.ok(N,'a3000'):''}`);
}
{ // 9. the price of the pedlar at its top
  let T=ask(start(4),{k:'market',w:'A',opt:1,left:3},(q,S) => { q.g.m=9; S.market.price.s=3; S.todo=[{k:'next',w:'A'}]; }); T=E.apply(T,'Bs'); print(`note  price at its top (wording only): the page says "Its price goes up by one." when buying at 3 meals; the price after it: ${T.market.price.s}`);
}
print(wrong+' findings stand');
