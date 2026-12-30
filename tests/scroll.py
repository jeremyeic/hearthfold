#!/usr/bin/env python3
"""No scroll box that lets touches through (pointer-events none) may hold more than fits: an iPhone can't scroll it, desktop browsers can, so only this test sees it. Every kind of question at iPhone sizes with their safe areas."""
import sys,os,collections; R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,R+'/tests'); sys.argv=['x']
from playwright.sync_api import sync_playwright
from look import serve
src=open(R+'/tests/plates.py',encoding='utf8').read(); ns={}; i=src.index('PLAY = '); exec(src[i:src.index('\nMANY')],ns); port=serve(); bad=0
Q="""() => [...document.querySelectorAll('*')].filter(e => { const c=getComputedStyle(e); return e.offsetWidth&&c.pointerEvents==='none'&&((/auto|scroll/.test(c.overflowY)&&e.scrollHeight>e.clientHeight+2)||(/auto|scroll/.test(c.overflowX)&&e.scrollWidth>e.clientWidth+2)); }).map(e => [e.id||e.className,e.scrollHeight-e.clientHeight,e.scrollWidth-e.clientWidth])"""
ASK=['turn','draft','pick','folk','fit','work','workfit','plough','sow','walls','build','keep','feed','burn','market','clear','drain','orchard','renew','yes']
SZ=[(375,667,20,0),(393,852,59,34),(852,393,0,21),(874,290,0,21),(466,678,30,21),(951,669,24,21)]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=metal','--enable-gpu'])
    for w,h,t,bt in SZ:
        c=b.new_context(viewport={'width':w,'height':h}); pg=c.new_page(); pg.on('pageerror',lambda e: print('ERR',str(e)[:200])); pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_function('() => __HF.ui.w3on',timeout=90000); pg.add_style_tag(content=f':root{{--sat:{t}px!important;--sab:{bt}px!important}}'); hit={}; seen=collections.Counter()
        for n,x in ((2,191),(6,191),(1,31),(2,768)):
            for a in ASK:
                for m in (3,9):
                    try: pg.evaluate(ns['PLAY'],[n,x,m,a])
                    except Exception as e: continue
                    pg.wait_for_timeout(450)
                    k=pg.evaluate("() => __HF.S.ask&&__HF.S.ask.k"); seen[k]+=1
                    def look(tag):
                        for r in pg.evaluate(Q):
                            q=(str(r[0]),k,tag); v=max(r[1],r[2])
                            if v>hit.get(q,(0,))[0]: hit[q]=(v,n,x,m)
                    look('')
                    bulb=pg.locator('.bulb')
                    if bulb.count():
                        try: bulb.first.click(timeout=800); pg.wait_for_timeout(700); look('ideas')
                        except Exception: pass
        print(w,h,dict(seen)); [print('   ',q,v) for q,v in sorted(hit.items(),key=lambda z:-z[1][0])[:14]]; bad+=len(hit); c.close()
    b.close()
print('FAILED' if bad else 'all passed'); sys.exit(1 if bad else 0)
