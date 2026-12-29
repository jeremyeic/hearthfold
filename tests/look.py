#!/usr/bin/env python3
"""Open the built page and take pictures of it: look.py <name> [WxH] [js to run first ...]. Prints anything the page complains about."""
import os, sys, http.server, threading, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
def serve(): s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT)); threading.Thread(target=s.serve_forever, daemon=True).start(); return s.server_address[1]
if __name__ == '__main__':
    name = sys.argv[1]; w, h = map(int, (sys.argv[2] if len(sys.argv) > 2 else '393x852').split('x')); port = serve()
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', headless=True); pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1)
        pg.on('console', lambda m: print('  page', m.type + ':', m.text[:300]) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: print('  PAGE ERROR:', str(e)[:600]))
        pg.route('**/*', lambda r: r.continue_() if '127.0.0.1' in r.request.url or 'fonts.g' in r.request.url else r.abort())
        pg.goto(f'http://127.0.0.1:{port}/index.html'); pg.wait_for_timeout(700)
        for i, js in enumerate(sys.argv[3:]):
            r = pg.evaluate(js); pg.wait_for_timeout(500)
            if r is not None: print('  ->', str(r)[:900])
        out = os.path.join(ROOT, 'shots', name + '.png'); pg.screenshot(path=out); print('saved', out); b.close()
