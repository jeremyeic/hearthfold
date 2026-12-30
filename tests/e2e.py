#!/usr/bin/env python3
"""Hearthfold end to end: real pages in Chrome, tests/mock_relay.py standing in for the relay. e2e.py [test names]
LIVE=1 plays on the published site through the real relay (alerts are caught, so no device buzzes): LIVE=1 e2e.py two table undo. HF_3D=1: with the 3D valley."""
import functools, http.server, os, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, 'tests'))
from mock_relay import RELAY, serve_relay
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
site = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=site.serve_forever, daemon=True).start()
rel = serve_relay(0); URL = f'http://127.0.0.1:{site.server_address[1]}/index.html'
LIVE = os.environ.get('LIVE') == '1'; FLAT = os.environ.get('HF_3D') != '1'
if LIVE: URL = 'https://jeremyeic.github.io/hearthfold/index.html'
PACE = float(os.environ.get('PACE', '.7')); FAILS, ERRS = [], []
def check(n, ok, d=''):
    print(('ok   ' if ok else 'FAIL ') + n + ('' if ok else f'  {d}'), flush=True); ok or FAILS.append(n)
NO3D = "HTMLCanvasElement.prototype.getContext=(f=>function(t,...a){return /webgl/.test(t)?null:f.call(this,t,...a)})(HTMLCanvasElement.prototype.getContext);"
class Dev:
    def __init__(s, b, name, prefs='{"fast":true,"x":0}'):
        s.ctx = b.new_context(viewport={'width': 393, 'height': 852}, has_touch=True, service_workers='block', reduced_motion='reduce'); s.name = name
        if LIVE: s.ctx.route('**/alert', lambda q: q.fulfill(status=200, body='{}', headers={'Access-Control-Allow-Origin': '*'}))
        s.ctx.add_init_script("if(location.protocol!=='about:'){" + ('' if LIVE else f"self.__RELAY='http://127.0.0.1:{rel.server_address[1]}'; ") + f"if(!localStorage.getItem('hearthfold.prefs')) localStorage.setItem('hearthfold.prefs','{prefs}');" + (NO3D if FLAT else '') + '}'); s.open()
    def open(s, q=''):
        s.p = s.ctx.new_page(); s.p.on('pageerror', lambda e: ERRS.append(f'{s.name}: {e}'))
        s.p.on('console', lambda m: m.type == 'error' and not any(z in m.text for z in ('404', 'WebGL', 'ERR_EMPTY_RESPONSE', 'GPU')) and ERRS.append(f'{s.name}: {m.text}')); s.p.goto(URL + q); s.p.wait_for_timeout(200)
    def ev(s, x): return s.p.evaluate('()=>{const X=window.__HF;return ' + x + '}')
    def wait(s, x, t=15):
        try: s.p.wait_for_function('()=>{const X=window.__HF;return !!(' + x + ')}', timeout=t * 1000); return True
        except Exception: return False
    def tap(s, q): s.p.locator(q).first.click(timeout=6000)
    def host(s, name, n=2, comp=(), x=0):
        s.p.fill('#myname', name); s.tap('[data-act=via][data-v=internet]'); s.tap(f'[data-act=n][data-n="{n}"]')
        for b in (1, 2, 4, 8, 16, 32, 64, 128):
            if (x ^ s.ev('X.ui.x')) & b: s.tap(f'[data-act=xp][data-b="{b}"]')
        for j in comp: s.tap(f'[data-act=kind][data-j="{j}"]')          # someone else -> the easiest computer player
        s.tap('[data-act=start]'); s.wait('X.G')
        if s.wait('X.ui.sheet', 2): s.tap('#lsheet .x')
        return s.ev('X.G.gid')
    def join(s, name, code): s.p.fill('#myname', name); s.p.fill('#jcode', code); s.tap('[data-act=joingo]')
    def table(s, code): s.tap('[data-act=astable]'); s.p.fill('#jcode', code); s.tap('[data-act=joingo]')
def same(*d): return len({x.ev('X.G.moves.length+X.P.stateHash(X.S)') for x in d}) == 1
def settle(*d, t=15):
    e = time.time() + t
    while time.time() < e:
        if all(x.ev('X.G&&X.S&&!X.playing') for x in d) and same(*d): return True
        time.sleep(.04)
    return False
where = lambda *d: [x.ev('[X.G.moves.length,X.P.stateHash(X.S),X.playing,X.S.cur,X.G.mySeat]') for x in d]
PICK = "(() => { const L=X.legal().filter(c=>!'xX'.includes(c[0])), g=L.filter(c=>c!=='n'), P=g.length?g:L; return P[(X.S.v*31+7)%P.length]; })()"
def play(devs, stop='false', watch=(), limit=1200, seen=None):
    for k in range(limit):
        if not settle(*devs, *watch): check('devices agree on the way', False, where(*devs, *watch)); return k
        if seen: seen()
        if devs[0].ev('!!X.S.over||' + stop): return k
        for d in devs:                                               # one device for several people: whoever is next takes it first
            if d.ev('!!document.querySelector("[data-act=mine]")'):
                if d.ev('X.legal().length>0&&!!document.querySelector("#deck .card")'): check('nothing is shown before the device is handed over', False)
                d.ev('X.DO.mine()')
        m = next((d for d in devs if d.ev('X.canAct()&&X.legal().length')), None)
        if not m:
            end = time.time() + 20                                   # a computer's turn: wait until it's somebody's here (or the game is over)
            while time.time() < end and not any(d.ev('!!X.S.over||(X.canAct()&&X.legal().length>0)') for d in devs): time.sleep(.05)
            if time.time() >= end: check('somebody can move', False, where(*devs, *watch)); return k
            continue
        m.ev(f'X.act({PICK})')
        if LIVE: time.sleep(PACE)                                      # the relay takes 120 messages a minute from one game
    return limit
def pair(b, x=0):
    a, c = Dev(b, 'Ann'), Dev(b, 'Ben'); code = a.host('Ann', x=x); c.join('Ben', code); return a, c, code, c.wait('X.G&&X.G.mySeat==="B"') and a.wait('X.G.roster.B')
# What this device must not show: the cards in other hands and packs, and the places still to open. Everything on the page counts, labels and picture addresses too, and what the 3D valley was handed.
HIDDEN = '(() => {' + open(os.path.join(ROOT, 'tests', 'hidden.js'), encoding='utf-8').read() + '})()'

def t_two(b):
    a, c, code, ok = pair(b); check('joins by code in the second seat', ok); check('names agree', settle(a, c) and a.ev('JSON.stringify(X.G.names)') == c.ev('JSON.stringify(X.G.names)'), (a.ev('X.G.names'), c.ev('X.G.names')))
    # the check itself: my open hand must sound the alarm when the screen is read as the table's or the other player's, and not when it is read as mine
    a.tap('.nv[data-act=hand]'); a.p.wait_for_timeout(300); as_ = lambda w: a.ev(HIDDEN.replace('(() => {', f"(() => {{ const who='{w}';", 1)); check('the check for hidden things finds an open hand', bool(as_('T')) and bool(as_('B')) and not as_('A') and not a.ev(HIDDEN), [len(as_(w)) for w in 'TBA']); a.p.keyboard.press('Escape'); a.ev('X.DO.close()')
    leak = []; play([a, c], seen=lambda: leak.extend(x for d in (a, c) for x in d.ev(HIDDEN)))
    check('a whole game ends the same on both', same(a, c) and a.ev('!!X.S.over') and c.ev('!!X.S.over'), where(a, c)); check('no hand and no coming place is ever shown', not leak, leak[:4]); check('both see the scores', a.wait('document.querySelector(".s-over table")') and c.wait('document.querySelector(".s-over table")'))
    a.tap('[data-act=rematch]'); check('the other gets an invite', c.wait('X.ui.invite')); c.tap('[data-act=invjoin]'); check('and joins the next game with the same name', c.wait('X.G.gid!=="' + code + '"&&X.G.mySeat==="B"') and a.wait('X.G.roster.B') and settle(a, c) and c.ev('X.G.names.B') == 'Ben')
def t_six(b):
    d = [Dev(b, 'P%d' % i) for i in range(4)]; code = d[0].host('P0', 6, (4, 5), 63 | 128); check('six seats, two of them the computer, every option', d[0].ev('X.G.n===6&&Object.keys(X.G.bots).length===2&&X.G.x===191'), d[0].ev('[X.G.n,X.G.bots,X.G.x]'))
    for i in range(1, 4): d[i].join('P%d' % i, code)
    ok = all(x.wait('X.G&&X.G.mySeat') for x in d); check('three guests get three different seats', ok and len({x.ev('X.G.mySeat') for x in d}) == 4, [x.ev('X.G&&X.G.mySeat') for x in d])
    late = Dev(b, 'Late'); late.join('Late', code); late.p.wait_for_timeout(1800); check('a seventh can’t take a seat', late.ev('!X.G||!X.G.mySeat')); print('     late device sees:', late.p.inner_text('#layer')[:120].replace('\n', ' / ')); late.ctx.close()
    leak = []; k = play(d, 'X.S.moon>3', limit=500, seen=lambda: leak.extend(x for q in d for x in q.ev(HIDDEN))); check('a hearth-night with six, all agree', settle(*d) and d[0].ev('X.S.moon>3'), (k, where(*d))); check('nothing leaks among six, first cards passed on', not leak, leak[:4]); check('names agree everywhere', len({x.ev('JSON.stringify(X.G.names)') for x in d}) == 1)
def t_table(b):
    a, c, code, _ = pair(b); settle(a, c); t = Dev(b, 'Table'); t.table(code); check('the table joins with no seat', t.wait('X.G&&X.G.table&&X.G.known&&!X.G.mySeat')); leak = []
    play([a, c], 'X.G.moves.length>40', watch=[t], seen=lambda: leak.extend(t.ev(HIDDEN))); check('the table never shows a hand', not leak, leak[:4]); check('the table never gets cards to touch', t.ev("X.legal().every(c=>!/^[hfd]/.test(c))"))
    for _ in range(200):
        settle(a, c, t)
        if t.ev("X.canAct()&&X.S.ask.k==='turn'&&X.legal().includes('pf')"): break
        m = next((d for d in (a, c) if d.ev('X.canAct()')), a); m.ev(f'X.act({PICK})')
    n = t.ev('X.G.moves.length'); t.ev("X.act('pf')"); check('a turn can be played on the table', settle(a, c, t) and a.ev('X.G.moves.length') == n + 1, where(a, c, t))
def t_resume(b):
    a, c, code, _ = pair(b); play([a, c], 'X.G.moves.length>20'); n = a.ev('X.G.moves.length'); h = Dev(b, 'Ben2'); h.join('Ben', code); check('a new device is asked who it is', h.wait("X.ui.sheet&&X.ui.sheet.k==='seat'")); h.tap('[data-act=seatpick][data-s=B]'); check('and takes its seat back', h.wait('X.G&&X.G.mySeat==="B"') and settle(a, h) and h.ev('X.G.moves.length') >= n)
    c.ctx.close(); play([a, h], f'X.G.moves.length>{n + 10}'); check('the game goes on from there', same(a, h)); a.p.close(); a.open(); check('a closed page comes back to its game', a.wait('X.G&&X.G.gid==="' + code + '"&&X.G.mySeat==="A"') and settle(a, h))
def t_crossed(b):
    a, c, _, _ = pair(b); play([a, c], "X.S.ask.k==='turn'&&X.G.moves.length>3"); t = next(d for d in (a, c) if d.ev('X.canAct()')); o = c if t is a else a
    RELAY.lag = .4; h = o.ev('X.G.moves.length'); t.ev(f'X.act({PICK})'); time.sleep(1.6); RELAY.lag = 0; check('a slow line still gets there', settle(a, c) and o.ev('X.G.moves.length') >= h + 1, where(a, c))
    RELAY.go_down(); m = next((d for d in (a, c) if d.ev('X.canAct()')), t); m.ev(f'X.act({PICK})'); time.sleep(.5); RELAY.come_up(); check('moves made while offline arrive afterwards', settle(a, c, t=30), where(a, c)); play([a, c], 'X.G.moves.length>18'); check('and play goes on', same(a, c))
def t_undo(b):
    a, c, _, _ = pair(b); did = False
    for _ in range(80):
        settle(a, c); t = next((d for d in (a, c) if d.ev('X.canAct()')), None)
        if not t: continue
        if t.ev("X.S.ask.k==='turn'&&X.legal().includes('pa')"):
            before = t.ev('X.P.stateHash(X.S)'); t.ev("X.act('pa')"); settle(a, c)
            if t.ev("X.S.ask.k==='plough'") and t.p.locator('[data-act=undo]').count(): t.tap('[data-act=undo]'); did = True; check('a take-back reaches the other device', settle(a, c) and a.ev("X.G.moves.slice(-1)[0]") == 'u' and c.ev('X.P.stateHash(X.S)') == before, where(a, c)); break
        t.ev(f'X.act({PICK})')
    check('a take-back was offered', did); play([a, c], 'X.G.moves.length>24'); check('and play goes on after it', same(a, c))
def t_upgrade(b):
    a = Dev(b, 'Solo'); a.p.fill('#myname', 'Solo'); a.tap('[data-act=n][data-n="2"]'); a.tap('[data-act=start]'); a.wait('X.S&&!X.playing'); play([a], 'X.G.moves.length>14'); n = a.ev('X.G.moves.length'); a.ev("X.DO.link()"); a.tap('[data-act=upgo]'); check('a game on one device gets a code', a.wait("X.G.role==='host'")); code = a.ev('X.G.gid')
    t = Dev(b, 'Table'); t.table(code); check('another device catches up on every move', t.wait('X.G&&X.G.known') and settle(a, t) and t.ev('X.G.moves.length') >= n, where(a))
def t_shared(b):
    a = Dev(b, 'Ann'); a.p.fill('#myname', 'Ann'); a.tap('[data-act=n][data-n="3"]'); [a.tap('[data-act=kind][data-j="1"]') for _ in range(2)]; a.tap('[data-act=start]'); a.wait('X.S&&!X.playing')
    check('two people share this device, one is the computer', a.ev("Object.keys(X.G.bots).join()") == 'C', a.ev('X.G.bots')); gates = []
    def look():
        if a.ev('!!document.querySelector("[data-act=mine]")'): gates.append(a.ev("(() => { const w=X.S.cur, t=document.querySelector('#g').innerHTML; return [...X.S.P[w].folk,...X.S.P[w].fits].some(c=>t.includes(C[c].name)) })()"))
    play([a], seen=look); check('the device is handed over face down', len(gates) > 10 and not any(gates), gates[:5]); check('a whole shared game ends', a.ev('!!X.S.over'))
def t_onedev(b):
    a, c, _, _ = pair(b); play([a, c], 'X.G.moves.length>10'); a.ev('X.DO.onedev()'); check('one device can play every seat', c.wait('X.G.oneSeat==="A"')); play([a], 'X.G.moves.length>26'); check('the other follows along and can’t play', settle(a, c) and not c.ev('X.canAct()')); a.ev('X.DO.manydev()'); check('and back to several', c.wait('!X.G.oneSeat') and settle(a, c)); play([a, c], 'X.G.moves.length>36'); check('with everybody playing again', same(a, c))
def t_fill(b):
    a = Dev(b, 'Ann'); a.host('Ann', 3); check('two seats wait', a.ev('X.G.n===3&&!X.G.roster.B&&!X.G.roster.C')); a.ev('X.DO.link()'); a.tap('[data-act=fill]'); check('the computer takes them', a.ev('Object.keys(X.G.bots).length') == 2); a.tap('#lsheet .x'); play([a], 'X.S.moon>2'); check('and plays', a.ev('X.S.moon>2'))
def t_small(b):
    a = Dev(b, 'Ann'); a.p.fill('#myname', 'Ann'); a.tap('[data-act=mode][data-v="1"]'); a.tap('[data-act=barns]'); a.tap('[data-act=via][data-v=internet]'); a.tap('[data-act=start]'); a.wait('X.G'); a.wait('X.ui.sheet', 2) and a.tap('#lsheet .x'); code = a.ev('X.G.gid')
    check('the Small Fold starts from its button, with More Barns', a.ev('X.G.x===768&&X.G.n===2&&X.S.x===768'), a.ev('[X.G.x,X.G.n]')); c = Dev(b, 'Ben'); c.join('Ben', code); check('a guest gets the same game', c.wait('X.G&&X.G.mySeat==="B"&&X.S&&X.S.x===768') and settle(a, c))
    t = Dev(b, 'Table'); t.table(code); t.wait('X.G&&X.G.known'); play([a, c], watch=[t]); check('a whole Small Fold ends the same on three devices', same(a, c, t) and a.ev('!!X.S.over&&X.S.moon===8'), where(a, c, t)); check('and shows its scores', a.wait('document.querySelector(".s-over table")') and 'The Show' in a.p.inner_text('.s-over'))
    a.tap('[data-act=rematch]'); check('playing again stays a Small Fold', c.wait('X.ui.invite') and a.ev('X.G.x') == 768)
def t_newer(b):
    a, c = Dev(b, 'Ann'), Dev(b, 'Old'); code = a.host('Ann'); c.ev(f"X.onText('N{code}z200AAnn','internet',0)"); g = Dev(b, 'Old2'); g.p.evaluate("c => { __HF.games[c]={gid:c,role:'join',n:2,x:0,names:{},bots:{},moves:[],roster:{},net:{internet:true},known:false}; __HF.openGame(c); __HF.onText('N'+c+'z200AAnn','internet',0); }", 'zzz11'); check('a game with newer rules says Update needed', g.wait("document.body.innerText.includes('Update needed')"))
def t_alerts(b):
    a, c = Dev(b, 'Ann', '{"fast":true,"x":0,"alerts":true}'), Dev(b, 'Ben', '{"fast":true,"x":0,"alerts":true}'); code = a.host('Ann'); c.join('Ben', code); c.wait('X.G&&X.G.mySeat==="B"'); settle(a, c); play([a, c], 'X.G.moves.length>5&&X.S.cur==="B"&&X.S.ask.k==="turn"'); a.p.goto('about:blank'); time.sleep(.6); k = len(RELAY.alerts)
    for _ in range(30):
        if not c.ev('X.canAct()'): break
        c.ev(f'X.act({PICK})'); c.wait('!X.playing')
    time.sleep(1.2); new = RELAY.alerts[k:]; check('a player who has put the game away gets an alert', len(new) == 1, new); link = new[0]['click'] if new else ''; print('     alert:', new[0]['title'] + ' | ' + new[0]['message'] if new else '-')
    e = Dev(b, 'Ann3'); e.p.close(); e.open('?' + link.split('?')[-1]); check('its link opens that seat', bool(link) and e.wait('X.G&&X.G.mySeat==="A"') and settle(e, c), link)
def t_app(b):
    # what the app's home page is told: only games in progress, and it can open one by its code
    a = Dev(b, 'Ann'); a.ctx.add_init_script("window.__told=[]; window.webkit={messageHandlers:{app:{postMessage:m=>window.__told.push(m)}}};"); a.p.close(); a.open(); a.p.fill('#myname', 'Ann'); a.tap('[data-act=start]'); a.wait('X.S&&!X.playing'); play([a], 'X.G.moves.length>6'); a.p.wait_for_timeout(500)
    m = a.p.evaluate("() => window.__told.filter(m => m.op==='ongoing').pop()"); print('     told:', m); g = a.ev('X.G.gid'); check('the app hears of the game in progress', bool(m) and len(m['list']) == 1 and m['list'][0]['id'] == g and m['list'][0]['detail'] and m['list'][0]['mode'] == 'Vs computer', m)
    a.ev('X.goHome()'); check('and can open it', a.p.evaluate('g => window.__openSaved(g)', g) is True and a.ev('X.G&&X.G.gid') == g); check('not one that isn’t there', a.p.evaluate("() => window.__openSaved('nope1')") is False)
    keys = a.p.evaluate('() => JSON.stringify(localStorage)'); a.p.close(); a.open('?applist=1'); a.p.wait_for_timeout(500); m = a.p.evaluate("() => window.__told"); check('asked for the list alone, it does nothing else', len(m) == 1 and m[0]['list'][0]['id'] == g and a.p.evaluate('() => JSON.stringify(localStorage)') == keys, m)
    check('and says that it can delete', m[0].get('canDelete') is True, m)
    a.p.close(); a.open('?open=' + g); check('an address can open one game', a.wait(f"X.G&&X.G.gid==='{g}'"))
    # deleting from the app's home page: the open game, one that isn't there, and one while the game isn't loaded
    a.ev('X.goHome()'); a.tap('[data-act=start]'); a.wait('X.S&&!X.playing'); play([a], 'X.G.moves.length>4'); g2 = a.ev('X.G.gid'); check('two games in progress', g2 != g and a.ev('Object.keys(X.games).length') >= 2)
    ok = a.p.evaluate('g => window.__deleteSaved(g)', g2); m = a.p.evaluate("() => window.__told.filter(m => m.op==='ongoing').pop()"); check('the open game is deleted and the page is at home', ok is True and a.ev('X.ui.home') is True and a.ev(f"!X.games['{g2}']") and [z['id'] for z in m['list']] == [g] and m['canDelete'] is True, m); check('one that isn’t there is not', a.p.evaluate("() => window.__deleteSaved('nope1')") is False)
    a.p.wait_for_timeout(400); k = a.p.evaluate("() => { const o={...localStorage}; delete o['hearthfold.games']; delete o['hearthfold.cur']; return JSON.stringify(o); }"); a.p.close(); a.open('?appdelete=' + g); a.p.wait_for_timeout(500); m = a.p.evaluate("() => window.__told.filter(m => m.op==='ongoing')")
    check('deleted without opening anything, and told once', len(m) == 1 and m[0]['list'] == [] and m[0]['canDelete'] is True and a.p.evaluate("() => { const o={...localStorage}; delete o['hearthfold.games']; delete o['hearthfold.cur']; return JSON.stringify(o); }") == k and g not in a.p.evaluate("() => localStorage['hearthfold.games']+localStorage['hearthfold.cur']"), m)
    a.p.close(); a.open(); check('and it stays deleted', a.ev(f"!X.games['{g}']") and a.ev('X.ui.home') is True)
    # the app's own switches for sound
    on = "() => { const o={}; const f=SX.on, m=SX.musicOn; SX.on=v => { o.fx=v; f(v); }; SX.musicOn=v => { o.music=v; m(v); }; window.__sw=o; }"; a.p.evaluate(on); say = lambda fx, mu: a.p.evaluate("([fx,music]) => { window.__appAudio={fx,music}; dispatchEvent(new Event('appaudio')); return [window.__sw.fx,window.__sw.music]; }", [fx, mu])
    check('the app’s switches count at once', [say(False, True), say(True, False), say(True, True)] == [[False, True], [True, False], [True, True]]); say(False, False); a.ev('X.DO.settings()'); check('and the settings say so', a.p.inner_text('.sheet').count('Off in Pocket Table’s settings') == 2)

def t_appname(b):
    # one name for all games of the app: taken from it, told to it, and nothing of the kind on the website or when only the list is asked for
    a = Dev(b, 'Ann'); a.ctx.add_init_script("window.__told=[]; window.webkit={messageHandlers:{app:{postMessage:m=>window.__told.push(m)}}}; window.__appPlayer={name:sessionStorage.an||''};"); say = lambda: a.p.evaluate("() => window.__told.filter(m => m.op==='name').map(m => m.name)")
    own = lambda: a.p.evaluate("() => JSON.parse(localStorage['hearthfold.name']||'\"\"')"); box = lambda: a.p.input_value('#myname'); again = lambda n, q='': (a.p.evaluate("n => { sessionStorage.an=n; }", n), a.p.goto(URL + q), a.p.wait_for_timeout(500))
    a.p.evaluate("() => localStorage.removeItem('hearthfold.name')"); again(''); check('no name anywhere: nothing is told', say() == [] and box() == '')
    a.p.locator('#myname').press_sequentially('Mary B', delay=40); a.p.wait_for_timeout(900); check('a typed name is told once, when the typing has stopped', say() == ['Mary B'] and own() == 'Mary B', [say(), own()])
    again(''); check('a saved name is offered once at the start', say() == ['Mary B'], say()); again('', '?applist=1'); check('not when only the list is asked for', say() == [], say())
    again('Bartholomew'); check('the app’s name is used, cut to eight letters, and not sent back', box() == 'Bartholo' and own() == 'Bartholo' and say() == [], [box(), say()])
    a.p.evaluate("() => { window.__appPlayer={name:'Ottilie'}; dispatchEvent(new Event('appplayer')); }"); check('a change counts at once', box() == 'Ottilie' and own() == 'Ottilie' and say() == []); a.tap('[data-act=start]'); a.wait('X.S'); check('new games have it', a.ev('X.G.names.A') == 'Ottilie')
    a.p.evaluate("() => { window.__appPlayer={name:'Rosa'}; dispatchEvent(new Event('appplayer')); }"); check('a game already begun keeps its names', a.ev('X.G.names.A') == 'Ottilie'); a.ev('X.goHome()'); check('and the home screen has the new one', box() == 'Rosa')
    again('李'); check('a name with no letter this game can use changes nothing', box() == 'Rosa' and say() == [], [box(), say()])

def t_report(b):
    # "Report a problem": from home and the menu, kept while there is no relay, and handed over in the app
    import json, re
    shots = os.environ.get('SHOTS'); RELAY.reports.clear(); RELAY.report_status = 0
    a = Dev(b, 'Ann'); sh = a.p.locator('#report-sheet'); q = lambda: json.loads(a.p.evaluate("() => localStorage['report.queue.v1']||'[]'"))
    def got(n, t=12):
        e = time.time() + t
        while time.time() < e and len(RELAY.reports) < n: a.p.wait_for_timeout(100)
        return len(RELAY.reports) == n
    def send(text): sh.locator('textarea').fill(text); sh.locator('.go').click()
    def says(w): a.p.wait_for_function("w => { const h=document.querySelector('#report-sheet'); return h&&h.shadowRoot.querySelector('.say').textContent.includes(w); }", arg=w, timeout=9000)
    gone = lambda: a.p.wait_for_function("() => !document.querySelector('#report-sheet')", timeout=6000)
    def menu(): a.tap('[data-act=menu]'); a.tap('.sheet [data-act=report]'); sh.locator('textarea').wait_for()
    a.p.fill('#myname', 'Ann'); a.tap('#home [data-act=report]'); sh.locator('textarea').wait_for(); check('the home screen opens the report', sh.locator('h2').inner_text() == 'Report a problem' and sh.locator('.go').is_disabled() and a.p.input_value('#myname') == 'Ann')
    if shots: a.p.wait_for_timeout(300); a.p.screenshot(path=f'{shots}/hearthfold-home.png')
    send('The home screen looks odd'); ok = got(1); r = RELAY.reports[0] if ok else {}; build = a.p.evaluate("() => document.querySelector('meta[name=build]').content")
    check('it arrives with the words and the build', ok and [r.get(k) for k in ('game', 'where', 'text', 'build')] == ['hearthfold', 'web', 'The home screen looks odd', build], r and [r.get(k) for k in ('game', 'where', 'text', 'build')]); check('and says it was the home screen', ok and r['state']['home'] is True and r['state']['game'] is None); gone()
    a.tap('[data-act=start]'); a.wait('X.S&&!X.playing'); play([a], 'X.G.moves.length>6'); a.wait('!X.playing&&X.canAct()'); now = lambda: a.ev("JSON.stringify([X.G.moves,X.ui.sheet,X.ui.pre,X.ui.view])"); was = now()
    menu(); check('from the menu: the menu closes and the report opens', sh.count() == 1 and a.ev('!X.ui.sheet'))
    if shots: a.p.wait_for_timeout(300); a.p.screenshot(path=f'{shots}/hearthfold-menu.png')
    a.p.keyboard.press('Escape'); check('Escape closes it', sh.count() == 0); menu(); sh.locator('.no').click(); check('so does Cancel', sh.count() == 0)
    menu(); sh.locator('textarea').click()
    for k in ('t', 'a', 'k', 'e', 'Space', 'Enter', '1', 'Backspace', 'ArrowLeft', 'u'): a.p.keyboard.press(k)
    check('what is typed stays in the report', sh.locator('textarea').input_value() == 'take u\n', repr(sh.locator('textarea').input_value())); a.p.keyboard.press('Escape'); check('and the game is as it was', now() == was)
    a.p.evaluate("() => { const g=window.__HF.G; g.nonce='seat-secret'; g.sentA='mine3333'; g.held=[['A'+g.gid+'Bheld-secret','internet',1]]; g.fromLater='new-secret'; g.alertIds={B:'alert-secret'}; g.roster.B={nonce:'other-seat-secret'}; }"); menu(); send('A move went wrong'); ok = got(2); st = (RELAY.reports[1]['state'] if ok else None) or {}; g = st.get('game') or {}
    check('the game goes with it, move for move', ok and st['home'] is False and g['gid'] == a.ev('X.G.gid') and g['moves'] == a.ev('X.G.moves') and st['at']['hash'] == a.ev('X.P.stateHash(X.S)') and RELAY.reports[1]['name'] == 'Ann', st.get('at')); gone(); check('and nothing that could claim a seat or send an alert', ok and '-secret' not in json.dumps(RELAY.reports[1]) and 'mine3333' not in json.dumps(RELAY.reports[1]) and [g.get('sentA'), g.get('held'), 'B' in g['taken'], 'fromLater' in g['others']] == ['set', 1, True, True], json.dumps(st)[:300]); a.p.evaluate("() => { const g=window.__HF.G; delete g.nonce; delete g.sentA; delete g.held; delete g.fromLater; delete g.alertIds; delete g.roster.B; }")
    a.p.evaluate("g => { window.__again=(() => { const X=window.__HF; let s=X.P.fresh(g); for(const m of g.moves) s=X.P.step(s,m); return X.P.stateHash(s[s.length-1]); })(); }", g); check('and plays again to the same place from the report alone', a.p.evaluate('() => window.__again') == st['at']['hash'])
    menu(); sh.locator('input.st').uncheck(); send('No game please'); check('unticked, no game goes', got(3) and RELAY.reports[2].get('state') is None); gone(); n0 = len(ERRS)
    a.p.evaluate("() => { setTimeout(() => { throw new Error('boom in a test'); }); }"); a.p.wait_for_timeout(300); menu(); send('After an error'); check('a recent error goes with it', got(4) and any('boom in a test' in e for e in RELAY.reports[3]['errors'])); gone()
    RELAY.report_status = 404; menu(); send('An old relay'); says('Kept on this device'); check('a relay that can’t take it yet: kept, not called sent', len(q()) == 1); gone()
    RELAY.report_status = 400; menu(); send('Not a report'); says('refused'); check('refused: dropped, and it says so', q() == []); gone(); RELAY.report_status = 0
    RELAY.go_down(); menu(); send('While offline'); says('Kept on this device'); check('without internet it is kept', len(q()) == 1 and len(RELAY.reports) == 4); gone(); RELAY.come_up()
    a.p.close(); a.open(); check('and goes by itself later', got(5) and RELAY.reports[4]['text'] == 'While offline' and a.wait("!localStorage['report.queue.v1']")); del ERRS[n0:]; sh = a.p.locator('#report-sheet')
    a.ev("X.DO.learn()"); a.p.locator('[data-act=lesson]').first.click(); a.wait('X.G&&X.G.lesson'); a.p.wait_for_timeout(600); a.ev('X.DO.menu()'); a.tap('.sheet [data-act=report]'); check('a lesson’s menu has it too', sh.count() == 1); a.p.keyboard.press('Escape')
    c = Dev(b, 'App'); c.ctx.add_init_script("window.__told=[]; window.webkit={messageHandlers:{app:{postMessage:m=>window.__told.push(m)}}};"); c.p.close(); c.open(); c.tap('#home [data-act=report]'); c.p.wait_for_function("() => window.__told.some(m => m.op==='snap')", timeout=4000)
    c.p.evaluate("() => window.__reportSnapped('data:image/jpeg;base64,/9j/4AAQ')"); sh = c.p.locator('#report-sheet'); sh.locator('input.sh').wait_for(); check('in the app: a picture of the screen, no file to pick', sh.locator('input[type=file]').count() == 0)
    send('From the app'); c.p.wait_for_function("() => window.__told.some(m => m.op==='report')", timeout=4000); m = c.p.evaluate("() => window.__told.find(m => m.op==='report')"); check('the app is handed it', [m['shot'], m['report']['game'], m['report']['where'], m['report']['text']] == [True, 'hearthfold', 'app', 'From the app'], m); c.p.evaluate('() => window.__reportDone({sent:true})')
    c.p.wait_for_function("() => { const h=document.querySelector('#report-sheet'); return h&&/Sent/.test(h.shadowRoot.querySelector('.say').textContent); }", timeout=4000); check('and nothing went to the relay from the page', len(RELAY.reports) == 5); c.p.close()
    # a real online game, reported by the guest: its record goes, its seat codes don't
    h, a = Dev(b, 'Bo'), Dev(b, 'Cy'); code = h.host('Bo'); a.join('Cy', code); a.wait('X.S&&X.G.mySeat'); settle(h, a); sh = a.p.locator('#report-sheet'); had = 'nonce' in a.p.evaluate('() => JSON.stringify(window.__HF.G)'); menu(); send('Online'); ok = got(6); st = json.dumps(RELAY.reports[5]['state']) if ok else ''
    check('an online game is reported without its seat codes', ok and had and code in st and 'nonce' not in st and 'alertId' not in st, [had, st[:200]])
    # stuck while joining: a line with the host's alert code came before the game itself
    k = Dev(b, 'Di'); k.join('Di', 'k3x9q'); k.wait('X.G'); k.p.evaluate("() => window.__HF.onText('Ak3x9qAhostcode','internet',Date.now()/1000)"); raw = k.ev('X.G.held'); k.p.evaluate('() => window.__HF.DO.report()'); sh = k.p.locator('#report-sheet'); send('Stuck joining'); a = k; ok = got(7); st = RELAY.reports[6]['state'] if ok else {}
    check('a device stuck joining: reported without the lines it was sent', ok and raw and 'hostcode' in json.dumps(raw) and 'hostcode' not in json.dumps(RELAY.reports[6]) and st['game']['held'] == 1 and st['game']['gid'] == 'k3x9q', [raw, st and st.get('game')])

if __name__ == '__main__':
    want = sys.argv[1:]
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        for n, f in [(k[2:], v) for k, v in list(globals().items()) if k.startswith('t_')]:
            if want and n not in want: continue
            print('--', n, flush=True); t0 = time.time()
            try: f(b)
            except Exception as e: check(n + ' ran to the end', False, repr(e)[:500])
            RELAY.lag = 0; RELAY.come_up() if RELAY.down else None
            for c in list(b.contexts): c.close()
            print(f'     {time.time() - t0:.0f} s', flush=True)
        b.close()
    check('no page complained', not ERRS, ERRS[:5]); print('FAILED: ' + ', '.join(FAILS) if FAILS else 'all passed'); sys.exit(1 if FAILS else 0)
