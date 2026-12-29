// The invitation of a Long Lease croft: who came along travels with it, and nothing broken gets in
let bad=0,n=0; const is=(t,a,b) => { n++; if(JSON.stringify(a)!==JSON.stringify(b)){ bad++; print('WRONG '+t+': '+JSON.stringify(a)+' for '+JSON.stringify(b)); } };
const F=CARDS.filter(c => c.k==='f'&&!c.x&&(!c.np||c.np<=1)).map(c => c.id);
for(let k=0;k<=6;k++) for(const name of ['Ann','2b or not','a0b1','Wilhelmina Longname']) for(const x of [0,31]){ const keep=F.slice(k,k+k), G={gid:'q'+k+'x1z',n:1,x,hostSeat:'A',names:{A:name},bots:{},moves:[],...(k?{keep}:{})}, l=P.msgN(G), m=P.parse(l); is('fits a line',l.length<=60,true); is('keep '+l,m&&m.keep,k?keep:undefined); is('name '+l,m&&m.name,P.cleanName(name)); is('options '+l,m&&m.x,x); const o={gid:m.gid,n:m.n,x:m.x,moves:[],...(m.keep?{keep:m.keep}:{})}; is('same deal '+l,P.stateHash(P.replay(o)[0]),P.stateHash(P.replay(G)[0])); }
for(const l of ['Nq1x1zk100A0Ann','Nq1x1zk100A9a0Ann','Nq1x1zk200A1a0Ann','Nq1x1zk100A1a?Ann','Nq1x1zk100A']) is('turned away '+l,P.parse(l),null);
print(bad?bad+' of '+n+' WRONG':'all passed ('+n+' checks)');
