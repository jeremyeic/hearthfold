#!/usr/bin/env python3
"""Every lesson played by touch, following only what glows and the button: lesson_hand.py [WxH]. HF_3D=1 with the valley. Pictures of every step in shots/lesson-<id>-<step>.png (KEEP=1)."""
import os, sys
from playwright.sync_api import sync_playwright
from look import serve, ROOT
from e2e import NO3D
from hand import spot
LIT = "() => { const D=__HF; return D.ui.w3on&&!D.prefs.simple&&D.canAct()&&!D.playing?D.offers().filter(z => z.kind!=='place').map(z => z.kind==='plot'?'[data-act=plot][data-p=\"'+z.p+'\"]':'[data-act=edge][data-e=\"'+z.e+'\"]'):[]; }"      # what glows in the 3D valley
w, h = map(int, (sys.argv[1] if len(sys.argv) > 1 else '393x852').split('x')); port = serve(); bad = []; KEEP = os.environ.get('KEEP') == '1'
ST = "() => ({les:!!document.querySelector('.less'),say:(document.querySelector('.less p')||{}).innerText||'',step:__HF.G&&__HF.G.step,n:__HF.G&&__HF.G.moves.length,sheet:__HF.ui.sheet&&__HF.ui.sheet.k,next:!!document.querySelector('[data-act=lnext]'),pts:[...document.querySelectorAll('.point')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0}).length,main:(document.querySelector('.point.btn')||{dataset:{}}).dataset.k||''})"
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True); c = b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce'); os.environ.get('HF_3D') == '1' or c.add_init_script(NO3D); pg = c.new_page()
    pg.on('pageerror', lambda e: bad.append('PAGE ERROR ' + str(e)[:300])); pg.on('console', lambda m: m.type in ('error', 'warning') and not any(z in m.text for z in ('404', '3D valley', 'GPU')) and bad.append(m.text[:200])); pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(500)
    for L in pg.evaluate("() => LESSONS.map(l => ({id:l.id,n:l.steps.length,title:l.title}))"):
        pg.evaluate("() => { __HF.prefs.fast=true; if(!__HF.ui.home) __HF.goHome(); __HF.DO.learn(); }"); pg.wait_for_timeout(80); pg.locator(f'[data-act=lesson][data-l={L["id"]}]').click(); t = 0; seen = -1; tried = 0
        for k in range(260):
            s = pg.evaluate(ST)
            if s['sheet'] == 'ldone': break
            if not s['les']: pg.wait_for_timeout(40); continue
            if s['step'] != seen:
                seen = s['step']; pg.wait_for_timeout(60); s = pg.evaluate(ST); KEEP and pg.screenshot(path=os.path.join(ROOT, 'shots', f'lesson-{L["id"]}-{seen}.png'))
                if not s['next'] and not s['pts'] and not pg.evaluate(LIT) and pg.evaluate("() => !LESSONS.find(l => l.id===__HF.G.lesson).steps[__HF.G.step].free"): bad.append(f'{L["title"]}, step {seen + 1}: nothing glows. {s["say"][:60]}')
            if s['next']: pg.locator('[data-act=lnext]').click(); t += 1; pg.wait_for_timeout(30); continue
            q = '.point.btn' if s['main'] else '.point'; lit = [] if s['main'] or s['pts'] else pg.evaluate(LIT)
            if lit:
                z = spot(pg, lit[tried % len(lit)]); tried += 1
                if not z or 'gone' in z: continue
                if z['on']: bad.append(f'{L["title"]}, step {seen + 1}: {lit[0]} lies under {z["on"][:90]}'); break
                pg.mouse.click(z['x'], z['y']); t += 1; pg.wait_for_timeout(120); continue
            if not pg.locator(q).count():
                q = next((z for z in ('#deck .btn.main[data-act=code]', '#board .hit[data-act=plot]', '#deck .card.can .cf', '#deck .opt[data-act]', '#deck [data-act=code][data-k=n]') if pg.locator(z).count()), '#none')      # a follow-up question in a free step
                if not pg.locator(q).count(): pg.wait_for_timeout(60); continue
            e = pg.locator(q).first
            try: e.scroll_into_view_if_needed(timeout=1500); r = e.bounding_box(); pg.wait_for_timeout(200 if s['main'] else 20); pg.mouse.click(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2); t += 1; pg.wait_for_timeout(60)
            except Exception as x:
                if 'not attached' in str(x) and not tried % 5 == 4: tried += 1; continue      # it was just being drawn again
                bad.append(f'{L["title"]}, step {seen + 1}: {repr(x)[:160]}'); break
        else: bad.append(f'{L["title"]} stuck at step {seen + 1}: {pg.evaluate(ST)}'); pg.screenshot(path=os.path.join(ROOT, 'shots', f'lesson-stuck-{L["id"]}.png'))
        print(L['title'], '-', t, 'touches'); pg.evaluate("() => { __HF.DO.close(); __HF.goHome(); }")
    b.close()
print('FAILED' if bad else 'all passed'); [print('  ', x) for x in dict.fromkeys(bad)]; sys.exit(1 if bad else 0)
