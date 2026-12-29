// Audit: random whole games, but at every step EVERY legal move is tried (none may throw), random codes are judged by ok() and tried when it says yes, and what must be conserved is counted.
// audit_fuzz.js games seed small|full(=every option) players
const N=+ARGS[0]||20, KIND=ARGS[2]||'', NP=+ARGS[3]||0; let seed=(+ARGS[1]||1)|0; const R=() => { seed=(seed+0x6D2B79F5)|0; let t=Math.imul(seed^(seed>>>15),seed|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }, ri=n => Math.floor(R()*n);
const seen={}, fail=(m,S,c) => { const k=m.replace(/[0-9]+/g,'#'); seen[k]=(seen[k]||0)+1; if(seen[k]<=2){ print('FAIL '+m+' | '+JSON.stringify({gid:S.gid,n:S.n,x:S.x,v:S.v,moon:S.moon,ask:S.ask})+' code '+c); if(S.by) print('   '+show(S)); } };
const show=(S,c) => { const w=S.by, q=S.P[w]; return JSON.stringify({w,g:q.g,h:q.h,v:q.v,byres:q.byres,works:q.works,done:q.done,pens:E.pens(S,w),wild:q.wild}); };
const total=S => { const o={}; for(const w of E.seatsOf(S)) for(const c of [...S.P[w].folk,...S.P[w].fits,...S.P[w].done.map(z => z.c)]) o[c]=(o[c]||0)+1; for(const c of [...S.deckF,...S.deckT]) o[c]=(o[c]||0)+1; if(S.packs) for(const w in S.packs) for(const c of [...S.packs[w].f,...S.packs[w].t]) o[c]=(o[c]||0)+1; return o; };
function sound(S,c,cards,works){
  const T=total(S), K=Object.keys(T); if(K.length!==cards||K.some(k => T[k]!==1)) fail('cards lost or doubled '+K.length,S,c);
  const wk=[...S.works,...[].concat(...E.seatsOf(S).map(w => S.P[w].works))]; if(wk.length!==works||new Set(wk).size!==works) fail('works lost or doubled',S,c);
  if(S.market){ const o=[...S.market.show.filter(Boolean),...S.market.deck,...[].concat(...E.seatsOf(S).map(w => S.P[w].orders))]; if(new Set(o).size!==24||o.length!==24) fail('orders lost or doubled',S,c); for(const k in S.market.price) if(!(S.market.price[k]>=1&&S.market.price[k]<=3)) fail('price',S,c); }
  for(const w of E.seatsOf(S)){ const q=S.P[w]; for(const k in q.g) if(!(q.g[k]>=0)||q.g[k]%1) fail('goods '+k,S,c); if(!(q.debt>=0)) fail('debt',S,c); if(q.people+q.baby>5) fail('too many people',S,c); if(q.byres.length>4) fail('byres',S,c); if(q.out>q.people) fail('out',S,c);
    const plots=[...q.rooms,...q.fields.map(f => f.p),...(q.trees||[]).map(z => z.p),...(q.bog||[]),...(q.wild||[]).map(z => z.p)]; if(new Set(plots).size!==plots.length) fail('two things on a plot',S,c); if(q.byres.some(p => plots.includes(p))) fail('byre on something',S,c); if(new Set(q.byres).size!==q.byres.length) fail('two byres on a plot',S,c);
    if(E.bits(q.h)+E.bits(q.v)>16) fail('walls',S,c); const L=E.pensOf(q), inside=[].concat(...L); if(L.some(z => z.some(p => q.rooms.includes(p)||q.fields.some(f => f.p===p)||(q.trees||[]).some(t => t.p===p)||(q.bog||[]).includes(p)))) fail('something in a pen',S,c);
    for(const f of q.fields) if(f.n&&!f.k||!f.n&&f.k) fail('field',S,c);
    if(!(S.ask&&S.ask.k==='keep')&&!S.todo.some(t => t.k==='fit')&&!E.house(S,w)) fail('beasts without room',S,c); const at=E.house(S,w); if(at){ const m={}; at.forEach(z => { m[z.k]=(m[z.k]||0)+z.n; }); for(const b of E.BEASTS) if((m[b]||0)!==(q.g[b]||0)) fail('house shows other numbers',S,c); const P=E.pens(S,w); at.forEach(z => { if(z.pen!=null&&z.n>P[z.pen].cap) fail('pen over full',S,c); }); }
    const sc=E.score(S,w); if(!Number.isFinite(sc.total)) fail('score',S,c); } }
const hex='0123456789abcdefghijklmnopqrstuvwxyz', rc=n => { let s=''; for(let i=0;i<n;i++) s+=hex[ri(36)]; return s; };
function wild(S){ const a=S.ask, w=a.w, q=S.P[w];      // a code of the right shape, right or wrong
  switch(a.k){ case 'walls': { let h=0, v=0, L=[ri(16)]; for(let i=ri(9);i>0;i--){ const z=E.near(L[ri(L.length)]).filter(p => !L.includes(p)); if(z.length) L.push(z[ri(z.length)]); } for(const p of L) for(const [k,i] of E.edgesOf(p)) if(k==='h') h^=1<<i; else v^=1<<i; h&=~E.NATURAL&~q.h; v&=~q.v; if(R()<.1) h|=1<<ri(20); return 'w'+E.b36(h,4)+E.b36(v,4)+E.b36(ri(9),1); }
    case 'sow': return 's'+E.b36(ri(65536),4)+E.b36(ri(65536),4); case 'build': case 'byre': { const m=() => { let x=0; for(let i=ri(3);i>0;i--) x|=1<<ri(16); return x; }; return 'b'+E.b36(m(),4)+E.b36(m(),4); }
    case 'feed': { const n=E.DISH.length+E.swaps(S,w,'night').length; let s='e'; for(let i=0;i<n;i++) s+=R()<.6?'0':String(ri(4)); return s; } case 'keep': return 'a'+E.BEASTS.map(k => hex[ri((q.g[k]||0)+1)]).join('');
    case 'turn': return (R()<.5?'x':'X')+(R()<.5?'rgtcnp'[ri(6)]:String(ri(3)))+hex[ri(6)]; case 'burn': return 'k'+hex[ri(4)]+hex[ri(4)]; } return ['c','p','P','g','t','v','l','q','o','B','V'][ri(11)]+hex[ri(36)]; }
let most=0, tried=0;
for(let g=0;g<N;g++){
  const sm=KIND==='small', n=sm?2:NP||1+g%6, x=sm?256|(g&1?512:0):KIND==='full'?63|(g&1?128:0):ri(256), gid='u'+rc(4); let S=E.newGame({gid,n,x}), moves=0, u=0; const cards=Object.keys(total(S)).length, works=S.works.length;
  try{ while(!S.over){ const M=E.legal(S); if(!M.length){ fail('no move',S,''); break; }
      for(const c of M){ tried++; if(!E.ok(S,c)){ fail('legal but not ok',S,c); continue; } if(!P.MOVE.test(c)) fail('not on the wire',S,c); try{ const T=E.apply(S,c); if(R()<.15) sound(T,c,cards,works); if('pP'.includes(c[0])&&S.ask.k==='turn'){ if(!T.fx.some(f => !['go','home','moon','night','gather','reap','rest'].includes(f.k)&&(!f.w||f.w===S.ask.w))&&!(T.ask&&T.cur===S.ask.w&&T.ask.k!=='turn')) fail('a visit to '+c+' where nothing happens',S,c); } }catch(e){ fail('threw '+e,S,c); } }
      for(let i=0;i<4;i++){ const c=wild(S); let o; try{ o=E.ok(S,c); }catch(e){ fail('ok() threw '+e,S,c); continue; } if(o){ u++; if(!P.MOVE.test(c)) fail('ok, but not on the wire',S,c); try{ sound(E.apply(S,c),c,cards,works); }catch(e){ fail('ok but threw '+e,S,c); } } }
      let c=M[ri(M.length)]; if(R()<.3){ const z=wild(S); if(E.ok(S,z)) c=z; } S=E.apply(S,c); sound(S,c,cards,works); moves++; if(moves>1300){ fail('never ends',S,c); break; } }
  }catch(e){ fail('threw '+e+' '+(e.stack||'').split('\n').slice(0,3).join(' < '),S,''); }
  most=Math.max(most,moves); }
print(N+' games, '+tried+' moves tried, longest '+most); print(Object.keys(seen).length?JSON.stringify(seen,null,1):'nothing wrong');
