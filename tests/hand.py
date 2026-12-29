#!/usr/bin/env python3
"""Whole games played with real touches on what is on the screen, and nothing else: hand.py [games] [WxH] [options] [players] [simple 0|1].
The rules are only asked WHAT to do (one of the possible moves); HOW is found on the page: a place, a plot, an edge, a plus sign, a card, then the button.
Fails when something that is possible can't be reached by touch, when a touch alone changes the game, or when the page complains."""
import os, random, sys, time
from playwright.sync_api import sync_playwright
from look import serve, ROOT
A = (sys.argv[1:] if __name__ == '__main__' else []) + [None] * 5; games = int(A[0] or 1); w, h = map(int, (A[1] or '393x852').split('x')); x = int(A[2] or 0); n = 2 if x & 256 else int(A[3] or 2); simple = (A[4] or '1') == '1'; port = serve(); R = random.Random(5)
STATE = "() => { const D=__HF; return {v:D.S.v,ask:D.S.ask&&D.S.ask.k,over:!!D.S.over,busy:D.playing||D.V!==D.S,can:D.canAct(),moves:D.G.moves.length,pre:D.ui.pre,legal:D.canAct()?D.legal():[],plan:D.canAct()&&D.planNow()?D.planCode():null,sheet:D.ui.sheet&&D.ui.sheet.k,overS:D.ui.over,opt:!!(D.S.ask&&D.S.ask.opt),setup:D.S.phase} }"
class Stuck(Exception): pass
import re
SPOT = """([k,id]) => { const D=__HF, w=D.S.ask.w, o=D.offers().find(z => z.kind===k&&String(k==='plot'?z.p:z.e)===id); if(!o) return null; const p=D.WD.at(k,k==='plot'?+id:id,w); if(!p) return null; const e=document.elementFromPoint(p.x,p.y); return {x:p.x,y:p.y,on:e?(e.id==='world'?'':e.outerHTML.slice(0,160)):'nothing, it is off the screen'}; }"""
def spot(pg, sel):                       # where a plot or an edge is in the 3D valley, once the view has come to rest; None when sel is something on the page
    m = re.match(r'\[data-act=(plot|edge)\]\[data-[pe]="(\w+)"\]$', sel)
    if not m or not pg.evaluate('() => !__HF.prefs.simple && __HF.ui.w3on'): return None
    last = None
    for _ in range(60):
        z = pg.evaluate(SPOT, [m[1], m[2]])
        if z and last and abs(z['x'] - last['x']) + abs(z['y'] - last['y']) < .3: return z
        last = z; pg.wait_for_timeout(60)
    return last or {'gone': 1}
class Hand:
    def __init__(s, pg): s.pg = pg; s.touches = 0; s.kinds = {}
    def st(s): return s.pg.evaluate(STATE)
    def still(s):
        for _ in range(900):
            t = s.st()
            if t['over'] or not t['busy'] and t['can']: return t
            s.pg.wait_for_timeout(30)
        raise Stuck('the page never came to rest: ' + str(t))
    def has(s, sel): z = spot(s.pg, sel); return bool(z) and 'gone' not in z or s.pg.locator(sel).count() > 0
    def tap(s, sel):
        z = spot(s.pg, sel)
        if z:
            if 'gone' in z: raise Stuck('not offered in the valley: ' + sel)
            if z['on']: raise Stuck(f'{sel} is covered at {z["x"]:.0f},{z["y"]:.0f} by {z["on"]}')
            before = s.st()['moves']; s.pg.mouse.click(z['x'], z['y']); s.touches += 1; s.pg.wait_for_timeout(30); return before
        e = s.pg.locator(sel).first
        if not e.count(): raise Stuck('not on the page: ' + sel)
        e.scroll_into_view_if_needed(timeout=2000); b = e.bounding_box(); assert b, sel; px, py = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
        hit = s.pg.evaluate("([x,y,sel]) => { const e=document.elementFromPoint(x,y), t=e&&e.closest('[data-act]'); return t&&t.matches(sel)?'':(e?e.outerHTML.slice(0,160):'nothing') }", [px, py, sel])
        if hit: raise Stuck(f'{sel} is covered at {px:.0f},{py:.0f} by {hit}')
        before = s.st()['moves']; s.pg.mouse.click(px, py); s.touches += 1; s.pg.wait_for_timeout(12); return before
    def look(s, sel):                    # a touch that must not play anything
        b = s.tap(sel); a = s.st()['moves']
        if a != b: raise Stuck('a touch alone played a move: ' + sel)
    def go(s, code):                     # the button that does it
        s.pg.wait_for_timeout(250); b = s.tap(f'#deck [data-act=code][data-k="{code}"], #lsheet [data-act=code][data-k="{code}"]'); a = s.st()['moves']
        if a <= b: raise Stuck('the button did nothing: ' + code)
    def play(s, t):
        L = [c for c in t['legal'] if c != 'n'] or t['legal']; k = t['ask']; s.kinds[k] = s.kinds.get(k, 0) + 1; b36 = lambda z: int(z, 36); bits = lambda m: [i for i in range(20) if m >> i & 1]
        if k == 'turn': L = [c for c in L if c[0] not in 'xX'] if R.random() < .8 else L
        code = R.choice(L); c = code[0]
        if code == 'n': return s.go('n')
        if t['opt'] and R.random() < .2: return s.go('n')
        if k == 'turn' and c in 'pP': s.look(f'[data-act=place][data-id="{code[1]}"]'); return s.go(code)
        if k == 'turn' and c in 'xX': s.look(f'.gb.hot'); return s.go(code)
        if k == 'turn': return s.go(code) if s.pg.locator(f'[data-act=code][data-k="{code}"]').count() else (s.look(f'[data-act=pick][data-k="{code}"]'), s.go(code))
        if k == 'draft': s.look(f'.cf[data-c="{code[1:3]}"]'); s.look(f'.cf[data-c="{code[3:5]}"]'); return s.go(code)
        if k in ('plough', 'orchard', 'drain', 'clear'): s.look(f'[data-act=plot][data-p="{int(code[1], 16)}"]'); return s.go(code)
        if k == 'byre': s.look(f'[data-act=plot][data-p="{bits(b36(code[5:]))[0]}"]'); return s.go(code)
        if k == 'sow':
            O, Rt = bits(b36(code[1:5])), bits(b36(code[5:]))
            for p in Rt + O:
                want = 'o' if p in O else 'r'
                for _ in range(3):
                    if s.pg.evaluate("p => (__HF.planNow().at||{})[p]", p) == want: break
                    s.look(f'[data-act=plot][data-p="{p}"]')
        if k == 'walls':
            for m, z in ((code[1:5], 'h'), (code[5:9], 'v')):
                for i in bits(b36(m)): s.look(f'[data-act=edge][data-e="{z}{i}"]')
            for _ in range(20):
                now = s.st()['plan']
                if now == code: break
                s.look(f'[data-act=stp][data-k="t"][data-d="{1 if b36(code[9]) > b36(now[9]) else -1}"]')
        if k == 'build':
            for m, z in ((code[1:5], 'room'), (code[5:], 'byre')):
                P = bits(b36(m))
                if P and s.pg.locator(f'[data-act=pmode][data-v={z}]').count(): s.look(f'[data-act=pmode][data-v={z}]')
                while P:
                    on = [p for p in P if s.has(f'[data-act=plot][data-p="{p}"]')]
                    if not on: raise Stuck('no way to build on ' + str(P))
                    s.look(f'[data-act=plot][data-p="{on[0]}"]'); P.remove(on[0])
        if k in ('feed', 'keep', 'burn'):
            keys = 'gtcn' if k == 'keep' else 'qw' if k == 'burn' else [str(i) for i in range(len(code) - 1)]
            for i, key in enumerate(keys):
                for _ in range(40):
                    if k == 'burn' and i == 0 and b36(s.st()['plan'][2]) > b36(code[2]): s.look('[data-act=stp][data-k="w"][data-d="-1"]'); continue      # room for the other fuel first
                    now, want = b36(s.st()['plan'][i + 1]), b36(code[i + 1])
                    if now == want: break
                    s.look(f'[data-act=stp][data-k="{key}"][data-d="{1 if want > now else -1}"]')
        if k in ('sow', 'walls', 'build', 'feed', 'keep', 'burn'):
            if s.st()['plan'] != code: raise Stuck(f'{k}: the plan came to {s.st()["plan"]}, wanted {code}')
            return s.go(code)
        if k in ('folk', 'fit', 'work', 'workfit'):
            s.look(f'.cf[data-act=ans][data-c="{code[1] if c == "m" else code[1:3]}"]')
            if s.st()['pre'] != code: s.look(f'.opt[data-k="{code}"]')
            return s.go(code)
        s.look(f'[data-act=pick][data-k="{code}"]'); return s.go(code)
if __name__ == '__main__':
    bad = []; t0 = time.time()
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', headless=True)
        for g in range(games):
            pg = b.new_page(viewport={'width': w, 'height': h}); hand = Hand(pg)
            pg.on('console', lambda m: bad.append(m.text[:300]) if m.type in ('error', 'warning') and '404' not in m.text and 'ERR_FAILED' not in m.text and 'GPU stall' not in m.text else None); pg.on('pageerror', lambda e: bad.append('PAGE ERROR ' + str(e)[:500]))
            pg.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url or 'fonts.g' in r.request.url else r.abort()); pg.goto(f'http://127.0.0.1:{port}/index.html')
            pg.evaluate("([g,x,n,sm]) => { Object.assign(__HF.prefs,{fast:true,simple:sm,hide:false}); const G={gid:'hand'+g,n,x,names:{A:'You',B:'Maud',C:'Tam',D:'Ebba',E:'Corin',F:'Hilda'},bots:Object.fromEntries('BCDEF'.slice(0,n-1).split('').map(s => [s,0])),moves:[],role:'local',roster:{},net:{internet:false},known:true,created:1,updated:1}; __HF.games[G.gid]=G; __HF.openGame(G.gid); }", [g, x, n, simple])
            try:
                for _ in range(700):
                    t = hand.still()
                    if t['over']: break
                    if t['sheet'] and t['sheet'] != 'cook': hand.pg.keyboard.press('Escape'); continue
                    hand.play(t)
                pg.wait_for_function('() => !!document.querySelector(".s-over table")', timeout=25000); ok = pg.locator('.sheet table').count() > 0
                if not ok: bad.append('no scores at the end')
                print(f'game {g}: {t["moves"]} moves, {hand.touches} touches, asked {hand.kinds}')
            except Stuck as e: bad.append(f'game {g}, move {hand.st()["moves"]}, {hand.st()["ask"]}: {e}'); pg.screenshot(path=os.path.join(ROOT, 'shots', f'stuck-{g}.png')); print('STUCK', bad[-1])
            pg.close()
        b.close()
    print('FAILED' if bad else 'all passed', f'({time.time() - t0:.0f} s)'); [print('  ', m) for m in dict.fromkeys(bad)]; sys.exit(1 if bad else 0)
