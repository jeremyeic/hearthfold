#!/usr/bin/env python3
"""Pictures of the valley. Run: ../games-ios/.venv/bin/python tests/world_shots.py <name> <WxH> [scale] ['query'] ...   -> shots/world-<name>-<WxH>.png
The clock is held, so the same picture comes out twice. WORLD_JS=<file> tries another world.js without touching the real one."""
import functools, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve():
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); threading.Thread(target=s.serve_forever, daemon=True).start(); return f'http://127.0.0.1:{s.server_address[1]}/tests/world.html'
def swap(page):                                              # work in progress is tried out from another file: the others build the page from src/
    f = os.environ.get('WORLD_JS')
    if f: page.route('**/src/world.js', lambda r: r.fulfill(body=open(f, encoding='utf-8').read(), content_type='text/javascript'))
def shoot(jobs, out='shots', run=None):
    """jobs: [(name, w, h, scale, query)]"""
    url = serve()
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', headless=True)
        for name, w, h, scale, query in jobs:
            c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=scale); g = c.new_page(); swap(g); log = []
            g.on('console', lambda m: log.append(m.text) if m.type in ('error', 'warning') else None); g.on('pageerror', lambda e: log.append('PAGE ' + str(e)[:600])); g.goto(url + '?' + query)
            try:
                g.wait_for_function('self.READY!==undefined', timeout=20000); g.evaluate('READY'); g.wait_for_timeout(700); f = os.path.join(ROOT, out, f'world-{name}-{w}x{h}.png') if out == 'shots' else os.path.join(out, f'{name}.png'); g.screenshot(path=f)
                print(f, g.evaluate("(() => { const i = WD._t.info; return {built: Math.round(WD._t.stat.built), step: Math.round(WD._t.stat.step), calls: i.render.calls, tris: i.render.triangles, err: ERR}; })()"))
            except Exception as e: print('failed', name, str(e)[:300])
            for l in log[:6]: print('   ', l[:900])
            c.close()
        b.close()
if __name__ == '__main__':
    a = sys.argv[1:]; w, h = map(int, a[1].split('x')); shoot([(a[0], w, h, float(a[2]) if len(a) > 2 else 2, a[3] if len(a) > 3 else 'view=croft')], out=os.environ.get('OUT', 'shots'))
