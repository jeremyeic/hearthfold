// Random whole games at every number of players and any mix of options (a third word 'small': the Small Fold instead). Looks for: moves that throw, states changed in place, goods below zero,
// beasts without room, games that don't end, and how many moves the longest game takes (the wire allows 1,295 with undos).
const N=+ARGS[0]||200, B={}; let seed=(+ARGS[1]||1)|0; const R=() => { seed=(seed+0x6D2B79F5)|0; let t=Math.imul(seed^(seed>>>15),seed|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; };
let bad=0, most={}, pts={}, asks={}; const fail=(m,S,L) => { if(bad++<5) print('FAIL '+m+' '+JSON.stringify({gid:S.gid,n:S.n,x:S.x,moon:S.moon,ask:S.ask})+' '+L.slice(-6).join(' ')); };
for(let g=0;g<N;g++){
  const sm=ARGS[2]==='small', n=sm?2:1+g%6, x=sm?256|(g&1?512:0):(g%3?Math.floor(R()*256):0), gid='z'+g.toString(36).padStart(4,'0'); let S=E.newGame({gid,n,x}); const L=[];
  try{ while(!S.over){ const M=E.legal(S); if(!M.length){ fail('no move',S,L); break; } for(const c of M) if(!E.ok(S,c)||!P.MOVE.test(c)){ fail('legal but not ok '+c,S,L); break; }
      const c=M[Math.floor(R()*M.length)], was=L.length%17?null:JSON.stringify(S), T=E.apply(S,c); asks[S.ask.k]=(asks[S.ask.k]||0)+1; L.push(c); if(was&&was!==JSON.stringify(S)) fail('state changed in place by '+c,S,L);
      for(const w of E.seatsOf(T)){ const q=T.P[w]; for(const k in q.g) if(!(q.g[k]>=0)) fail('goods '+k+' '+q.g[k],T,L); if(!(T.ask&&T.ask.k==='keep')&&!T.todo.some(t => t.k==='fit')&&!E.house(T,w)) fail('beasts without room',T,L); }
      S=T; if(L.length>1400){ fail('never ends',S,L); break; } }
  }catch(e){ fail(String(e)+' '+(e.stack||'').split('\n').slice(0,3).join(' < '),S,L); }
  most[n]=Math.max(most[n]||0,L.length); if(S.over) E.seatsOf(S).forEach(w => (pts[n]=pts[n]||[]).push(E.score(S,w).total));
}
print('games '+N+', longest by players '+JSON.stringify(most)+', mean points of random play '+JSON.stringify(Object.fromEntries(Object.entries(pts).map(([k,v]) => [k,+(v.reduce((a,b) => a+b,0)/v.length).toFixed(1)]))));
print('questions met '+JSON.stringify(asks)); print(bad?bad+' problems':'all passed'); if(bad) quit(1);
