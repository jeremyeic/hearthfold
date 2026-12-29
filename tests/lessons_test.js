// Every lesson finds its start, every step asks for something that can be done at that moment, the hint points at something real, and any free choice still leads to the end.
let bad=0, n=0; const is=(w,ok,d) => { n++; if(!ok&&bad++<30) print('FAIL '+w+': '+(d==null?'':typeof d==='string'?d:JSON.stringify(d))); }; const v=(z,S) => typeof z==='function'?z(S):z;
for(const L of LESSONS){ const F=L.found; is(L.id+' finds a start',!!F); if(!F) continue; let longest=0;
  for(let r=0;r<60;r++){ let S=E.newGame({gid:F.gid,n:L.n,x:L.x}); for(const c of F.start) S=E.apply(S,c); let i=0, k=0, seed=r*7919+3; const pick=M => { seed=(seed*1103515245+12345)&0x7fffffff; return M[(seed>>8)%M.length]; };
    const others=() => { while(S.cur&&S.cur!=='A') S=E.apply(S,LESSONS.other(L,S)); }; others();
    while(i<L.steps.length&&k++<60){ const t=L.steps[i]; if(t.skip&&t.skip(S)){ i++; continue; } const say=v(t.say,S), at=[].concat(v(t.at,S)||[]), M=E.legal(S), where=L.id+' step '+(i+1)+': '+say.slice(0,50); if(r<2) is(where+' reads well',say.length>20&&!/undefined|NaN/.test(say),say);
      const W=t.free?M:t.any?M.filter(c => c[0]===t.any&&(!t.but||t.but(c))):[].concat(v(t.want,S)||[]); if(t.want!=null||t.any||t.free){ is(where+' can be done',W.length>0&&W.some(c => E.ok(S,c)),{want:t.want||t.any,ask:S.ask,has:M.slice(0,6),g:S.P.A.g,moon:S.moon}); if(!W.some(c => E.ok(S,c))) break; }
      for(const a of at){ const [q,x]=a.split(':'); if(q==='place') is(where+' points at an open place',S.open.includes(x),a); if(q==='plot'&&t.any!=='w') is(where+' points at a plot',+x>=0&&+x<16,a); if(q==='card') is(where+' points at a card on show',M.some(c => c.slice(1,3)===x||c[0]==='m'&&c[1]===x),[a,S.ask,M.slice(0,8)]); if(q==='nav') is(where+' points at a real view',['croft','valley','hand','ledger'].includes(x),a); }
      if(t.want==null&&!t.any&&!t.free){ i++; continue; } S=E.apply(S,pick(W.filter(c => E.ok(S,c)))); others(); if(!(t.until&&!t.until(S))) i++; }
    is(L.id+' ends',i>=L.steps.length,[i,S.ask]); longest=Math.max(longest,k); }
  print(L.no+' '+L.title+': '+F.gid+', '+F.start.length+' moves before it, '+L.steps.length+' steps'); }
print(bad?bad+' of '+n+' failed':'all passed ('+n+' checks)'); if(bad) quit(1);
