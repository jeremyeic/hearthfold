#!/usr/bin/env python3
"""The labels in the 3D valley: none on another, all on the screen, none too small to touch, in small and large games at several sizes. plates.py [WxH,WxH…] [many]   Pictures: shots/plates-…"""
import os, sys
from playwright.sync_api import sync_playwright
from look import serve, ROOT
# a game played on by itself to a moon, then opened: [players, options, moon, kind of question]
PLAY = "([n,x,moon,ask]) => { const D=__HF, G={gid:'look3d'+moon,n,x,names:{A:'You',B:'Maud',C:'Tam',D:'Ebba',E:'Corin',F:'Hilda'},bots:{},moves:[],role:'local',roster:{},net:{internet:false},known:true,created:1,updated:1}; Object.keys(G.names).slice(1,n).forEach(s => { G.bots[s]=1; }); let S=E.newGame(G); let i=0; while(!S.over&&i<1200&&!(S.moon>=moon&&S.cur==='A'&&S.ask.k===(ask||'turn'))){ const L=E.legal(S).filter(c => !'xX'.includes(c[0])), g=L.filter(c => c!=='n'), P=g.length?g:L, c=P[(S.v*31+7)%P.length]; G.moves.push(c); S=E.apply(S,c); i++; } D.prefs.simple=false; D.games[G.gid]=G; D.openGame(G.gid); return [S.moon,S.ask&&S.ask.k,i]; }"
OVER = "() => { const L=[...document.querySelectorAll('.pin')].filter(z => z.offsetWidth&&getComputedStyle(z).visibility!=='hidden').map(z => { const r=z.getBoundingClientRect(); return [z.innerText.replace(/\\n/g,' '),r.left,r.top,r.right,r.bottom]; }); let o=[]; L.forEach((a,i) => L.slice(i+1).forEach(b => { const w=Math.min(a[3],b[3])-Math.max(a[1],b[1]), h=Math.min(a[4],b[4])-Math.max(a[2],b[2]); if(w>2&&h>2) o.push([a[0],b[0],Math.round(w),Math.round(h)]); })); return {pins:L.length,over:o.length,worst:o.sort((x,y) => y[2]*y[3]-x[2]*x[3]).slice(0,6),off:L.filter(a => a[1]<0||a[3]>innerWidth||a[2]<0).length,small:L.filter(a => a[3]-a[1]<38||a[4]-a[2]<27.5).length}; }"
MANY = 'many' in sys.argv; sys.argv = [z for z in sys.argv if z != 'many']      # every moon with three to six players
port = serve(); bad = []; sizes = [tuple(map(int, a.split('x'))) for a in (sys.argv[1] if len(sys.argv) > 1 else '360x640,393x852,852x393,466x678,1180x820').split(',')]
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--use-angle=metal', '--enable-gpu'])
    for w, h in sizes:
        c = b.new_context(viewport={'width': w, 'height': h}); pg = c.new_page(); pg.on('pageerror', lambda e: bad.append('PAGE ERROR ' + str(e)[:300])); pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function('() => __HF.ui.w3on', timeout=90000); pg.wait_for_timeout(800)
        for n, x, moon in ((2, 0, 1), (2, 191, 12), (4, 0, 9), (6, 0, 12), (6, 191, 6), (6, 191, 12), (2, 768, 4)) if not MANY else [(n, x, m) for n in (3, 4, 5, 6) for x in (191, 63, 0) for m in range(2, 13)]:
            pg.evaluate(PLAY, [n, x, moon, '']); pg.wait_for_timeout(2600); r = pg.evaluate(OVER); ok = r['pins'] > 8 and not r['over'] and not r['off'] and not r['small']; print('ok  ' if ok else 'FAIL', f'{w}x{h}', n, 'players, options', x, 'moon', moon, '' if ok else r); ok or bad.append(f'{w}x{h} {n} {x} {moon}'); pg.screenshot(path=os.path.join(ROOT, 'shots', f'plates-{w}-{n}-{x}-{moon}.png'))
            # a label can be touched, and shows its name
            q = pg.locator('.pin.can').first
            if q.count(): q.click(timeout=4000); pg.wait_for_timeout(250); k = pg.locator('.pin.sel').count(); k == 1 or bad.append(f'{w}x{h} {n} {x} {moon}: touching a label shows nothing'); pg.evaluate("() => __HF.DO.close()")
        c.close()
    b.close()
print('FAILED' if bad else 'all passed'); [print('  ', z) for z in dict.fromkeys(bad)]; sys.exit(1 if bad else 0)
