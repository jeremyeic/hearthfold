// ===== SFX: the sounds of the croft, the music and the air of the valley, all made in code with WebAudio (no recordings) =====
// SFX.init()                  once at the start: listens for taps (the first one starts the sound) and for the page being hidden
// SFX.unlock()                from any tap, as often as you like. iPhones count a finger going up or a click, not one going down
// SFX.play(name, {v, pan})    an effect. v = loudness 0..1 (1 if left out), pan = -1 left .. 1 right
// SFX.music('home'|'spring'|'summer'|'autumn'|'winter'|'night'|'over'|null)   changes piece on the beat. The air (beck, wind, birds,
//                             fire, owl) belongs to the music and follows it; at night and at the end it remembers the season
// SFX.on(bool)                effects.   SFX.musicOn(bool)   music and air.   Off is silent at once and leaves nothing running
// SFX.hold(bool)              silent at once, and lets go of the audio session (play by sound uses the microphone)
// SFX.names, SFX.moods, SFX.stats(), SFX.takes(name) how many versions there are, SFX.song(piece) the written tunes
// SFX.render(what, seconds, {seed, k, v, pan, raw, only}) -> Promise<Float32Array>   for tests: 'wood', 'wood:2' (the third version),
//                             'music:spring', 'air:winter', 'music:spring>night@20' (changes after 20 s), or several joined by '+'.
//                             only: 'music' or 'air'. The answer carries .L, .R, .peak and .log (every note that was played)
// Nothing here throws, and nothing is created before the first unlock.
//
// How it works. Every sound is worked out into a buffer by small models of the real thing (struck wood and stone, water drops, grains, a
// throat, a plucked string, a whistle, a bowed string), levelled by an ear-like filter and then played as ONE source. So a device spends
// almost nothing while playing, and the making is done in spare moments, a few milliseconds at a time.
const SFX = (() => {
  'use strict';
  const WIN = typeof window !== 'undefined' ? window : {}, DOC = typeof document !== 'undefined' ? document : null;
  const PI2 = Math.PI * 2, hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const num = (v, d, lo, hi) => { v = v == null ? NaN : +v; return v === v ? Math.min(hi, Math.max(lo, v)) : d; };
  const own = (o, k) => (typeof k === 'string') && Object.prototype.hasOwnProperty.call(o, k);
  const ms = () => WIN.performance ? performance.now() : Date.now();
  const quiet = p => { try { if (p && p.catch) p.catch(() => {}); } catch (_) {} };
  const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h >>> 0; };

  // ================= the bench: small models of real things, added into A =================
  // r: samples a second. R: the dice (seeded, so a version is always the same). A: what is being made. A path is a number, or
  // [start, time, value, time, value...], smooth in between; pitches move by ratio.
  const FXR = 32000, MUR = 24000;                            // effects reach 13 kHz or so, music 10 kHz: neither needs more
  let r = FXR, R = Math.random, A = null;
  const U = (a, b) => a + R() * (b - a), idx = t => Math.max(0, Math.round(t * r));
  function along(p, t, ratio){
    if (typeof p === 'number') return p; let i = 1; while (i < p.length && t > p[i]) i += 2; if (i >= p.length) return p[p.length - 1];
    const t0 = i > 1 ? p[i - 2] : 0, a = p[i - 1], b = p[i + 1]; let x = (t - t0) / (p[i] - t0 || 1e-9); x = x * x * (3 - 2 * x); return ratio ? a * Math.pow(b / a, x) : a + (b - a) * x;
  }
  // Everything below can be put off: while `later` is a list, a recipe only writes down what it wants, and it is done piece by piece
  let later = null; const part = f => (...a) => { if (later) later.push([f, a]); else f(...a); };
  // one ringing mode. soft: seconds the blow takes to land. bend: how much higher it starts
  const ring = part((t, f, g, tau, soft, bend) => {
    const i0 = idx(t), n = Math.min(A.length - i0, Math.ceil(tau * r * 7.5)); if (f > r * .43 || n < 2) return;
    const q = Math.exp(-1 / (tau * r)), s = Math.exp(-1 / ((soft || .0008) * r)), w = PI2 * f / r; let e = g, a = 1;
    if (bend){ let p = 0, b = bend; const bq = Math.exp(-1 / (.012 * r)); for (let j = 0; j < n; j++){ a *= s; p += w * (1 + b); b *= bq; A[i0 + j] += Math.sin(p) * e * (1 - a); e *= q; } return; }
    const c = Math.cos(w), d = Math.sin(w); let x = 1, y = 0; for (let j = 0; j < n; j++){ a *= s; const z = x * c - y * d; y = x * d + y * c; x = z; A[i0 + j] += y * e * (1 - a); e *= q; }
  });
  // breath, wind, scraping, water: noise through one moving filter. t: 'b' band, 'l' low, 'h' high. e: loudness path. gr [Hz, depth]: roughness
  const hiss = part((t, d, g, o) => {
    const i0 = idx(t), n = Math.min(A.length - i0, Math.round(d * r)), k = 1 / (o.q || .8), ty = o.t || 'b', at = o.a == null ? .012 : o.a, env = o.e || [0, Math.min(at, d * .5), 1, d, 0], gr = o.gr;
    let s1 = 0, s2 = 0, a1 = 0, a2 = 0, a3 = 0, e = 0, e1 = 0, w = 1, w1 = 1, left = 0;
    for (let j = 0; j < n; j++){
      if (!(j & 31)){ const u = j / r, G = Math.tan(Math.PI * Math.min(.45, along(o.f, u, 1) / r)); a1 = 1 / (1 + G * (G + k)); a2 = G * a1; a3 = G * a2; e1 = along(env, u); e1 *= Math.abs(e1); }
      if (gr && --left < 0){ left = r / gr[0] * (.5 + R()); w1 = 1 - gr[1] + gr[1] * 2.2 * R() * R(); }
      e += (e1 - e) * .02; w += (w1 - w) * .01; const x = R() * 2 - 1, v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
      A[i0 + j] += (ty === 'b' ? v1 * k : ty === 'l' ? v2 : x - k * v1 - v2) * e * w * g;
    }
  });
  // struck things: [ratio, level, seconds it rings]
  const MAT = {
    log: [[1, 1, .05], [1.62, .5, .036], [2.3, .6, .032], [3.1, .4, .024], [3.9, .4, .02], [6.1, .22, .012]],
    plank: [[1, 1, .036], [1.55, .5, .03], [1.9, .75, .028], [2.8, .5, .021], [3.4, .35, .017], [4.3, .35, .014], [6.3, .2, .009]],
    stone: [[1, .7, .014], [1.27, .6, .013], [1.43, .9, .012], [1.81, .6, .011], [2.1, .7, .01], [2.6, .4, .008], [2.9, .45, .007], [3.7, .3, .006]],
    bowl: [[1, 1, .1], [2.66, .5, .055], [4.9, .22, .028]],
    iron: [[1, 1, .04], [1.52, .7, .036], [2.4, .5, .028], [3.6, .25, .018]],
    coin: [[1, 1, .085], [1.47, .6, .065], [2.25, .35, .04]],
  };
  function hit(mat, t, f, g, o){
    o = o || {}; const soft = o.soft || .0011, L = o.ring || 1;
    for (const [q, a, tau] of MAT[mat]){ const fr = f * q * U(.965, 1.035); ring(t, fr, g * a * U(.75, 1.1) / (1 + Math.pow(fr * soft * .8, 2)), tau * L * U(.85, 1.15), soft, o.bend); }
const N = {log: 1.5, plank: 1.3, stone: 2.6, bowl: .5, iron: .6, coin: .3}[mat] * (o.n == null ? 1 : o.n) * g; if (N) for (const [q, a, w, d] of [[1.1, .9, 2.2, .06], [2.6, 1, 1.4, .034], [6, .45, .9, .016]]) hiss(t, d * (.6 + .4 * L), N * a / (1 + Math.pow(f * q * soft * .5, 2)), {f: [Math.min(6500, f * q * 1.15), d, f * q * .85], q: w, a: soft});
  }
  const thud = (t, f, g, d) => { ring(t, f * 1.3, g * .42, d || .05, .003, .4); ring(t, f * 2.4, g * .34, (d || .05) * .7, .002); hiss(t, .055, g * .9, {t: 'l', f: [f * 9, .055, f * 4], a: .003}); };
  // many tiny things: seeds, soil, dry stalks, sparks. e: how thickly they come. pw: high = a few loud ones among many small
  const grit = part((t, d, rate, g, f1, f2, tau, e, pw) => {
    let u = 0; const lf = Math.log(f2 / f1); for (;;){ u += -Math.log(1 - R() * .9999) / rate; if (u >= d) return; const v = e ? along(e, u) : 1; if (R() > v) continue;
      const f = f1 * Math.exp(R() * lf), tt = tau * U(.6, 1.6); ring(t + u, f, g * (.12 + Math.pow(R(), pw || 3)) * (.4 + .6 * v), tt, Math.min(.0006, tt * .3)); }
  });
  // a drop or a bubble: a round note that rises as it closes
  const drip = part((t, f, g, tau, rise) => { const i0 = idx(t), n = Math.min(A.length - i0, Math.ceil(tau * r * 6)), q = Math.exp(-1 / (tau * r)); let p = 0, e = g; for (let j = 0; j < n; j++){ p += PI2 * f * (1 + (rise == null ? .6 : rise) * j / (tau * r * 3)) / r; A[i0 + j] += Math.sin(p) * e * Math.min(1, j / (.0022 * r)); e *= q; } });
  const drops = (t, d, n, g, f1, f2) => { for (let i = 0; i < n; i++) drip(t + d * Math.pow(R(), 1.4), U(f1, f2), g * U(.3, 1), U(.006, .02), U(.3, 1)); };
  // a throat: a buzzing source (f, with jitter j), breath n, mouth shapes F [[Hz, how narrow, level]...]. am, fm [Hz, depth]: bleating
  const throat = part((t, d, o) => {
    const i0 = idx(t), n = Math.min(A.length - i0, Math.round(d * r)), top = typeof o.f === 'number' ? o.f : Math.max(...o.f.filter((_, i) => i % 2 === 0)), N = Math.min(o.h || 40, Math.floor(r * .42 / (top * 1.15))), T = new Float32Array(1025), tilt = o.tilt || 1;
    for (let k = 1; k <= N; k++){ const a = Math.pow(k, -tilt), ph = k * k * .7; for (let i = 0; i < 1025; i++) T[i] += a * Math.sin(PI2 * k * i / 1024 + ph); }
    const F = o.F.map(x => ({p: x[0], k: 1 / x[1], g: x[2], s1: 0, s2: 0, a1: 0, a2: 0, a3: 0})), am = o.am, fm = o.fm; let ph = 0, e = 0, e1 = 0, dv = 0, v = 0, jt = 0, br = o.n || 0, sub = 1, last = 0;
    for (let j = 0; j < n; j++){
      if (!(j & 31)){ const u = j / r; jt += (R() * 2 - 1) * (o.j || .01) * .5; jt *= .93; let f = along(o.f, u, 1) * (1 + jt), a = along(o.e, u);
        if (am){ const s = .5 + .5 * Math.sin(PI2 * am[0] * u + (am[2] || 0)); a *= 1 - am[1] * s; } if (fm) f *= 1 + fm[1] * Math.sin(PI2 * fm[0] * u); dv = f / r; e1 = a;
        for (const q of F){ const G = Math.tan(Math.PI * Math.min(.44, along(q.p, u, 1) / r)); q.a1 = 1 / (1 + G * (G + q.k)); q.a2 = G * q.a1; q.a3 = G * q.a2; } }
      e += (e1 - e) * .015; ph += dv; if (ph >= 1){ ph -= 1; if (o.sub){ last = 1 - last; sub = 1 - o.sub * last; } } const z = ph * 1024, zi = z | 0;
      v = (T[zi] + (T[zi + 1] - T[zi]) * (z - zi)) * sub + (br ? (R() * 2 - 1) * br * (1.2 - ph) : 0); let y = 0;
      for (const q of F){ const v3 = v - q.s2, v1 = q.a1 * q.s1 + q.a2 * v3, v2 = q.s2 + q.a2 * q.s1 + q.a3 * v3; q.s1 = 2 * v1 - q.s1; q.s2 = 2 * v2 - q.s2; y += v1 * q.k * q.g; }
      A[i0 + j] += y * e * o.g;
    }
  });
  // a soft held note, two of them a little apart
  const SOFT = new Float32Array(1025); for (let i = 0; i < 1025; i++){ const x = PI2 * i / 1024; SOFT[i] = Math.sin(x) + .32 * Math.sin(2 * x) + .16 * Math.sin(3 * x) + .07 * Math.sin(4 * x); }
  const glow = part((t, m, g, a, h, d) => { const i0 = idx(t), n = Math.min(A.length - i0, idx(a + h + d)), f = hz(m) * 1024 / r; let p = R() * 1024, q = R() * 1024; for (let j = 0; j < n; j++){ const u = j / r; let e = u < a ? u / a : u < a + h ? 1 : 1 - (u - a - h) / d; e = e * e * (3 - 2 * e); p += f * 1.0012; q += f * .9986; if (p >= 1024) p -= 1024; if (q >= 1024) q -= 1024; A[i0 + j] += (SOFT[p | 0] + SOFT[q | 0]) * e * g * .5; } });
  // bells. big: a church bell; hand: a small one; goat: a flat clank round a neck
  const BELL = {
    big: [[.5, .5, 1.5], [1, .75, 1], [1.183, .5, .8], [1.506, .3, .55], [2, 1, .75], [2.514, .3, .36], [2.67, .26, .3], [3.01, .32, .26], [4.17, .16, .16]],
    hand: [[1, 1, 1], [2.02, .12, .6], [2.76, .3, .42], [5.4, .07, .15]],
    goat: [[1, 1, .26], [1.41, .7, .2], [2.13, .6, .15], [2.94, .3, .1], [3.9, .14, .06]],
  };
  const bell = (kind, t, f, g, d) => BELL[kind].forEach(([q, a, k], i) => { ring(t, f * q, g * a * (i < 4 ? .6 : 1), d * k / 4, .0022); if (i < 4) ring(t, f * q * 1.0016 + .35, g * a * .4, d * k / 4.4, .003); });
  // a plucked string: a loop as long as one wave, losing a little on every round
  function string(f, sec, o, rate){
    const n = Math.round(sec * rate), y = new Float32Array(n), P = rate / f, s = Math.min(.5, Math.max(.07, (o.damp || 60) / f)), rho = Math.pow(10, -3 / (f * (o.t60 || 3))); let L = Math.floor(P - s - .3); const fr = P - s - L, ap = (1 - fr) / (1 + fr);
    const X = new Float32Array(L), at = Math.max(2, Math.round(L * (o.pos || .22))), ed = Math.min(1, (o.edge || .3) * Math.pow(220 / f, .6)); let m = 0; for (let i = 0; i < L; i++){ X[i] = (1 - ed) * (i < at ? i / at : (L - i) / (L - at)) + ed * (i < at ? 1 : 0) + (R() - .5) * (o.pick || .25); m += X[i]; } m /= L; let z = 0, pk = 0; const lp = o.lp || .5;      // the shape a finger pulls the string into
    for (let k = 0; k < 2; k++) for (let i = 0; i < L; i++){ z += lp * (X[i] - m - z); if (k) X[i] = z; } for (let i = 0; i < L; i++) X[i] = Math.abs(X[i]) < 9 ? X[i] : 0;
    let p = 0, x1 = 0, a0 = 0, b0 = 0; const D = X; for (let i = 0; i < n; i++){ const x = D[p], w = rho * ((1 - s) * x + s * x1); x1 = x; const v = ap * w + a0 - ap * b0; a0 = w; b0 = v; D[p] = v; if (++p >= L) p = 0; y[i] = x; }
    let h = 0, hx = 0; const hk = Math.exp(-PI2 * f * .5 / rate), a = Math.round(.0016 * rate), z1 = Math.round(n * .3); for (let i = 0; i < n; i++){ h = hk * (h + y[i] - hx); hx = y[i]; let e = i < a ? i / a : 1; if (i > n - z1) e *= Math.pow((n - i) / z1, 1.4); y[i] = h * e; pk = Math.max(pk, Math.abs(y[i])); } for (let i = 0; i < n; i++) y[i] *= .7 / (pk || 1);
    return y;
  }
  const HARP = {t60: 3.2, damp: 60, pos: .27, pick: .14, lp: .6, edge: .5}, WIRE = {t60: 4.6, damp: 28, pos: .13, pick: .3, lp: .9, edge: .9};
  const pluck = part((t, m, g, d, o) => { const y = string(hz(m), d || 1.4, o || HARP, r), i0 = idx(t), n = Math.min(y.length, A.length - i0); for (let i = 0; i < n; i++) A[i0 + i] += y[i] * g; ring(t, 170, g * .12, .018, .002); });
  const blow = part((t, notes, sec, g) => { const y = run(whistle(notes, sec, r, R)), i0 = idx(t), n = Math.min(y.length, A.length - i0); for (let i = 0; i < n; i++) A[i0 + i] += y[i] * g; });

  // the everyday noises that several effects share
  const step = (t, g) => { thud(t, U(80, 105), g * .8, .035); hiss(t + .004, U(.09, .13), g * .5, {f: [U(1300, 1900), .1, 900], q: .6, a: .012, gr: [90, .7]}); };      // a foot on turf
  const latch = (t, g) => { hit('iron', t, U(1150, 1350), g * .55, {soft: .0016, n: .34}); hit('plank', t + U(.045, .06), U(300, 350), g * .8, {soft: .0016}); hit('iron', t + .062, U(860, 980), g * .4, {soft: .002, n: .2}); };
  const creak = (t, d, g, f) => throat(t, d, {f, h: 60, tilt: .55, j: .1, sub: .5, n: .05, g, e: [0, d * .3, 1, d * .75, .7, d, 0], F: [[620, 7, 1], [1150, 8, .7], [1900, 8, .3]]});
  const rustle = (t, d, g, e) => { grit(t, d, 950, g * .8, 1500, 4600, .0016, e, 3.5); hiss(t, d, g * .16, {f: [2300, d * .5, 3300, d, 2200], q: .6, e, gr: [38, .8]}); };      // dry stalks
  const soil = (t, d, g, e) => { hiss(t, d, g * .8, {t: 'l', f: [260, d * .4, 560, d, 300], q: .8, e, gr: [26, .75]}); grit(t, d, 330, g * .8, 240, 1300, .004, e, 3); };
  const splat = (t, g) => { hiss(t, .06, g, {t: 'l', f: [1500, .06, 420], a: .003}); thud(t, U(120, 150), g * .8, .035); hiss(t + .012, .15, g * .6, {f: [380, .06, 820, .15, 340], q: 3.4, a: .014, gr: [55, .6]}); };
  const crackle = (t, d, g, rate, e) => { grit(t, d, rate, g, 900, 4200, .0022, e, 9); grit(t, d, rate * .22, g * 1.2, 380, 1200, .005, e, 6); };
  const paper = (t, d, g, f) => hiss(t, d, g, {f, q: .55, a: d * .35, gr: [120, .5]});
  // k = which version. Notes keep to D E G A B, which are in the scale of every piece of music below
  const honk = (t, f, g, d) => throat(t, d, {f: [f * .72, .035, f * 1.12, d * .55, f, d, f * .8], h: 26, tilt: .5, j: .03, n: .25, g, e: [0, .022, 1, d * .6, .85, d, 0], F: [[[780, .05, 1180, d, 920], 4.2, 1], [[1900, d, 1600], 5, .42], [2900, 6, .13]]});
  const bleat = (t, f, g, d, o) => throat(t, d, Object.assign({f: [f * .86, .07, f, d * .6, f * .97, d, f * .84], h: 40, tilt: .75, j: .025, n: .3, g, am: [U(9.5, 12), .55], fm: [U(9.5, 12), .035], e: [0, .05, .7, .13, 1, d * .7, .8, d, 0], F: [[[330, .09, 690, d, 600], 4, 1], [[1200, .1, 1750, d, 1650], 5, .8], [2650, 6, .4]]}, o));
  const moo = (t, f, g, d, o) => throat(t, d, Object.assign({f: [f * .74, d * .22, f * .84, d * .5, f * 1.15, d * .8, f, d, f * .72], h: 60, tilt: .62, j: .02, n: .22, sub: .12, g, e: [0, .16, .5, d * .4, 1, d * .75, .85, d, 0], F: [[[260, d * .3, 300, d * .55, 540, d, 380], 4, 1], [[820, d * .5, 1000, d, 760], 5, .7], [2250, 5, .12]]}, o));
  const nicker = (t, f, g, d) => throat(t, d, {f: [f, d * .3, f * 1.3, d, f * .8], h: 60, tilt: .6, j: .05, n: .6, g, am: [U(15, 18), .92], e: [0, .09, .7, d * .4, 1, d, 0], F: [[[430, d * .4, 620, d, 450], 3, 1], [[1150, d, 950], 4, .6], [2300, 5, .2]]});
  const coo = (t, d, f, g, F) => throat(t, d, {f, h: 24, tilt: 1.15, j: .012, n: .07, g, e: [0, .05, 1, d * .65, .9, d, 0], F: F || [[[620, d * .5, 980, d, 700], 3.5, 1], [[1500, d * .5, 2100, d, 1700], 6, .3], [3600, 7, .06]]});
  const peep = part((t, f, g, d) => { const i0 = idx(t), n = Math.min(A.length - i0, idx(d)); let p = 0; for (let j = 0; j < n; j++){ const u = j / n; p += PI2 * along(f, u, 1) / r; const e = Math.sin(Math.PI * Math.pow(u, .7)); A[i0 + j] += (Math.sin(p) + .1 * Math.sin(2 * p)) * e * e * g; } });

  // [loudness in dB (the loudest eighth of a second as a phone's speaker would play it), 1 = from across the valley (more echo), versions, wander in pitch]
  const LV = {
    tap: [-28, 0, 4, .04], no: [-25, 0, 3, .02], turn: [-18.5, 1, 3, 0], join: [-19.5, 0, 3, 0], go: [-23, 0, 4, .03],
    wood: [-20, 0, 4, .03], clay: [-21, 0, 4, .03], heather: [-23.5, 0, 3, .03], stone: [-20.5, 0, 4, .03], fish: [-21, 0, 4, .03], meal: [-21.5, 0, 3, .02], oats: [-24, 0, 3, .02], roots: [-21.5, 0, 3, .03],
    geese: [-20, 1, 4, .03], goats: [-20.5, 1, 4, .03], cows: [-19.5, 1, 4, .03], ponies: [-20, 1, 4, .02],
    plough: [-21, 0, 3, .03], sow: [-24, 0, 3, .03], wall: [-20.5, 0, 4, .03], room: [-19.5, 0, 3, .02], byre: [-20, 0, 3, .02], renew: [-21, 0, 3, .02],
    baby: [-21, 0, 4, .01], card: [-24.5, 0, 4, .04], work: [-18.5, 0, 3, 0], wake: [-21.5, 1, 3, 0], pay: [-23.5, 0, 4, .03], cook: [-22.5, 0, 3, .02], feed: [-20, 0, 3, 0], debt: [-21.5, 1, 3, 0],
    young: [-21, 0, 4, 0], lost: [-22, 1, 3, 0], moon: [-19, 1, 3, 0], night: [-18.5, 1, 3, 0], home: [-20, 0, 3, 0], bell: [-18.5, 1, 3, 0], undo: [-25, 0, 3, .02],
    order: [-20.5, 0, 3, 0], tree: [-22, 0, 3, .02], hive: [-23, 0, 3, .02], burn: [-22.5, 0, 3, .03], star: [-21, 1, 3, 0], over: [-17, 1, 2, 0], page: [-26, 0, 4, .04],
  };
  const FX = {
    tap(k){ hit('plank', 0, [640, 720, 580, 790][k], .5, {soft: .0022, n: .2, ring: .5}); ring(0, 410, .16, .018, .003); },
    no(k){ const f = [285, 262, 305][k]; hit('log', 0, f, .8, {soft: .004, n: .2, ring: .7}); hit('log', [.13, .15, .12][k], f * .84, .65, {soft: .005, n: .2, ring: .7}); },
    // your turn: always the same three notes, so that you know them without looking
    turn(k){ const w = k === 1 ? WIRE : HARP; [[0, 69], [.15, 74], [.3, 76]].forEach(([t, m], i) => { pluck(t + U(0, .008), m, .5 + i * .12, 1.5, w); if (k === 2) pluck(t + .004, m - 12, .2, 1.3); }); bell('hand', .3, hz(88), .07, 1.6); pluck(.31, 57, .3, 1.6); },
    join(k){ latch(0, .8); if (k === 1) step(.16, .4); const a = [[67, 71], [62, 71], [64, 74]][k]; pluck(.2, a[0], .42, 1.2); pluck(.33, a[1], .5, 1.3); },
    go(k){ if (k !== 2) latch(0, .75); else hit('plank', 0, 260, .6); const t = .18 + (k === 3 ? .04 : 0); step(t, .7); step(t + U(.24, .27), .6); if (k === 1) step(t + .5, .42); },
    // axe and falling log
    wood(k){ const chop = (t, g) => { thud(t, U(105, 125), g, .05); hit('log', t, U(360, 430), g * .8, {soft: .001, n: 1.5}); hiss(t + .001, .04, g * .55, {f: [3000, .04, 1400], q: .7, a: .002}); };
      const fall = (t, f, g) => { hit('log', t, f * 1.3, g, {soft: .0018, ring: 1.35, bend: .1}); thud(t, U(85, 100), g * .6, .05); };
      if (k === 0){ chop(0, .9); fall(.36, 235, .6); fall(.49, 262, .35); fall(.57, 250, .18); }
      if (k === 1){ chop(0, .75); chop(.34, .95); grit(.37, .1, 260, .4, 500, 2200, .003, [1, .1, 0]); fall(.68, 215, .5); fall(.79, 240, .25); }
      if (k === 2){ chop(0, .9); grit(.015, .13, 420, .6, 450, 2600, .0035, [1, .13, 0], 2); fall(.24, 290, .5); fall(.33, 330, .42); fall(.45, 300, .2); }
      if (k === 3){ fall(0, 232, .7); fall(.17, 268, .6); hit('log', .33, 300, .6, {ring: 1.2}); fall(.41, 250, .25); } },
    clay(k){ const suck = (t, g) => { const i0 = idx(t); hiss(t, .2, g * .8, {f: [300, .12, 620, .2, 1100], q: 4.5, e: [0, .1, .7, .17, 1, .2, 0], gr: [42, .7]}); drip(t + .18, U(230, 280), g * .6, .026, 1.6); };
      if (k === 0){ soil(0, .16, .5, [0, .05, 1, .16, 0]); suck(.17, .7); splat(.5, .9); } if (k === 1){ splat(0, .9); splat(.21, .6); drops(.05, .3, 5, .14, 260, 560); }
      if (k === 2){ suck(0, .8); splat(.3, 1); drip(.42, 240, .3, .02); } if (k === 3){ for (let i = 0; i < 3; i++) hiss(i * .17, .16, .75 - i * .1, {f: [340 + i * 40, .08, 760, .16, 380], q: 3.6, a: .05, gr: [48, .7]}); splat(.52, .85); } },
    heather(k){ if (k === 0) rustle(0, .62, 1, [0, .1, 1, .24, .35, .36, .9, .62, 0]); if (k === 1){ rustle(0, .3, .9, [0, .09, 1, .3, 0]); rustle(.27, .45, 1, [0, .12, 1, .45, 0]); } if (k === 2){ rustle(0, .7, 1, [0, .2, .8, .34, 1, .7, 0]); for (let i = 0; i < 4; i++) hit('plank', .12 + i * .11 + U(0, .04), U(1300, 1900), .16, {n: .85, ring: .35}); }
      thud([.46, .55, .5][k], 110, .22, .035); },
    stone(k){ const s = (t, f, g) => { hit('stone', t, f, g, {soft: .0009, n: .85}); ring(t, f * .31, g * .32, .013, .0015); }, f = [980, 860, 1050, 900][k];
      if (k === 0){ s(0, f, .9); s(.19, f * .82, .7); grit(.2, .09, 160, .3, 900, 2600, .002, [1, .09, 0]); }
      if (k === 1){ let t = 0, g = .9; for (let i = 0; i < 5; i++){ s(t, f * U(.86, 1.14), g); t += .17 * Math.pow(.72, i) + .012; g *= .66; } }
      if (k === 2){ s(0, f * .8, 1); thud(0, 118, .55, .045); s(.09, f * 1.1, .4); s(.15, f * .95, .25); grit(.05, .16, 140, .28, 700, 2400, .0022, [1, .16, 0]); }
      if (k === 3){ hit('iron', 0, 1500, .28, {soft: .0014, n: .85}); s(.003, f * 1.2, .7); s(.3, f * .75, .8); s(.4, f * .9, .3); } },
    fish(k){ const splash = (t, g) => { drip(t, U(260, 320), g * .5, .035, .9); hiss(t + .01, .34, g * 1.7, {f: [900, .07, 2100, .34, 1300], q: .6, e: [0, .035, 1, .14, .5, .34, 0], gr: [70, .5]}); drops(t + .08, .5, 13, g * .26, 620, 1700); }, tail = (t, g) => { hiss(t, .06, g * .7, {f: [2000, .06, 900], q: .7, a: .004}); thud(t, 170, g * .4, .025); };
      if (k === 0) splash(0, .9); if (k === 1){ tail(0, .7); tail(.12, .55); tail(.22, .4); splash(.32, .7); } if (k === 2){ drip(0, 360, .3, .028, .8); splash(.2, .9); } if (k === 3){ splash(0, .75); splash(.25, .45); } },
    meal(k){ const bowl = (t, f, g) => hit('bowl', t, f, g, {soft: .0018, n: .26});
      if (k === 0){ bowl(0, 430, .6); bowl(.13, 455, .4); drip(.26, 240, .3, .03); drip(.33, 290, .25, .025); hit('plank', .47, 330, .55); thud(.47, 130, .3); }
      if (k === 1){ bowl(0, 380, .7); for (let i = 0; i < 4; i++) drip(.13 + i * .065, U(210, 330), .3, .026); bowl(.45, 520, .45); }
      if (k === 2){ grit(0, .2, 230, .6, 500, 2300, .003, [.4, .08, 1, .2, 0], 2); hiss(0, .2, .2, {f: 1300, q: .6, e: [0, .07, 1, .2, 0], gr: [60, .8]}); hit('plank', .28, 290, .6); bowl(.4, 470, .4); } },
    oats(k){ const pour = (t, d, g) => { const e = [0, .08, 1, d * .6, .8, d, 0]; grit(t, d, 2600, g * .5, 1900, 5200, .0011, e, 3); hiss(t, d, g * .2, {f: [3600, d, 2700], q: .6, e, gr: [60, .4]}); };
      if (k === 0) pour(0, .75, 1); if (k === 1){ pour(0, .36, .9); pour(.33, .45, 1); } if (k === 2){ thud(0, 105, .5, .05); pour(.06, .3, .5); hiss(.02, .12, .3, {f: 700, q: .6}); pour(.38, .4, .9); } if (k < 2) thud(k ? .74 : .7, 115, .3, .04); },
    roots(k){ const tug = (t, g) => { soil(t, .2, g, [0, .09, 1, .2, 0]); rustle(t + .04, .14, g * .35, [0, .05, 1, .14, 0]); drip(t + .19, 190, g * .5, .022, 1.4); }, drop = (t, g) => { thud(t, U(140, 165), g, .045); hit('plank', t, U(330, 420), g * .35, {soft: .003, n: .51}); };
      if (k === 0){ tug(0, .9); drop(.38, .8); drop(.5, .4); } if (k === 1){ tug(0, .7); tug(.22, .9); drop(.6, .8); } if (k === 2){ drop(0, .8); drop(.13, .65); drop(.24, .5); soil(.05, .25, .3, [1, .25, 0]); } },
    geese(k){ if (k === 0){ honk(0, 390, .9, .2); honk(.27, 430, 1, .24); honk(.6, 360, .5, .17); } if (k === 1){ honk(0, 350, .9, .26); honk(.2, 470, .5, .15); honk(.42, 455, .8, .18); } if (k === 2){ for (let i = 0; i < 5; i++) honk(i * .14 + U(0, .02), U(330, 360), .35 + .1 * i, .09); honk(.76, 420, 1, .24); } if (k === 3){ honk(0, 440, 1, .27); honk(.38, 375, .7, .2); } },
    goats(k){ if (k === 0) bleat(0, 285, 1, .78); if (k === 1){ bleat(0, 330, .8, .42); bleat(.5, 265, 1, .62); } if (k === 2) bleat(0, 250, 1, .95, {am: [8.6, .6]}); if (k === 3){ bleat(0, 300, 1, .6); bell('goat', .5, 700, .16, .7); bell('goat', .68, 690, .09, .6); } },
    cows(k){ if (k === 0) moo(0, 128, 1, 1.35); if (k === 1) moo(0, 112, 1, 1.7); if (k === 2){ moo(0, 138, 1, .95, {F: [[[280, .5, 360, .95, 300], 4, 1], [[800, .95, 700], 5, .6], [2100, 5, .1]]}); bell('goat', 1, 430, .16, 1); } if (k === 3){ moo(0, 120, .8, .5); moo(.55, 132, 1, 1.15); } },
    ponies(k){ const hoof = (t, g) => { thud(t, U(125, 145), g * .6, .035); hit('plank', t, U(420, 480), g * .5, {soft: .0025}); }, snort = (t, g) => hiss(t, .34, g, {t: 'l', f: [700, .1, 1500, .34, 600], e: [0, .04, 1, .34, 0], gr: [30, .9]});
      if (k === 0){ nicker(0, 118, 1, .85); hoof(.8, .4); hoof(.95, .3); } if (k === 1){ const d = 1.05; throat(0, d, {f: [520, .1, 760, .35, 700, .75, 470, d, 300], h: 14, tilt: .8, j: .03, n: .35, g: .8, am: [12, .45], fm: [12, .07], e: [0, .08, .8, .3, 1, .8, .6, d, 0], F: [[[900, .4, 1150, d, 700], 3, 1], [[2000, d, 1700], 5, .35]]}); } if (k === 2){ snort(0, .8); hoof(.4, .6); hoof(.53, .5); hoof(.86, .4); } if (k === 3){ nicker(0, 135, 1, .6); snort(.62, .4); } },
    plough(k){ const d = [1.1, 1.25, 1][k], e = [0, .18, .8, d * .5, 1, d * .85, .8, d, 0]; soil(0, d, .9, e); hiss(0, d, .22, {f: [900, d, 1400], q: .7, e, gr: [19, .9]}); for (let i = 0; i < 5; i++) thud(.15 + i * .17 + U(0, .06), U(110, 160), .3, .03); if (k !== 2) creak(.08, .35, .09, [70, .2, 105, .35, 82]); if (k !== 1) hit('stone', d * .62, 1100, .22); if (k === 1) bell('goat', .3, 980, .05, .4); },
    sow(k){ const n = [2, 3, 1][k]; for (let i = 0; i < n; i++){ const t = i * .34; hiss(t, .2, .35, {f: [1100, .1, 2300, .2, 1500], q: .7, e: [0, .1, 1, .2, 0]}); const e = [0, .06, 1, .16, .5, .34, 0]; grit(t + .1, .34, 560, .7, 1300, 3900, .0014, e, 2.2); grit(t + .12, .3, 150, .4, 400, 1100, .003, e, 2); } if (k === 2){ grit(.36, .4, 300, .5, 1500, 3800, .0014, [0, .08, 1, .4, 0], 2.4); } },
    // a wall stone slid into place, then the one that wedges it
    wall(k){ const f = [560, 500, 620, 540][k], d = [.17, .24, .1, .2][k]; hiss(0, d, .5, {f: [900, d, 1500], q: 1.1, e: [0, d * .4, 1, d, .3], gr: [75, .85]}); grit(0, d, 260, .4, 700, 2400, .002); hit('stone', d, f, 1, {soft: .0014, n: .85, ring: 1.4}); thud(d, 112, .8, .05); hit('stone', d + .055, f * 1.32, .4, {soft: .001}); if (k !== 2) hit('stone', d + U(.2, .26), f * 1.9, .35, {n: .68}); if (k === 3) hit('stone', d + .34, f * 2.1, .25); },
    // a peg driven home: the pitch climbs as it goes in
    room(k){ const n = [3, 4, 2][k], g = [.24, .19, .22][k]; for (let i = 0; i < n; i++){ hit('plank', i * g, 330 * Math.pow(1.09, i), .8, {soft: .0014, n: 1}); thud(i * g, 140, .15, .03); } const t = n * g + .06; if (k !== 1) creak(t, .28, .1, [88, .15, 64, .28, 74]); hit('log', t + .24, 268, .9, {soft: .0022, ring: 1.5}); thud(t + .24, 110, .28, .06); if (k === 2) hit('log', t + .4, 260, .35, {soft: .003}); },
    byre(k){ const p = (t, f, g) => hit('plank', t, f, g, {soft: .0016, ring: 1.5, n: .85}); if (k === 0){ p(0, 235, .8); p(.12, 282, .6); p(.3, 250, .75); rustle(.4, .38, .4, [0, .12, 1, .38, 0]); latch(.86, .6); } if (k === 1){ p(0, 262, .8); p(.21, 262 * 1.09, .8); rustle(.32, .3, .35, [0, .1, 1, .3, 0]); p(.62, 245, .8); thud(.62, 108, .35, .05); } if (k === 2){ creak(0, .4, .13, [60, .2, 92, .4, 70]); p(.42, 250, .9); thud(.42, 110, .35, .05); latch(.55, .7); rustle(.62, .34, .35, [0, .1, 1, .34, 0]); } },
    renew(k){ const scrape = (t, d, g) => hiss(t, d, g, {f: [1500, d, 2500], q: 1.3, e: [0, d * .3, 1, d, 0], gr: [95, .7]}); if (k === 0){ scrape(0, .2, .4); splat(.24, .8); scrape(.42, .26, .4); hit('stone', .76, 700, .5); thud(.76, 120, .4); } if (k === 1){ splat(0, .7); splat(.18, .8); scrape(.36, .3, .4); splat(.72, .5); } if (k === 2){ hit('stone', 0, 640, .8); hit('stone', .16, 760, .5); scrape(.28, .24, .4); hit('stone', .58, 560, .9); thud(.58, 105, .6, .05); } },
    baby(k){ if (k === 0){ coo(0, .42, [330, .14, 470, .42, 380], 1); coo(.5, .3, [400, .1, 520, .3, 450], .7); } if (k === 1){ for (let i = 0; i < 4; i++) coo(i * .155, .11, [430 + i * 22, .05, 520 + i * 20, .11, 440], .6 + .1 * i); coo(.68, .3, [480, .1, 560, .3, 420], .8); } if (k === 2) coo(0, .7, [350, .2, 500, .45, 420, .7, 470], 1); if (k === 3){ coo(0, .18, [380, .18, 440], .7); coo(.24, .5, [420, .16, 560, .5, 390], 1); } },
    card(k){ paper(0, [.09, .12, .07, .1][k], .5, [[2600, .09, 1500], [1700, .12, 2700], [2900, .07, 1900], [2200, .1, 2200]][k]); const t = [.085, .11, .07, .1][k]; hit('plank', t, U(300, 360), .4, {soft: .003, n: 1.2, ring: .6}); },
    // something big is finished: two blows, and the strings ring
    work(k){ const L = [[50, 57, 62, 67, 74], [43, 55, 62, 67, 71], [50, 62, 64, 69, 76]][k]; hit('plank', 0, 300, .55, {n: 1}); thud(0, 118, .4); hit('plank', .17, 336, .7, {n: 1}); thud(.17, 120, .5); L.forEach((m, i) => pluck(.36 + i * .055, m, .38 + i * .05, 1.9, i > 2 && k === 2 ? WIRE : HARP)); bell('hand', .62, hz(L[4] + 12), .06, 1.8); },
    wake(k){ const L = [[71, 76], [69, 74], [74, 79]][k]; pluck(0, L[0], .4, 1.1, WIRE); pluck(.11, L[1], .5, 1.3, WIRE); bell('hand', .12, hz(L[1] + 12), .05, 1.2); hiss(0, .4, .03, {f: [1500, .3, 3000], e: [0, .15, 1, .4, 0]}); },
    pay(k){ const a = [0, .07, .05, .1][k]; hit('plank', 0, 380 + 40 * k, .5, {soft: .002}); hit('plank', .07 + a * .3, 460 - 30 * k, .35, {soft: .002}); if (k % 2) hit('stone', .13, 900, .25); thud(.02, 128, .4, .035); hiss(.01, .09, .2, {f: 1200, q: .6, gr: [90, .7]}); },
    cook(k){ const d = 1; hiss(0, d, .13, {t: 'b', f: [3400, d, 2800], q: .5, e: [0, .1, 1, .5, .6, d, 0], gr: [55, .6]}); for (let i = 0; i < 15; i++) drip(.05 + i * .058 + U(0, .03), U(170, 390), U(.2, .5), U(.016, .032), U(.6, 1.4)); if (k !== 1) hit('bowl', .42, 360, .3, {n: .2}); if (k === 1){ hit('bowl', .12, 330, .3); hit('bowl', .3, 345, .26); hit('bowl', .47, 335, .24); } if (k === 2) crackle(0, d, .5, 60, [1, d, .4]); },
    // everyone round the table: bowls, spoons, and a warm chord
    feed(k){ const L = [[57, 62, 66], [55, 59, 67], [59, 64, 67]][k]; for (let i = 0; i < 6; i++) hit('bowl', i * .11 + U(0, .05), U(390, 640), U(.22, .42), {n: .2, soft: .0018}); hit('plank', .2, 310, .35); L.forEach((m, i) => { glow(.3 + i * .05, m, .16, .22, .35, .8); pluck(.42 + i * .09, m + (i === 2 ? 12 : 0), .3, 1.4); }); },
    debt(k){ const a = [[62, 59], [64, 59], [62, 57]][k]; hit('log', 0, 250, .9, {soft: .004, ring: 1.3, n: .2}); hit('log', .2, 238, .7, {soft: .004, ring: 1.3, n: .2}); pluck(.46, a[0], .5, 1.3); pluck(.74, a[1], .55, 1.6); },
    young(k){ if (k === 0){ bleat(0, 480, .9, .34, {am: [12, .5]}); bleat(.42, 520, .7, .28, {am: [13, .5]}); } if (k === 1) moo(0, 235, 1, .62, {F: [[[400, .3, 720, .62, 520], 4, 1], [[1100, .62, 1000], 5, .5], [2500, 5, .12]]}); if (k === 2){ for (let i = 0; i < 6; i++) peep(i * .1 + U(0, .025), [2350, .4, 2750, 1, 2150], .4 + .1 * (i % 3), .07); } if (k === 3){ bleat(0, 440, 1, .4, {am: [11, .5]}); } const a = [[67, 74], [62, 71], [71, 76], [69, 74]][k]; pluck(.62, a[0], .2, 1); pluck(.74, a[1], .25, 1.1); },
    // a bell round a neck, going away over the hill
    lost(k){ const f = [640, 700, 590][k]; let t = 0; for (let i = 0; i < 5; i++){ bell('goat', t, f * U(.985, 1.015), .55 * Math.pow(.66, i), .8); t += U(.16, .24); } pluck(.55, [64, 62, 64][k], .3, 1.5); pluck(.85, [59, 57, 57][k], .34, 1.7); hiss(.2, 1.3, .07, {f: [500, .6, 850, 1.3, 420], e: [0, .5, 1, 1.3, 0]}); },
    // a new moon: a breath of wind, strings going up, a bell
    moon(k){ const L = [[50, 57, 62, 64, 69, 74], [43, 55, 62, 67, 69, 74], [52, 59, 64, 67, 71, 76]][k]; hiss(0, 1.9, .1, {f: [320, .8, 900, 1.9, 380], q: .7, e: [0, .7, 1, 1.9, 0]}); L.forEach((m, i) => pluck(.12 + i * .1, m, .3 + i * .03, 2)); bell('big', .78, hz([62, 67, 64][k]), .24, 2.4); bell('hand', .8, hz([86, 83, 88][k]), .05, 1.8); },
    // the bell over the valley twice, and the fire catches
    night(k){ const f = hz([62, 59, 57][k]); bell('big', 0, f, .6, 3.4); bell('big', [1.15, 1.3, 1.2][k], f, .5, 3.6); hiss(.5, 1.8, .1, {t: 'l', f: [200, .7, 520, 1.8, 300], e: [0, .6, 1, 1.8, 0]}); crackle(.6, 2, .4, 45, [0, .5, 1, 2, .3]); L3(k).forEach((m, i) => glow(1.35 + i * .06, m, .06, .5, .5, 1.2)); },
    home(k){ step(0, .5); step(.27, .55); if (k === 1) step(.13, .35); latch(.52, .65); creak(.62, .3, .1, [74, .15, 100, .3, 84]); hit('plank', .98, 290, .5, {soft: .003}); thud(.98, 120, .25, .04); crackle(1, .7, .25, 40, [0, .2, 1, .7, .3]); const a = [[57, 62, 66], [55, 62, 71], [59, 64, 67]][k]; a.forEach((m, i) => { pluck(1 + i * .1, m, .34, 1.7); glow(1 + i * .05, m, .06, .25, .3, .8); }); },
    bell(k){ const f = hz([67, 62, 64][k]); bell('big', 0, f, .7, 3); bell('big', .62, f, .1, 1.6); if (k === 2) bell('big', .95, f, .45, 2.8); },
    undo(k){ paper(0, .16, .45, [2400, .16, [900, 1100, 800][k]]); hit('plank', .13, [420, 390, 450][k], .4, {soft: .003, n: .34, ring: .7}); hit('plank', .2, [340, 315, 365][k], .3, {soft: .003, n: .26, ring: .7}); },
    order(k){ for (let i = 0; i < 5 - (k === 1 ? 1 : 0); i++) hit('coin', i * U(.045, .07), U(1750, 2500), .22, {soft: .0016, n: .2}); thud(.27, 135, .5, .04); hiss(.25, .1, .25, {f: 900, q: .6}); const a = [[67, 74], [62, 71], [69, 76]][k]; pluck(.34, a[0], .36, 1.1); pluck(.45, a[1], .42, 1.3); },
    tree(k){ const cut = t => { hiss(t, .1, .5, {f: [700, .1, 1700], q: .8, a: .03, gr: [80, .6]}); soil(t + .04, .16, .8, [0, .04, 1, .16, 0]); }; cut(0); if (k === 1) cut(.24); const t = k === 1 ? .52 : .32; thud(t, 128, .7, .045); thud(t + .17, 118, .55, .045); rustle(t + .1, .55, .45, [0, .14, 1, .27, .5, .36, .8, .55, 0]); if (k === 2) hit('log', .02, 260, .3); },
    hive(k){ const d = .95; for (let i = 0; i < 4; i++){ const f = U(196, 252), w = U(.02, .05); throat(i * .05, d - i * .05, {f: [f, .3, f * (1 + w), .6, f * (1 - w), d, f * 1.03], h: 24, tilt: .9, j: .03, n: .1, g: .3, am: [U(2.5, 5), .5, i * 1.7], e: [0, .22, 1, .6, .8, d - i * .05, 0], F: [[520, 2, 1], [1150, 3, .4]]}); } if (k !== 1) hit('plank', .02, 300, .3, {soft: .003}); if (k === 2) peep(.3, [420, .5, 640, 1, 380], .1, .4); },
    burn(k){ thud(0, 120, .5, .05); hiss(.02, 1.1, .5, {t: 'l', f: [240, .25, 850, 1.1, 320], e: [0, .2, 1, .5, .6, 1.1, 0], gr: [14, .5]}); crackle(.05, 1.05, 1, [120, 150, 95][k], [0, .15, 1, .6, .7, 1.05, .2]); if (k === 1) hit('log', .3, 280, .25); },
    star(k){ const L = [[76, 83], [74, 81], [79, 86]][k]; pluck(0, L[0], .3, 1, WIRE); bell('hand', 0, hz(L[0]), .22, 1); bell('hand', .13, hz(L[1]), .3, 1.5); pluck(.13, L[1] - 12, .3, 1.2, WIRE); },
    // the end: a bell, the hearth call on the whistle over strings and a long warm chord
    over(k){ const T = [[0, 57, .42], [.45, 62, .42], [.9, 64, .72], [1.65, 69, .3], [2, 66, 1.05], [3.1, k ? 71 : 64, .5], [3.65, k ? 69 : 66, .55], [4.25, 62, 1.5]].map(([t, m, d]) => ({t, m: m + 12, d, g: 1})); for (const [a, z] of [[0, 4], [4, 7], [7, 8]]) blow(T[a].t, T.slice(a, z).map(x => Object.assign({}, x, {t: x.t - T[a].t})), [2.05, 2.35, 1.7][a / 3 | 0], .42);
      [[0, [50, 57, 62, 66]], [.9, [43, 55, 59, 64]], [2, [47, 54, 62, 66]], [3.1, [45, 57, 62, 64]], [4.25, [38, 50, 57, 62, 66, 69, 74]]].forEach(([t, L], j) => { L.forEach((m, i) => pluck(t + (k && j < 4 ? [0, .3, .15, .45][i] : i * (j === 4 ? .085 : .05)), m, .34, j === 4 ? 2.4 : 1.6)); L.slice(-3).forEach((m, i) => glow(t + .02 * i, m, .07, .3, j === 4 ? .6 : .5, j === 4 ? 1.3 : .6)); }); bell('big', 0, hz(50), .3, 3); bell('big', 4.25, hz(62), .3, 2.4); bell('hand', 4.9, hz(86), .05, 1.6); },
    page(k){ paper(0, [.13, .16, .11, .14][k], .5, [[1300, .06, 3000, .13, 1800], [1800, .09, 3200, .16, 1500], [2600, .11, 1500], [1500, .14, 2800]][k]); paper([.12, .13, .1, .11][k], .07, .3, 2200); if (k % 2) thud(.15, 180, .12, .02); },
  };
  const L3 = k => [[55, 62, 67], [52, 59, 64], [50, 57, 62]][k];

  // the creatures heard under the music, further off. Same shape as LV
  const CALL = {
    thrush: [-37, 1, 30, .02], warbler: [-38.5, 1, 9, .03], lark: [-40, 1, 12, .02], cuckoo: [-39, 1, 2, 0], lamb: [-41, 1, 3, .04], pigeon: [-37, 1, 3, .02], hammer: [-40, 1, 3, .02], bee: [-41, 1, 3, .06],
    robin: [-38.5, 1, 30, .02], rook: [-39, 1, 4, .04], skein: [-39, 1, 2, .02], raven: [-38, 1, 3, .03], owl: [-35.5, 1, 4, .01], cricket: [-43, 1, 3, .02], moo: [-42, 1, 2, .05], pop: [-36, 0, 12, .1],
  };
  const FAUNA = {
    // two or three short figures, each said twice
    thrush(){ let t = 0; const n = 2 + Math.floor(R() * 2); for (let i = 0; i < n; i++){ const f = U(1750, 2500), sh = [[f, .5, f * 1.22, 1, f * .94], [f * 1.2, .4, f, 1, f * 1.1], [f, .3, f * .86, .7, f * 1.2, 1, f]][Math.floor(R() * 3)], d = U(.12, .22), m = 2 + (R() < .3 ? 1 : 0); for (let j = 0; j < m; j++){ peep(t, sh, .9, d); if (R() < .6) peep(t + d * .9, [f * 1.4, 1, f * 1.15], .4, .06); t += d + U(.07, .12); } t += U(.12, .24); } },
    warbler(){ let t = 0, f = U(3700, 4100); const n = 11 + Math.floor(R() * 4); for (let i = 0; i < n; i++){ const d = .055 + i * .004; peep(t, [f * 1.12, .5, f, 1, f * .93], .4 + .6 * Math.sin(Math.PI * (i + 1) / (n + 1)), d); t += d + .03; f *= .955; } },
    lark(){ let t = 0; while (t < 1.9){ const f = U(2500, 3900), n = 2 + Math.floor(R() * 5), d = U(.03, .055), up = U(.85, 1.2); for (let j = 0; j < n; j++){ peep(t, [f, 1, f * up], U(.5, .9), d); t += d + .014; } } },
    cuckoo(k){ for (let i = 0; i < 2 + k; i++){ coo(i * 1.15, .17, [hz(71) * .97, .05, hz(71), .17, hz(71) * .98], 1, [[640, 2, 1]]); coo(i * 1.15 + .29, .24, [hz(67), .24, hz(67) * .97], .9, [[560, 2, 1]]); } },
    lamb(k){ bleat(0, 430 + k * 40, 1, .5, {am: [10, .5]}); if (k === 1) bleat(.9, 300, .6, .7); },
    pigeon(k){ const f = 440 + k * 18; [[0, .22, .98, .7], [.3, .55, 1.06, 1], [.95, .38, 1, .8], [1.5, .2, .97, .6], [1.76, .22, .95, .55]].forEach(([t, d, q, g]) => coo(t, d, [f * q * .96, d * .4, f * q, d, f * q * .95], g, [[500, 2.4, 1], [980, 4, .12]])); },
    hammer(){ let t = 0; const f = U(3000, 3400); for (let i = 0; i < 7; i++){ peep(t, [f * .96, .5, f * 1.05, 1, f * .98], .5 + i * .07, .06); t += .1; } peep(t + .04, [f * .82, 1, f * .78], .8, .42); },
    bee(k){ const d = 1.5, f = 205 + k * 17; throat(0, d, {f: [f * .94, d * .5, f * 1.05, d, f * .9], h: 22, tilt: 1, j: .02, n: .05, g: 1, e: [0, d * .45, 1, d, 0], F: [[430, 1.6, 1], [900, 3, .4]]}); },
    robin(){ let t = 0; for (let i = 0; i < 4; i++){ const f = U(2300, 3500), d = U(.12, .3); peep(t, [f * U(.9, 1.1), .5, f, 1, f * U(.8, 1.15)], U(.6, 1), d); t += d + .02; if (R() < .55){ const q = U(3000, 3800); for (let j = 0; j < 4; j++){ peep(t, [q, 1, q * .9], .5, .035); t += .048; } } t += U(.03, .12); } },
    rook(k){ for (let i = 0; i < 2 + (k % 3); i++) throat(i * U(.42, .52), .26, {f: [330, .08, 370, .26, 290], h: 40, tilt: .3, j: .14, n: .7, sub: .4, g: 1, e: [0, .03, 1, .15, .8, .26, 0], F: [[[950, .1, 1250, .26, 900], 3.4, 1], [2000, 5, .3]]}); },
    skein(){ for (let i = 0; i < 9; i++) honk(i * .23 + U(0, .1), U(350, 520), .4 + .6 * Math.sin(Math.PI * (i + 1) / 10), U(.12, .19)); },
    raven(k){ for (let i = 0; i < 2 + (k & 1); i++) throat(i * .46, .3, {f: [165, .1, 190, .3, 150], h: 60, tilt: .3, j: .1, n: .45, sub: .5, g: 1, e: [0, .03, 1, .2, .8, .3, 0], F: [[[620, .1, 860, .3, 640], 3.5, 1], [1450, 4, .4]]}); },
    // hoo ... hu, huhuhu-hooo
    owl(k){ const o = (t, d, f, g, w) => coo(t, d, [f * .94, d * .3, f, d, f * .93], g, [[[f * 1.1, d, f], 1.6, 1], [f * 2.4, 4, .1]]) || w; if (k === 3){ throat(0, .22, {f: [820, .1, 1180, .22, 900], h: 8, tilt: 1.1, j: .02, n: .2, g: .6, e: [0, .04, 1, .22, 0], F: [[1300, 2, 1]]}); throat(.3, .26, {f: [900, .1, 1240, .26, 860], h: 8, tilt: 1.1, j: .02, n: .2, g: .5, e: [0, .04, 1, .26, 0], F: [[1300, 2, 1]]}); return; }
      const f = [415, 392, 440][k]; o(0, .55, f, .9); if (k !== 1) o(1.5, .12, f * .95, .4); for (let i = 0; i < 4; i++) o(1.95 + i * .13, .11, f * .97, .5 + i * .1); o(2.47, .85, f, 1); },
    cricket(k){ let t = 0; const f = 3300 + k * 180; while (t < 2.6){ for (let j = 0; j < 3; j++) peep(t + j * .036, [f, 1, f * 1.01], .8, .026); t += .3; } },
    moo(k){ moo(0, 118 + k * 12, 1, 1.4); },
    pop(k){ crackle(0, .3, .8, 40, [1, .3, 0]); hit('plank', .02, U(900, 1500), .4, {n: 1.6, ring: .4}); if (k & 1) hit('plank', .14, U(700, 1300), .25, {n: 1.6, ring: .4}); },
  };

  // how loud it seems: the loudest eighth of a second of what a phone's speaker lets through
  function loud(a, rate, n){ const k = 1 / (1 + PI2 * 250 / rate), w = Math.min(n, Math.round(.125 * rate)), q = Math.max(1, Math.round(.125 * rate)); let y = 0, z = 0, x1 = 0, y1 = 0, e = 0, best = 0; const E = new Float32Array(n); for (let i = 0; i < n; i++){ y = k * (y + a[i] - x1); x1 = a[i]; z = k * (z + y - y1); y1 = y; e += E[i] = z * z; if (i >= w) e -= E[i - w]; if (e > best) best = e; } return Math.sqrt(best / q); }
  // makes one version of an effect or a call, a piece at a time: every step takes the bench, works, and gives it back
  function* making(name, k){
    const call = own(CALL, name), [db] = call ? CALL[name] : LV[name], list = [], mine = {r: FXR, R: seeded(hash(name) + k * 7919), A: new Float32Array(FXR * 7)};
    const at = f => { const keep = [r, R, A, later]; r = mine.r; R = mine.R; A = mine.A; later = null; try { return f(); } finally { [r, R, A, later] = keep; } };
    at(() => { later = list; (call ? FAUNA : FX)[name](k); }); for (const [f, a] of list){ at(() => f(...a)); yield; }
    const a = mine.A; let n = a.length, pk = 0; for (let i = 0; i < n; i++){ const v = Math.abs(a[i]); if (v > pk) pk = v; } while (n > 400 && Math.abs(a[n - 1]) < pk * .0014) n--; n = Math.min(a.length, n + 160); yield;
    let h = 0, hx = 0, l = 0; const hk = Math.exp(-PI2 * 70 / FXR), lk = 1 - Math.exp(-PI2 * 8500 / FXR); for (let i = 0; i < n; i++){ h = hk * (h + a[i] - hx); hx = a[i]; l += lk * (h - l); a[i] = l; } yield;      // no rumble, no edge
    const out = new Float32Array(n), C = .3, fade = Math.min(n >> 2, 600), want = Math.pow(10, db / 20); let g = want / (loud(a, FXR, n) || 1); for (let pass = 0; pass < 2; pass++){ for (let i = 0; i < n; i++){ const x = a[i] * g; const v = Math.abs(x); out[i] = v < .2 ? x : Math.sign(x) * (.2 + C * Math.tanh((v - .2) / C)); } yield; if (!pass) g *= want / (loud(out, FXR, n) || 1); }      // the hardest edge of a blow is rounded off
    for (let i = 0; i < 48; i++) out[i] *= i / 48; for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade; return out;
  }
  const make = (name, k) => run(making(name, k));

  // ================= instruments that sing a whole line in one breath =================
  // These are written as generators so that a long one can be made a little at a time. notes: {t, d, m, g, cut: a flick from above, slide}
  const run = g => { for (;;){ const x = g.next(); if (x.done) return x.value; } };
  function contour(notes, sec, h, o){                        // pitch and breath every 2.5 ms
    const dt = .0025, n = Math.ceil(sec / dt) + 2, M = new Float32Array(n), G = new Float32Array(n); M.fill(notes.length ? notes[0].m : 60);
    notes.forEach((x, k) => { const a = Math.round(x.t / dt), b = Math.min(n, Math.round((x.t + x.d) / dt)), prev = notes[k - 1], nx = notes[k + 1], tied = prev && x.t - prev.t - prev.d < .03, on = nx && nx.t - x.t - x.d < .03, vd = o.vib * (.8 + h() * .5), vr = o.rate * (.94 + h() * .12), ph = h() * 6;
      for (let i = a; i < b; i++){ const u = (i - a) * dt, left = x.d - u; let m = x.m; if (x.slide) m -= x.slide * Math.exp(-u / .05); if (x.cut && u < .042) m += x.cut; const vv = Math.min(1, Math.max(0, (u - .22) / .4)) * (x.d > .45 ? 1 : 0); m += vd * vv * Math.sin(PI2 * vr * u + ph); M[i] = m;
        let e = tied ? 1 - o.tongue * Math.exp(-u / .02) : 1 - Math.exp(-u / o.rise); e *= .86 + .2 * Math.sin(Math.PI * Math.min(1, u / Math.max(.3, x.d))) + .05 * vv * Math.sin(PI2 * vr * u + ph + .6); if (!on) e *= Math.min(1, left / o.fall); G[i] = e * x.g; } });
    let y = M[0]; for (let i = 0; i < n; i++){ y += (M[i] - y) * o.glide; M[i] = y; } let z = 0; for (let i = 0; i < n; i++){ z += (G[i] - z) * .35; G[i] = z; } return {M, G, dt};
  }
  // a low whistle: nearly a pure note, with breath around it
  function* whistle(notes, sec, rate, h){
    const {M, G, dt} = contour(notes, sec, h, {vib: .16, rate: 4.9, tongue: .4, rise: .028, fall: .07, glide: .3}), n = Math.ceil(sec * rate), y = new Float32Array(n), S = Math.round(dt * rate); let x = 1, w = 0, s1 = 0, s2 = 0, e = 0, lp = 0;
    for (let i = 0, c = 0; i < n; i += S, c++){
      const f = hz(M[Math.min(c, M.length - 1)]), g1 = G[Math.min(c, G.length - 1)], a = Math.cos(PI2 * f / rate), b = Math.sin(PI2 * f / rate), Q = Math.tan(Math.PI * f / rate), k = .22, a1 = 1 / (1 + Q * (Q + k)), a2 = Q * a1, a3 = Q * a2, m = 1 / Math.hypot(x, w); x *= m; w *= m;
      for (let j = i, z = Math.min(n, i + S); j < z; j++){ const t = x * a - w * b; w = x * b + w * a; x = t; e += (g1 - e) * .02; const q = h() * 2 - 1, v3 = q - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; lp += .3 * (q - lp);
        y[j] = e * (w + (.1 + .16 * e) * 2 * w * x + (.02 + .07 * e * e) * w * (3 - 4 * w * w)) + e * (v1 * k * .5 + (q - lp) * .012); }
      if (!(c & 15)) yield;
    } return y;
  }
  // a fiddle played softly near the fingerboard: a sawtooth through a wooden body that opens as the bow leans in
  function* fiddle(notes, sec, rate, h){
    const {M, G, dt} = contour(notes, sec, h, {vib: .2, rate: 5.4, tongue: .22, rise: .07, fall: .12, glide: .16}), n = Math.ceil(sec * rate), y = new Float32Array(n), S = Math.round(dt * rate); let p = 0, e = 0;
    const B = [[285, 5, .55], [470, 6, .6], [1050, 3, .35], [2300, 3, .1]].map(([f, q, g]) => { const T = Math.tan(Math.PI * f / rate), k = 1 / q, a1 = 1 / (1 + T * (T + k)); return {k, g, a1, a2: T * a1, a3: T * T * a1, s1: 0, s2: 0}; }); let c1 = 0, c2 = 0;
    for (let i = 0, c = 0; i < n; i += S, c++){
      const f = hz(M[Math.min(c, M.length - 1)]) * (1 + (h() - .5) * .003), g1 = G[Math.min(c, G.length - 1)], d = f / rate, T = Math.tan(Math.PI * (650 + 1900 * g1 * g1) / rate), k = 1.3, a1 = 1 / (1 + T * (T + k)), a2 = T * a1, a3 = T * a2;
      for (let j = i, z = Math.min(n, i + S); j < z; j++){ p += d; if (p >= 1) p -= 1; let v = 2 * p - 1; if (p < d){ const t = p / d; v -= t + t - t * t - 1; } else if (p > 1 - d){ const t = (p - 1) / d; v -= t * t + t + t + 1; } e += (g1 - e) * .02; v = v * .6 + (h() * 2 - 1) * .07 * (.4 + p);
        const v3 = v - c2, v1 = a1 * c1 + a2 * v3, v2 = c2 + a2 * c1 + a3 * v3; c1 = 2 * v1 - c1; c2 = 2 * v2 - c2; let o = v2 * .4; for (const b of B){ const w3 = v2 - b.s2, w1 = b.a1 * b.s1 + b.a2 * w3, w2 = b.s2 + b.a2 * b.s1 + b.a3 * w3; b.s1 = 2 * w1 - b.s1; b.s2 = 2 * w2 - b.s2; o += w1 * b.k * b.g; } y[j] = o * e; }
      if (!(c & 7)) yield;
    } return y;
  }
  // a few bows holding a chord: every harmonic is a small crowd of neighbouring pitches, so it shimmers and loops without a seam. Left and right in one go
  const PADN = 65536;
  function* pad(notes, rate, h){
    const N = PADN, re = new Float64Array(N), im = new Float64Array(N), body = f => .3 + .7 * Math.exp(-Math.pow((f - 330) / 240, 2)) + .55 * Math.exp(-Math.pow((f - 620) / 260, 2)) + .3 * Math.exp(-Math.pow((f - 1250) / 420, 2));
    for (const m of notes){ const f0 = hz(m); for (let k = 1; k < 24; k++){ const f = f0 * k; if (f > 4200) break; const a = Math.pow(k, -1.15) * body(f) * Math.exp(-f / 2600), c = f * N / rate, w = Math.max(1.1, f * .0062 * Math.pow(k, -.25) * N / rate), lo = Math.max(1, Math.floor(c - w * 2.4)), hi = Math.min(N / 2 - 1, Math.ceil(c + w * 2.4));
        for (let b = lo; b <= hi; b++){ const g = a * Math.exp(-Math.pow((b - c) / w, 2)) / Math.sqrt(w), p = h() * PI2, q = p + (h() - .5) * 3.6, lr = g * Math.cos(p), li = g * Math.sin(p), rr = g * Math.cos(q), ri = g * Math.sin(q); re[b] += lr - ri; im[b] += li + rr; re[N - b] += lr + ri; im[N - b] += rr - li; } } yield; }
    for (let i = 1, j = 0; i < N; i++){ let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j){ let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } } yield;
    for (let s = 2; s <= N; s <<= 1){ const half = s >> 1, a = PI2 / s, wc = Math.cos(a), ws = Math.sin(a); for (let i = 0; i < N; i += s){ let c = 1, d = 0; for (let k = i; k < i + half; k++){ const j = k + half, x = re[j] * c - im[j] * d, y = re[j] * d + im[j] * c; re[j] = re[k] - x; im[j] = im[k] - y; re[k] += x; im[k] += y; const z = c * wc - d * ws; d = c * ws + d * wc; c = z; } if (!((i + s) & 16383)) yield; } }
    const L = new Float32Array(N), Q = new Float32Array(N); let e = 0; for (let i = 0; i < N; i++) e += re[i] * re[i] + im[i] * im[i]; const g = .1 / Math.sqrt(e / N / 2 || 1); for (let i = 0; i < N; i++){ L[i] = re[i] * g; Q[i] = im[i] * g; } return [L, Q];
  }
  // a frame drum with a slack skin: 0 the middle, 1 the edge, 2 a brush of the hand
  function drum(k, take){ const keep = [r, R, A]; r = MUR; R = seeded(4100 + k * 31 + take); A = new Float32Array(Math.round(r * .7)); try { const j = U(.97, 1.03);
      if (k === 0){ ring(0, 84 * j, 1, .13, .004, .35); ring(0, 134 * j, .5, .08, .003, .2); ring(0, 186 * j, .4, .06, .003); ring(0, 262 * j, .28, .045, .002); hiss(0, .05, .4, {t: 'l', f: [900, .05, 300], a: .004}); }
      if (k === 1){ ring(0, 236 * j, .45, .05, .0016); ring(0, 372 * j, .4, .04, .0014); ring(0, 540 * j, .25, .026, .0012); hiss(0, .04, .4, {f: 1500, q: .7, a: .003}); }
      if (k === 2) hiss(0, .22, .5, {f: [900, .1, 1500, .22, 1100], q: .6, e: [0, .08, 1, .22, 0], gr: [110, .5]}); const n = A.length; for (let i = 0; i < 400; i++) A[n - 1 - i] *= i / 400; return A; } finally { [r, R, A] = keep; } }

  // the beck, the wind and the fire: long loops whose end runs into their start
  function* loop(kind){
    const rate = MUR, sec = {beck: 7.3, wind: 12.1, fire: 9.7}[kind], N = Math.round(sec * rate), h = seeded(hash(kind)), out = [new Float32Array(N), new Float32Array(N)], keep = rate;
    const lfo = n => { const a = [n, n + 1, 2 * n - 1, 3 * n + 2].map(k => [k, h() * 6.3, .3 + h()]), s = a.reduce((x, y) => x + y[2], 0); return i => a.reduce((x, y) => x + y[2] * Math.sin(PI2 * y[0] * i / N + y[1]), 0) / s; };      // whole waves only
    for (let ch = 0; ch < 2; ch++){ const o = out[ch], bands = {beck: [[480, 1.1, .2, 4], [1050, 1.3, .15, 7], [2300, .9, .05, 11]], wind: [[330, 1.6, 1, 1], [640, 2.2, .34, 1]], fire: [[240, .7, .2, 2], [560, .8, .07, 5]]}[kind];
      for (const [f, q, g, sp] of bands){ const F = lfo(sp), V = lfo(sp), k = 1 / q; let s1 = 0, s2 = 0, a1 = 0, a2 = 0, a3 = 0, v = 0; const noise = new Float32Array(N); for (let i = 0; i < N; i++) noise[i] = h() * 2 - 1; yield; const lead = 9600;
        for (let j = -lead; j < N; j++){ const i = j < 0 ? j + N : j; if (!(j & 63)){ const G = Math.tan(Math.PI * f * Math.pow(2, F(i) * (kind === 'wind' ? .75 : .25)) / rate); a1 = 1 / (1 + G * (G + k)); a2 = G * a1; a3 = G * a2; v = Math.pow(1 + V(i) * (kind === 'fire' ? .3 : .85), 1.5); if (!(j & 8191)) yield; } const x = noise[i], v3 = x - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; if (j >= 0) o[i] += v1 * k * v * g; } } }
    const drop = (t, f, g, tau, rise, p) => { let i = Math.floor(t * rate), a = 0, e = g; const q = Math.exp(-1 / (tau * rate)), n = Math.ceil(tau * rate * 5), l = Math.cos(p * 1.57), m = Math.sin(p * 1.57); for (let j = 0; j < n; j++){ a += PI2 * f * (1 + rise * j / n) / rate; const v = Math.sin(a) * e * Math.min(1, j / 30); e *= q; if (i >= N) i -= N; out[0][i] += v * l; out[1][i] += v * m; i++; } };
    if (kind === 'beck') { let at = 0; for (let i = 0; i < 1000; i++){ if (h() < .16) at = h() * sec; else at += .004 + h() * .05; const f = 360 * Math.pow(6, Math.pow(h(), 1.4)); drop(at % sec, f, (.06 + .5 * Math.pow(h(), 3)) * Math.sqrt(500 / f), .005 + 7 / f * h(), .15 + h() * .8, .15 + h() * .7); if (!(i % 60)) yield; } }      // they come in runs, as water does over a stone
    if (kind === 'fire') for (let i = 0; i < 260; i++){ drop(h() * sec, 450 * Math.pow(6, h()), .03 + .9 * Math.pow(h(), 8), .0012 + .003 * h(), 0, .2 + h() * .6); if (!(i % 60)) yield; }
    let e = 0; for (let i = 0; i < N; i++) e += out[0][i] * out[0][i] + out[1][i] * out[1][i]; const g = .1 / Math.sqrt(e / N / 2); for (let ch = 0; ch < 2; ch++) for (let i = 0; i < N; i++) out[ch][i] *= g; return out;
  }

  // ================= the music: tunes written for Hearthfold, arranged afresh every time =================
  // A tune is four short phrases (a to d) of four bars. Notes: step of the scale, octave marks (' up, , down), dot, length in eighths; '-' is a rest.
  // Under each bar a chord, two when joined by '+'. say: which phrases may follow each other. lead: who plays the tune, and how often.
  // All scales share D E G A B, and neighbours differ by one note at most, so any piece can fade into any other.
  const ION = [0, 2, 4, 5, 7, 9, 11], LYD = [0, 2, 4, 6, 7, 9, 11], MIX = [0, 2, 4, 5, 7, 9, 10], DOR = [0, 2, 3, 5, 7, 9, 10], AEO = [0, 2, 3, 5, 7, 8, 10];
  const TUNE = {
    // the hearth: the call that opens a (down a fourth, home, a step, a leap) comes back at the end of a game
    home: {key: 62, mode: ION, bar: 8, dark: 0.3, beat: 2, tick: .37, lv: 1, say: ['ab', 'cb', 'cd', 'ad'], lead: {whistle: 3, harp: 3, fiddle: 2}, drum: .15, bells: .12, bright: 1, acc: ['roll8', 'walk8', 'spread8'], P: {
      a: ['5,.2 1.2 2.3 5.1 | 3.6 2.2 | 6,.3 1.1 2.2 4.2 | 2.8', 'D Bm G A'],
      b: ['5,.2 1.2 2.3 5.1 | 6.4 5.2 3.2 | 4.3 3.1 2.2 6,.2 | 1.8', 'D G Em+A D'],
      c: ["1'.3 7.1 6.2 5.2 | 6.3 5.1 3.4 | 2.2 1.2 5.3 6.1 | 5.8", 'Bm G+D Em A'],
      d: ["1'.2 2'.2 6.4 | 5.2 6.2 3.4 | 2.3 4.1 3.2 6,.2 | 1.8", 'G D Em+A D']}},
    // a light six-eight with the raised fourth of early mornings
    spring: {key: 67, mode: LYD, bar: 6, dark: 0.2, beat: 3, tick: .265, lv: 1, say: ['ab', 'cb', 'dc', 'ac', 'db'], lead: {whistle: 4, harp: 3, wire: 1}, drum: .55, bells: .14, bright: 1.25, acc: ['lilt6', 'roll6', 'rock6'], P: {
      a: ['1.2 2.1 5.3 | 3.2 2.1 3.3 | 6.2 5.1 2.2 3.1 | 2.6', 'G Em A D'],
      b: ['1.2 2.1 5.3 | 3.2 6.1 5.3 | 6.2 5.1 4.2 2.1 | 1.6', 'G Em A G'],
      c: ["1'.2 7.1 5.3 | 6.2 3.1 5.3 | 4.2 5.1 6.2 2.1 | 3.6", 'G Em A Em'],
      d: ["2.1 3.1 5.1 6.3 | 5.2 3.1 2.3 | 3.1 5.1 6.1 1'.3 | 7.2 5.1 6.3", 'A D Em D']}},
    // slow and wide, with the flat seventh of a hot afternoon
    summer: {key: 62, mode: MIX, bar: 8, dark: 0.4, beat: 2, tick: .35, lv: 1, say: ['ab', 'cb', 'ad', 'cd', 'db'], lead: {harp: 3, whistle: 3, fiddle: 2}, drum: .45, bells: .06, bright: 1, acc: ['sway8', 'walk8', 'roll8'], P: {
      a: ['1.3 5.3 4.2 | 3.3 1.5 | 7,.2 1.2 2.3 3.1 | 1.2 5,.6', 'D+G D C G'],
      b: ['5.3 6.3 7.2 | 6.2 5.2 3.4 | 4.3 3.1 2.2 7,.2 | 1.8', 'D G+D C D'],
      c: ["1'.4 6.2 7.2 | 5.6 3.2 | 4.2 5.2 6.3 4.1 | 5.8", 'G+C D C Am'],
      d: ['-.2 6.2 5.2 4.2 | 5.2 4.2 2.4 | -.2 7,.2 2.2 4.2 | 3.5 1.3', 'G Em C D']}},
    // three in a bar, the fiddle's season
    autumn: {key: 69, mode: DOR, bar: 6, dark: 0.7, beat: 2, tick: .35, lv: 1, say: ['ab', 'cb', 'cd', 'ad', 'db'], lead: {fiddle: 4, harp: 2, whistle: 2}, drum: .3, bells: .05, bright: .85, acc: ['waltz6', 'roll6', 'low6'], P: {
      a: ['1.3 3.1 2.2 | 1.2 5,.4 | 6,.3 1.1 3.2 | 2.6', 'Am+Em Am D Em'],
      b: ['1.2 3.1 4.1 5.2 | 6.2 4.1 5.3 | 2.2 4.1 3.1 7,.2 | 1.6', 'Am D G Am'],
      c: ['5.3 6.1 5.2 | 4.2 2.4 | 3.3 4.1 3.2 | 2.2 7,.4', 'Am G C G'],
      d: ['7.3 5.3 | 6.2 5.1 4.1 3.2 | 4.3 2.3 | 1.6', 'C D G Am']}},
    // very little, slowly: wire strings and small bells in the frost
    winter: {key: 64, mode: AEO, bar: 8, dark: 0.5, beat: 2, tick: .43, lv: 1, say: ['ab', 'cd', 'cb', 'ad'], lead: {wire: 4, whistle: 2, fiddle: 1}, drum: 0, bells: .34, bright: 1.1, acc: ['still8', 'walk8', 'spread8'], P: {
      a: ['5,.4 3.4 | 2.3 1.1 4.4 | 3.4 7,.4 | 1.8', 'Em D G Em'],
      b: ["5.4 1'.2 7.2 | 5.6 4.2 | 6.4 5.2 3.2 | 4.8", 'Em G C D'],
      c: ['3.4 5.4 | 2.6 1.2 | 7,.4 2.4 | 5,.8', 'G D Bm Em'],
      d: ['-.4 7.4 | 6.3 5.1 4.4 | -.4 3.2 4.2 | 1.8', 'G Am C Em']}},
    // by the fire, everyone fed: low strings in three
    night: {key: 67, mode: ION, bar: 6, dark: 0.8, beat: 2, tick: .41, lv: 1, say: ['ab', 'cb', 'cd', 'ad'], lead: {harp: 4, fiddle: 3, whistle: 1}, drum: 0, bells: .06, bright: .7, acc: ['waltz6', 'low6', 'roll6'], P: {
      a: ['3.3 2.1 5,.2 | 1.4 2.2 | 3.2 4.1 3.1 6,.2 | 2.6', 'G Em C D'],
      b: ['3.3 2.1 5,.2 | 1.4 3.2 | 5.2 4.1 2.1 6,.2 | 1.6', 'G Em Am+D G'],
      c: ['5.4 6.2 | 5.2 3.4 | 4.3 3.1 2.2 | 3.6', 'C G Am Em'],
      d: ['6.3 5.1 4.2 | 3.4 5,.2 | 6,.2 1.2 2.2 | 1.6', 'C G Am G']}},
    // the year is over: the hearth tune, broad, with everybody in, then quieter and quieter
    over: {key: 62, mode: ION, bar: 8, dark: 0.3, beat: 2, tick: .41, lv: 1, say: ['ab', 'cd', 'ed', 'eb'], lead: {whistle: 3, fiddle: 3, harp: 3}, drum: .2, bells: .16, bright: 1, full: true, acc: ['roll8', 'spread8', 'walk8'], P: {
      e: ["-.2 3.2 5.2 1'.2 | 7.3 6.1 5.4 | -.2 6.2 4.2 2.2 | 3.6 2.2", 'D A G A']}},
  };
  TUNE.over.P = Object.assign({}, TUNE.home.P, TUNE.over.P);
  const PC = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
  const chordOf = s => { const m = /^([A-G])(#?)(m?)$/.exec(s), root = PC[m[1]] + (m[2] ? 1 : 0); return {root, third: m[3] ? 3 : 4, pcs: [root % 12, (root + (m[3] ? 3 : 4)) % 12, (root + 7) % 12]}; };
  const above = (pc, lo) => lo + ((pc - lo) % 12 + 12) % 12;
  const voicing = c => { const b = above(c.root, 48), f = b + 7, t = b + 12 + c.third; return t > 75 ? [b, f, t - 12] : [b, f, t]; };      // open: root, fifth, and the third on top
  const harpNotes = c => { const b = above(c.root, 40), n = [b, b + 7, b + 12, b + 12 + c.third, b + 19, b + 24, b + 24 + c.third]; return n; };
  // [eighth, which string of the chord, how strong]
  const ACC = {
    roll8: [[0, 0, 1], [1, 1, .5], [2, 2, .6], [3, 3, .7], [4, 4, .6], [6, 3, .5], [7, 2, .4]], walk8: [[0, 0, 1], [2, 2, .6], [4, 1, .75], [6, 3, .6]], spread8: [[0, 0, 1], [.35, 2, .6], [.7, 3, .6], [1.05, 4, .6], [4, 1, .55], [6, 5, .35]],
    sway8: [[0, 0, 1], [3, 2, .6], [4, 1, .6], [6, 3, .6], [7, 4, .4]], still8: [[0, 0, 1], [.3, 2, .55], [.6, 4, .5], [4, 3, .4]],
    lilt6: [[0, 0, 1], [2, 3, .6], [3, 1, .7], [5, 2, .5]], roll6: [[0, 0, 1], [1, 2, .5], [2, 3, .6], [3, 4, .7], [4, 3, .5], [5, 2, .5]], rock6: [[0, 0, 1], [2, 2, .5], [3, 3, .7], [4, 4, .4], [5, 3, .45]],
    waltz6: [[0, 0, 1], [2, 2, .55], [4, 3, .55]], low6: [[0, 0, 1], [.3, 1, .5], [3, 2, .55], [4, 3, .5]],
  };
  const BEAT = {8: [[[0, 0, 1], [3, 1, .4], [4, 0, .6], [6, 1, .5]], [[0, 0, 1], [2, 2, .5], [4, 1, .5], [6, 2, .5]], [[0, 0, .9], [4, 2, .6], [7, 1, .3]]], 6: [[[0, 0, 1], [2, 1, .35], [3, 0, .55], [5, 1, .4]], [[0, 0, 1], [3, 2, .6], [5, 1, .35]], [[0, 0, .9], [4, 1, .4]]]};
  function parse(q, name){                                   // a phrase as notes {at, len, m} in eighths, and its chords {at, len, c}
    const [mel, ch] = q.P[name], notes = [], chords = []; let t = 0; for (const w of mel.split(/[\s|]+/)){ if (!w) continue; const m = /^(\d|-)([',]*)\.(\d+)$/.exec(w), len = +m[3]; if (m[1] !== '-') notes.push({at: t, len, d: +m[1] - 1 + (m[2].split("'").length - 1) * 7 - (m[2].split(',').length - 1) * 7}); t += len; }
    ch.split(' ').forEach((b, i) => { const L = b.split('+'), n = q.bar / L.length; L.forEach((c, j) => chords.push({at: i * q.bar + j * n, len: n, c: chordOf(c), name: c})); }); return {notes, chords, len: t, bars: t / q.bar};
  }
  const pitch = (q, d) => { const o = Math.floor(d / 7); return q.key + 12 * o + q.mode[d - 7 * o]; };
  const draw = (h, W) => { const K = Object.keys(W); let s = 0; for (const k of K) s += W[k]; s *= h(); for (const k of K){ s -= W[k]; if (s <= 0) return k; } return K[0]; };

  // One piece being played. It writes itself a section ahead: S.ev holds what is still to sound, S.grid where the beats fall.
  function piece(name, t0, seed){
    const q = TUNE[name], h = seeded(seed), S = {name, q, t0, next: t0, ev: [], grid: [], n: 0, bars: 0, energy: q.full ? 3 : 1, last: '', lead: '', acc: ''}, H = (a, b) => a + h() * (b - a);
    const add = (t, inst, o) => S.ev.push(Object.assign({t: Math.max(t0, t), inst}, o));
    // lays out bars from time t; returns the time of every eighth
    function lay(bars, slow){ const T = [], tk = q.tick * (1 + .018 * Math.sin(S.n * 1.7 + seed % 7)), n = bars * q.bar; let t = S.next; for (let i = 0; i <= n; i++){ T.push(t); const end = n - i; t += tk * (slow && end <= q.bar / 2 ? 1.05 : 1); } for (let b = 0; b < bars; b++) S.grid.push({t: T[b * q.bar], bar: S.bars + b, beats: Array.from({length: q.bar / q.beat}, (_, k) => T[b * q.bar + k * q.beat])}); S.bars += bars; S.next = T[n]; T.at = x => { const i = Math.min(n - 1, Math.max(0, Math.floor(x))); return T[i] + (x - i) * (T[i + 1] - T[i]); }; return T; }
    function under(chords, T, o){                            // strings, bows, drum and bells under a tune
      for (const c of chords){ const v = voicing(c.c), H7 = harpNotes(c.c), a = T.at(c.at), z = T.at(c.at + c.len);
        if (o.pad) add(a - .12, 'pad', {key: v.join('.'), notes: v, d: z - a + .3, g: .8 * o.pad});
        if (o.acc){ const half = c.len < q.bar, from = c.at % q.bar, inBar = ACC[o.acc].filter(x => half ? x[0] < c.len : true); for (const [e, i, g] of inBar) if (i === 0 || h() < .93) add(T.at(c.at + e) + H(0, .014), 'harp', {m: H7[Math.min(H7.length - 1, i + (h() < .1 && i > 1 ? 1 : 0))], g: .5 * g * o.lv * H(.85, 1.05), p: (i - 2) * .12, d: i ? 1.7 : 2.6}); }
        else if (o.bass) add(a + H(0, .01), 'harp', {m: H7[0], g: .5 * o.bass, d: 2.8, p: 0});
        if (h() < q.bells * (o.quiet ? 1.6 : 1)) add(T.at(c.at + (h() < .5 ? 0 : q.beat)) + .02, 'bell', {m: above(c.c.pcs[h() < .6 ? 2 : 0], 79), g: H(.35, .7), p: H(-.5, .5)});
        if (o.drum && c.at % q.bar === 0) for (const [e, k, g] of o.drum) if (k === 0 || h() < .85) add(T.at(c.at + e) + H(0, .008), 'drum', {k, take: Math.floor(h() * 3), g: g * .8 * H(.8, 1.05), p: .08}); }
    }
    // a small change here and there: long notes get a neighbour, short ones go missing, a leap is filled in
    function vary(notes, much){ const out = []; notes.forEach((x, i) => { const y = notes[i + 1]; let {at, len, d} = x; if (len >= 4 && h() < .34 * much){ const a = len >= 6 ? 3 : 2; out.push({at, len: a, d}, {at: at + a, len: 1, d: d + (h() < .6 ? 1 : -1)}, {at: at + a + 1, len: len - a - 1, d}); return; }
        if (len === 1 && i && h() < .22 * much && out.length){ out[out.length - 1].len += 1; return; } if (len === 2 && y && y.at === at + len && Math.abs(y.d - d) === 2 && h() < .3 * much){ out.push({at, len: 1, d}, {at: at + 1, len: 1, d: (d + y.d) / 2}); return; }
        if (len === 3 && y && h() < .16 * much){ out.push({at, len: 2, d}, {at: at + 2, len: 1, d: d + (y.d > d ? 1 : y.d < d ? -1 : 0)}); return; } out.push({at, len, d}); }); return out; }
    const low = m => m > 88 ? m - 12 : m;
    function sing(who, notes, T, o){                         // the tune, by one instrument
      const all = notes.map(x => x.m == null ? pitch(q, x.d) : x.m), hiM = Math.max(...all), oct = o.oct != null ? o.oct : who === 'whistle' ? (hiM <= 72 ? 12 : 0) : who === 'fiddle' ? (hiM > 77 || h() < q.dark ? -12 : 0) : hiM <= 74 && h() < .4 ? 12 : 0, N = notes.map(x => ({at: x.at, len: x.len, m: low((x.m == null ? pitch(q, x.d) : x.m) + oct)}));
      if (who === 'harp' || who === 'wire'){ for (const x of N){ const a = T.at(x.at) + H(0, .016), z = T.at(x.at + x.len), g = .62 * o.lv * H(.85, 1.05) * (x.at % q.bar === 0 ? 1.08 : .96); add(a, who, {m: x.m, g, p: .1, d: Math.min(2.6, z - a + 1), lead: 1}); if (x.len >= 4 && h() < .3) add(a + .07, who, {m: low(x.m + (h() < .5 ? 12 : -12)), g: g * .35, p: .3, d: 1.6}); if (o.grace && x.len >= 3 && h() < .22) add(a - .07, who, {m: x.m + (h() < .5 ? 2 : -3) , g: g * .3, p: .1, d: .5, near: x.m}); } return; }
      // a breath every two bars or so, and at rests
      const L = []; let cur = null; for (const x of N){ const gap = cur && x.at > cur.end + .01; if (!cur || gap || (x.at - cur.at >= q.bar * 2 - .01 && x.at % q.bar === 0)){ cur = {at: x.at, end: 0, n: []}; L.push(cur); } cur.n.push(x); cur.end = x.at + x.len; }
      for (const p of L){ const t = T.at(p.at), key = who + ':' + Math.floor(h() * 1e9), list = p.n.map((x, i) => { const a = T.at(x.at) - t, z = T.at(x.at + x.len) - t, last = i === p.n.length - 1, up = i && Math.abs(x.m - p.n[i - 1].m) < .1; return {t: a, d: z - a - (last ? .11 : up ? .035 : 0), m: x.m, g: (x.at % q.bar === 0 ? 1 : .9) * H(.93, 1.03), cut: who === 'whistle' && x.len >= 2 && i && h() < .2 ? 2 + (h() < .5 ? 1 : 0) : 0, slide: x.len >= 3 && h() < .3 ? H(.5, 1.2) : 0}; });
        add(t + H(0, .012), who, {key, list, d: T.at(p.end) - t + .15, g: o.lv, p: who === 'fiddle' ? -.14 : .12}); }
    }
    function harmony(notes, chords){ return notes.filter(x => x.len >= 2).map(x => { const c = chords.find(c => x.at >= c.at && x.at < c.at + c.len) || chords[0], m = pitch(q, x.d); let b = m - 3; while (!c.c.pcs.includes(((b % 12) + 12) % 12)) b--; return {at: x.at, len: x.len, m: b}; }); }
    S.section = () => {
      const i = S.n++, e = S.energy;
      if (i === 0){ const p = parse(q, q.say[0][0]), T = lay(2), ch = p.chords.filter(c => c.at < q.bar * 2); under(ch, T, {pad: 1, acc: h() < .6 ? q.acc[0] : null, bass: 1, lv: .75, quiet: true}); return; }
      if (S.rest){ S.rest = 0; const p = parse(q, S.last[1] || 'a'), n = h() < .5 ? 2 : 4, T = lay(n), ch = p.chords.filter(c => c.at < q.bar * n); under(ch, T, {pad: 1, acc: h() < .75 ? q.acc[Math.floor(h() * q.acc.length)] : null, bass: .9, lv: .7, quiet: true});
        if (h() < .5){ const w = draw(h, {harp: 2, wire: 1}), f = p.notes.slice(0, 3 + Math.floor(h() * 2)); sing(w, f.filter(x => x.at + x.len <= n * q.bar), T, {lv: .55, oct: h() < .4 ? 12 : 0}); } S.energy = Math.min(3, Math.max(0, S.energy + (h() < .6 ? 1 : -1))); return; }
      let v = S.last; const L = q.say; if (q.full && i === 1) v = L[0]; else if (q.full && i === 2) v = L[1]; else while (v === S.last) v = L[Math.floor(h() * L.length)]; S.last = v;
      let who = S.lead; for (let k = 0; k < 6 && who === S.lead; k++) who = draw(h, q.lead); S.lead = who; let acc = S.acc; while (acc === S.acc) acc = q.acc[Math.floor(h() * q.acc.length)]; S.acc = acc;
      const lv = [.82, .92, 1, 1.05][e] * (q.full && i > 4 ? .85 : 1), dr = e >= 2 && h() < q.drum + (e - 2) * .25 ? BEAT[q.bar][Math.floor(h() * 3)] : null, second = e >= 2 && h() < .3 + e * .12 ? (who === 'fiddle' ? 'whistle' : who === 'whistle' ? 'fiddle' : null) : null, plucked = who === 'harp' || who === 'wire';
      const ps = [...v].map(x => parse(q, x)), T = lay(ps[0].bars + ps[1].bars, true); let at = 0; ps.forEach((p, j) => { const N = vary(p.notes, j ? 1 : .7).map(x => Object.assign(x, {at: x.at + at})), C = p.chords.map(c => Object.assign({}, c, {at: c.at + at})), thin = e === 0 || (plucked && h() < .5);
        under(C, T, {pad: e === 0 ? .7 : plucked ? .85 : 1, acc: thin ? (e === 0 ? null : q.acc.find(a => /walk|waltz|still|lilt/.test(a)) || acc) : acc, bass: 1, lv: plucked ? .72 : .9, drum: dr && (j || h() < .6) ? dr : null});
        sing(who, N, T, {lv, grace: true}); if (second && j) sing(second, harmony(N, C), T, {lv: .5, oct: second === 'whistle' ? 12 : 0}); else if (plucked && e === 3 && j) sing('whistle', N, T, {lv: .5});
        const end = N[N.length - 1]; if (end.len >= 5 && h() < .4){ const f = p.notes.slice(0, 3), s = f[0].at, w = who === 'wire' ? 'harp' : 'wire', f2 = f.map(x => ({at: end.at + 2 + Math.min(end.len - 3, (x.at - s) * .5), len: 1, m: null, d: x.d})); const cc = C[C.length - 1].c.pcs; f2.forEach(x => { let m = pitch(q, x.d) + 12; while (!cc.includes(m % 12)) m--; x.m = m; }); sing(w, f2, T, {lv: .32, oct: 0}); }
        at += p.len; });
      S.rest = h() < .5 ? 1 : 0; S.energy = Math.min(3, Math.max(0, e + (h() < .45 ? 1 : h() < .7 ? -1 : 0))); if (q.full && i > 3) S.energy = Math.min(2, S.energy);
    };
    S.compose = until => { while (S.next < until) S.section(); };
    // the next bar line, if it is near enough, or else the next beat
    S.beatAfter = (t, far) => { S.compose(t + 12); let b = null; for (const g of S.grid){ if (g.t >= t && g.t <= t + far) return {t: g.t, beat: q.beat * q.tick, bar: true}; if (!b) for (const x of g.beats) if (x >= t){ b = x; break; } } return {t: b == null ? t : b, beat: q.beat * q.tick, bar: false}; };
    S.compose(t0 + .1); return S;
  }

  // ================= what is made is kept for a while =================
  const store = new Map(); let bytes = 0; const LIMIT = 24e6;      // finished buffers, oldest first
  function keepIt(key, chans, rate){ const c = maker(); if (!c) return null; const n = chans[0].length, b = c.createBuffer(chans.length, n, rate); chans.forEach((a, i) => b.getChannelData(i).set(a)); store.set(key, b); bytes += n * chans.length * 4; for (const [k, x] of store){ if (bytes <= LIMIT || k === key) break; store.delete(k); bytes -= x.length * x.numberOfChannels * 4; } return b; }
  function kept(key){ const b = store.get(key); if (b){ store.delete(key); store.set(key, b); } return b || null; }
  let ctx = null, K = null, off = null, alive = 0; const maker = () => ctx || off;
  // what an event needs: a key, and a generator that makes it
  const RN = {harp: HARP, wire: WIRE}, SEC = {harp: 2.9, wire: 3.4};
  function need(e){ const i = e.inst;
    if (i === 'harp' || i === 'wire'){ const m = Math.round(e.m / 3) * 3; return {key: i + m, rate: Math.pow(2, (e.m - m) / 12), gen: function*(){ const w = R; R = seeded(m * 13 + 5); try { const f = hz(m), low = f < 130, y = string(f, Math.min(SEC[i], low ? 3.4 : 2.9), Object.assign({}, RN[i], low ? {damp: 40, pos: .2, t60: 2.6} : null), MUR); if (i === 'wire'){ const z = string(f * 1.0013, Math.min(SEC[i], 2.9), RN[i], MUR); for (let j = 0; j < z.length; j++) y[j] = y[j] * .6 + z[j] * .5; } return [y]; } finally { R = w; } }}; }
    if (i === 'pad') return {key: 'pad' + e.key, gen: () => pad(e.notes, MUR, seeded(hash(e.key)))};
    if (i === 'whistle' || i === 'fiddle') return {key: e.key, once: true, gen: function*(){ const y = yield* (i === 'whistle' ? whistle : fiddle)(e.list, e.d + .05, MUR, seeded(hash(e.key))); return [y]; }};
    if (i === 'drum') return {key: 'drum' + e.k + '.' + e.take, gen: function*(){ return [drum(e.k, e.take)]; }};
    if (i === 'bell') return {key: 'bell' + e.m, gen: function*(){ const w = [r, R, A]; r = MUR; R = Math.random; A = new Float32Array(Math.round(MUR * 2.6)); try { bell('hand', 0, hz(e.m), .5, 2.4); const n = A.length; for (let j = 0; j < 4000; j++) A[n - 1 - j] *= j / 4000; return [A]; } finally { [r, R, A] = w; } }};
    if (i === 'loop') return {key: 'loop' + e.k, once: true, gen: () => loop(e.k)};
    return {key: e.fx + '/' + e.k, rateIs: FXR, gen: function*(){ return [yield* making(e.fx, e.k)]; }};
  }
  const jobs = []; let working = 0, worst = 0, spent = 0;    // worst: the longest slice so far, in ms
  function ask(e, soon){ const n = need(e); if (kept(n.key) || jobs.some(j => j.n.key === n.key)) return; jobs[soon ? 'unshift' : 'push']({n, it: null, own: own(LV, e.fx)}); toil(); }
  function drop(fx){ for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].own === fx) jobs.splice(i, 1); }      // forget what was waiting: the effects, or the music and its air
  function finish(j){ const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); const it = j.it || j.n.gen(); return keepIt(j.n.key, run(it), j.n.rateIs || MUR); }
  function toil(){ if (working || !jobs.length || !ctx) return; working = setTimeout(() => { working = 0; if (!ctx || K.off){ return; } const a = ms(); try { while (jobs.length && ms() - a < 3){ const j = jobs[0]; if (!j.it) j.it = j.n.gen(); const x = j.it.next(); if (x.done){ jobs.shift(); keepIt(j.n.key, x.value, j.n.rateIs || MUR); } } } catch (_) { jobs.shift(); } const d = ms() - a; worst = Math.max(worst, d); spent += d; toil(); }, 14); }
  function buffer(e){ const n = need(e); let b = kept(n.key); if (!b){ const j = jobs.find(j => j.n.key === n.key) || {n}; b = finish(j); } if (n.once && store.delete(n.key)){ if (b) bytes -= b.length * b.numberOfChannels * 4; } return {b, rate: n.rate || 1}; }

  // ================= one kit per context: buses, echo, the last stop =================
  const shared = {}; let guard = null;
  function echo(c){                                          // a hillside: a few answers from the crag, then a tail that darkens
    const q = c.sampleRate; if (shared[q]) return shared[q]; const b = c.createBuffer(1, Math.floor(1.2 * q), q), h = seeded(23);
    for (let ch = 0; ch < 1; ch++){ const d = b.getChannelData(ch), n = d.length; let y = 0, z = 0; for (let i = 0; i < n; i++){ const t = i / n; y += (.42 * Math.pow(1 - t, 3) + .05) * (h() * 2 - 1 - y); z += .9 * (y - z); d[i] = z * Math.exp(-4.2 * t) * Math.min(1, i / (.02 * q)) * (1 - t); } for (const [t, g] of [[.019, .16], [.037, -.12], [.061, .1], [.094, -.08], [.27, .05], [.41, -.03]]) for (let k = 0; k < 24; k++) d[Math.floor((t + ch * .0037) * q) + k] += g * (h() - .2) * (1 - k / 24); }
    return shared[q] = b;
  }
  function guardCurve(){ if (guard) return guard; const n = 2049; guard = new Float32Array(n); for (let i = 0; i < n; i++){ const x = (i / (n - 1) * 2 - 1) * 2, v = Math.abs(x); guard[i] = Math.sign(x) * (v < .55 ? v : .55 + .35 * Math.tanh((v - .55) / .35)); } return guard; }      // straight up to .55, then bends, never past .9
  function kit(c, raw){
    const g = v => { const n = c.createGain(); n.gain.value = v; return n; }, K = {c, off: false, until: 0, fx: g(1), fxFar: g(1), mus: g(1), musFar: g(1), air: g(1), airFar: g(1), verb: g(1), ret: g(1), master: g(1)};
    const cut = c.createBiquadFilter(), low = c.createBiquadFilter(), conv = c.createConvolver(); cut.type = low.type = 'highpass'; cut.frequency.value = 240; low.frequency.value = 45; cut.Q.value = low.Q.value = .7; conv.buffer = echo(c);
    for (const [n, w] of [[K.fx, .1], [K.fxFar, .4], [K.mus, .22], [K.musFar, .6], [K.air, 0], [K.airFar, .8]]){ n.connect(K.master); if (w){ const s = g(w); n.connect(s); s.connect(K.verb); } }
    const two = c.createChannelMerger(2), side = c.createDelay(.05), plus = g(.5), minus = g(-.5); side.delayTime.value = .0137; K.verb.channelCount = 1; K.verb.channelCountMode = 'explicit';      // one echo, half the work of two; a late copy added on the left and taken away on the right gives it width, and is gone again on a single speaker
    K.verb.connect(cut); cut.connect(conv); conv.connect(K.ret); K.ret.connect(two, 0, 0); K.ret.connect(two, 0, 1); K.ret.connect(side); side.connect(plus); side.connect(minus); plus.connect(two, 0, 0); minus.connect(two, 0, 1); two.connect(K.master); K.master.connect(low);
    if (raw){ low.connect(c.destination); return K; } const pre = g(.5), clip = c.createWaveShaper(); clip.curve = guardCurve(); low.connect(pre); pre.connect(clip); clip.connect(c.destination); return K;
  }
  // a voice is one source with its level and place. end: when it will have died away
  function voice(K, buf, t, o){
    const c = K.c, s = c.createBufferSource(), g = c.createGain(), v = {n: [s, g], s, g, t, end: 0, lv: o.g, home: o.home, kind: o.kind || '', name: o.name || '', dead: false}; s.buffer = buf; s.playbackRate.value = o.rate || 1; let last = g;
    if (o.lp){ const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = Math.min(11000, o.lp); s.connect(f); f.connect(g); v.n.push(f); v.f = f; } else s.connect(g);
    if (o.p && c.createStereoPanner){ last = c.createStereoPanner(); last.pan.value = o.p; g.connect(last); v.n.push(last); } last.connect(o.to);
    const full = buf.duration / (o.rate || 1);
    if (o.loop){ s.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g, t + o.a); g.gain.setValueAtTime(o.g, t + Math.max(o.a, o.d - .1)); g.gain.linearRampToValueAtTime(0, t + o.d + o.z); v.end = t + o.d + o.z; s.start(t, (o.at || 0) % buf.duration); s.stop(v.end + .02); }
    else if (o.d && o.d < full){ g.gain.setValueAtTime(o.g, t); g.gain.setValueAtTime(o.g, t + o.d * .6); g.gain.linearRampToValueAtTime(0, t + o.d); v.end = t + o.d; s.start(t); s.stop(v.end + .01); }
    else { g.gain.setValueAtTime(o.g, t); v.end = t + full; s.start(t); }
    if (v.home) v.home.add(v); if (c === ctx){ v.live = true; alive += v.n.length; } s.onended = () => free(v); return v;
  }
  function free(v){ if (v.dead) return; v.dead = true; v.end = Math.min(v.end, v.g.context.currentTime); if (v.home) v.home.delete(v); v.s.onended = null; try { v.s.stop(); } catch (_) {} if (v.live) alive -= v.n.length; for (const n of v.n) try { n.disconnect(); } catch (_) {} v.n = []; }
  function fade(v, t, d){ if (v.dead) return; try { const now = v.g.context.currentTime, p = v.g.gain; t = Math.max(t, now); if (t <= now + .001){ const x = p.value; p.cancelScheduledValues(0); p.setValueAtTime(x, now); } else p.cancelScheduledValues(t); p.setTargetAtTime(0, t, d / 4); v.s.stop(t + d * 1.6); v.end = t + d * 1.6; } catch (_) { free(v); } }
  function sink(p, v, t, tau){ const x = p.value; p.cancelScheduledValues(0); p.setValueAtTime(x, t); p.setTargetAtTime(v, t, tau); }
  function duck(K, t, until, to){ K.until = Math.max(K.until, until); for (const p of [K.mus.gain, K.musFar.gain]){ p.cancelScheduledValues(t); p.setTargetAtTime(to, t, .08); p.setTargetAtTime(1, K.until, .7); } }      // the music steps back

  // ================= the band: plays pieces on a kit, changes them on the beat, and keeps the air moving =================
  // the air under each piece. beck, wind, fire: loudness. who: creatures and how often. gap: seconds between them
  const AIR = {
    home: {beck: .8, wind: .3, who: {thrush: 3, pigeon: 2, robin: 1}, gap: [7, 17]}, spring: {beck: 1, wind: .25, who: {thrush: 4, warbler: 3, lark: 2, cuckoo: 1, lamb: 2}, gap: [4, 12]}, summer: {beck: .6, wind: .18, who: {pigeon: 3, hammer: 3, lark: 3, bee: 2, moo: 1}, gap: [5, 14]},
    autumn: {beck: .8, wind: .7, who: {robin: 4, rook: 3, skein: 1}, gap: [7, 18]}, winter: {beck: .3, wind: 1, who: {robin: 2, raven: 2}, gap: [12, 30]},
  };
  const NIGHT = {home: {owl: 4}, spring: {owl: 4, lamb: 1}, summer: {owl: 3, cricket: 6}, autumn: {owl: 5}, winter: {owl: 3}};
  const airFor = (m, s) => m === 'night' ? {beck: .35, wind: AIR[s].wind * .7, fire: 1, who: Object.assign({pop: 4}, NIGHT[s]), gap: [6, 16]} : m === 'over' ? Object.assign({}, AIR[s], {beck: AIR[s].beck * .7, wind: AIR[s].wind * .7, gap: [12, 24]}) : AIR[m];
  const LOOPLV = {beck: .06, wind: .065, fire: .06}, CAP = {fx: 7, music: 12, air: 4}, SAME = 3;
  // [level, where it sits (0 near, 1 far), brightness of a filter or 0]
  const MIX_ = {harp: [.34, 0, 4200], wire: [.21, 0, 6000], pad: [.135, 1, 2000], whistle: [.036, 1, 0], fiddle: [.095, 1, 0], drum: [.22, 0, 0], bell: [.06, 1, 0]};
  const LEVEL = {home: 1, spring: 1, summer: 1, autumn: 1, winter: 1, night: 1, over: 1};
  const FIRST = .5;                                          // seconds before the first note, so that it can be made in peace
  function band(K, o){
    const B = {K, now: null, leaving: [], loops: {}, season: 'home', call: 0, vs: new Set(), av: new Set(), log: o.log || null, most: 0}, h = o.dice, c = K.c;
    const gate = v => { const n = c.createGain(); n.gain.value = v; return n; };
    function enter(name, t){ const p = piece(name, t, Math.floor(h() * 1e9)); p.near = gate(0); p.far = gate(0); p.near.connect(K.mus); p.far.connect(K.musFar); p.lv = LEVEL[name]; return p; }
    function level(p, t, v, d){ for (const g of [p.near.gain, p.far.gain]){ g.cancelScheduledValues(t); g.setValueAtTime(p.from == null ? 0 : p.from, t); g.linearRampToValueAtTime(v, t + d); } p.from = v; }
    function drop(p){ if (p.gone) return; p.gone = true; for (const v of [...B.vs]) if (v.piece === p) free(v); try { p.near.disconnect(); p.far.disconnect(); } catch (_) {} }
    // from: seconds. The new piece's first bar begins on a beat of the old one; the old one goes on playing while it fades, for whole beats
    B.change = (name, from) => {
      if (B.want === name) return; B.want = name; const old = B.now; let t = from + (o.live ? .8 : FIRST), F = 1.2;
      if (old && old.t0 > from + .02){ drop(old); B.now = null; t = old.t0; for (const p of B.leaving) p.out = Math.max(p.out, t + .1); }      // changed its mind before it had begun
      else if (old){ const b = old.beatAfter(from + .3, 1.8); t = b.t; const n = Math.max(2, Math.round(3.2 / b.beat)); F = n * b.beat; level(old, t, 0, F); old.out = t + F; while (B.leaving.length) drop(B.leaving.shift()); B.leaving.push(old); B.now = null; }
      if (name){ B.now = enter(name, t); level(B.now, t, B.now.lv, old ? Math.max(.08, F * .3) : .08); if (AIR[name]) B.season = name; } B.last = {t, F, name, from, beats: old ? old.grid.flatMap(g => g.beats) : []}; B.sky(name, from);
    };
    B.sky = (m, t) => { const a = m ? airFor(m, B.season) : {}; B.air = m ? a : null; for (const k of ['beck', 'wind', 'fire']){ const want = (a[k] || 0) * LOOPLV[k]; let l = B.loops[k]; if (want && !l) l = B.loops[k] = {k, g: 0}; if (l){ l.want = want; if (l.v){ sink(l.v.g.gain, want, t, 1.6); if (!want) l.end = t + 9; else l.end = 0; } } } if (!B.call) B.call = t + 3 + h() * 5; };
    function sound(p, e){                                    // one note of a piece
      const [g, far, lp] = MIX_[e.inst], {b, rate} = buffer(e), to = far ? p.far : p.near; if (!b) return; const G = g * e.g * (e.inst === 'harp' && e.m < 53 ? .62 : 1), soft = .55 + .6 * e.g;
      // too many at once: the plucked note that has rung longest makes room
      const on = [...B.vs].filter(v => v.t <= e.t && v.end > e.t); if (on.length >= CAP.music){ const a = on.filter(v => v.kind === 'harp' || v.kind === 'wire' || v.kind === 'bell').sort((x, y) => x.t - y.t); if (!a.length && e.inst !== 'pad') return; const x = a[0] || on[0]; fade(x, e.t - .02, .05); x.end = Math.min(x.end, e.t); }
      const o = {to, g: G, p: e.p, rate, home: B.vs, kind: e.inst}; if (lp) o.lp = e.inst === 'pad' ? lp * p.q.bright : Math.max(700, Math.min(lp * soft * p.q.bright, hz(e.m) * 9)); if (e.inst === 'pad') Object.assign(o, {loop: true, a: Math.min(1.1, e.d * .4), z: 1.1, d: e.d, at: h() * 2.7}); else if (e.d && (e.inst === 'harp' || e.inst === 'wire')) o.d = e.d;
      const v = voice(K, b, e.t, o); v.piece = p; if (B.log) B.log.push({t: e.t, inst: e.inst, m: e.m || 0, piece: p.name, get d(){ return v.end - v.t; }, list: e.list, notes: e.notes});
    }
    B.fill = (now, until) => {
      const all = B.now ? [...B.leaving, B.now] : [...B.leaving], due = [];
      for (const p of all){ const end = p.out == null ? 1e9 : p.out; if (now > end + .1){ drop(p); B.leaving = B.leaving.filter(x => x !== p); continue; } p.compose(Math.min(end, until + 5)); const rest = []; for (const e of p.ev){ if (e.t >= until){ rest.push(e); continue; } if (e.t >= end - .05) continue; if (e.t < now){ if (now - e.t > .12) continue; e.t = now; } if (o.live && e.t > now + .3 && !kept(need(e).key)){ if (!e.asked){ e.asked = true; ask(e, true); } rest.push(e); continue; } if (!o.solo || o.solo === e.inst) due.push([p, e]); } p.ev = rest; while (p.grid.length > 2 && p.grid[1].t < now - 4) p.grid.shift();
        if (o.live) for (const e of p.ev) if (!e.asked && e.t < until + 5 && e.t < end){ e.asked = true; ask(e); } }
      due.sort((a, b) => a[1].t - b[1].t); for (const [p, e] of due) sound(p, e);
      for (const k in B.loops){ const l = B.loops[k]; if (l.end && now > l.end){ if (l.v) free(l.v); delete B.loops[k]; continue; } if (l.v || !l.want) continue; const e = {inst: 'loop', k}; if (o.live && !kept('loop' + k)){ ask(e); continue; } const {b} = buffer(e), v = voice(K, b, Math.max(now, until - 1), {to: K.air, g: l.want, loop: true, a: 2.2, d: 1e6, z: 1, at: h() * 7, home: B.av, kind: 'loop'}); v.end = 1e9; l.v = v; }
      if (B.air && B.call && B.call < until){ const t = Math.max(now + .02, B.call), a = B.air; B.call = t + a.gap[0] + h() * (a.gap[1] - a.gap[0]); const name = draw(h, a.who), k = Math.floor(h() * CALL[name][2]), e = {inst: 'fx', fx: name, k}; if (o.live && !kept(name + '/' + k)){ ask(e); B.call = t + .8; } else if (B.av.size < CAP.air){ const {b} = buffer(e); voice(K, b, t, {to: CALL[name][1] ? K.airFar : K.air, g: .6 + h() * .4, p: h() * 1.5 - .75, rate: 1 + (h() - .5) * 2 * CALL[name][3], home: B.av, kind: 'call', name}); if (B.log) B.log.push({t, inst: 'call', name}); } }
    };
    B.stop = d => { for (const v of [...B.vs, ...B.av]) if (d) fade(v, 0, d); else free(v); for (const p of [...B.leaving, ...(B.now ? [B.now] : [])]){ p.gone = true; const n = p.near, f = p.far; setTimeout(() => { try { n.disconnect(); f.disconnect(); } catch (_) {} }, d ? 60 : 0); } B.now = null; B.leaving = []; B.loops = {}; B.want = null; B.air = null; B.call = 0; };
    B.idle = () => !B.now && !B.leaving.length && !B.vs.size && !B.av.size;
    return B;
  }

  // ================= the live side =================
  const TICK = 180, AHEAD = 1, NAP = 20e3;                   // ms between looks; seconds of notes handed over beforehand; ms of silence before the audio clock rests
  let held = false, mood = null, fxOn = true, musOn = true, B = null, timer = 0, tried = 0, stuckAt = 0, stuckCt = -1, taps = 0, ready = false, lastFx = 0, made = 0, napping = false, nap = 0, season = 'home', most = 0;
  const fxv = new Set(), lastAt = {}, bag = {};
  const hidden = () => !!(DOC && DOC.hidden), session = t => { try { if (WIN.navigator && navigator.audioSession) navigator.audioSession.type = t; } catch (_) {} };
  const safe = f => (...a) => { try { return f(...a); } catch (_) {} };
  const running = () => !!ctx && ctx.state === 'running';
  const music_ = () => musOn && mood;
  function look(){                                           // every TICK while there is music
    if (!B || !running() || K.off) return; const now = ctx.currentTime; B.fill(now, now + AHEAD); count(); if (B.idle() && !B.want && timer){ clearInterval(timer); timer = 0; doze(); }
  }
  const count = () => { const t = ctx ? ctx.currentTime : 0; let n = 0; for (const s of [fxv, ...(B ? [B.vs, B.av] : [])]) for (const v of s) if (v.t <= t && v.end > t) n++; most = Math.max(most, n); return n; };
  function tune(){                                           // bring the band in line with the mood and the switches
    if (!ctx || K.off) return; const want = music_() || null; if (!B){ if (!want) return; B = band(K, {dice: Math.random, live: true}); B.season = season; }
    B.change(want, ctx.currentTime); season = B.season; if (!timer && !B.idle()) timer = setInterval(safe(look), TICK); if (!timer && want) timer = setInterval(safe(look), TICK); look();
  }
  function doze(){                                           // nothing to play for a while: let the audio clock rest as well
    clearTimeout(nap); nap = 0; if (!ctx || K.off || music_()) return; nap = setTimeout(safe(() => { nap = 0; if (!ctx || K.off || music_() || (B && !B.idle())) return; if (fxv.size) return doze(); napping = true; quiet(ctx.suspend()); }), NAP);
  }
  function wake(){ if (napping){ napping = false; if (ctx && !K.off){ tried = ms(); quiet(ctx.resume()); } } doze(); }
  function sync(){                                           // run or stand still, whichever is called for now
    if (!ctx) return; const g = K.master.gain, t = ctx.currentTime;
    if (!held && !hidden() && (fxOn || musOn)){
      if (K.off){ K.off = false; g.cancelScheduledValues(0); g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + .06); toil(); if (B && !timer) timer = setInterval(safe(look), TICK); }
      if (ctx.state !== 'running' && !napping){ tried = ms(); quiet(ctx.resume()); } tune(); doze();
    } else if (!K.off){                                      // the clock stands still, so the music goes on from here afterwards; effects do not
      K.off = true; g.cancelScheduledValues(0); g.setValueAtTime(0, t); for (const v of [...fxv]) free(v); clearInterval(timer); timer = 0; clearTimeout(nap); nap = 0; napping = false; quiet(ctx.suspend());
    }
  }
  function open(){                                           // a new audio context, the old one (if any) thrown away
    if (ctx){ const old = ctx; old.onstatechange = null; if (B) B.stop(0); for (const v of [...fxv]) free(v); try { quiet(old.close()); } catch (_) {} } clearInterval(timer); timer = 0; B = null; fxv.clear(); napping = false;
    session('ambient'); ctx = new (WIN.AudioContext || WIN.webkitAudioContext)(); made++; K = kit(ctx); off = null; const c = ctx;      // 'ambient' mixes with the player's own music and obeys the silent switch
    const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, c.sampleRate); s.connect(c.destination); s.start(0);      // older iPhones want a sound inside the tap
    c.onstatechange = safe(() => { if (c !== ctx) return; if (c.state === 'running'){ if (K.off) quiet(c.suspend()); else look(); } else if (c.state !== 'closed' && !K.off && !napping) quiet(c.resume()); });      // 'interrupted' after a call or an alarm
    setTimeout(safe(stock), 900);
  }
  function stock(){ if (ctx && fxOn && !K.off) for (const n of names) ask({inst: 'fx', fx: n, k: next(n)}); }      // one version of every effect, made in spare moments
  function unlock(){
    if (held || hidden() || !(fxOn || musOn) || !(WIN.AudioContext || WIN.webkitAudioContext)) return; const now = ms();
    if (!ctx || ctx.state === 'closed') open();
    else if (!K.off && !napping){                            // after a phone call an iPhone can say "running" with its clock stopped, or never wake: then start afresh
      const ct = ctx.currentTime, stuck = ct === stuckCt && now - stuckAt > 700; if (stuck){ if (++taps > 2){ taps = 0; stuckCt = -1; open(); } else if (ctx.state === 'running') quiet(ctx.suspend().then(() => K.off ? 0 : ctx.resume())); } else if (ct !== stuckCt) taps = 0; if (ct !== stuckCt){ stuckCt = ct; stuckAt = now; }
    }
    if (napping) wake(); sync();
  }
  // which version next: all of them in turn, shuffled, never the same twice running
  function next(name){ const n = LV[name][2]; let b = bag[name]; if (!b) b = bag[name] = {q: [], last: -1}; if (!b.q.length){ b.q = Array.from({length: n}, (_, i) => i).sort(() => Math.random() - .5); if (b.q[0] === b.last && n > 1) b.q.push(b.q.shift()); } return b.q[0]; }
  const BIG = {over: [5, .25], night: [2.4, .5], bell: [1.4, .6], moon: [1.4, .6], work: [1, .65], turn: [.6, .7]};
  function effect(K, name, k, t, v, pan, home, dice){ const {b} = buffer({inst: 'fx', fx: name, k}), L = LV[name]; if (BIG[name]) duck(K, t, t + BIG[name][0], BIG[name][1]); return voice(K, b, t, {to: L[1] ? K.fxFar : K.fx, g: v, p: pan, rate: 1 + (dice() - .5) * 2 * L[3], home, name, kind: 'fx'}); }
  function play(name, o){
    if (!own(LV, name) || !ctx || !fxOn || held || hidden()) return; o = o || {}; wake(); if (K.off || !(running() || ms() - tried < 700)) return;      // it would not sound soon: drop it
    const t = ctx.currentTime + .004, v = num(o.v, 1, 0, 1); if (!v || t - (own(lastAt, name) ? lastAt[name] : -9) < .03) return; lastAt[name] = t; const same = [...fxv].filter(x => x.name === name); if (same.length >= SAME) fade(same[0], 0, .03);
    const on = [...fxv].filter(x => x.end > t); if (on.length >= CAP.fx){ const x = on.find(x => !BIG[x.name]) || on[0]; fade(x, 0, .03); fxv.delete(x); x.home = null; }
    const k = next(name); bag[name].last = k; bag[name].q.shift(); effect(K, name, k, t, v, num(o.pan, 0, -1, 1), fxv, Math.random); count(); ask({inst: 'fx', fx: name, k: next(name)});
  }
  function on(v){ const was = fxOn; fxOn = !!v; if (ctx && fxOn && !was) setTimeout(safe(stock), 300); if (ctx && !fxOn){ drop(true); for (const x of [...fxv]) fade(x, 0, .02); if (!K.off && fxv.size) dry(); } sync(); }
  function musicOn(v){ musOn = !!v; if (ctx && !musOn && B){ B.stop(running() ? .02 : 0); if (!K.off) dry(); B = null; clearInterval(timer); timer = 0; drop(false); } sync(); }
  function dry(){ const g = K.ret.gain, t = ctx.currentTime; sink(g, 0, t, .005); g.setTargetAtTime(1, t + 1.3, .1); }      // the echo of what was just switched off goes too
  function hold(v){ v = !!v; if (v === held) return; held = v; if (!v) session('ambient'); sync(); }
  function music(m){ m = m || null; if (m && !own(TUNE, m)) return; mood = m; if (m && AIR[m]) season = m; tune(); doze(); }
  function init(){
    if (ready || !DOC) return; ready = true; const go = safe(unlock), see = safe(sync), P = {capture: true, passive: true}; for (const e of ['pointerup', 'touchend', 'click', 'keydown']) DOC.addEventListener(e, go, P);
    DOC.addEventListener('pointerdown', safe(() => { if (napping) wake(); }), P); DOC.addEventListener('visibilitychange', see); WIN.addEventListener('pagehide', see); WIN.addEventListener('pageshow', see);
  }
  function render(what, seconds, o){
    const OC = WIN.OfflineAudioContext || WIN.webkitOfflineAudioContext, q = 44100, n = Math.ceil(num(seconds, 2, .05, 900) * q); o = o || {}; const blank = () => { const a = new Float32Array(n); a.L = a.R = a; a.peak = 0; a.log = []; return a; };
    try {
      const c = new OC(2, n, q), h = seeded(num(o.seed, 1, 0, 1e9) + 77), log = [], bands = []; if (!ctx) off = c; const k = kit(c, o.raw), v = num(o.v, 1, 0, 1), end = n / q; if (o.only === 'music'){ k.air.disconnect(); k.airFar.disconnect(); } if (o.only === 'air'){ k.mus.disconnect(); k.musFar.disconnect(); } if (o.dry) k.verb.disconnect();
      for (const word of String(what).split('+')){ const [p, tail] = word.split('@'), [kind, arg] = p.split(':');
        if (kind === 'music' || kind === 'air'){ const L = String(arg).split('>'); if (!L.every(x => own(TUNE, x) || x === '')) continue; const b = band(k, {dice: h, log, solo: o.solo}); if (kind === 'air') k.mus.disconnect(), k.musFar.disconnect(); if (o.season) b.season = o.season; b.change(L[0] || null, -FIRST); bands.push(b); b.plan = L.slice(1).map((x, i) => [num(tail, 10, 0, 900) * (i + 1), x || null]); }
        else if (own(LV, p.split(':')[0])) effect(k, kind, arg == null ? num(o.k, 0, 0, LV[kind][2] - 1) : num(arg, 0, 0, LV[kind][2] - 1), num(tail, 0, 0, 900), v, num(o.pan, 0, -1, 1), null, o.raw ? () => .5 : h); }
      let js = 0; const step = t => { const z = ms(); for (const b of bands){ while (b.plan.length && b.plan[0][0] <= t + 1e-6){ const x = b.plan.shift(); b.change(x[1], t); } b.fill(t, Math.min(end, t + 1.2)); } js += ms() - z; };
      if (bands.length){ step(0); for (let t = .5; t < end; t += .5) quiet(c.suspend(t).then(() => { try { step(t); } finally { c.resume(); } })); }
      const t0 = ms(); return c.startRendering().then(b => { const L = b.getChannelData(0), Q = b.getChannelData(1), a = new Float32Array(n); let pk = 0; for (let i = 0; i < n; i++){ a[i] = (L[i] + Q[i]) / 2; pk = Math.max(pk, Math.abs(L[i]), Math.abs(Q[i])); } a.L = L; a.R = Q; a.peak = pk; a.log = log; a.last = bands.map(b => b.last); a.ms = ms() - t0 - js; a.js = js; if (!ctx) off = null; return a; }, blank);
    } catch (_) { return Promise.resolve(blank()); }
  }
  const names = Object.keys(LV);
  const stats = () => ({state: ctx ? ctx.state : 'none', held, napping, mood, playing: B && B.now ? B.now.name : null, fx: fxv.size, music: B ? B.vs.size : 0, air: B ? B.av.size : 0, leaving: B ? B.leaving.length : 0, voices: count(), most, nodes: alive, timer: timer ? 1 : 0, jobs: jobs.length, kept: store.size, mb: +(bytes / 1e6).toFixed(1), contexts: made, slice: +worst.toFixed(1), spent: +spent.toFixed(0)});
  return {names, moods: Object.keys(TUNE), calls: Object.keys(CALL), init: safe(init), unlock: safe(unlock), play: safe(play), music: safe(music), on: safe(on), musicOn: safe(musicOn), hold: safe(hold), render, stats,
    takes: n => own(LV, n) ? LV[n][2] : own(CALL, n) ? CALL[n][2] : 0, make: (n, k) => { const t = ms(), a = make(n, k || 0); a.ms = ms() - t; return a; }, rate: FXR,
    song: n => { const q = TUNE[n]; return {bar: q.bar, tick: q.tick, say: q.say, phrases: Object.fromEntries(Object.keys(q.P).map(x => { const p = parse(q, x); return [x, {len: p.len, notes: p.notes.map(y => [y.at, y.len, pitch(q, y.d)]), chords: p.chords.map(y => [y.at, y.len, y.name, voicing(y.c)])}]; }))}; },
    tone: e => { const n = need(e); return {rate: MUR * (n.rate || 1), chans: run(n.gen())}; },
    steps: e => { const g = need(e).gen(), L = []; for (;;){ const t = ms(), x = g.next(); L.push(ms() - t); if (x.done) return L; } },
    write: (n, seed, sec) => { const p = piece(n, 0, seed); p.compose(sec); return p.ev.filter(e => e.t < sec).sort((a, b) => a.t - b.t); }, _live: () => ({B, K, ctx, store: [...store.keys()]})};
})();
