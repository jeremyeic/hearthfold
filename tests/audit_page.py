#!/usr/bin/env python3
"""Audit of the page: one proof per finding, real pages in Chrome and the mock relay. audit_page.py [test names]. WRONG = the finding stands, fine = it doesn't (any more)."""
import json, os, sys, time
from playwright.sync_api import sync_playwright
import e2e
from e2e import Dev, RELAY, settle, same, where, play, pair, PICK, ERRS
WRONG = []
def say(t, ok, d=''): print(('fine   ' if ok else 'WRONG  ') + t + (f'  {str(d)[:420]}' if d != '' else ''), flush=True); ok or WRONG.append(t)
def solo(b, n=1, taps=(), prefs='{"fast":true,"x":0}'):
    a = Dev(b, 'Ann', prefs); a.p.fill('#myname', 'Ann'); a.tap(f'[data-act=n][data-n="{n}"]'); [a.tap(t) for t in taps]; return a
# to the end of a game alone in one go, the last move as a player makes it; folk first, so somebody can come along
END = "(() => { const D=X, G=D.G; let S=X.E.newGame({gid:G.gid,n:1,x:G.x,keep:G.keep}); G.moves=[]; const next=S => { const L=X.E.legal(S); return S.ask.k==='turn'&&L.includes('pe')&&!S.P.A.done.some(z => z.c[0]!=='z')?'pe':S.ask.k==='folk'?L.find(c => c!=='n')||L[0]:L.includes('n')?'n':L[(S.v*31+7)%L.length]; }; for(;;){ const c=next(S), T=X.E.apply(S,c); if(T.over){ D.openGame(G.gid); setTimeout(() => D.act(c),60); return 1; } G.moves.push(c); S=T; } })()"

def t_lease(b):
    a = solo(b); a.tap('[data-act=lease]'); a.tap('.sheet [data-act=leasego]'); a.wait('X.G&&X.G.lease===0'); g = a.ev('X.G.gid'); a.ev('(X.MARKS[0]=-99)'); a.ev(END); a.p.wait_for_selector('.s-over [data-act=leasego]', timeout=20000)
    on = '.s-over [data-act=leasego]'; way = lambda: a.p.locator(on).count() > 0 and 'Low Beck' in a.p.inner_text(on)
    a.tap('.s-over [data-act=close]'); a.p.wait_for_timeout(100); k = a.p.locator('#panel [data-act=scores]').count(); k and a.tap('#panel [data-act=scores]'); say('after Look around a button leads back to the way on', k > 0 and way())
    a.ev('X.goHome()'); a.tap('[data-act=n][data-n="1"]'); a.tap('[data-act=lease]'); m = a.p.inner_text('.sheet [data-act=leasego]'); a.tap('.sheet [data-act=leasego]'); a.p.wait_for_timeout(300); say('a croft that was won stays won after Home', a.ev('X.G.gid') == g and way(), [m, a.ev('[X.G.lease,X.lease.at]')])
    a.p.close(); a.open(); a.ev('(X.MARKS[0]=-99)'); a.ev('X.ui.home') or a.ev('X.goHome()'); a.tap('[data-act=n][data-n="1"]'); a.tap('[data-act=lease]'); a.tap('.sheet [data-act=leasego]'); a.p.wait_for_timeout(300); c = a.p.locator('.s-over [data-act=along]').first; who = c.get_attribute('data-c'); c.click(); a.tap(on); a.p.wait_for_timeout(300); say('and after closing the page too: on to the second croft with somebody along', a.ev('X.G.lease===1') and who in a.ev('X.S.P.A.folk') and a.ev('X.lease.at') == 1, [who, a.ev('[X.G.lease,X.lease.at,X.lease.kept]')])
    a.ev(f"(X.goHome(),X.openGame('{g}'),X.DO.scores())"); a.p.wait_for_timeout(200); say('the first croft, looked at again, doesn’t offer the way on twice', a.p.locator(on).count() == 0, a.p.inner_text('.s-over')[:160].replace('\n', ' / '))
    # the same after falling short
    a.ev('X.DO.close()'); a.ev('X.goHome()'); a.ev('(X.MARKS[1]=999)'); a.tap('[data-act=n][data-n="1"]'); a.tap('[data-act=lease]'); a.tap('.sheet [data-act=leasego]'); a.wait('X.G&&X.G.lease===1'); g = a.ev('X.G.gid'); a.ev(END); a.p.wait_for_selector(on, timeout=20000); a.tap('.s-over [data-act=home]'); a.tap('[data-act=n][data-n="1"]'); a.tap('[data-act=lease]'); m = a.p.inner_text('.sheet [data-act=leasego]'); a.tap('.sheet [data-act=leasego]'); a.p.wait_for_timeout(300); say('falling short, then Home: the same croft anew', a.ev('X.G.lease===1&&!X.S.over') and a.ev('X.G.gid') != g and who in a.ev('X.G.keep'), [m, a.ev('[X.G.lease,X.G.keep]')])
def t_leasedevs(b):
    a = solo(b); a.tap('[data-act=lease]'); a.tap('.sheet [data-act=leasego]'); a.wait('X.G&&X.G.lease===0'); a.ev('(X.MARKS[0]=-99)'); a.ev(END); a.p.wait_for_selector('.s-over [data-act=along]', timeout=20000); a.tap('.s-over [data-act=along]'); a.tap('.s-over [data-act=leasego]'); a.wait('X.G&&X.G.lease===1&&X.S.ask')
    for _ in range(4): a.ev('X.act(X.legal()[0])'); a.wait('!X.playing')
    a.ev('X.DO.link()'); a.tap('[data-act=upgo]'); a.wait("X.G.role==='host'"); t = Dev(b, 'Table'); t.table(a.ev('X.G.gid')); t.wait('X.G&&X.G.known'); ok = settle(a, t, t=6); say('a Lease croft with somebody along is the same on the table', ok, where(a, t))
def t_full(b):
    a = solo(b, 2); a.tap('[data-act=start]'); a.wait('X.S&&!X.playing'); play([a], 'X.G.moves.length>6'); n = a.ev('X.G.moves.length'); a.p.evaluate("() => { Storage.prototype.setItem=() => { throw new DOMException('full','QuotaExceededError'); }; }"); play([a], f'X.G.moves.length>{n + 8}')
    told = a.p.inner_text('body'); w = [z for z in ('storage', 'saved', 'space', 'room on') if z in told.lower()]; k = a.ev('X.G.moves.length'); a.ev('X.DO.menu()'); m = a.p.inner_text('#lsheet .sheet'); a.p.close(); a.open(); a.wait('X.G', 4); say('storage full: the player is told that nothing is kept', bool(w), [f'{k} moves played, {a.ev("X.G&&X.G.moves.length")} after a reload', 'the menu says', 'Your game is saved' in m])
def t_links(b):
    for q in ('?g=abcd1&s=A&h=A&n=2.5&x=0', '?g=abcd2&s=B&h=A&n=2&x=1e9', '?g=abcd3&s=B&h=A&n=2&x=abc', '?g=abcd4&s=F&h=A&n=2&x=0', '?g=abcd5&s=B&h=A&n=2&x=0.5', '?g=abcd6&s=B&h=A&n=2&x=-1', '?j=abcd7', '?open=zzzzz'):
        a = Dev(b, 'Link'); k = len(ERRS); a.p.close(); a.open(q); a.p.wait_for_timeout(500); one = [ERRS[k:][:1], a.p.evaluate('() => [!!window.__HF, window.__HF&&!!window.__HF.S, document.body.innerText.trim().length, localStorage.getItem("hearthfold.cur")]')]; k = len(ERRS); a.p.close(); a.open(); a.p.wait_for_timeout(400); two = [ERRS[k:][:1], a.p.evaluate('() => [!!window.__HF, document.body.innerText.trim().length, window.__HF&&window.__HF.G&&[window.__HF.G.n,window.__HF.G.x,window.__HF.G.mySeat]]')]
        say('link ' + q, not one[0] and not two[0] and two[1][1] > 50, [one, 'started again', two]); a.ctx.close()
def t_hostile(b):
    a, c, code, _ = pair(b); play([a, c], 'X.G.moves.length>8'); T = 'hearthfold'
    topic = next((k for k in RELAY.msgs if code in k), None); print('       topic', topic)
    seen = lambda d: d.ev('[X.canAct(),X.G.oneSeat,X.G.bots,X.G.names,X.S.cur,X.G.mySeat,X.legal().length]')
    for name, lines in (('X for a seat that is not in the game', [f'X{code}F']), ('C that makes both people computers', [f'C{code}A1B1']), ('K that gives seat A away', [f'K{code}Azz9Bad']), ('a name with HTML', [f'K{code}B000<img src=x onerror=alert(1)>', f'H{code}zz1-<b>x</b>'])):
        before = [seen(a), seen(c)]; RELAY.add(topic, '\n'.join(lines)); time.sleep(1.2); say(name + ' changes nothing', [seen(a), seen(c)] == before, [before, 'then', seen(a), seen(c)])
        for d in (a, c): d.ev("(X.G.oneSeat=null,X.G.bots={},1)")
    n = RELAY.posts; RELAY.add(topic, f'M{code}zzpaq'); time.sleep(26); k = RELAY.posts - n; time.sleep(24); say('one odd move line far ahead does not keep the devices asking', RELAY.posts - n - k == 0, f'{k} posts in the first 26 s, {RELAY.posts - n - k} in the next 24 s')
def t_same(b):
    a, c, code, _ = pair(b); play([a, c], "X.S.cur==='B'&&X.S.ask.k==='turn'&&X.G.moves.length>3"); d = Dev(b, 'Ben2'); d.join('Ben', code); d.wait("X.ui.sheet&&X.ui.sheet.k==='seat'"); d.tap('[data-act=seatpick][data-s=B]'); d.wait('X.G&&X.G.mySeat==="B"'); settle(a, c, d); time.sleep(11)
    m = c.ev("X.legal().filter(k=>'pP'.includes(k[0]))"); RELAY.lag = .4; c.ev(f"X.act('{m[0]}')"); d.ev(f"X.act('{m[1]}')"); time.sleep(1.5); RELAY.lag = 0; t = [x.p.inner_text('#ltoast') for x in (c, d)]; say('two devices in one seat play at the same moment: all agree', settle(a, c, d), [m[:2], a.ev('X.G.moves.slice(-1)'), where(a, c, d)])
    say('and the one that gave way says so', any('Already played' in x for x in t), t); play([a, c, d], 'X.G.moves.length>14'); say('and play goes on', same(a, c, d))
def t_cross(b, undofirst=False):
    # the turn passes on at once, so a take-back can only cross a move of the same player: two devices in one seat
    a, c, code, _ = pair(b); play([a, c], "X.S.cur==='B'&&X.S.ask.k==='turn'&&X.G.moves.length>5"); d = Dev(b, 'Ben2'); d.join('Ben', code); d.wait("X.ui.sheet&&X.ui.sheet.k==='seat'"); d.tap('[data-act=seatpick][data-s=B]'); d.wait('X.G&&X.G.mySeat==="B"'); settle(a, c, d); time.sleep(11); done = False
    for _ in range(150):
        settle(a, c, d); t = next((x for x in (a, c) if x.ev('X.canAct()&&X.legal().length>0')), None)
        if not t: continue
        t.ev(f'X.act({PICK})'); settle(a, c, d)
        if t is a or not c.ev('X.canAct()') or not c.p.locator('[data-act=undo]').count(): continue
        RELAY.lag = .6; k = c.ev('X.G.moves.length'); back = lambda: c.p.evaluate("() => document.querySelector('[data-act=undo]').click()"); (back(), time.sleep(.15), d.ev(f'X.act({PICK})')) if undofirst else (d.ev(f'X.act({PICK})'), time.sleep(.15), back()); time.sleep(.2); mid = [x.ev(f'X.G.moves.slice({k})') for x in (a, c, d)]; time.sleep(3); RELAY.lag = 0; done = True
        say('a take-back that crosses the next move: all agree', settle(a, c, d), ['right after', mid, 'in the end', [x.ev(f'X.G.moves.slice({k})') for x in (a, c, d)], [x.p.inner_text('#ltoast') for x in (a, c, d)]]); break
    say('a take-back could cross a move', done); play([a, c, d], f'X.G.moves.length>{a.ev("X.G.moves.length") + 8}'); say('and play goes on', same(a, c, d))
def t_crossundo(b): t_cross(b, True)
def t_badinvite(b):
    for name, line in (('one player with an option that needs two', 'k180A1a0Bad'), ('somebody along who is no card', 'k100A1zzBad'), ('a set that asks for the draft alone', 'a13kABad')):
        g = Dev(b, 'Gus'); code = {'one': 'bad01', 'som': 'bad02', 'a s': 'bad03'}[name[:3]]; g.join('Gus', code); g.wait('X.G'); time.sleep(.6); topic = next((k for k in RELAY.msgs if code in k), None); k = len(ERRS); RELAY.add(topic, 'N' + code + line); time.sleep(1.5)
        one = ERRS[k:][:2]; k = len(ERRS); txt = g.p.inner_text('body')[:90].replace('\n', ' / '); g.p.close(); g.open(); g.p.wait_for_timeout(600); say('invite: ' + name, not one and not ERRS[k:] and len(g.p.inner_text('body').strip()) > 60, [topic, one, txt, 'started again', ERRS[k:][:2], g.p.inner_text('body')[:90].replace('\n', ' / ')]); g.ctx.close()
def t_seatlink(b):
    a = Dev(b, 'Ann'); a.p.close(); a.open('?g=abcd4&s=F&h=A&n=2&x=0'); a.p.wait_for_timeout(500); a.p.screenshot(path=os.path.join(e2e.ROOT, 'shots', 'audit-seatlink.png')); n = a.p.locator('[data-act=menu]').count() or a.ev('X.ui.home===true'); say('a link for a seat that is not there leaves a way home', bool(n), [n, a.p.inner_text('body')[:200].replace('\n', ' / ')])
    if n and not a.ev('X.ui.home===true'): a.tap('[data-act=menu]'); a.p.wait_for_timeout(200); say('and the menu opens', a.p.locator('#lsheet [data-act=home]').count() > 0, a.p.inner_text('#lsheet')[:200].replace('\n', ' / '))

# every button on the page except the ones that carry a move (data-act=code): touched once, none may play anything. And what the move buttons say before anything has been touched
TOUCH = """() => { const X=__HF, out=[], n=X.G.moves.length, k=X.S.ask.k, sel='#panel [data-act],#board [data-act],#deck [data-act],#top [data-act]', key=e => e.dataset.act+'|'+Object.entries(e.dataset).filter(([k]) => k!=='act').map(z => z.join('=')).join();
  const code=[...document.querySelectorAll('[data-act=code]')].map(e => e.dataset.k+' = '+e.innerText.replace(/\\s+/g,' ').trim()), keys=[...new Set([...document.querySelectorAll(sel)].map(key))].filter(t => !/^(code|undo|home|menu|fire)\\|/.test(t)); let c=0;
  for(const t of keys){ const e=[...document.querySelectorAll(sel)].find(e => key(e)===t); if(!e) continue; e.click(); c++; if(X.G.moves.length!==n){ out.push(t); break; } X.ui.pre=null; X.ui.plan=null; X.ui.look=null; X.ui.ideas=false; X.DO.close(); } return {k,code,out,c}; }"""
def t_touch(b):
    seen = {}; bad = []; n = 0
    for x in (0, 31, 256 + 512):
        a = Dev(b, 'Ann'); a.p.evaluate("x => { const g={gid:'aud'+(x%36).toString(36)+'1',n:2,x,created:1,updated:1,names:{A:'Ann',B:'Bo'},bots:{B:1},moves:[],role:'local',roster:{},exp:{},net:{internet:false},known:true}; __HF.games[g.gid]=g; __HF.openGame(g.gid); }", x)
        for _ in range(260):
            if not a.wait('X.S.over||(!X.playing&&X.canAct()&&X.legal().length)', 8): break
            if a.ev('!!X.S.over'): break
            k = a.ev('X.S.ask.k')
            if seen.get(k, 0) < 3:
                r = a.p.evaluate(TOUCH); seen[k] = seen.get(k, 0) + 1; n += r['c']; bad += [(k, o) for o in r['out']]
                if seen[k] == 1: print('       ', k, 'moves offered before any touch:', r['code'][:6])
                if r['out']: continue
            a.ev(f'X.act({PICK})')
        a.ctx.close()
    say('no first touch plays a move', not bad, [f'{n} touches', seen, bad[:6]])
def t_burn(b):
    a = Dev(b, 'Ann'); r = None
    for g in range(6):
        a.p.evaluate("g => { const G={gid:'brn0'+g,n:1,x:8,created:1,updated:1,names:{A:'Ann'},bots:{},moves:[],role:'local',roster:{},exp:{},net:{internet:false},known:true}; let S=E.newGame({gid:G.gid,n:1,x:8}); while(!S.over&&!(S.ask.k==='burn'&&S.P.A.g.w>0&&S.P.A.g.q>0)){ const L=E.legal(S), c=S.ask.k==='turn'&&L.find(z => z[0]==='p'&&/peat|timber/.test(PLACES.by[z[1]].tag))||L.filter(z => !'xX'.includes(z[0]))[(S.v*31+7)%L.filter(z => !'xX'.includes(z[0])).length]; G.moves.push(c); S=E.apply(S,c); } __HF.games[G.gid]=G; __HF.openGame(G.gid); }", g)
        a.p.wait_for_timeout(200)
        if a.ev("!X.S.over&&X.S.ask.k==='burn'"): break
    say('a burn question was reached', a.ev("!X.S.over&&X.S.ask.k==='burn'"))
    look = lambda: [a.p.inner_text('#panel').replace('\n', ' / '), a.ev('X.planCode()'), a.ev('[X.S.P.A.g.q,X.S.P.A.g.w,X.S.P.A.rooms.length,X.S.P.A.mat]')]
    print('       ', look()); m = a.p.locator('#panel [data-act=stp][data-d="-1"]:not([disabled])'); k = m.count(); m.last.click(); a.p.wait_for_timeout(60); two = look(); print('       ', two); n = a.ev('X.G.moves.length'); a.p.wait_for_timeout(700); a.tap('#panel [data-act=code]'); a.p.wait_for_timeout(300); say('one less can be burnt, with the buttons', k > 0 and a.ev('X.G.moves.length') == n + 1 and a.ev(f'X.G.moves[{n}]') == two[1], [k, a.ev(f'X.G.moves[{n}]')])
def t_undowhy(b):
    a = solo(b, 2); a.tap('[data-act=start]'); a.wait('X.S&&!X.playing'); mute = []; n = 0
    for _ in range(90):
        if not a.wait('X.S.over||(!X.playing&&X.canAct()&&X.legal().length)', 8) or a.ev('!!X.S.over'): break
        if a.p.locator('[data-act=noundo]').count(): a.p.evaluate("() => { __HF.ui.toastQ.length=0; document.querySelector('[data-act=noundo]').click(); }"); t = a.p.inner_text('#ltoast'); n += 1; len(t.replace('Nothing to undo', '').strip()) > 8 or mute.append(t)
        elif not a.p.locator('[data-act=undo]').count(): mute.append('no undo button at ' + a.ev('X.S.ask.k'))
        a.ev(f'X.act({PICK})')
    say('Undo always says why it can’t', n > 5 and not mute, [n, mute[:4]])
def t_missing(b):
    a, c, code, _ = pair(b); play([a, c], 'X.G.moves.length>8'); c.ctx.close(); a.ev('X.DO.link()'); acts = a.ev("[...document.querySelectorAll('#lsheet [data-act]')].map(e=>e.dataset.act+': '+e.innerText.replace(/\\s+/g,' '))"); a.ev('X.DO.close()'); a.ev('X.DO.menu()'); acts += a.ev("[...document.querySelectorAll('#lsheet [data-act]')].map(e=>e.dataset.act+': '+e.innerText.replace(/\\s+/g,' '))"); say('somebody who has gone away: nothing offers to play for them, and their seat can be shared', not any('computer' in x.lower() for x in acts) and any(x.startswith('share') for x in acts), acts)
    h = Dev(b, 'Hal'); code = h.host('Hal'); h.ev('X.DO.link()'); h.tap('[data-act=fill]'); h.p.wait_for_timeout(300); d = Dev(b, 'Dee'); d.join('Dee', code); d.p.wait_for_timeout(3500); say('a seat given to the computer stays its own, and a newcomer reads that every seat is taken', d.ev('!X.G||!X.G.mySeat') and 'Every seat is taken' in d.p.inner_text('#layer'), d.p.inner_text('#layer')[:260].replace('\n', ' / '))

def t_oddmove(b):
    # how often do two idle devices post, before and after one odd move line far ahead, and after a reload?
    a, c, code, _ = pair(b); play([a, c], 'X.G.moves.length>8'); topic = next(k for k in RELAY.msgs if code in k); time.sleep(8); n = RELAY.posts; time.sleep(22); idle = RELAY.posts - n; RELAY.add(topic, f'M{code}zzpaq'); time.sleep(4); n = RELAY.posts; m = len(RELAY.msgs[topic]); time.sleep(22); after = RELAY.posts - n
    say('one odd move line far ahead does not make idle devices post', after <= idle, f'22 s idle: {idle} posts; 22 s after the line: {after}, with {len(RELAY.msgs[topic]) - m} messages kept by the relay')
    k = a.ev('X.G.moves.length'); play([a, c], f'X.G.moves.length>{k + 12}'); say('and the game goes on, the same on both', settle(a, c) and same(a, c) and a.ev('X.G.moves.length') > k + 8, [k, where(a, c)])
def t_htmlname(b):
    a = Dev(b, 'Ann'); code = a.host('Ann', 3); a.wait('X.G'); time.sleep(.8); topic = next(k for k in RELAY.msgs if code in k); a.ev('X.DO.link()'); RELAY.add(topic, f'H{code}zz1-<i id=bad>x'); time.sleep(1.5); g = a.ev('X.G.names'); say('a name with HTML in an open seat adds nothing to the page', a.p.locator('#bad').count() == 0, [g, a.p.inner_text('#lsheet')[:160].replace('\n', ' / ')])
    c = Dev(b, 'Cy'); c.join('Cy', code); c.wait('X.G&&X.G.mySeat'); RELAY.add(topic, f'K{code}Czz9<i id=bad>y'); time.sleep(1.2); say('nor on a guest’s device', c.p.locator('#bad').count() == 0 and a.p.locator('#bad').count() == 0, c.ev('X.G.names'))

HID = '(() => {' + open(os.path.join(e2e.ROOT, 'tests', 'hidden.js'), encoding='utf-8').read() + '})()'
def t_sheets(b):
    # every sheet a guest and the table can open, looked through for hidden cards and places to come: the log, the hand of each player, the year, the ledger, the menu, the connection
    a, c, code, _ = pair(b, 31); t = Dev(b, 'Table'); t.table(code); t.wait('X.G&&X.G.known'); leak = []; looks = 0; odd = set()
    for k in range(40):
        if not settle(a, c, t): break
        if k % 3 == 0:
            for d in (c, t):
                for q in ("X.DO.log()", "X.DO.year()", "X.DO.ledger()", "X.DO.menu()", "X.DO.link()", "X.DO.hand()", "(X.DO.look({s:'A'}),X.DO.hand())", "(X.DO.look({s:'B'}),X.DO.hand())"):
                    d.ev(q); d.p.wait_for_timeout(15); looks += 1; L = d.ev(HID); leak += [(d.name, q, z) for z in L if ' has ' in z or 'come' in z or 'knows' in z]; odd |= {(d.name, q, d.p.inner_text('#lsheet')[:150].replace('\n', ' / ')) for z in L if ' has ' not in z and 'come' not in z and 'knows' not in z}
                    d.ev("(X.DO.close(),X.ui.look=null,1)")
        m = next((d for d in (a, c) if d.ev('X.canAct()&&X.legal().length>0')), None); m and m.ev(f'X.act({PICK})')
    say('no sheet of a guest or the table shows what is hidden', not leak and looks > 60, [looks, leak[:4]]); [print('        the checker’s other remark, for a table showing any card:', *o) for o in sorted(odd)[:3]]

if __name__ == '__main__':
    want = sys.argv[1:]
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        for n, f in [(k[2:], v) for k, v in list(globals().items()) if k.startswith('t_')]:
            if want and n not in want: continue
            print('--', n, flush=True); t0 = time.time()
            try: f(b)
            except Exception as e: say(n + ' ran to the end', False, repr(e)[:600])
            RELAY.lag = 0; [c.close() for c in list(b.contexts)]; print(f'       {time.time() - t0:.0f} s', flush=True)
        b.close()
    print('page errors:', ERRS[:6]) if ERRS else None; print(f'{len(WRONG)} stand')
