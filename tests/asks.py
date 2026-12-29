#!/usr/bin/env python3
"""Play on (moves made straight through the page's own act) until each kind of question has come up for the player on this device, and take a picture of each. asks.py [WxH] [options x] [players]"""
import os, sys
from playwright.sync_api import sync_playwright
from look import serve, ROOT
w, h = map(int, (sys.argv[1] if len(sys.argv) > 1 else '393x852').split('x')); x = int(sys.argv[2]) if len(sys.argv) > 2 else 0; n = int(sys.argv[3]) if len(sys.argv) > 3 else 2; only = sys.argv[4].split(',') if len(sys.argv) > 4 else None; port = serve(); seen = {}
STEP = """(only) => { const D=window.__HF; if(!D.S) return 'none'; if(D.S.over) return 'over'; if(D.playing||D.V!==D.S) return 'busy'; const a=D.S.ask; if(!D.canAct()) return 'wait'; const k=a.k; window.__seen=window.__seen||{}; const pay=['walls','build','sow','workfit','folk','fit','pick','market','feed','plough'].includes(k);
  if(!window.__seen[k]&&(!only||only.includes(k))&&(k!=='feed'||D.S.moon>3)){ window.__seen[k]=1; return 'ask:'+k; } const L=D.legal(); const good=L.filter(c => c!=='n'), P=good.length?good:L; D.act(P[(D.S.v*31+D.G.moves.length*7)%P.length]); return 'busy'; }"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True); pg = b.new_page(viewport={'width': w, 'height': h}); bad = []
    pg.on('console', lambda m: bad.append(m.text[:300]) if m.type in ('error', 'warning') and '404' not in m.text and 'ERR_FAILED' not in m.text else None); pg.on('pageerror', lambda e: bad.append('PAGE ERROR ' + str(e)[:500]))
    pg.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url or 'fonts.g' in r.request.url else r.abort())
    for g in range(6):
        pg.goto(f'http://127.0.0.1:{port}/index.html')
        pg.evaluate("([g,x,n]) => { localStorage.clear(); Object.assign(__HF.prefs,{fast:true,simple:true,hide:false}); const G={gid:'look'+g,n,x,names:{A:'You',B:'Maud',C:'Tam',D:'Ebba',E:'Corin',F:'Hilda'},bots:Object.fromEntries('BCDEF'.slice(0,n-1).split('').map(s => [s,0])),moves:[],role:'local',roster:{},net:{internet:false},known:true,created:1,updated:1}; __HF.games[G.gid]=G; __HF.openGame(G.gid); }", [g, x, n])
        pg.evaluate("s => { window.__seen=s }", {k: 1 for k in seen})
        for _ in range(4000):
            r = pg.evaluate(STEP, only)
            if r == 'over': break
            if r.startswith('ask:'):
                k = r[4:]; seen[k] = 1; pg.wait_for_timeout(120); pg.screenshot(path=os.path.join(ROOT, 'shots', f'ask-{k}-{w}.png'), type='png'); print(k, pg.evaluate("document.querySelector('#panel').innerText.replace(/\\n+/g,' | ').slice(0,260)"))
            else: pg.evaluate("document.body.click()"); pg.wait_for_timeout(15)
        if 'over' not in seen: pg.wait_for_timeout(500); pg.screenshot(path=os.path.join(ROOT, 'shots', f'ask-over-{w}.png')); seen['over'] = 1
        if len(seen) > 14 or only and all(k in seen for k in only): break
    print('seen', sorted(seen)); print('complaints:', len(bad)); [print('  ', t) for t in dict.fromkeys(bad)]; b.close()
