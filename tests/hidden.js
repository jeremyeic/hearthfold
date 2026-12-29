// What this device must not show: the cards in other hands and packs, and the places still to open. Everything on the page counts, labels and picture addresses too, and what the 3D valley was handed.
// The body of a function that returns a list. Used by tests/e2e.py and by the app's shared tests (games-ios/tests/bots/hearthfold.json), which put `who` and `deep` before it: a seat, or 'T' for the table. Without them it reads the screen as what it is.
const X=window.__HF, S=X&&X.S, out=[]; if(!S||!X.G||S.over) return out; const me=typeof who==='undefined'?(X.G.table?null:X.G.mySeat):who==='T'?null:who;
const t=['#g','#layer','#tags'].map(q => (document.querySelector(q)||{}).innerHTML||'').join(' '), names=CARDS.map(z=>z.name), shows=n => names.filter(z=>z!==n&&z.includes(n)).reduce((q,z)=>q.split(z).join('#'),t).includes(n);
const held=w => [...S.P[w].folk,...S.P[w].fits,...(S.packs&&S.packs[w]?[...S.packs[w].f,...S.packs[w].t]:[])];
const open=new Set(Object.values(S.P).flatMap(p=>p.done.map(z=>z.c)).concat(me&&S.P[me]?held(me):[]));
for(const s of X.stack.slice(-3)) for(const f of s.fx||[]) if(f.k==='card'&&f.c) open.add(f.c);      // played, and taken back since
for(const w in S.P) if(w!==me) for(const c of held(w)) if(!open.has(c)&&(shows(C[c].name)||t.includes('card-'+c+'.'))) out.push(w+' has '+C[c].name);
for(const id of S.next||[]) if(t.includes('data-id="'+id+'"')) out.push('place to come '+PLACES.by[id].name);
if(typeof WORLD!=='undefined'&&WORLD.seen){ const seen=new Set(WORLD.seen()); for(const id of S.next||[]) if(seen.has('place:'+id)) out.push('the valley knows '+id); }
const hand=!me&&document.querySelector('#deck .card:not(.k-w),[data-act=pickcard],.s-hand'); if(hand) out.push('a hand on the table: '+S.ask.k+' '+hand.outerHTML.slice(0,160));
return out;
