// Whole games between computer players, for learning and for balance. run_balance.py puts a PART = {mode, ...} in front and adds up the RESULT lines.
//   play   games with everything counted     data   games to learn from, one line a croft and turn     fit   the net, from such lines
const dice = seed => { let s=seed|0; return () => { s=(s+0x6D2B79F5)|0; let t=Math.imul(s^(s>>>15),s|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; };
const A_ = AI._, ABC2 = A_.ABC, two = n => { n=Math.max(0,Math.min(4095,Math.round(n))); return ABC2[n>>6]+ABC2[n&63]; }, FS=400, YS=20, YO=80;
const mixOf = (o,rand) => Array.isArray(o)?o[Math.floor(rand()*o.length)]:o;
if(PART.feel) A_.setFeel((S,w) => E.small(S)?feelS(S,w):feel0(S,w));
// before anything was learned: goods, food for the night, people, fields and beasts are good things to have
function feel0(S,w){ const q=S.P[w], g=q.g, M=E.MOONS-S.moon, k=.15+.85*M/12, f=A_.F, N=A_.names0||(A_.names0=A_.nameFacts(S,w)), at=n => f[N.indexOf(n)]; A_.facts(S,w);
  return k*(.4*Math.min(g.w,8)+.4*Math.min(g.l,8)+.6*Math.min(g.h,3)+.5*Math.min(g.s,5)+.3*Math.min(g.m,10)+.6*g.o+.8*g.r)-at('gap')*6*2.2-at('gap2')*8*.7+(q.people+q.baby-2)*M*.35+(q.rooms.length-2)*k*2+q.fields.length*k*.8+(g.g+g.t+g.c)*k*.6+at('oven')*4*k*.8+(at('fireR')?1.5*k:0)+at('ahead')*8+at('folkA')*2+at('fitA')*2; }

function feelS(S,w){ let v=0; for(const o of [w,E.after(S,w)[0]]){ const q=S.P[o], g=q.g, k=(8-S.moon)/7; let cap=0, n=0, pairs=0; for(const z of E.pens(S,o)) cap+=z.cap; for(const b of E.BEASTS){ n+=g[b]; if(g[b]>1) pairs++; } v+=(o===w?1:-1)*(k*(.35*Math.min(g.w,8)+.5*Math.min(g.s,6)+.5*Math.min(g.h,3))+pairs*(7-S.moon)*.8+Math.min(6,Math.max(0,cap-n))*k*.6-q.wild.length*k*.3); } return v; }

function whole(gid,n,x,levels,opt){                           // plays one game; opt: {lean:{seat:..}, noise, rand, each(S,code,T,w), plan}
  let S=E.newGame({gid,n,x,...(opt.keep&&opt.keep.length?{keep:opt.keep}:{})}), k=0; const L=[]; if(opt.start) opt.start(S); A_.setLean(opt.lean||null);
  while(!S.over){ const w=S.ask.w, V=AI.view(S,w), lv=levels[w]; let c; const M=E.legal(V);
    if(M.length<2) c=M[0]; else if(opt.noise){ const g=A_.think(V,1); let r; do r=g.next(); while(!r.done); const e=opt.noise(S,w); c=r.value.map(z => ({c:z.c,v:z.v+(e?(opt.rand()+opt.rand()-1)*e:0)})).sort((a,b) => b.v-a.v)[0].c; }
    else if(opt.plan&&lv===2){ const g=A_.think(V,2,opt.plan); let r; do r=g.next(); while(!r.done); c=r.value[0].c; } else c=AI.move(V,lv,null);
    const T=E.apply(S,c); L.push(c); if(opt.each) opt.each(S,c,T,w); S=T; if(++k>1290) throw new Error('too long '+gid); }
  return {S,L};
}
// Cards whose power comes later are seldom on the table in self-play, so the judge would hardly learn what they bring: in half of the learning games everybody starts with some, for nothing.
const LATER = Object.keys(C).filter(id => (C[id].pow||[]).some(p => p.on!=='now'&&p.on!=='end'));
const laid = (S,rand) => { for(const w of E.seatsOf(S)) for(let i=Math.floor(rand()*5);i>0;i--){ const id=LATER[Math.floor(rand()*LATER.length)], D=C[id].k==='f'?S.deckF:S.deckT, at=D.indexOf(id); if(at<0||C[id].np>S.n) continue; D.splice(at,1); S.P[w].done.push({c:id}); } };
const settled = (S,w) => !(S.ask&&S.ask.w===w&&S.ask.k!=='turn');

if(PART.mode==='data'){
  const rand=dice(PART.seed); let made=0, pts=0, seats=0;
  for(let g=0;g<PART.games;g++){
    const sm=PART.small, n=sm?2:mixOf(PART.n,rand), x=sm?(rand()<.5?256:768):PART.x==null?(rand()<.45?0:rand()<.5?[64,128,1,2,4,8,16,32][Math.floor(rand()*8)]:Math.floor(rand()*256)&(rand()<.8?~64:255)):mixOf(PART.x,rand), lean={}, W0=E.SEATS.slice(0,n), lv={}, seen={};
    for(const w of W0){ lv[w]=1; seen[w]=[]; if(rand()<.5){ lean[w]={}; for(const k of ['beasts','crops','people','cards','cottage']) if(rand()<.4) lean[w][k]=rand()*1.6-.6; } }
    const wild=rand()<.3?2.5:1, some=!sm&&rand()<.5; let R; try{ R=whole('L'+PART.seed.toString(36)+'_'+g,n,x,lv,{lean,rand,start:some?S => laid(S,rand):null,noise:(S,w) => rand()<(S.moon<3?.35:.15)?wild*(1+2*rand()):0,each:(S,c,T,w) => { if(settled(T,w)&&!T.over){ const l=A_.tally(T,w); A_.setLean(null); const v=A_.judge(T,w); A_.setLean(lean); const f=A_.look(T,w); let s=''; for(let i=0;i<f;i++) s+=two(A_.F[i]*FS); seen[w].push([s,l,v]); } }}); }catch(e){ print('FAIL '+e+' '+(e.stack||'').split('\n').slice(0,4).join(' < ')); continue; }
    for(const w of W0){ const f=A_.tally(R.S,w); pts+=E.score(R.S,w).total; seats++; let G=f; for(let i=seen[w].length-1;i>=0;i--){ const [s,l,v]=seen[w][i]; print('D'+s+two((G-l+YO)*YS)); made++; G=(1-PART.keep)*v+PART.keep*G; } }
  }
  print('RESULT '+JSON.stringify({made,pts,seats}));
}

if(PART.mode==='fit'){
  const rows=[]; for(const f of PART.files){ const t=readFile(f); let i=0; while(i<t.length){ let j=t.indexOf('\n',i); if(j<0) j=t.length; if(t[i]==='D') rows.push([t,i+1,j]); i=j+1; } }
  const code=new Uint8Array(128); for(let i=0;i<64;i++) code[ABC2.charCodeAt(i)]=i; const n=(rows[0][2]-rows[0][1])/2-1, N=rows.length, a=PART.a, b=PART.b, rand=dice(PART.seed||1);
  const X=new Float32Array(N*n), Y=new Float32Array(N); rows.forEach(([t,i],r) => { for(let k=0;k<n;k++) X[r*n+k]=(code[t.charCodeAt(i+2*k)]*64+code[t.charCodeAt(i+2*k+1)])/FS; Y[r]=(code[t.charCodeAt(i+2*n)]*64+code[t.charCodeAt(i+2*n+1)])/YS-YO; }); rows.length=0;
  const size=[n*a,a,a*b,b,b,1,n], W1=PART.warm?A_.open(PART.warm).L.map(l => Float64Array.from(l)):size.map((z,i) => Float64Array.from({length:z},() => i===0?(rand()+rand()-1)*.35:i===2?(rand()+rand()-1)*.4:i===4?(rand()-.5)*.4:i===1||i===3?rand()*.1:0));
  if(!PART.warm){ let m=0; for(let r=0;r<N;r++) m+=Y[r]; W1[5][0]=m/N; }
  const m1=size.map(z => new Float64Array(z)), v1=size.map(z => new Float64Array(z)), G=size.map(z => new Float64Array(z)), h=new Float64Array(a), g=new Float64Array(b), dh=new Float64Array(a), hold=Math.floor(N/20), idx=Uint32Array.from({length:N},(_,i) => i); for(let i=N-1;i>0;i--){ const j=Math.floor(rand()*(i+1)), t=idx[i]; idx[i]=idx[j]; idx[j]=t; }
  const fwd=o => { let v=W1[5][0]; const [A,Ao,B,Bo,Z,,D]=W1; h.set(Ao); for(let i=0;i<n;i++){ const f=X[o+i]; if(f===0) continue; v+=D[i]*f; const q=i*a; for(let j=0;j<a;j++) h[j]+=A[q+j]*f; } g.set(Bo); for(let j=0;j<a;j++){ const f=h[j]; if(f<=0) continue; const q=j*b; for(let k=0;k<b;k++) g[k]+=B[q+k]*f; } for(let k=0;k<b;k++) if(g[k]>0) v+=Z[k]*g[k]; return v; };
  const test=() => { let e=0, s=0, y=0; for(let i=0;i<hold;i++){ const r=idx[i], d=fwd(r*n)-Y[r]; e+=d*d; s+=Y[r]*Y[r]; y+=Y[r]; } return [Math.sqrt(e/hold),Math.sqrt(s/hold-(y/hold)*(y/hold))]; };
  let step=0; const BS=PART.batch||128, log=[test()[0].toFixed(3)];
  for(let ep=0;ep<PART.epochs;ep++){ for(let i=N-1;i>hold;i--){ const j=hold+Math.floor(rand()*(i-hold+1)), t=idx[i]; idx[i]=idx[j]; idx[j]=t; }
    for(let s=hold;s<N;s+=BS){ const e=Math.min(N,s+BS), c=e-s; for(const z of G) z.fill(0); const [,,B,,Z]=W1, [gA,gAo,gB,gBo,gZ,gZo,gD]=G;
      for(let t=s;t<e;t++){ const r=idx[t], o=r*n; let d=fwd(o)-Y[r]; if(d>8) d=8; if(d<-8) d=-8; gZo[0]+=d; dh.fill(0);
        for(let k=0;k<b;k++) if(g[k]>0){ gZ[k]+=d*g[k]; const u=d*Z[k]; gBo[k]+=u; for(let j=0;j<a;j++) if(h[j]>0){ gB[j*b+k]+=u*h[j]; dh[j]+=u*B[j*b+k]; } }
        for(let j=0;j<a;j++) gAo[j]+=dh[j]; for(let i=0;i<n;i++){ const f=X[o+i]; if(f===0) continue; gD[i]+=d*f; const q=i*a; for(let j=0;j<a;j++) gA[q+j]+=dh[j]*f; } }
      step++; const lr=PART.lr*(1-.93*(ep+(s-hold)/(N-hold))/PART.epochs), b1=1-Math.pow(.9,step), b2=1-Math.pow(.999,step);
      for(let l=0;l<7;l++){ const w=W1[l], gg=G[l], m=m1[l], v=v1[l], wd=l%2===0?1e-5:0; for(let i=0;i<w.length;i++){ const q=gg[i]/c+wd*w[i]; m[i]=.9*m[i]+.1*q; v[i]=.999*v[i]+.001*q*q; w[i]-=lr*(m[i]/b1)/(Math.sqrt(v[i]/b2)+1e-8); } } }
    log.push(test()[0].toFixed(3)); }
  const pack=w => { let m=1e-9; for(const z of w) m=Math.max(m,Math.abs(z)); const s=m/2047; let t=''; for(const z of w){ const q=Math.round(z/s)+2048; t+=ABC2[q>>6]+ABC2[q&63]; } return [+s.toPrecision(6),t]; };
  print('RESULT '+JSON.stringify({rows:N,spread:test()[1],log,net:{n,a,b,w:W1.map(pack)}}));
}

// The Long Lease: seven crofts in a row alone, and after each the best of the folk who helped comes along
if(PART.mode==='lease'){
  const Z={croft:{},bad:[]}; for(let g=0;g<PART.games;g++){ let keep=[]; for(let i=0;i<7;i++){ const gid=PART.gid+(PART.seed*1000+g).toString(36)+'-'+i; let S; try{ S=whole(gid,1,PART.x,{A:PART.level},{keep}).S; }catch(e){ Z.bad.push([gid,keep,String(e)]); break; }
    (Z.croft[i]=Z.croft[i]||[]).push(E.score(S,'A').total); const N=E.newGame({gid:gid+'n',n:1,x:PART.x}), L=S.P.A.done.map(z => z.c).filter(c => C[c].k==='f'&&!keep.includes(c)).map(c => [A_.promise(N,'A',c),c]).sort((a,b) => b[0]-a[0]||(a[1]<b[1]?-1:1)); if(L.length) keep=[...keep,L[0][1]]; } }
  print('RESULT '+JSON.stringify(Z));
}

if(PART.mode==='play'){
  const Z={games:0,moves:[],long:null,pts:{},parts:{},seat:{},win:{},night:{},people:{},place:{},used:{},work:{},line:{},debt:[],cards:[],ms:0,card:{},plan:{},bad:[],margin:[],visit:{},offer:{},bare:{}}, add=(o,k,v) => { o[k]=(o[k]||0)+v; }; const rand=dice(PART.seed);
  for(let g=0;g<PART.games;g++){
    const n=PART.n, x=mixOf(PART.x,rand), gid=PART.gid+(PART.seed*1000+g).toString(36), seats=E.SEATS.slice(0,n), lv={}, use={}; seats.forEach((w,i) => { lv[w]=Array.isArray(PART.level)?PART.level[(i+g)%PART.level.length]:PART.level; });
    let lean=null, names={}; if(PART.plans){ lean={}; seats.forEach((w,i) => { const p=PART.plans[(i+g)%PART.plans.length]; names[w]=p[0]; if(p[1]) lean[w]=p[1]; }); } let pos=null, R; const t0=preciseTime(), went={};
    try{ R=whole(gid,n,x,lv,{lean,plan:PART.plan,each:(S,c,T,w) => { if(S.moon===1&&!pos){ pos=E.order(S); for(const z of S.works) add(Z.offer,typeof z==='string'?z:z.id,1); }
      for(const f of T.fx){ if(f.k==='go'){ add(Z.place,f.to,1); use[f.to]=1; const z=went[f.w]=went[f.w]||{}; add(z,f.to,1); } else if(f.k==='moon'&&E.nightsOf(T).length){ const L=E.nightsOf(T), next=L.find(m => m>=f.m), first=f.m===1||L.includes(f.m-1); if(next===f.m||first) for(const o of seats){ const N=A_.names0||(A_.names0=A_.nameFacts(T,o)); A_.facts(T,o); const z=Z.night[next]=Z.night[next]||{n:0,gap:0,miss:0,debt:0,short:0,left:0,beasts:0,meals:0,far:0,farmiss:0}; const gap=Math.max(0,A_.F[N.indexOf('gap')]*6); if(first){ if(gap>.01) z.far++; z.farmiss+=gap; } if(next===f.m){ z.n++; if(gap>.01){ z.gap++; z.miss+=gap; } } } }
        else if(f.k==='feed'){ const z=Z.night[S.moon]; if(f.short){ z.debt++; z.short+=f.short; } const q=T.P[f.w]; z.left+=q.g.m; z.meals+=f.want; for(const b of E.BEASTS) z.beasts+=Math.max(0,(S.P[f.w].g[b]||0)-(q.g[b]||0)); } } }}); }
    catch(e){ if(Z.bad.length<5) Z.bad.push([gid,n,x,String(e)+' '+(e.stack||'').split('\n').slice(0,4).join(' < ')]); continue; }
    const S=R.S, all=seats.map(w => E.score(S,w)), avg=all.reduce((t,z) => t+z.total,0)/n; Z.games++; Z.moves.push(R.L.length); if(!Z.long||R.L.length>Z.long.moves) Z.long={gid,n,x,moves:R.L.length}; Z.ms+=(preciseTime()-t0)*1000; for(const id in use) add(Z.used,id,1); if(!pos) pos=E.order(S);
    seats.forEach((w,i) => { const s=all[i], key='L'+lv[w]+(names[w]?':'+names[w]:''); (Z.pts[key]=Z.pts[key]||[]).push(s.total); const Pk=Z.parts[key]=Z.parts[key]||{}; for(const k in s) if(k!=='lines') add(Pk,k,s[k]); const p=pos.indexOf(w); (Z.seat[p]=Z.seat[p]||[]).push(s.total-avg); if(S.over.win.includes(w)){ add(Z.win,p,1/S.over.win.length); add(Z.plan,key,1/S.over.win.length); }
      { let e=0; for(const k in s.lines) if(!s.lines[k]) e++; const z=Z.bare[e]=Z.bare[e]||{n:0,off:0,win:0}; z.n++; z.off+=s.total-avg; if(S.over.win.includes(w)) z.win+=1/S.over.win.length; } const q=S.P[w]; add(Z.people,q.people+q.baby,1); Z.debt.push(q.debt); Z.cards.push(q.done.length); for(const id of q.works){ const z=Z.work[id]=Z.work[id]||[0,0,0]; z[0]++; z[1]+=s.total-avg; if(S.over.win.includes(w)) z[2]+=1/S.over.win.length; } for(const id in went[w]||{}){ const z=Z.visit[id]=Z.visit[id]||[0,0,0]; const d=went[w][id]; z[0]+=d; z[1]+=d*(s.total-avg); if(S.over.win.includes(w)) z[2]+=d/S.over.win.length; } if(E.small(S)&&i===0) Z.margin.push(Math.abs(all[0].total-all[1].total)); for(const k in s.lines){ const l=Z.line[k]=Z.line[k]||[0,0,0,0,0]; l[s.lines[k]]++; } for(const z of q.done){ const c=Z.card[z.c]=Z.card[z.c]||[0,0]; c[0]++; c[1]+=s.total-avg; } });
  }
  print('RESULT '+JSON.stringify(Z));
}
