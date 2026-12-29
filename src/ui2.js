// ===== UI 2: icons, what happened in words, and the simple view (the same game drawn flat) =====
// Icons are our own small drawings on a 24 x 24 field, filled with the colour of what they stand for.
const GOOD = {
  w:['timber','#9a6a3c','<path d="M3 9.500 15 4l6 3-12 5.600z"/><path d="M3 9.500v5L9 18v-5.400zM9 18l12-5.500V7L9 12.600z" opacity=".78"/>'],
  l:['clay','#b5603f','<path d="M4 17c-1-5 3-10 8-10s9 5 8 10c-3 2-13 2-16 0z"/><path d="M8 11c2-2 5-2 7-1" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.500"/>'],
  h:['heather','#9b6bb0','<path d="M12 21V9M12 15l-5-5M12 14l5-6" stroke="#6d7d3c" stroke-width="1.800" fill="none"/><circle cx="12" cy="6" r="3"/><circle cx="6.500" cy="9" r="2.500"/><circle cx="17.500" cy="7.500" r="2.500"/>'],
  s:['stone','#8b8f94','<path d="M4 18l1.500-8L11 6l7 3 2 9z"/><path d="M11 6l1 6-6.500-2M12 12l8 6" stroke="#fff" stroke-opacity=".35" fill="none"/>'],
  o:['oats','#d9a93a','<path d="M12 21V8" stroke="#a37a1f" stroke-width="1.600"/><ellipse cx="12" cy="5.500" rx="2" ry="3.200"/><ellipse cx="8.300" cy="9.500" rx="1.800" ry="3" transform="rotate(-28 8.300 9.500)"/><ellipse cx="15.700" cy="9.500" rx="1.800" ry="3" transform="rotate(28 15.700 9.500)"/><ellipse cx="8.600" cy="14" rx="1.700" ry="2.800" transform="rotate(-28 8.600 14)"/><ellipse cx="15.400" cy="14" rx="1.700" ry="2.800" transform="rotate(28 15.400 14)"/>'],
  r:['roots','#c2557a','<path d="M12 21c-5-3-7-6-6-9.500C7 8.500 17 8.500 18 11.500c1 3.500-1 6.500-6 9.500z"/><path d="M12 9c-1-3-3-4.500-5-5M12 9c0-3 .5-4.500 1-6M12 9c1-2.500 3-4 5-4" stroke="#6b8f3a" stroke-width="1.800" fill="none"/>'],
  m:['meal','#d4793b','<path d="M4 12h16c0 5-3.500 8-8 8s-8-3-8-8z"/><path d="M9 9c-1.500-2 1-3 0-5M14 9c-1.500-2 1-3 0-5" stroke="#b9a58a" stroke-width="1.600" fill="none"/>'],
  g:['goose','#e9e4d6','<path d="M7 5c3-1 4 1 4 4 3-1 8 0 10 4-2 5-12 7-15 2-1-3 2-5 2-8l-4 .5z" stroke="#7b7566" stroke-width=".8"/>','geese'],
  t:['goat','#b9a184','<path d="M5 10c4-1 9-1 12 0l2-4 2 3-2 3v7h-2v-5H9v5H7v-6z"/><path d="M19 6c0-2-1-3-3-3" stroke="#6e5a40" stroke-width="1.500" fill="none"/>'],
  c:['cow','#8c4f2c','<path d="M3 10c5-2 11-2 14 0l1-3 4 1-1 4-2 1v6h-2.500v-4H8v4H5.500v-5z"/><path d="M17 7l-2-2M22 8l1-3" stroke="#e8d9b8" stroke-width="1.500"/>'],
  n:['pony','#6b5648','<path d="M3 11c4-2 9-2 12-1l3-6 4 3-2 2-2 4v7h-2.200v-5H8v5H5.800v-6z"/>','ponies'],
  p:['plum','#6d4a94','<circle cx="12" cy="14" r="6.500"/><path d="M12 8c0-2 1-4 3-5" stroke="#6b8f3a" stroke-width="1.800" fill="none"/>'],
  y:['honey','#e0a21b','<path d="M7 8h10l1.500 4-1.500 8H7L5.500 12z"/><path d="M8 5h8v3H8z" opacity=".7"/>','honey'],
  q:['peat','#5a4334','<path d="M4 9h13v5H4zM7 14.500h13v5H7z"/>','peat'] };
const PLURAL = {w:'timber',l:'clay',h:'heather',s:'stone',o:'oats',r:'roots',m:'meals',t:'goats',c:'cows',p:'plums'};
const gd = (k,x='') => `<svg class="gi ${x}" viewBox="0 0 24 24" fill="${GOOD[k][1]}" role="img" aria-label="${GOOD[k][0]}">${GOOD[k][2]}</svg>`;
const word = (k,n) => n===1?GOOD[k][0]:PLURAL[k]||GOOD[k][3], many = g => { const L=Object.keys(g).filter(k => g[k]).map(k => `${g[k]} ${word(k,g[k])}`); return L.length<2?L.join(''):L.slice(0,-1).join(', ')+' and '+L[L.length-1]; };
const pile = g => Object.keys(g).filter(k => g[k]>0).map(k => `<span class="pc">${gd(k)}<b>${g[k]}</b></span>`).join('');
const LINE = {bulb:'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3Z',back:'M9 6 4 11l5 5M4 11h10a6 6 0 0 1 0 12h-3',x:'M6 6l12 12M18 6 6 18',menu:'M4 7h16M4 12h16M4 17h16',person:'M12 4a4 4 0 1 0 .01 0M5 21c0-5 3-7 7-7s7 2 7 7',star:'M12 3l2.700 6 6.300.6-4.800 4.300 1.500 6.300L12 16.900 6.300 20.200l1.500-6.300L3 9.600 9.300 9z',info:'M12 11v6M12 7.500v.1M12 3a9 9 0 1 0 .01 0',home:'M4 12 12 5l8 7M6 11v8h12v-8',map:'M4 7l5-2 6 2 5-2v12l-5 2-6-2-5 2zM9 5v12M15 7v12',cards:'M5 7h9v13H5zM9 4h10v13'};
const ic = (k,x='') => `<svg class="li ${x}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${LINE[k]}"/></svg>`;

// ---------- what happened, in one line ----------
const placeN = id => PLACES.by[id]?PLACES.by[id].name:'the valley', thing = c => c[0]==='*'?W[c.slice(1)].name:(C[c]||W[c]||{}).name||'a card', MATN = ['wattle','cob','stone'];
const FROM = {reap:'from the fields',cook:'from the fire',join:'from a neighbour',bog:'from the bog',wild:'from the clearing',order:'for an order',market:'at the market',craft:'at the bench'};
function said(f,st=V){
  const w=f.w?nm(f.w):'', v=x => w+' '+vb(f.w,x); switch(f.k){
    case 'moon': return `Moon ${f.m}.${f.open.length?` ${f.open.map(placeN).join(' and ')} ${f.open.length>1?'open':'opens'}.`:''}${f.wx?' '+WEATHER.find(z => z.id===f.wx).name+'.':''}`;
    case 'go': return `${v('go')} to ${placeN(f.to).replace(/^The /,'the ')}`; case 'get': return `${v('get')} ${many(f.g)}${FROM[f.from]?' '+FROM[f.from]:C[f.from]?', thanks to '+thing(f.from):''}`; case 'plough': return `${v('break')} new ground`;
    case 'sow': return `${v('sow')} ${many({o:f.o.length,r:f.r.length})}`; case 'wall': return `${v('build')} ${sN(E.bits(f.h)+E.bits(f.v),'piece')} of wall`; case 'room': return `${v('add')} ${sN(f.p.length,'room')}`; case 'byre': return `${v('build')} ${f.p.length>1?f.p.length+' byres':'a byre'}`;
    case 'renew': return `${whose(f.w)} cottage is ${MATN[f.mat]} now`; case 'grow': return f.help?`Somebody comes to help at ${whose(f.w).replace(/^Your$/,'your')} croft`:`A child is born at ${whose(f.w).replace(/^Your$/,'your')} cottage`; case 'card': return `${v('play')} ${thing(f.c)}`; case 'work': return `${v('build')} the ${thing(f.c).replace(/^The /,'')}`;
    case 'draw': return `${v('draw')} a card`; case 'later': return `${v('expect')} ${many(f.g)} on each of the next ${f.n} moons`; case 'first': return `${v('ring')} the Bell, and ${w==='You'?'go':'goes'} first next moon`; case 'rest': return `${v('stay')} by the fire`; case 'home': return 'Everybody goes home';
    case 'night': return 'Hearth-night'; case 'feed': return f.short?`${v('owe')} the neighbours ${sN(f.short,'meal')}`:`Everybody at ${whose(f.w).replace(/^Your$/,'your')} table has eaten${f.back?`, and ${sN(f.back,'debt')} ${f.back>1?'are':'is'} paid back`:''}`;
    case 'young': return `Young ones for ${w==='You'?'you':w}: ${many(f.g)}`; case 'lost': return Object.keys(f.g).length?f.cooked?`${v('cook')} ${many(f.g)}`:`${many(f.g)} ${f.young?'had no room':'wandered off'}`:''; case 'burn': return f.cold?`${whose(f.w)} cottage stays cold`:`${v('keep')} the cottage warm`;
    case 'owe': return `${v('take')} on ${sN(f.n,'debt')}`; case 'repay': return `${sN(f.n,'debt')} of ${whose(f.w).replace(/^Your$/,'yours')} ${f.n>1?'are':'is'} let go`; case 'tree': return `${v('plant')} a plum tree`; case 'hive': return `${v('set')} up a hive`; case 'drain': return `${v('cut')} peat from the bog`; case 'clear': return `${v('clear')} ${f.t==='b'?'a boulder':'a tree'}`; case 'order': return `${v('fill')} an order`; case 'over': return 'The year is over'; case 'undo': return `${v('take')} a step back`; } return '';
}

// ---------- the simple view ----------
const in3d = () => !!(WD&&!prefs.simple&&ui.w3&&ui.w3on);       // until the valley is built, the simple view stands in
const B1 = (m,i) => m>>>i&1;
// One croft as a drawing: 4 x 4 plots of 100, crag above, beck below. tap: which plots and edges answer a finger.
function croftSVG(st,w,{plots=[],edges=[],plan=[]}={}){
  const q=st.P[w], stand=E.house(st,w)||[], L=E.pensOf(q), o=[], at=p => [(p&3)*100+10,(p>>2)*100+34], ghost=k => plan.filter(z => z.kind===k).map(z => z.p);
  for(let p=0;p<16;p++){ const [x,y]=at(p), f=q.fields.find(z => z.p===p), room=q.rooms.includes(p), pen=L.findIndex(z => z.includes(p)), g=(k) => ghost(k).includes(p);
    o.push(`<rect x="${x+2}" y="${y+2}" width="96" height="96" rx="12" fill="${room?['#c9a36a','#c98b62','#a9acae'][q.mat]:f||g('field')?'#7a5233':pen>=0?'#9dbb5c':'#86a552'}" ${g('field')||g('room')||g('byre')?'stroke="#f2a541" stroke-width="5"':''}/>`);
    if(room||g('room')) o.push(`<path d="M${x+14} ${y+52}l36-30 36 30v32H${x+14}z" fill="#5b3b26" opacity=".55"/>`); if(f) for(let i=0;i<4;i++) o.push(`<path d="M${x+14} ${y+24+i*18}h72" stroke="#5e3d25" stroke-width="4" stroke-linecap="round"/>`);
    if(f&&f.n) for(let i=0;i<f.n;i++) o.push(`<g transform="translate(${x+12+(i%3)*26} ${y+16+(i/3|0)*36}) scale(1.200)" fill="${GOOD[f.k][1]}">${GOOD[f.k][2]}</g>`); if(q.byres.includes(p)||g('byre')) o.push(`<path d="M${x+58} ${y+40}l18-14 18 14v18H${x+58}z" fill="#7a4a2b"/>`);
    if((q.bog||[]).includes(p)) o.push(`<ellipse cx="${x+50}" cy="${y+54}" rx="38" ry="24" fill="#4b4034"/>`); const z=(q.wild||[]).find(z => z.p===p); if(z) o.push(z.k==='b'?`<path d="M${x+22} ${y+76}l10-34 26-10 22 20 4 24z" fill="#8b8f94"/>`:z.k==='t'?`<circle cx="${x+50}" cy="${y+44}" r="28" fill="#4f7340"/><path d="M${x+46} ${y+66}h8v22h-8z" fill="#6b4a2f"/>`:`<circle cx="${x+50}" cy="${y+52}" r="16" fill="#5fa3a8"/>`);
    const t=(q.trees||[]).find(z => z.p===p); if(t) o.push(`<circle cx="${x+50}" cy="${y+42}" r="26" fill="#6b8f3a"/><circle cx="${x+40}" cy="${y+38}" r="6" fill="#6d4a94"/><circle cx="${x+60}" cy="${y+48}" r="6" fill="#6d4a94"/>${t.hive?`<rect x="${x+66}" y="${y+66}" width="22" height="22" rx="5" fill="#e0a21b"/>`:''}`); }
  for(const z of stand){ const p=z.pen!=null?L[z.pen][0]:z.byre!=null?z.byre:q.rooms[0], [x,y]=at(p); o.push(`<g transform="translate(${x+8} ${y+(z.dog?60:8)}) scale(1.500)" fill="${GOOD[z.k][1]}">${GOOD[z.k][2]}</g><text x="${x+48}" y="${y+(z.dog?86:36)}" class="cn">${z.n}</text>`); }
  const edge=(k,i) => k==='h'?[(i&3)*100+10,(i>>2)*100+34,1]:[(i%5)*100+10,Math.floor(i/5)*100+34,0], pg=ghost('wall'), draw=(k,i,c) => { const [x,y,h]=edge(k,i); return `<path d="M${x} ${y}${h?'h100':'v100'}" stroke="${c}" stroke-width="11" stroke-linecap="round"/>`; };
  for(let i=0;i<20;i++) for(const k of ['h','v']){ if(B1(q[k],i)) o.push(draw(k,i,'#6f6a62')); else if(pg.includes(k+i)) o.push(draw(k,i,'#f2a541')); }
  o.push(...plots.map(p => { const [x,y]=at(p); return `<rect x="${x+4}" y="${y+4}" width="92" height="92" rx="12" class="hit" data-act="plot" data-p="${p}" role="button" tabindex="0" aria-label="Plot ${p+1}"/>`; }),...edges.map(e => { const [x,y,h]=edge(e[0],+e.slice(1)); return `<g class="hit" data-act="edge" data-e="${e}" role="button" tabindex="0" aria-label="${h?'Wall above plot '+(+e.slice(1)+1):'Wall beside column '+(+e.slice(1)%5+1)}"><rect x="${h?x+22:x-17}" y="${h?y-17:y+22}" width="${h?56:34}" height="${h?34:56}" fill="#0000"/><path d="M${h?x+32:x} ${h?y:y+32}${h?'h36':'v36'}" class="ed"/></g>`; }));
  return `<svg class="croft" viewBox="0 0 420 468" role="img" aria-label="${whose(w)} croft"><path d="M10 34V12q50-14 100 0t100 0 100 0 100 0v22z" fill="#8b8f94"/><path d="M10 434h400v22q-50 14-100 0t-100 0-100 0-100 0z" fill="#5fa3a8"/>${o.join('')}</svg>`;
}
// The valley as a list of places: what waits there, who is there, and which can be visited now
// two or three words on what a place is for, where it doesn't just hand out goods
const SHORT={plough:'New field',build:'Rooms, byres',room:'Rooms',byre:'A byre',byres:'Byres',first:'Go first',fit:'A fitting',folk:'Ask for help',workfit:'Works, fittings',work:'A work',walls:'Walls',sow:'Sow',grow:'A child',renew:'Better cottage',orchard:'Trees, hives',market:'Trade',drain:'Cut peat',clear:'Clear ground',pick:'Your pick',bake:'Bake'};
const shortOf=p => (p.do||[]).map(d => SHORT[d[0]]).filter(Boolean).map((t,i) => i?t[0].toLowerCase()+t.slice(1):t).join(', ');
function valleyHTML(st,can){ return `<div class="vale">${st.open.map(id => { const p=PLACES.by[id], A=st.at[id]; return `<button class="pl ${can.has(id)?'can':''} ${ui.pre==='p'+id?'sel':''}" data-act="place" data-id="${id}"><b>${esc(p.name)}</b><span>${pile({...(p.take||{}),...A.g})}<small>${shortOf(p)}</small></span><span class="who">${A.who.map(w => `<i style="--h:${HUE[w]}" aria-label="${nm(w)} is here"></i>`).join('')}</span></button>`; }).join('')}</div>`; }
