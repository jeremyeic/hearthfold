#!/usr/bin/env python3
"""Play by sound for two, through the game's own sound code in a simulated room (window.__AIR, as in Marvels and Facet): a chirp is lost when two overlap or when the
other device's microphone was shut. sound.py [moves] [share of chirps lost]     Not a real speaker and microphone: only real devices can show that."""
import random, sys, time
from playwright.sync_api import sync_playwright
import e2e
from e2e import Dev, check, same, PICK, FAILS, ERRS
N = int(sys.argv[1]) if len(sys.argv) > 1 else 14; LOSS = float(sys.argv[2]) if len(sys.argv) > 2 else 0; random.seed(5)
ROOM = """window.__AIR={_h:null,attach(h){ this._h=h; setInterval(() => window.__airBusy().then(b => { if(b) h.busy(); }),50); },mic(on){ window.__airMic(!!on); },tx(t){ return window.__airTx(t).then(ms => new Promise(r => setTimeout(r,ms))); },deliver(t){ this._h&&this._h.hear(t); }};"""
class Air:
    def __init__(s): s.mics, s.txs, s.ids, s.longest, s.lost = {}, [], {}, 0, 0
    def pid(s, pg): return s.ids.setdefault(pg, len(s.ids))
    def mic(s, src, on): s.mics.setdefault(s.pid(src['page']), []).append((time.time(), on))
    def tx(s, src, text):
        lead, dur = .25 + random.random() * .15, .6 + .055 * len(text.encode()); t = time.time() + lead; s.longest = max(s.longest, len(text.encode())); s.txs.append(dict(src=s.pid(src['page']), text=text, s=t, e=t + dur, done=False)); return int((lead + dur) * 1000)
    def busy(s, src): p, n = s.pid(src['page']), time.time(); return any(t['s'] <= n < t['e'] and t['src'] != p for t in s.txs)
    def open(s, p, a, b):
        st = False
        for t, on in s.mics.get(p, []):
            if t <= a: st = on
            elif t <= b and not on: return False
        return st
    def step(s, *devs):
        now = time.time()
        for t in s.txs:
            if t['done'] or now < t['e'] + .05: continue
            t['done'] = True; hit = any(o is not t and o['s'] < t['e'] and o['e'] > t['s'] for o in s.txs) or random.random() < LOSS; got = False
            for d in devs:
                p = s.pid(d.p)
                if p != t['src'] and not hit and s.open(p, t['s'], t['e']): d.p.evaluate('t => window.__AIR.deliver(t)', t['text']); got = True
            s.lost += not got; t['how'] = 'heard' if got else 'overlap' if any(o is not t and o['s'] < t['e'] and o['e'] > t['s'] for o in s.txs) else 'lost'
def until(air, devs, f, t=60):
    e = time.time() + t
    while time.time() < e:
        air.step(*devs)
        if f(): return True
        devs[0].p.wait_for_timeout(60)
    return False
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True); air = Air(); a, c = Dev(b, 'Ann'), Dev(b, 'Ben')
    for d in (a, c):
        d.ctx.add_init_script(ROOM); d.ctx.expose_binding('__airMic', air.mic); d.ctx.expose_binding('__airTx', air.tx); d.ctx.expose_binding('__airBusy', lambda src: air.busy(src)); d.open()
    c.p.fill('#myname', 'Ben'); c.tap('[data-act=joinsnd]'); check('listens for a game', c.p.locator('#lvl').count() == 1)
    a.p.fill('#myname', 'Ann'); a.tap('[data-act=via][data-v=sound]'); check('by sound it is for two', a.p.locator('[data-act=n]').count() == 0); a.tap('[data-act=start]')
    check('found by sound, without internet', until(air, (a, c), lambda: c.ev('X.G&&X.G.mySeat==="B"') and a.ev('X.G&&X.G.roster.B')) and not a.ev('X.G.net.internet') and not c.ev('X.G.net.internet'), [a.ev('X.G&&X.G.roster'), c.ev('X.G&&[X.G.mySeat,X.G.awaitSeat]'), len(air.txs)])
    check('names agree', until(air, (a, c), lambda: a.ev('X.G.names') == c.ev('X.G.names')), [a.ev('X.G.names'), c.ev('X.G.names')]); [d.p.locator('#lsheet .x').count() and d.tap('#lsheet .x') for d in (a, c)]; t0 = time.time(); k = 0; ok = True; calm = lambda: same(a, c) and not a.ev('X.playing') and not c.ev('X.playing')
    while k < N and ok:
        ok = until(air, (a, c), calm, 90)
        if ok: m = next((d for d in (a, c) if d.ev('X.canAct()&&X.legal().length')), None); m and m.ev(f'X.act({PICK})'); k += bool(m)
        if ok and k == N // 2: a.tap('[data-act=link], .dot'); check('the connection page has the switch', a.p.locator('[data-act=tsnd].on').count() == 1); a.tap('#lsheet .x'); k += 0.001
    check(f'{int(k)} moves by sound stay in step', ok and until(air, (a, c), calm, 90), e2e.where(a, c)); print(f'     {len(air.txs)} chirps, {air.lost} lost, longest {air.longest} bytes, {(time.time()-t0)/max(1,int(k)):.1f} s a move'); check('every chirp fits', air.longest <= 140)
    a.ev('X.goHome()'); check('going home lets go of the microphone', not air.mics[air.pid(a.p)][-1][1]); check('no page errors', not ERRS, ERRS[:3]); b.close()
FAILS and [print('    ', round(t['s'] - air.txs[0]['s'], 1), 'AB'[t['src']], t.get('how'), repr(t['text'])) for t in air.txs]
print('FAILED' if FAILS else 'all passed'); sys.exit(1 if FAILS else 0)
