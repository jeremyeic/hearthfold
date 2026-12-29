#!/usr/bin/env python3
"""How strong is each card? Whole games between computer players in macOS's jsc, then the scores of those who had a card against those who had not.

  run_cards.py gift  [--games 1200]   every seat is given a few random cards for nothing during moons 1 to 5. What one adds to the final score, all else
                                      evened out (least squares), is its `worth`; it needs a big sample. `brought` adds up what the card itself did (goods, trips saved,
                                      prices cut, beasts housed, points), in points: an estimate, but steady in a small one. `less price` takes off what a fitting costs.
  run_cards.py play  [--games 1200]   ordinary games: how often a card in hand is played, and the score of those who played it, and of those who were
                                      dealt it, against everybody else at such tables.
  --seats 2,3,4   --x 0,1,2,4,8,15 (one for each game in turn)   --jobs 3   --seed 1   --minutes 5 (start no more games after that)   --json FILE (keep the numbers)   --from FILE (print them again)
  --ai yes|no     yes: AI.move of src/ai.js (level --level 1). no: the small greedy player below, which needs nothing else. Default: AI.move if it is there and has learned.
Long runs: python3 ../games-ios/tools/slot.py python3 tests/run_cards.py ..."""
import argparse, json, os, re, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc'

PLAY = r'''
const A=E.X, rng=seed => { let s=seed|0; return () => { s=(s+0x6D2B79F5)|0; let t=Math.imul(s^(s>>>15),s|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; };
let R=rng(PART.seed);
// ---- a small greedy player: tries every place, follows it through, and keeps what leaves the croft best off. A rough judge, but it farms, feeds and plays cards.
const GV={w:.5,l:.55,h:.65,s:.8,o:.7,r:1,m:.42,g:.35,t:.6,c:1.1,p:.5,y:.7,q:.5,n:.6}, AT={wood:.3,clay:.25,moor:.18,tarn:.28,jobs:.25,loft:.15,common:.28,bell:.25,lane:.25,raise:.2,smithy:.12,carter:.22,tales:.22,quarry:.15,walls:.14,sow:.2,geese:.14,goats:.1,cows:.07,cradle:.1,mend:.1,cellar:.1,drove:.12,nursery:.2,market:.22,moss:.22,ponies:.1};
const DID={plough:.28,sow:.25,walls:.17,byre:.12,room:.17,renew:.1,grow:.12,work:.12,folk:.25,fit:.25,reap:.3,feed:.4,tree:.15,hive:.1,order:.2,drain:.1};
const worth=(g,sg=1) => Object.keys(g).reduce((t,k) => t+GV[k]*g[k]*sg,0), doing=L => L.reduce((t,d) => { const [k,a,b]=typeof d==='string'?[d]:d; return t+(k==='get'?worth(a):k==='later'?worth(b)*a:k==='pay'?-worth(a):k==='owe'?-1.6*a:k==='repay'?1.2*a:k==='plough'?1.3*(a||1):k==='walls'?.5+.5*(a||0):k==='pick'?1:k==='draw'?.4*(b||1):k==='first'?.3:1.2); },0);
const memo={}; function promise(S,w){                          // what the cards on the table may still bring
  const rm=E.MOONS-S.moon, nl=E.NIGHTS.filter(m => m>S.moon).length+(S.phase==='turn'&&E.NIGHTS.includes(S.moon)?1:0); let v=0; if(!rm&&!nl) return 0;
  for(const z of S.P[w].done) for(const pw of C[z.c].pow||[]){ const hit=!pw.if?1:E.meets(S,w,pw.if)?.9:.35, a=[].concat(pw.at||[]); let t=0;
    if(pw.on==='use') t=rm*Math.min(.5,a.reduce((s,k) => s+(AT[k]||0),0))*doing(pw.do); else if(pw.on==='they') t=rm*Math.min(1,a.reduce((s,k) => s+(AT[k]||0),0)*1.4*(S.n-1))*doing(pw.do); else if(pw.on==='moon') t=(pw.once?(z.o?0:1):rm-(pw.from>S.moon?pw.from-S.moon:0))*doing(pw.do);
    else if(pw.on==='night'||pw.on==='young') t=nl*doing(pw.do); else if(pw.on==='did') t=rm*Math.min(.4,a.reduce((s,k) => s+(DID[k]||0),0))*(pw.once?.3:1)*doing(pw.do); else if(pw.on==='swap') t=(pw.when==='night'?nl*.7*(pw.max||1):rm*.25)*Math.max(.1,worth(pw.get)-worth(pw.give)*.7);
    else if(pw.on==='always'){ const y=pw.is; t=(y.less?rm*.16*Math.max(...Object.values(y.less).map(g => worth(g))):0)+((y.cook||0)+(y.bake||0))*nl*.5+(y.dog||y.pen||y.byre||y.beds||0)*rm*.12+(y.sown||0)*rm*.2+(y.hardy||0)*.3; } else if(pw.on==='end') t=rm*.1;
    v+=t*hit; } return v; }
function judge(S,w){
  const q=S.P[w], g=q.g, rm=E.MOONS-S.moon, nl=E.NIGHTS.filter(m => m>S.moon).length+(S.phase==='turn'&&E.NIGHTS.includes(S.moon)?1:0), k=rm?Math.min(1,.35+rm/8):0; let v=E.score(S,w).total;
  for(const z in GV) if(g[z]) v+=GV[z]*(g[z]<=6?g[z]:6+(g[z]-6)*.35)*k; v+=(q.people+q.baby-2)*rm*.45; const spare=q.rooms.length-q.people-q.baby; if(spare>0) v+=Math.min(1,rm/5)*(2.2+.3*(spare-1)); v+=q.fields.filter(f => !f.n).length*k*.7;
  for(const b of E.BEASTS) if(g[b]>1) v+=nl*.5*(b==='c'?1.6:1); const F=E.fireOf(S,w), hot=Object.keys(F).length; if(hot) v+=nl*.7; v+=E.ovens(q).reduce((t,m) => t+m,0)*nl*.12;
  if(nl){ const next=E.NIGHTS.find(m => m>S.moon||S.phase==='turn'&&m===S.moon), left=next-S.moon; let eat=g.m+g.o+g.r+(g.p||0)+2*(g.y||0), grow=q.fields.filter(f => f.n).length; if(hot) eat+=g.r*(F.r-1)+Math.max(0,g.g)*F.g+Math.max(0,g.t)*F.t+Math.max(0,g.c)*F.c; eat+=grow+E.ovens(q).slice(0,g.o+grow).reduce((t,m) => t+m-1,0);
    for(const {pw} of E.swaps(S,w,'night')) eat+=Math.min(pw.max||3,...Object.entries(pw.give).map(([b,n]) => Math.floor((g[b]||0)/n)))*((pw.get.m||0)-1); const gap=Math.max(0,E.mouths(q)-eat), more=q.people-q.out; v-=(E.owed(q.debt+gap)-E.owed(q.debt))*(left===0?(more>1?.75:1):left===1?.55:.3); }
  if(S.bell===w) v+=.5; return v+promise(S,w); }
const bump=() => (R()+R()-1)*PART.noise, some=(L,n) => { if(L.length<=n) return L; const o=[]; for(let i=0;i<n;i++) o.push(L[Math.floor((i+R())*L.length/n)]); return o; };
const mine=(T,w) => T.ask&&T.ask.w===w&&T.ask.k!=='turn'&&T.phase==='turn';
function after(S,w){ while(mine(S,w)) S=E.apply(S,best(S,w)); return S; }
function best(S,w){ const M=some(E.legal(S),16); if(M.length===1) return M[0]; let b=null, bv=-1e9; for(const c of M){ const v=judge(E.apply(S,c),w)+bump()*.4; if(v>bv){ bv=v; b=c; } } return b; }
function greedy(S){ const w=S.ask.w; if(S.ask.k!=='turn') return best(S,w); const L=E.legal(S), now=judge(S,w); for(const c of L) if(c[0]==='X'&&judge(E.apply(S,c),w)>now+.15) return c;
  let b=null, bv=-1e9; for(const c of L){ if(c[0]==='x'||c[0]==='X') continue; const v=judge(after(E.apply(S,c),w),w)+bump(); if(v>bv){ bv=v; b=c; } } return b; }
const ai=PART.ai, think=S => { if(!ai) return greedy(S); const c=AI.move(AI.view(S,S.ask.w),PART.level,null); return c; };
// ---- what a card really brought, in points: goods it gave, trips it saved, prices it cut, beasts it housed, points at the end. An estimate, but a steady one.
const ACT={g:1.5,s:1.3,b:1.4,r:1.4,h:1.4,f:1.4,m:1.4,t:1.4,v:1.2,o:1.2,B:.4,V:.4,q:.6,w:1.3}, gain={}; const got=(w,c,v) => { const o=gain[w]=gain[w]||{}, z=o[c]=o[c]||[0,0,0]; z[0]+=v; z[1]++; }, asked=(w,c) => { const o=gain[w]=gain[w]||{}, z=o[c]=o[c]||[0,0,0]; z[2]++; };
const save=(S,w,what,cost,k) => { for(const z of S.P[w].done) for(const pw of C[z.c].pow||[]) if(pw.on==='always'&&pw.is.less&&pw.is.less[what]&&(!pw.if||E.meets(S,w,pw.if))){ let v=0; for(const g in pw.is.less[what]) v+=GV[g]*Math.min(pw.is.less[what][g],cost[g]||0); if(v) got(w,z.c,v*k); } };
const plain=(S,w,f) => { const q=S.P[w], d=q.done; q.done=[]; const c=f(S,w); q.done=d; return c; };      // what it costs without any cards
const flag=(S,w,k,v) => { for(const z of S.P[w].done) for(const pw of C[z.c].pow||[]) if(pw.on==='always'&&pw.is[k]&&(!pw.if||E.meets(S,w,pw.if))) got(w,z.c,v*pw.is[k]); };
function without(S,w,z){ const q=S.P[w], i=q.done.indexOf(z); q.done.splice(i,1); const r=E.house(S,w); q.done.splice(i,0,z); return !!r; }
const woke={}, sells=id => (C[id].pow||[]).some(p => (p.do||[]).some(d => d==='market'||d[0]==='market'));      // the market's question doesn't say which card asks: the last one that woke since this visit, if it trades
function watch(S,c,T){ const a=S.ask, w=a.w, q=S.P[w], src=C[a.src]?a.src:C[a.c]&&a.k==='yes'?a.c:a.k==='market'&&woke[w]&&sells(woke[w])?woke[w]:null; if(c[0]==='p') woke[w]=null; let cur=a.k==='yes'&&c==='y'?a.c:src;
  if(src&&ACT[c[0]]&&a.k!=='yes') got(w,src,ACT[c[0]]+(a.k==='byre'?1:0)+(a.k==='walls'?.5*Math.min(a.free||0,E.list(parseInt(c.slice(1,5),36)).length+E.list(parseInt(c.slice(5,9),36)).length):0));
  for(const f of T.fx){ if(f.k==='wake'){ cur=f.c; if(f.w) woke[f.w]=f.c; } if(f.k==='get'&&C[f.from]) got(f.w,f.from,worth(f.g)); if(f.k==='pay'&&C[f.why]) got(f.w,f.why,-worth(f.g)); if(C[cur]){ if(f.k==='later') got(f.w,cur,worth(f.g)*Math.min(f.n,E.MOONS-S.moon)*.9); if(f.k==='grow') got(f.w,cur,E.KID); if(f.k==='draw') got(f.w,cur,.35); if(f.k==='first') got(f.w,cur,.4); const d=f.w?T.P[f.w].debt:0; if(f.k==='owe') got(f.w,cur,E.owed(Math.max(0,d-f.n))-E.owed(d)); if(f.k==='repay') got(f.w,cur,E.owed(d+f.n)-E.owed(d)); } if(f.k==='young') for(const z of T.P[f.w].done) if((C[z.c].pow||[]).some(p => p.on==='always'&&(p.is.dog||p.is.pen||p.is.byre))&&E.house(T,f.w)&&!without(T,f.w,z)) got(f.w,z.c,.8); }
  if(c[0]==='b'&&a.k==='build'){ const R=E.list(parseInt(c.slice(1,5),36)).length, B=E.list(parseInt(c.slice(5),36)).length; if(R) save(S,w,'room',plain(S,w,E.roomCost),R); if(B) save(S,w,'byre',plain(S,w,E.byreCost),B); } if(c==='r') save(S,w,'renew',plain(S,w,E.renewCost),1); if(c[0]==='m') save(S,w,'work',W[c[1]].cost,1); if(c[0]==='f'&&a.k!=='turn') save(S,w,'fit',C[c.slice(1,3)].cost||{},1); if(c[0]==='h'&&a.fee!=null) save(S,w,'folk',{m:E.played(q,'f').length?1:0},1);
  if(c[0]==='w') save(S,w,'wall',{w:Math.max(0,E.list(parseInt(c.slice(1,5),36)).length+E.list(parseInt(c.slice(5,9),36)).length-(a.free||0))},1); if(c[0]==='s') flag(S,w,'sown',.45*(E.list(parseInt(c.slice(1,5),36)).length+E.list(parseInt(c.slice(5),36)).length)); if(c[0]==='x') flag(S,w,'cook',GV.m*parseInt(c[2],36)); if(c[0]==='e'){ const d=[...c.slice(1)].map(v => parseInt(v,36)); flag(S,w,'cook',GV.m*(d[3]+d[4]+d[5]+d[6]+d[7]+d[9])); flag(S,w,'bake',GV.m*d[0]); E.swaps(S,w,'night').forEach((z,i) => { const j=d[E.DISH.length+i]; if(j&&C[z.c||z.z&&z.z.c]) got(w,z.c||z.z.c,j*(worth(z.pw.get)-worth(z.pw.give))); }); }
  if(c[0]==='p'){ const wx=E.need(S,PLACES.by[c[1]].tag); if(wx) for(const z of q.done) for(const pw of C[z.c].pow||[]) if(pw.is&&pw.is.hardy) got(w,z.c,GV.m*wx); } }
function finish(S){ for(const w of E.seatsOf(S)){ const q=S.P[w]; for(const z of q.done){ let v=C[z.c].pts||0; for(const pw of C[z.c].pow||[]){ if(pw.on==='end') v+=E.endOf(S,w,pw); if(pw.is&&pw.is.beds&&q.people+q.baby>q.rooms.length) v+=E.KID; } if(v) got(w,z.c,v); } } }
// ---- a card for nothing, played by the engine itself
function gift(S,w,id){ const T=E.clone(S), now=(C[id].pow||[]).filter(p => p.on==='now'); T.P[w].done.push({c:id}); T.todo=[...S.todo,{k:'ask',a:S.ask},...now.reverse().map(p => p.opt?{k:'yes',w,c:id,L:p.do}:{k:'wake',w,c:id,L:p.do})]; T.ask={k:'yes',w,c:id,L:[],opt:1}; T.cur=w; return E.apply(T,'n'); }
for(let g=0;g<PART.games;g++){
  const n=PART.n[Math.floor(R()*PART.n.length)], x=PART.x[Math.floor(R()*PART.x.length)]; let S=E.newGame({gid:'c'+PART.seed.toString(36)+'_'+g,n,x}); const seats=E.seatsOf(S); for(const w of E.SEATS) gain[w]={}; const dealt={}, plan={}, when={}; let k=0;
  for(const w of seats){ dealt[w]=[...S.P[w].folk,...S.P[w].fits]; plan[w]=[]; when[w]={}; if(PART.mode==='gift'){ const D=[...S.deckF,...S.deckT], m=Math.min(D.length,3+Math.floor(R()*9)); for(let i=0;i<m;i++){ const id=D[Math.floor(R()*D.length)]; const F=C[id].k==='f'?S.deckF:S.deckT; if(F.indexOf(id)<0) continue; F.splice(F.indexOf(id),1); plan[w].push([id,1+Math.floor(R()*5)]); } } }
  try{ while(!S.over){ if(S.ask.k==='turn'){ const w=S.ask.w, i=plan[w].findIndex(z => z[1]<=S.moon); if(i>=0&&!plan[w][i][2]){ plan[w][i][2]=1; plan[w][i][1]=99; const id=plan[w][i][0]; const T=gift(S,w,id); watch({...S,ask:{k:'yes',w,c:id}},'y',T); S=T; continue; } }
      const c=think(S), w=S.ask.w, qa=S.ask; if(qa.k!=='turn'){ const id=C[qa.src]?qa.src:C[qa.c]?qa.c:qa.k==='market'&&woke[w]&&sells(woke[w])?woke[w]:null; if(id) asked(w,id); } if((c[0]==='h'||c[0]==='f')&&S.ask.k!=='turn') when[w][c.slice(1,3)]=S.moon; const T=E.apply(S,c); watch(S,c,T); S=T; if(++k>1300) throw new Error('too long'); }
    finish(S); for(const w of seats) print('ROW '+JSON.stringify({n,x,t:E.score(S,w).total,b:Object.fromEntries(Object.entries(gain[w]).map(([c,z]) => [c,[+z[0].toFixed(2),z[1],z[2]]])),d:dealt[w],p:when[w],g:plan[w].filter(z => z[2]).map(z => z[0]),k,debt:S.P[w].debt,pp:S.P[w].people+S.P[w].baby}));
  }catch(e){ print('FAIL '+n+' '+x+' '+S.gid+' '+S.moon+' '+JSON.stringify(S.ask)+' '+e+' '+(e.stack||'').split('\n').slice(0,4).join(' < ')); }
}
'''
rd = lambda *p: open(os.path.join(*p), encoding='utf-8').read() if os.path.exists(os.path.join(*p)) else ''

def solve(M, b):                                              # Gauss-Jordan; also gives the diagonal of the inverse, for the error of each number
    n = len(b); A = [r[:] + [v] + [1.0 if i == j else 0.0 for j in range(n)] for i, (r, v) in enumerate(zip(M, b))]
    for i in range(n):
        p = max(range(i, n), key=lambda r: abs(A[r][i])); A[i], A[p] = A[p], A[i]; d = A[i][i]; row = [v / d for v in A[i]]; A[i] = row
        for r in range(n):
            if r != i and A[r][i]:
                f = A[r][i]; A[r] = [a - f * c for a, c in zip(A[r], row)]
    return [A[i][n] for i in range(n)], [A[i][n + 1 + i] for i in range(n)]
def fit(rows, pick, extra=()):                                # score = table (seats, options) + one number a card
    from collections import defaultdict
    G = sorted({(r['n'], r['x']) for r in rows}); ids = sorted({c for r in rows for c in pick(r)}); K = {g: i for i, g in enumerate(G)}; K.update({c: len(G) + i for i, c in enumerate(ids)}); N = len(K); M = [[0.0] * N for _ in range(N)]; b = [0.0] * N; count = defaultdict(int)
    for r in rows:
        U = [K[(r['n'], r['x'])]] + [K[c] for c in set(pick(r))]
        for c in set(pick(r)): count[c] += 1
        for i in U:
            b[i] += r['t']
            for j in U: M[i][j] += 1
    for i in range(len(G), N): M[i][i] += .5
    v, inv = solve(M, b); err = 0.0
    for r in rows: err += (r['t'] - v[K[(r['n'], r['x'])]] - sum(v[K[c]] for c in set(pick(r)))) ** 2
    s = (err / max(1, len(rows) - N)) ** .5; return {c: (v[K[c]], s * abs(inv[K[c]]) ** .5, count[c]) for c in ids}, {g: v[K[g]] for g in G}, s

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); ap.add_argument('mode', choices=['gift', 'play']); ap.add_argument('--games', type=int, default=1200); ap.add_argument('--seats', default='2,3,4'); ap.add_argument('--x', default='0,0,0,0,1,2,4,8,15'); ap.add_argument('--jobs', type=int, default=3); ap.add_argument('--seed', type=int, default=1); ap.add_argument('--minutes', type=float, default=0)
    ap.add_argument('--ai', choices=['yes', 'no']); ap.add_argument('--level', type=int, default=1); ap.add_argument('--noise', type=float, default=.5); ap.add_argument('--json'); ap.add_argument('--from', dest='src', nargs='*'); ap.add_argument('--sort', default='worth'); o = ap.parse_args(); cards = json.loads(subprocess.run([JSC, '-e', rd(R, 'src/cards.js') + '\nprint(JSON.stringify(CARDS))'], capture_output=True, text=True).stdout); C = {c['id']: c for c in cards}
    if o.src: rows = [json.loads(l) for f in o.src for l in open(f)]
    else:
        ai = rd(R, 'src/ai.js'); use = o.ai == 'yes' or (o.ai is None and bool(ai) and 'const NET = null' not in ai); t0 = time.time(); size = max(1, min(10, o.games // o.jobs)); parts = [dict(mode=o.mode, seed=o.seed * 100000 + i, games=min(size, o.games - i), n=[int(v) for v in o.seats.split(',')], x=[int(v) for v in o.x.split(',')], ai=use, level=o.level, noise=o.noise) for i in range(0, o.games, size)]
        base = '\n'.join(rd(R, 'src', f) for f in ('places.js', 'cards.js', 'engine.js', 'small.js')) + (ai if use else '')
        ran = []
        def one(p):
            if o.minutes and time.time() - t0 > o.minutes * 60: return []
            ran.append(p['games'])
            with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as t: t.write('const PART=' + json.dumps(p) + ';\n' + base + PLAY)
            try: return subprocess.run([JSC, t.name], capture_output=True, text=True).stdout.split('\n')
            finally: os.unlink(t.name)
        lines = [l for part in ThreadPoolExecutor(o.jobs).map(one, parts) for l in part if l]; rows = [json.loads(l[4:]) for l in lines if l.startswith('ROW ')]; bad = [l for l in lines if not l.startswith('ROW ')]
        for l in bad[:5]: print(l[:500])
        print(f"{o.mode}: {sum(ran)} games in {time.time() - t0:.0f} s, played by {'AI.move level ' + str(o.level) if use else 'the greedy player'}, {len(bad)} failed")
        if len(bad) > .02 * sum(ran): sys.exit('Too many games failed: what is left is no fair sample, so no numbers.')
        if o.json:
            with open(o.json, 'a') as f: f.writelines(json.dumps(r) + '\n' for r in rows)
    m = sum(r['t'] for r in rows) / len(rows); print(f"{len(rows)} crofts, mean score {m:.1f}, debts {sum(r['debt'] for r in rows) / len(rows):.2f}, people {sum(r['pp'] for r in rows) / len(rows):.1f}, cards played {sum(len(r['p']) for r in rows) / len(rows):.1f}")
    name = lambda c: f"{c} {C[c]['name'] if c in C else '?':20}"; PV = dict(w=.55, l=.6, h=.7, s=.85, o=.8, r=1.1, m=.5)
    have = {}
    for r in rows:
        for c in [*r['p'], *r['g']]: have.setdefault(c, []).append(r.get('b', {}).get(c, [0, 0, 0]))
    brought = lambda c: sum(z[0] for z in have.get(c, [[0, 0, 0]])) / len(have.get(c, [0])); times = lambda c: sum(z[1] for z in have.get(c, [[0, 0, 0]])) / len(have.get(c, [0])); asks = lambda c: sum(z[2] for z in have.get(c, [[0, 0, 0]])) / len(have.get(c, [0])); never = lambda c: 100 * sum(not z[1] for z in have.get(c, [])) / max(1, len(have.get(c, [])))
    if o.mode == 'gift' or any(r['g'] for r in rows):
        F, G, s = fit(rows, lambda r: r['g']); price = lambda c: min(sum(PV.get(k, 1) * v for k, v in (z or {}).items()) for z in ([C[c].get('cost')] + ([C[c]['alt']] if 'alt' in C[c] else [])))
        L = sorted(((v, e, n, c) for c, (v, e, n) in F.items() if c in C), reverse=True); print(f'spread of a score {s:.1f}; mean worth {sum(z[0] for z in L) / len(L):.2f}\n   card                      brought less price   worked  asked  never    worth  +-     times given')
        [print(f"   {name(c)}  {brought(c):+5.1f}    {brought(c) - price(c):+5.1f}     {times(c):4.1f}   {asks(c):4.1f}   {never(c):3.0f}%    {v:+5.1f}  {e:.1f}    {n}") for v, e, n, c in sorted(L, key=lambda z: price(z[3]) - brought(z[3]))]
    else:
        D, _, _ = fit(rows, lambda r: r['d']); P, _, _ = fit(rows, lambda r: r['p']); num = {c: sum(c in r['d'] for r in rows) for c in D}; got = {c: sum(c in r['p'] for r in rows if c in r['d']) for c in D}; mo = {c: [r['p'][c] for r in rows if c in r['p']] for c in D}
        print('   card                      dealt  +-     played +-     played, of those dealt it   mean moon   brought'); [print(f"   {name(c)}  {D[c][0]:+5.1f}  {D[c][1]:.1f}   {P.get(c, (0, 0))[0]:+5.1f}  {P.get(c, (0, 0))[1]:.1f}   {100 * got[c] / num[c]:3.0f}% of {num[c]:4}      {sum(mo[c]) / max(1, len(mo[c])):4.1f}      {brought(c):+.1f}") for c in sorted(D, key=lambda c: -got[c] / num[c] if o.sort == 'rate' else -D[c][0]) if c in C]
if __name__ == '__main__': main()
