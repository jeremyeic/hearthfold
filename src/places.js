// ===== PLACES, WORKS, ORDERS, WEATHER: the valley as data. Ids are for life once released: add at the end, never reuse one. =====
// Goods: w timber, l clay, h heather, s stone, o oats, r roots, m meals, g geese, t goats, c cows; p plums, y honey (1); q peat, n ponies (8)
const PLACES = (() => {
// gather: goods that pile up every moon until somebody comes (a number, or one per player count 1..6); take: the same every time; do: what happens there, in order.
// tag: what cards call it. np: from how many players. ch: the chapter in which it opens (none: open from the start). x: needs this option.
const L = [
  {id:'a', name:'The Common',      tag:'common',  do:[['plough',1]]},
  {id:'b', name:'The Seed Loft',   tag:'loft',    take:{o:1}},
  {id:'c', name:'Raising Day',     tag:'raise',   do:[['build']]},
  {id:'d', name:'The Bell',        tag:'bell',    do:[['first'],['pick',[{w:1},{l:1},{h:1}]]]},
  {id:'e', name:'The Lane',        tag:'lane',    do:[['folk',0,1]]},
  {id:'f', name:'Odd Jobs',        tag:'jobs',    take:{m:2}, do:[['fit','opt']]},
  {id:'g', name:'The Wood',        tag:'wood',    gather:{w:[2,2,3,3,3,3]}},
  {id:'h', name:'The Clay Bank',   tag:'clay',    gather:{l:[1,1,1,1,1,1]}},
  {id:'i', name:'Heather Moor',    tag:'moor',    gather:{h:[1,1,1,2,2,2]}},
  {id:'j', name:'The Tarn',        tag:'tarn',    gather:{m:[1,1,1,1,1,1]}},
  {id:'k', name:'The Smithy',      tag:'smithy',  do:[['workfit']]},
  {id:'l', name:'The Coppice',     tag:'wood',    np:3, gather:{w:[0,0,2,2,2,2]}},
  {id:'m', name:'The Clay Holes',  tag:'clay',    np:3, gather:{l:[0,0,1,2,2,2]}},
  {id:'n', name:'The Carter',      tag:'carter',  np:3, do:[['pick',[{h:1,m:1},{s:1,m:1}]]]},
  {id:'o', name:'The Green',       tag:'lane',    np:3, do:[['folk',1,2]]},
  {id:'p', name:'Fireside Tales',  tag:'tales',   np:4, gather:{m:[0,0,0,1,1,1]}},
  {id:'q', name:'The Old Wall',    tag:'quarry',  np:4, take:{s:1,w:1}},
  {id:'r', name:'The Far Common',  tag:'common',  np:3, do:[['pick',[{o:1},'plough']]]},
  {id:'s', name:'The Handcart',    tag:'carter',  np:5, do:[['pick',[{w:1,l:1,h:1},{l:1,s:1},{h:1,s:1}]]]},
  {id:'t', name:'Drovers’ Rest',   tag:'drove',   np:5, do:[['pick',[{g:1,m:1},{t:1},{c:1,m:-2}]]]},
  {id:'u', name:'The Long Wood',   tag:'wood',    np:6, gather:{w:[0,0,0,0,0,2]}},
  {id:'v', name:'The Barn Dance',  tag:'cradle',  np:4, from:5, do:[['grow']]},
  {id:'w', name:'The Tinker',      tag:'smithy',  np:6, do:[['pick',['fit','byre',{l:1,h:1}]]]},
  // one opens each moon
  {id:'A', name:'The Wallers',     tag:'walls',   ch:0, do:[['walls',0]]},
  {id:'B', name:'Sowing Day',      tag:'sow',     ch:0, do:[['sow',99]]},
  {id:'C', name:'Goose Green',     tag:'geese',   ch:0, gather:{g:[1,2,2,2,2,3]}},
  {id:'D', name:'The Cradle',      tag:'cradle',  ch:1, do:[['grow'],['get',{m:2}]]},
  {id:'E', name:'The Stone Pit',   tag:'quarry',  ch:1, gather:{s:[1,1,1,1,1,1]}},
  {id:'F', name:'Mending Day',     tag:'mend',    ch:1, do:[['renew'],['folk',0,1,'opt']]},
  {id:'G', name:'The Goat Fell',   tag:'goats',   ch:2, gather:{t:[1,1,1,1,2,2]}},
  {id:'H', name:'The Root Cellar', tag:'cellar',  ch:2, take:{r:1}},
  {id:'I', name:'The Cattle Drove',tag:'cows',    ch:3, gather:{c:[1,1,1,1,2,2]}},
  {id:'J', name:'Full House',      tag:'cradle',  ch:3, do:[['grow','full'],['fit','opt']]},
  {id:'K', name:'Spring Tilth',    tag:'sow',     ch:4, do:[['sow',99,'opt'],['walls',0,'opt']]},
  {id:'L', name:'The Great Day',   tag:'mend',    ch:4, do:[['renew'],['workfit','opt']]},
  // the options' own
  {id:'1', name:'The Nursery',     tag:'nursery', x:1,  do:[['orchard']]},
  {id:'3', name:'The Market',      tag:'market',  x:4,  do:[['market',3]]},
  {id:'4', name:'The Moss',        tag:'moss',    x:8,  gather:{q:2}, do:[['drain','opt']]},
  {id:'5', name:'The Pony Fair',   tag:'ponies',  x:8,  from:4, gather:{n:1}},
  {id:'6', name:'The Clearing',    tag:'clearing',x:16, do:[['clear',2]]},
  // the Small Fold's own valley (sf): all open from the start, nothing else
  {id:'M', name:'The Thicket',     tag:'wood',    sf:1, gather:{w:2}},
  {id:'N', name:'The Scree',       tag:'quarry',  sf:1, gather:{s:1}},
  {id:'O', name:'The Heath',       tag:'moor',    sf:1, gather:{h:1}},
  {id:'P', name:'The Wall Gang',   tag:'walls',   sf:1, do:[['walls',0]]},
  {id:'Q', name:'Hurdle Makers',   tag:'walls',   sf:1, take:{w:1}, do:[['walls',0,'opt']]},
  {id:'R', name:'Byre Raising',    tag:'raise',   sf:1, do:[['byres']]},
  {id:'S', name:'Clearing Day',    tag:'clearing',sf:1, do:[['clear',2]]},
  {id:'T', name:'Goose Walk',      tag:'geese',   sf:1, gather:{g:1}},
  {id:'U', name:'The Goat Track',  tag:'goats',   sf:1, gather:{t:1}},
  {id:'V', name:'Drovers’ Halt',   tag:'cows',    sf:1, gather:{c:1}},
  {id:'W', name:'The Pony Lines',  tag:'ponies',  sf:1, gather:{n:1}},
  {id:'X', name:'Barn Raising',    tag:'smithy',  sf:1, do:[['work']]},
  {id:'Y', name:'The Church Bell', tag:'bell',    sf:1, take:{h:1}, do:[['first']]},
  {id:'Z', name:'The Tinker’s Cart',tag:'carter', sf:1, do:[['pick',[{w:1,s:1},{s:2,h:-1},{w:3,h:-1}]]]},
  {id:'x', name:'The Swap Meet',   tag:'market',  sf:1, do:[['pick',[{g:1},{g:-2,t:2},{t:-2,c:2},{c:-1,n:1,w:1}]]]},
];
const by = Object.fromEntries(L.map(p => [p.id,p])); return {L,by};
})();

// Works: one of each, for whoever builds it first. fire: what a beast or a root cooks to, at any time. bake: [oats a hearth-night, meals each].
// up: with a fire pit handed in, its 2 clay count towards the price, and this is what is left to pay. pow: as on cards.
const WORKS = [
  {id:'0', name:'Fire Pit',        cost:{l:2,w:1},      pts:0, fire:{r:3,g:2,t:3,c:4,n:3,p:2}, bake:[1,3], pit:1},
  {id:'1', name:'Roasting Pit',    cost:{l:2,w:2},      pts:1, fire:{r:2,g:3,t:3,c:5,n:4,p:2}, pit:1},
  {id:'2', name:'Iron Range',      cost:{l:3,s:2},      pts:2, fire:{r:3,g:3,t:3,c:5,n:4,p:3}, bake:[2,3], up:{l:1,s:2}},
  {id:'3', name:'Great Range',     cost:{l:4,s:3},      pts:4, fire:{r:3,g:3,t:4,c:6,n:5,p:3}, bake:[3,3], up:{l:2,s:3}},
  {id:'4', name:'Cob Oven',        cost:{l:4},          pts:2, bake:[3,3]},
  {id:'5', name:'Bread Oven',      cost:{w:1,l:2,s:2},  pts:3, bake:[5,3]},
  {id:'6', name:'Spring House',    cost:{l:1,h:1,s:2},  pts:3, pow:[{on:'night',do:[['get',{m:2}]]}]},
  {id:'7', name:'Joiner’s Bench',  cost:{w:3},          pts:1, pow:[{on:'swap',when:'night',give:{w:2},get:{m:3},max:1},{on:'end',n:'timber',have:[[4,1],[7,2],[10,4]]}]},
  {id:'8', name:'Potter’s Kiln',   cost:{l:3},          pts:1, pow:[{on:'swap',when:'night',give:{l:1},get:{m:3},max:1},{on:'end',n:'clay',have:[[4,1],[6,2],[9,4]]}]},
  {id:'9', name:'Weaver’s Loom',   cost:{w:2,h:1},      pts:1, pow:[{on:'night',if:['goats',1],do:[['get',{m:1}]]},{on:'night',if:['goats',4],do:[['get',{m:1}]]},{on:'end',n:'heather',have:[[2,1],[3,2],[5,4]]}]},
  {id:'a', name:'Smokehouse',      cost:{w:2,l:1},      pts:1, pow:[{on:'use',at:'tarn',do:[['get',{m:2}]]},{on:'swap',when:'night',give:{g:1},get:{m:4},max:1}]},
  {id:'b', name:'Mill on the Beck',cost:{w:2,s:2},      pts:3, pow:[{on:'swap',when:'night',give:{o:1},get:{m:3},max:2}]},
];
// The Small Fold's barns (sf: 1 the usual eight, 2 also in the bag with More Barns). Built like works, at Barn Raising.
WORKS.push(
  {id:'c', name:'Goose House',     sf:1, cost:{w:3},      pts:1, pow:[{on:'end',n:'geese',per:3,pts:1}]},
  {id:'d', name:'Goat Loft',       sf:1, cost:{w:2,s:1},  pts:1, pow:[{on:'moon',if:['goats',2],do:[['get',{h:1}]]}]},
  {id:'e', name:'Long Byre',       sf:1, cost:{w:3,s:2},  pts:2, pow:[{on:'always',is:{byre:1}}]},
  {id:'f', name:'The Kennels',     sf:1, cost:{w:2},      pts:1, pow:[{on:'always',is:{dog:2}}]},
  {id:'g', name:'Waller’s Hut',    sf:1, cost:{w:1,s:1},  pts:1, pow:[{on:'always',is:{less:{wall:{w:1}}}}]},
  {id:'h', name:'Hay Barn',        sf:1, cost:{w:3,h:2},  pts:3, pow:[{on:'end',n:'kinds',have:[[3,1],[4,3]]}]},
  {id:'i', name:'Show Ring',       sf:1, cost:{s:3,h:1},  pts:2, pow:[{on:'end',n:'beasts',have:[[12,1],[16,3],[20,5]]}]},
  {id:'j', name:'Drovers’ Inn',    sf:1, cost:{w:2,s:2},  pts:2, pow:[{on:'use',at:'cows',do:[['get',{g:1}]]}]},
  {id:'k', name:'Pony Stable',     sf:2, cost:{w:3,s:1},  pts:1, pow:[{on:'end',n:'ponies',per:2,pts:1}]},
  {id:'l', name:'Milking Parlour', sf:2, cost:{w:1,s:3},  pts:2, pow:[{on:'moon',if:['cows',2],do:[['get',{w:1}]]}]},
  {id:'m', name:'Pigeon Tower',    sf:2, cost:{s:1,h:2},  pts:4},
  {id:'n', name:'Woodshed',        sf:2, cost:{w:1,h:1},  pts:0, pow:[{on:'moon',do:[['get',{w:1}]]}]},
  {id:'o', name:'Kidding Pen',     sf:2, cost:{w:2,h:1},  pts:1, pow:[{on:'did',at:'walls',once:1,do:[['get',{t:1}]]}]},
  {id:'p', name:'Stone Store',     sf:2, cost:{w:2},      pts:0, pow:[{on:'moon',do:[['get',{s:1}]]}]},
  {id:'q', name:'Water Trough',    sf:2, cost:{w:1,s:2},  pts:2, pow:[{on:'always',is:{pen:1}}]},
  {id:'r', name:'Wayside Cross',   sf:2, cost:{s:4},      pts:6},
  {id:'s', name:'Lookout Tower',   sf:2, cost:{w:2,s:2},  pts:2, pow:[{on:'end',n:'pens',have:[[3,1],[4,3]]}]},
  {id:'t', name:'Feather Stall',   sf:2, cost:{w:2},      pts:1, pow:[{on:'swap',when:'moon',give:{g:1},get:{w:1,h:1},max:1}]},
);
const W = Object.fromEntries(WORKS.map(z => [z.id,z]));

// The Market Road: orders, each filled once. give: what they want; get and pts: what they pay.
const ORDERS = [
  ['a',{w:3},1,{m:2}],['b',{l:3},1,{m:2}],['c',{h:2},1,{m:2}],['d',{s:2},2,{}],['e',{o:3},2,{m:1}],['f',{r:2},2,{m:1}],['g',{g:2},1,{m:3}],['h',{t:2},2,{m:2}],
  ['i',{c:1},2,{m:2}],['j',{o:2,r:1},3,{}],['k',{w:2,s:1},2,{m:1}],['l',{l:2,h:1},2,{m:1}],['m',{g:1,o:1},1,{m:3}],['n',{t:1,h:1},2,{m:1}],['o',{c:1,r:1},4,{}],['p',{s:3},3,{m:1}],
  ['q',{m:5},2,{s:1}],['r',{w:2,l:2},2,{m:2}],['s',{o:4},3,{m:2}],['t',{t:1,g:1},2,{m:2}],['u',{c:2},5,{}],['v',{r:3},4,{}],['w',{h:3},2,{m:2}],['x',{m:3},1,{w:1,l:1}],
].map(([id,give,pts,get]) => ({id,give,pts,get}));
const GOODSOLD = 'wlhsor';                                  // what the pedlar deals in; a price is 1 to 3 meals

// The Weathervane: one a moon, the next one always known.
// more: extra goods at places with this tag, for whoever comes first this moon. sown: fields sown this moon hold more. need: meals to pay for going there.
// Each comes once in twelve moons, in any order. alt: another name for the parts of the year (E.chapter) in which the first would sound odd. What it does stays the same.
const WEATHER = [
  {id:'a', name:'Fair', is:'fair',          say:'Nothing out of the ordinary.'},
  {id:'b', name:'Steady rain', is:'wet',   sown:1},
  {id:'c', name:'Gale', is:'wind',          more:{wood:{w:1}}},
  {id:'d', name:'Drizzle', is:'wet',       more:{clay:{l:1}}},
  {id:'e', name:'Mist', is:'wet',          more:{tarn:{m:2}}},
  {id:'f', name:'Warm wind', alt:['Thawing wind',[4]], is:'wind',     more:{moor:{h:1}}},
  {id:'g', name:'Hard frost', alt:['Cold snap',[2]], is:'cold',    need:{common:1}},
  {id:'h', name:'Snow', alt:['Hail',[1,2]], is:'cold',          need:{wood:1}},
  {id:'i', name:'Clear night', is:'fair',   more:{bell:{m:2}}},
  {id:'j', name:'Thunder', is:'wet',       need:{moor:1,tarn:1}},
  {id:'k', name:'Long daylight', alt:['Clear days',[0,3,4]], is:'fair', more:{jobs:{m:1},lane:{m:1}}},
  {id:'l', name:'Heatwave', alt:['Bright sun',[0,4]], is:'fair',      more:{loft:{o:1}}},
];
const wxName = (id,chapter) => { const z=WEATHER.find(y => y.id===id); return !z?'':z.alt&&z.alt[1].includes(chapter)?z.alt[0]:z.name; };
