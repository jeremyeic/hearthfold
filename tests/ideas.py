#!/usr/bin/env python3
"""The light bulb, by touch, through whole games: every question offers ideas, a touch on one plays nothing, its button plays exactly that. ideas.py [WxH] [options] [players]. HF_3D=1 with the valley."""
import os, sys
from playwright.sync_api import sync_playwright
from look import serve, ROOT
from e2e import NO3D
w, h = map(int, (sys.argv[1] if len(sys.argv) > 1 else '393x852').split('x')); x = int(sys.argv[2]) if len(sys.argv) > 2 else 191; n = int(sys.argv[3]) if len(sys.argv) > 3 else 2; port = serve(); bad = []; kinds = {}
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True); c = b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce'); os.environ.get('HF_3D') == '1' or c.add_init_script(NO3D); pg = c.new_page(); pg.on('pageerror', lambda e: bad.append('PAGE ERROR ' + str(e)[:300])); pg.on('console', lambda m: m.type in ('error', 'warning') and not any(z in m.text for z in ('404', '3D valley', 'GPU')) and bad.append(m.text[:200])); pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(400)
    pg.evaluate("([x,n]) => { __HF.prefs.fast=true; const G={gid:'ideas1',n,x,names:{A:'You',B:'Maud',C:'Tam',D:'Ebba',E:'Corin',F:'Hilda'},bots:Object.fromEntries('BCDEF'.slice(0,n-1).split('').map(s => [s,0])),moves:[],role:'local',roster:{},net:{internet:false},known:true,created:1,updated:1}; __HF.games[G.gid]=G; __HF.openGame(G.gid); }", [x, n]); mv = 0
    for _ in range(4000):
        s = pg.evaluate("() => ({over:!!(__HF.S&&__HF.S.over),me:!!(__HF.S&&__HF.S.cur==='A'&&!__HF.playing&&__HF.V===__HF.S),k:__HF.S&&__HF.S.ask&&__HF.S.ask.k,n:__HF.G.moves.length})")
        if s['over']: break
        if not s['me'] or not pg.locator('.bulb').count(): pg.wait_for_timeout(25); continue
        first = s['k'] not in kinds; kinds[s['k']] = kinds.get(s['k'], 0) + 1; pg.locator('.bulb').click()
        try: pg.wait_for_function("() => document.querySelector('.idea')||/Nothing stands/.test((document.querySelector('.ideas')||{}).innerText||'')", timeout=20000)
        except Exception: bad.append('no answer for ' + s['k']); break
        if first: pg.wait_for_timeout(60); pg.screenshot(path=os.path.join(ROOT, 'shots', f'idea-{s["k"]}.png'))
        if not pg.locator('.idea').count(): bad.append('no ideas for ' + s['k']); break
        t = pg.locator('.idea').first; say = t.inner_text(); r = t.bounding_box()
        if r['height'] < 44: bad.append('small ' + say)
        if 'undefined' in say or len(say) > 230: bad.append(s['k'] + ' reads badly: ' + say)
        t.click(); pg.wait_for_timeout(15); m = pg.locator('#deck .btn.main[data-act=code], #deck .skip[data-act=code]')
        if pg.evaluate("() => __HF.G.moves.length") != s['n']: bad.append('an idea played by itself: ' + s['k'])
        if not m.count(): bad.append(f'{s["k"]}: no button after "{say}"'); pg.screenshot(path=os.path.join(ROOT, 'shots', 'idea-stuck.png')); break
        if first: pg.screenshot(path=os.path.join(ROOT, 'shots', f'idea-{s["k"]}-shown.png'))
        pg.wait_for_timeout(260); m.first.click(); mv += 1; pg.wait_for_timeout(15)
    else: bad.append('never finished')
    print('moves', mv, 'questions', kinds, 'points', pg.evaluate("() => __HF.S.over&&__HF.S.over.pts")); b.close()
print('FAILED' if bad else 'all passed'); [print('  ', z) for z in list(dict.fromkeys(bad))[:20]]; sys.exit(1 if bad else 0)
