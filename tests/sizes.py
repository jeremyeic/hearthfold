#!/usr/bin/env python3
"""Every screen size the app runs on (games-ios/docs/LAYOUT.md): takes pictures, and looks for what must not happen: something to touch or read under the clock corner,
buttons under 44 px, things off the screen, text cut off. sizes.py [size ...]   HF_3D=1 with the 3D valley."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path[:0] = [os.path.join(ROOT, 'tests'), os.path.join(ROOT, '..', 'games-ios', 'tests', 'desktop')]
import screens
from playwright.sync_api import sync_playwright
from look import serve
from e2e import NO3D
FLAT = os.environ.get('HF_3D') != '1'; port = serve(); want = sys.argv[1:] or list(screens.SCREENS); bad = []
OPEN = """([x,n,k,small]) => { localStorage.clear(); const D=__HF; Object.assign(D.prefs,{fast:true,hide:false}); const G={gid:'size1',n,x,names:{A:'Annabelle',B:'Maud',C:'Tam',D:'Ebba',E:'Corin',F:'Hilda'},bots:{},moves:[],role:'local',roster:{},net:{internet:false},known:true,created:1,updated:1};
  let S=E.newGame(G), i=0; const good=S => { const q=S.P[S.cur]; return !k||S.ask.k===k&&S.moon>3; }; while(!S.over&&i<900&&!((k===''||i>70)&&good(S))){ const L=E.legal(S), g=L.filter(c => c!=='n'), P=g.length?g:L, c=P[(S.v*31+7)%P.length]; G.moves.push(c); S=E.apply(S,c); i++; } D.games[G.gid]=G; D.openGame(G.gid); return S.ask&&S.ask.k; }"""
FAULTS = """() => { const o=[], W=innerWidth, H=innerHeight; for(const e of document.querySelectorAll('button,input')){ const r=e.getBoundingClientRect(); if(!r.width||!e.offsetParent) continue; const in1=e.closest('.cards,.pls,.toc,.sheet,#panel,#board,#home'); const n=(e.getAttribute('aria-label')||e.innerText||e.className).trim().slice(0,30);
   const h=Math.max(r.height,e.classList.contains('pin')?r.height+14:0); if(h<39.5||r.width<38) o.push(`small ${Math.round(r.width)}x${Math.round(r.height)}: ${n}`); if(!in1&&(r.left<-1||r.right>W+1||r.top<-1||r.bottom>H+1)) o.push('off the screen: '+n); }
   for(const e of document.querySelectorAll('.ttl b,.ttl span,.btn,.opt,.pre b,.nv span,.pl b')){ if(e.offsetParent&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).display!=='inline') o.push('cut off: '+e.innerText.slice(0,30)); } const d=document.scrollingElement; if(d.scrollWidth>W+1) o.push('the page scrolls sideways'); return [...new Set(o)]; }"""
CASES = [('home', None), ('turn6', (191, 6, 'turn', 0)), ('walls', (0, 2, 'walls', 0)), ('feed', (0, 3, 'feed', 0)), ('market', (191, 4, 'market', 0)), ('fit', (0, 2, 'workfit', 0)), ('small', (768, 2, 'turn', 1)), ('draft', (128, 2, '', 0))]
with sync_playwright() as p:
    b = screens.webkit(p)
    for n in want:
        c = screens.context(b, n, app=True); FLAT and c.add_init_script(NO3D); pg = c.new_page(); pg.on('pageerror', lambda e: bad.append(f'{n}: PAGE ERROR {e}')); pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(500); FLAT or pg.wait_for_function('() => __HF.ui.w3on', timeout=90000)
        for name, case in CASES:
            if case: pg.evaluate(OPEN, list(case)); pg.wait_for_timeout(350 if FLAT else 1800)
            pg.screenshot(path=os.path.join(ROOT, 'shots', f'size-{n}-{name}.png'))
            for f in pg.evaluate(FAULTS) + [f'under the clock: {h}' for h in screens.corner_hits(pg, n)]: bad.append(f'{n} {name}: {f}')
            if case and pg.locator('.bulb').count():
                pg.evaluate("() => __HF.DO.ideas()"); pg.wait_for_timeout(900); FLAT and name in ('turn6', 'feed') and pg.wait_for_function("() => document.querySelector('.idea')", timeout=20000); pg.screenshot(path=os.path.join(ROOT, 'shots', f'size-{n}-{name}-ideas.png'))
                for f in pg.evaluate(FAULTS) + [f'under the clock: {h}' for h in screens.corner_hits(pg, n)]: bad.append(f'{n} {name} with ideas: {f}')
        for s in ('year', 'ledger', 'hand', 'menu', 'settings', 'guide', 'learn', 'all'):
            pg.evaluate("s => { __HF.DO.close(); __HF.DO[s](); }", s); pg.wait_for_timeout(300)
            for f in pg.evaluate(FAULTS) + [f'under the clock: {h}' for h in screens.corner_hits(pg, n)]: bad.append(f'{n} sheet {s}: {f}')
            if s == 'ledger': pg.screenshot(path=os.path.join(ROOT, 'shots', f'size-{n}-{s}.png'))
        c.close(); print('looked at', n, flush=True)
    b.close()
print('\n'.join(dict.fromkeys(bad)) or 'all clear'); sys.exit(1 if bad else 0)
