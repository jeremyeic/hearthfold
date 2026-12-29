// ===== PROTOCOL: compact moves and messages, shared by internet and nearby =====
const P = (() => {
const b36 = (n,w) => n.toString(36).padStart(w,'0'), UNDO_DEPTH = 40, SETS = 'atk';          // which rules and cards: a the full game, t the Small Fold, k a Long Lease croft with folk who came along. A copy that doesn't know the letter must wait
const MOVE = /^(u|[nyrz]|[pPcoBV][0-9A-Za-z]|[gtvql][0-9a-f]|k[0-9a-z]{2}|[xX][0-9a-z]{2}|m[0-9a-z][01]|[hf][0-9a-z]{2}[01]|d[0-9a-z]{4}|a[0-9a-z]{4}|[sb][0-9a-z]{8}|w[0-9a-z]{9}|e[0-9a-z]{12,24}|T[0-9a-z]{1,12})$/;      // T: the Small Fold's own
// FNV-1a over everything that matters for play (not names, playback or whose screen it is)
function canon(S){ const {fx,by,v,...rest}=S; return JSON.stringify(Object.keys(rest).sort().map(k => [k,rest[k]])); }
function fnv(s){ let h=0x811c9dc5; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193)>>>0; } return h>>>0; }
const check = S => (fnv(canon(S))%36).toString(36), shortHash = s => b36(fnv('hf:'+s)%1679616,4), stateHash = S => b36(fnv(canon(S))%1679616,4).toUpperCase();
function rand(n){ let g=''; const a=new Uint8Array(n); crypto.getRandomValues(a); for(const x of a) g+=(x%36).toString(36); return g; }
const newGid = () => rand(5), rand3 = () => rand(3), cleanName = s => String(s||'').replace(/[^A-Za-z0-9 ._-]/g,'').trim().slice(0,8);
const seatsN = n => E.SEATS.slice(0,Math.max(1,Math.min(6,n||2)));
// A game is replayed as a short stack of states, so 'u' (take back) can go to the one before. A take-back is never refused here:
// lists of moves are replayed by other devices and saved games. Whether it is offered is up to the page.
const fresh = G => [E.newGame({gid:G.gid,n:G.n||2,x:G.x||0,...(G.keep&&G.n===1?{keep:G.keep}:{})})];
function step(stack,code){
  if(!MOVE.test(code)) throw new Error('Unknown move code '+code);
  const top=stack[stack.length-1]; if(code==='u'){ if(stack.length<2) return stack; const back=Object.assign({},stack[stack.length-2],{v:top.v+1,fx:[{k:'undo',w:top.by}]}); return [...stack.slice(0,-2),back]; }
  return [...stack.slice(-UNDO_DEPTH),E.apply(top,code)];
}
// What a step from a to b brought to light that nobody could know before: a step that brought nothing may be taken back.
const news = (a,b) => a.moon!==b.moon?'moon':a.rng!==b.rng?'luck':(a.deckF||[]).length!==(b.deckF||[]).length||(a.deckT||[]).length!==(b.deckT||[]).length||a.market&&a.market.deck.length!==b.market.deck.length?'card':a.phase!==b.phase?'phase':'';
function replay(G,upto){ let st=fresh(G); const n=upto==null?G.moves.length:upto; for(let i=0;i<n;i++) st=step(st,G.moves[i]); return st; }
// ---- messages: one line each. Move numbers have two base-36 digits (1295 at most): the shared SYNC block reads them that way.
// the set letter and two base-36 digits say which rules and options
const setOf = x => x&E.X.SMALL ? 't' : 'a', X1 = x => b36(x&E.X.SMALL?(x&E.X.BARNS?1:0):x&255,2), bigX = (set,d) => set==='t' ? E.X.SMALL|(d&1?E.X.BARNS:0) : d&255;
const bots = G => Object.keys(G.bots||{}).sort().map(s => s+G.bots[s]).join('');
const along = G => G.n===1&&G.keep&&G.keep.length?b36(G.keep.length,1)+G.keep.join(''):'';      // the Long Lease: set k, and who came along from the last croft
const msgN = G => 'N'+G.gid+(along(G)?'k':setOf(G.x))+(G.n||2)+X1(G.x)+G.hostSeat+along(G)+cleanName(G.names[G.hostSeat]);          // the invite: set, seats, options
const msgC = G => bots(G) ? ['C'+G.gid+bots(G)] : [];                                                // computer players: seat and level
const msgH = (G,name,seat) => 'H'+G.gid+G.nonce+(seat||'-')+cleanName(name);                          // a guest asks the host for a seat, perhaps a certain one
const msgK = (G,seat,nonce,name) => 'K'+G.gid+(seat||'-')+nonce+cleanName(name);                     // the host gives it one (- when full)
const msgM = (G,i,chk) => 'M'+G.gid+b36(i,2)+G.moves[i]+chk;
const msgX = (G,seat) => 'X'+G.gid+seat, msgY = (G,seat) => 'Y'+G.gid+seat, msgA = (G,seat,id) => 'A'+G.gid+seat+(id||'-');
const msgR = G => 'R'+G.gid+b36(Math.min(G.moves.length,1295),2)+rand3();                           // "I have this many moves"
const readBots = (t,n) => { const o={}; if(t&&t!=='-') for(const [,s,l] of t.matchAll(/([A-F])([0-2])/g)) if(E.SEATS.indexOf(s)<n) o[s]=+l; return o; };
function head(rest){ const m=/^([a-z])([1-9])([0-9a-z]{2})([A-Z])/.exec(rest); if(!m) return null; const n=+m[2], d=parseInt(m[3],36), newer=!SETS.includes(m[1])||m[1]==='t'&&d>1||'ak'.includes(m[1])&&d>255||n>6; if(newer) return {set:m[1],n,x:d,hostSeat:m[4],newer};
  const x=bigX(m[1],d); return n>=E.minSeats(x)&&n<=E.maxSeats(x)&&E.SEATS.indexOf(m[4])<n?{set:m[1],n,x,hostSeat:m[4]}:null; }
function parse(t){
  t=String(t||'').trim(); const type=t[0], gid=t.slice(1,6), rest=t.slice(6); if(!/^[0-9a-z]{5}$/.test(gid)||t.length>60||t.length<7) return null; let m;
  if(type==='N'){ const h=head(rest); if(!h) return null; let at=5; if(h.set==='k'&&!h.newer){ const c=parseInt(rest[5],36), s=rest.slice(6,6+2*c); if(h.n!==1||!c||!/^([0-9a-z]{2})+$/.test(s)||s.length!==2*c) return null; h.keep=s.match(/../g); at=6+2*c; } return {type,gid,...h,name:cleanName(rest.slice(at))||'Host'}; }
  if(type==='C') return /^([A-F][0-2]){1,5}$/.test(rest)?{type,gid,bots:readBots(rest,6)}:null;
  if(type==='H') return (m=/^([0-9a-z]{3})([A-F-])(.*)$/.exec(rest))?{type,gid,nonce:m[1],seat:m[2]==='-'?null:m[2],name:cleanName(m[3])||'Guest'}:null;
  if(type==='K') return (m=/^([A-F-])([0-9a-z]{3})(.*)$/.exec(rest))?{type,gid,seat:m[1]==='-'?null:m[1],nonce:m[2],name:cleanName(m[3])||'Guest'}:null;
  if(type==='M'){ const code=rest.slice(2,-1); return /^[0-9a-z]{2}/.test(rest)&&MOVE.test(code)?{type,gid,i:parseInt(rest.slice(0,2),36),code,chk:rest.slice(-1)}:null; }
  if(type==='X'||type==='Y') return /^[A-F]$/.test(rest)?{type,gid,seat:rest}:null;
  if(type==='A') return /^[A-F]([0-9a-z]{8}|-)$/.test(rest)?{type,gid,seat:rest[0],id:rest[1]==='-'?null:rest.slice(1)}:null;
  if(type==='R') return /^[0-9a-z]{5}$/.test(rest)?{type,gid,n:parseInt(rest.slice(0,2),36),nonce:rest.slice(2)}:null;
  return null;
}
return {SETS,setOf,X1,bigX,MOVE,UNDO_DEPTH,step,news,replay,fresh,seatsN,check,shortHash,stateHash,newGid,rand3,cleanName,msgN,msgC,msgH,msgK,msgM,msgX,msgY,msgA,msgR,parse,fnv};
})();
