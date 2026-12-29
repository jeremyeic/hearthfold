// ===== LESSONS: real games with the words of a neighbour beside them. Each finds its own starting point from the rules (seed, start), so a changed price can't break it; tests/lessons_test.js plays them all.
// steps: {say, at: what glows, want: the code(s) that go on, any: or any code with this letter}. No want, no any: a Next button. say, at and want may be functions of the state.
const LESSONS = (() => {
const A=S => S.P.A, open=(...ids) => S => ids.every(id => S.open.includes(id)), plotsOf=k => S => [...new Set(E.legal(S).filter(c => c[0]===k).map(c => parseInt(c[1],16)))].map(p => 'plot:'+p), num=(n,w,m) => n+' '+(n===1?w:m||w+'s');
// what the neighbours do while the lesson goes on: gather goods at quiet places, and nothing that gets in the way
const QUIET=['j','i','h','q','p','f','b','E','g','l','m','T','U','N','O'];
function other(L,S){ const M=E.legal(S), a=S.ask; if(a.k==='turn'){ for(const id of QUIET) if(!(L.keep||'').includes(id)&&M.includes('p'+id)) return 'p'+id; return M.find(c => c[0]==='p'&&!(L.keep||'').includes(c[1]))||M[0]; } if(a.k==='feed') return E.meals(S,a.w)[0]||M[0]; return M.includes('n')?'n':M[0]; }
// the start: play until ready(S) with the player taking what `take` says, first thing first
function lead(L,S){ const out=[]; for(let i=0;i<220&&!(S.cur==='A'&&S.ask.k==='turn'&&L.ready(S));i++){ if(S.over) return null; let c; if(S.cur!=='A') c=other(L,S); else if(S.ask.k==='turn'){ const M=E.legal(S); c=(typeof L.take==='function'?L.take(S):L.take||'').split('').map(id => 'p'+id).find(z => M.includes(z))||M.find(z => z[0]==='p'&&!(L.keep||'').includes(z[1])&&!(PLACES.by[z[1]].do||[]).length)||M.find(z => z[0]==='p'&&!'acdekvwP'.includes(z[1]))||M[0]; } else c=S.ask.k==='feed'?E.meals(S,'A')[0]||E.legal(S)[0]:E.legal(S).includes('n')?'n':E.legal(S)[0]; out.push(c); S=E.apply(S,c); } return S.cur==='A'&&S.ask.k==='turn'&&L.ready(S)?out:null; }
// two bare plots side by side along the crag, where a pen is cheapest
const pair=S => { const q=A(S), bare=p => !q.rooms.includes(p)&&!q.fields.some(f => f.p===p)&&!(q.wild||[]).some(z => z.p===p)&&!(q.bog||[]).includes(p); return [2,1,0].find(p => bare(p)&&bare(p+1)); }, pairAt=S => { const p=pair(S); return ['plot:'+p,'plot:'+(p+1)]; };
// The first game code, from a fixed list, whose valley suits the lesson: always the same one
function find(L){ for(let i=0;i<400;i++){ const gid='le'+L.no+i.toString(36).padStart(2,'0'), S=E.newGame({gid,n:L.n,x:L.x}); if(L.seed&&!L.seed(S)) continue; const start=L.ready?lead(L,S):[]; if(start) return {gid,start}; } return null; }
const places=S => E.legal(S).filter(c => c[0]==='p').map(c => 'place:'+c[1]);
const go=(id,say,x={}) => ({say,at:'place:'+id,want:'p'+id,...x});

const L=[
{id:'first', no:1, title:'The first moon', line:'Send people out, bring goods home', n:2, x:64, keep:'gfa', seed:S => S.first==='A', steps:[
  {say:'This is your valley. Every moon you and your neighbour send out your people, one at a time. You have two, and so does Maud.', at:'players'},
  go('g','Touch the Wood to see what waits there. A touch only looks. The button sends somebody.'),
  go('f','The timber is yours, and the Wood is taken for this moon. Send your second person to Odd Jobs for two meals.'),
  {say:'A new moon. Everybody has come home, a new place has opened, and goods that nobody fetched have piled up.', at:'top'},
  {say:'“Croft” shows your own land: sixteen plots, two of them your cottage. A row of four with no unused plot is worth 2 points at the end.', at:'nav:croft'},
  {say:'“Ledger” shows what counts: fields, pens, crops and beasts. The line you do worst in counts twice more, so do some of everything.', at:'nav:ledger'},
  go('a','You need a field to grow anything. Go to the Common.'),
  {say:'Every plot that glows could be your first field. The bottom row lies by the beck, where oats grow best. Touch one, then press the button.', at:plotsOf('g'), any:'g'},
  {say:'That is the heart of it: send people out, bring goods home, and turn a bare hillside into a croft. If you change your mind, Undo takes back your last step.'}]},
{id:'fields', no:2, title:'Fields and the first hearth-night', line:'Sow, reap, and feed your people', n:2, x:64, keep:'baBf', seed:S => S.first==='A'&&[S.open.find(i => PLACES.by[i].ch===0),S.next[0]].includes('B'), steps:[
  go('b','Seed first. The Seed Loft always has oats.'),
  go('a','Now ground to put it in. Go to the Common.'),
  {say:'Take a plot in the bottom row, by the beck. Oats grow best there, and roots on the hill.', at:['plot:12','plot:13','plot:14','plot:15'], want:['gc','gd','ge','gf']},
  {say:'A field alone gives nothing. It has to be sown, and that is done on Sowing Day.', at:'place:B'},
  go('B','Send somebody to Sowing Day.'),
  {say:S => `Touch your field until it shows oats, then press the button. One oats sown becomes ${E.holds('o',A(S).fields[0].p)} harvests.`, at:S => 'plot:'+A(S).fields[0].p, any:'s'},
  go('f','After the third moon comes a hearth-night, and everybody wants to eat: two meals each. Fetch some from Odd Jobs.'),
  go('f','One moon left to fill the pantry. Odd Jobs once more.'),
  {say:'Somebody can still go out. Meals are always welcome, but anything will do.', at:places, free:true, until:S => S.ask.k==='feed'},
  {say:S => `Hearth-night. Your field gave its first oats by itself. Your two people eat ${E.mouths(A(S))} meals, and you have ${A(S).g.m} in store. Put more on the table with the plus signs if you need it, then sit down to eat.`, any:'e'},
  {say:'A meal you can’t put on the table becomes a debt, which costs points until you pay it back. So look at “night in” at the top now and then.', at:'top'}]},
{id:'beasts', no:3, title:'Walls and beasts', line:'Close off a pen and fill it', n:2, x:64, keep:'gAC', take:'gf', seed:S => S.first==='A'&&'ACB'.includes(S.next[0]), ready:S => A(S).g.w>=8&&open('A','C')(S)&&(S.at.C.g.g||0)>=2&&!S.at.A.who.length&&!S.at.C.who.length&&S.P.A.people-S.P.A.out===2, steps:[
  {say:S => `You have gathered ${A(S).g.w} timber. Beasts need a pen, and a pen needs walls: 1 timber or 1 stone for each piece.`, at:'good:w'},
  go('A','The Wallers will help you. Go there.'),
  {say:'Touch two plots side by side, and walls go up around them. The crag along the top is a wall already, so a pen up there is cheaper. Then press the button.', at:pairAt, any:'w'},
  {say:'A pen holds two beasts for every plot, all of one kind. A byre in it makes room for three more.', at:'nav:croft'},
  go('C','Geese are waiting on Goose Green. Bring them home.'),
  {say:'They have moved in. Whenever two of a kind are together at a hearth-night, they have a young one, if there is room for it.', at:'nav:croft'},
  {say:'Without a pen you can keep one beast: it sleeps by the hearth. All others need somewhere to be, or you have to let them go.'}]},
{id:'family', no:4, title:'A bigger family', line:'A new room, and a child to fill it', n:2, x:64, keep:'cgDi', take:'gifj', seed:S => S.first==='A', ready:S => E.has(A(S),E.roomCost(S,'A'))&&open('D')(S)&&!S.at.c.who.length&&!S.at.D.who.length&&E.rooms1(S,'A').length>0&&A(S).people-A(S).out===2, steps:[
  {say:'With more people you get more done every moon. But everybody needs a bed: one person a room.', at:'players'},
  go('c','You have what a room costs. Go to Raising Day.'),
  {say:'A room must touch the cottage. Touch a plot beside it, then press the button.', at:S => E.rooms1(S,'A').map(p => 'plot:'+p), any:'b', but:c => parseInt(c.slice(1,5),36)>0},
  go('D','There is a free bed now. Go to the Cradle.'),
  {say:'A child is born, and the neighbours bring two meals. It eats one meal at the next hearth-night, and from the next moon on it goes out like everybody else.', at:'players'},
  {say:'Every child born here is worth 4 points at the end. A family can grow to five, or more slowly if there is little to eat.'}]},
{id:'fire', no:5, title:'The fire', line:'Works, cooking and baking', n:2, x:64, keep:'khbC', take:S => (A(S).g.o?'':'b')+(A(S).g.w?'':'g')+'hgf', seed:S => S.first==='A'&&!'C'.includes(S.next[0]), ready:S => E.has(A(S),W['0'].cost)&&A(S).g.o>=1&&!S.at.k.who.length&&A(S).people-A(S).out>=1&&E.NIGHTS.includes(S.moon), steps:[
  {say:'Raw oats are one meal each. With a fire you get far more out of what you have.', at:'good:o'},
  go('k','Works are built at the Smithy. There is one of each, for whoever comes first.'),
  {say:`The Fire Pit costs ${DEEP.goods(W['0'].cost)}. Touch it, then press the button.`, at:'card:0', want:'m00'},
  {say:'With a fire you can cook beasts and roots at any time. It takes nobody’s turn. Goods you can cook get a glowing edge.', at:'stores'},
  {say:'Send out whoever is left.', at:places, free:true, until:S => S.ask.k==='feed', skip:S => S.ask.k==='feed'},
  {say:'Hearth-night. The Fire Pit bakes one oats into three meals. Use the plus sign beside “Bake oats”, and add what else you need. Then sit down to eat.', at:'step:0', any:'e'},
  {say:'Ovens bake more, ranges cook better, and a fire pit can be handed in when you build a range: its clay counts towards the price.'}]},
{id:'cards', no:6, title:'Folk and fittings', line:'Your cards, and where to play them', n:2, x:0, keep:'eg', seed:S => { const q=A(S); return S.first==='A'&&q.folk.some(c => (C[c].pow||[]).every(p => p.on==='now'&&p.do.every(d => d[0]==='get'&&!'gtcn'.split('').some(k => d[1][k]))||p.on==='end')&&!C[c].req&&(C[c].pow||[]).some(p => p.on==='now')); }, steps:[
  {say:'With folk and fittings, everybody holds cards from the start. Touch “Cards” to look at yours. They suggest a plan, but nobody has to play them all.', at:'nav:hand'},
  {say:'Folk come to help when you ask them at the Lane. Your first one is free, every later one costs a meal.', at:'place:e'},
  go('e','Go to the Lane and ask one of yours.'),
  {say:'Touch a card to choose it. The small “i” in its corner explains it in full. The button asks them to help.', at:S => E.legal(S).filter(c => c[0]==='h').map(c => 'card:'+c.slice(1,3)), any:'h'},
  {say:'What they do starts at once. Go ahead.', free:true, until:S => S.ask.k==='turn', skip:S => S.ask.k==='turn'},
  go('g','Whatever they do lasts until the end. Now fetch some timber from the Wood.'),
  {say:'Fittings are things for your croft. You play them at the Smithy, at Odd Jobs, or wherever a place says so, and you pay their price.', at:'place:k'},
  {say:'Some cards need something first, such as three fields. That is written on the card, and it only has to be true at the moment you play it.', at:'nav:hand'}]},
{id:'small', no:7, title:'The Small Fold', line:'Nothing but beasts, for two', n:2, x:256, keep:'PTM', take:'M', seed:S => S.first==='A', ready:S => A(S).g.w>=6&&!A(S).h&&!A(S).v&&pair(S)!=null&&!S.at.P.who.length&&!S.at.T.who.length&&A(S).people-A(S).out===2&&(S.at.T.g.g||0)>=2, steps:[
  {say:'The Small Fold is a game of its own: eight moons, two people each and a third from moon 4, nobody to feed, and only beasts count.', at:'top'},
  go('P','You have timber enough for a pen. Go to the Wall Gang.'),
  {say:'Touch the two glowing plots, and walls go up around them. Then press the button.', at:pairAt, any:'w'},
  go('T','Geese have gathered on Goose Walk. Bring them home.'),
  {say:'Two of a kind have a young one at the end of every moon, not only at hearth-nights. So a pair early on is worth a lot, and so is room to spare.', at:'nav:croft'},
  {say:'At the end comes the Show: for each kind you have more of than your neighbour, you get 3 points. Your weakest kind counts its stars three times more, so keep some of each.', at:'nav:ledger'}]},
];
for(const l of L) Object.defineProperty(l,'found',{get(){ if(l._f===undefined) l._f=find(l); return l._f; }});
return Object.assign(L,{other});
})();
